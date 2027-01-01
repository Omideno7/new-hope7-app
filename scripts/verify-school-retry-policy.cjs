/* Actual v580 migration plus isolated review candidate, synthetic students only. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto'),{database}=require('./school-v580/database.cjs');
(async()=>{const f=await database(),{db,A,B,OWNER,DELEGATE,lessons,exams}=f,yes=[{question_id:1,selected:0}],no=[{question_id:1,selected:1}];
try{
 await db.exec('reset role');
 // Install exact historical v350 definitions in this isolated fixture, not a mock.
 const historical=(path,name)=>{const src=fs.readFileSync(path,'utf8'),start=src.indexOf('create or replace function public.'+name+'(');assert.ok(start>=0,name);return src.slice(start,src.indexOf('$$;',src.indexOf('as $$',start))+3)};
 for(const name of ['nh7_school_class_exam_session_v350','nh7_school_final_exam_session_v350'])await db.exec(historical('supabase/migrations/20260918_school_path_v350_legacy_compat.sql',name));
 await db.exec(historical('supabase/migrations/20260917_school_path_v350_candidate.sql','nh7_school_path_state_v350'));
 await db.exec('revoke all on function public.nh7_school_class_exam_session_v350(text),public.nh7_school_final_exam_session_v350(text),public.nh7_school_path_state_v350() from public;grant execute on function public.nh7_school_class_exam_session_v350(text),public.nh7_school_final_exam_session_v350(text),public.nh7_school_path_state_v350() to authenticated,service_role;');
 // Recreate exact captured function definitions/ACLs with synthetic supporting tables.
 // The audio helper is a read-only synthetic completed fixture; no real audio events.
 await db.exec(`create function public.nh7_is_admin() returns boolean language sql stable as $$select auth.uid() in ('${OWNER}','${DELEGATE}')$$;create table public.notification_inbox(user_email text,title text,body text,category text,language text,delivered_at timestamptz);create table public.nh7_audio_sessions(user_email text,media_type text,media_id text,completed boolean,duration_seconds integer,max_position_seconds integer,listened_seconds integer);create function public.nh7_school_audio_status_for_email_v372(p_email text,p_lesson_code text) returns jsonb language sql stable as $$select jsonb_build_object('completed',true,'lesson_code',p_lesson_code)$$;`);
 const legacyDefs=JSON.parse(fs.readFileSync('scripts/fixtures/school-legacy-live-v581.json','utf8')).functions;
 for(const row of legacyDefs){await db.exec(row.definition);const sig='public.'+row.proname+'('+row.args.split(', ').map(x=>x.slice(x.indexOf(' ')+1)).join(',')+')';await db.exec('revoke all on function '+sig+' from public,anon,authenticated;'+(row.auth_exec?'grant execute on function '+sig+' to authenticated;':''));const md=(await db.query('select md5(pg_get_functiondef($1::regprocedure)) hash',[sig])).rows[0].hash;assert.equal(md,row.fingerprint,'Exact legacy SQL fingerprint '+row.proname)}
 const candidate=fs.readFileSync('supabase/review/school-progression-v580/retry-policy.sql','utf8');await assert.rejects(()=>db.exec(candidate),/isolated_review_fixture_required/);await db.exec("select set_config('nh7.review_only','synthetic-school-retry',false)");
 await db.exec('grant usage on schema private to authenticated;');await assert.rejects(()=>db.exec('BEGIN;'+candidate+'COMMIT;'),/private_schema_client_usage/);await db.exec('ROLLBACK;revoke usage on schema private from authenticated;');
 await db.exec('alter table school_progress disable row level security;');await assert.rejects(()=>db.exec('BEGIN;'+candidate+'COMMIT;'),/school_rls_baseline_required/);await db.exec('ROLLBACK;alter table school_progress enable row level security;');
 await db.exec('revoke execute on function public.nh7_school_requirements_v380(text) from authenticated;');await assert.rejects(()=>db.exec('BEGIN;'+candidate+'COMMIT;'),/legacy_school_contract_drift: nh7_school_requirements_v380/);await db.exec('ROLLBACK;grant execute on function public.nh7_school_requirements_v380(text) to authenticated;');await db.exec(candidate);
 await db.exec(`create function public.fixture_legacy_gate(p_email text,p_legacy boolean) returns jsonb language sql security definer set search_path='' as $$select case when p_legacy then public.nh7_school_gate_for_email_v373(p_email,'foundation_school',null) else public.nh7_school_gate_for_email_v381(p_email,'foundation_school',null) end$$;revoke all on function public.fixture_legacy_gate(text,boolean) from public;grant execute on function public.fixture_legacy_gate(text,boolean) to authenticated;insert into public.nh7_audio_sessions(user_email,media_type,media_id,completed,duration_seconds,max_position_seconds,listened_seconds) values('a@example.invalid','school','class_01_new_creation',true,100,100,100);`);
 const rpc=f.rpc, bad=(fn,re)=>assert.rejects(fn,re), state=(uid=A)=>rpc(uid,'nh7_school_path_state_v351',[]), submit=(uid,exam,answers,cycle=0,key=null,id=randomUUID())=>rpc(uid,'nh7_school_submit_v580',[exam,answers,cycle,id,key]);
 async function adminQuery(sql,args=[]){await db.exec('reset role');return (await db.query(sql,args)).rows}
 async function prepare(uid,lesson,cycle){await rpc(uid,'nh7_school_progress_save_cycle_v580',[lesson,100,'2026-10-17T10:00:00Z',cycle]);const a=await rpc(uid,'nh7_school_assignment_submit_cycle_v580',['foundation_school',lesson,'Complete synthetic answer.','en','Synthetic student',cycle]);await rpc(OWNER,'nh7_admin_review_school_assignment',[a.id,'approved',100,'Approved fixture'])}
 // Simulate the existing production-style permissive select policies (UID, unbound email,
 // broad admin). Deliberately allow an extra anonymous read and owner DELETE in this
 // fixture to prove the restrictive policies cannot be bypassed by permissive ORs.
 await db.exec('reset role');for(const t of ['school_progress','school_assignments','school_exam_attempts'])await db.exec(`grant select on public.${t} to anon;create policy fixture_anon_read on public.${t} for select to anon using(true);create policy fixture_legacy_admin_read on public.${t} for select to authenticated using((user_id is null and lower(user_email)=lower(auth.jwt()->>'email')) or auth.uid() in ('${OWNER}','${DELEGATE}'));`);
 await db.exec(`grant insert,update,delete on school_progress to authenticated;create policy fixture_safe_insert on school_progress for insert to authenticated with check(user_id=auth.uid() and lesson_code not like 'course:%' and exam_id is null and exam_score is null and exam_passed is null);create policy fixture_safe_update on school_progress for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and lesson_code not like 'course:%' and exam_id is null and exam_score is null and exam_passed is null);create policy fixture_overbroad_delete on school_progress for delete to authenticated using(user_id=auth.uid());`);
 const tables=['school_progress','school_assignments','school_exam_attempts'];
 async function directRows(uid,table,target){await f.actor(uid);return (await db.query('select * from '+table+' where user_id=$1 order by id',[target])).rows}
 async function archivedRows(target,cycle){const r={};for(const table of tables)r[table]=await adminQuery('select * from '+table+' where user_id=$1 and school_cycle=$2 order by id',[target,cycle]);return r}
 // Before restart, ordinary and authorized admin direct reads remain unchanged.
 const lessonExam=(await adminQuery("insert into school_exams(lesson_code,exam_scope,course_code,questions,passing_score,max_attempts) values($1,'lesson','foundation_school',$2,70,1) returning id",[lessons[0],[{question:{en:'Lesson quiz'},options:[{en:'Right'},{en:'Wrong'}],correct:0}]]))[0].id;
 const session=uid=>rpc(uid,'nh7_school_exam_session_v340',[null,lessons[0]]);
 await prepare(A,lessons[0],0);
 // Exact preserved active payload shape; broad legacy role check is not sufficient for archive owner authorization.
 const requirements=(uid)=>rpc(uid,'nh7_school_requirements_v380',['foundation_school']),requirements372=(uid)=>rpc(uid,'nh7_school_requirements_v372',['foundation_school']);
 const active380=await requirements(A);assert.equal(active380.lessons_completed,1);assert.equal(active380.tracking_disabled,true);const active372=await requirements372(A);assert.equal(active372.total_lessons,8);const gate0=await rpc(A,'fixture_legacy_gate',['a@example.invalid',true]);assert.equal(gate0.audio_completed,1);await bad(()=>rpc(B,'fixture_legacy_gate',['a@example.invalid',false]),/login_required/);await bad(()=>rpc(A,'nh7_school_gate_for_email_v381',['a@example.invalid','foundation_school',null]),/permission denied/);assert.ok(active372.lessons.find(x=>x.lesson_code===lessons[0]).assignment_id);
 const feed=(uid)=>rpc(uid,'nh7_admin_school_assignments_feed_v238',[5000]);assert.equal((await feed(OWNER)).count,1);assert.equal((await rpc(OWNER,'nh7_admin_school_assignments_feed_v237',[5000]))[0].length,1);await f.actor(OWNER);assert.equal((await db.query('select * from nh7_admin_school_assignments_feed(2000)')).rows.length,1);
 for(const uid of [A,B,DELEGATE,null])await bad(()=>feed(uid),/Admin access required|permission denied/);

 assert.equal((await session(A)).remaining_attempts,3);
 assert.equal((await session(A)).unlimited_attempts,false);
 await bad(()=>rpc(A,'nh7_school_restart_v580',[0,randomUUID(),true]),/restart_not_required/);
 await bad(()=>submit(A,lessonExam,[]),/invalid_answers/);
 const id=randomUUID();let first=await submit(A,lessonExam,no,0,null,id);
 assert.equal(first.passed,false);assert.equal(first.budget.assessment_attempts[lessons[0]].remaining_attempts,2);
 assert.equal((await submit(A,lessonExam,no,0,null,id)).replayed,true);
 assert.equal((await session(A)).remaining_attempts,2);
 await bad(()=>submit(A,lessonExam,yes,0,null,id),/request_id_reused/);
 await submit(A,lessonExam,no);assert.equal((await session(A)).remaining_attempts,1);
 // Swap the active exam ID; attempts are tied to the stable lesson, not exam ID.
 await adminQuery('update school_exams set is_active=false where id=$1',[lessonExam]);
 const replacement=(await adminQuery("insert into school_exams(lesson_code,exam_scope,course_code,questions,passing_score,max_attempts) values($1,'lesson','foundation_school',$2,70,99) returning id",[lessons[0],[{question:{en:'Replacement quiz'},options:[{en:'Right'},{en:'Wrong'}],correct:0}]]))[0].id;
 assert.equal((await session(A)).remaining_attempts,1);
 const thirdId=randomUUID(),third=await submit(A,replacement,no,0,null,thirdId);assert.equal(third.access_state,'RESTART_REQUIRED');assert.equal(third.budget.assessment_attempts[lessons[0]].failed,3);assert.equal(third.budget.remaining_attempts,3);
 assert.equal((await submit(A,replacement,no,0,null,thirdId)).replayed,true);assert.equal((await session(A)).exam.questions.length,0);assert.equal((await state()).cycle.assessment_restart_required,true);assert.equal((await state()).classes[0].ready,false);assert.equal((await state()).final.ready,false);
 await bad(()=>submit(A,replacement,yes),/school_restart_required/);await bad(()=>submit(A,exams[0],yes,0,'class_01'),/school_restart_required/);
 assert.equal((await session(B)).remaining_attempts,3);assert.equal((await state(B)).cycle.assessment_restart_required,false);
 await bad(()=>rpc(null,'nh7_school_restart_v580',[0,randomUUID(),true]),/login_required|permission denied/);
 await bad(()=>rpc(A,'nh7_school_restart_v580',[0,randomUUID(),false]),/confirmation_reason/);
 const before=await adminQuery('select * from school_exam_attempts where user_id=$1 order by id',[A]);
 const studentBefore=await adminQuery('select * from school_student_identities where user_id=$1',[A]),accountBefore=await adminQuery('select id,email from auth.users where id=$1',[A]);
 const archiveBefore=await archivedRows(A,0);for(const t of tables){assert.ok(archiveBefore[t].length>0);for(const uid of [A,OWNER,DELEGATE])assert.deepEqual(await directRows(uid,t,A),archiveBefore[t]);assert.equal((await directRows(B,t,A)).length,0);assert.equal((await directRows(null,t,A)).length,0)}
 const restartId=randomUUID(),restart=await rpc(A,'nh7_school_restart_v580',[0,restartId,true]);assert.equal(restart.state.cycle,1);assert.equal(restart.state.current_stage,1);assert.equal(restart.state.assessment_restart_required,false);assert.equal(restart.state.progress.length,0);assert.equal(restart.state.assignments.length,0);assert.equal((await session(A)).remaining_attempts,3);
 assert.equal((await rpc(A,'nh7_school_restart_v580',[0,restartId,true])).replayed,true);
 await bad(()=>submit(A,replacement,no,0),/school_cycle_changed/);assert.deepEqual(await adminQuery('select * from school_exam_attempts where user_id=$1 order by id',[A]),before);assert.deepEqual(await adminQuery('select * from school_student_identities where user_id=$1',[A]),studentBefore);assert.deepEqual(await adminQuery('select id,email from auth.users where id=$1',[A]),accountBefore);
 const currentSnapshot=await rpc(A,'nh7_get_my_school_snapshot_v2110',[]);assert.equal(currentSnapshot.progress.length,0);assert.equal(currentSnapshot.assignments.length,0);
 const legacyPath=await rpc(A,'nh7_school_path_state_v350',[]);assert.equal(legacyPath.classes[0].lessons_complete,false);assert.equal(legacyPath.classes[0].assignments_approved,false);assert.equal(legacyPath.classes[1].class_unlocked,false);assert.equal(legacyPath.final.passed_already,false);
 assert.equal((await rpc(A,'nh7_school_class_exam_session_v350',['class_01'])).lessons_complete,false);assert.equal((await rpc(A,'nh7_school_final_exam_session_v350',['foundation_school'])).ready,false);for(const n of ['nh7_school_path_state_v350','nh7_school_class_exam_session_v350','nh7_school_final_exam_session_v350'])await bad(()=>rpc(null,n,n==='nh7_school_path_state_v350'?[]:[n.includes('class')?'class_01':'foundation_school']),/permission denied/);
 // The old rows remain physically intact, but direct table access is current-cycle only.
 for(const t of tables)for(const uid of [A,B,OWNER,DELEGATE,null])assert.equal((await directRows(uid,t,A)).length,0,'Closed-cycle row cannot be selected through a legacy REST/table path');
 // All student legacy paths report the fresh cycle, not old grades or task status.
 const zero380=await requirements(A),zero372=await requirements372(A);assert.equal(zero380.lessons_completed,0);assert.equal(zero380.assignment_completed,0);assert.equal(zero380.exam_ready,false);assert.equal(zero372.assignments_submitted_count,0);assert.equal(zero372.attempts_used,0);assert.ok(zero372.lessons.every(x=>x.assignment_id===null));assert.equal(zero372.audio_completed_count,0);assert.ok(zero372.lessons.every(x=>x.audio.session_count===0&&!x.audio_completed));for(const v of [true,false]){const gate=await rpc(A,'fixture_legacy_gate',['a@example.invalid',v]);assert.equal(gate.assignments_completed,0);assert.equal(gate.ready_for_exam,false);if(v)assert.equal(gate.audio_completed,0)}
 assert.equal((await feed(OWNER)).count,0);assert.equal((await rpc(OWNER,'nh7_admin_school_assignments_feed_v237',[5000]))[0].length,0);await f.actor(OWNER);assert.equal((await db.query('select * from nh7_admin_school_assignments_feed(2000)')).rows.length,0);
 const oldAssignmentId=archiveBefore.school_assignments[0].id;
 await bad(()=>rpc(OWNER,'nh7_admin_review_assignment_v237',[oldAssignmentId,'needs_revision',0,'Must not notify on archived work']),/closed_cycle_immutable/);await bad(()=>rpc(OWNER,'nh7_admin_delete_school_assignment',[oldAssignmentId]),/closed_cycle_immutable/);await bad(()=>rpc(OWNER,'nh7_admin_review_school_assignment',[oldAssignmentId,'approved',100,'Old remains']),/closed_cycle_immutable/);
 assert.equal((await adminQuery('select count(*) n from notification_inbox'))[0].n,0);for(const uid of [A,B,DELEGATE,null])await bad(()=>rpc(uid,'nh7_admin_review_assignment_v237',[oldAssignmentId,'approved',100,'Forbidden']),/Admin access required|permission denied/);
 await bad(()=>rpc(A,'nh7_submit_school_assignment_v372',['foundation_school',lessons[0],'A long synthetic answer which cannot be written into an old course.','en','Synthetic student']),/school_cycle_changed/);
 const archive=await rpc(OWNER,'nh7_admin_school_history_v580',[A,0,0]);const ids=rows=>rows.map(x=>x.id).sort();for(const [field,t] of [['progress','school_progress'],['assignments','school_assignments'],['attempts','school_exam_attempts']])assert.deepEqual(ids(archive[field]),ids(archiveBefore[t]));
 for(const uid of [A,B,DELEGATE,null])await bad(()=>rpc(uid,'nh7_admin_school_history_v580',[A,0,0]),/owner_required|permission denied/);
 await f.actor(A);await bad(()=>db.query('select private.nh7_school_active_row_v581($1,$2,$3,0,null)',[B,'b@example.invalid','foundation_school']),/permission denied/);
 assert.equal((await db.query('update school_progress set progress_percent=0 where id=$1 returning id',[archiveBefore.school_progress[0].id])).rows.length,0);
 assert.equal((await db.query('delete from school_progress where id=$1 returning id',[archiveBefore.school_progress[0].id])).rows.length,0);
 await bad(()=>db.query("insert into school_progress(user_email,lesson_code,school_cycle,progress_percent) values('a@example.invalid',$1,0,100)",[lessons[1]]),/school_cycle_changed|row-level security/);
 const activeDirect=(await db.query("insert into school_progress(user_email,lesson_code,school_cycle,progress_percent) values('a@example.invalid',$1,1,25) returning id",[lessons[1]])).rows[0];
 assert.ok(activeDirect.id);assert.equal((await db.query('update school_progress set progress_percent=30 where id=$1 returning progress_percent',[activeDirect.id])).rows[0].progress_percent,30);
 for(const uid of [A,OWNER,DELEGATE])assert.equal((await directRows(uid,'school_progress',A)).length,1);assert.equal((await directRows(B,'school_progress',A)).length,0);
 assert.deepEqual(await archivedRows(A,0),archiveBefore);
 // Current-cycle review and notification still work, and direct legacy delete is bounded.
 await bad(()=>rpc(A,'nh7_school_assignment_submit_cycle_v580',['other_course',lessons[1],'Synthetic cross-course attempt must fail.','en','Synthetic student',0]),/lesson_not_found/);
 const activeAssignment=await rpc(A,'nh7_school_assignment_submit_cycle_v580',['foundation_school',lessons[1],'A fresh synthetic answer in the active course.','en','Synthetic student',1]);
 const revision=await rpc(OWNER,'nh7_admin_review_assignment_v237',[activeAssignment.id,'needs_revision',60,'Synthetic correction']);assert.equal(revision.assignment.score_percent,0);assert.equal(revision.notified,true);assert.equal((await adminQuery('select count(*) n from notification_inbox'))[0].n,1);const activeFeed=await feed(OWNER);assert.equal(activeFeed.count,1);assert.equal(activeFeed.rows[0].id,activeAssignment.id);
 assert.equal(await rpc(OWNER,'nh7_admin_delete_school_assignment',[activeAssignment.id]),true);assert.equal((await feed(OWNER)).count,0);assert.deepEqual(await archivedRows(A,0),archiveBefore);
 // Passing before exhaustion must not lock later lessons or the class.
 await submit(A,replacement,no,1);assert.equal((await submit(A,replacement,yes,1)).passed,true);assert.equal((await state(A)).cycle.assessment_restart_required,false);
 // Class assessment is a distinct budget; it cannot bypass an exhausted lesson budget.
 // Legacy cycle-zero write preserves assignment validation and lesson completion.
 await bad(()=>rpc(B,'nh7_submit_school_assignment_v372',['foundation_school',lessons[1],'too short','en','B']),/assignment_answer_too_short/);
 const legacyWritten=await rpc(B,'nh7_submit_school_assignment_v372',['foundation_school',lessons[1],'A synthetic answer with more than forty characters for compatibility.','en','B']);assert.equal(legacyWritten.school_cycle,0);assert.equal(legacyWritten.user_id,B);assert.equal((await requirements(B)).lessons_completed,1);
 // A legacy email-only row is visible to the unique matching actor in generation zero.
 await adminQuery('alter table school_progress disable trigger identity_guard');const legacy=(await adminQuery("insert into school_progress(user_email,lesson_code,progress_percent,school_cycle) values('b@example.invalid',$1,100,0) returning id",[lessons[7]]))[0];await adminQuery('alter table school_progress enable trigger identity_guard');await f.actor(B);assert.equal((await db.query('select id from school_progress where id=$1',[legacy.id])).rows.length,1);await f.actor(A);assert.equal((await db.query('select id from school_progress where id=$1',[legacy.id])).rows.length,0);
 await prepare(B,lessons[0],0);
 for(let n=0;n<3;n++){const q=await submit(B,exams[0],no,0,'class_01');assert.equal(q.passed,false);if(n===2)assert.equal(q.access_state,'RESTART_REQUIRED')}
 assert.equal((await state(B)).classes[0].ready,false);assert.equal((await state(B)).classes[0].remaining_attempts,0);
 await bad(()=>submit(B,exams[0],yes,0,'class_01'),/school_restart_required/);
 assert.equal((await rpc(B,'nh7_school_restart_v580',[0,randomUUID(),true])).state.progress.length,0);for(const uid of [B,OWNER,DELEGATE,null]){await f.actor(uid);assert.equal((await db.query('select id from school_progress where id=$1',[legacy.id])).rows.length,0)}assert.ok((await rpc(OWNER,'nh7_admin_school_history_v580',[B,0,0])).progress.some(x=>x.id===legacy.id));

 // Existing final remains independently limited; completing current course uses same score logic.
 await prepare(A,lessons[0],1);assert.equal((await submit(A,exams[0],yes,1,'class_01')).passed,true);
 for(let i=1;i<lessons.length;i++)await prepare(A,lessons[i],1);
 for(let n=2;n<=7;n++)assert.equal((await submit(A,exams[n-1],yes,1,'class_'+String(n).padStart(2,'0'))).passed,true);
 for(let n=0;n<3;n++){const q=await submit(A,f.final,no,1);if(n===2)assert.equal(q.access_state,'RESTART_REQUIRED')}
 await bad(()=>submit(A,f.final,no,1),/final_exam_not_ready/);
 assert.equal((await rpc(A,'nh7_school_restart_v580',[1,randomUUID(),true])).state.cycle,2);
 await f.actor(B);await bad(()=>db.query('select private.nh7_school_assessment_budget_v581($1,$2)',[A,'foundation_school']),/permission denied/);
 assert.equal((await adminQuery('select count(*) n from school_exam_attempts where user_id=$1 and school_cycle=0',[A]))[0].n,3);
 console.log('PASS exact ten legacy definer fingerprints/ACL drift, active-only requirements/gates/feeds, old audio evidence hidden, cycle-zero legacy submit only, cycle-locked review/delete rejects archive, active revision notification preserved and owner-only guards, cross-course lesson rejection.');
 console.log('PASS direct archive RLS: authenticated/anon/legacy/admin direct reads confined to active cycle, active safe progress INSERT/UPDATE retained, old UPDATE/DELETE denied, exact history unchanged and owner-only RPC preserved.');
 console.log('PASS isolated PostgreSQL retry candidate: lesson/class/final independent 3-fail limits; replay/no bypass/replaced quiz, same UID/email/Student ID, preserved cycle history, A/B/anon/private guards.');
}finally{await db.close()}})().catch(e=>{console.error(e.message,e.cause?.message);process.exitCode=1});
