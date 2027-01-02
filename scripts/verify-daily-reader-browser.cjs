/* Actual daily app route with synthetic API; optional original PDF and pinned vendor outside repo. */
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878',sourceDir=process.env.NH7_DAILY_READER_FIXTURE,faithFile=process.env.NH7_DAILY_FAITH_PDF,vendor=process.env.NH7_DAILY_PDF_VENDOR,out=process.env.NH7_DAILY_READER_OUT;
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const actual=!!(sourceDir&&faithFile&&vendor);
const manifest=actual?JSON.parse(fs.readFileSync(path.join(sourceDir,'source-segments.ui.review.json'))):null;
if(actual){const original=JSON.parse(fs.readFileSync(path.join(sourceDir,'source-segments.review.json')));assert.deepEqual(manifest.source,original.source);assert.deepEqual(manifest.devotional,original.devotional);assert.equal(manifest.faith.length,435);for(let i=0;i<435;i++){const a=original.faith[i],b=manifest.faith[i];assert.equal(b.post,i+1);assert.deepEqual(b.box,a.box);assert.deepEqual(b.segments.slice(1),a.segments.slice(1));assert.equal(b.segments[0].p,a.segments[0].p);for(const j of [0,2,3])assert.equal(b.segments[0].rect[j],a.segments[0].rect[j]);assert.ok(b.segments[0].rect[1]>a.box[3],'Source post heading excluded');}}
const sample=Buffer.alloc(1000,32);sample.write('%PDF-1.7\nfixture');const sampleSha=crypto.createHash('sha256').update(sample).digest('hex');
const source=(kind,day)=>{
 if(!actual)return {sha:sampleSha,bytes:1000,pages:785,segments:[{p:1,rect:[1000,2000,500000,800000]}]};
 const word=kind==='word',file=word?path.join(sourceDir,'devotional-title-only.compact.review.pdf'):faithFile;
 const item=word?manifest.devotional.filter(x=>x.day)[day-1]:manifest.faith[day-1];
 return {sha:word?manifest.source.devotional.compact_derivative_sha256:manifest.source.faith.sha256,bytes:fs.statSync(file).size,pages:word?785:367,segments:item.segments.map(x=>({p:x.p,rect:x.rect.map(z=>Math.round(z*1000))})),file};
};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});try{
 const c=await b.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Zagreb',serviceWorkers:'block'});await f.seed(c);const api=await f.intercept(c,base);
 const position=(await import('../supabase/review/daily-calendar-v583/calendar.mjs')).dailyCalendarPosition;
 let response='active',requests=[],pdfRequests=0,hold=null,downloadRequests=0,storageTest=false,staleDownload=false;
 api.state.publicDaily=async(body,headers)=>{
  assert.equal(headers.authorization,undefined);assert.equal(headers.cookie,undefined);requests.push(body);
  const {p_kind:kind,p_lang:language,p_date:date}=body,anchor=kind==='faith'?'2027-01-01':null,pos=position(kind,date,anchor);
  if(response==='missing')return {status:404,json:{code:'PGRST202',message:'Could not find function nh7_public_daily_v583 in schema cache'}};
  if(response==='hold'&&hold)await hold;
  if((language!=='fa'&&!storageTest)||response==='withdrawn')return {json:{contract:583,kind,language,date,status:'unconfigured'}};
  if(!pos)return {json:{contract:583,kind,language,date,anchor,status:'not_started'}};
  const {file,...meta}=source(kind,pos.day);if(response==='bad_hash')meta.sha='f'.repeat(64);
  return {json:{contract:583,kind,language,date,anchor,status:'ready',version:'00000000-0000-4000-8000-000000000001',position:pos,width_mpt:595320,height_mpt:841920,...meta}};
 };
 api.state.publicDailyDownload=async(body,headers)=>{
  assert.equal(headers.authorization,undefined);assert.equal(headers.cookie,undefined);downloadRequests++;
  const {p_kind:kind,p_lang:language,p_version:version,p_sha:sha}=body;
  const {file,segments,...meta}=source(kind,1);assert.equal(sha,meta.sha);assert.equal(version,'00000000-0000-4000-8000-000000000001');
  const manifest=JSON.stringify(Array.from({length:kind==='faith'?435:365},(_,i)=>({day:i+1,segments:source(kind,i+1).segments})));
  const digest=crypto.createHash('sha256').update(manifest).digest('hex');
  if(staleDownload)response='withdrawn';
  return {json:{contract:583,kind,language,version,anchor:kind==='faith'?'2027-01-01':null,width_mpt:595320,height_mpt:841920,...meta,manifest,manifest_sha:digest}};
 };
 await c.route('https://omideno7church.com/assets/daily/**',async r=>{
  const u=new URL(r.request().url()),k=u.pathname.split('/')[3],s=source(k,1);pdfRequests++;assert.equal(r.request().headers().authorization,undefined);
  assert.ok(/^\/assets\/daily\/(word|faith)\/(fa|en|hr)\/[a-f0-9]{64}\/source.pdf$/.test(u.pathname));assert.ok(u.pathname.endsWith('/'+(response==='bad_hash'?'f'.repeat(64):s.sha)+'/source.pdf'));
  return actual?r.fulfill({path:s.file,contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':base,'Content-Length':String(s.bytes)}}):storageTest?r.fulfill({body:sample,contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':base,'Content-Length':String(sample.length)}}):r.fulfill({status:404});
 });
 await c.route(base+'/assets/vendor/pdfjs-6.5.438/**',r=>actual?r.fulfill({path:path.join(vendor,path.basename(new URL(r.request().url()).pathname)),contentType:'text/javascript'}):r.fulfill({status:404}));
 const p=await c.newPage();await f.ready(p,base);await p.selectOption('#langSelect','fa');
 await p.clock.setFixedTime(new Date('2028-03-09T23:30:00Z'));await p.evaluate(()=>NH7_NAVIGATE('home'));await p.waitForSelector('.batch2-today');assert.equal(await p.locator('.batch2-today').getAttribute('datetime'),'2028-03-10','Local midnight differs from UTC');
 assert.equal(await p.locator('[data-home-calendar-day]').count(),0,'No guessed first-use calendar position');assert.equal(requests.length,0,'No daily metadata request on Home');
 const C=require('../js/nh7-notification-contract-wave4.js');
 const intent=(tab,params)=>C.intent({version:4,route:'daily',params:{tab,...params}});
 assert.ok(intent('faith',{day:435}));assert.equal(intent('faith',{day:436}),null);assert.equal(intent('word',{day:366}),null);assert.equal(intent('juice',{day:366}),null);assert.equal(intent('gratitude',{gday:31}),null);
 assert.ok(intent('word',{date:'2028-02-29'}));assert.equal(intent('word',{date:'2027-02-29'}),null);assert.equal(intent('faith',{date:'2028-03-10',day:435}),null);assert.equal(intent('juice',{date:'2028-03-10'}),null);
 assert.deepEqual(C.scheduledDailyIntent('faith','2028-03-10'),intent('faith',{date:'2028-03-10'}));assert.equal(C.scheduledDailyIntent('gratitude','2028-03-10'),null);

 const go=(tab,date)=>p.evaluate(({tab,date})=>NH7_NAVIGATE('daily',{tab,date}),{tab,date});
 await go('word','2027-01-01');await p.waitForSelector('[data-daily-read583]');assert.equal(pdfRequests,0);assert.equal(requests.at(-1).p_date,'2027-01-01');const read=p.locator('[data-daily-read583]'),pages=p.locator('[data-daily-pages583] canvas');
 await read.click();
 if(actual){await pages.first().waitFor();assert.equal(await pages.count(),source('word',1).segments.length);assert.equal(pdfRequests,1);await p.locator('[data-daily-zoom583]').click();assert.equal(await pages.first().evaluate(x=>x.style.width),'160%');await p.locator('[data-daily-zoom583]').click();await p.locator('[data-daily-done583]').click();assert.ok(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.endsWith(':2027:1')&&k.startsWith('nh7_daily_done_v583:'))));if(out){await p.evaluate(()=>{window.scrollTo(0,0);document.getElementById('view')?.scrollTo(0,0)});await p.screenshot({path:path.join(out,'daily-word-phone.png')});}}
 else{await p.waitForFunction(()=>document.querySelector('[data-daily-status583]')?.textContent.includes('در دسترس نیست'));assert.equal(await pages.count(),0);assert.equal(pdfRequests,0,'Missing trusted vendor never falls back to remote code or file');}
 await go('word','2027-12-31');await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۳۶۵'));assert.equal(await pages.count(),0);
 if(actual){await read.click();await pages.first().waitFor();assert.equal(pdfRequests,1)}
 await go('faith','2028-03-10');await read.waitFor();assert.equal(await p.locator('[data-daily-position583]').count(),0,'Faith has no visible post/cycle number');
 if(actual){await read.click();await pages.first().waitFor();assert.equal(pdfRequests,2);if(out){await p.evaluate(()=>{window.scrollTo(0,0);document.getElementById('view')?.scrollTo(0,0)});await p.screenshot({path:path.join(out,'daily-faith-phone.png')})}}
 await go('faith','2028-03-11');await read.waitFor();assert.equal(await p.locator('[data-daily-position583]').count(),0,'Faith has no visible post/cycle number');
 await go('word','2028-02-29');await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۵۹'));
 // Actual Home shows separate calendar positions after each validated series;
 // a different local date and account first-use cannot truncate Faith at 365.
 const homeStart=requests.length;await p.evaluate(()=>NH7_NAVIGATE('home'));await p.waitForSelector('[data-home-calendar-day="faith"]');
 assert.equal(requests.length,homeStart);assert.match(await p.locator('[data-home-calendar-day="word"]').innerText(),/۶۹ \/ ۳۶۵/);assert.match(await p.locator('[data-home-calendar-day="faith"]').innerText(),/۴۳۵ \/ ۴۳۵/);
 assert.equal(JSON.parse(await p.locator('[data-home-calendar-day="faith"]').locator('..').getAttribute('data-params')).date,'2028-03-10');
 await p.locator('[data-home-calendar-day="faith"]').locator('..').click();await read.waitFor();assert.equal(requests.at(-1).p_date,'2028-03-10');
 // Actual typed notification routing: exact historical day, including leap day
 // and cycle rollover; repeat click on same target cannot duplicate requests.
 const open=v=>p.evaluate(v=>NH7NotificationIntentsWave4.open(v),v);
 const historical=intent('faith',{date:'2028-03-10'});assert.equal((await open(historical)).ok,true);await read.waitFor();assert.equal(requests.at(-1).p_date,'2028-03-10');assert.equal(await p.evaluate(()=>history.state.params.exactDate),true);const beforeDuplicate=requests.length;assert.equal((await open(historical)).duplicate,true);assert.equal(requests.length,beforeDuplicate);
 assert.equal((await open(intent('faith',{date:'2028-03-11'}))).ok,true);await read.waitFor();assert.equal(await p.locator('[data-daily-position583]').count(),0,'Faith has no visible post/cycle number');
 assert.equal((await open(intent('word',{date:'2028-02-29'}))).ok,true);await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۵۹'));
 // Existing scheduled native payload shape: the shipped hook turns the known
 // public Faith locale into a typed exact date without sending a notification.
 await p.evaluate(()=>{const callbacks={};const hook=window.OneSignalDeferred.find(fn=>fn.name==='hook'&&String(fn).includes('foregroundWillDisplay'));if(!hook)throw Error('missing notification hook');hook({Notifications:{addEventListener:(name,fn)=>callbacks[name]=fn}});window.__dailyLegacyClick=()=>callbacks.click({notification:{additionalData:{route:'daily',schedule_key:'faith',zagreb_date:'2028-03-10'}}})});
 await p.evaluate(()=>window.__dailyLegacyClick());await p.waitForFunction(()=>history.state?.params?.tab==='faith'&&history.state.params.date==='2028-03-10'&&history.state.params.exactDate===true);await read.waitFor();assert.equal(await p.locator('[data-daily-position583]').count(),0,'Faith has no visible post/cycle number');

 console.log('PASS local midnight Home, separate 365/435 hints, zero Home metadata requests, exact-date notification/de-dup/rollover');

 if(actual){response='bad_hash';await go('word','2027-01-01');await read.waitFor();await read.click();await p.waitForFunction(()=>document.querySelector('[data-daily-status583]')?.textContent.includes('در دسترس نیست'));assert.equal(await pages.count(),0);assert.equal(await p.locator('[data-daily-done583]').isVisible(),false)}
 response='withdrawn';await go('word','2027-01-01');await p.waitForFunction(()=>document.querySelector('#view [role=status]')?.textContent.includes('در دسترس نیست'));assert.equal(await read.count(),0);
 let release;hold=new Promise(r=>release=r);response='hold';
 const pending=go('word','2027-01-01');await p.waitForFunction(()=>document.querySelector('#view')?.textContent==='...');
 await p.evaluate(()=>NH7_NAVIGATE('home'));release();await pending;await p.waitForSelector('.batch2-today');assert.equal(await read.count(),0,'Superseded metadata cannot overwrite Home');
 response='active';await p.selectOption('#langSelect','en');await go('word','2027-01-01');await p.waitForSelector('[data-complete-daily]');assert.equal(await read.count(),0);
 await p.evaluate(()=>NH7_NAVIGATE('home'));await p.waitForSelector('.batch2-today');assert.equal(await p.locator('[data-home-calendar-day]').count(),0,'Locale-specific hints only');
 assert.equal((await open(intent('faith',{date:'2028-03-10'}))).ok,true);await p.waitForFunction(()=>document.querySelector('#view [role=status]')?.textContent.includes('unavailable'));assert.equal(await p.locator('[data-complete-daily]').count(),0,'Exact dated intent cannot silently show unrelated legacy day');await p.locator('#view button').filter({hasText:'Try again'}).click();await p.waitForFunction(()=>document.querySelector('#view [role=status]')?.textContent.includes('unavailable'));assert.equal(await p.evaluate(()=>history.state.params.exactDate),true);assert.equal(await p.locator('[data-complete-daily]').count(),0,'Retry retains exact date authority');
 await go('faith',undefined);await p.waitForSelector('[data-complete-daily]');assert.equal(await read.count(),0,'Ordinary legacy route remains in unconfigured locale');
 await p.evaluate(()=>NH7_NAVIGATE('daily',{tab:'faith',day:435}));await p.waitForFunction(()=>document.querySelector('#view [role=status]')?.textContent.includes('unavailable'));assert.equal(await p.locator('[data-complete-daily]').count(),0,'Legacy cycle cannot invent day 435');
 await p.selectOption('#langSelect','fa');await go('word','2027-01-01');await read.waitFor();await p.evaluate(()=>NH7_NAVIGATE('home'));await p.waitForSelector('.batch2-today');assert.equal(await pages.count(),0);
 // Explicit offline database: exercise the shipped reader module, not a mock store.
 storageTest=true;assert.equal(downloadRequests,0,'No full manifest on ordinary route views');
 const action=(name,args)=>p.evaluate(async({name,args})=>{const mod=await import('/js/nh7-daily-source-reader-v583.mjs');return mod[name](...args)}, {name,args});
 const save=(kind,language,date)=>p.evaluate(async({kind,language,date})=>{const row=await NH7PublicDailyV583.read(kind,language,date);return (await import('/js/nh7-daily-source-reader-v583.mjs')).saveDailyOffline(row)}, {kind,language,date});
 staleDownload=true;await assert.rejects(save('word','fa','2027-01-01'));staleDownload=false;response='active';
 assert.deepEqual(await action('savedDailyList',['word','fa']),[]);
 await go('word','2027-01-01');await p.locator('[data-daily-save583]').click();await p.waitForFunction(()=>document.querySelector('[data-daily-status583]')?.textContent.includes('مجموعه ذخیره شد'));
 const wordKey=(await action('savedDailyList',['word','fa']))[0].key,faithKey=await save('faith','fa','2028-03-10');
 await p.evaluate(()=>NH7_NAVIGATE('daily',{tab:'word',saved:true,date:'2027-01-01'}));await p.waitForSelector('[data-daily-remove583]');assert.equal(await p.locator('[data-daily-remove583]').count(),1);
 await p.locator('button[data-params*="copy"]').click();await read.waitFor();assert.ok((await p.locator('.nh7-daily583').innerText()).includes('ممکن است نسخهٔ آنلاین جدیدتر باشد'));
 if(actual){const before=pdfRequests;await read.click();await pages.first().waitFor();assert.equal(pdfRequests,before,'Explicit local copy opens from local bytes without a PDF network request')}

 assert.equal((await action('savedDailyList',['word','fa'])).length,1);assert.equal((await action('savedDailyList',['faith','fa'])).length,1);assert.deepEqual(await action('savedDailyList',['word','en']),[]);
 const beforeCapacity=downloadRequests;await assert.rejects(save('word','en','2027-01-01'),/capacity/);assert.equal(downloadRequests,beforeCapacity);
 await p.evaluate(()=>{window.localStorage.setItem('daily-storage-test-private','unchanged')});
 const beforeOffline=pdfRequests, beforeManifest=downloadRequests;
 await p.reload();await f.ready(p,base);await action('savedDailyList',['word','fa']);await c.setOffline(true); // Module already available; offline web asset packaging is a separate gate.
 await p.evaluate(()=>NH7_NAVIGATE('daily',{tab:'faith',saved:true,date:'2028-03-10'}));await p.waitForSelector('[data-daily-remove583]');assert.equal(await p.locator('[data-daily-remove583]').count(),1);await p.locator('button[data-params*="copy"]').click();await read.waitFor();assert.equal(await p.locator('[data-daily-position583]').count(),0,'Faith has no visible post/cycle number');
 const wordRow=await action('savedDailyRow',[wordKey,'word','fa','2028-02-29']),faithRow=await action('savedDailyRow',[faithKey,'faith','fa','2028-03-10']);
 assert.equal(wordRow.position.day,59);assert.equal(faithRow.position.day,435);
 assert.equal((await action('savedDailyRow',[faithKey,'faith','fa','2028-03-11'])).position.cycle,'2');
 await assert.rejects(action('savedDailyRow',[wordKey,'word','en','2027-01-01']),/missing/);
 const readLocal=await p.evaluate(async({key,row,actual})=>{let mod=await import('/js/nh7-daily-source-reader-v583.mjs');const data=await mod.savedDailyBytes(key,row);if(actual){let canvases=await mod.renderSource(row,{localBytes:data});const n=canvases.length;mod.disposeCanvases(canvases);return n}return data.byteLength},{key:wordKey,row:wordRow,actual:false});
 assert.equal(readLocal,wordRow.bytes);assert.equal(pdfRequests,beforeOffline);assert.equal(downloadRequests,beforeManifest);
 await c.setOffline(false);
 // Alter a local PDF record without touching other storage; read must fail closed.
 await p.evaluate(key=>new Promise((resolve,reject)=>{const req=indexedDB.open('nh7-public-daily-downloads-v583',1);req.onsuccess=()=>{const db=req.result,tx=db.transaction('bytes','readwrite');tx.objectStore('bytes').put(new Uint8Array(1000),key);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}}),wordKey);
 await assert.rejects(action('savedDailyBytes',[wordKey,wordRow]),/daily_source/);
 await p.evaluate(()=>NH7_NAVIGATE('daily',{tab:'word',saved:true,date:'2027-01-01'}));await p.waitForSelector('[data-daily-remove583]');p.once('dialog',d=>d.accept());await p.locator('[data-daily-remove583]').click();await p.waitForFunction(()=>!document.querySelector('[data-daily-remove583]'));await assert.rejects(action('savedDailyRow',[wordKey,'word','fa','2027-01-01']),/missing/);
 assert.equal((await action('savedDailyList',['faith','fa'])).length,1);assert.equal(await p.evaluate(()=>localStorage.getItem('daily-storage-test-private')),'unchanged');
 await action('removeDailyOffline',[faithKey,'faith','fa']);assert.deepEqual(await action('savedDailyList',['faith','fa']),[]);
 const unnecessary=/متن و دعای اصلی بدون تغییر|Original text and prayer preserved|Izvorni tekst i molitva očuvani/;
 for(const language of ['fa','en','hr']){await p.selectOption('#langSelect',language);for(const kind of ['word','faith']){await go(kind,'2028-03-10');await read.waitFor();assert.equal(await p.locator('[data-daily-position583]').count(),kind==='word'?1:0);assert.doesNotMatch(await p.locator('.nh7-daily583').innerText(),unnecessary);assert.equal(await p.locator('.nh7-daily583 time').getAttribute('datetime'),'2028-03-10');}}
 console.log('PASS clean online Word/Faith reader in three languages; Word keeps day count, Faith hides its count; source heading crop and 435-day contract preserved');
 console.log('PASS explicit offline daily database: full current manifest, stale rejection, 2 slot preflight, exact date/language, reload/offline bytes and corruption/removal, private storage untouched');
 console.log('PASS daily actual app route: dates/faith cycle/leap, legacy locale, withdrawal no stale, explicit load and cleanup'+(actual?', actual original PDF crop renderer and reused transfer':'; trusted vendor absent fails closed'));
 await c.close();await verifyColdRuntime(b);
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});

// Actual shipped service worker + exact lazy executable paths on a fresh Web
// origin. No provider requests, no live database, no vendor from the network.
async function verifyColdRuntime(browser){
 const http=require('node:http'),root=path.resolve(__dirname,'..'),seen=[];
 const retired='/data/school/foundation_exam_50_trilingual.json';
 const allowed=new Set(['js/nh7-offline-data-v422.js','js/nh7-offline-data-v329.js','service-worker.js','sw-media-stream-bypass-v332.js','sw-navigation-fresh-v403.js','app/download-worker-v1.js','sw-release-core-v403.js','sw-offline-v329.js','sw-offline-path-fix-v329.js','js/nh7-daily-source-reader-v583.mjs']);
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1'),rel=u.pathname.slice(1);seen.push(rel);
  if('/'+rel===retired){res.setHeader('content-type','application/json');return res.end(JSON.stringify({synthetic:true}))}
  if(['','index.html','app-v239.html','offline/index.html'].includes(rel)){res.setHeader('content-type','text/html');return res.end('<!doctype html><meta charset="utf-8"><title>Offline reader fixture</title>')}
  let file=allowed.has(rel)?path.join(root,rel):null;
  if(actual&&/^assets\/vendor\/pdfjs-6\.5\.438\/(pdf|pdf\.worker)\.min\.mjs$/.test(rel))file=path.join(vendor,path.basename(rel));
  if(!file||!fs.existsSync(file)){res.statusCode=404;return res.end()}
  res.setHeader('content-type','application/javascript');res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const seedRetired=async p=>p.evaluate(async path=>{const cache=await caches.open('nh7-data-stable-v329');for(const url of [path,path+'?old=1','/other'+path,'/data/school/school_content.json'])await cache.put(url,new Response('synthetic-cache'));localStorage.setItem('test-private-note','preserve')},retired);
 const verifyRetired=async p=>{await p.waitForFunction(async path=>{const cache=await caches.open('nh7-data-stable-v329');return !await cache.match(path)&&!await cache.match(path+'?old=1')},retired);assert.deepEqual(await p.evaluate(async path=>{const cache=await caches.open('nh7-data-stable-v329');return [!!await cache.match('/other'+path),!!await cache.match('/data/school/school_content.json'),localStorage.getItem('test-private-note'),(await fetch(path)).status,(await fetch(path+'?new=2')).status]},retired),[true,true,'preserve',410,410]);assert.equal(seen.filter(x=>'/'+x===retired).length,0,'No retired exam network or preload request')};
 for(const script of ['js/nh7-offline-data-v422.js','js/nh7-offline-data-v329.js']){const client=await browser.newContext({serviceWorkers:'block'});try{const p=await client.newPage();await p.goto(origin);await seedRetired(p);await p.addScriptTag({url:origin+'/'+script});await verifyRetired(p)}finally{await client.close()}}
 const ctx=await browser.newContext({serviceWorkers:'allow'});try{
  const p=await ctx.newPage();await p.goto(origin);await seedRetired(p);
  await p.evaluate(async()=>{await navigator.serviceWorker.register('/service-worker.js');await navigator.serviceWorker.ready;});
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:60000});
  await verifyRetired(p);console.log('PASS retired public exam template: exact cache-only cleanup, no old query/network disclosure, native/no-SW and worker paths, other School data and Notes unchanged');
  const paths=['/js/nh7-daily-source-reader-v583.mjs','/assets/vendor/pdfjs-6.5.438/pdf.min.mjs','/assets/vendor/pdfjs-6.5.438/pdf.worker.min.mjs'];
  const count=()=>seen.filter(s=>paths.includes('/'+s)).length;
  assert.equal(count(),0,'No lazy reader/vendor on installation');
  const prepared=()=>p.evaluate(async()=>{const mod=await import('/js/nh7-daily-source-reader-v583.mjs');return mod.prepareDailyOfflineRuntime()});
  if(!actual){await assert.rejects(prepared(),/daily_runtime_unavailable/);console.log('PASS actual SW: optional executable paths, no installation transfer, missing vendor fails closed');return;}
  assert.equal(await prepared(),true);
  const keys=await p.evaluate(async()=> (await (await caches.open('nh7-daily-runtime-v583')).keys()).map(r=>new URL(r.url).pathname).sort());
  assert.deepEqual(keys,[...paths].sort());const savedCount=count();
  assert.equal(await prepared(),true);assert.equal(count(),savedCount,'Runtime reused with no duplicate transfer');
  const stored=source('faith',435),{file,...meta}=stored,row={...meta,status:'ready',kind:'faith',language:'fa',width_mpt:595320,height_mpt:841920},b64=fs.readFileSync(file).toString('base64');
  // Close the original JS realm and disable ALL network before navigation.
  await p.close();await ctx.setOffline(true);const cold=await ctx.newPage();await cold.goto(origin+'/index.html');
  assert.equal(await cold.evaluate(async({row,b64})=>{
   const mod=await import('/js/nh7-daily-source-reader-v583.mjs'),bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
   const canvases=await mod.renderSource(row,{localBytes:bytes}),n=canvases.length;
   if(!canvases.some(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4!==3&&v<200)))throw Error('blank render');
   mod.disposeCanvases(canvases);return n;
  },{row,b64}),row.segments.length);
  assert.equal(count(),savedCount,'Cold read required zero reader/vendor network');
  // Corrupt pinned executable, then request exact URL offline; no stale code.
  await cold.evaluate(async path=>{const cache=await caches.open('nh7-daily-runtime-v583');await cache.put(path,new Response('throw Error("bad")',{headers:{'Content-Type':'application/javascript'}}))},paths[2]);
  assert.equal(await cold.evaluate(async path=>(await fetch(path,{cache:'no-store'})).status,paths[2]),503);
  assert.equal(await cold.evaluate(async path=>(await fetch(path+'?other=1',{cache:'no-store'})).status,paths[0]),503);
  console.log('PASS actual SW cold navigation, pinned PDF.js worker/module, real original Faith crop, no network, corrupt/unknown query denied');
 }finally{await ctx.close();await new Promise(resolve=>server.close(resolve))}
}
