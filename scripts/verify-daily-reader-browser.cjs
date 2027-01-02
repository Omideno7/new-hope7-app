/* Actual daily app route with synthetic API; optional original PDF and pinned vendor outside repo. */
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878',sourceDir=process.env.NH7_DAILY_READER_FIXTURE,faithFile=process.env.NH7_DAILY_FAITH_PDF,vendor=process.env.NH7_DAILY_PDF_VENDOR,out=process.env.NH7_DAILY_READER_OUT;
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const actual=!!(sourceDir&&faithFile&&vendor);
const manifest=actual?JSON.parse(fs.readFileSync(path.join(sourceDir,'source-segments.review.json'))):null;
const sample=Buffer.alloc(1000,32);sample.write('%PDF-1.7\nfixture');const sampleSha=crypto.createHash('sha256').update(sample).digest('hex');
const source=(kind,day)=>{
 if(!actual)return {sha:sampleSha,bytes:1000,pages:785,segments:[{p:1,rect:[1000,2000,500000,800000]}]};
 const word=kind==='word',file=word?path.join(sourceDir,'devotional-title-only.compact.review.pdf'):faithFile;
 const item=word?manifest.devotional.filter(x=>x.day)[day-1]:manifest.faith[day-1];
 return {sha:word?manifest.source.devotional.compact_derivative_sha256:manifest.source.faith.sha256,bytes:fs.statSync(file).size,pages:word?785:367,segments:item.segments.map(x=>({p:x.p,rect:x.rect.map(z=>Math.round(z*1000))})),file};
};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});try{
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await f.seed(c);const api=await f.intercept(c,base);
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
 const go=(tab,date)=>p.evaluate(({tab,date})=>NH7_NAVIGATE('daily',{tab,date}),{tab,date});
 await go('word','2027-01-01');await p.waitForSelector('[data-daily-read583]');assert.equal(pdfRequests,0);assert.equal(requests.at(-1).p_date,'2027-01-01');const read=p.locator('[data-daily-read583]'),pages=p.locator('[data-daily-pages583] canvas');
 await read.click();
 if(actual){await pages.first().waitFor();assert.equal(await pages.count(),source('word',1).segments.length);assert.equal(pdfRequests,1);await p.locator('[data-daily-zoom583]').click();assert.equal(await pages.first().evaluate(x=>x.style.width),'160%');await p.locator('[data-daily-zoom583]').click();await p.locator('[data-daily-done583]').click();assert.ok(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.endsWith(':2027:1')&&k.startsWith('nh7_daily_done_v583:'))));if(out){await p.evaluate(()=>{window.scrollTo(0,0);document.getElementById('view')?.scrollTo(0,0)});await p.screenshot({path:path.join(out,'daily-word-phone.png')});}}
 else{await p.waitForFunction(()=>document.querySelector('[data-daily-status583]')?.textContent.includes('در دسترس نیست'));assert.equal(await pages.count(),0);assert.equal(pdfRequests,0,'Missing trusted vendor never falls back to remote code or file');}
 await go('word','2027-12-31');await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۳۶۵'));assert.equal(await pages.count(),0);
 if(actual){await read.click();await pages.first().waitFor();assert.equal(pdfRequests,1)}
 await go('faith','2028-03-10');await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۴۳۵'));
 if(actual){await read.click();await pages.first().waitFor();assert.equal(pdfRequests,2);if(out){await p.evaluate(()=>{window.scrollTo(0,0);document.getElementById('view')?.scrollTo(0,0)});await p.screenshot({path:path.join(out,'daily-faith-phone.png')})}}
 await go('faith','2028-03-11');await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۱ / ۴۳۵'));
 await go('word','2028-02-29');await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۵۹'));
 if(actual){response='bad_hash';await go('word','2027-01-01');await read.waitFor();await read.click();await p.waitForFunction(()=>document.querySelector('[data-daily-status583]')?.textContent.includes('در دسترس نیست'));assert.equal(await pages.count(),0);assert.equal(await p.locator('[data-daily-done583]').isVisible(),false)}
 response='withdrawn';await go('word','2027-01-01');await p.waitForFunction(()=>document.querySelector('#view [role=status]')?.textContent.includes('در دسترس نیست'));assert.equal(await read.count(),0);
 let release;hold=new Promise(r=>release=r);response='hold';
 const pending=go('word','2027-01-01');await p.waitForFunction(()=>document.querySelector('#view')?.textContent==='...');
 await p.evaluate(()=>NH7_NAVIGATE('home'));release();await pending;await p.waitForSelector('.batch2-today');assert.equal(await read.count(),0,'Superseded metadata cannot overwrite Home');
 response='active';await p.selectOption('#langSelect','en');await go('word','2027-01-01');await p.waitForSelector('[data-complete-daily]');assert.equal(await read.count(),0);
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
 await p.evaluate(()=>NH7_NAVIGATE('daily',{tab:'faith',saved:true,date:'2028-03-10'}));await p.waitForSelector('[data-daily-remove583]');assert.equal(await p.locator('[data-daily-remove583]').count(),1);await p.locator('button[data-params*="copy"]').click();await read.waitFor();assert.ok((await p.locator('[data-daily-position583]').innerText()).includes('۴۳۵'));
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
 console.log('PASS explicit offline daily database: full current manifest, stale rejection, 2 slot preflight, exact date/language, reload/offline bytes and corruption/removal, private storage untouched');
 console.log('PASS daily actual app route: dates/faith cycle/leap, legacy locale, withdrawal no stale, explicit load and cleanup'+(actual?', actual original PDF crop renderer and reused transfer':'; trusted vendor absent fails closed'));
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
