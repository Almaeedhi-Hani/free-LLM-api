-- Prepare bounded recovery; do not change cron until admission-aware release is live.
ALTER TABLE private_scheduler.v3_central_ticks ADD COLUMN IF NOT EXISTS claimed_at timestamptz;
ALTER TABLE private_scheduler.v3_central_ticks ADD COLUMN IF NOT EXISTS retry_request_id bigint;

CREATE OR REPLACE FUNCTION public.claim_v3_central_tick(p_slot timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog
AS $$
BEGIN
  IF p_slot IS NULL OR mod(extract(epoch from p_slot),10800)<>0
     OR p_slot>clock_timestamp() OR p_slot<clock_timestamp()-interval '5 minutes'
  THEN RETURN false; END IF;
  UPDATE private_scheduler.v3_central_ticks SET claimed_at=clock_timestamp()
    WHERE slot_utc=p_slot AND request_id IS NOT NULL AND claimed_at IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_v3_central_tick(timestamptz) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_v3_central_tick(timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION private_scheduler.retry_v3_central_unclaimed()
RETURNS bigint LANGUAGE plpgsql SET search_path TO pg_catalog
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_slot timestamptz := to_timestamp(floor(extract(epoch from v_now)/10800)*10800);
  v_ts text := floor(extract(epoch from v_slot))::bigint::text;
  v_key text; v_sig text; v_request bigint; v_original bigint;
BEGIN
  IF v_now<v_slot+interval '3 minutes' OR v_now>=v_slot+interval '4 minutes' THEN RETURN NULL; END IF;
  SELECT t.request_id INTO v_original
    FROM private_scheduler.v3_central_ticks t JOIN net._http_response r ON r.id=t.request_id
    WHERE t.slot_utc=v_slot AND t.claimed_at IS NULL AND t.retry_request_id IS NULL
    AND (r.status_code IN (502,503,504) OR r.timed_out IS TRUE)
    FOR UPDATE OF t;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name='w02_render_hmac_20261123' LIMIT 1;
  IF v_key IS NULL OR v_key !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Central HMAC signing secret unavailable'; END IF;
  v_sig:=encode(extensions.hmac(convert_to('POST'||chr(10)||'/api/cron-central'||chr(10)||v_ts,'UTF8'),decode(v_key,'hex'),'sha256'),'hex');
  SELECT net.http_post(url:='https://free-llm-api-1-didl.onrender.com/api/cron-central',
    body:='{"mode":"tick"}'::jsonb, headers:=jsonb_build_object('Content-Type','application/json','x-w02-cron-ts',v_ts,'x-w02-cron-signature',v_sig),
    timeout_milliseconds:=120000) INTO v_request;
  UPDATE private_scheduler.v3_central_ticks SET retry_request_id=v_request WHERE slot_utc=v_slot;
  RETURN v_request;
END;
$$;
REVOKE ALL ON FUNCTION private_scheduler.retry_v3_central_unclaimed() FROM PUBLIC, anon, authenticated, service_role;
