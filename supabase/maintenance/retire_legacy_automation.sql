-- Explicit owner approval 2026-12-29. Run only after retired routes are live.
-- No CASCADE. All changes in a transaction. Do not delete published materials,
-- contact/cookie settings, GSC, package requests, lead data, current analytics,
-- or any non-investment content_store row.
BEGIN;
DO $$
DECLARE old_job record;
BEGIN
 FOR old_job IN SELECT jobid FROM cron.job WHERE jobname IN
  ('w02-supabase-radar-4h-v1','v3-central-production-once-20261123-2140ksa',
   'v3-production-central-3h','v3-central-recovery-3h') LOOP
  PERFORM cron.unschedule(old_job.jobid);
 END LOOP;
END $$;
-- Old runtime-only RPCs (not GSC, leads or investor analytics).
DROP FUNCTION IF EXISTS
 public.claim_v3_central_tick(timestamptz),
 public.geo_commit_auto_faq(text,jsonb,jsonb),
 public.geo_commit_auto_publication(text,jsonb,jsonb,jsonb),
 public.geo_commit_skill_faq(text,jsonb,jsonb),
 public.geo_commit_skill_publication(text,jsonb,jsonb,jsonb),
 public.geo_publication_contract_version(),
 public.geo_publication_receipt_valid(jsonb,jsonb,jsonb,text,timestamptz),
 public.geo_reserve_gemini_attempt(text,text,text,uuid,integer),
 public.geo_rollback_auto_faq(uuid),
 public.geo_rollback_auto_publication(uuid),
 public.geo_skill_publication_contract_version()
 RESTRICT;
-- All these tables belong exclusively to the pre-2026-12-21 autonomous system.
-- Include FK-related old tables in the same RESTRICT statement; any shared
-- dependency causes a rollback rather than accidental deletion.
DROP TABLE IF EXISTS
 public.agent_goals, public.agent_jobs, public.agent_runs,
 public.ai_citation_panel_observations, public.analysis_runs,
 public.approval_requests, public.audit_logs, public.competitor_observations,
 public.competitors, public.geo_agent_feedback, public.geo_faq_publication_events,
 public.geo_gemini_quota_groups, public.geo_gemini_quota_reservations,
 public.geo_publication_events, public.geo_publication_settings,
 public.geo_technical_task_handoffs, public.keywords, public.opportunities,
 public.page_versions, public.site_pages, public.telegram_ops_deliveries,
 public.telegram_ops_memory, public.telegram_ops_review_intents,
 public.weekly_reports
 RESTRICT;
DROP FUNCTION IF EXISTS public.geo_set_updated_at() RESTRICT;
-- Only the known content row. Retain all approved editorial entries byte-for-byte
-- (including pre-retirement entries now shown to customers), all live FAQs, and
-- any draft created after retirement. The dates were checked before execution.
DO $$
DECLARE prior jsonb; next jsonb; approved_before jsonb; approved_after jsonb;
BEGIN
 SELECT content INTO STRICT prior FROM public.content_store WHERE id=1 FOR UPDATE;
 SELECT coalesce(jsonb_agg(x ORDER BY n),'[]'::jsonb) INTO approved_before
 FROM jsonb_array_elements(prior->'editorialItems') WITH ORDINALITY a(x,n)
 WHERE x->>'status'='approved';
 next:=prior - ARRAY['agent','keywords','geoDrainGuideConsolidation','geoPostPublicationAudit','geoTranslationProgress','draftArchive20261221','faqArchive20261221'];
 next:=jsonb_set(next,'{drafts}',(SELECT coalesce(jsonb_agg(x ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(coalesce(prior->'drafts','[]'::jsonb)) WITH ORDINALITY a(x,n) WHERE NOT (coalesce(x->>'createdAt','') ~ '^2026-(11|12)-' AND x->>'createdAt' < '2026-12-21')));
 next:=jsonb_set(next,'{editorialItems}',(SELECT coalesce(jsonb_agg(x ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(coalesce(prior->'editorialItems','[]'::jsonb)) WITH ORDINALITY a(x,n) WHERE NOT (x->>'status' IN ('pending','rejected') AND coalesce(x->>'createdAt','') ~ '^2026-(11|12)-' AND x->>'createdAt' < '2026-12-21')));
 SELECT coalesce(jsonb_agg(x ORDER BY n),'[]'::jsonb) INTO approved_after
 FROM jsonb_array_elements(next->'editorialItems') WITH ORDINALITY a(x,n)
 WHERE x->>'status'='approved';
 IF approved_before IS DISTINCT FROM approved_after OR prior->'faqs' IS DISTINCT FROM next->'faqs'
   OR prior->'goldenParagraph' IS DISTINCT FROM next->'goldenParagraph'
   OR prior->'contact' IS DISTINCT FROM next->'contact'
   OR prior->'cookiePolicy' IS DISTINCT FROM next->'cookiePolicy'
   OR prior->'searchIntegrations' IS DISTINCT FROM next->'searchIntegrations' THEN
   RAISE EXCEPTION 'Retained content changed: rollback';
 END IF;
 UPDATE public.content_store SET content=jsonb_set(next,'{updatedAt}',to_jsonb(to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))),updated_at=clock_timestamp() WHERE id=1;
END $$;
COMMIT;
