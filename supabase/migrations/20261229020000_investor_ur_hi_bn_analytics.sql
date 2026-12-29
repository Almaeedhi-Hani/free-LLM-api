-- Expand the existing InvestorAnalytics system to Urdu, Hindi and Bengali
-- (ur/hi/bn) plus the corporate-bank-account guide page. Same RPCs, same
-- daily aggregate tables, no duplicate tracking system.
-- ur/hi/bn measurement starts 2026-12-29 (Asia/Riyadh) for each language;
-- earlier periods are unmeasured, never zero.
-- Consent-gated, anonymous daily aggregates only; test events stay in
-- investor_daily_test_signals, never inside customer signals/requests.
-- Aggregation over daily rows is SUM(total), never COUNT(*); COUNT(*) in the
-- report applies only to raw package_requests rows, shown separately.
-- The total>0 check is kept, no row is zeroed, no customer data is deleted,
-- and the whole migration runs in one transaction.
BEGIN;
ALTER TABLE public.investor_daily_signals DROP CONSTRAINT IF EXISTS investor_daily_signals_page_check;
ALTER TABLE public.investor_daily_signals ADD CONSTRAINT investor_daily_signals_page_check
 CHECK(page IN ('home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation','chinese-investor-guide','corporate-bank-account'));
ALTER TABLE public.investor_daily_signals DROP CONSTRAINT IF EXISTS investor_daily_signals_locale_check;
ALTER TABLE public.investor_daily_signals ADD CONSTRAINT investor_daily_signals_locale_check
 CHECK(locale IN ('ar','en','zh','ur','hi','bn'));
ALTER TABLE public.investor_daily_test_signals DROP CONSTRAINT IF EXISTS investor_daily_test_signals_page_check;
ALTER TABLE public.investor_daily_test_signals ADD CONSTRAINT investor_daily_test_signals_page_check
 CHECK(page IN ('home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation','chinese-investor-guide','corporate-bank-account'));
ALTER TABLE public.investor_daily_test_signals DROP CONSTRAINT IF EXISTS investor_daily_test_signals_locale_check;
ALTER TABLE public.investor_daily_test_signals ADD CONSTRAINT investor_daily_test_signals_locale_check
 CHECK(locale IN ('ar','en','zh','ur','hi','bn'));
CREATE OR REPLACE FUNCTION public.read_investor_daily_report(p_days integer,p_locale text DEFAULT 'all',p_page text DEFAULT 'all')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE
 last_day date:=(now() AT TIME ZONE 'Asia/Riyadh')::date;
 first_day date;
 payload jsonb;
BEGIN
 IF p_days IS NULL OR p_days NOT IN (7,30,90) OR p_locale IS NULL OR p_locale NOT IN ('all','ar','en','zh','ur','hi','bn') OR p_page IS NULL OR p_page NOT IN ('all','home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation','chinese-investor-guide','corporate-bank-account') THEN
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
  SELECT (created_at AT TIME ZONE 'Asia/Riyadh')::date AS day,
    CASE WHEN origin_path ~ '^/(en|zh|ur|hi|bn)(/|$)' THEN split_part(origin_path,'/',2) ELSE locale END AS locale,
    CASE WHEN origin_path IS NULL THEN 'packages'
      WHEN regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/') IN ('/','') THEN 'home'
      WHEN regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/') ~ '^/packages/?$' THEN 'packages'
      WHEN regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/') ~ '^/insights/?$' THEN 'insights'
      WHEN regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/') ~ '^/insights/' THEN 'insight'
      WHEN regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/') ~ '^/services/(misa-license|company-formation|corporate-banking|contract-drafting|premium-residency|investment-funds)/?$'
       THEN split_part(regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/'),'/',3)
      WHEN regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/') ~ '^/guides/(company-formation-timeline|saudi-arabia-vs-uae-company-formation|chinese-investor-guide|corporate-bank-account)/?$'
       THEN split_part(regexp_replace(origin_path,'^/(en|zh|ur|hi|bn)(/|$)','/'),'/',3)
      ELSE 'unknown' END AS page
   FROM public.package_requests
   WHERE created_at >= (first_day::timestamp AT TIME ZONE 'Asia/Riyadh')
     AND created_at < ((last_day+1)::timestamp AT TIME ZONE 'Asia/Riyadh')
 ), leads AS (
  SELECT day,page,locale,count(*) AS total FROM lead_source WHERE (p_locale='all' OR locale=p_locale) AND (p_page='all' OR page=p_page) GROUP BY day,page,locale
 )
 SELECT jsonb_build_object('from',first_day,'to',last_day,
 'firstRecordedDay',(SELECT min(day) FROM public.investor_daily_signals),
 'guidesMeasurementStart','2026-12-29',
 'aiReferralsMeasurementStart','2026-12-29',
 'localeMeasurementStart',jsonb_build_object('ar','2026-11-25','en','2026-11-25','zh','2026-11-25','ur','2026-12-29','hi','2026-12-29','bn','2026-12-29'),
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
