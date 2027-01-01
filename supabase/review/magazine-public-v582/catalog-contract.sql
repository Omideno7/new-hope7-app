-- REVIEW ONLY. No migration, backfill, website change or activation.
do $$ begin if current_setting('nh7.review_only',true) is distinct from 'synthetic-public-magazine-v582' then raise exception 'isolated_public_magazine_review_required';end if;end $$;

-- Existing owner authority is mandatory; no new roles, grants to source tables, or storage.
create table private.nh7_magazine_month_v582 (
 month text primary key check(month ~ '^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$'),
 revision integer not null default 0 check(revision>=0)
);
create table private.nh7_magazine_asset_v582 (
 month text not null check(month ~ '^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$'),
 language text not null check(language in('fa','en','hr')),
 sha text not null check(sha ~ '^[0-9a-f]{64}$'),
 bytes integer not null check(bytes between 10 and 20971520),
 pages integer not null check(pages between 1 and 300),
 cover_sha text not null check(cover_sha ~ '^[0-9a-f]{64}$'),
 legacy boolean not null default false,
 active boolean not null default true,
 verified_at timestamptz not null default now(),
 primary key(month,language,sha)
);
create table private.nh7_magazine_issue_v582 (
 month text not null references private.nh7_magazine_month_v582(month),
 language text not null check(language in('fa','en','hr')),
 title text not null check(length(btrim(title)) between 1 and 160 and title !~ '[[:cntrl:]]'),
 sha text not null check(sha ~ '^[0-9a-f]{64}$'),
 bytes integer not null check(bytes between 10 and 20971520),
 pages integer not null check(pages between 1 and 300),
 cover_sha text not null check(cover_sha ~ '^[0-9a-f]{64}$'),
 published boolean not null default false,
 updated_by uuid not null,
 updated_at timestamptz not null default now(),
 primary key(month,language)
);
alter table private.nh7_magazine_month_v582 enable row level security;
alter table private.nh7_magazine_asset_v582 enable row level security;
alter table private.nh7_magazine_issue_v582 enable row level security;
revoke all on private.nh7_magazine_month_v582,private.nh7_magazine_asset_v582,private.nh7_magazine_issue_v582 from public,anon,authenticated,service_role;
create index nh7_magazine_public_v582 on private.nh7_magazine_issue_v582(language,month desc) where published;

-- Mutable legacy paths only for the six independently matched owner originals.
-- Future source must be content-addressed, never an externally supplied URL.
create function private.nh7_magazine_legacy_v582(p_month text,p_lang text,p_sha text,p_bytes integer,p_pages integer,p_cover_sha text)
returns boolean language sql immutable set search_path='' as $$
 select exists(select 1 from (values
 ('2027-01','fa','6e01afe6742e9204a61b7cccfa936e1d54e946b0fcdd490437afb671ac680f6a',731155,15,'2edfcb2e2fb6f16c2ae1145733aaac8b2399dcedfeb38f6eb651e3caa121f790'),
 ('2027-01','en','ae0a05bf33d67f63fafb0cb8a85c3f66b28303e9b9598184d7041c9e746dd465',967823,15,'1f8c9fb5c989819721517edaa9e14ef623db94d0cdbf9cac1e37f353570c82ac'),
 ('2027-01','hr','e805cbc142f58354fb7dc9b547871c91b6a82b2464832ab84360773e56612ed6',837809,15,'d37870ee77b36bf52beac376c4cd935b5dcead9a6844afcb4b3ca54b6de120e4'),
 ('2026-12','fa','705d96e3c56bf905c415eb4002fd2e99f1bd6468d7a337ab7a2b9a77e25523fc',4249444,14,'29c3b4ac1d225ba589609e1037c14c9e372303e21e345394ab837c944d8925d2'),
 ('2026-12','en','b7e418e647a93030bca078fdb29a17599c2162c59d062e9f9da0ffb2169d0f51',3556396,14,'220a9714536045bc9ee58480e3f87b6bc8128a2ffd39f2ba2581b0eb8c1375e4'),
 ('2026-12','hr','beefc10fd084d4f55ce6d1bc6b46f0ebc7f51d3ffd5a4956c85dc120831e4366',2739140,14,'907e86ac1ffc177b37f3632a33506d3a1f8bc73d474aba2272c782b36803bed2')
 ) v(m,l,s,b,p,c) where (v.m,v.l,v.s,v.b,v.p,v.c)=(p_month,p_lang,p_sha,p_bytes,p_pages,p_cover_sha))
$$;
revoke all on function private.nh7_magazine_legacy_v582(text,text,text,integer,integer,text) from public,anon,authenticated,service_role;

-- Only the isolated service/approved verifier may attest externally hosted bytes.
-- The calling service must independently fetch and verify PDF/cover bytes. SQL does not fetch.
-- No automatic publication; no overwrite or reactivation of revoked attestations.
create function public.nh7_service_register_magazine_asset_v582(p_month text,p_language text,p_sha text,p_bytes integer,p_pages integer,p_cover_sha text,p_legacy boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.nh7_magazine_asset_v582;
begin
 if p_legacy is null or (p_legacy and not private.nh7_magazine_legacy_v582(p_month,p_language,p_sha,p_bytes,p_pages,p_cover_sha)) then raise exception 'invalid_legacy_asset';end if;
 insert into private.nh7_magazine_asset_v582(month,language,sha,bytes,pages,cover_sha,legacy)
 values(p_month,p_language,p_sha,p_bytes,p_pages,p_cover_sha,p_legacy) on conflict do nothing;
 select * into a from private.nh7_magazine_asset_v582 where month=p_month and language=p_language and sha=p_sha for update;
 if not found or not a.active or (a.bytes,a.pages,a.cover_sha,a.legacy) is distinct from (p_bytes,p_pages,p_cover_sha,p_legacy) then raise exception 'magazine_asset_conflict';end if;
 return jsonb_build_object('contract',582,'month',a.month,'language',a.language,'sha',a.sha,'verified',true);
end $$;
revoke all on function public.nh7_service_register_magazine_asset_v582(text,text,text,integer,integer,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_register_magazine_asset_v582(text,text,text,integer,integer,text,boolean) to service_role;

-- Revocation only withdraws app publication and prevents re-attestation of the same version.
-- Website already-public copies cannot be recalled here; no asset deletion.
create function public.nh7_service_revoke_magazine_asset_v582(p_month text,p_language text,p_sha text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform 1 from private.nh7_magazine_month_v582 where month=p_month for update;
 update private.nh7_magazine_asset_v582 set active=false where month=p_month and language=p_language and sha=p_sha and active;
 if not found then return false;end if;
 update private.nh7_magazine_issue_v582 set published=false where month=p_month and language=p_language and sha=p_sha and published;
 if found then update private.nh7_magazine_month_v582 set revision=revision+1 where month=p_month;end if;
 return true;
end $$;
revoke all on function public.nh7_service_revoke_magazine_asset_v582(text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_revoke_magazine_asset_v582(text,text,text) to service_role;

-- Narrow public metadata only, strict language, bounded keyset/optional exact month.
-- Missing translations are absent, never borrowed from other languages.
create function public.nh7_public_magazines_v582(p_language text,p_limit integer default 12,p_before_month text default null,p_month text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare results jsonb; next_month text;
begin
 if p_language is null or p_language not in('fa','en','hr') or p_limit is null or p_limit not between 1 and 24
 or (p_before_month is not null and p_before_month !~ '^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$')
 or (p_month is not null and (p_month !~ '^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$' or p_before_month is not null)) then raise exception 'invalid_magazine_filter';end if;
 with selected as (
   select i.month,i.language,i.title,i.sha,i.bytes,i.pages,i.cover_sha,a.legacy
   from private.nh7_magazine_issue_v582 i join private.nh7_magazine_asset_v582 a on (a.month,a.language,a.sha,a.bytes,a.pages,a.cover_sha)=(i.month,i.language,i.sha,i.bytes,i.pages,i.cover_sha)
   where i.published and a.active and i.language=p_language and (p_before_month is null or i.month<p_before_month) and (p_month is null or i.month=p_month)
   order by i.month desc limit p_limit+1
 ), page as (select * from selected order by month desc limit p_limit)
 select coalesce((select jsonb_agg(to_jsonb(page) order by month desc) from page),'[]'::jsonb),
 case when (select count(*) from selected)>p_limit then (select min(month) from page) else null end into results,next_month;
 return jsonb_build_object('contract',582,'language',p_language,'items',results,'next_month',next_month);
end $$;
revoke all on function public.nh7_public_magazines_v582(text,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_public_magazines_v582(text,integer,text,text) to anon,authenticated;

-- Owner-only monthly directory: read exact month, or bounded list. Draft/verified state
-- is explicit and never returned by the public catalog.
create function public.nh7_admin_magazine_months_v582(p_limit integer default 12,p_before_month text default null,p_month text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare results jsonb; next_month text;
begin
 if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) then raise exception 'owner_required' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 24
 or (p_before_month is not null and p_before_month !~ '^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$')
 or (p_month is not null and (p_month !~ '^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$' or p_before_month is not null)) then raise exception 'invalid_magazine_filter';end if;
 with selected as (
  select month,revision from private.nh7_magazine_month_v582 where (p_month is null or month=p_month) and (p_before_month is null or month<p_before_month) order by month desc limit p_limit+1
 ), page as (select * from selected order by month desc limit p_limit),
 rows as (select p.month,p.revision,coalesce((select jsonb_agg(jsonb_build_object('language',i.language,'title',i.title,'sha',i.sha,'bytes',i.bytes,'pages',i.pages,'cover_sha',i.cover_sha,'published',i.published,'verified',coalesce(a.active,false),'legacy',coalesce(a.legacy,false)) order by i.language)
 from private.nh7_magazine_issue_v582 i left join private.nh7_magazine_asset_v582 a on (a.month,a.language,a.sha,a.bytes,a.pages,a.cover_sha)=(i.month,i.language,i.sha,i.bytes,i.pages,i.cover_sha)
 where i.month=p.month),'[]'::jsonb) as issues from page p)
 select coalesce((select jsonb_agg(to_jsonb(rows) order by month desc) from rows),'[]'::jsonb),
 case when (select count(*) from selected)>p_limit then (select min(month) from page) else null end into results,next_month;
 return jsonb_build_object('contract',582,'items',results,'next_month',next_month);
end $$;
revoke all on function public.nh7_admin_magazine_months_v582(integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_magazine_months_v582(integer,text,text) to authenticated;

-- One atomic save per month, 1..3 distinct translations, exact expected revision.
-- Drafts can exist without verified asset; explicit publication cannot.
create function public.nh7_admin_save_magazine_month_v582(p_month text,p_expected_revision integer,p_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); current_rev integer; e jsonb; l text; s text; c text; t text; b integer; p integer; pub boolean; seen text[]:='{}';
begin
 if actor is null or not coalesce(private.nh7_admin_is_owner_v350(),false) then raise exception 'owner_required' using errcode='42501';end if;
 if p_month is null or p_month !~ '^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$' or p_expected_revision is null or p_expected_revision<0
 or p_changes is null or jsonb_typeof(p_changes)<>'array' or jsonb_array_length(p_changes) not between 1 and 3 or octet_length(p_changes::text)>8192 then raise exception 'invalid_magazine_change';end if;
 insert into private.nh7_magazine_month_v582(month) values(p_month) on conflict do nothing;
 select revision into current_rev from private.nh7_magazine_month_v582 where month=p_month for update;
 if current_rev<>p_expected_revision then raise exception 'magazine_revision_changed';end if;
 for e in select value from jsonb_array_elements(p_changes) loop
  if jsonb_typeof(e)<>'object' or not(e ?& array['language','title','sha','bytes','pages','cover_sha','published']) or (select count(*) from jsonb_object_keys(e))<>7
   or jsonb_typeof(e->'language')<>'string' or jsonb_typeof(e->'title')<>'string' or jsonb_typeof(e->'sha')<>'string' or jsonb_typeof(e->'cover_sha')<>'string'
   or jsonb_typeof(e->'bytes')<>'number' or jsonb_typeof(e->'pages')<>'number' or jsonb_typeof(e->'published')<>'boolean'
   or (e->>'bytes')!~'^[0-9]{1,8}$' or (e->>'pages')!~'^[0-9]{1,3}$' then raise exception 'invalid_magazine_change';end if;
  l:=e->>'language';t:=btrim(e->>'title');s:=e->>'sha';c:=e->>'cover_sha';b:=(e->>'bytes')::integer;p:=(e->>'pages')::integer;pub:=(e->>'published')::boolean;
  if l not in('fa','en','hr') or l=any(seen) or length(t) not between 1 and 160 or t~'[[:cntrl:]]' or s!~'^[0-9a-f]{64}$' or c!~'^[0-9a-f]{64}$' or b not between 10 and 20971520 or p not between 1 and 300 then raise exception 'invalid_magazine_change';end if;
  seen:=array_append(seen,l);
  if pub then
   perform 1 from private.nh7_magazine_asset_v582 where month=p_month and language=l and sha=s and bytes=b and pages=p and cover_sha=c and active for share;
   if not found then raise exception 'magazine_asset_not_verified';end if;
  end if;
  insert into private.nh7_magazine_issue_v582(month,language,title,sha,bytes,pages,cover_sha,published,updated_by)
  values(p_month,l,t,s,b,p,c,pub,actor)
  on conflict(month,language) do update set title=excluded.title,sha=excluded.sha,bytes=excluded.bytes,pages=excluded.pages,cover_sha=excluded.cover_sha,published=excluded.published,updated_by=excluded.updated_by,updated_at=now();
 end loop;
 update private.nh7_magazine_month_v582 set revision=revision+1 where month=p_month;
 return jsonb_build_object('contract',582,'month',p_month,'revision',current_rev+1,'saved',cardinality(seen));
end $$;
revoke all on function public.nh7_admin_save_magazine_month_v582(text,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_save_magazine_month_v582(text,integer,jsonb) to authenticated;

-- Review-only owner attestation gateway. The server verifies the caller's
-- access token with Auth and supplies that UUID, never a body-supplied actor.
-- Require explicit current owner membership (no email-only legacy fallback).
-- The same owner and exact saved draft are locked and rechecked at commit.
create function private.nh7_magazine_check_owner_draft_v582(p_actor uuid,p_month text,p_expected_revision integer,p_language text,p_sha text,p_bytes integer,p_pages integer,p_cover_sha text,p_legacy boolean)
returns void language plpgsql security definer set search_path='' as $$
declare current_rev integer;
begin
 perform 1 from private.nh7_admin_members_v350 m join auth.users u on u.id=m.user_id
 where m.user_id=p_actor and m.role='owner' and m.is_active and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<=now()) for share of m,u;
 if not found then raise exception 'owner_required' using errcode='42501';end if;
 if p_expected_revision is null or p_expected_revision<1 or p_legacy is null or
 (p_legacy and not private.nh7_magazine_legacy_v582(p_month,p_language,p_sha,p_bytes,p_pages,p_cover_sha)) then
 raise exception 'invalid_magazine_change';end if;
 select revision into current_rev from private.nh7_magazine_month_v582 where month=p_month for update;
 if not found or current_rev<>p_expected_revision then raise exception 'magazine_revision_changed';end if;
 perform 1 from private.nh7_magazine_issue_v582 i where (i.month,i.language,i.sha,i.bytes,i.pages,i.cover_sha)=
 (p_month,p_language,p_sha,p_bytes,p_pages,p_cover_sha);
 if not found then raise exception 'magazine_draft_changed';end if;
end $$;
revoke all on function private.nh7_magazine_check_owner_draft_v582(uuid,text,integer,text,text,integer,integer,text,boolean) from public,anon,authenticated,service_role;

-- A single rolling window per explicit owner. No user identifiers in public
-- responses; a failed fetch still consumes one costly-attempt permit.
create table private.nh7_magazine_verify_window_v582 (
 actor uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null,
 attempts integer not null check(attempts between 1 and 6)
);
alter table private.nh7_magazine_verify_window_v582 enable row level security;
revoke all on private.nh7_magazine_verify_window_v582 from public,anon,authenticated,service_role;
create function public.nh7_service_prepare_magazine_verification_v582(p_actor uuid,p_month text,p_expected_revision integer,p_language text,p_sha text,p_bytes integer,p_pages integer,p_cover_sha text,p_legacy boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare t timestamptz:=clock_timestamp(); admitted integer;
begin
 perform private.nh7_magazine_check_owner_draft_v582(p_actor,p_month,p_expected_revision,p_language,p_sha,p_bytes,p_pages,p_cover_sha,p_legacy);
 insert into private.nh7_magazine_verify_window_v582 as w(actor,window_start,attempts) values(p_actor,t,1)
 on conflict(actor) do update set
 window_start=case when w.window_start<=t-interval '10 minutes' then t else w.window_start end,
 attempts=case when w.window_start<=t-interval '10 minutes' then 1 else w.attempts+1 end
 where w.window_start<=t-interval '10 minutes' or w.attempts<6
 returning attempts into admitted;
 return admitted is not null;
end $$;
revoke all on function public.nh7_service_prepare_magazine_verification_v582(uuid,text,integer,text,text,integer,integer,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_prepare_magazine_verification_v582(uuid,text,integer,text,text,integer,integer,text,boolean) to service_role;
create function public.nh7_service_attest_magazine_draft_v582(p_actor uuid,p_month text,p_expected_revision integer,p_language text,p_sha text,p_bytes integer,p_pages integer,p_cover_sha text,p_legacy boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.nh7_magazine_check_owner_draft_v582(p_actor,p_month,p_expected_revision,p_language,p_sha,p_bytes,p_pages,p_cover_sha,p_legacy);
 return public.nh7_service_register_magazine_asset_v582(p_month,p_language,p_sha,p_bytes,p_pages,p_cover_sha,p_legacy);
end $$;
revoke all on function public.nh7_service_attest_magazine_draft_v582(uuid,text,integer,text,text,integer,integer,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_attest_magazine_draft_v582(uuid,text,integer,text,text,integer,integer,text,boolean) to service_role;
