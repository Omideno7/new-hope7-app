/* Actual daily app route with synthetic API; optional original PDF and pinned vendor outside repo. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878',sourceDir=process.env.NH7_DAILY_READER_FIXTURE,faithFile=process.env.NH7_DAILY_FAITH_PDF,vendor=process.env.NH7_DAILY_PDF_VENDOR,out=process.env.NH7_DAILY_READER_OUT;
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const actual=!!(sourceDir&&faithFile&&vendor);
const manifest=actual?JSON.parse(fs.readFileSync(path.join(sourceDir,'source-segments.review.json'))):null;
const source=(kind,day)=>{
 if(!actual)return {sha:'a'.repeat(64),bytes:1000,pages:785,segments:[{p:1,rect:[1000,2000,500000,800000]}]};
 const word=kind==='word',file=word?path.join(sourceDir,'devotional-title-only.compact.review.pdf'):faithFile;
 const item=word?manifest.devotional.filter(x=>x.day)[day-1]:manifest.faith[day-1];
 return {sha:word?manifest.source.devotional.compact_derivative_sha256:manifest.source.faith.sha256,bytes:fs.statSync(file).size,pages:word?785:367,segments:item.segments.map(x=>({p:x.p,rect:x.rect.map(z=>Math.round(z*1000))})),file};
};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});try{
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await f.seed(c);const api=await f.intercept(c,base);
 const position=(await import('../supabase/review/daily-calendar-v583/calendar.mjs')).dailyCalendarPosition;
 let response='active',requests=[],pdfRequests=0,hold=null;
 api.state.publicDaily=async(body,headers)=>{
  assert.equal(headers.authorization,undefined);assert.equal(headers.cookie,undefined);requests.push(body);
  const {p_kind:kind,p_lang:language,p_date:date}=body,anchor=kind==='faith'?'2027-01-01':null,pos=position(kind,date,anchor);
  if(response==='missing')return {status:404,json:{code:'PGRST202',message:'Could not find function nh7_public_daily_v583 in schema cache'}};
  if(response==='hold'&&hold)await hold;
  if(language!=='fa'||response==='withdrawn')return {json:{contract:583,kind,language,date,status:'unconfigured'}};
  if(!pos)return {json:{contract:583,kind,language,date,anchor,status:'not_started'}};
  const {file,...meta}=source(kind,pos.day);if(response==='bad_hash')meta.sha='f'.repeat(64);
  return {json:{contract:583,kind,language,date,anchor,status:'ready',version:'00000000-0000-4000-8000-000000000001',position:pos,width_mpt:595320,height_mpt:841920,...meta}};
 };
 await c.route('https://omideno7church.com/assets/daily/**',async r=>{
  const u=new URL(r.request().url()),k=u.pathname.split('/')[3],s=source(k,1);pdfRequests++;assert.equal(r.request().headers().authorization,undefined);
  assert.equal(u.pathname,'/assets/daily/'+k+'/fa/'+(response==='bad_hash'?'f'.repeat(64):s.sha)+'/source.pdf');
  return actual?r.fulfill({path:s.file,contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':base,'Content-Length':String(s.bytes)}}):r.fulfill({status:404});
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
 console.log('PASS daily actual app route: dates/faith cycle/leap, legacy locale, withdrawal no stale, explicit load and cleanup'+(actual?', actual original PDF crop renderer and reused transfer':'; trusted vendor absent fails closed'));
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
