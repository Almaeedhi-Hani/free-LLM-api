-- Staged schema; do not apply to production before release gates pass.
-- A quota group is verified externally; aliases sharing a quota use ONE row.
-- No API keys, prompts or provider response bodies are stored here.
begin;
create table public.geo_gemini_quota_groups (
 project_id text not null,
 quota_group text not null,
 models text[] not null check (cardinality(models)>0 and models <@ array['gemini-3.1-flash-lite','gemini-3.5-flash-lite']::text[] and array_position(models,null) is null),
 verified_at timestamptz not null,
 expires_at timestamptz not null check(expires_at>verified_at and expires_at<=verified_at+interval '24 hours'),
 free_verified boolean not null default false,
 exclusive_usage_verified boolean not null default false,
 enabled boolean not null default false,
 rpm integer not null check(rpm between 1 and 15),
 tpm integer not null check(tpm between 1 and 250000),
 rpd integer not null check(rpd between 1 and 500),
 baseline_day date not null,
 baseline_requests integer not null check(baseline_requests>=0),
 baseline_at timestamptz not null,
 cooldown_until timestamptz,
 primary key(project_id,quota_group),
 check(baseline_at>= (baseline_day::timestamp at time zone 'America/Los_Angeles')),
 check(baseline_at< ((baseline_day+1)::timestamp at time zone 'America/Los_Angeles'))
);
create table public.geo_gemini_quota_reservations (
 attempt_id uuid primary key,
 project_id text not null,
 quota_group text not null,
 model text not null,
 transport text not null check(transport in ('direct_api','opencode_agent')),
 reserved_at timestamptz not null,
 input_tokens integer not null check(input_tokens>0),
 foreign key(project_id,quota_group) references public.geo_gemini_quota_groups(project_id,quota_group)
);
create index geo_gemini_quota_reservations_scope_time on public.geo_gemini_quota_reservations(project_id,quota_group,reserved_at);
alter table public.geo_gemini_quota_groups enable row level security;
alter table public.geo_gemini_quota_reservations enable row level security;
revoke all on public.geo_gemini_quota_groups,public.geo_gemini_quota_reservations from public,anon,authenticated;
grant select,insert,update on public.geo_gemini_quota_groups to service_role;
grant select,insert on public.geo_gemini_quota_reservations to service_role;
-- Explicit server-role policies also support the isolated PostgreSQL fixture,
-- where service_role deliberately does not have BYPASSRLS.
create policy geo_gemini_quota_group_server on public.geo_gemini_quota_groups for all to service_role using (true) with check (true);
create policy geo_gemini_quota_reservation_server_read on public.geo_gemini_quota_reservations for select to service_role using (true);
create policy geo_gemini_quota_reservation_server_insert on public.geo_gemini_quota_reservations for insert to service_role with check (true);

create function public.geo_reserve_gemini_attempt(
 p_project text,p_model text,p_transport text,p_attempt uuid,p_input_tokens integer
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
 g public.geo_gemini_quota_groups%rowtype;
 n timestamptz;
 d date;
 day_start timestamptz;
 day_used bigint;
 minute_used bigint;
 minute_tokens bigint;
 group_count integer;
begin
 if p_project is distinct from 'gen-lang-client-0708117494'
    or p_attempt is null or p_model is null or p_model not in ('gemini-3.1-flash-lite','gemini-3.5-flash-lite')
    or p_transport is null or p_transport not in ('direct_api','opencode_agent')
    or p_input_tokens is null or p_input_tokens<=0 then
  return jsonb_build_object('allowed',false,'reason','invalid_request');
 end if;
 -- A project-wide lock protects the group mapping as well as shared counters.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('geo_gemini_quota:'||p_project,0));
 n:=pg_catalog.clock_timestamp();
 d:=(n at time zone 'America/Los_Angeles')::date;
 day_start:=d::timestamp at time zone 'America/Los_Angeles';
 -- Never issue a reservation near midnight that could be dispatched on the next quota day.
 if n>=((d+1)::timestamp at time zone 'America/Los_Angeles')-interval '30 seconds' then
  return jsonb_build_object('allowed',false,'reason','daily_reset_hold');
 end if;
 select count(*) into group_count from public.geo_gemini_quota_groups q
 where q.project_id=p_project and p_model=any(q.models);
 if group_count<>1 then return jsonb_build_object('allowed',false,'reason','quota_scope_unverified'); end if;
 select * into g from public.geo_gemini_quota_groups q
 where q.project_id=p_project and p_model=any(q.models) for update;
 if not g.enabled or not g.free_verified or not g.exclusive_usage_verified
    or n<g.verified_at or n>=g.expires_at
    or g.baseline_day<>d or g.baseline_at>n
    or (g.cooldown_until is not null and n<g.cooldown_until) then
  return jsonb_build_object('allowed',false,'reason','quota_evidence_unavailable');
 end if;
 -- Avoid double-dispatch on retries even if an earlier response was lost.
 if exists(select 1 from public.geo_gemini_quota_reservations where attempt_id=p_attempt) then
  return jsonb_build_object('allowed',false,'reason','attempt_already_reserved');
 end if;
 -- Baseline is a conservative externally verified count; count ALL local
 -- reservations for the day too (possible double-counting is fail-safe).
 -- Count a conservative two-minute reservation window to cover bounded dispatch delay.
 -- Allow no call during the first minute after baseline synchronization.
 if n<g.baseline_at+interval '60 seconds' then
  return jsonb_build_object('allowed',false,'reason','baseline_minute_hold');
 end if;
 select count(*) filter(where reserved_at>=day_start),
        count(*) filter(where reserved_at>n-interval '120 seconds'),
        coalesce(sum(input_tokens) filter(where reserved_at>n-interval '120 seconds'),0)
 into day_used,minute_used,minute_tokens
 from public.geo_gemini_quota_reservations
 where project_id=p_project and quota_group=g.quota_group
 and reserved_at>=least(day_start,n-interval '120 seconds');
 if g.baseline_requests+day_used+1>floor(g.rpd*0.8) then
  return jsonb_build_object('allowed',false,'reason','reserve_protected_rpd');
 end if;
 if minute_used+1>floor(g.rpm*0.8) then
  return jsonb_build_object('allowed',false,'reason','reserve_protected_rpm');
 end if;
 if minute_tokens+p_input_tokens>floor(g.tpm*0.8) then
  return jsonb_build_object('allowed',false,'reason','reserve_protected_tpm');
 end if;
 insert into public.geo_gemini_quota_reservations values(p_attempt,p_project,g.quota_group,p_model,p_transport,n,p_input_tokens);
 return jsonb_build_object('allowed',true,'attempt_id',p_attempt,'quota_group',g.quota_group,'day',d);
end;
$$;
revoke all on function public.geo_reserve_gemini_attempt(text,text,text,uuid,integer) from public,anon,authenticated;
grant execute on function public.geo_reserve_gemini_attempt(text,text,text,uuid,integer) to service_role;
commit;
