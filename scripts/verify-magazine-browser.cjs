/* Actual app, synthetic network, optional exact user-supplied originals (outside repo). */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878';assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const dir=process.env.NH7_MAGAZINE_ORIGINAL_DIR,out=process.env.NH7_MAGAZINE_UI_OUT;
if(out)fs.mkdirSync(out,{recursive:true});
const host='https://omideno7church.com',langMonth=/^\/assets\/magazines\/(202[67]-\d\d)\/(fa|en|hr)\/(magazine\.pdf|cover\.webp)$/;
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});try{
 const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await f.seed(c);const api=await f.intercept(c,base);let pdfRequests=[],mode='invalid',covers=[];
 await c.route(host+'/assets/magazines/**',async route=>{
  const req=route.request(),u=new URL(req.url()),m=u.pathname.match(langMonth);assert.ok(m,'Only exact approved PDF/cover paths'); assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);
  if(m[3]==='cover.webp'){covers.push(m[2]);const real=dir&&path.join(dir,m[1]+'-'+m[2]+'.webp');return route.fulfill(real&&fs.existsSync(real)?{path:real,contentType:'image/webp'}:{path:path.join(__dirname,'..','assets','new-hope7-logo-512.png'),contentType:'image/png'})}
  pdfRequests.push({month:m[1],lang:m[2],type:req.resourceType()});
  const body=mode==='valid'&&dir?fs.readFileSync(path.join(dir,m[1]+'-'+m[2]+'.pdf')):Buffer.from('%PDF-1.7\ntruncated fixture');
  return route.fulfill({body,contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':base,'Content-Length':String(body.length)}});
 });
 // Module-local primitives are visible only in this isolated browser fixture.
 await c.route(base+'/js/app.js?*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(__dirname,'..','js','app.js'),'utf8')+'\n;Object.assign(window,{magazineAdmittedV582,magazineDynamicPutV582,magazineDynamicListV582,magazineDynamicReadV582,magazineDynamicTxnV582,magazineDynamicKeyV582,magazineDynamicRemoveV582});'}));
 const p=await c.newPage();p.setDefaultTimeout(15000);await f.ready(p,base);
 await p.evaluate(()=>{localStorage.removeItem('nh7_user_session_v170');localStorage.removeItem('nh7_user_profile');localStorage.removeItem('nh7_school_access');localStorage.setItem('nh7_explicit_logout','1');dispatchEvent(new Event('nh7-library-auth-change'))});
 await p.evaluate(()=>NH7_NAVIGATE('more'));await p.locator('[data-go=magazines]').click();
 const list=p.locator('[data-magazine-lang582]'),reader=p.locator('[data-magazine-reader582]');
 for(const lang of ['fa','en','hr'])for(const width of [390,820,1180]){
  await p.setViewportSize({width,height:900});await p.selectOption('#langSelect',lang);await p.waitForSelector('[data-magazine-lang582='+lang+']');
  assert.equal(await list.locator('[data-magazine-issue582]').count(),2);assert.deepEqual(await list.locator('[data-magazine-issue582]').evaluateAll(nodes=>nodes.map(n=>n.dataset.magazineIssue582)),['2027-01','2026-12']);
  assert.ok(await list.locator('img').evaluateAll((nodes,l)=>nodes.every(n=>n.src.includes('/'+l+'/cover.webp')&&n.referrerPolicy==='no-referrer'),lang));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Magazine list fits '+lang+' '+width);
 }
 assert.equal(pdfRequests.length,0,'No full PDF on catalog or language change');
 const src=fs.readFileSync(path.join(__dirname,'..','js','app.js'),'utf8'),section=src.slice(src.indexOf('const magazineIssuesV582='),src.indexOf('let magazineBlobV582='));const rows=vm.runInNewContext(section+';magazineIssuesV582');
 assert.equal(rows.length,6);assert.ok(rows.reduce((n,r)=>n+r.bytes,0)<14*1024*1024);assert.ok(rows.every(r=>r.pages===(r.month==='2027-01'?15:14)));
 if(dir)for(const r of rows){const b=fs.readFileSync(path.join(dir,r.month+'-'+r.language+'.pdf'));assert.equal(b.length,r.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),r.sha)}
 await p.setViewportSize({width:390,height:844});await p.selectOption('#langSelect','fa');if(out)await p.screenshot({path:path.join(out,'magazine-fa-phone.png'),animations:'disabled'});
 await list.locator('[data-magazine-issue582="2027-01"] button').click();await reader.waitFor();await p.waitForSelector('[data-magazine-frame582] iframe');
 assert.equal(await reader.getAttribute('data-magazine-language582'),'fa');assert.equal(await reader.locator('iframe').getAttribute('src'),host+'/assets/magazines/2027-01/fa/magazine.pdf');
 assert.equal(await reader.locator('a').getAttribute('href'),host+'/assets/magazines/2027-01/fa/magazine.pdf');assert.equal(await reader.locator('a').getAttribute('rel'),'noopener noreferrer');
 await reader.locator('[data-magazine-save582]').click();await p.waitForFunction(()=>document.querySelector('[data-magazine-reader582] [role=status]')?.textContent.includes('ممکن نشد'));assert.equal(await p.evaluate(async()=>(await (await caches.open('nh7-public-magazines-v582')).keys()).length),0);
 // Independent hash verifier rejects different content with identical size.
 const verify=vm.runInNewContext(src.slice(src.indexOf('async function magazineVerifiedV582('),src.indexOf('async function magazineCachedV582('))+';magazineVerifiedV582',{ArrayBuffer,TextDecoder,Uint8Array,crypto:crypto.webcrypto});const b=new TextEncoder().encode('%PDF-1.7\nfixture').buffer;const r={bytes:b.byteLength,sha:crypto.createHash('sha256').update(new Uint8Array(b)).digest('hex')};assert.ok(await verify(b,r));new Uint8Array(b)[6]^=1;assert.equal(await verify(b,r),false);
 if(dir){
  mode='valid';await reader.locator('[data-magazine-save582]').click();await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
  assert.equal(await p.evaluate(async()=>{const c=await caches.open('nh7-public-magazines-v582');return (await c.keys()).length}),1);
  const old=await reader.locator('iframe').getAttribute('src');await c.setOffline(true);await p.evaluate(()=>NH7_NAVIGATE('more'));await p.evaluate(()=>NH7_NAVIGATE('magazines',{issue:'2027-01'}));await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
  assert.notEqual(await reader.locator('iframe').getAttribute('src'),old);assert.equal(await p.evaluate(async u=>{try{await fetch(u);return false}catch{return true}},old),true,'Old blob is revoked');
  await reader.locator('[data-magazine-remove582]').click();await p.waitForFunction(()=>!document.querySelector('[data-magazine-frame582] iframe'));assert.equal(await p.evaluate(async()=>(await (await caches.open('nh7-public-magazines-v582')).keys()).length),0);await c.setOffline(false);
 }
 await p.selectOption('#langSelect','hr');await p.waitForSelector('[data-magazine-language582=hr]');await p.waitForSelector('[data-magazine-frame582] iframe');
 assert.equal(await reader.locator('iframe').getAttribute('src'),host+'/assets/magazines/2027-01/hr/magazine.pdf');
 await p.evaluate(()=>NH7_NAVIGATE('magazines',{issue:'https://example.com/evil.pdf'}));await list.waitFor();assert.equal(await list.locator('[data-magazine-issue582]').count(),2);assert.equal(await reader.count(),0);
 assert.ok(!api.calls.some(r=>/library.*access/.test(r.name)||(/magazine/.test(r.name)&&r.uid)),'Magazine path never requests credentials or private library access');
 // Active contract is authoritative, even if a previous release showed bundled starter entries.
 const dynamicBytes=Buffer.alloc(1024,32);dynamicBytes.write('%PDF-1.7\nfixture');const hash=crypto.createHash('sha256').update(dynamicBytes).digest('hex'),cover='b'.repeat(64),months=Array.from({length:12},(_,i)=>'2028-'+String(12-i).padStart(2,'0'));
 const dynamic=(month,language)=>({month,language,title:'Dynamic '+language+' '+month,sha:hash,bytes:1024,pages:15,cover_sha:cover,legacy:false});
 const revisedBytes=Buffer.from(dynamicBytes);revisedBytes[30]=42;const revisedHash=crypto.createHash('sha256').update(revisedBytes).digest('hex');
 let response='active',requests=[],dynamicFetches=0,holdDynamic=null;
 api.state.publicMagazines=async(body,headers)=>{
  assert.equal(headers.authorization,undefined);assert.equal(headers.cookie,undefined);assert.equal(body.p_limit,12);requests.push(body);
  const l=body.p_language;let items=body.p_month?[dynamic(body.p_month,l)]:body.p_before_month?[dynamic('2027-12',l)]:months.map(m=>dynamic(m,l)),next_month=body.p_month||body.p_before_month?null:months.at(-1);
  if(response==='missing')return {status:404,json:{code:'PGRST202',message:'Could not find function nh7_public_magazines_v582 in schema cache'}};
  if(response==='denied')return {status:403,json:{code:'denied'}};
  if(response==='empty'){items=[];next_month=null}
  if(response==='revised')items=items.map(r=>({...r,sha:revisedHash,title:r.title+' revised'}));
  if(response==='legacy'||response==='legacy-valid'){const r=rows.find(r=>r.language===l);items=[{...r,cover_sha:response==='legacy'?cover:r.cover_sha}];next_month=null}
  if(response==='unordered')items.reverse();
  if(response==='cursor')next_month='2026-01';
  if(response==='invalid'){items=[{...dynamic('2028-12',l),language:l==='fa'?'hr':'fa'}];next_month=null}
  if(response==='malicious'){items=[{...dynamic('2028-12',l),url:'https://example.com/evil.pdf'}];next_month=null}
  return {json:{contract:582,language:l,items,next_month}};
 };
 await c.route(host+'/assets/magazines/**',async route=>{
  const u=new URL(route.request().url());const revised=u.pathname.includes('/'+revisedHash+'/');if(!revised&&!u.pathname.includes('/'+hash+'/'))return route.fallback();
  assert.ok(/^\/assets\/magazines\/20\d{2}-\d{2}\/(fa|en|hr)\//.test(u.pathname),u.href);
  assert.ok(u.pathname.endsWith('/magazine.pdf')||u.pathname.endsWith('/cover-'+cover+'.webp'));
  assert.equal(route.request().headers().authorization,undefined);
  if(u.pathname.endsWith('.pdf')){if(route.request().resourceType()==='fetch'){dynamicFetches++;if(holdDynamic)await holdDynamic}return route.fulfill({body:revised?revisedBytes:dynamicBytes,contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':base,'Content-Length':String(dynamicBytes.length)}})}
  return route.fulfill({body:'synthetic',contentType:'image/webp'});
 });
 await p.evaluate(()=>NH7_NAVIGATE('magazines'));await p.waitForSelector('[data-magazine-issue582="2028-12"]');
 assert.equal(await list.locator('[data-magazine-issue582]').count(),12);
 assert.ok((await list.locator('img').first().getAttribute('src')).endsWith('/'+hash+'/cover-'+cover+'.webp'));
 assert.equal(await list.locator('[data-magazine-issue582="2027-01"]').count(),0);
 await list.locator('button[data-params*="before"]').click();await p.waitForSelector('[data-magazine-issue582="2027-12"]');
 assert.equal(requests.at(-1).p_before_month,'2028-01');assert.equal(await list.locator('[data-magazine-issue582]').count(),1);
 await list.locator('[data-magazine-issue582] button').click();await reader.waitFor();await p.waitForSelector('[data-magazine-frame582] iframe');
 assert.equal(requests.at(-1).p_month,'2027-12');assert.ok((await reader.locator('iframe').getAttribute('src')).endsWith('/'+hash+'/magazine.pdf'));
 assert.equal(await reader.locator('[data-magazine-save582]').isVisible(),true);
 const beforeSave=dynamicFetches;await reader.locator('[data-magazine-save582]').click();
 await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
 assert.equal(dynamicFetches,beforeSave+1,'One explicit fetch for a verified local copy');
 const savedBlob=await reader.locator('iframe').getAttribute('src');
 await p.evaluate(()=>NH7_NAVIGATE('magazines',{issue:'2027-12'}));await reader.waitFor();await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
 assert.equal(dynamicFetches,beforeSave+1,'Cached copy does not fetch again');
 assert.equal(await p.evaluate(async u=>{try{await fetch(u);return false}catch{return true}},savedBlob),true);
 response='revised';await p.evaluate(()=>NH7_NAVIGATE('magazines',{issue:'2027-12'}));await reader.waitFor();await p.waitForSelector('[data-magazine-frame582] iframe');assert.ok((await reader.locator('iframe').getAttribute('src')).endsWith('/'+revisedHash+'/magazine.pdf'));
 await reader.locator('[data-magazine-save582]').click();await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
 assert.equal(dynamicFetches,beforeSave+2);
 await c.setOffline(true);await p.evaluate(()=>NH7_NAVIGATE('magazines'));const local=p.locator('[data-magazine-saved582]');await local.waitFor();
 assert.equal(await local.locator('[data-magazine-issue582]').count(),2);assert.equal(await local.locator('img').count(),0);assert.equal(await local.locator('[data-magazine-issue582]').filter({hasText:hash.slice(0,12)}).count(),1);
 await local.locator('[data-magazine-issue582]').filter({hasText:hash.slice(0,12)}).locator('button').click();await reader.waitFor();await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
 assert.equal(await reader.locator('a').count(),0,'Local-only reader has no online asset link');
 assert.equal(await reader.locator('[data-magazine-save582]').isVisible(),false);
 await p.selectOption('#langSelect','fa');await p.waitForSelector('[data-magazine-saved582=fa]');assert.equal(await local.locator('[data-magazine-issue582]').count(),0);
 await p.selectOption('#langSelect','hr');await p.waitForSelector('[data-magazine-reader582][data-magazine-language582=hr]');await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
 await p.evaluate(()=>NH7_NAVIGATE('magazines'));await local.waitFor();
 response='empty';await c.setOffline(false);await list.waitFor();assert.equal(await list.locator('[data-magazine-issue582]').count(),0,'Reconnect withdrawal authoritative');
 await list.locator('[data-magazine-downloads582]').click();await local.waitFor();assert.equal(await local.locator('[data-magazine-issue582]').count(),2,'Both previously public versions separately managed');
 await local.locator('[data-magazine-issue582]').filter({hasText:hash.slice(0,12)}).locator('button').click();await reader.waitFor();await p.waitForFunction(()=>document.querySelector('[data-magazine-frame582] iframe')?.src.startsWith('blob:'));
 await reader.locator('[data-magazine-remove582]').click();await p.waitForFunction(()=>!document.querySelector('[data-magazine-frame582] iframe'));await reader.locator('button[data-go=magazines]').click();await local.waitFor();assert.equal(await local.locator('[data-magazine-issue582]').count(),1);
 // Corrupted saved copy stays removable, and must never be shown or fetched.
 await p.evaluate(async hash=>{const r=(await magazineDynamicListV582('hr')).find(x=>x.sha===hash);await magazineDynamicTxnV582('readwrite',(m,d)=>d.put(new ArrayBuffer(r.bytes),magazineDynamicKeyV582(r)))},revisedHash);
 const fetchesBeforeCorrupt=dynamicFetches;await local.locator('[data-magazine-issue582] button').click();await reader.waitFor();await p.waitForFunction(()=>document.querySelector('[data-magazine-reader582] [role=status]')?.textContent.includes('oštećeno'));
 assert.equal(await reader.locator('iframe').count(),0);assert.equal(await reader.locator('a').count(),0);assert.equal(dynamicFetches,fetchesBeforeCorrupt);
 await reader.locator('[data-magazine-remove582]').click();await p.waitForFunction(()=>document.querySelector('[data-magazine-reader582] [role=status]')?.textContent.includes('uklonjena'));await reader.locator('button[data-go=magazines]').click();await local.waitFor();assert.equal(await local.locator('[data-magazine-issue582]').count(),0);
 response='active';await p.evaluate(()=>NH7_NAVIGATE('magazines',{issue:'2027-12'}));await reader.waitFor();await p.waitForSelector('[data-magazine-frame582] iframe');
 // Preflight rejects known-full storage without a fresh PDF request.
 await p.evaluate(async()=>{for(let i=1;i<=8;i++){const bytes=new TextEncoder().encode('%PDF-1.7 fixture '+i).buffer,sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join(''),row=Object.freeze({month:'2030-'+String(i).padStart(2,'0'),language:'en',title:'Quota '+i,bytes:bytes.byteLength,pages:1,sha,cover_sha:'b'.repeat(64),legacy:false});magazineAdmittedV582.add(row);await magazineDynamicPutV582(row,bytes)}});
 const fullBefore=dynamicFetches;await reader.locator('[data-magazine-save582]').click();await p.waitForFunction(()=>document.querySelector('[data-magazine-reader582] [role=status]')?.textContent.includes('ograničenje'));assert.equal(dynamicFetches,fullBefore);
 await p.evaluate(async()=>{for(const r of await magazineDynamicListV582('en'))await magazineDynamicRemoveV582(r)});
 // A route change during a held response must abort and never persist the PDF.
 let release;holdDynamic=new Promise(r=>release=r);await reader.locator('[data-magazine-save582]').click();
 for(let i=0;i<100&&dynamicFetches===fullBefore;i++)await new Promise(r=>setTimeout(r,20));assert.equal(dynamicFetches,fullBefore+1);
 await p.evaluate(()=>NH7_NAVIGATE('more'));await p.waitForSelector('[data-more-navigation456]');release();holdDynamic=null;
 assert.deepEqual(await p.evaluate(()=>magazineDynamicListV582('hr')),[]);
 await p.evaluate(()=>NH7_NAVIGATE('magazines',{issue:'2027-12'}));await reader.waitFor();await p.waitForSelector('[data-magazine-frame582] iframe');assert.ok((await reader.locator('iframe').getAttribute('src')).startsWith(host));
 await p.selectOption('#langSelect','fa');await p.waitForSelector('[data-magazine-language582=fa]');await p.waitForSelector('[data-magazine-frame582] iframe');assert.equal(requests.at(-1).p_language,'fa');
 response='legacy-valid';await p.evaluate(()=>NH7_NAVIGATE('magazines'));await p.waitForSelector('[data-magazine-issue582="2027-01"]');assert.equal(await list.locator('img').first().getAttribute('src'),host+'/assets/magazines/2027-01/fa/cover.webp');
 for(const bad of ['invalid','malicious','legacy','unordered','cursor','denied','missing']){
  response=bad;await p.evaluate(()=>NH7_NAVIGATE('magazines'));await p.waitForSelector('[data-magazine-unavailable582]');assert.equal(await list.count(),0);
 }
 response='empty';await p.evaluate(()=>NH7_NAVIGATE('magazines'));await list.waitFor();assert.equal(await list.locator('[data-magazine-issue582]').count(),0);
 response='missing';await p.reload();await f.ready(p,base);await p.evaluate(()=>NH7_NAVIGATE('magazines'));await p.waitForSelector('[data-magazine-unavailable582]');assert.equal(await list.count(),0,'Active flag survives reload');
 assert.ok(requests.length>=9);
 // Independently exercise storage limits and integrity through the actual primitives, not a mock adapter.
 const primitive=await p.evaluate(async()=>{
  const make=async(i,n=32,language=i%2?'fa':'en')=>{
   const bytes=new ArrayBuffer(n),v=new Uint8Array(bytes);
   v.set(new TextEncoder().encode('%PDF-1.7'));v[9]=i;
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   const row=Object.freeze({month:'2029-'+String(i+1).padStart(2,'0'),language,title:'Fixture '+i,bytes:n,pages:1,sha,cover_sha:'b'.repeat(64),legacy:false});
   return {row,bytes};
  };
  const error=async f=>{try{await f();return null}catch(e){return e.message}};
  const entries=await Promise.all(Array.from({length:9},(_,i)=>make(i)));
  const x=entries[0],unadmitted=await error(()=>magazineDynamicPutV582(x.row,x.bytes));
  for(const e of entries)magazineAdmittedV582.add(e.row);
  const corrupt=x.bytes.slice(0);new Uint8Array(corrupt)[10]=4;
  const badHash=await error(()=>magazineDynamicPutV582(x.row,corrupt));
  const outcomes=await Promise.all(entries.map(e=>error(()=>magazineDynamicPutV582(e.row,e.bytes))));
  const fa=await magazineDynamicListV582('fa'),en=await magazineDynamicListV582('en'),hr=await magazineDynamicListV582('hr');
  const stored=[...fa,...en],first=entries.find(e=>stored.some(r=>r.sha===e.row.sha));
  const duplicate=await error(()=>magazineDynamicPutV582(first.row,first.bytes));
  const matching=await magazineDynamicReadV582(first.row);
  const c=new AbortController();c.abort();const aborted=await error(()=>magazineDynamicPutV582(first.row,first.bytes,c.signal));
  await magazineDynamicTxnV582('readwrite',(m,d)=>d.put(corrupt,magazineDynamicKeyV582(first.row)));
  const rejectedCorrupt=(await magazineDynamicReadV582(first.row))===null;
  await magazineDynamicRemoveV582(first.row);
  const removed=(await magazineDynamicReadV582(first.row))===null;
  const after=(await magazineDynamicListV582('en')).length+(await magazineDynamicListV582('fa')).length;
  for(const r of stored)await magazineDynamicRemoveV582(r);
  const large=await Promise.all([make(0,20*1024*1024),make(1,20*1024*1024),make(2)]);
  for(const e of large)magazineAdmittedV582.add(e.row);
  await magazineDynamicPutV582(large[0].row,large[0].bytes);await magazineDynamicPutV582(large[1].row,large[1].bytes);
  const quota=await error(()=>magazineDynamicPutV582(large[2].row,large[2].bytes));
  const exact=(await magazineDynamicListV582('fa')).concat(await magazineDynamicListV582('en')).reduce((n,r)=>n+r.bytes,0);
  await magazineDynamicRemoveV582(large[0].row);await magazineDynamicRemoveV582(large[1].row);
  await magazineDynamicPutV582(large[2].row,large[2].bytes);
  return {unadmitted,badHash,outcomes,fa:fa.length,en:en.length,hr:hr.length,duplicate,matching:matching?.byteLength,aborted,rejectedCorrupt,removed,after,quota,exact,remaining:large[2].row};
 });
 assert.equal(primitive.unadmitted,'invalid_magazine_download');assert.equal(primitive.badHash,'invalid_magazine_download');
 assert.equal(primitive.outcomes.filter(e=>e===null).length,8);assert.deepEqual(primitive.outcomes.filter(Boolean),['magazine_capacity']);
 assert.equal(primitive.fa+primitive.en,8);assert.equal(primitive.hr,0);assert.equal(primitive.duplicate,null);assert.equal(primitive.matching,32);
 assert.match(primitive.aborted,/Aborted/);assert.equal(primitive.rejectedCorrupt,true);assert.equal(primitive.removed,true);assert.equal(primitive.after,7);
 assert.equal(primitive.quota,'magazine_capacity');assert.equal(primitive.exact,40*1024*1024);
 await p.reload();await f.ready(p,base);await c.setOffline(true);
 assert.deepEqual(await p.evaluate(()=>magazineDynamicListV582('en')),[primitive.remaining]);
 assert.equal(await p.evaluate(async r=>(await magazineDynamicReadV582(r))?.byteLength,primitive.remaining),32);
 await p.evaluate(r=>magazineDynamicRemoveV582(r),primitive.remaining);assert.deepEqual(await p.evaluate(()=>magazineDynamicListV582('en')),[]);
 await c.setOffline(false);
 console.log('PASS dynamic public magazine IDB primitives: explicit admitted data, duplicate and concurrent count quota, exact 40MiB cap, abort, corruption, per-language metadata and persisted offline read/removal');

 console.log('PASS actual dynamic save/offline/reconnect/withdrawal, same-month versions, corrupted copy removal, locale isolation; actual guest magazine catalog/reader, 6 exact locale issues, 3 widths, dynamic pagination/exact month, authoritative empty/reload, invalid locale/legacy/path/cursor/order rejection, no prefetch or private requests, checksum reject'+(dir?', original verified save/offline/reopen/removal':' (synthetic invalid PDF; real PDF offline test is separate)'));
 await c.close();
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
