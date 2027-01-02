/* Review-only daily civil calendar, immutable versioned source metadata. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto'),{PGlite}=require('@electric-sql/pglite');
const OWNER='00000000-0000-4000-8000-000000000001',OTHER='00000000-0000-4000-8000-000000000002',MEMBER='00000000-0000-4000-8000-000000000003',SHA='a'.repeat(64),SHA2='b'.repeat(64);
const fixture=n=>Array.from({length:n},(_,i)=>({day:i+1,segments:[{p:i+1,rect:[1000,2000,500000,800000]}]}));
const calendarDate=n=>new Date(Date.UTC(2027,0,1)+n*86400000).toISOString().slice(0,10);
(async()=>{
 const {dailyCalendarPosition:position,localCivilDate}=await import('../supabase/review/daily-calendar-v583/calendar.mjs');
 for(const y of [2023,2024,2027,2028,2099,2100]){
  assert.equal(position('word',y+'-01-01').day,1);assert.equal(position('word',y+'-02-28').day,59);assert.equal(position('word',y+'-03-01').day,60);assert.equal(position('word',y+'-12-31').day,365);
 }
 assert.equal(position('word','2028-02-29').day,59);assert.equal(position('faith',calendarDate(0),'2027-01-01').day,1);
 assert.equal(position('faith',calendarDate(364),'2027-01-01').day,365);assert.equal(position('faith',calendarDate(365),'2027-01-01').day,366);assert.equal(position('faith',calendarDate(434),'2027-01-01').day,435);assert.deepEqual(position('faith',calendarDate(435),'2027-01-01'),{date:calendarDate(435),day:1,total:435,cycle:'2'});assert.equal(position('faith','2026-12-31','2027-01-01'),null);
 for(const d of ['2027-02-29','2027-00-01','2027-04-31','2027-01-00','2027-1-01','2027-01-01T00:00:00Z',null])assert.throws(()=>position('word',d));
 for(const tz of ['Europe/Zagreb','Pacific/Honolulu','Pacific/Kiritimati']){process.env.TZ=tz;const d=new Date(2027,0,1,0,1);assert.equal(localCivilDate(d),'2027-01-01');assert.equal(localCivilDate(new Date(2027,2,28,23,59)),'2027-03-28')}
 const db=new PGlite(),q=(s,p=[])=>db.query(s,p),one=async(s,p=[])=> (await q(s,p)).rows[0].v;
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema private;
 create table auth.users(id uuid primary key,email_confirmed_at timestamptz,banned_until timestamptz);
 create table private.nh7_admin_members_v350(user_id uuid primary key references auth.users(id),role text,is_active boolean);
 insert into auth.users values('${OWNER}',now(),null),('${OTHER}',now(),null),('${MEMBER}',now(),null);
 insert into private.nh7_admin_members_v350 values('${OWNER}','owner',true),('${OTHER}','owner',true),('${MEMBER}','delegate',true);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 revoke all on schema private from public,anon,authenticated,service_role;grant usage on schema auth to anon,authenticated;`);
 const sql=fs.readFileSync('supabase/review/daily-calendar-v583/catalog-contract.sql','utf8');await assert.rejects(db.exec(sql),/isolated_daily_review/);await db.exec("select set_config('nh7.review_only','synthetic-daily-calendar-v583',false)");await db.exec(sql);
 const compare=await q("select d::date as date,private.nh7_daily_position_v583('word',d::date,null) as word,private.nh7_daily_position_v583('faith',d::date,'2027-01-01') as faith from generate_series(timestamp '2026-12-28',timestamp '2029-01-02',interval '1 day') d");
 for(const r of compare.rows){const key=r.word.date;assert.deepEqual(r.word,position('word',key));assert.deepEqual(r.faith,position('faith',key,'2027-01-01'))}
 const actor=async(role,uid='')=>{await db.exec('reset role');await q("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec('set role '+role)};
 const get=(kind='word',lang='fa',date='2027-01-01')=>one('select public.nh7_public_daily_v583($1,$2,$3) v',[kind,lang,date]);
 const download=(kind='word',lang='fa',version=OWNER,sha=SHA)=>one('select public.nh7_public_daily_download_v583($1,$2,$3,$4) v',[kind,lang,version,sha]);
 const status=(kind='word',lang='fa')=>one('select public.nh7_admin_daily_status_v583($1,$2) v',[kind,lang]);
 const stage=(rev=0,items=fixture(365),sha=SHA,lang='fa',bytes=1000,pages=785)=>one('select public.nh7_admin_stage_daily_word_v583($1,$2,$3,$4,$5,$6,$7,$8::jsonb) v',[lang,rev,sha,bytes,pages,595320,841920,JSON.stringify(items)]);
 const faithStage=(items=fixture(435),anchor='2027-01-01',lang='fa',pages=785,sha=SHA)=>one('select public.nh7_service_stage_faith_v583($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) v',[OWNER,lang,sha,1000,pages,595320,841920,anchor,JSON.stringify(items)]);
 const attest=(k,v,rev=0,sha=SHA,digest=v.manifest_sha,uid=OWNER,lang='fa')=>one('select public.nh7_service_attest_daily_v583($1,$2,$3,$4,$5,$6,$7) v',[uid,k,lang,rev,v.version,sha,digest]);
 const activate=(k,v,rev=0,digest=v.manifest_sha,lang='fa')=>one('select public.nh7_admin_activate_daily_v583($1,$2,$3,$4,$5) v',[k,lang,rev,v.version,digest]);
 const discard=(v,rev=0,lang='fa')=>one('select public.nh7_admin_discard_daily_word_v583($1,$2,$3) v',[lang,rev,v.version]);
 const verifierRead=(k,v,rev=0,lang='fa')=>one('select public.nh7_service_daily_draft_v583($1,$2,$3,$4,$5) v',[OWNER,k,lang,rev,v.version]);
 await actor('anon');assert.equal((await get()).status,'unconfigured');await assert.rejects(download(),/not_current/);await assert.rejects(stage(),/permission denied/);await assert.rejects(status(),/permission denied/);
 await actor('authenticated',MEMBER);await assert.rejects(stage(),/owner_required/);await assert.rejects(status(),/owner_required/);
 await actor('authenticated',OWNER);
 for(const bad of [fixture(364),fixture(366),fixture(365).map((x,i)=>i===1?{...x,day:1}:x),fixture(365).map((x,i)=>i===0?{...x,url:'https://evil.invalid'}:x),fixture(365).map((x,i)=>i===0?{day:1,segments:[{p:786,rect:[0,0,1,1]}]}:x),fixture(365).map((x,i)=>i===0?{day:1,segments:[{p:1,rect:[0,0,700000,1]}]}:x),fixture(365).map((x,i)=>i===0?{day:1,segments:[{p:1,rect:[0,0,1.5,1]}]}:x),fixture(365).map((x,i)=>i===0?{day:1,segments:[{p:1,rect:[0,0,10,10]},{p:1,rect:[0,0,10,10]}]}:x)])await assert.rejects(stage(0,bad),/invalid_daily/);
 assert.equal((await status()).revision,0);assert.equal((await status()).draft,null);
 const v=await stage();assert.equal(v.entries,365);assert.equal(v.verified,false);await assert.rejects(stage(),/daily_revision_or_draft_changed/);await assert.rejects(activate('word',v),/daily_source_not_verified/);await assert.rejects(attest('word',v),/permission denied/);assert.equal((await get()).status,'unconfigured');
 await actor('service_role');for(const t of ['series','version','entry'])await assert.rejects(q('select * from private.nh7_daily_'+t+'_v583'),/permission denied/);
 const read=await verifierRead('word',v);assert.equal(read.manifest_sha,v.manifest_sha);assert.deepEqual(read.items,fixture(365));
 await assert.rejects(attest('word',v,0,SHA2),/daily_attestation_mismatch/);await assert.rejects(attest('word',v,0,SHA,v.manifest_sha,OTHER),/daily_attestation_mismatch/);
 await attest('word',v);await actor('anon');assert.equal((await get()).status,'unconfigured');await assert.rejects(download('word','fa',v.version),/not_current/);
 await actor('authenticated',OWNER);assert.equal((await status()).draft.verified,true);assert.equal((await activate('word',v)).revision,1);
 await actor('anon');const ready=await get('word','fa','2028-03-01');assert.equal(ready.position.day,60);assert.deepEqual(ready.segments,fixture(365)[59].segments);assert.deepEqual(Object.keys(ready).sort(),['anchor','bytes','contract','date','height_mpt','kind','language','pages','position','segments','sha','status','version','width_mpt']);assert.equal((await get('word','en')).status,'unconfigured');
 // Exercise the actual shipped public metadata API against a SQL-produced response.
 const source=fs.readFileSync('js/nh7-access-bootstrap-v230.js','utf8');
 const block=source.slice(source.indexOf('const DAILY_ENDPOINT='),source.indexOf('window.NH7PublicSermonsV581='));
 let response=ready,code=200,requests=[],hold=null;
 const storage=new Map(),network={onLine:true},w={};
 const ctx={window:w,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},navigator:network,publicLangs:new Set(['fa','en','hr']),publicUuid:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,SUPABASE_URL:'https://synthetic.invalid',PUBLISHABLE_KEY:'fixture-publishable',AbortController,DOMException,setTimeout,clearTimeout,TextDecoder,TextEncoder,Uint8Array,crypto:crypto.webcrypto,originalFetch:async(url,options)=>{
  requests.push({url,options});if(hold)await Promise.race([hold,new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}))]);
  return new Response(JSON.stringify(response),{status:code,headers:{'Content-Type':'application/json'}});
 }};
 vm.runInNewContext(block,ctx);const client=w.NH7PublicDailyV583;
 const rd=(k='word',l='fa',d='2028-03-01',o)=>client.read(k,l,d,o);
 assert.equal(requests.length,0,'No user metadata request on boot');
 const both=await Promise.all([rd(),rd()]);assert.equal(requests.length,1);assert.equal(both[0],both[1]);assert.equal(both[0].position.day,60);assert.ok(Object.isFrozen(both[0].segments[0].rect));
 assert.deepEqual(JSON.parse(requests[0].options.body),{p_kind:'word',p_lang:'fa',p_date:'2028-03-01'});
 assert.equal(requests[0].url,'https://synthetic.invalid/rest/v1/rpc/nh7_public_daily_v583');assert.equal(requests[0].options.credentials,'omit');assert.equal(requests[0].options.redirect,'error');assert.equal(requests[0].options.headers.Authorization,undefined);assert.equal(requests[0].options.headers.apikey,'fixture-publishable');
 const actualDownload=await download('word','fa',ready.version,ready.sha);
 assert.equal(crypto.createHash('sha256').update(actualDownload.manifest).digest('hex'),actualDownload.manifest_sha);assert.deepEqual(JSON.parse(actualDownload.manifest),fixture(365));
 response=actualDownload;const dl=await client.download(both[0]);assert.equal(client.isAdmittedDownload(dl),true);assert.equal((await client.validateDownload(dl)).length,365);
 assert.deepEqual(JSON.parse(requests.at(-1).options.body),{p_kind:'word',p_lang:'fa',p_version:ready.version,p_sha:ready.sha});assert.equal(requests.at(-1).options.headers.Authorization,undefined);assert.equal(requests.at(-1).options.credentials,'omit');
 await assert.rejects(client.download({...both[0]}),/not_current/);
 await assert.rejects(download('word','en',ready.version,ready.sha),/not_current/);await assert.rejects(download('word','fa',ready.version,SHA2),/not_current/);
 for(const bad of [{...actualDownload,language:'en'},{...actualDownload,version:OTHER},{...actualDownload,manifest_sha:SHA2},{...actualDownload,manifest:'x'.repeat(1048577)},{...actualDownload,bytes:1001}]){response=bad;await assert.rejects(client.download(both[0]))}
 const changed=fixture(365);changed[59]={day:60,segments:[{p:50,rect:[1000,2000,500000,800000]}]};const raw=JSON.stringify(changed),digest=crypto.createHash('sha256').update(raw).digest('hex');response={...actualDownload,manifest:raw,manifest_sha:digest};await assert.rejects(client.download(both[0]),/day_mismatch/);
 response=actualDownload;const canceled=new AbortController();canceled.abort();await assert.rejects(client.download(both[0],{signal:canceled.signal}),/Aborted/);

 for(const bad of [{...ready,language:'en'},{...ready,date:'2028-03-02'},{...ready,position:{...ready.position,day:61}},{...ready,anchor:'2027-01-01'},{...ready,url:'https://evil.invalid'},{...ready,bytes:20971521},{...ready,segments:[{p:0,rect:[0,0,1,1]}]},{...ready,segments:[{p:1,rect:[0,0,700000,1]}]},{...ready,segments:[ready.segments[0],ready.segments[0]]},{...ready,segments:Array(5).fill(ready.segments[0])},{...ready,sha:'a'.repeat(65)},{...ready,extra:'a'.repeat(9000)}]){response=bad;await assert.rejects(rd())}
 response={contract:583,kind:'word',language:'fa',status:'unconfigured',date:'2028-03-01'};await assert.rejects(rd(),/withdrawn/);
 response={...response,language:'hr'};assert.equal(await rd('word','hr'),null);
 code=404;response={code:'PGRST202',message:'Could not find function nh7_public_daily_v583 in schema cache'};assert.equal(await rd('word','en'),null);await assert.rejects(rd(),/unavailable/);
 network.onLine=false;assert.equal(await rd('word','en'),null);await assert.rejects(rd(),/offline/);network.onLine=true;
 code=200;response=ready;let release;hold=new Promise(r=>release=r);const abort=new AbortController();const flight=rd('word','fa','2028-03-01',{signal:abort.signal});abort.abort();await assert.rejects(flight,/Aborted/);release();hold=null;assert.equal((await rd()).position.day,60);
 for(const d of ['2027-02-29','2027-4-1','2027-04-31'])await assert.rejects(rd('word','fa',d));
 for(const y of [2027,2028,2100])for(const date of ['01-01','02-28','03-01','12-31'])assert.equal(client.position('word',y+'-'+date,null).day,position('word',y+'-'+date).day);
 await assert.rejects(get('juice'),/invalid_daily_filter/);await assert.rejects(get('word','tr'),/invalid_daily_filter/);
 await actor('authenticated',OWNER);await assert.rejects(discard(v,1),/daily_revision_or_draft_changed/);await assert.rejects(stage(1),/daily_source_unchanged/);const discardable=await stage(1,fixture(365),SHA2);await discard(discardable,1);assert.equal((await get()).version,v.version);
 const next=await stage(1,fixture(365),SHA2);assert.equal((await get()).version,v.version);
 await actor('service_role');await attest('word',next,1,SHA2);await assert.rejects(attest('word',v),/daily_revision_or_draft_changed/);
 await actor('authenticated',OTHER);await assert.rejects(activate('word',next,1),/daily_source_not_verified/);
 await actor('authenticated',OWNER);await activate('word',next,1);assert.equal((await get()).version,next.version);await assert.rejects(download('word','fa',v.version,SHA),/not_current/);assert.equal((await download('word','fa',next.version,SHA2)).version,next.version);await db.exec('reset role');assert.equal((await q('select count(*)::int n from private.nh7_daily_version_v583')).rows[0].n,2,'archived prior version still exists');
 await actor('authenticated',OWNER);await assert.rejects(faithStage(),/permission denied/);
 await actor('service_role');await assert.rejects(faithStage(fixture(365)),/invalid_daily_manifest/);const fv=await faithStage(fixture(435),'2027-01-01','en');assert.deepEqual((await verifierRead('faith',fv,0,'en')).items,fixture(435));await attest('faith',fv,0,SHA,fv.manifest_sha,OWNER,'en');
 await actor('authenticated',OWNER);await activate('faith',fv,0,fv.manifest_sha,'en');await actor('anon');assert.equal((await get('faith','en','2026-12-31')).status,'not_started');assert.equal((await get('faith','en',calendarDate(434))).position.day,435);assert.equal((await get('faith','en',calendarDate(435))).position.cycle,'2');
 response=await get('faith','en','2026-12-31');assert.equal((await rd('faith','en','2026-12-31')).status,'not_started');
 response=await get('faith','en',calendarDate(434));assert.equal((await rd('faith','en',calendarDate(434))).position.day,435);
 response=await get('faith','en',calendarDate(435));const faithReady=await rd('faith','en',calendarDate(435));assert.equal(faithReady.position.cycle,'2');const faithResponse=response;response=await download('faith','en',fv.version,SHA);assert.equal((await client.validateDownload(await client.download(faithReady))).length,435);response=faithResponse;
 response={...response,anchor:'2027-01-02'};await assert.rejects(rd('faith','en',calendarDate(435)),/position/);
 console.log('PASS actual guest calendar metadata client: SQL response, exact dates/anchors, bounded streaming, dedup/abort, per-language authority, no account headers/automatic fetch.');
 await actor('service_role');await assert.rejects(faithStage(fixture(435),'2027-01-01','en'),/daily_revision_or_draft_changed/);await assert.rejects(one('select public.nh7_service_discard_unpublished_faith_v583($1,$2,$3) v',[OWNER,'en',fv.version]),/daily_revision_or_draft_changed/);const correction=await faithStage(fixture(435),'2027-01-01','hr');assert.equal(await one('select public.nh7_service_discard_unpublished_faith_v583($1,$2,$3) v',[OWNER,'hr',correction.version]),true);
 await db.exec('reset role');await q('update auth.users set banned_until=now()+interval \'1 day\' where id=$1',[OWNER]);await actor('authenticated',OWNER);await assert.rejects(stage(2),/owner_required/);
 console.log('PASS daily 365 calendar/Feb29, 435 independent cycle, local timezone + SQL match, owner/role/ban, bounded manifest, sealed draft immutable activation/readback, no archive deletion or unverified/public fallback.');
 // Exact source manifest locally available, no PDF or text duplicated into GitHub.
 if(process.env.NH7_DAILY_SOURCE_MANIFEST){
  await db.exec('reset role');await q('update auth.users set banned_until=null where id=$1',[OWNER]);
  const m=JSON.parse(fs.readFileSync(process.env.NH7_DAILY_SOURCE_MANIFEST,'utf8'));
  const word=m.devotional.filter(x=>x.day).map((x,i)=>({day:i+1,segments:x.segments.map(s=>({p:s.p,rect:s.rect.map(z=>Math.round(z*1000))}))}));
  const faith=m.faith.map(x=>({day:x.post,segments:x.segments.map(s=>({p:s.p,rect:s.rect.map(z=>Math.round(z*1000))}))}));
  assert.equal(word.length,365);assert.equal(faith.length,435);
  await actor('authenticated',OWNER);const source=await stage(2,word,m.source.devotional.compact_derivative_sha256,'fa',m.source.devotional.compact_derivative_bytes,785);assert.equal(source.entries,365);
  await actor('service_role');assert.deepEqual((await verifierRead('word',source,2)).items,word);
  const sourceFaith=await one('select public.nh7_service_stage_faith_v583($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) v',[OWNER,'fa',m.source.faith.sha256,2335259,367,595320,841920,'2027-01-01',JSON.stringify(faith)]);
  assert.deepEqual((await verifierRead('faith',sourceFaith,0,'fa')).items,faith);
  // Only synthetic isolated activation: actual caller's PDFs are never uploaded.
  await attest('word',source,2,m.source.devotional.compact_derivative_sha256);await attest('faith',sourceFaith,0,m.source.faith.sha256);
  await actor('authenticated',OWNER);await activate('word',source,2);await activate('faith',sourceFaith,0);await actor('anon');
  const actualWordRow=await get('word','fa','2027-12-31');response=actualWordRow;const ar=await rd('word','fa','2027-12-31');response=await download('word','fa',source.version,m.source.devotional.compact_derivative_sha256);assert.deepEqual(JSON.parse(response.manifest),word);assert.equal((await client.validateDownload(await client.download(ar))).length,365);
  response=await get('faith','fa',calendarDate(434));const fr=await rd('faith','fa',calendarDate(434));response=await download('faith','fa',sourceFaith.version,m.source.faith.sha256);assert.deepEqual(JSON.parse(response.manifest),faith);assert.equal((await client.validateDownload(await client.download(fr))).length,435);
  console.log('PASS 365+435 real owner PDF coordinate manifests accepted by isolated schema; no actual file upload, translation or activation.');
 }
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
