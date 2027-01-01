"""Generate review-only retry-policy SQL from exact v580 source. No database connection."""
from pathlib import Path
import re,sys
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
result='\n\n'.join(parts).rstrip()+'\n'
if '--check' in sys.argv:
 assert dst.read_text()==result,'Generated policy differs from reviewed source'
else:dst.write_text(result)
print('Review-only retry policy SQL exact; v580 migration unchanged.')
