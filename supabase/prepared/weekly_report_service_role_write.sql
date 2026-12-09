-- Prepared for explicit approval of this production permission change.
-- The trusted weekly worker already reads this table, but its write failed
-- on 2026-12-09 at 00:04:53 UTC: permission denied for table weekly_reports.
-- Do not broaden client roles, RLS or existing public API access.
DO $$
BEGIN
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.weekly_reports'::regclass)
 OR NOT (SELECT rolbypassrls FROM pg_roles WHERE rolname='service_role')
 OR NOT has_table_privilege('service_role','public.weekly_reports','SELECT')
 THEN RAISE EXCEPTION 'weekly_report_write_preconditions_failed'; END IF;
 IF EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r
 WHERE has_any_column_privilege(r,'public.weekly_reports','SELECT,INSERT,UPDATE,REFERENCES')
 OR has_table_privilege(r,'public.weekly_reports','DELETE,TRUNCATE,TRIGGER'))
 THEN RAISE EXCEPTION 'weekly_report_client_access_unexpected'; END IF;
END $$;
GRANT INSERT (week_key,report,generated_at), UPDATE (verified_at)
 ON public.weekly_reports TO service_role;
-- No table-level UPDATE, DELETE, TRUNCATE or grant option.
