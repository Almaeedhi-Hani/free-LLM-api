\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role BYPASSRLS; END IF;
END $$;
-- Match the verified production role attribute in this disposable transaction.
ALTER ROLE service_role BYPASSRLS;
CREATE TABLE public.weekly_reports(week_key date PRIMARY KEY,report jsonb NOT NULL CHECK(jsonb_typeof(report)='object'),generated_at timestamptz NOT NULL DEFAULT now(),verified_at timestamptz);
ALTER TABLE public.weekly_reports ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.weekly_reports TO service_role;
DO $$ BEGIN
 IF has_any_column_privilege('service_role','public.weekly_reports','INSERT,UPDATE') THEN RAISE EXCEPTION 'fixture writes unexpectedly allowed'; END IF;
END $$;
\ir ../../supabase/prepared/weekly_report_service_role_write.sql
SET LOCAL ROLE service_role;
INSERT INTO public.weekly_reports(week_key,report,generated_at) VALUES ('2026-12-06','{"schemaVersion":1,"week":"2026-12-06"}','2026-12-09T00:00:00Z') ON CONFLICT(week_key) DO NOTHING RETURNING *;
INSERT INTO public.weekly_reports(week_key,report,generated_at) VALUES ('2026-12-06','{"schemaVersion":1,"week":"2026-12-06"}','2026-12-09T00:00:00Z') ON CONFLICT(week_key) DO NOTHING RETURNING *;
UPDATE public.weekly_reports SET verified_at='2026-12-09T00:01:00Z' WHERE week_key='2026-12-06' AND generated_at='2026-12-09T00:00:00Z' AND verified_at IS NULL RETURNING *;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.weekly_reports WHERE verified_at IS NOT NULL)<>1 THEN RAISE EXCEPTION 'verified write not readable'; END IF;
 BEGIN UPDATE public.weekly_reports SET report='{}'; RAISE EXCEPTION 'report overwrite allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN DELETE FROM public.weekly_reports; RAISE EXCEPTION 'delete allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r WHERE has_any_column_privilege(r,'public.weekly_reports','SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r,'public.weekly_reports','DELETE,TRUNCATE,TRIGGER')) THEN RAISE EXCEPTION 'client access granted'; END IF;
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.weekly_reports'::regclass) THEN RAISE EXCEPTION 'RLS disabled'; END IF;
END $$;
ROLLBACK;
SELECT 'WEEKLY_REPORT_LEAST_PRIVILEGE_SQL_PASSED';
