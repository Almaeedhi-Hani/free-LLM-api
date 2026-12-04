\set ON_ERROR_STOP on
\ir ../../scripts/geo-gemini-quota-reservation-staged.sql
begin;
do $$
begin
 if has_function_privilege('anon','public.geo_reserve_gemini_attempt(text,text,text,uuid,integer)','EXECUTE')
 or has_function_privilege('authenticated','public.geo_reserve_gemini_attempt(text,text,text,uuid,integer)','EXECUTE')
 or has_table_privilege('anon','public.geo_gemini_quota_groups','SELECT')
 or has_table_privilege('authenticated','public.geo_gemini_quota_reservations','INSERT') then
  raise exception 'public quota access';
 end if;
end $$;
set local role service_role;
do $$
declare
 p constant text:='gen-lang-client-0708117494';
 a constant text:='gemini-3.1-flash-lite';
 b constant text:='gemini-3.5-flash-lite';
 now_at timestamptz:=clock_timestamp();
 today date:=(now_at at time zone 'America/Los_Angeles')::date;
 base_at timestamptz:=today::timestamp at time zone 'America/Los_Angeles';
 x jsonb;
begin
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api',gen_random_uuid(),100);
 if x->>'reason'<>'quota_scope_unverified' then raise exception 'unconfigured allowed: %',x;end if;
 insert into public.geo_gemini_quota_groups(project_id,quota_group,models,verified_at,expires_at,rpm,tpm,rpd,baseline_day,baseline_requests,baseline_at)
 values(p,'shared-fixture',array[a,b],now_at-interval '2 min',now_at+interval '1 hour',5,1000,20,today,14,base_at);
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api',gen_random_uuid(),100);
 if x->>'reason'<>'quota_evidence_unavailable' then raise exception 'unverified allowed: %',x;end if;
 update public.geo_gemini_quota_groups set enabled=true,free_verified=true,exclusive_usage_verified=true where project_id=p;
 if now_at<base_at+interval '60 seconds' then
  x:=public.geo_reserve_gemini_attempt(p,a,'direct_api',gen_random_uuid(),100);
  if x->>'reason'<>'baseline_minute_hold' then raise exception 'baseline hold missing: %',x;end if;
  return;
 end if;
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api','10000000-0000-4000-8000-000000000001',500);
 if x->>'allowed'<>'true' then raise exception 'valid reservation blocked: %',x;end if;
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api','10000000-0000-4000-8000-000000000001',500);
 if x->>'reason'<>'attempt_already_reserved' then raise exception 'duplicate dispatch: %',x;end if;
 x:=public.geo_reserve_gemini_attempt(p,b,'opencode_agent',gen_random_uuid(),301);
 if x->>'reason'<>'reserve_protected_tpm' then raise exception 'shared token cap bypass: %',x;end if;
 x:=public.geo_reserve_gemini_attempt(p,b,'opencode_agent',gen_random_uuid(),300);
 if x->>'allowed'<>'true' then raise exception 'valid second reservation blocked: %',x;end if;
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api',gen_random_uuid(),1);
 if x->>'reason'<>'reserve_protected_rpd' then raise exception 'shared daily cap bypass: %',x;end if;
 update public.geo_gemini_quota_groups set baseline_requests=0 where project_id=p;
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api',gen_random_uuid(),1);
 if x->>'reason'<>'reserve_protected_tpm' then raise exception 'token reserve bypass: %',x;end if;
 update public.geo_gemini_quota_groups set tpm=2000,rpm=3 where project_id=p;
 x:=public.geo_reserve_gemini_attempt(p,b,'opencode_agent',gen_random_uuid(),1);
 if x->>'reason'<>'reserve_protected_rpm' then raise exception 'shared rpm cap bypass: %',x;end if;
 update public.geo_gemini_quota_groups set cooldown_until=now_at+interval '5 minutes' where project_id=p;
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api',gen_random_uuid(),1);
 if x->>'reason'<>'quota_evidence_unavailable' then raise exception 'cooldown bypass: %',x;end if;
 update public.geo_gemini_quota_groups set cooldown_until=null,verified_at=now_at-interval '2 hours',expires_at=now_at-interval '1 hour' where project_id=p;
 x:=public.geo_reserve_gemini_attempt(p,a,'direct_api',gen_random_uuid(),1);
 if x->>'reason'<>'quota_evidence_unavailable' then raise exception 'stale evidence bypass: %',x;end if;
end $$;
rollback;
