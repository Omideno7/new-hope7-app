-- REVIEW ONLY: versioned daily source metadata, no migration, import or activation.
do $$ begin if current_setting('nh7.review_only',true) is distinct from 'synthetic-daily-calendar-v583' then raise exception 'isolated_daily_review_required';end if;end $$;
create table private.nh7_daily_series_v583(
 kind text not null check(kind in('word','faith')),language text not null check(language in('fa','en','hr')),
 revision integer not null default 0 check(revision>=0),active_version uuid,draft_version uuid,
 primary key(kind,language)
);
create table private.nh7_daily_version_v583(
 id uuid primary key default gen_random_uuid(),kind text not null,language text not null,
 sha text not null check(sha ~ '^[a-f0-9]{64}$'),bytes integer not null check(bytes between 10 and 20971520),
 pages integer not null check(pages between 1 and 1000),width_mpt integer not null check(width_mpt between 100000 and 2000000),
 height_mpt integer not null check(height_mpt between 100000 and 2000000),
 anchor date,manifest_sha text not null check(manifest_sha ~ '^[a-f0-9]{64}$'),
 owner_id uuid not null,created_at timestamptz not null default now(),verified_at timestamptz,
 foreign key(kind,language) references private.nh7_daily_series_v583(kind,language),
 unique(kind,language,id),check((kind='word' and anchor is null) or (kind='faith' and anchor is not null and anchor between '2020-01-01' and '2100-12-31'))
);
alter table private.nh7_daily_series_v583
 add foreign key(kind,language,active_version) references private.nh7_daily_version_v583(kind,language,id),
 add foreign key(kind,language,draft_version) references private.nh7_daily_version_v583(kind,language,id);
create table private.nh7_daily_entry_v583(version_id uuid not null references private.nh7_daily_version_v583(id) on delete cascade,day integer not null check(day between 1 and 435),segments jsonb not null,primary key(version_id,day));
alter table private.nh7_daily_series_v583 enable row level security;
alter table private.nh7_daily_version_v583 enable row level security;
alter table private.nh7_daily_entry_v583 enable row level security;
revoke all on private.nh7_daily_series_v583,private.nh7_daily_version_v583,private.nh7_daily_entry_v583 from public,anon,authenticated,service_role;

create function private.nh7_daily_position_v583(p_kind text,p_date date,p_anchor date)
returns jsonb language plpgsql immutable set search_path='' as $$
declare n integer;
begin
 if p_date is null or p_date not between '2020-01-01' and '2100-12-31' then raise exception 'invalid_civil_date';end if;
 if p_kind='word' and p_anchor is null then
  n:=make_date(2021,extract(month from p_date)::int,case when extract(month from p_date)=2 and extract(day from p_date)=29 then 28 else extract(day from p_date)::int end)-date '2021-01-01'+1;
  return jsonb_build_object('day',n,'total',365,'cycle',extract(year from p_date)::int::text,'date',p_date);
 elsif p_kind='faith' and p_anchor between '2020-01-01' and '2100-12-31' then
  n:=p_date-p_anchor;if n<0 then return null;end if;
  return jsonb_build_object('day',n%435+1,'total',435,'cycle',(n/435+1)::text,'date',p_date);
 end if;
 raise exception 'invalid_daily_kind';
end $$;
revoke all on function private.nh7_daily_position_v583(text,date,date) from public,anon,authenticated,service_role;

-- Explicit active owner + confirmed account, no metadata or email fallback.
create function private.nh7_daily_owner_v583(p_actor uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from auth.users u join private.nh7_admin_members_v350 m on m.user_id=u.id where u.id=p_actor and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) and m.role='owner' and m.is_active for share of u,m) then raise exception 'owner_required';end if;
end $$;
revoke all on function private.nh7_daily_owner_v583(uuid) from public,anon,authenticated,service_role;

-- Exact bounded canonical manifest, integers in thousandths of PDF points.
-- Whole manifest validated and staged atomically; no legacy table or published data touched.
create function private.nh7_daily_stage_v583(p_actor uuid,p_kind text,p_lang text,p_expected_revision integer,p_sha text,p_bytes integer,p_pages integer,p_width integer,p_height integer,p_anchor date,p_items jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.nh7_daily_series_v583;v uuid;dig text;item jsonb;seg jsonb;idx integer:=0;prior_page integer;pg integer;rect jsonb;x0 integer;y0 integer;x1 integer;y1 integer;
begin
 perform private.nh7_daily_owner_v583(p_actor);
 if p_kind is null or p_kind not in('word','faith') or p_lang is null or p_lang not in('fa','en','hr') or p_expected_revision is null or p_expected_revision<0 or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 10 and 20971520 or p_pages is null or p_pages not between 1 and 1000 or p_width is null or p_width not between 100000 and 2000000 or p_height is null or p_height not between 100000 and 2000000 or (p_kind='word' and p_anchor is not null) or (p_kind='faith' and (p_anchor is null or p_anchor not between '2020-01-01' and '2100-12-31')) then raise exception 'invalid_daily_source';end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or octet_length(p_items::text)>524288 or jsonb_array_length(p_items)<>(case when p_kind='word' then 365 else 435 end) then raise exception 'invalid_daily_manifest';end if;
 for item in select value from jsonb_array_elements(p_items) loop
  idx:=idx+1;prior_page:=0;
  if jsonb_typeof(item)<>'object' or (select array_agg(k order by k) from jsonb_object_keys(item) k) is distinct from array['day','segments']::text[] or jsonb_typeof(item->'day') is distinct from 'number' or item->>'day'<>idx::text or jsonb_typeof(item->'segments') is distinct from 'array' or jsonb_array_length(item->'segments') not between 1 and 4 then raise exception 'invalid_daily_manifest';end if;
  for seg in select value from jsonb_array_elements(item->'segments') loop
   if jsonb_typeof(seg)<>'object' or (select array_agg(k order by k) from jsonb_object_keys(seg) k) is distinct from array['p','rect']::text[] or jsonb_typeof(seg->'p') is distinct from 'number' or seg->>'p' !~ '^[1-9][0-9]{0,3}$' or jsonb_typeof(seg->'rect') is distinct from 'array' or jsonb_array_length(seg->'rect')<>4 then raise exception 'invalid_daily_segment';end if;
   pg:=(seg->>'p')::int;rect:=seg->'rect';
   if pg<=prior_page or pg>p_pages or exists(select 1 from jsonb_array_elements(rect) a where jsonb_typeof(a)<>'number' or a::text !~ '^(0|[1-9][0-9]{0,6})$') then raise exception 'invalid_daily_segment';end if;
   x0:=(rect->>0)::int;y0:=(rect->>1)::int;x1:=(rect->>2)::int;y1:=(rect->>3)::int;
   if x0>=x1 or y0>=y1 or x1>p_width or y1>p_height then raise exception 'invalid_daily_segment';end if;
   prior_page:=pg;
  end loop;
 end loop;
 insert into private.nh7_daily_series_v583(kind,language) values(p_kind,p_lang) on conflict do nothing;
 select * into s from private.nh7_daily_series_v583 where kind=p_kind and language=p_lang for update;
 if s.revision<>p_expected_revision or s.draft_version is not null or (p_kind='faith' and s.revision<>0) then raise exception 'daily_revision_or_draft_changed';end if;
 dig:=encode(sha256(convert_to(p_items::text,'UTF8')),'hex');
 if exists(select 1 from private.nh7_daily_version_v583 v0 where v0.id=s.active_version and (v0.sha,v0.bytes,v0.pages,v0.width_mpt,v0.height_mpt,v0.manifest_sha)=(p_sha,p_bytes,p_pages,p_width,p_height,dig)) then raise exception 'daily_source_unchanged';end if;
 insert into private.nh7_daily_version_v583(kind,language,sha,bytes,pages,width_mpt,height_mpt,anchor,manifest_sha,owner_id)
 values(p_kind,p_lang,p_sha,p_bytes,p_pages,p_width,p_height,p_anchor,dig,p_actor) returning id into v;
 insert into private.nh7_daily_entry_v583(version_id,day,segments) select v,(x->>'day')::int,x->'segments' from jsonb_array_elements(p_items) x;
 update private.nh7_daily_series_v583 set draft_version=v where kind=p_kind and language=p_lang;
 return jsonb_build_object('contract',583,'version',v,'revision',s.revision,'manifest_sha',dig,'entries',idx,'verified',false);
end $$;
revoke all on function private.nh7_daily_stage_v583(uuid,text,text,integer,text,integer,integer,integer,integer,date,jsonb) from public,anon,authenticated,service_role;
-- Owner updates daily word only; faith initial import is a trusted service operation.
create function public.nh7_admin_stage_daily_word_v583(p_lang text,p_expected_revision integer,p_sha text,p_bytes integer,p_pages integer,p_width integer,p_height integer,p_items jsonb)
returns jsonb language sql security definer set search_path='' as $$
 select private.nh7_daily_stage_v583(auth.uid(),'word',p_lang,p_expected_revision,p_sha,p_bytes,p_pages,p_width,p_height,null,p_items)
$$;
revoke all on function public.nh7_admin_stage_daily_word_v583(text,integer,text,integer,integer,integer,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_stage_daily_word_v583(text,integer,text,integer,integer,integer,integer,jsonb) to authenticated;
create function public.nh7_service_stage_faith_v583(p_actor uuid,p_lang text,p_sha text,p_bytes integer,p_pages integer,p_width integer,p_height integer,p_anchor date,p_items jsonb)
returns jsonb language sql security definer set search_path='' as $$
 select private.nh7_daily_stage_v583(p_actor,'faith',p_lang,0,p_sha,p_bytes,p_pages,p_width,p_height,p_anchor,p_items)
$$;
revoke all on function public.nh7_service_stage_faith_v583(uuid,text,text,integer,integer,integer,integer,date,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_stage_faith_v583(uuid,text,text,integer,integer,integer,integer,date,jsonb) to service_role;
-- Trust boundary: independent external verifier must attest exact saved source
-- bytes, page dimensions, regions, canonical manifest digest and unchanged text.
-- No automatic publication. Only current draft and explicit owner proof.
create function public.nh7_service_attest_daily_v583(p_actor uuid,p_kind text,p_lang text,p_revision integer,p_version uuid,p_sha text,p_manifest_sha text)
returns boolean language plpgsql security definer set search_path='' as $$
declare s private.nh7_daily_series_v583;v private.nh7_daily_version_v583;
begin
 perform private.nh7_daily_owner_v583(p_actor);
 select * into s from private.nh7_daily_series_v583 where kind=p_kind and language=p_lang for update;
 if not found or s.revision is distinct from p_revision or s.draft_version is distinct from p_version or p_version is null then raise exception 'daily_revision_or_draft_changed';end if;
 select * into v from private.nh7_daily_version_v583 where id=p_version for update;
 if not found or v.owner_id<>p_actor or v.sha is distinct from p_sha or v.manifest_sha is distinct from p_manifest_sha then raise exception 'daily_attestation_mismatch';end if;
 update private.nh7_daily_version_v583 set verified_at=coalesce(verified_at,now()) where id=p_version;
 return true;
end $$;
revoke all on function public.nh7_service_attest_daily_v583(uuid,text,text,integer,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_attest_daily_v583(uuid,text,text,integer,uuid,text,text) to service_role;
-- Explicitly activate a reviewed draft in a single transaction. Faith can be
-- activated once only, never silently replaced. Word old versions remain immutable.
create function public.nh7_admin_activate_daily_v583(p_kind text,p_lang text,p_revision integer,p_version uuid,p_manifest_sha text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.nh7_daily_series_v583;v private.nh7_daily_version_v583;
begin
 perform private.nh7_daily_owner_v583(auth.uid());
 select * into s from private.nh7_daily_series_v583 where kind=p_kind and language=p_lang for update;
 if not found or p_version is null or s.revision is distinct from p_revision or s.draft_version is distinct from p_version or (p_kind='faith' and s.revision<>0) then raise exception 'daily_revision_or_draft_changed';end if;
 select * into v from private.nh7_daily_version_v583 where id=p_version for update;
 if not found or v.verified_at is null or v.manifest_sha is distinct from p_manifest_sha or v.owner_id<>auth.uid() then raise exception 'daily_source_not_verified';end if;
 update private.nh7_daily_series_v583 set active_version=p_version,draft_version=null,revision=revision+1 where kind=p_kind and language=p_lang;
 return jsonb_build_object('contract',583,'version',p_version,'revision',p_revision+1);
end $$;
revoke all on function public.nh7_admin_activate_daily_v583(text,text,integer,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_activate_daily_v583(text,text,integer,uuid,text) to authenticated;

-- One public metadata row per exact kind/language/date; no accounts or raw URLs,
-- no private data/archived version/whole-year download. Absence is explicit.
create function public.nh7_public_daily_v583(p_kind text,p_lang text,p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v private.nh7_daily_version_v583;pos jsonb;entry jsonb;rev integer;
begin
 if p_kind is null or p_kind not in('word','faith') or p_lang is null or p_lang not in('fa','en','hr') or p_date is null or p_date not between '2020-01-01' and '2100-12-31' then raise exception 'invalid_daily_filter';end if;
 select a.* into v from private.nh7_daily_series_v583 s join private.nh7_daily_version_v583 a on a.id=s.active_version where s.kind=p_kind and s.language=p_lang and a.verified_at is not null;
 if not found then return jsonb_build_object('contract',583,'kind',p_kind,'language',p_lang,'status','unconfigured','date',p_date);end if;
 pos:=private.nh7_daily_position_v583(p_kind,p_date,v.anchor);
 if pos is null then return jsonb_build_object('contract',583,'kind',p_kind,'language',p_lang,'status','not_started','date',p_date,'anchor',v.anchor);end if;
 select e.segments into entry from private.nh7_daily_entry_v583 e where e.version_id=v.id and e.day=(pos->>'day')::int;
 if not found then raise exception 'daily_active_manifest_incomplete';end if;
 return jsonb_build_object('contract',583,'kind',p_kind,'language',p_lang,'status','ready','date',p_date,'anchor',v.anchor,'version',v.id,'position',pos,'sha',v.sha,'bytes',v.bytes,'pages',v.pages,'width_mpt',v.width_mpt,'height_mpt',v.height_mpt,'segments',entry);
end $$;
revoke all on function public.nh7_public_daily_v583(text,text,date) from public,anon,authenticated,service_role;
grant execute on function public.nh7_public_daily_v583(text,text,date) to anon,authenticated;

-- Explicit offline download, only for the exact currently active verified version.
-- Normal per-date requests above do not fetch or expose the whole manifest.
create function public.nh7_public_daily_download_v583(p_kind text,p_lang text,p_version uuid,p_sha text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v private.nh7_daily_version_v583;items jsonb;raw text;
begin
 if p_kind is null or p_kind not in('word','faith') or p_lang is null or p_lang not in('fa','en','hr') or p_version is null or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' then raise exception 'invalid_daily_download';end if;
 select a.* into v from private.nh7_daily_series_v583 s join private.nh7_daily_version_v583 a on a.id=s.active_version where s.kind=p_kind and s.language=p_lang and a.id=p_version and a.sha=p_sha and a.verified_at is not null;
 if not found then raise exception 'daily_download_not_current';end if;
 select jsonb_agg(jsonb_build_object('day',e.day,'segments',e.segments) order by e.day) into items from private.nh7_daily_entry_v583 e where e.version_id=v.id;
 raw:=items::text;
 if raw is null or jsonb_array_length(items)<>(case when p_kind='word' then 365 else 435 end) or octet_length(raw)>524288 or encode(sha256(convert_to(raw,'UTF8')),'hex')<>v.manifest_sha then raise exception 'daily_active_manifest_incomplete';end if;
 return jsonb_build_object('contract',583,'kind',p_kind,'language',p_lang,'version',v.id,'anchor',v.anchor,'sha',v.sha,'bytes',v.bytes,'pages',v.pages,'width_mpt',v.width_mpt,'height_mpt',v.height_mpt,'manifest_sha',v.manifest_sha,'manifest',raw);
end $$;
revoke all on function public.nh7_public_daily_download_v583(text,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_public_daily_download_v583(text,text,uuid,text) to anon,authenticated;

-- Owner status: one exact series, no entire corpus or archived rows returned.
create function public.nh7_admin_daily_status_v583(p_kind text,p_lang text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.nh7_daily_series_v583;draft jsonb;
begin
 -- This read authority check is kept in the same audited owner gate.
 perform private.nh7_daily_owner_v583(auth.uid());
 if p_kind is null or p_kind not in('word','faith') or p_lang is null or p_lang not in('fa','en','hr') then raise exception 'invalid_daily_filter';end if;
 select * into s from private.nh7_daily_series_v583 where kind=p_kind and language=p_lang;
 if not found then return jsonb_build_object('contract',583,'revision',0,'active_version',null,'draft',null);end if;
 select jsonb_build_object('version',v.id,'sha',v.sha,'bytes',v.bytes,'pages',v.pages,'width_mpt',v.width_mpt,'height_mpt',v.height_mpt,'anchor',v.anchor,'manifest_sha',v.manifest_sha,'verified',v.verified_at is not null) into draft from private.nh7_daily_version_v583 v where v.id=s.draft_version;
 return jsonb_build_object('contract',583,'revision',s.revision,'active_version',s.active_version,'draft',draft);
end $$;
revoke all on function public.nh7_admin_daily_status_v583(text,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_daily_status_v583(text,text) to authenticated;
-- Explicitly discard only pending word draft, never active or archived version.
create function public.nh7_admin_discard_daily_word_v583(p_lang text,p_revision integer,p_version uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare s private.nh7_daily_series_v583;
begin
 perform private.nh7_daily_owner_v583(auth.uid());
 select * into s from private.nh7_daily_series_v583 where kind='word' and language=p_lang for update;
 if not found or p_version is null or s.revision is distinct from p_revision or s.draft_version is distinct from p_version or s.active_version is not distinct from p_version then raise exception 'daily_revision_or_draft_changed';end if;
 update private.nh7_daily_series_v583 set draft_version=null where kind='word' and language=p_lang;
 delete from private.nh7_daily_version_v583 where id=p_version and owner_id=auth.uid();
 if not found then raise exception 'owner_required';end if;
 return true;
end $$;
revoke all on function public.nh7_admin_discard_daily_word_v583(text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_discard_daily_word_v583(text,integer,uuid) to authenticated;
-- Service verifier reads one exact pending version to verify externally; no other
-- series or history, owner rechecked. Only canonical digest can attest this copy.
create function public.nh7_service_daily_draft_v583(p_actor uuid,p_kind text,p_lang text,p_revision integer,p_version uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s private.nh7_daily_series_v583;v private.nh7_daily_version_v583;items jsonb;
begin
 perform private.nh7_daily_owner_v583(p_actor);
 select * into s from private.nh7_daily_series_v583 where kind=p_kind and language=p_lang for share;
 if not found or p_version is null or s.revision is distinct from p_revision or s.draft_version is distinct from p_version then raise exception 'daily_revision_or_draft_changed';end if;
 select * into v from private.nh7_daily_version_v583 where id=p_version;
 if not found or v.owner_id<>p_actor then raise exception 'owner_required';end if;
 select jsonb_agg(jsonb_build_object('day',e.day,'segments',e.segments) order by e.day) into items from private.nh7_daily_entry_v583 e where version_id=p_version;
 if encode(sha256(convert_to(items::text,'UTF8')),'hex') is distinct from v.manifest_sha then raise exception 'daily_manifest_drift';end if;
 return jsonb_build_object('contract',583,'kind',p_kind,'language',p_lang,'version',v.id,'revision',s.revision,'sha',v.sha,'bytes',v.bytes,'pages',v.pages,'width_mpt',v.width_mpt,'height_mpt',v.height_mpt,'anchor',v.anchor,'manifest_sha',v.manifest_sha,'items',items);
end $$;
revoke all on function public.nh7_service_daily_draft_v583(uuid,text,text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_daily_draft_v583(uuid,text,text,integer,uuid) to service_role;
create function public.nh7_service_discard_unpublished_faith_v583(p_actor uuid,p_lang text,p_version uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare s private.nh7_daily_series_v583;
begin
 perform private.nh7_daily_owner_v583(p_actor);
 select * into s from private.nh7_daily_series_v583 where kind='faith' and language=p_lang for update;
 if not found or p_version is null or s.revision<>0 or s.active_version is not null or s.draft_version is distinct from p_version then raise exception 'daily_revision_or_draft_changed';end if;
 update private.nh7_daily_series_v583 set draft_version=null where kind='faith' and language=p_lang;
 delete from private.nh7_daily_version_v583 where id=p_version and owner_id=p_actor;
 if not found then raise exception 'owner_required';end if;
 return true;
end $$;
revoke all on function public.nh7_service_discard_unpublished_faith_v583(uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.nh7_service_discard_unpublished_faith_v583(uuid,text,uuid) to service_role;
