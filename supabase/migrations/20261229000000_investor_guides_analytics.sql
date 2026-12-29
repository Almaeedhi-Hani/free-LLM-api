-- Add the two trilingual guides to consent-gated daily aggregate analytics,
-- and a persistent anonymous daily AI-referral counter (day + actual source
-- hostname + aggregate total only; never a full referrer URL, IP, user agent
-- or personal request identifier).
-- Guides and AI-referral measurement start 2026-12-29 (Asia/Riyadh); earlier
-- periods are unmeasured, never zero. No raw events or visitor identifiers.
-- Aggregation over daily rows is SUM(total), never COUNT(*); COUNT(*) below
-- applies only to raw package_requests rows, shown separately in requests.
ALTER TABLE public.investor_daily_signals DROP CONSTRAINT investor_daily_signals_page_check;
ALTER TABLE public.investor_daily_signals ADD CONSTRAINT investor_daily_signals_page_check
 CHECK(page IN ('home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation'));
CREATE TABLE IF NOT EXISTS public.investor_ai_referral_daily (
 day date NOT NULL,
 source text NOT NULL CHECK(source IN ('chatgpt.com','chat.openai.com','claude.ai','perplexity.ai','www.perplexity.ai','gemini.google.com','grok.com','chat.deepseek.com','copilot.microsoft.com')),
 total bigint NOT NULL CHECK(total>0),
 PRIMARY KEY(day,source)
);
ALTER TABLE public.investor_ai_referral_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.investor_ai_referral_daily FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.investor_ai_referral_daily TO service_role;
CREATE OR REPLACE FUNCTION public.increment_investor_ai_referral_daily(p_source text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 INSERT INTO public.investor_ai_referral_daily(day,source,total)
 VALUES ((now() AT TIME ZONE 'Asia/Riyadh')::date,p_source,1)
 ON CONFLICT(day,source) DO UPDATE SET total=investor_ai_referral_daily.total+1;
$$;
REVOKE ALL ON FUNCTION public.increment_investor_ai_referral_daily(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.increment_investor_ai_referral_daily(text) TO service_role;
CREATE OR REPLACE FUNCTION public.read_investor_daily_report(p_days integer,p_locale text DEFAULT 'all',p_page text DEFAULT 'all')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE
 last_day date:=(now() AT TIME ZONE 'Asia/Riyadh')::date;
 first_day date;
 payload jsonb;
BEGIN
 IF p_days IS NULL OR p_days NOT IN (7,30,90) OR p_locale IS NULL OR p_locale NOT IN ('all','ar','en','zh') OR p_page IS NULL OR p_page NOT IN ('all','home','packages','insights','insight','misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds','company-formation-timeline','saudi-arabia-vs-uae-company-formation') THEN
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
 ), lead_source AS (
  SELECT (created_at AT TIME ZONE 'Asia/Riyadh')::date AS day,locale,
    CASE WHEN origin_path IS NULL THEN 'packages'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') IN ('/','') THEN 'home'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/packages/?$' THEN 'packages'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/insights/?$' THEN 'insights'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/insights/' THEN 'insight'
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/services/(misa-license|company-formation|corporate-banking|contract-drafting|premium-residency|investment-funds)/?$'
       THEN split_part(regexp_replace(origin_path,'^/(en|zh)(/|$)','/'),'/',3)
      WHEN regexp_replace(origin_path,'^/(en|zh)(/|$)','/') ~ '^/guides/(company-formation-timeline|saudi-arabia-vs-uae-company-formation)/?$'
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
 'aiReferrals',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY day,source) FROM referral_rows r),'[]'::jsonb),
 'signals',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY day,page,locale,event) FROM signal_rows s),'[]'::jsonb),
 'requests',coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY day,page,locale) FROM leads l),'[]'::jsonb))
 INTO payload;
 RETURN payload;
END $$;
REVOKE ALL ON FUNCTION public.read_investor_daily_report(integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_investor_daily_report(integer,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
