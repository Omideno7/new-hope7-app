/* Actual v580 migration plus isolated review candidate, synthetic students only. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto'),{database}=require('./school-v580/database.cjs');
(async()=>{const f=await database(),{db,A,B,OWNER,DELEGATE,lessons,exams}=f,yes=[{question_id:1,selected:0}],no=[{question_id:1,selected:1}];
try{
 await db.exec('reset role');const candidate=fs.readFileSync('supabase/review/school-progression-v580/retry-policy.sql','utf8');await assert.rejects(()=>db.exec(candidate),/isolated_review_fixture_required/);await db.exec("select set_config('nh7.review_only','synthetic-school-retry',false)");await db.exec(candidate);
 const rpc=f.rpc, bad=(fn,re)=>assert.rejects(fn,re), state=(uid=A)=>rpc(uid,'nh7_school_path_state_v351',[]), submit=(uid,exam,answers,cycle=0,key=null,id=randomUUID())=>rpc(uid,'nh7_school_submit_v580',[exam,answers,cycle,id,key]);
 async function adminQuery(sql,args=[]){await db.exec('reset role');return (await db.query(sql,args)).rows}
 async function prepare(uid,lesson,cycle){await rpc(uid,'nh7_school_progress_save_cycle_v580',[lesson,100,'2026-10-17T10:00:00Z',cycle]);const a=await rpc(uid,'nh7_school_assignment_submit_cycle_v580',['foundation_school',lesson,'Complete synthetic answer.','en','Synthetic student',cycle]);await rpc(OWNER,'nh7_admin_review_school_assignment',[a.id,'approved',100,'Approved fixture'])}
 const lessonExam=(await adminQuery("insert into school_exams(lesson_code,exam_scope,course_code,questions,passing_score,max_attempts) values($1,'lesson','foundation_school',$2,70,1) returning id",[lessons[0],[{question:{en:'Lesson quiz'},options:[{en:'Right'},{en:'Wrong'}],correct:0}]]))[0].id;
 const session=uid=>rpc(uid,'nh7_school_exam_session_v340',[null,lessons[0]]);
 await prepare(A,lessons[0],0);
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
 const restartId=randomUUID(),restart=await rpc(A,'nh7_school_restart_v580',[0,restartId,true]);assert.equal(restart.state.cycle,1);assert.equal(restart.state.current_stage,1);assert.equal(restart.state.assessment_restart_required,false);assert.equal(restart.state.progress.length,0);assert.equal(restart.state.assignments.length,0);assert.equal((await session(A)).remaining_attempts,3);
 assert.equal((await rpc(A,'nh7_school_restart_v580',[0,restartId,true])).replayed,true);
 await bad(()=>submit(A,replacement,no,0),/school_cycle_changed/);assert.deepEqual(await adminQuery('select * from school_exam_attempts where user_id=$1 order by id',[A]),before);assert.deepEqual(await adminQuery('select * from school_student_identities where user_id=$1',[A]),studentBefore);assert.deepEqual(await adminQuery('select id,email from auth.users where id=$1',[A]),accountBefore);
 // Passing before exhaustion must not lock later lessons or the class.
 await submit(A,replacement,no,1);assert.equal((await submit(A,replacement,yes,1)).passed,true);assert.equal((await state(A)).cycle.assessment_restart_required,false);
 // Class assessment is a distinct budget; it cannot bypass an exhausted lesson budget.
 await prepare(B,lessons[0],0);
 for(let n=0;n<3;n++){const q=await submit(B,exams[0],no,0,'class_01');assert.equal(q.passed,false);if(n===2)assert.equal(q.access_state,'RESTART_REQUIRED')}
 assert.equal((await state(B)).classes[0].ready,false);assert.equal((await state(B)).classes[0].remaining_attempts,0);
 await bad(()=>submit(B,exams[0],yes,0,'class_01'),/school_restart_required/);
 // Existing final remains independently limited; completing current course uses same score logic.
 await prepare(A,lessons[0],1);assert.equal((await submit(A,exams[0],yes,1,'class_01')).passed,true);
 for(let i=1;i<lessons.length;i++)await prepare(A,lessons[i],1);
 for(let n=2;n<=7;n++)assert.equal((await submit(A,exams[n-1],yes,1,'class_'+String(n).padStart(2,'0'))).passed,true);
 for(let n=0;n<3;n++){const q=await submit(A,f.final,no,1);if(n===2)assert.equal(q.access_state,'RESTART_REQUIRED')}
 await bad(()=>submit(A,f.final,no,1),/final_exam_not_ready/);
 assert.equal((await rpc(A,'nh7_school_restart_v580',[1,randomUUID(),true])).state.cycle,2);
 await f.actor(B);await bad(()=>db.query('select private.nh7_school_assessment_budget_v581($1,$2)',[A,'foundation_school']),/permission denied/);
 assert.equal((await adminQuery('select count(*) n from school_exam_attempts where user_id=$1 and school_cycle=0',[A]))[0].n,3);
 console.log('PASS isolated PostgreSQL retry candidate: lesson/class/final independent 3-fail limits; replay/no bypass/replaced quiz, same UID/email/Student ID, preserved cycle history, A/B/anon/private guards.');
}finally{await db.close()}})().catch(e=>{console.error(e.message,e.cause?.message);process.exitCode=1});
