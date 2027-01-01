-- REVIEW ONLY: public sermon language/catalog and single-recording signing contract.
-- No deployment, no backfill, no Storage policy change. Synthetic fixtures only.
do $$ begin if current_setting('nh7.review_only',true) is distinct from 'synthetic-public-sermon-v581' then raise exception 'isolated_public_sermon_review_required';end if;end $$;

-- One reviewed recording can legitimately contain two spoken languages. Keep a single
-- object reference and independently approved metadata/cover per language, not two copies.
create table private.nh7_sermon_recording_v581 (
 sermon_id uuid primary key references public.sermons(id) on delete cascade,
 audio_path text not null unique,
 audio_object_id uuid not null,
 audio_object_updated_at timestamptz not null
);
create table private.nh7_sermon_publication_v581 (
 sermon_id uuid not null references private.nh7_sermon_recording_v581(sermon_id) on delete cascade,
 audio_language text not null check(audio_language in ('fa','en','hr')),
 public_listening boolean not null default false,
 cover_url text,
 cover_object_id uuid,
 cover_object_updated_at timestamptz,
 reviewed_by uuid not null,
 reviewed_at timestamptz not null default now(),
 primary key(sermon_id,audio_language),
 check ((cover_url is null and cover_object_id is null and cover_object_updated_at is null) or
        (cover_url is not null and cover_object_id is not null and cover_object_updated_at is not null))
);
alter table private.nh7_sermon_recording_v581 enable row level security;
alter table private.nh7_sermon_publication_v581 enable row level security;
revoke all on table private.nh7_sermon_recording_v581,private.nh7_sermon_publication_v581 from public,anon,authenticated,service_role;
create index nh7_sermon_publication_lang_v581 on private.nh7_sermon_publication_v581(audio_language,sermon_id) where public_listening;

-- All published recordings in the reviewed live metadata are exact messages/ objects
-- under the private church-audio bucket, mp3/m4a, no encoded path/query/fragment.
-- Reject ambiguous URL/path syntax, other buckets/hosts, school/library and unsafe extensions.
create function private.nh7_sermon_object_path_v581(p_url text,p_bucket text)
returns text language plpgsql immutable set search_path='' as $$
declare prefix text; object_path text;
begin
 if p_bucket not in('church-audio','nh7-sermon-covers') or p_url is null then return null;end if;
 prefix:='https://gpzcwffxnddhaeaogdyo.supabase.co/storage/v1/object/public/'||p_bucket||'/';
 if left(p_url,length(prefix))<>prefix then return null;end if;
 object_path:=substr(p_url,length(prefix)+1);
 if length(object_path)<1 or length(object_path)>1024 or object_path like '/%' or object_path like '%/' or strpos(object_path,'//')>0 or strpos(object_path,chr(92))>0 or object_path ~ '[[:cntrl:]%?#]' or object_path ~ '(^|/)\.{1,2}(/|$)' then return null;end if;
 if p_bucket='church-audio' and (left(object_path,9)<>'messages/' or object_path !~* '\.(m4a|mp3)$') then return null;end if;
 if p_bucket='nh7-sermon-covers' and object_path !~* '\.(webp|png|jpe?g|avif)$' then return null;end if;
 return object_path;
end $$;
revoke all on function private.nh7_sermon_object_path_v581(text,text) from public,anon,authenticated,service_role;

-- Owner explicitly classifies a recording (not its translated title), confirms public
-- listening and chooses its own language cover. The captured object id+version prevents
-- silent re-publication when its audio path or asset is replaced. No bulk write/backfill.
create function public.nh7_admin_sermon_classify_v581(p_sermon_id uuid,p_audio_language text,p_public_listening boolean default false,p_cover_url text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.sermons; v_audio_path text; cover_path text; a storage.objects; c storage.objects;
begin
 if actor is null or not coalesce(private.nh7_admin_is_owner_v350(),false) then raise exception 'owner_required' using errcode='42501';end if;
 if p_audio_language is null or p_audio_language not in('fa','en','hr') or p_public_listening is null then raise exception 'invalid_sermon_language_or_access';end if;
 select * into s from public.sermons where id=p_sermon_id for update;
 if not found then raise exception 'sermon_not_found';end if;
 if p_public_listening and not s.is_published then raise exception 'sermon_not_published';end if;
 -- Owner asked guest access for sermons, not the existing School assignments category.
 if p_public_listening and s.category_id='266ea7a2-c1cb-4847-bd53-c8c8341817b0'::uuid then raise exception 'school_recording_private';end if;
 v_audio_path:=private.nh7_sermon_object_path_v581(s.audio_url,'church-audio');
 if v_audio_path is null then raise exception 'unapproved_audio_path';end if;
 select * into a from storage.objects where bucket_id='church-audio' and name=v_audio_path;
 if not found or a.updated_at is null then raise exception 'audio_object_not_found';end if;
 if p_cover_url is not null then
   cover_path:=private.nh7_sermon_object_path_v581(p_cover_url,'nh7-sermon-covers');
   if cover_path is null then raise exception 'unapproved_cover_path';end if;
   select * into c from storage.objects where bucket_id='nh7-sermon-covers' and name=cover_path;
   if not found or c.updated_at is null then raise exception 'cover_object_not_found';end if;
 end if;
 -- Reclassifying one language after asset replacement must NOT silently reactivate other
 -- formerly approved languages. Clear the public flag on ALL old language approvals
 -- when the exact recording version changes; preserve their labels for Admin review.
 if exists(select 1 from private.nh7_sermon_recording_v581 r where r.sermon_id=s.id and (r.audio_path,r.audio_object_id,r.audio_object_updated_at) is distinct from (v_audio_path,a.id,a.updated_at)) then
  update private.nh7_sermon_publication_v581 m set public_listening=false where m.sermon_id=s.id;
 end if;
 insert into private.nh7_sermon_recording_v581(sermon_id,audio_path,audio_object_id,audio_object_updated_at) values(s.id,v_audio_path,a.id,a.updated_at)
 on conflict(sermon_id) do update set audio_path=excluded.audio_path,audio_object_id=excluded.audio_object_id,audio_object_updated_at=excluded.audio_object_updated_at;
 insert into private.nh7_sermon_publication_v581(sermon_id,audio_language,public_listening,cover_url,cover_object_id,cover_object_updated_at,reviewed_by,reviewed_at)
 values(s.id,p_audio_language,p_public_listening,p_cover_url,c.id,c.updated_at,actor,now())
 on conflict(sermon_id,audio_language) do update set public_listening=excluded.public_listening,cover_url=excluded.cover_url,cover_object_id=excluded.cover_object_id,cover_object_updated_at=excluded.cover_object_updated_at,reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at;
 return jsonb_build_object('id',s.id,'audio_language',p_audio_language,'public_listening',p_public_listening,'cover_url',p_cover_url);
end $$;
revoke all on function public.nh7_admin_sermon_classify_v581(uuid,text,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_sermon_classify_v581(uuid,text,boolean,text) to authenticated;

-- Private view only. Both catalog and signer consume exactly the same eligibility
-- predicate. No storage grant/bucket change; public and private media remain separate.
create view private.nh7_public_sermon_eligible_v581 with (security_invoker=true) as
 select s.id,s.category_id,m.audio_language,s.sort_order,coalesce(s.published_at,'2000-01-01T00:00:00Z'::timestamptz) as published_at,
  case m.audio_language when 'fa' then s.title_fa when 'en' then s.title_en else s.title_hr end as title,
  case m.audio_language when 'fa' then s.description_fa when 'en' then s.description_en else s.description_hr end as description,
  case m.audio_language when 'fa' then cat.name_fa when 'en' then cat.name_en else cat.name_hr end as category_name,
  s.duration_seconds,s.duration_minutes,r.audio_path,
  case when co.id is not null then m.cover_url else null end as cover_url
 from private.nh7_sermon_publication_v581 m
 join public.sermons s on s.id=m.sermon_id and s.is_published
 join private.nh7_sermon_recording_v581 r on r.sermon_id=m.sermon_id
 join storage.objects ao on ao.bucket_id='church-audio' and ao.name=r.audio_path and ao.id=r.audio_object_id and ao.updated_at=r.audio_object_updated_at
 left join public.sermon_categories cat on cat.id=s.category_id
 left join storage.objects co on co.bucket_id='nh7-sermon-covers' and co.name=private.nh7_sermon_object_path_v581(m.cover_url,'nh7-sermon-covers') and co.id=m.cover_object_id and co.updated_at=m.cover_object_updated_at
 where m.public_listening and s.category_id is distinct from '266ea7a2-c1cb-4847-bd53-c8c8341817b0'::uuid and private.nh7_sermon_object_path_v581(s.audio_url,'church-audio')=r.audio_path and (s.category_id is null or cat.is_active);
revoke all on table private.nh7_public_sermon_eligible_v581 from public,anon,authenticated,service_role;

-- Owner-only editor revision is an opaque digest of the recording, category, actual
-- object versions and prior language rows. No raw path or owner UID in the directory.
create function private.nh7_sermon_review_revision_v581(p_id uuid)
returns text language sql stable set search_path='' as $$
 select md5(jsonb_build_object('row',to_jsonb(s),'category',to_jsonb(cat),'asset',jsonb_build_array(a.id,a.updated_at),'legacy_cover',jsonb_build_array(c.id,c.updated_at),'languages',
 coalesce((select jsonb_agg(jsonb_build_object('row',to_jsonb(m),'asset',jsonb_build_array(co.id,co.updated_at)) order by m.audio_language)
 from private.nh7_sermon_publication_v581 m left join storage.objects co on co.bucket_id='nh7-sermon-covers' and co.name=private.nh7_sermon_object_path_v581(m.cover_url,'nh7-sermon-covers') where m.sermon_id=s.id),'[]'::jsonb))::text)
 from public.sermons s left join public.sermon_categories cat on cat.id=s.category_id
 left join storage.objects a on a.bucket_id='church-audio' and a.name=private.nh7_sermon_object_path_v581(s.audio_url,'church-audio')
 left join storage.objects c on c.bucket_id='nh7-sermon-covers' and c.name=private.nh7_sermon_object_path_v581(s.cover_url,'nh7-sermon-covers') where s.id=p_id
$$;
revoke all on function private.nh7_sermon_review_revision_v581(uuid) from public,anon,authenticated,service_role;

-- Suggestions only: exact category identity AND its three observed labels, confirmed
-- by owner on Jan 1. Renamed/inactive/unknown category => no suggestion, never a write.
create function private.nh7_sermon_language_suggestion_v581(p_id uuid,p_fa text,p_en text,p_hr text,p_active boolean)
returns jsonb language sql immutable set search_path='' as $$
 select case
 when p_active is not true then '[]'::jsonb
 when p_id='6c717085-e2da-4b90-ba27-3c9a669acda9'::uuid and (p_fa,p_en,p_hr)=('فارسی و انگلیسی','persian and english','perziski i engeleski') then '["fa","en"]'::jsonb
 when p_id='e9b49ed3-ca57-4c1e-952f-73046e45e556'::uuid and (p_fa,p_en,p_hr)=('انگلیسی و کرواسی','English & Croatian','Engeleski i Hrvatski') then '["en","hr"]'::jsonb
 when p_id='d62ad78c-d352-44b4-91dc-8974070eb324'::uuid and (p_fa,p_en,p_hr)=('انگلیسی','English','Engeleski') then '["en"]'::jsonb
 else '[]'::jsonb end
$$;
revoke all on function private.nh7_sermon_language_suggestion_v581(uuid,text,text,text,boolean) from public,anon,authenticated,service_role;

-- Owner admin directory: no unauthorised title or classification disclosure. Empty
-- classification stays empty rather than pretending that a translated title is audio.
create function public.nh7_admin_sermon_classifications_v581(p_limit integer default 60,p_offset integer default 0,p_sermon_id uuid default null,p_query text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; page_size integer:=least(100,greatest(1,coalesce(p_limit,60))); page_offset integer:=coalesce(p_offset,0); has_more boolean;
begin
 if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) then raise exception 'owner_required' using errcode='42501';end if;
 if page_offset<0 or page_offset>10000 or length(coalesce(p_query,''))>100 then raise exception 'invalid_sermon_page';end if;
 with candidates as (
  select s.id,s.title_fa,s.title_en,s.title_hr,s.is_published,s.sort_order,s.category_id,
   cat.name_fa as category_name_fa,cat.name_en as category_name_en,cat.name_hr as category_name_hr,
   s.category_id='266ea7a2-c1cb-4847-bd53-c8c8341817b0'::uuid as school_private,
   (s.category_id is null or cat.is_active is true) as category_active,
   exists(select 1 from storage.objects a where a.bucket_id='church-audio' and a.name=private.nh7_sermon_object_path_v581(s.audio_url,'church-audio') and a.updated_at is not null) as audio_available,
   private.nh7_sermon_language_suggestion_v581(s.category_id,cat.name_fa,cat.name_en,cat.name_hr,cat.is_active) as suggested_languages,
   private.nh7_sermon_review_revision_v581(s.id) as revision,
   coalesce((select jsonb_agg(jsonb_build_object('audio_language',m.audio_language,'public_listening',m.public_listening,'eligible',exists(select 1 from private.nh7_public_sermon_eligible_v581 v where v.id=m.sermon_id and v.audio_language=m.audio_language),'approved_cover_url',m.cover_url) order by m.audio_language) from private.nh7_sermon_publication_v581 m where m.sermon_id=s.id),'[]'::jsonb) as classifications,
   case when exists(select 1 from storage.objects c where c.bucket_id='nh7-sermon-covers' and c.name=private.nh7_sermon_object_path_v581(s.cover_url,'nh7-sermon-covers') and c.updated_at is not null) then s.cover_url else null end as existing_cover_url
  from public.sermons s left join public.sermon_categories cat on cat.id=s.category_id
  where (p_sermon_id is null or s.id=p_sermon_id)
   and (nullif(btrim(p_query),'') is null or strpos(lower(coalesce(s.title_fa,'')||' '||coalesce(s.title_en,'')||' '||coalesce(s.title_hr,'')||' '||coalesce(cat.name_fa,'')||' '||coalesce(cat.name_en,'')||' '||coalesce(cat.name_hr,'')),lower(btrim(p_query)))>0)
  order by s.sort_order,s.id limit page_size+1 offset page_offset
 ), page as (select * from candidates order by sort_order,id limit page_size)
 select coalesce((select jsonb_agg(to_jsonb(x) order by x.sort_order,x.id) from page x),'[]'::jsonb),(select count(*)>page_size from candidates) into rows,has_more;
 return jsonb_build_object('contract',581,'items',rows,'offset',page_offset,'limit',page_size,'has_more',has_more);
end $$;
revoke all on function public.nh7_admin_sermon_classifications_v581(integer,integer,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_sermon_classifications_v581(integer,integer,uuid,text) to authenticated;

-- One explicit Save, one transaction, max three distinct reviewed languages. A stale
-- editor cannot overwrite another owner edit, changed category, or replaced audio.
-- No partial bilingual save, no auto-publication, no legacy sermon or storage writes.
create function public.nh7_admin_sermon_save_languages_v581(p_sermon_id uuid,p_expected_revision text,p_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.sermons; entry jsonb; lng text; listen boolean; cover text; old private.nh7_sermon_publication_v581; changed integer:=0;
begin
 if actor is null or not coalesce(private.nh7_admin_is_owner_v350(),false) then raise exception 'owner_required' using errcode='42501';end if;
 if p_expected_revision is null or p_expected_revision !~ '^[a-f0-9]{32}$' or p_changes is null or jsonb_typeof(p_changes)<>'array' or jsonb_array_length(p_changes) not between 1 and 3 or octet_length(p_changes::text)>8192 then raise exception 'invalid_sermon_changes';end if;
 for entry in select value from jsonb_array_elements(p_changes) loop
  if jsonb_typeof(entry)<>'object' or not (entry ?& array['audio_language','public_listening','cover_url']) or (entry-array['audio_language','public_listening','cover_url'])<>'{}'::jsonb or jsonb_typeof(entry->'audio_language')<>'string' or (entry->>'audio_language') not in('fa','en','hr') or jsonb_typeof(entry->'public_listening')<>'boolean' or jsonb_typeof(entry->'cover_url') not in('null','string') then raise exception 'invalid_sermon_changes';end if;
 end loop;
 if (select count(distinct value->>'audio_language') from jsonb_array_elements(p_changes))<>jsonb_array_length(p_changes) then raise exception 'duplicate_sermon_language';end if;
 select * into s from public.sermons where id=p_sermon_id for update;
 if not found then raise exception 'sermon_not_found';end if;
 if private.nh7_sermon_review_revision_v581(s.id) is distinct from p_expected_revision then raise exception 'sermon_review_changed' using errcode='40001';end if;
 -- Lock current audio and category against replacement/rename for the transaction.
 perform 1 from storage.objects where bucket_id='church-audio' and name=private.nh7_sermon_object_path_v581(s.audio_url,'church-audio') for share;
 perform 1 from public.sermon_categories where id=s.category_id for share;
 if private.nh7_sermon_review_revision_v581(s.id) is distinct from p_expected_revision then raise exception 'sermon_review_changed' using errcode='40001';end if;
 for entry in select value from jsonb_array_elements(p_changes) loop
  lng:=entry->>'audio_language';listen:=(entry->>'public_listening')::boolean;cover:=entry->>'cover_url';
  select * into old from private.nh7_sermon_publication_v581 where sermon_id=s.id and audio_language=lng;
  if listen and (s.is_published is not true or (s.category_id is not null and not exists(select 1 from public.sermon_categories where id=s.category_id and is_active))) then raise exception 'sermon_not_published';end if;
  -- Revocation stays available even if a previously approved audio/cover was removed.
  if not listen and found and old.cover_url is not distinct from cover then
   update private.nh7_sermon_publication_v581 set public_listening=false,reviewed_by=actor,reviewed_at=now() where sermon_id=s.id and audio_language=lng;
  else
   perform public.nh7_admin_sermon_classify_v581(s.id,lng,listen,cover);
  end if;
  changed:=changed+1;
 end loop;
 return jsonb_build_object('contract',581,'id',s.id,'saved',changed);
end $$;
revoke all on function public.nh7_admin_sermon_save_languages_v581(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_sermon_save_languages_v581(uuid,text,jsonb) to authenticated;

-- Guest and signed-in people see only explicitly approved recordings in the selected
-- language; translated titles are not evidence of recording language. No audio path,
-- tokens, owner identity, private data or other URLs in the response.
create function public.nh7_public_sermon_catalog_v581(p_language text,p_limit integer default 30,p_category uuid default null,p_query text default null,p_after_sort integer default null,p_after_at timestamptz default null,p_after_id uuid default null,p_sermon_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare page_size integer:=least(60,greatest(1,coalesce(p_limit,30))); result jsonb; next_cursor jsonb; categories jsonb;
begin
 if p_language is null or p_language not in('fa','en','hr') then raise exception 'invalid_sermon_language';end if;
 if length(coalesce(p_query,''))>100 or (num_nonnulls(p_after_sort,p_after_at,p_after_id) not in(0,3)) then raise exception 'invalid_sermon_filter';end if;
 with matches as (
  select v.* from private.nh7_public_sermon_eligible_v581 v
  where v.audio_language=p_language and (p_category is null or v.category_id=p_category) and (p_sermon_id is null or v.id=p_sermon_id)
    and (nullif(btrim(p_query),'') is null or strpos(lower(coalesce(v.title,'')),lower(btrim(p_query)))>0)
    and (p_after_id is null or v.sort_order>p_after_sort or (v.sort_order=p_after_sort and (v.published_at<p_after_at or (v.published_at=p_after_at and v.id>p_after_id))))
  order by v.sort_order,v.published_at desc,v.id limit page_size+1
 ), page as (select * from matches order by sort_order,published_at desc,id limit page_size)
 select coalesce((select jsonb_agg(jsonb_build_object('id',id,'category_id',category_id,'category_name',category_name,'audio_language',audio_language,'title',title,'description',description,'cover_url',cover_url,'duration_seconds',duration_seconds,'duration_minutes',duration_minutes,'sort_order',sort_order,'published_at',published_at) order by sort_order,published_at desc,id) from page),'[]'::jsonb),
 case when (select count(*) from matches)>page_size then (select jsonb_build_object('sort',sort_order,'at',published_at,'id',id) from page order by sort_order desc,published_at,id desc limit 1) else null end
 into result,next_cursor;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id),'[]'::jsonb) into categories from (select distinct v.category_id id,v.category_name name from private.nh7_public_sermon_eligible_v581 v where v.audio_language=p_language and v.category_id is not null order by name,id limit 100) c;
 return jsonb_build_object('contract',581,'language',p_language,'items',result,'categories',categories,'next_cursor',next_cursor);
end $$;
revoke all on function public.nh7_public_sermon_catalog_v581(text,integer,uuid,text,integer,timestamptz,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.nh7_public_sermon_catalog_v581(text,integer,uuid,text,integer,timestamptz,uuid,uuid) to anon,authenticated;

-- Server-side signer RPC. The caller cannot supply a path or bucket. Only the exact
-- currently-approved recording id/language resolves to one object; no session required
-- for the PUBLIC edge endpoint, but this privileged RPC is never a guest API.
create function public.nh7_public_sermon_asset_v581(p_sermon_id uuid,p_language text)
returns text language sql stable security definer set search_path='' as $$
 select audio_path from private.nh7_public_sermon_eligible_v581 where id=p_sermon_id and audio_language=p_language
$$;
revoke all on function public.nh7_public_sermon_asset_v581(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.nh7_public_sermon_asset_v581(uuid,text) to service_role;
