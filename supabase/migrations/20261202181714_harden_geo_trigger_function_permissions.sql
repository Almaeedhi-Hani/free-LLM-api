-- Applied to production under this migration version; platform event trigger is optional locally.
ALTER FUNCTION public.geo_set_updated_at() SET search_path = pg_catalog;
DO $$ BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;
