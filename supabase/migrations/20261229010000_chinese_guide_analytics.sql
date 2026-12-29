-- Add chinese-investor-guide (ar/en/zh) to consent-gated daily aggregate
-- analytics, keeping company-formation-timeline and
-- saudi-arabia-vs-uae-company-formation. Measurement start 2026-12-29
-- (Asia/Riyadh); earlier periods are unmeasured, never zero.
-- Test events are stored separately in investor_daily_test_signals and
-- returned as testSignals, never inside customer signals/requests.
-- Aggregation over daily rows is SUM(total), never COUNT(*); COUNT(*) in the
-- report applies only to raw package_requests rows, shown separately.
-- The total>0 check is kept and no row is ever zeroed: the whole migration
-- runs in one transaction, and only documented test counters proven unmixed
-- with real customer data are removed. No customer data is deleted.
BEGIN;
ALTER TABLE public.investor_daily_signals DROP CONSTRAINT IF EXISTS investor_daily_signals_page_check;
ALTER TABLE public.investor_daily_signals ADD CONSTRAINT investor_daily_signals_page_check
 CHECK(page IN ('home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation','chinese-investor-guide'));
CREATE TABLE IF NOT EXISTS public.investor_daily_test_signals (
 day date NOT NULL,
 page text NOT NULL CHECK(page IN ('home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation','chinese-investor-guide')),
 locale text NOT NULL CHECK(locale IN ('ar','en','zh')),
 event text NOT NULL CHECK(event IN ('page_view','whatsapp_click','call_click','packages_open','category_open','offer_choose','request_start','assessment_complete')),
 total bigint NOT NULL CHECK(total>0),
 PRIMARY KEY(day,page,locale,event)
);
ALTER TABLE public.investor_daily_test_signals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.investor_daily_test_signals FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.investor_daily_test_signals TO service_role;
CREATE OR REPLACE FUNCTION public.increment_investor_daily_test_signal(p_page text,p_locale text,p_event text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 INSERT INTO public.investor_daily_test_signals(day,page,locale,event,total)
 VALUES ((now() AT TIME ZONE 'Asia/Riyadh')::date,p_page,p_locale,p_event,1)
 ON CONFLICT(day,page,locale,event) DO UPDATE SET total=investor_daily_test_signals.total+1;
$$;
REVOKE ALL ON FUNCTION public.increment_investor_daily_test_signal(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.increment_investor_daily_test_signal(text,text,text) TO service_role;
-- Move the three documented 2026-12-29 verification events (timeline/ar,
-- +1 page_view/whatsapp_click/call_click, recorded when no customer rows for
-- that page existed) out of customer totals into the test table. Only a row
-- still holding exactly that one documented unit (total=1) is proven unmixed
-- with real customer data and is removed; a larger row may contain customer
-- events, so it is left completely untouched and nothing is inserted for it.
-- The test row is inserted first and the customer row deleted outright, so
-- total never reaches 0 and the total>0 check stays in force. A key already
-- present in the test table is skipped, so re-running this migration after a
-- partial or complete application never moves the unit twice.
WITH candidates AS (
 SELECT s.day,s.page,s.locale,s.event
  FROM public.investor_daily_signals s
  WHERE s.day='2026-12-29' AND s.page='company-formation-timeline' AND s.locale='ar'
    AND s.event IN ('page_view','whatsapp_click','call_click') AND s.total=1
    AND NOT EXISTS (
     SELECT 1 FROM public.investor_daily_test_signals t
      WHERE t.day=s.day AND t.page=s.page AND t.locale=s.locale AND t.event=s.event)
), inserted AS (
 INSERT INTO public.investor_daily_test_signals(day,page,locale,event,total)
  SELECT day,page,locale,event,1 FROM candidates
  ON CONFLICT(day,page,locale,event) DO NOTHING
  RETURNING day,page,locale,event
)
DELETE FROM public.investor_daily_signals s
 USING inserted i
 WHERE s.day=i.day AND s.page=i.page AND s.locale=i.locale AND s.event=i.event
   AND s.total=1;
CREATE OR REPLACE FUNCTION public.read_investor_daily_report(p_days integer,p_locale text DEFAULT 'all',p_page text DEFAULT 'all')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE
 last_day date:=(now() AT TIME ZONE 'Asia/Riyadh')::date;
 first_day date;
 payload jsonb;
BEGIN
 IF p_days IS NULL OR p_days NOT IN (7,30,90) OR p_locale IS NULL OR p_locale NOT IN ('all','ar','en','zh') OR p_page IS NULL OR p_page NOT IN ('all','home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation','chinese-investor-guide') THEN
  RAISE EXCEPTION 'invalid investor report filters' USING ERRCODE='22023';
 END IF;
 first_day:=last_day-(p_days-1);
 WITH signal_rows AS (
  SELECT day,page,locale,event,sum(total)::bigint AS total FROM public.investor_daily_signals
   WHERE day BETWEEN first_day AND last_day AND (p_locale='all' OR locale=p_locale) AND (p_page='all' OR page=p_page)
   GROUP BY day,page,locale,event
 ), referral_rows AS (
  SELECT day,source,sum(total)::bigint AS total FROM public.investor_ai_referral_daily
   WHERE day BETWEEN first_day AND last_day
   GROUP BY day,source
 ), test_rows AS (
  SELECT day,page,locale,event,sum(total)::bigint AS total FROM public.investor_daily_test_signals
   WHERE day BETWEEN first_day AND last_day AND (p_locale='all' OR locale=p_locale) AND (p_page='all' OR page=p_page)
   GROUP BY day,page,locale,event
 ), lead_source AS (
  SELECT (created_at AT TIME ZONE 'Asia/Riyadh')::date AS day,locale,
    CASE WHEN origin_path IS NULL THEN 'packages'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') IN ('/','') THEN 'home'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/packages/?$' THEN 'packages'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/insights/?$' THEN 'insights'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/insights/' THEN 'insight'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/services/(misa-license|company-formation|corporate-banking|contract-drafting|premium-residency|investment-funds)/?$'
       THEN split_part(regexp_replace(origin_path,'^/(en|zh)(/|$)','/'),'/',3)
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/guides/(company-formation-timeline|saudi-arabia-vs-uae-company-formation|chinese-investor-guide)/?$'
       THEN split_part(regexp_replace(origin_path,'^/(en|zh)(/|$)','/'),'/',3)
      ELSE 'unknown' END AS page
   FROM public.package_requests
   WHERE created_at >= (first_day::timestamp AT TIME ZONE 'Asia/Riyadh')
     AND created_at < ((last_day+1)::timestamp AT TIME ZONE 'Asia/Riyadh')
     AND (p_locale='all' OR locale=p_locale)
 ), leads AS (
  SELECT day,page,locale,count(*) AS total FROM lead_source WHERE p_page='all' OR page=p_page GROUP BY day,page,locale
 )
 SELECT jsonb_build_object('from',first_day,'to',last_day,
 'firstRecordedDay',(SELECT min(day) FROM public.investor_daily_signals),
 'guidesMeasurementStart','2026-12-29',
 'aiReferralsMeasurementStart','2026-12-29',
 'testSignals',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY day,page,locale,event) FROM test_rows t),'[]'::jsonb),
 'aiReferrals',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY day,source) FROM referral_rows r),'[]'::jsonb),
 'signals',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY day,page,locale,event) FROM signal_rows s),'[]'::jsonb),
 'requests',coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY day,page,locale) FROM leads l),'[]'::jsonb))
 INTO payload;
 RETURN payload;
END $$;
REVOKE ALL ON FUNCTION public.read_investor_daily_report(integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_investor_daily_report(integer,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
