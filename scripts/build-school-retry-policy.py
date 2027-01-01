"""Generate review-only retry-policy SQL from exact v580 source. No database connection."""
from pathlib import Path
import re,sys,json,hashlib
ROOT=Path(__file__).resolve().parents[1]
src=(ROOT/'supabase/migrations/20261017130000_school_cycles_and_admin_overrides_v580.sql').read_text()
dst=ROOT/'supabase/review/school-progression-v580/retry-policy.sql'
def func(name):
 pattern=r'create (?:or replace )?function '+re.escape(name)+r'\([\s\S]*?as (\$[\w]*\$)[\s\S]*?\1;'
 m=re.search(pattern,src,re.I)
 assert m,name
 return m[0].replace('create function ','create or replace function ',1)
def change(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b)
parts=["""-- REVIEW ONLY: apply in an approved isolated v580 QA database, NEVER Production by this file.
-- No new migration, table, external RPC, role grant or data rewrite.
do $$ begin if current_setting('nh7.review_only',true) is distinct from 'synthetic-school-retry' then raise exception 'isolated_review_fixture_required';end if;end $$;
-- Failed assessment counts keyed by stable lesson/class code within the current UID+course+cycle.
create function private.nh7_school_assessment_budget_v581(p_uid uuid,p_course text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(x.lesson_code,jsonb_build_object('failed',x.failed,'passed',x.passed,'remaining_attempts',case when x.passed then 0 else greatest(0,3-x.failed) end)),'{}'::jsonb)
 from (
  select a.lesson_code,count(*) filter(where not a.passed)::integer as failed,coalesce(bool_or(a.passed),false) as passed
  from public.school_exam_attempts a join public.school_exams e on e.id=a.exam_id
  where p_course='foundation_school' and a.course_code=p_course and e.course_code=p_course
    and e.exam_scope in ('lesson','class') and a.lesson_code=e.lesson_code
    and a.school_cycle=private.nh7_school_cycle_v580(p_uid,p_course)
    and (a.user_id=p_uid or (a.user_id is null and private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=p_uid))
  group by a.lesson_code
 ) x
$$;
revoke all on function private.nh7_school_assessment_budget_v581(uuid,text) from public,anon,authenticated,service_role;
"""]
s=func('private.nh7_school_budget_v580')
s=change(s,'n integer; legacy integer;','n integer; legacy integer; assessments jsonb; lesson_restart boolean;')
s=change(s," return jsonb_build_object('contract',580", """ assessments:=private.nh7_school_assessment_budget_v581(p_uid,p_course);
 select exists(select 1 from jsonb_each(assessments) x where not (x.value->>'passed')::boolean and (x.value->>'remaining_attempts')::integer=0) into lesson_restart;
 return jsonb_build_object('assessment_attempts',assessments,'assessment_restart_required',lesson_restart,'contract',580""")
parts.append(s)
s=func('private.nh7_school_summary_v580')
s=change(s,"when (b->>'remaining_attempts')::integer=0 then 'RESTART_REQUIRED'","when (b->>'remaining_attempts')::integer=0 or coalesce((b->>'assessment_restart_required')::boolean,false) then 'RESTART_REQUIRED'")
parts.append(s)
s=func('public.nh7_school_submit_v580')
s=change(s," final_exam:=e.exam_scope="," b:=private.nh7_school_budget_v580(uid,course);\n if coalesce((b->>'assessment_restart_required')::boolean,false) then raise exception 'school_restart_required';end if;\n final_exam:=e.exam_scope=")
s=change(s,"when final_exam and (b->>'remaining_attempts')::integer=0 then 'RESTART_REQUIRED'","when coalesce((b->>'assessment_restart_required')::boolean,false) or (final_exam and (b->>'remaining_attempts')::integer=0) then 'RESTART_REQUIRED'")
parts.append(s)
s=func('public.nh7_school_exam_session_v340')
s=change(s,"  v_passed boolean := false;","  v_passed boolean := false;\n  v_budget jsonb; v_assessment jsonb; v_limited boolean; v_final boolean;")
s=change(s,"  return jsonb_build_object(\n    'ok',true,","""  v_budget:=private.nh7_school_budget_v580(v_uid,coalesce(v_exam.course_code,'foundation_school'));
  v_limited:=v_exam.course_code='foundation_school' and v_exam.exam_scope in ('lesson','class');
  v_final:=v_exam.exam_scope='course' and v_exam.course_code='foundation_school' and v_exam.lesson_code='course:foundation_school';
  v_assessment:=v_budget->'assessment_attempts'->v_exam.lesson_code;
  if coalesce((v_budget->>'assessment_restart_required')::boolean,false) then v_questions:='[]'::jsonb;end if;
  return jsonb_build_object(
    'ok',true,""")
s=change(s,"'budget',private.nh7_school_budget_v580(v_uid,coalesce(v_exam.course_code,'foundation_school')),'school_cycle',private.nh7_school_cycle_v580(v_uid,coalesce(v_exam.course_code,'foundation_school')),'unlimited_attempts',not (v_exam.exam_scope='course' and v_exam.course_code='foundation_school' and v_exam.lesson_code='course:foundation_school'),","'budget',v_budget,'school_cycle',private.nh7_school_cycle_v580(v_uid,coalesce(v_exam.course_code,'foundation_school')),'unlimited_attempts',not (v_limited or v_final),")
s=change(s,"'remaining_attempts',case when not (v_exam.exam_scope='course' and v_exam.course_code='foundation_school' and v_exam.lesson_code='course:foundation_school') then null else (private.nh7_school_budget_v580(v_uid,coalesce(v_exam.course_code,'foundation_school'))->>'remaining_attempts')::integer end,","'remaining_attempts',case when v_final then (v_budget->>'remaining_attempts')::integer when v_limited then coalesce((v_assessment->>'remaining_attempts')::integer,3) else null end,")
parts.append(s)
s=func('public.nh7_school_class_exam_session_v351')
s=change(s,"jsonb_build_object('unlimited_attempts',true,'school_cycle',private.nh7_school_cycle_v580(v_uid,'foundation_school'))","jsonb_build_object('unlimited_attempts',false,'school_cycle',private.nh7_school_cycle_v580(v_uid,'foundation_school'))")
s=change(s,"and jsonb_typeof(v_base->'exam')='object';","and jsonb_typeof(v_base->'exam')='object' and not coalesce((private.nh7_school_budget_v580(v_uid,'foundation_school')->>'assessment_restart_required')::boolean,false);")
parts.append(s)
s=func('public.nh7_school_final_exam_session_v351')
s=change(s,"v_ready:=not v_passed and v_remaining>0;","v_ready:=not v_passed and v_remaining>0 and not coalesce((private.nh7_school_budget_v580(v_uid,v_course)->>'assessment_restart_required')::boolean,false);\n      if not v_ready then v_questions:='[]'::jsonb;end if;")
parts.append(s)
# Direct REST/table paths must not use a previous academic cycle. Existing permissive
# policies still decide identity, role and safe writes; restrictive policies only narrow.
parts.append("""-- Archive isolation: no direct client access to closed-cycle activity, including
-- legacy email and existing broad admin SELECT. Owner-only history RPC is unchanged.
-- Fail closed if a client can directly resolve functions in the private schema.
do $$ begin
 if has_schema_privilege('authenticated','private','USAGE') or has_schema_privilege('anon','private','USAGE') then raise exception 'private_schema_client_usage';end if;
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('school_progress','school_assignments','school_exam_attempts') and c.relrowsecurity and not c.relforcerowsecurity) <>3 then raise exception 'school_rls_baseline_required';end if;
end $$;
create function private.nh7_school_active_row_v581(p_uid uuid,p_email text,p_course text,p_cycle integer,p_lesson_code text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare row_owner uuid; row_course text;
begin
 if auth.uid() is null or p_cycle is null then return false;end if;
 row_owner:=private.nh7_school_activity_owner_v580(p_uid,p_email);
 if row_owner is null then return false;end if;
 row_course:=case when p_lesson_code is null then p_course when p_lesson_code like 'course:%' then substr(p_lesson_code,8) else coalesce((select l.course_code from public.school_lessons l where l.lesson_code=p_lesson_code limit 1),'foundation_school') end;
 return p_cycle=private.nh7_school_cycle_v580(row_owner,row_course);
end $$;
revoke all on function private.nh7_school_active_row_v581(uuid,text,text,integer,text) from public,anon,authenticated,service_role;
-- RLS expressions resolve the function at DDL time. No private schema USAGE,
-- base-table grant, public RPC, or privilege to access arbitrary rows is added.
grant execute on function private.nh7_school_active_row_v581(uuid,text,text,integer,text) to authenticated;
create policy nh7_school_active_cycle_client_v581 on public.school_progress as restrictive for all to authenticated
 using(private.nh7_school_active_row_v581(user_id,user_email,null,school_cycle,lesson_code))
 with check(private.nh7_school_active_row_v581(user_id,user_email,null,school_cycle,lesson_code));
create policy nh7_school_active_cycle_client_v581 on public.school_assignments as restrictive for all to authenticated
 using(private.nh7_school_active_row_v581(user_id,user_email,course_code,school_cycle,null))
 with check(private.nh7_school_active_row_v581(user_id,user_email,course_code,school_cycle,null));
create policy nh7_school_active_cycle_client_v581 on public.school_exam_attempts as restrictive for all to authenticated
 using(private.nh7_school_active_row_v581(user_id,user_email,course_code,school_cycle,null))
 with check(private.nh7_school_active_row_v581(user_id,user_email,course_code,school_cycle,null));
create policy nh7_school_activity_no_anon_v581 on public.school_progress as restrictive for all to anon using(false) with check(false);
create policy nh7_school_activity_no_anon_v581 on public.school_assignments as restrictive for all to anon using(false) with check(false);
create policy nh7_school_activity_no_anon_v581 on public.school_exam_attempts as restrictive for all to anon using(false) with check(false);
""")
# Legacy v350 definer read endpoints must not bypass the active v580 view fence.
# Retain signature/output family, centralize authorization and cycle logic in v351.
parts.append("""create or replace function public.nh7_school_class_exam_session_v350(p_class_key text)
returns jsonb language sql stable security definer set search_path='' as $$select public.nh7_school_class_exam_session_v351(p_class_key)$$;
create or replace function public.nh7_school_final_exam_session_v350(p_course_code text default 'foundation_school')
returns jsonb language sql stable security definer set search_path='' as $$select public.nh7_school_final_exam_session_v351(p_course_code)$$;
create or replace function public.nh7_school_path_state_v350()
returns jsonb language sql stable security definer set search_path='' as $$select public.nh7_school_path_state_v351()$$;
revoke all on function public.nh7_school_class_exam_session_v350(text),public.nh7_school_final_exam_session_v350(text),public.nh7_school_path_state_v350() from public,anon;
grant execute on function public.nh7_school_class_exam_session_v350(text),public.nh7_school_final_exam_session_v350(text),public.nh7_school_path_state_v350() to authenticated;
""")
# Legacy SECURITY DEFINER contracts captured as metadata only (Jan 1, 2027).
# Preserve their exact DTOs/defaults/notification text; restrict all activity reads
# to the current UID+cycle. Require exact definitions/ACL before staged activation.
legacy=json.loads((ROOT/'scripts/fixtures/school-legacy-live-v581.json').read_text())['functions']
legacy={x['proname']:x for x in legacy}
keys={'nh7_school_requirements_v372','nh7_school_requirements_v380','nh7_school_gate_for_email_v373','nh7_school_gate_for_email_v381','nh7_submit_school_assignment_v372','nh7_admin_delete_school_assignment','nh7_admin_review_assignment_v237','nh7_admin_school_assignments_feed','nh7_admin_school_assignments_feed_v237','nh7_admin_school_assignments_feed_v238'}
assert set(legacy)==keys
for n,x in legacy.items():
 assert hashlib.md5(x['definition'].encode()).hexdigest()==x['fingerprint'],n
 assert not x['anon_exec'],n
 assert x['auth_exec']==('gate_for_email' not in n),n
# Explicit signature types, independent of argument values/names in the captured record.
def signature(n):
 return 'public.'+n+'('+','.join(t.split(' ',1)[1] for t in legacy[n]['args'].split(', '))+')'
preflight=['do $$ begin']
for n in sorted(keys):
 x=legacy[n];sig=signature(n);a=str(x['auth_exec']).lower()
 preflight.append(f" if to_regprocedure('{sig}') is null or md5(pg_get_functiondef(to_regprocedure('{sig}'))) is distinct from '{x['fingerprint']}' or has_function_privilege('authenticated','{sig}','EXECUTE') is distinct from {a} or has_function_privilege('anon','{sig}','EXECUTE') then raise exception 'legacy_school_contract_drift: {n}';end if;")
preflight.append('end $$;');parts.append('\n'.join(preflight))
def legacy_body(n):
 return re.sub(r"SET search_path TO 'public'(?:, 'pg_catalog')?", "SET search_path TO ''", legacy[n]['definition']).rstrip()+';'
# v372 legacy audio status is an old read-only gate. Do not restart tracking or
# use old assignment/attempt evidence. v380 retains its no-audio-gate behavior.
s=legacy_body('nh7_school_requirements_v372')
s=change(s,'left join public.school_assignments a','left join private.nh7_school_assignments_active_v580 a')
# Cycle zero retains legacy audio compatibility; after a restart never report old audio session evidence.
s=change(s,'public.nh7_school_audio_status_for_email_v372(v_email,l.lesson_code) as audio',"""case when private.nh7_school_cycle_v580(auth.uid(),v_course)=0 then public.nh7_school_audio_status_for_email_v372(v_email,l.lesson_code) else jsonb_build_object('lesson_code',l.lesson_code,'found',true,'completed',exists(select 1 from private.nh7_school_progress_active_v580 p where private.nh7_school_activity_owner_v580(p.user_id,p.user_email)=auth.uid() and p.lesson_code=l.lesson_code and (p.completed_at is not null or p.progress_percent>=100)),'duration_seconds',0,'listened_seconds',0,'max_position_seconds',0,'session_count',0,'percent',0,'required_listened_percent',95,'required_position_percent',98) end as audio""")
s=change(s,'on lower(trim(a.user_email))=v_email and a.lesson_code=l.lesson_code','on private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=auth.uid() and a.course_code=v_course and a.lesson_code=l.lesson_code')
s=change(s,'from public.school_exam_attempts a','from private.nh7_school_attempts_active_v580 a')
s=change(s,'where a.exam_id=v_exam.id and lower(trim(a.user_email))=v_email;','where a.course_code=v_course and a.exam_id=v_exam.id and private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=auth.uid();')
parts.append(s)
s=legacy_body('nh7_school_requirements_v380')
s=change(s,'from public.school_progress p','from private.nh7_school_progress_active_v580 p')
s=change(s,'where lower(p.user_email)=v_email','where private.nh7_school_activity_owner_v580(p.user_id,p.user_email)=auth.uid()')
parts.append(s)
for n in ['nh7_school_gate_for_email_v373','nh7_school_gate_for_email_v381']:
 s=legacy_body(n)
 s=change(s,"if v_email='' then", "if auth.uid() is null or v_email='' or private.nh7_school_activity_owner_v580(null,v_email) is distinct from auth.uid() then")
 s=change(s,'from public.school_assignments a','from private.nh7_school_assignments_active_v580 a')
 s=change(s,'where lower(trim(a.user_email))=v_email','where private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=auth.uid() and a.course_code=v_course')
 if n.endswith('v373'):
  a=s.index('    select exists(\n      select 1\n      from public.nh7_audio_sessions s');z=s.index(' into v_audio;',a)
  s=s[:z]+s[z:].replace(' into v_audio;'," end into v_audio;",1)
  s=s[:a]+s[a:].replace('    select exists(',"    select case when private.nh7_school_cycle_v580(auth.uid(),v_course)>0 then exists(select 1 from private.nh7_school_progress_active_v580 p where private.nh7_school_activity_owner_v580(p.user_id,p.user_email)=auth.uid() and p.lesson_code=r.lesson_code and (p.completed_at is not null or p.progress_percent>=100)) else exists(",1)
 parts.append(s)
# v372 legacy write must not manufacture a cycle or re-use old work after restart.
# Retain the original validation and cycle-zero mark-lesson-done behavior; both
# calls use the existing server-authoritative identity/cycle guard and one transaction.
s=legacy_body('nh7_submit_school_assignment_v372')
s=change(s,"  v_audio:=public.nh7_school_audio_status_for_email_v372(v_email,v_code);","  if private.nh7_school_cycle_v580(auth.uid(),v_course)<>0 then raise exception 'school_cycle_changed';end if;\n  v_audio:=public.nh7_school_audio_status_for_email_v372(v_email,v_code);")
start=s.index('  select * into v_existing from public.school_assignments');end=s.index('  return v_row;',start)
s=s[:start]+"  if not exists(select 1 from public.school_lessons l where l.lesson_code=v_code and l.course_code=v_course and l.is_active) then raise exception 'lesson_not_found';end if;\n  v_row:=private.nh7_school_assignment_v580(v_course,v_code,v_answer,p_language,left(coalesce(p_user_name,''),200),0);\n  perform private.nh7_school_progress_v580(v_code,100,now(),0);\n"+s[end:];parts.append(s)
# The current cycle-aware assignment RPC must not allow cross-course lesson rehoming.
s=func('private.nh7_school_assignment_v580')
s=change(s,"  if v_lesson='' then raise exception 'Lesson code is required'; end if;", "  if v_lesson='' then raise exception 'Lesson code is required'; end if;\n  if not exists(select 1 from public.school_lessons l where l.lesson_code=v_lesson and l.course_code=v_course and l.is_active) then raise exception 'lesson_not_found';end if;")
parts.append(s)
# Admin legacy writes: same per-UID/course lock as restart BEFORE the row lock;
# re-read under lock to reject race, changed identity/course, and archived IDs.
parts.append("""create function private.nh7_school_lock_active_assignment_v581(p_id uuid)
returns public.school_assignments language plpgsql security definer set search_path='' as $$
declare a public.school_assignments; row_owner uuid; row_course text;
begin
 select * into a from public.school_assignments where id=p_id;
 if not found then return null;end if;
 row_owner:=private.nh7_school_activity_owner_v580(a.user_id,a.user_email);row_course:=a.course_code;
 if row_owner is null or row_course is null then raise exception 'school_identity_required';end if;
 perform pg_advisory_xact_lock(hashtextextended('nh7-cycle|'||row_owner::text||'|'||row_course,0));
 select * into a from public.school_assignments where id=p_id for update;
 if not found then return null;end if;
 if private.nh7_school_activity_owner_v580(a.user_id,a.user_email) is distinct from row_owner or a.course_code is distinct from row_course or a.school_cycle is distinct from private.nh7_school_cycle_v580(row_owner,row_course) then raise exception 'closed_cycle_immutable';end if;
 return a;
end $$;
revoke all on function private.nh7_school_lock_active_assignment_v581(uuid) from public,anon,authenticated,service_role;
""")
s=legacy_body('nh7_admin_delete_school_assignment')
s=change(s,"if not coalesce(public.nh7_admin_is_admin_v170(), false)","if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_admin_is_admin_v170(), false)")
s=change(s,'select * into v_row from public.school_assignments where id=p_id for update;','v_row:=private.nh7_school_lock_active_assignment_v581(p_id);')
s=change(s,'perform public.nh7_recalculate_exam_scores(v_row.user_email,v_row.course_code);','perform private.nh7_recalculate_exam_scores_identity_v128(private.nh7_school_activity_owner_v580(v_row.user_id,v_row.user_email),v_row.user_email,v_row.course_code);')
parts.append(s)
s=legacy_body('nh7_admin_review_assignment_v237')
s=change(s,'if not public.nh7_is_admin() then','if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_is_admin(),false) then')
s=change(s,"select * into v_old from public.school_assignments where id=p_id for update;\n  if not found then", "v_old:=private.nh7_school_lock_active_assignment_v581(p_id);\n  if v_old.id is null then")
parts.append(s)
# v580's ordinary review keeps its contract but also shares the lock/recheck.
s=func('public.nh7_admin_review_school_assignment')
s=change(s,'if auth.uid() is null or not coalesce(public.nh7_admin_is_admin_v170(),false)','if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_admin_is_admin_v170(),false)')
s=change(s," select * into r from public.school_assignments where id=p_id;\n if not found then raise exception 'assignment_not_found';end if;\n perform private.nh7_school_ensure_cycle_v580(r.user_id,r.course_code);\n if r.school_cycle<>private.nh7_school_cycle_v580(r.user_id,r.course_code) then raise exception 'closed_cycle_immutable';end if;", " r:=private.nh7_school_lock_active_assignment_v581(p_id);\n if r.id is null then raise exception 'assignment_not_found';end if;")
parts.append(s)
for n in ['nh7_admin_school_assignments_feed','nh7_admin_school_assignments_feed_v237','nh7_admin_school_assignments_feed_v238']:
 s=legacy_body(n)
 if 'if not coalesce(public.nh7_admin_is_admin_v170(), false)' in s:s=change(s,'if not coalesce(public.nh7_admin_is_admin_v170(), false)','if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_admin_is_admin_v170(), false)')
 else:s=change(s,'if not public.nh7_is_admin() then','if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_is_admin(),false) then')
 s=change(s,'from public.school_assignments','from private.nh7_school_assignments_active_v580')
 parts.append(s)
result='\n\n'.join(parts).rstrip()+'\n'
if '--check' in sys.argv:
 assert dst.read_text()==result,'Generated policy differs from reviewed source'
else:dst.write_text(result)
print('Review-only retry policy SQL exact; v580 migration unchanged.')
