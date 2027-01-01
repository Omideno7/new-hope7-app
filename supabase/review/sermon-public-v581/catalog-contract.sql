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

-- Owner admin directory: no unauthorised title or classification disclosure. Empty
-- classification stays empty rather than pretending that a translated title is audio.
create function public.nh7_admin_sermon_classifications_v581(p_limit integer default 60,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; page_size integer:=least(100,greatest(1,coalesce(p_limit,60))); page_offset integer:=coalesce(p_offset,0);
begin
 if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) then raise exception 'owner_required' using errcode='42501';end if;
 if page_offset<0 or page_offset>10000 then raise exception 'invalid_sermon_page';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.sort_order,x.id),'[]'::jsonb) into rows from (
  select s.id,s.title_fa,s.title_en,s.title_hr,s.is_published,s.sort_order,
    coalesce((select jsonb_agg(jsonb_build_object('audio_language',m.audio_language,'public_listening',m.public_listening,'eligible',exists(select 1 from private.nh7_public_sermon_eligible_v581 v where v.id=m.sermon_id and v.audio_language=m.audio_language),'approved_cover_url',m.cover_url) order by m.audio_language) from private.nh7_sermon_publication_v581 m where m.sermon_id=s.id),'[]'::jsonb) as classifications,
    case when private.nh7_sermon_object_path_v581(s.cover_url,'nh7-sermon-covers') is not null then s.cover_url else null end as existing_cover_url
  from public.sermons s
  order by s.sort_order,s.id limit page_size offset page_offset
 ) x;
 return jsonb_build_object('contract',581,'items',rows,'offset',page_offset,'limit',page_size);
end $$;
revoke all on function public.nh7_admin_sermon_classifications_v581(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.nh7_admin_sermon_classifications_v581(integer,integer) to authenticated;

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
