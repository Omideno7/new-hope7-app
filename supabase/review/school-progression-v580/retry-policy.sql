-- REVIEW ONLY: apply in an approved isolated v580 QA database, NEVER Production by this file.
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


create or replace function private.nh7_school_budget_v580(p_uid uuid,p_course text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c private.nh7_school_cycles_v580; n integer; legacy integer; assessments jsonb; lesson_restart boolean;
begin
 select * into c from private.nh7_school_cycles_v580 where user_id=p_uid and course_code=p_course and ended_at is null;
 if not found then
  select count(*) into legacy from public.school_exam_attempts a join public.school_exams e on e.id=a.exam_id where private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=p_uid and e.course_code=p_course and e.exam_scope='course' and e.lesson_code='course:'||p_course and not a.passed;
  c.cycle:=0; c.legacy_failed_baseline:=legacy; c.reset_failed_baseline:=0; c.extra_attempts:=0;c.admin_pass:=false;c.repair_stage:=0;
 end if;
 select count(*) into n from private.nh7_school_receipts_v580 r where r.user_id=p_uid and r.course_code=p_course and r.cycle=c.cycle and r.failed_final;
 n:=coalesce(c.legacy_failed_baseline,0)+n;
 assessments:=private.nh7_school_assessment_budget_v581(p_uid,p_course);
 select exists(select 1 from jsonb_each(assessments) x where not (x.value->>'passed')::boolean and (x.value->>'remaining_attempts')::integer=0) into lesson_restart;
 return jsonb_build_object('assessment_attempts',assessments,'assessment_restart_required',lesson_restart,'contract',580,'cycle',c.cycle,'failed_total',n,'failed_since_reset',greatest(0,n-c.reset_failed_baseline),'extra_attempts',c.extra_attempts,'remaining_attempts',case when c.admin_pass then 0 else greatest(0,3+c.extra_attempts-greatest(0,n-c.reset_failed_baseline)) end,'admin_override',c.admin_pass,'repair_stage',c.repair_stage);
end $$;

create or replace function private.nh7_school_summary_v580(p_uid uuid,p_course text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b jsonb; p jsonb; a jsonb; passed boolean; current_stage integer; anchor integer:=0; legacy_graduate boolean:=false;
begin
 b:=private.nh7_school_budget_v580(p_uid,p_course);
 if (b->>'cycle')::integer=0 then
  select coalesce(max(l.completed_through_class),0),coalesce(bool_or(l.is_legacy_graduate),false) into anchor,legacy_graduate from public.school_legacy_progress_v542 l join auth.users u on u.id=p_uid left join public.school_student_identities i on i.user_id=u.id and i.status='active' left join public.registrations r on r.id=i.source_registration_id where lower(trim(l.user_email))=lower(trim(coalesce(nullif(r.payload->>'email',''),u.email)));
 end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc),'[]'::jsonb) into p from private.nh7_school_progress_active_v580 x where private.nh7_school_activity_owner_v580(x.user_id,x.user_email)=p_uid and (x.lesson_code='course:'||p_course or exists(select 1 from public.school_lessons l where l.lesson_code=x.lesson_code and l.course_code=p_course));
 select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc),'[]'::jsonb) into a from private.nh7_school_assignments_active_v580 x where private.nh7_school_activity_owner_v580(x.user_id,x.user_email)=p_uid and x.course_code=p_course;
 select exists(select 1 from private.nh7_school_attempts_active_v580 x join public.school_exams e on e.id=x.exam_id where private.nh7_school_activity_owner_v580(x.user_id,x.user_email)=p_uid and e.course_code=p_course and e.exam_scope='course' and x.passed) into passed;
 select coalesce(min(s.stage_order),8) into current_stage from public.school_course_stages s where s.course_code=p_course and s.is_active and s.stage_order>anchor and not exists(select 1 from private.nh7_school_attempts_active_v580 x join public.school_exams e on e.id=x.exam_id where private.nh7_school_activity_owner_v580(x.user_id,x.user_email)=p_uid and e.course_code=p_course and e.lesson_code='class_exam:'||s.stage_code and x.passed);
 return b||jsonb_build_object('user_id',p_uid,'course_code',p_course,'progress',p,'assignments',a,'current_stage',greatest(current_stage,(b->>'repair_stage')::integer),'completed',passed or legacy_graduate or (b->>'admin_override')::boolean,'completion_source',case when (b->>'admin_override')::boolean then 'ADMIN_OVERRIDE' when legacy_graduate then 'LEGACY_PRESERVED' when passed then 'EXAM' else null end,'access_state',case when passed or legacy_graduate or (b->>'admin_override')::boolean then 'COMPLETED' when (b->>'remaining_attempts')::integer=0 or coalesce((b->>'assessment_restart_required')::boolean,false) then 'RESTART_REQUIRED' else 'IN_PROGRESS' end);
end $$;

create or replace function public.nh7_school_submit_v580(p_exam_id uuid,p_answers jsonb,p_cycle integer,p_request uuid,p_class_key text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); e public.school_exams; s jsonb; b jsonb; result jsonb; payload jsonb; prior private.nh7_school_receipts_v580; course text; final_exam boolean;
begin
 if uid is null or not public.nh7_school_access_approved_v230(uid,'','') then raise exception 'school_approval_required' using errcode='42501';end if;
 if p_request is null or p_exam_id is null or jsonb_typeof(p_answers)<>'array' then raise exception 'invalid_exam_submission';end if;
 select * into e from public.school_exams where id=p_exam_id and is_active;
 if not found then raise exception 'exam_not_found';end if;
 course:=coalesce(nullif(e.course_code,''),'foundation_school');
 perform private.nh7_school_ensure_cycle_v580(uid,course);
 if private.nh7_school_cycle_v580(uid,course) is distinct from p_cycle then raise exception 'school_cycle_changed';end if;
 payload:=jsonb_build_object('exam',p_exam_id,'cycle',p_cycle,'class',p_class_key,'answers',p_answers);
 select * into prior from private.nh7_school_receipts_v580 where user_id=uid and request_id=p_request;
 if found then
  if prior.input<>payload or prior.action<>'exam_submit' then raise exception 'request_id_reused';end if;
  return prior.receipt||jsonb_build_object('replayed',true);
 end if;
 b:=private.nh7_school_budget_v580(uid,course);
 if coalesce((b->>'assessment_restart_required')::boolean,false) then raise exception 'school_restart_required';end if;
 final_exam:=e.exam_scope='course' and course='foundation_school' and e.lesson_code='course:foundation_school';
 if final_exam then
  s:=public.nh7_school_final_exam_session_v351(course);
  if not coalesce((s->>'ready')::boolean,false) or nullif(s#>>'{exam,id}','')::uuid is distinct from p_exam_id then raise exception 'final_exam_not_ready';end if;
 elsif e.exam_scope='class' then
  if p_class_key is null or e.lesson_code<>'class_exam:'||p_class_key then raise exception 'invalid_class_key';end if;
  s:=public.nh7_school_class_exam_session_v351(p_class_key);
  if not coalesce((s->>'ready')::boolean,false) or nullif(s#>>'{exam,id}','')::uuid is distinct from p_exam_id then raise exception 'class_exam_not_ready';end if;
 else
  -- A lesson quiz cannot substitute for another course/class/final examination.
  if e.exam_scope not in('lesson','course') then raise exception 'unsupported_exam_scope';end if;
  -- Lesson quizzes do not bypass class/assignment gates: class advancement is still checked separately.
  if exists(select 1 from public.school_course_stage_lessons sl where sl.course_code=course and sl.lesson_code=e.lesson_code) then
   select public.nh7_school_class_exam_session_v351(sl.stage_code) into s from public.school_course_stage_lessons sl where sl.course_code=course and sl.lesson_code=e.lesson_code;
   if not coalesce((s->>'class_unlocked')::boolean,false) then raise exception 'previous_class_required';end if;
  end if;
 end if;
 insert into private.nh7_school_receipts_v580(user_id,request_id,course_code,cycle,action,input,receipt) values(uid,p_request,course,p_cycle,'exam_pending',payload,'{}');
 result:=private.nh7_school_grade_v580(p_exam_id,p_answers,p_cycle);
 result:=result||jsonb_build_object('school_cycle',p_cycle,'submission_id',p_request,'replayed',false);
 update private.nh7_school_receipts_v580 set action='exam_submit',receipt=result,failed_final=final_exam and not (result->>'passed')::boolean,attempt_id=(result->>'attempt_id')::uuid where user_id=uid and request_id=p_request;
 b:=private.nh7_school_budget_v580(uid,course);
 result:=result||jsonb_build_object('budget',b,'access_state',case when (result->>'passed')::boolean and final_exam then 'COMPLETED' when coalesce((b->>'assessment_restart_required')::boolean,false) or (final_exam and (b->>'remaining_attempts')::integer=0) then 'RESTART_REQUIRED' else 'RETRY_ALLOWED' end);
 update private.nh7_school_receipts_v580 set receipt=result where user_id=uid and request_id=p_request;
 return result;
end $$;

create or replace function public.nh7_school_exam_session_v340(
  p_course_code text default null,
  p_lesson_code text default null
)
returns jsonb
language plpgsql
stable security definer
set search_path=''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(trim(coalesce((select auth.jwt())->>'email','')));
  v_seed_email text := '';
  v_course text := trim(coalesce(p_course_code,''));
  v_lesson text := trim(coalesce(p_lesson_code,''));
  v_exam public.school_exams;
  v_attempts integer := 0;
  v_attempt_no integer := 1;
  v_total integer := 0;
  v_take integer := 0;
  v_questions jsonb := '[]'::jsonb;
  v_passed boolean := false;
  v_budget jsonb; v_assessment jsonb; v_limited boolean; v_final boolean;
begin
  if v_uid is null then raise exception 'login_required'; end if;
  if not public.nh7_school_access_approved_v230(v_uid,'','') then
    raise exception 'school_approval_required';
  end if;

  select lower(trim(coalesce(r.payload->>'email',r.payload->>'user_email','')))
    into v_seed_email
  from public.school_student_identities i
  left join public.registrations r on r.id=i.source_registration_id
  where i.user_id=v_uid and i.status='active'
  limit 1;
  v_seed_email:=coalesce(nullif(v_seed_email,''),nullif(v_email,''),v_uid::text);

  if v_course<>'' then
    select * into v_exam
    from public.school_exams e
    where e.is_active and e.exam_scope='course' and e.course_code=v_course
    order by e.sort_order,e.created_at
    limit 1;
  elsif v_lesson<>'' then
    select * into v_exam
    from public.school_exams e
    where e.is_active and e.exam_scope<>'course' and e.lesson_code=v_lesson
    order by e.sort_order,e.created_at
    limit 1;
  else
    raise exception 'exam_scope_required';
  end if;

  if not found then return jsonb_build_object('ok',true,'exam',null); end if;

  select count(*)::integer,coalesce(bool_or(a.passed),false)
    into v_attempts,v_passed
  from private.nh7_school_attempts_active_v580 a
  where a.exam_id=v_exam.id
    and (
      a.user_id=v_uid
      or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)
    );

  v_attempt_no:=v_attempts+1;
  v_total:=jsonb_array_length(coalesce(v_exam.questions,'[]'::jsonb));
  v_take:=case when v_exam.questions_per_attempt>0 then least(v_exam.questions_per_attempt,v_total) else v_total end;

  with raw as (
    select q,ord::integer as qid
    from jsonb_array_elements(coalesce(v_exam.questions,'[]'::jsonb)) with ordinality as x(q,ord)
  ), ordered as (
    select q,qid,row_number() over(
      order by case when v_exam.shuffle_questions
        then md5(v_exam.id::text||'|'||v_seed_email||'|'||v_attempt_no::text||'|'||qid::text)
        else lpad(qid::text,12,'0') end
    ) as rn
    from raw
  )
  select coalesce(jsonb_agg((q-'correct') || jsonb_build_object('_nh7_qid',qid) order by rn),'[]'::jsonb)
    into v_questions
  from ordered
  where rn<=v_take;

  v_budget:=private.nh7_school_budget_v580(v_uid,coalesce(v_exam.course_code,'foundation_school'));
  v_limited:=v_exam.course_code='foundation_school' and v_exam.exam_scope in ('lesson','class');
  v_final:=v_exam.exam_scope='course' and v_exam.course_code='foundation_school' and v_exam.lesson_code='course:foundation_school';
  v_assessment:=v_budget->'assessment_attempts'->v_exam.lesson_code;
  if coalesce((v_budget->>'assessment_restart_required')::boolean,false) then v_questions:='[]'::jsonb;end if;
  return jsonb_build_object(
    'ok',true,
    'attempts_used',v_attempts,
    'attempt_number',v_attempt_no,
    'passed_already',v_passed,
    'budget',v_budget,'school_cycle',private.nh7_school_cycle_v580(v_uid,coalesce(v_exam.course_code,'foundation_school')),'unlimited_attempts',not (v_limited or v_final),
    'remaining_attempts',case when v_final then (v_budget->>'remaining_attempts')::integer when v_limited then coalesce((v_assessment->>'remaining_attempts')::integer,3) else null end,
    'exam',(to_jsonb(v_exam)-'questions') || jsonb_build_object(
      'questions',v_questions,
      'shuffle_questions',false,
      'questions_per_attempt',v_take,
      '_nh7_secure_server_scoring',true,
      '_nh7_attempt_number',v_attempt_no
    )
  );
end;
$function$;

create or replace function public.nh7_school_class_exam_session_v351(p_class_key text)
returns jsonb
language plpgsql
stable security definer
set search_path=''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(trim(coalesce((select auth.jwt())->>'email','')));
  v_legacy_email text := '';
  v_key text := lower(trim(coalesce(p_class_key,'')));
  v_cutoff timestamptz := '2026-09-17 22:54:58.329357+00'::timestamptz;
  v_class_no integer := 0;
  v_lessons text[];
  v_prev text := null;
  v_prev_passed boolean := true;
  v_incomplete integer := 0;
  v_assignment_total integer := 0;
  v_assignment_approved integer := 0;
  v_last_failed timestamptz := null;
  v_passed boolean := false;
  v_course_passed boolean := false;
  v_base jsonb := '{}'::jsonb;
  v_ready boolean := false;
  v_repeat boolean := false;
  v_anchor integer := 0;
  v_legacy_graduate boolean := false;
begin
  if v_uid is null then raise exception 'login_required'; end if;
  if not public.nh7_school_access_approved_v230(v_uid,'','') then raise exception 'school_approval_required'; end if;

  select lower(trim(coalesce(r.payload->>'email',r.payload->>'user_email','')))
    into v_legacy_email
  from public.school_student_identities i
  left join public.registrations r on r.id=i.source_registration_id
  where i.user_id=v_uid and i.status='active'
  limit 1;
  v_legacy_email:=coalesce(nullif(v_legacy_email,''),v_email);

  case v_key
    when 'class_01' then v_class_no:=1; v_lessons:=array['class_01_new_creation']; v_prev:=null;
    when 'class_02' then v_class_no:=2; v_lessons:=array['class_02_holy_spirit']; v_prev:='class_01';
    when 'class_03' then v_class_no:=3; v_lessons:=array['class_03_christian_doctrine']; v_prev:='class_02';
    when 'class_04' then v_class_no:=4; v_lessons:=array['class_04a_evangelism','class_04b_cell_ministry']; v_prev:='class_03';
    when 'class_05' then v_class_no:=5; v_lessons:=array['class_05_character_prosperity']; v_prev:='class_04';
    when 'class_06' then v_class_no:=6; v_lessons:=array['class_06_local_assembly']; v_prev:='class_05';
    when 'class_07' then v_class_no:=7; v_lessons:=array['class_07_mobile_technology']; v_prev:='class_06';
    else raise exception 'invalid_class_key';
  end case;

  select coalesce(completed_through_class,0),coalesce(is_legacy_graduate,false)
  into v_anchor,v_legacy_graduate
  from public.school_legacy_progress_v542 where lower(trim(user_email))=v_legacy_email;
  v_anchor:=coalesce(v_anchor,0);if private.nh7_school_cycle_v580(v_uid,'foundation_school')>0 then v_anchor:=0;v_legacy_graduate:=false;end if;
  v_legacy_graduate:=coalesce(v_legacy_graduate,false);

  select exists(
    select 1 from private.nh7_school_attempts_active_v580 a join public.school_exams e on e.id=a.exam_id
    where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.passed=true and e.exam_scope='course' and e.course_code='foundation_school'
  ) or exists(
    select 1 from private.nh7_school_progress_active_v580 p join public.school_exams e on e.id=p.exam_id
    where (p.user_id=v_uid or (p.user_id is null and v_email<>'' and lower(trim(p.user_email))=v_email)) and p.lesson_code='course:foundation_school' and coalesce(p.exam_passed,false)=true
      and e.exam_scope='course' and e.course_code='foundation_school'
  ) into v_course_passed;

  select count(*)::integer into v_assignment_total
  from public.school_lessons l
  where l.is_active=true and l.lesson_code=any(v_lessons)
    and length(trim(coalesce(
      nullif(l.content_data#>>'{translations,en,assignment_question}',''),
      nullif(l.content_data#>>'{translations,fa,assignment_question}',''),
      nullif(l.content_data#>>'{translations,hr,assignment_question}',''),'')
    ))>0;

  if v_course_passed or v_legacy_graduate or (private.nh7_school_budget_v580(v_uid,'foundation_school')->>'admin_override')::boolean then
    return jsonb_build_object(
      'ok',true,'exam',null,'attempts_used',0,'attempt_number',1,'passed_already',true,'remaining_attempts',0,
      'class_key',v_key,'class_unlocked',true,'lessons_total',coalesce(array_length(v_lessons,1),0),
      'lessons_completed',coalesce(array_length(v_lessons,1),0),'lessons_complete',true,
      'assignments_total',v_assignment_total,'assignments_approved_count',v_assignment_total,'assignments_approved',true,
      'repeat_required',false,'ready',false,'week_days',7,'last_failed_at',null,
      'legacy_course_passed',true,'graduated',true,'legacy_class_completed',false,
      'legacy_completed_through_class',greatest(v_anchor,7),'path_version','v580-cycle'
    );
  end if;

  if v_class_no<=v_anchor then
    return jsonb_build_object(
      'ok',true,'exam',null,'attempts_used',0,'attempt_number',1,'passed_already',true,'remaining_attempts',0,
      'class_key',v_key,'class_unlocked',true,'lessons_total',coalesce(array_length(v_lessons,1),0),
      'lessons_completed',coalesce(array_length(v_lessons,1),0),'lessons_complete',true,
      'assignments_total',v_assignment_total,'assignments_approved_count',v_assignment_total,'assignments_approved',true,
      'repeat_required',false,'ready',false,'week_days',7,'last_failed_at',null,
      'legacy_course_passed',false,'graduated',false,'legacy_class_completed',true,
      'legacy_completed_through_class',v_anchor,'path_version','v580-cycle'
    );
  end if;

  if v_prev is not null then
    if v_class_no-1<=v_anchor then
      v_prev_passed:=true;
    else
      select exists(
        select 1 from private.nh7_school_attempts_active_v580 a join public.school_exams e on e.id=a.exam_id
        where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.passed=true and a.submitted_at>=v_cutoff and e.is_active=true
          and e.exam_scope='class' and e.course_code='foundation_school' and e.lesson_code='class_exam:'||v_prev
      ) into v_prev_passed;
    end if;
  end if;

  select exists(
    select 1 from private.nh7_school_attempts_active_v580 a join public.school_exams e on e.id=a.exam_id
    where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.passed=true and a.submitted_at>=v_cutoff and e.is_active=true
      and e.exam_scope='class' and e.course_code='foundation_school' and e.lesson_code='class_exam:'||v_key
  ) into v_passed;

  if not v_passed then
    select max(a.submitted_at) into v_last_failed
    from private.nh7_school_attempts_active_v580 a join public.school_exams e on e.id=a.exam_id
    where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.passed=false and a.submitted_at>=v_cutoff and e.is_active=true
      and e.exam_scope='class' and e.course_code='foundation_school' and e.lesson_code='class_exam:'||v_key;
  end if;

  select count(*)::integer into v_incomplete
  from unnest(v_lessons) as x(code)
  where not (
    exists(
      select 1 from private.nh7_school_progress_active_v580 p
      where (p.user_id=v_uid or (p.user_id is null and v_email<>'' and lower(trim(p.user_email))=v_email)) and p.lesson_code=x.code
        and (p.completed_at is not null or p.progress_percent>=100)

    )
    or exists(
      select 1 from private.nh7_school_assignments_active_v580 a
      where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.lesson_code=x.code and lower(coalesce(a.status,''))='approved'

    )
  );

  select count(distinct a.lesson_code)::integer into v_assignment_approved
  from private.nh7_school_assignments_active_v580 a
  where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.lesson_code=any(v_lessons) and lower(coalesce(a.status,''))='approved';

  select public.nh7_school_exam_session_v340(null,'class_exam:'||v_key) into v_base;
  v_base:=coalesce(v_base,'{}'::jsonb)||jsonb_build_object('unlimited_attempts',false,'school_cycle',private.nh7_school_cycle_v580(v_uid,'foundation_school'));

  v_repeat := v_last_failed is not null and not v_passed and v_incomplete>0;
  v_prev_passed:=v_prev_passed or v_class_no<=(private.nh7_school_budget_v580(v_uid,'foundation_school')->>'repair_stage')::integer;
  v_ready := v_prev_passed and not v_passed and v_incomplete=0 and v_assignment_approved>=v_assignment_total
             and jsonb_typeof(v_base->'exam')='object' and not coalesce((private.nh7_school_budget_v580(v_uid,'foundation_school')->>'assessment_restart_required')::boolean,false);

  if not v_ready and jsonb_typeof(v_base->'exam')='object' then
    v_base:=jsonb_set(v_base,'{exam,questions}','[]'::jsonb,true);
  end if;

  return v_base || jsonb_build_object(
    'class_key',v_key,'class_unlocked',v_prev_passed,'lessons_total',coalesce(array_length(v_lessons,1),0),
    'lessons_completed',coalesce(array_length(v_lessons,1),0)-v_incomplete,'lessons_complete',v_incomplete=0,
    'assignments_total',v_assignment_total,'assignments_approved_count',v_assignment_approved,
    'assignments_approved',v_assignment_approved>=v_assignment_total,'repeat_required',v_repeat,'ready',v_ready,
    'week_days',7,'last_failed_at',v_last_failed,'passed_already',v_passed,'legacy_course_passed',false,
    'graduated',false,'legacy_class_completed',false,'legacy_completed_through_class',v_anchor,'path_version','v580-cycle'
  );
end;
$function$;

create or replace function public.nh7_school_final_exam_session_v351(p_course_code text default 'foundation_school')
returns jsonb
language plpgsql
stable security definer
set search_path=''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(trim(coalesce((select auth.jwt())->>'email','')));
  v_legacy_email text := '';
  v_course text := coalesce(nullif(trim(p_course_code),''),'foundation_school');
  v_cutoff timestamptz := '2026-09-17 22:54:58.329357+00'::timestamptz;
  v_anchor integer := 0;
  v_legacy_graduate boolean := false;
  v_course_passed boolean := false;
  v_passed_classes integer := 0;
  v_exam public.school_exams;
  v_attempts integer := 0;
  v_attempt_no integer := 1;
  v_total integer := 0;
  v_take integer := 0;
  v_questions jsonb := '[]'::jsonb;
  v_passed boolean := false;
  v_remaining integer := 0;
  v_ready boolean := false;
  v_base jsonb := '{}'::jsonb;
begin
  if v_uid is null then raise exception 'login_required'; end if;
  if not public.nh7_school_access_approved_v230(v_uid,'','') then raise exception 'school_approval_required'; end if;

  select lower(trim(coalesce(r.payload->>'email',r.payload->>'user_email','')))
    into v_legacy_email
  from public.school_student_identities i
  left join public.registrations r on r.id=i.source_registration_id
  where i.user_id=v_uid and i.status='active'
  limit 1;
  v_legacy_email:=coalesce(nullif(v_legacy_email,''),v_email);

  select coalesce(completed_through_class,0),coalesce(is_legacy_graduate,false)
    into v_anchor,v_legacy_graduate
  from public.school_legacy_progress_v542
  where lower(trim(user_email))=v_legacy_email;
  v_anchor:=coalesce(v_anchor,0);if private.nh7_school_cycle_v580(v_uid,v_course)>0 then v_anchor:=0;v_legacy_graduate:=false;end if;
  v_legacy_graduate:=coalesce(v_legacy_graduate,false);

  select exists(
    select 1 from private.nh7_school_attempts_active_v580 a join public.school_exams e on e.id=a.exam_id
    where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.passed=true and e.exam_scope='course' and e.course_code=v_course
  ) or exists(
    select 1 from private.nh7_school_progress_active_v580 p join public.school_exams e on e.id=p.exam_id
    where (p.user_id=v_uid or (p.user_id is null and v_email<>'' and lower(trim(p.user_email))=v_email)) and p.lesson_code='course:'||v_course and coalesce(p.exam_passed,false)=true
      and e.exam_scope='course' and e.course_code=v_course
  ) into v_course_passed;

  if v_course_passed or v_legacy_graduate or (private.nh7_school_budget_v580(v_uid,v_course)->>'admin_override')::boolean then
    return private.nh7_school_budget_v580(v_uid,v_course)||jsonb_build_object(
      'ok',true,'exam',null,'attempts_used',0,'attempt_number',1,'passed_already',true,'remaining_attempts',0,
      'ready',false,'passed_classes',7,'required_classes',7,'legacy_course_passed',true,'graduated',true,
      'legacy_completed_through_class',greatest(v_anchor,7),'path_version','v580-cycle'
    );
  end if;

  with classes(class_no,class_key) as (
    values (1,'class_01'),(2,'class_02'),(3,'class_03'),(4,'class_04'),(5,'class_05'),(6,'class_06'),(7,'class_07')
  )
  select count(*)::integer into v_passed_classes
  from classes c
  where c.class_no<=v_anchor
     or exists(
       select 1 from private.nh7_school_attempts_active_v580 a join public.school_exams e on e.id=a.exam_id
       where (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)) and a.passed=true and a.submitted_at>=v_cutoff and e.is_active=true
         and e.exam_scope='class' and e.course_code=v_course and e.lesson_code='class_exam:'||c.class_key
     );

  if v_passed_classes=7 then
    select e.* into v_exam
    from public.school_exams e
    where e.is_active=true and e.exam_scope='course' and e.course_code=v_course and e.lesson_code='course:'||v_course
    order by e.require_assignments_before_exam desc,e.created_at desc
    limit 1;

    if found then
      select count(*)::integer,coalesce(bool_or(a.passed),false)
        into v_attempts,v_passed
      from private.nh7_school_attempts_active_v580 a
      where a.exam_id=v_exam.id and (a.user_id=v_uid or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email));

      v_attempt_no:=v_attempts+1;
      v_total:=jsonb_array_length(coalesce(v_exam.questions,'[]'::jsonb));
      v_take:=case when v_exam.questions_per_attempt>0 then least(v_exam.questions_per_attempt,v_total) else v_total end;

      with raw as (
        select q,ord::integer as qid
        from jsonb_array_elements(coalesce(v_exam.questions,'[]'::jsonb)) with ordinality as x(q,ord)
      ), ordered as (
        select q,qid,row_number() over(
          order by case when v_exam.shuffle_questions
            then md5(v_exam.id::text||'|'||v_legacy_email||'|'||v_attempt_no::text||'|'||qid::text)
            else lpad(qid::text,12,'0') end
        ) as rn
        from raw
      )
      select coalesce(jsonb_agg((q-'correct') || jsonb_build_object('_nh7_qid',qid) order by rn),'[]'::jsonb)
        into v_questions
      from ordered where rn<=v_take;

      v_remaining:=case when v_passed then 0 else (private.nh7_school_budget_v580(v_uid,v_course)->>'remaining_attempts')::integer end;
      v_ready:=not v_passed and v_remaining>0 and not coalesce((private.nh7_school_budget_v580(v_uid,v_course)->>'assessment_restart_required')::boolean,false);
      if not v_ready then v_questions:='[]'::jsonb;end if;
      v_base:=jsonb_build_object(
        'ok',true,'attempts_used',v_attempts,'attempt_number',v_attempt_no,'passed_already',v_passed,
        'remaining_attempts',v_remaining,
        'exam',(to_jsonb(v_exam)-'questions') || jsonb_build_object(
          'questions',v_questions,'shuffle_questions',false,'questions_per_attempt',v_take,
          '_nh7_secure_server_scoring',true,'_nh7_attempt_number',v_attempt_no
        )
      );
    else
      v_base:=jsonb_build_object('ok',true,'exam',null,'passed_already',false,'remaining_attempts',0);
    end if;
  else
    v_base:=jsonb_build_object('ok',true,'exam',null,'passed_already',false,'remaining_attempts',0);
  end if;

  return v_base || private.nh7_school_budget_v580(v_uid,v_course) || jsonb_build_object(
    'ready',v_ready,'passed_classes',v_passed_classes,'required_classes',7,
    'legacy_course_passed',false,'graduated',false,'legacy_completed_through_class',v_anchor,
    'path_version','v580-cycle'
  );
end;
$function$;

-- Archive isolation: no direct client access to closed-cycle activity, including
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


create or replace function public.nh7_school_class_exam_session_v350(p_class_key text)
returns jsonb language sql stable security definer set search_path='' as $$select public.nh7_school_class_exam_session_v351(p_class_key)$$;
create or replace function public.nh7_school_final_exam_session_v350(p_course_code text default 'foundation_school')
returns jsonb language sql stable security definer set search_path='' as $$select public.nh7_school_final_exam_session_v351(p_course_code)$$;
create or replace function public.nh7_school_path_state_v350()
returns jsonb language sql stable security definer set search_path='' as $$select public.nh7_school_path_state_v351()$$;
revoke all on function public.nh7_school_class_exam_session_v350(text),public.nh7_school_final_exam_session_v350(text),public.nh7_school_path_state_v350() from public,anon;
grant execute on function public.nh7_school_class_exam_session_v350(text),public.nh7_school_final_exam_session_v350(text),public.nh7_school_path_state_v350() to authenticated;


do $$ begin
 if to_regprocedure('public.nh7_admin_delete_school_assignment(uuid)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_admin_delete_school_assignment(uuid)'))) is distinct from '14827c14fb798a0c9d40da4e26bcdc1c' or has_function_privilege('authenticated','public.nh7_admin_delete_school_assignment(uuid)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_admin_delete_school_assignment(uuid)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_admin_delete_school_assignment';end if;
 if to_regprocedure('public.nh7_admin_review_assignment_v237(uuid,text,integer,text)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_admin_review_assignment_v237(uuid,text,integer,text)'))) is distinct from 'c085faf536de1beafc2cf8c5b875e808' or has_function_privilege('authenticated','public.nh7_admin_review_assignment_v237(uuid,text,integer,text)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_admin_review_assignment_v237(uuid,text,integer,text)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_admin_review_assignment_v237';end if;
 if to_regprocedure('public.nh7_admin_school_assignments_feed(integer)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_admin_school_assignments_feed(integer)'))) is distinct from '01dd17e2fc6472faec4737122355cdaa' or has_function_privilege('authenticated','public.nh7_admin_school_assignments_feed(integer)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_admin_school_assignments_feed(integer)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_admin_school_assignments_feed';end if;
 if to_regprocedure('public.nh7_admin_school_assignments_feed_v237(integer)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_admin_school_assignments_feed_v237(integer)'))) is distinct from '1100c15549c70410b7efff0490a762a6' or has_function_privilege('authenticated','public.nh7_admin_school_assignments_feed_v237(integer)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_admin_school_assignments_feed_v237(integer)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_admin_school_assignments_feed_v237';end if;
 if to_regprocedure('public.nh7_admin_school_assignments_feed_v238(integer)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_admin_school_assignments_feed_v238(integer)'))) is distinct from '9859e2f8d8fa66b0593b65dddba4eebd' or has_function_privilege('authenticated','public.nh7_admin_school_assignments_feed_v238(integer)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_admin_school_assignments_feed_v238(integer)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_admin_school_assignments_feed_v238';end if;
 if to_regprocedure('public.nh7_school_gate_for_email_v373(text,text,text)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_school_gate_for_email_v373(text,text,text)'))) is distinct from 'f8c24b3c961ede54381facb36de51697' or has_function_privilege('authenticated','public.nh7_school_gate_for_email_v373(text,text,text)','EXECUTE') is distinct from false or has_function_privilege('anon','public.nh7_school_gate_for_email_v373(text,text,text)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_school_gate_for_email_v373';end if;
 if to_regprocedure('public.nh7_school_gate_for_email_v381(text,text,text)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_school_gate_for_email_v381(text,text,text)'))) is distinct from 'f8764be7aca0707ba6ef3273dfeab10c' or has_function_privilege('authenticated','public.nh7_school_gate_for_email_v381(text,text,text)','EXECUTE') is distinct from false or has_function_privilege('anon','public.nh7_school_gate_for_email_v381(text,text,text)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_school_gate_for_email_v381';end if;
 if to_regprocedure('public.nh7_school_requirements_v372(text)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_school_requirements_v372(text)'))) is distinct from '670d10899b711fae9601f47ab1d7ac3d' or has_function_privilege('authenticated','public.nh7_school_requirements_v372(text)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_school_requirements_v372(text)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_school_requirements_v372';end if;
 if to_regprocedure('public.nh7_school_requirements_v380(text)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_school_requirements_v380(text)'))) is distinct from 'b670734be3f06c6dbd7f1122a2cce6fe' or has_function_privilege('authenticated','public.nh7_school_requirements_v380(text)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_school_requirements_v380(text)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_school_requirements_v380';end if;
 if to_regprocedure('public.nh7_submit_school_assignment_v372(text,text,text,text,text)') is null or md5(pg_get_functiondef(to_regprocedure('public.nh7_submit_school_assignment_v372(text,text,text,text,text)'))) is distinct from 'e999675a913cd416f5bd8daadc266fe6' or has_function_privilege('authenticated','public.nh7_submit_school_assignment_v372(text,text,text,text,text)','EXECUTE') is distinct from true or has_function_privilege('anon','public.nh7_submit_school_assignment_v372(text,text,text,text,text)','EXECUTE') then raise exception 'legacy_school_contract_drift: nh7_submit_school_assignment_v372';end if;
end $$;

CREATE OR REPLACE FUNCTION public.nh7_school_requirements_v372(p_course_code text DEFAULT 'foundation_school'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text:=lower(trim(coalesce(auth.jwt()->>'email','')));
  v_course text:=coalesce(nullif(trim(p_course_code),''),'foundation_school');
  v_lessons jsonb;
  v_total integer:=0;
  v_audio_done integer:=0;
  v_assignments_done integer:=0;
  v_ready integer:=0;
  v_exam public.school_exams;
  v_attempts integer:=0;
  v_passed boolean:=false;
begin
  if auth.uid() is null or v_email='' then raise exception 'login_required'; end if;
  if not public.nh7_school_access_approved_v230(auth.uid(),v_email,'') then raise exception 'school_approval_required'; end if;

  with rows as (
    select l.lesson_code,l.lesson_order,
      l.content_data#>'{translations,fa}' as fa,
      l.content_data#>'{translations,en}' as en,
      l.content_data#>'{translations,hr}' as hr,
      case when private.nh7_school_cycle_v580(auth.uid(),v_course)=0 then public.nh7_school_audio_status_for_email_v372(v_email,l.lesson_code) else jsonb_build_object('lesson_code',l.lesson_code,'found',true,'completed',exists(select 1 from private.nh7_school_progress_active_v580 p where private.nh7_school_activity_owner_v580(p.user_id,p.user_email)=auth.uid() and p.lesson_code=l.lesson_code and (p.completed_at is not null or p.progress_percent>=100)),'duration_seconds',0,'listened_seconds',0,'max_position_seconds',0,'session_count',0,'percent',0,'required_listened_percent',95,'required_position_percent',98) end as audio,
      a.id as assignment_id,a.status as assignment_status,a.submitted_at,a.reviewed_at,a.score_percent,
      (a.id is not null and length(trim(coalesce(a.answer_text,'')))>=40 and lower(coalesce(a.status,'')) not in ('rejected','deleted')) as assignment_submitted
    from public.school_lessons l
    left join private.nh7_school_assignments_active_v580 a
      on private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=auth.uid() and a.course_code=v_course and a.lesson_code=l.lesson_code
    where l.is_active
      and coalesce(nullif(l.content_data#>>'{course,code}',''),'foundation_school')=v_course
  ), shaped as (
    select *,coalesce((audio->>'completed')::boolean,false) as audio_completed,
      (coalesce((audio->>'completed')::boolean,false) and assignment_submitted) as lesson_ready
    from rows
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'lesson_code',lesson_code,'lesson_order',lesson_order,'translations',jsonb_build_object('fa',fa,'en',en,'hr',hr),
           'audio',audio,'audio_completed',audio_completed,
           'assignment_id',assignment_id,'assignment_status',assignment_status,
           'assignment_submitted',assignment_submitted,'assignment_score_percent',score_percent,
           'submitted_at',submitted_at,'reviewed_at',reviewed_at,'lesson_ready',lesson_ready
         ) order by lesson_order),'[]'::jsonb),
         count(*)::integer,
         count(*) filter(where audio_completed)::integer,
         count(*) filter(where assignment_submitted)::integer,
         count(*) filter(where lesson_ready)::integer
    into v_lessons,v_total,v_audio_done,v_assignments_done,v_ready
  from shaped;

  select * into v_exam from public.school_exams e
  where e.is_active and e.exam_scope='course' and e.course_code=v_course
  order by e.sort_order,e.created_at limit 1;
  if found then
    select count(*)::integer,coalesce(bool_or(a.passed),false)
      into v_attempts,v_passed
    from private.nh7_school_attempts_active_v580 a
    where a.course_code=v_course and a.exam_id=v_exam.id and private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=auth.uid();
  end if;

  return jsonb_build_object(
    'ok',true,'course_code',v_course,'email',v_email,'lessons',v_lessons,
    'total_lessons',v_total,'audio_completed_count',v_audio_done,
    'assignments_submitted_count',v_assignments_done,'ready_lessons_count',v_ready,
    'course_ready',(v_total>0 and v_ready=v_total),
    'exam',case when v_exam.id is null then null else (to_jsonb(v_exam)-'questions') end,
    'attempts_used',v_attempts,'passed_already',v_passed,
    'remaining_attempts',case when v_exam.id is null or v_passed then 0 else greatest(0,v_exam.max_attempts-v_attempts) end,
    'grading',jsonb_build_object(
      'exam_weight',coalesce(v_exam.exam_weight,70),
      'assignment_weight',coalesce(v_exam.assignment_weight,30),
      'passing_score',coalesce(v_exam.passing_score,70),
      'max_attempts',coalesce(v_exam.max_attempts,3)
    )
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.nh7_school_requirements_v380(p_course_code text DEFAULT 'foundation_school'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text:=lower(trim(coalesce(auth.jwt()->>'email','')));
  v_course text:=coalesce(nullif(trim(p_course_code),''),'foundation_school');
  v_lessons integer:=0;
  v_lesson_done integer:=0;
  v_assignment integer:=100;
  v_assignment_done integer:=0;
  v_assignment_total integer:=0;
  v_rows jsonb:='[]'::jsonb;
begin
  if auth.uid() is null or v_email='' then raise exception 'login_required'; end if;
  if not public.nh7_school_access_approved_v230(auth.uid(),v_email,'') then
    raise exception 'school_approval_required';
  end if;

  with lessons as (
    select l.lesson_code,
      coalesce(
        l.content_data#>>'{translations,fa,lesson_title}',
        l.content_data#>>'{translations,en,lesson_title}',
        l.lesson_code
      ) title
    from public.school_lessons l
    where l.is_active
      and coalesce(nullif(l.content_data#>>'{course,code}',''),'foundation_school')=v_course
  ),
  status as (
    select l.lesson_code,l.title,
      exists(
        select 1
        from private.nh7_school_progress_active_v580 p
        where private.nh7_school_activity_owner_v580(p.user_id,p.user_email)=auth.uid()
          and p.lesson_code=l.lesson_code
          and (p.completed_at is not null or p.progress_percent>=100)
      ) lesson_completed
    from lessons l
  )
  select count(*)::integer,
         count(*) filter(where lesson_completed)::integer,
         coalesce(jsonb_agg(jsonb_build_object(
           'lesson_code',lesson_code,
           'title',title,
           'lesson_completed',lesson_completed,
           'audio_completed',true,
           'listened_seconds',0,
           'duration_seconds',0
         ) order by lesson_code),'[]'::jsonb)
  into v_lessons,v_lesson_done,v_rows
  from status;

  select coalesce(s.score_percent,100),
         coalesce(s.completed_count,0),
         coalesce(s.total_count,0)
  into v_assignment,v_assignment_done,v_assignment_total
  from public.nh7_assignment_score_for_user(v_email,v_course) s;

  v_assignment:=coalesce(v_assignment,100);
  v_assignment_done:=coalesce(v_assignment_done,0);
  v_assignment_total:=coalesce(v_assignment_total,0);

  return jsonb_build_object(
    'ok',true,
    'course_code',v_course,
    'lesson_count',v_lessons,
    'lessons_completed',v_lesson_done,
    'audio_completed',v_lessons,
    'assignment_completed',v_assignment_done,
    'assignment_total',v_assignment_total,
    'assignment_score',v_assignment,
    'lessons',v_rows,
    'all_lessons_complete',v_lessons>0 and v_lesson_done=v_lessons,
    'all_audio_complete',true,
    'all_assignments_complete',v_assignment_done>=v_assignment_total,
    'exam_ready',v_lessons>0 and v_lesson_done=v_lessons and v_assignment_done>=v_assignment_total,
    'tracking_disabled',true
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.nh7_school_gate_for_email_v373(p_user_email text, p_course_code text DEFAULT 'foundation_school'::text, p_lesson_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := lower(trim(coalesce(p_user_email,'')));
  v_course text := coalesce(nullif(trim(coalesce(p_course_code,'')),''),'foundation_school');
  v_only_lesson text := nullif(trim(coalesce(p_lesson_code,'')),'');
  v_rows jsonb := '[]'::jsonb;
  v_missing_audio jsonb := '[]'::jsonb;
  v_missing_assignment jsonb := '[]'::jsonb;
  v_total integer := 0;
  v_audio_done integer := 0;
  v_assignment_done integer := 0;
  v_audio boolean;
  v_assignment boolean;
  v_assignment_status text;
  v_assignment_score integer;
  r record;
begin
  if auth.uid() is null or v_email='' or private.nh7_school_activity_owner_v580(null,v_email) is distinct from auth.uid() then
    raise exception 'login_required';
  end if;

  for r in
    select l.lesson_code,l.lesson_order,
           coalesce(nullif(l.content_data#>>'{course,code}',''),'foundation_school') as course_code,
           coalesce(l.content_data#>>'{translations,fa,class_title}',l.lesson_code) as title_fa,
           coalesce(l.content_data#>>'{translations,en,class_title}',l.lesson_code) as title_en,
           coalesce(l.content_data#>>'{translations,hr,class_title}',l.lesson_code) as title_hr
    from public.school_lessons l
    where l.is_active
      and coalesce(nullif(l.content_data#>>'{course,code}',''),'foundation_school')=v_course
      and (v_only_lesson is null or l.lesson_code=v_only_lesson)
    order by l.lesson_order,l.lesson_code
  loop
    v_total:=v_total+1;

    select case when private.nh7_school_cycle_v580(auth.uid(),v_course)>0 then exists(select 1 from private.nh7_school_progress_active_v580 p where private.nh7_school_activity_owner_v580(p.user_id,p.user_email)=auth.uid() and p.lesson_code=r.lesson_code and (p.completed_at is not null or p.progress_percent>=100)) else exists(
      select 1
      from public.nh7_audio_sessions s
      where lower(trim(coalesce(s.user_email,'')))=v_email
        and s.media_type='school'
        and s.media_id=r.lesson_code
        and s.completed=true
        and (
          s.duration_seconds<=0
          or greatest(s.max_position_seconds,s.listened_seconds)>=floor(s.duration_seconds*.90)
        )
    ) end into v_audio;

    select
      coalesce(a.status,''),
      coalesce(a.score_percent,0),
      (length(trim(coalesce(a.answer_text,'')))>=40
       and lower(trim(coalesce(a.status,''))) not in ('rejected','deleted','removed'))
    into v_assignment_status,v_assignment_score,v_assignment
    from private.nh7_school_assignments_active_v580 a
    where private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=auth.uid() and a.course_code=v_course
      and a.lesson_code=r.lesson_code
    limit 1;

    v_assignment:=coalesce(v_assignment,false);
    v_assignment_status:=coalesce(v_assignment_status,'');
    v_assignment_score:=coalesce(v_assignment_score,0);

    if v_audio then
      v_audio_done:=v_audio_done+1;
    else
      v_missing_audio:=v_missing_audio || jsonb_build_array(r.lesson_code);
    end if;

    if v_assignment then
      v_assignment_done:=v_assignment_done+1;
    else
      v_missing_assignment:=v_missing_assignment || jsonb_build_array(r.lesson_code);
    end if;

    v_rows:=v_rows || jsonb_build_array(jsonb_build_object(
      'lesson_code',r.lesson_code,
      'lesson_order',r.lesson_order,
      'course_code',r.course_code,
      'title_fa',r.title_fa,
      'title_en',r.title_en,
      'title_hr',r.title_hr,
      'audio_complete',v_audio,
      'assignment_complete',v_assignment,
      'assignment_status',v_assignment_status,
      'assignment_score',v_assignment_score
    ));
  end loop;

  return jsonb_build_object(
    'ok',true,
    'course_code',v_course,
    'lesson_code',v_only_lesson,
    'total_lessons',v_total,
    'audio_completed',v_audio_done,
    'assignments_completed',v_assignment_done,
    'all_audio_complete',(v_total>0 and v_audio_done=v_total),
    'all_assignments_complete',(v_total>0 and v_assignment_done=v_total),
    'ready_for_exam',(v_total>0 and v_audio_done=v_total and v_assignment_done=v_total),
    'missing_audio',v_missing_audio,
    'missing_assignments',v_missing_assignment,
    'lessons',v_rows
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.nh7_school_gate_for_email_v381(p_user_email text, p_course_code text DEFAULT 'foundation_school'::text, p_lesson_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text:=lower(trim(coalesce(p_user_email,'')));
  v_course text:=coalesce(nullif(trim(coalesce(p_course_code,'')),''),'foundation_school');
  v_only_lesson text:=nullif(trim(coalesce(p_lesson_code,'')),'');
  v_rows jsonb:='[]'::jsonb;
  v_missing_assignment jsonb:='[]'::jsonb;
  v_total integer:=0;
  v_assignment_done integer:=0;
  v_assignment boolean;
  v_assignment_status text;
  v_assignment_score integer;
  r record;
begin
  if auth.uid() is null or v_email='' or private.nh7_school_activity_owner_v580(null,v_email) is distinct from auth.uid() then raise exception 'login_required'; end if;
  for r in
    select l.lesson_code,l.lesson_order,
      coalesce(nullif(l.content_data#>>'{course,code}',''),'foundation_school') course_code,
      coalesce(l.content_data#>>'{translations,fa,class_title}',l.lesson_code) title_fa,
      coalesce(l.content_data#>>'{translations,en,class_title}',l.lesson_code) title_en,
      coalesce(l.content_data#>>'{translations,hr,class_title}',l.lesson_code) title_hr
    from public.school_lessons l
    where l.is_active
      and coalesce(nullif(l.content_data#>>'{course,code}',''),'foundation_school')=v_course
      and (v_only_lesson is null or l.lesson_code=v_only_lesson)
    order by l.lesson_order,l.lesson_code
  loop
    v_total:=v_total+1;
    select coalesce(a.status,''),coalesce(a.score_percent,0),
      (length(trim(coalesce(a.answer_text,'')))>=40
       and lower(trim(coalesce(a.status,''))) not in ('rejected','deleted','removed'))
    into v_assignment_status,v_assignment_score,v_assignment
    from private.nh7_school_assignments_active_v580 a
    where private.nh7_school_activity_owner_v580(a.user_id,a.user_email)=auth.uid() and a.course_code=v_course and a.lesson_code=r.lesson_code
    limit 1;

    v_assignment:=coalesce(v_assignment,false);
    v_assignment_status:=coalesce(v_assignment_status,'');
    v_assignment_score:=coalesce(v_assignment_score,0);

    if v_assignment then
      v_assignment_done:=v_assignment_done+1;
    else
      v_missing_assignment:=v_missing_assignment||jsonb_build_array(r.lesson_code);
    end if;

    v_rows:=v_rows||jsonb_build_array(jsonb_build_object(
      'lesson_code',r.lesson_code,
      'lesson_order',r.lesson_order,
      'course_code',r.course_code,
      'title_fa',r.title_fa,
      'title_en',r.title_en,
      'title_hr',r.title_hr,
      'audio_complete',true,
      'assignment_complete',v_assignment,
      'assignment_status',v_assignment_status,
      'assignment_score',v_assignment_score
    ));
  end loop;

  return jsonb_build_object(
    'ok',true,
    'course_code',v_course,
    'lesson_code',v_only_lesson,
    'total_lessons',v_total,
    'audio_completed',v_total,
    'assignments_completed',v_assignment_done,
    'all_audio_complete',true,
    'all_assignments_complete',(v_total>0 and v_assignment_done=v_total),
    'ready_for_exam',(v_total>0 and v_assignment_done=v_total),
    'missing_audio','[]'::jsonb,
    'missing_assignments',v_missing_assignment,
    'lessons',v_rows,
    'version','3.8.2-no-audio-gate'
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.nh7_submit_school_assignment_v372(p_course_code text, p_lesson_code text, p_answer_text text, p_language text DEFAULT 'en'::text, p_user_name text DEFAULT ''::text)
 RETURNS school_assignments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text:=lower(trim(coalesce(auth.jwt()->>'email','')));
  v_course text:=coalesce(nullif(trim(p_course_code),''),'foundation_school');
  v_code text:=trim(coalesce(p_lesson_code,''));
  v_answer text:=trim(coalesce(p_answer_text,''));
  v_audio jsonb;
  v_existing public.school_assignments;
  v_row public.school_assignments;
begin
  if auth.uid() is null or v_email='' then raise exception 'login_required'; end if;
  if not public.nh7_school_access_approved_v230(auth.uid(),v_email,'') then raise exception 'school_approval_required'; end if;
  if v_code='' or not exists(select 1 from public.school_lessons l where l.lesson_code=v_code and l.is_active) then raise exception 'lesson_not_found'; end if;

  if private.nh7_school_cycle_v580(auth.uid(),v_course)<>0 then raise exception 'school_cycle_changed';end if;
  v_audio:=public.nh7_school_audio_status_for_email_v372(v_email,v_code);
  if not coalesce((v_audio->>'completed')::boolean,false) then raise exception 'audio_completion_required'; end if;
  if length(v_answer)<40 or array_length(regexp_split_to_array(v_answer,'\s+'),1)<5 then raise exception 'assignment_answer_too_short'; end if;
  if regexp_replace(lower(v_answer),'[^[:alnum:]آ-ی]+','','g') ~ '^(.)(\1){15,}$' then raise exception 'assignment_answer_invalid'; end if;

  if not exists(select 1 from public.school_lessons l where l.lesson_code=v_code and l.course_code=v_course and l.is_active) then raise exception 'lesson_not_found';end if;
  v_row:=private.nh7_school_assignment_v580(v_course,v_code,v_answer,p_language,left(coalesce(p_user_name,''),200),0);
  perform private.nh7_school_progress_v580(v_code,100,now(),0);
  return v_row;
end;
$function$;

create or replace function private.nh7_school_assignment_v580(
  p_course_code text,
  p_lesson_code text,
  p_answer_text text,
  p_language text default 'en',
  p_user_name text default '', p_expected_cycle integer default 0
)
returns public.school_assignments
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(trim(coalesce((select auth.jwt())->>'email','')));
  v_write_email text := '';
  v_course text := coalesce(nullif(trim(p_course_code),''),'foundation_school');
  v_lesson text := trim(coalesce(p_lesson_code,''));
  v_answer text := trim(coalesce(p_answer_text,''));
  v_existing public.school_assignments;
  v_row public.school_assignments;
begin
  if v_uid is null then raise exception 'Login required'; end if;
  if not public.nh7_school_access_approved_v230(v_uid,'','') then
    raise exception 'school_approval_required';
  end if;
  perform private.nh7_school_ensure_cycle_v580(v_uid,v_course);if private.nh7_school_cycle_v580(v_uid,v_course) is distinct from p_expected_cycle then raise exception 'school_cycle_changed';end if;
  if v_lesson='' then raise exception 'Lesson code is required'; end if;
  if not exists(select 1 from public.school_lessons l where l.lesson_code=v_lesson and l.course_code=v_course and l.is_active) then raise exception 'lesson_not_found';end if;
  if length(v_answer)<10 then raise exception 'Assignment answer is too short'; end if;

  select lower(trim(u.email)) into v_write_email
  from auth.users u where u.id=v_uid limit 1;
  v_write_email:=coalesce(nullif(v_write_email,''),nullif(v_email,''));
  if coalesce(v_write_email,'')='' then raise exception 'Login required'; end if;

  select * into v_existing
  from private.nh7_school_assignments_active_v580 a
  where a.lesson_code=v_lesson
    and (
      a.user_id=v_uid
      or (a.user_id is null and v_email<>'' and lower(trim(a.user_email))=v_email)
    )
  order by case when a.user_id=v_uid then 0 else 1 end,a.updated_at desc
  limit 1
  for update;

  if found and lower(coalesce(v_existing.status,''))='approved' then
    raise exception 'assignment_already_approved';
  end if;

  if found then
    update public.school_assignments a
       set user_name=coalesce(p_user_name,''),
           course_code=v_course,
           answer_text=v_answer,
           language=case when lower(coalesce(p_language,'en')) in ('fa','en','hr') then lower(p_language) else 'en' end,
           status='submitted',
           score_percent=0,
           admin_feedback='',
           submitted_at=now(),
           reviewed_at=null,
           updated_at=now()
     where a.id=v_existing.id
     returning * into v_row;
  else
    insert into public.school_assignments(
      school_cycle,user_id,user_email,user_name,course_code,lesson_code,answer_text,language,
      status,score_percent,admin_feedback,submitted_at,reviewed_at,updated_at
    ) values(
      p_expected_cycle,v_uid,v_write_email,coalesce(p_user_name,''),v_course,v_lesson,v_answer,
      case when lower(coalesce(p_language,'en')) in ('fa','en','hr') then lower(p_language) else 'en' end,
      'submitted',0,'',now(),null,now()
    )
    returning * into v_row;
  end if;

  perform private.nh7_recalculate_exam_scores_identity_v128(v_uid,v_email,v_course);
  return v_row;
end;
$function$;

create function private.nh7_school_lock_active_assignment_v581(p_id uuid)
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


CREATE OR REPLACE FUNCTION public.nh7_admin_delete_school_assignment(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_row public.school_assignments;
begin
  if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_admin_is_admin_v170(), false) then raise exception 'Admin access required'; end if;
  v_row:=private.nh7_school_lock_active_assignment_v581(p_id);
  if v_row.id is null then return false; end if;
  delete from public.school_assignments where id=p_id;
  perform private.nh7_recalculate_exam_scores_identity_v128(private.nh7_school_activity_owner_v580(v_row.user_id,v_row.user_email),v_row.user_email,v_row.course_code);
  return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nh7_admin_review_assignment_v237(p_id uuid, p_status text, p_score integer DEFAULT 0, p_feedback text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_old public.school_assignments%rowtype;
  v_new public.school_assignments%rowtype;
  v_status text := lower(trim(coalesce(p_status,'')));
  v_feedback text := left(trim(coalesce(p_feedback,'')),4000);
  v_notified boolean := false;
  v_title text;
  v_body text;
begin
  if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_is_admin(),false) then
    raise exception 'Admin access required';
  end if;
  if v_status not in ('submitted','approved','needs_revision') then
    raise exception 'Invalid assignment status';
  end if;

  v_old:=private.nh7_school_lock_active_assignment_v581(p_id);
  if v_old.id is null then raise exception 'Assignment not found'; end if;

  update public.school_assignments
  set status=v_status,
      score_percent=case when v_status='needs_revision' then 0 else greatest(0,least(coalesce(p_score,0),100)) end,
      admin_feedback=v_feedback,
      reviewed_at=now(),
      updated_at=now()
  where id=p_id
  returning * into v_new;

  if v_status='needs_revision' and (coalesce(v_old.status,'')<>v_status or coalesce(v_old.admin_feedback,'')<>v_feedback) then
    v_title := case lower(coalesce(v_new.language,'fa'))
      when 'en' then 'Your assignment needs revision'
      when 'hr' then 'Vaš zadatak treba doradu'
      else 'تکلیف شما نیاز به اصلاح دارد' end;
    v_body := case lower(coalesce(v_new.language,'fa'))
      when 'en' then 'Please open the School section and revise your assignment.'
      when 'hr' then 'Otvorite odjeljak Škola i doradite svoj zadatak.'
      else 'لطفاً وارد بخش مدرسه شوید و تکلیف خود را طبق توضیح خادم اصلاح کنید.' end;
    if v_feedback<>'' then v_body := v_body || E'\n\n' || v_feedback; end if;
    insert into public.notification_inbox(user_email,title,body,category,language,delivered_at)
    values(lower(trim(v_new.user_email)),v_title,v_body,'school_assignment_review',coalesce(nullif(lower(v_new.language),''),'fa'),now());
    v_notified := true;
  end if;

  return jsonb_build_object('assignment',to_jsonb(v_new),'notified',v_notified);
end;
$function$;

create or replace function public.nh7_admin_review_school_assignment(p_id uuid,p_status text,p_score integer,p_feedback text default '')
returns public.school_assignments language plpgsql security definer set search_path='' as $$
declare r public.school_assignments; v_status text:=lower(coalesce(p_status,''));
begin
 if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_admin_is_admin_v170(),false) then raise exception 'Admin access required' using errcode='42501';end if;
 if v_status not in('approved','needs_revision','submitted') then raise exception 'invalid_assignment_status';end if;
 r:=private.nh7_school_lock_active_assignment_v581(p_id);
 if r.id is null then raise exception 'assignment_not_found';end if;
 update public.school_assignments set status=v_status,score_percent=greatest(0,least(100,coalesce(p_score,0))),admin_feedback=coalesce(p_feedback,''),reviewed_at=case when v_status in('approved','needs_revision') then now() else null end,updated_at=now() where id=p_id returning * into r;
 perform private.nh7_recalculate_exam_scores_identity_v128(r.user_id,r.user_email,r.course_code);
 return r;
end $$;

CREATE OR REPLACE FUNCTION public.nh7_admin_school_assignments_feed(p_limit integer DEFAULT 2000)
 RETURNS SETOF school_assignments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_admin_is_admin_v170(), false) then
    raise exception 'Admin access required';
  end if;
  return query
  select a.*
  from private.nh7_school_assignments_active_v580 a
  order by
    case a.status when 'submitted' then 0 when 'needs_revision' then 1 when 'approved' then 2 else 3 end,
    a.updated_at desc
  limit greatest(1, least(coalesce(p_limit,2000),5000));
end;
$function$;

CREATE OR REPLACE FUNCTION public.nh7_admin_school_assignments_feed_v237(p_limit integer DEFAULT 5000)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows jsonb;
begin
  if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_is_admin(),false) then
    raise exception 'Admin access required';
  end if;
  select coalesce(jsonb_agg(to_jsonb(a) order by
    case a.status when 'submitted' then 0 when 'needs_revision' then 1 when 'approved' then 2 else 3 end,
    a.updated_at desc), '[]'::jsonb)
  into v_rows
  from (
    select * from private.nh7_school_assignments_active_v580
    order by case status when 'submitted' then 0 when 'needs_revision' then 1 when 'approved' then 2 else 3 end, updated_at desc
    limit greatest(1, least(coalesce(p_limit,5000),10000))
  ) a;
  -- The admin client normalizes scalar RPC results by taking element zero.
  -- Return a single outer element so the normalized value remains the full row array.
  return jsonb_build_array(v_rows);
end;
$function$;

CREATE OR REPLACE FUNCTION public.nh7_admin_school_assignments_feed_v238(p_limit integer DEFAULT 5000)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows jsonb;
begin
  if auth.uid() is null or not coalesce(private.nh7_admin_is_owner_v350(),false) or not coalesce(public.nh7_is_admin(),false) then
    raise exception 'Admin access required';
  end if;

  select coalesce(jsonb_agg(to_jsonb(a) order by
    case a.status when 'submitted' then 0 when 'needs_revision' then 1 when 'approved' then 2 else 3 end,
    a.updated_at desc), '[]'::jsonb)
  into v_rows
  from (
    select *
    from private.nh7_school_assignments_active_v580
    order by case status when 'submitted' then 0 when 'needs_revision' then 1 when 'approved' then 2 else 3 end,
             updated_at desc
    limit greatest(1, least(coalesce(p_limit,5000),10000))
  ) a;

  return jsonb_build_object('rows', v_rows, 'count', jsonb_array_length(v_rows));
end;
$function$;
