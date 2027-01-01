/* Review-only Postgres & pure trusted asset verification; no live service. */
const {PGlite}=require('@electric-sql/pglite'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const OWNER='00000000-0000-4000-8000-000000000001',MEMBER='00000000-0000-4000-8000-000000000002',month='2027-02',fa='a'.repeat(64),en='b'.repeat(64),hr='c'.repeat(64),cov='d'.repeat(64);
(async()=>{const db=new PGlite(),q=(s,p=[])=>db.query(s,p);try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema private;
 create table auth.users(id uuid primary key,email_confirmed_at timestamptz,banned_until timestamptz);
 create table private.nh7_admin_members_v350(user_id uuid primary key references auth.users(id),role text,is_active boolean);
 insert into auth.users values('${OWNER}',now(),null),('${MEMBER}',now(),null);
 insert into private.nh7_admin_members_v350 values('${OWNER}','owner',true),('${MEMBER}','delegate',true);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function private.nh7_admin_is_owner_v350() returns boolean language sql stable as $$select auth.uid()='${OWNER}'::uuid$$;
 revoke all on schema private from public,anon,authenticated,service_role;grant usage on schema auth to anon,authenticated;`);
 const sql=fs.readFileSync('supabase/review/magazine-public-v582/catalog-contract.sql','utf8');await assert.rejects(db.exec(sql),/isolated_public_magazine/);await db.exec("select set_config('nh7.review_only','synthetic-public-magazine-v582',false)");await db.exec(sql);
 const actor=async(role,uid='')=>{await db.exec('reset role');await q("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec('set role '+role)};
 const cat=async(l,limit=12,before=null,m=null)=>(await q('select public.nh7_public_magazines_v582($1,$2,$3,$4) v',[l,limit,before,m])).rows[0].v;
 const dir=async(m=null,limit=12,before=null)=>(await q('select public.nh7_admin_magazine_months_v582($1,$2,$3) v',[limit,before,m])).rows[0].v;
 const change=(l,sha,published=false,extra={})=>({language:l,title:l==='fa'?'نمونه':'Fixture '+l,sha,bytes:1000,pages:15,cover_sha:cov,published,...extra});
 const save=(m,rev,changes)=>q('select public.nh7_admin_save_magazine_month_v582($1,$2,$3::jsonb) v',[m,rev,JSON.stringify(changes)]);
 const register=(m,l,s,legacy=false,bytes=1000,pages=15,cover=cov)=>q('select public.nh7_service_register_magazine_asset_v582($1,$2,$3,$4,$5,$6,$7)',[m,l,s,bytes,pages,cover,legacy]);
 await actor('anon');assert.deepEqual((await cat('fa')).items,[]);await assert.rejects(dir(),/permission denied/);await assert.rejects(save(month,0,[change('fa',fa)]),/permission denied/);await assert.rejects(register(month,'fa',fa),/permission denied/);
 await actor('authenticated',MEMBER);await assert.rejects(dir(),/owner_required/);await assert.rejects(save(month,0,[change('fa',fa)]),/owner_required/);await assert.rejects(register(month,'fa',fa),/permission denied/);
 await actor('authenticated',OWNER);await assert.rejects(register(month,'fa',fa),/permission denied/);await assert.rejects(save(month,0,[change('fa',fa,true)]),/magazine_asset_not_verified/);assert.equal((await dir(month)).items.length,0,'Failed save rolls back month');
 await save(month,0,[change('fa',fa),change('en',en),change('hr',hr)]);const drafts=(await dir(month)).items[0];assert.equal(drafts.revision,1);assert.equal(drafts.issues.length,3);assert.ok(drafts.issues.every(x=>!x.published&&!x.verified));
 await actor('service_role');await assert.rejects(register(month,'fa',fa,true),/invalid_legacy_asset/);await register(month,'fa',fa);await register(month,'en',en);await assert.rejects(register(month,'fa',fa,false,1001),/magazine_asset_conflict/);
 await actor('anon');assert.equal((await cat('fa')).items.length,0,'Verified asset does not publish draft');
 await actor('authenticated',OWNER);await assert.rejects(save(month,1,[change('fa',fa,true),change('hr',hr,true)]),/magazine_asset_not_verified/);const undo=(await dir(month)).items[0];assert.equal(undo.revision,1);assert.ok(undo.issues.every(x=>!x.published));
 await assert.rejects(save(month,0,[change('fa',fa,true)]),/magazine_revision_changed/);await assert.rejects(save(month,1,[change('fa',fa,true),change('fa',fa)]),/invalid_magazine_change/);
 for(const bad of [{url:'https://evil.invalid'}, {pages:15.5},{bytes:20971521},{language:'ar'},{title:'\n'}, {sha:'not-a-sha'},{published:'true'},{cover_sha:'bad'}])await assert.rejects(save(month,1,[change('fa',fa,true,bad)]),/invalid_magazine_change/);
 await save(month,1,[change('fa',fa,true),change('en',en,true)]);
 await actor('anon');let result=await cat('fa');assert.equal(result.items.length,1);assert.deepEqual(Object.keys(result.items[0]).sort(),['bytes','cover_sha','language','legacy','month','pages','sha','title']);assert.equal(result.items[0].language,'fa');assert.equal((await cat('en')).items[0].sha,en);assert.equal((await cat('hr')).items.length,0);
 for(const role of ['anon','authenticated','service_role']){await actor(role,role==='authenticated'?OWNER:'');for(const table of ['month','issue','asset'])await assert.rejects(q('select * from private.nh7_magazine_'+table+'_v582'),/permission denied/)}
 await actor('service_role');await q('select public.nh7_service_revoke_magazine_asset_v582($1,$2,$3)',[month,'fa',fa]);await assert.rejects(register(month,'fa',fa),/magazine_asset_conflict/);
 await actor('authenticated',OWNER);let revoked=(await dir(month)).items[0];assert.equal(revoked.revision,3);assert.equal(revoked.issues.find(i=>i.language==='fa').published,false);await assert.rejects(save(month,3,[change('fa',fa,true)]),/magazine_asset_not_verified/);
 await actor('anon');assert.equal((await cat('fa')).items.length,0);assert.equal((await cat('en')).items.length,1,'Revocation scoped to one locale/version');
 await actor('service_role');const legacy='6e01afe6742e9204a61b7cccfa936e1d54e946b0fcdd490437afb671ac680f6a',legacyCover='2edfcb2e2fb6f16c2ae1145733aaac8b2399dcedfeb38f6eb651e3caa121f790';await register('2027-01','fa',legacy,true,731155,15,legacyCover);
 await register('2027-03','en',en);
 await actor('authenticated',OWNER);await save('2027-01',0,[change('fa',legacy,true,{bytes:731155,cover_sha:legacyCover})]);await save('2027-03',0,[change('en',en,true)]);
 const first=await dir(null,1);assert.equal(first.items[0].month,'2027-03');assert.equal(first.next_month,'2027-03');assert.equal((await dir(null,1,first.next_month)).items[0].month,month);
 await actor('anon');const publicFirst=await cat('en',1);assert.equal(publicFirst.items[0].month,'2027-03');assert.equal(publicFirst.next_month,'2027-03');assert.equal((await cat('en',1,publicFirst.next_month)).items[0].month,month);assert.equal((await cat('fa',12,null,'2027-01')).items[0].legacy,true);assert.equal((await cat('hr',12,null,month)).items.length,0);
 for(const args of [['tr'],['en',25],['en',1,'2027-13'],['en',1,'2027-03',month]])await assert.rejects(cat(...args),/invalid_magazine_filter/);
 // The service gateway may only attest the exact saved revision, and current
 // explicit owner membership must still be valid at the atomic write.
 const gmonth='2029-01',args=[OWNER,gmonth,1,'hr',hr,1000,15,cov,false];
 const gate=(fn,a=args)=>q('select public.nh7_service_'+fn+'($1,$2,$3,$4,$5,$6,$7,$8,$9) v',a);
 const prepare=(a=args)=>gate('prepare_magazine_verification_v582',a);
 const attest=(a=args)=>gate('attest_magazine_draft_v582',a);
 await actor('authenticated',OWNER);await save(gmonth,0,[change('hr',hr)]);
 await assert.rejects(prepare(),/permission denied/);await assert.rejects(attest(),/permission denied/);
 await actor('anon');await assert.rejects(attest(),/permission denied/);
 await actor('service_role');
 await assert.rejects(prepare([MEMBER,...args.slice(1)]),/owner_required/);
 await assert.rejects(prepare([OWNER,gmonth,2,...args.slice(3)]),/magazine_revision_changed/);
 await assert.rejects(prepare([...args.slice(0,5),1001,...args.slice(6)]),/magazine_draft_changed/);
 for(let i=0;i<6;i++)assert.equal((await prepare()).rows[0].v,true);assert.equal((await prepare()).rows[0].v,false);
 await assert.rejects(q('select * from private.nh7_magazine_verify_window_v582'),/permission denied/);
 await db.exec('reset role');await q("update private.nh7_magazine_verify_window_v582 set window_start=now()-interval '11 minutes' where actor=$1",[OWNER]);
 await actor('service_role');assert.equal((await prepare()).rows[0].v,true);
 await actor('authenticated',OWNER);await save(gmonth,1,[change('hr',hr,false,{title:'Edited'})]);
 await actor('service_role');await assert.rejects(attest(),/magazine_revision_changed/);
 const latest=[OWNER,gmonth,2,...args.slice(3)];assert.equal((await prepare(latest)).rows[0].v,true);
 await db.exec('reset role');await q('update private.nh7_admin_members_v350 set is_active=false where user_id=$1',[OWNER]);
 await actor('service_role');await assert.rejects(attest(latest),/owner_required/);
 await db.exec('reset role');await q('update private.nh7_admin_members_v350 set is_active=true where user_id=$1',[OWNER]);await q("update auth.users set banned_until=now()+interval '1 day' where id=$1",[OWNER]);
 await actor('service_role');await assert.rejects(attest(latest),/owner_required/);
 await db.exec('reset role');await q('update auth.users set banned_until=null where id=$1',[OWNER]);
 await actor('service_role');assert.equal((await attest(latest)).rows[0].v.verified,true);
 await actor('anon');assert.equal((await cat('hr',12,null,gmonth)).items.length,0);
 await actor('authenticated',OWNER);const gated=(await dir(gmonth)).items[0];assert.equal(gated.revision,2);assert.equal(gated.issues[0].verified,true);assert.equal(gated.issues[0].published,false);
 console.log('PASS service-only gateway SQL: exact draft revision/metadata, explicit owner verification and revocation/ban recheck, bounded six-attempt durable window, zero publication.');
 console.log('PASS isolated magazine SQL: service-only verified immutable assets, no auto seed/publish, authenticated Owner draft/atomic publication, stale/invalid/foreign/locale/ACL rejection, scoped revocation and keyset catalog.');
 }finally{await db.close()}
 const {verifyMagazineAsset,magazineAssetPaths}=await import('../supabase/review/magazine-public-v582/verify-asset.mjs');
 const pdf=Buffer.from('%PDF-1.7\nSynthetic fixture only'),cover=Buffer.from('RIFF0000WEBPfixture'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
 const meta={month,language:'fa',sha:sha(pdf),bytes:pdf.length,pages:2,cover_sha:sha(cover),legacy:false};const paths=magazineAssetPaths(meta);assert.ok(paths.pdf.endsWith('/'+meta.sha+'/magazine.pdf'));assert.ok(paths.cover.endsWith('/cover-'+meta.cover_sha+'.webp'));
 const calls=[],fetchImpl=async(url,opts)=>{calls.push(url);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');return new Response(url===paths.pdf?pdf:cover,{headers:{'Content-Type':url===paths.pdf?'application/pdf':'image/webp'}})};
 const inspected=async(b,{maxPages})=>{assert.equal(maxPages,300);assert.deepEqual(Buffer.from(b),pdf);return 2};
 const verified=await verifyMagazineAsset(meta,{fetchImpl,inspectPdf:inspected});assert.deepEqual(calls,[paths.pdf,paths.cover]);assert.equal(verified.p_sha,meta.sha);assert.equal(verified.p_cover_sha,meta.cover_sha);
 await assert.rejects(verifyMagazineAsset({...meta,language:'https://evil.invalid'},{fetchImpl,inspectPdf:inspected}),/invalid_magazine_asset/);
 await assert.rejects(verifyMagazineAsset(meta,{fetchImpl,inspectPdf:async()=>3}),/magazine_pdf_pages/);
 await assert.rejects(verifyMagazineAsset(meta,{fetchImpl:async()=>new Response(Buffer.concat([pdf,Buffer.from('x')]),{headers:{'Content-Type':'application/pdf'}}),inspectPdf:inspected}),/magazine_overflow/);
 await assert.rejects(verifyMagazineAsset(meta,{fetchImpl:async()=>new Response(Buffer.from(pdf.toString().replace('fixture','changed')),{headers:{'Content-Type':'application/pdf'}}),inspectPdf:inspected}),/magazine_pdf_checksum/);
 await assert.rejects(verifyMagazineAsset(meta,{fetchImpl,inspectPdf:null}),/pdf_inspector_required/);
 const {createMagazineVerificationGateway}=await import('../supabase/review/magazine-public-v582/verify-gateway.mjs');
 let mode='ok',prepareCalls=[],attestCalls=[],authCalls=0,fetches=0;
 const requestBody={...meta,expected_revision:1},origin='https://app.example.invalid';
 const gateway=createMagazineVerificationGateway({allowedOrigins:[origin],verifiedUser:async token=>{authCalls++;if(mode==='bad-auth'||token!=='signed-test-token')throw Error('SECRET');return {id:OWNER,user_metadata:{role:'fake'}}},
 prepare:async a=>{prepareCalls.push(a);if(mode==='owner-denied')throw Error('SECRET');return mode!=='limit'},
 fetchImpl:async(url,opts)=>{fetches++;assert.equal(opts.headers,undefined,'Auth does not travel to website');if(mode==='bad-pdf')return new Response('wrong',{headers:{'Content-Type':'text/plain'}});return fetchImpl(url,opts)},inspectPdf:inspected,
 attest:async a=>{attestCalls.push(a);if(mode==='stale')throw Error('SECRET');return {contract:582,verified:true,month:a.p_month,language:a.p_language,sha:mode==='bad-receipt'?cov:a.p_sha}}});
 const invoke=(payload=requestBody,opts={})=>gateway(new Request('https://edge.example.invalid/verify',{method:'POST',headers:{Origin:origin,Authorization:'Bearer signed-test-token','Content-Type':'application/json',...opts.headers},body:JSON.stringify(payload),...Object.fromEntries(Object.entries(opts).filter(([k])=>k!=='headers'))}));
 let reply=await invoke();assert.equal(reply.status,200);assert.equal(reply.headers.get('access-control-allow-origin'),origin);assert.equal(reply.headers.get('cache-control'),'no-store');assert.deepEqual(await reply.json(),{ok:true,code:'verified',contract:582,month,language:'fa',sha:meta.sha});
 assert.equal(prepareCalls[0].p_actor,OWNER);assert.deepEqual(prepareCalls[0],attestCalls[0]);assert.equal(fetches,2);
 for(const payload of [{...requestBody,actor:MEMBER},{...requestBody,url:'https://evil.invalid'},{...requestBody,expected_revision:0},{...requestBody,pages:1.5},{...requestBody,sha:'a'.repeat(1025)}])assert.equal((await invoke(payload)).status,400);
 assert.equal((await invoke(requestBody,{headers:{Origin:'https://evil.invalid'}})).status,403);
 assert.equal((await invoke(requestBody,{headers:{Authorization:'Bearer wrong'}})).status,401);
 const preflight=new Request('https://edge.example.invalid/verify',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type,apikey'}});
 assert.equal((await gateway(preflight)).status,204);
 assert.equal((await gateway(new Request('https://edge.example.invalid/verify',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'x-unknown'}}))).status,403);
 assert.equal(prepareCalls.length,1);assert.equal(attestCalls.length,1);assert.equal(fetches,2);
 for(const [m,status] of [['bad-auth',401],['owner-denied',403],['limit',429],['bad-pdf',409]]){mode=m;reply=await invoke();assert.equal(reply.status,status);assert.ok(!(await reply.text()).includes('SECRET'))}
 assert.equal(attestCalls.length,1);assert.equal(fetches,3);
 for(const m of ['stale','bad-receipt']){mode=m;reply=await invoke();assert.equal(reply.status,409);assert.ok(!(await reply.text()).includes('SECRET'))}
 const delayed=createMagazineVerificationGateway({allowedOrigins:[origin],verifiedUser:async()=>({id:OWNER}),prepare:async()=>{await new Promise(r=>setTimeout(r,25));return true},attest:async()=>{throw Error('must never attest')},inspectPdf:inspected,fetchImpl:async()=>{throw Error('must never fetch')},deadlineMs:5});
 reply=await delayed(new Request('https://edge.example.invalid/verify',{method:'POST',headers:{Origin:origin,Authorization:'Bearer signed-test-token','Content-Type':'application/json'},body:JSON.stringify(requestBody)}));assert.equal(reply.status,409);
 console.log('PASS pure owner attestation gateway: strict bounded request/CORS/auth, current service permit, website no credential, bad file/stale receipt/deadline fail closed.');
 const {createMagazineVerificationTransport}=await import('../supabase/review/magazine-public-v582/verify-transport.mjs');
 const projectURL='https://abcdefghijklmnopqrst.supabase.co',pub='sb_publishable_test',service='sb_secret_test',signed='abc.def.ghi',signedOther='aaa.bbb.ccc';
 let transportMode='ok',trace=[],authCount=0;
 const providerMock=async(url,opts)=>{
  trace.push({url,method:opts.method,headers:opts.headers,body:opts.body});
  assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');
  if(url===projectURL+'/auth/v1/user'){
   authCount++;assert.equal(opts.method,'GET');assert.equal(opts.headers.apikey,pub);assert.equal(opts.body,undefined);
   assert.ok(['Bearer '+signed,'Bearer '+signedOther].includes(opts.headers.Authorization));
   if(transportMode==='auth-timeout')return new Promise(()=>{});
   if(transportMode==='auth-oversize')return new Response('x'.repeat(65537),{headers:{'Content-Type':'application/json'}});
   if(transportMode==='auth-redirect'){const r=Response.json({id:OWNER});Object.defineProperty(r,'redirected',{value:true});return r}
   if(transportMode==='auth-wrong-mime')return new Response(JSON.stringify({id:OWNER}));
   if(transportMode==='auth-revoked'&&authCount===2)return Response.json({message:'SECRET'},{status:401});
   return Response.json({id:transportMode==='auth-changed'&&authCount===2||opts.headers.Authorization==='Bearer '+signedOther?MEMBER:OWNER,user_metadata:{role:'owner'}});
  }
  if(url.startsWith(projectURL+'/rest/v1/rpc/')){
   assert.equal(opts.headers.apikey,service);assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.method,'POST');
   const a=JSON.parse(opts.body);assert.ok([OWNER,MEMBER].includes(a.p_actor));assert.equal(a.p_sha,meta.sha);
   if(url.endsWith('/nh7_service_prepare_magazine_verification_v582'))return Response.json(transportMode!=='denied');
   assert.ok(url.endsWith('/nh7_service_attest_magazine_draft_v582'));
   if(transportMode==='attest-timeout')return new Promise(()=>{});
   return Response.json({contract:582,verified:true,month:a.p_month,language:a.p_language,sha:a.p_sha});
  }
  assert.ok([paths.pdf,paths.cover].includes(url));assert.equal(opts.headers,undefined);
  return fetchImpl(url,opts);
 };
 const makeTransport=(overrides={})=>createMagazineVerificationTransport({projectURL,publishableKey:pub,serviceKey:service,allowedOrigins:[origin],inspectPdf:inspected,fetchImpl:providerMock,...overrides});
 const transport=makeTransport(),transportReq=(token=signed)=>new Request('https://edge.example.invalid/verify',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(requestBody)});
 const resetTransport=(m)=>{transportMode=m;trace=[];authCount=0};
 assert.throws(()=>makeTransport({projectURL:'https://evil.invalid'}),/invalid_verification_transport/);
 assert.throws(()=>makeTransport({publishableKey:service}),/invalid_verification_transport/);
 assert.throws(()=>makeTransport({serviceKey:pub}),/invalid_verification_transport/);
 assert.throws(()=>makeTransport({inspectPdf:null}),/invalid_verification_transport/);
 resetTransport('ok');reply=await transport(transportReq());assert.equal(reply.status,200);assert.equal(authCount,2);
 assert.deepEqual(trace.map(t=>t.url),[projectURL+'/auth/v1/user',projectURL+'/rest/v1/rpc/nh7_service_prepare_magazine_verification_v582',paths.pdf,paths.cover,projectURL+'/auth/v1/user',projectURL+'/rest/v1/rpc/nh7_service_attest_magazine_draft_v582']);
 assert.deepEqual(JSON.parse(trace[1].body),JSON.parse(trace[5].body));
 resetTransport('ok');assert.equal((await transport(transportReq('not-jwt'))).status,401);assert.equal(trace.length,0);
 for(const m of ['auth-oversize','auth-redirect','auth-wrong-mime']){resetTransport(m);assert.equal((await transport(transportReq())).status,401);assert.equal(trace.length,1)}
 resetTransport('denied');assert.equal((await transport(transportReq())).status,429);assert.equal(trace.length,2);
 for(const m of ['auth-changed','auth-revoked']){resetTransport(m);reply=await transport(transportReq());assert.equal(reply.status,409);assert.equal(trace.length,5);assert.ok(!(await reply.text()).includes('SECRET'))}
 resetTransport('auth-timeout');assert.equal((await makeTransport({providerTimeoutMs:15})(transportReq())).status,401);assert.equal(trace.length,1);
 resetTransport('attest-timeout');assert.equal((await makeTransport({providerTimeoutMs:15})(transportReq())).status,409);assert.equal(trace.filter(t=>t.url.endsWith('/nh7_service_attest_magazine_draft_v582')).length,1);
 resetTransport('ok');const concurrent=await Promise.all([transport(transportReq()),transport(transportReq(signedOther))]);assert.ok(concurrent.every(r=>r.status===200));assert.deepEqual(trace.filter(t=>t.url.endsWith('/nh7_service_attest_magazine_draft_v582')).map(t=>JSON.parse(t.body).p_actor).sort(),[OWNER,MEMBER].sort());
 // Legacy service JWT is forwarded only to the two service RPCs.
 const legacy='legacy.service.jwt';const legacyTransport=makeTransport({serviceKey:legacy,fetchImpl:async(url,opts)=>{
  if(url.startsWith(projectURL+'/rest/v1/rpc/')){assert.equal(opts.headers.apikey,legacy);assert.equal(opts.headers.Authorization,'Bearer '+legacy);return providerMock(url,{...opts,headers:{...opts.headers,apikey:service,Authorization:undefined}})}
  return providerMock(url,opts);
 }});
 resetTransport('ok');assert.equal((await legacyTransport(transportReq())).status,200);
 console.log('PASS concrete server-only Auth/PostgREST transport: fixed project, verified identity and recheck, bounded no-redirect responses, credential separation, independent requests and no retry of ambiguous writes.');
 console.log('PASS pure trusted asset verifier: fixed public source paths, bounded exact PDF/cover hashes, page inspector required, no redirect/auth or writes.');
 if(process.env.NH7_MAGAZINE_ORIGINAL_DIR){
  const dir=process.env.NH7_MAGAZINE_ORIGINAL_DIR,path=require('node:path'),{execFileSync}=require('node:child_process');
  const originals=[...fs.readFileSync('supabase/review/magazine-public-v582/catalog-contract.sql','utf8').matchAll(/\('(202[67]-\d\d)','(fa|en|hr)','([a-f0-9]{64})',(\d+),(\d+),'([a-f0-9]{64})'\)/g)];
  assert.equal(originals.length,6);
  for(const [,period,language,sha,bytes,pages,cover_sha]of originals){
   const file=path.join(dir,period+'-'+language+'.pdf'),coverFile=path.join(dir,period+'-'+language+'.webp'),pdf=fs.readFileSync(file),cover=fs.readFileSync(coverFile),meta={month:period,language,sha,bytes:Number(bytes),pages:Number(pages),cover_sha,legacy:true},urls=magazineAssetPaths(meta);
   const attested=await verifyMagazineAsset(meta,{fetchImpl:async url=>new Response(url===urls.pdf?pdf:cover,{headers:{'Content-Type':url===urls.pdf?'application/pdf':'image/webp'}}),inspectPdf:async b=>{assert.deepEqual(Buffer.from(b),pdf);return Number(execFileSync('pdfinfo',[file],{encoding:'utf8'}).match(/^Pages:\s+(\d+)/m)[1])}});assert.equal(attested.p_sha,sha);
  }
  console.log('PASS six original PDF + public WebP bytes through trusted verifier and independent PDF page inspector, offline fixture.');
 }

})().catch(e=>{console.error(e);process.exitCode=1});
