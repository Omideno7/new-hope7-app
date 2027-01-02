/* Canonical list reachability on iPad/fold-sized screens; synthetic data, no production requests. */
const assert=require('node:assert/strict'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878';assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const id=n=>'12345678-1234-4234-8234-'+String(n).padStart(12,'0'),ca=id(998),cb=id(999);
const name={fa:['دسته اول','دسته دوم'],en:['First category','Second category'],hr:['Prva kategorija','Druga kategorija']};
const title=(l,i)=>({fa:'پیام آزمایشی '+i,en:'Fixture message '+i,hr:'Pokusna poruka '+i}[l]);
const rows=Array.from({length:25},(_,i)=>({id:id(i+1),category_id:i<13?ca:cb,title_fa:title('fa',i+1),title_en:title('en',i+1),title_hr:title('hr',i+1),audio_url:base+'/fixture.wav',is_published:true}));
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});let cases=0;try{
for(const platform of ['web','ios','android'])for(const mode of ['legacy','public']){
 const c=await browser.newContext({viewport:{width:820,height:1180},serviceWorkers:'block',reducedMotion:'reduce'});c.setDefaultTimeout(15000);await f.seed(c);
 if(platform!=='web')await c.addInitScript(platform=>{window.Capacitor={getPlatform:()=>platform,isNativePlatform:()=>true}},platform);
 const api=await f.intercept(c,base);
 api.state.delay=async({name:n,data})=>{if(n==='sermons')data.splice(0,data.length,...rows);if(n==='sermon_categories')data.push(...[ca,cb].map((id,i)=>({id,name_fa:name.fa[i],name_en:name.en[i],name_hr:name.hr[i]})))};
 if(mode==='public')api.state.publicSermons=async(body)=>{const l=body.p_language;return{json:{contract:581,language:l,items:rows.filter(r=>!body.p_category||r.category_id===body.p_category).map(r=>({id:r.id,audio_language:l,category_id:r.category_id,category_name:name[l][r.category_id===ca?0:1],title:r['title_'+l],description:'Fixture',duration_seconds:60,published_at:'2026-12-31T12:00:00Z',sort_order:100,cover_url:null})),categories:[{id:ca,name:name[l][0]},{id:cb,name:name[l][1]}],next_cursor:null}}};
 // Opening message is asynchronous; test the ordinary acknowledged state,
 // including delayed initial JSON. Never bypass or hide the actual dialog.
 await c.route('**/data/app/opening_messages_365.json',async route=>{await new Promise(resolve=>setTimeout(resolve,350));await route.continue()});
 const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(p,base,{waitForOpening:true});
 const list=mode==='legacy'?'.nh7-adaptive570-main .sermon-list':'.nh7-public581-list',cats=mode==='legacy'?'.nh7-adaptive570-sidebar':'.nh7-public581-categories';
 for(const l of ['fa','en','hr']){
  await p.setViewportSize({width:820,height:1180});await p.selectOption('#langSelect',l);await p.evaluate(()=>NH7_NAVIGATE('audio'));
  await p.waitForFunction(s=>document.querySelectorAll(s+' [data-sermon-card]').length===25,list);
  await p.waitForSelector(cats);assert.equal(await p.locator(cats+' button').count(),3,'Only category controls, not recordings, belong in the sidebar');
  const a=await p.locator(cats).boundingBox(),b=await p.locator(list).boundingBox();assert.ok(l==='fa'?a.x>b.x:b.x>a.x,'Correct logical side in '+l);
  assert.equal(await p.locator(list).isVisible(),true);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const last=p.locator(list+' [data-sermon-card]').last();await last.scrollIntoViewIfNeeded();
  assert.ok(await last.evaluate(e=>{const b=e.getBoundingClientRect(),v=document.getElementById('view').getBoundingClientRect();return b.bottom<=Math.min(innerHeight,v.bottom)+1&&b.top>=Math.max(0,v.top)-1}),'Last canonical row in visible scrollport');
  if(mode==='legacy'){
   // An unrelated content update must not rebuild category clones; replacing a
   // canonical chip with identical markup must refresh the captured reference.
   await p.evaluate(()=>{window.__wideCategoryButton=document.querySelector('.nh7-adaptive570-sidebar button');const marker=document.createElement('span');marker.hidden=true;document.querySelector('.nh7-adaptive570-main').append(marker);marker.remove()});
   await p.waitForTimeout(100);assert.ok(await p.evaluate(()=>__wideCategoryButton===document.querySelector('.nh7-adaptive570-sidebar button')));
   await p.evaluate(()=>{const chip=document.querySelector('.nh7al500-chips button:last-child');chip.replaceWith(chip.cloneNode(true))});
   await p.waitForFunction(()=>__wideCategoryButton!==document.querySelector('.nh7-adaptive570-sidebar button'));
   const more=last.locator('[data-al-more]');await more.click();const btn=last.locator('[data-sermon-play]');assert.ok(await btn.isVisible());await btn.scrollIntoViewIfNeeded();
   const target=await btn.evaluate(e=>{const b=e.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return{ok:hit===e||e.contains(hit),width:b.width,height:b.height,hit:hit?.id||hit?.className||null}});
   assert.ok(target.ok,'Last-row controls not clipped: '+JSON.stringify({platform,l,target}));
   assert.ok(target.width>=44&&target.height>=44,'Last-row action touch target: '+JSON.stringify(target));
   await last.locator('[data-al-more]').click();
  }
  await p.locator(cats+' button').filter({hasText:name[l][1]}).click();await p.waitForFunction(s=>document.querySelectorAll(s+' [data-sermon-card]').length===12,list);assert.equal(await p.locator(list+' [data-sermon-card]').first().getAttribute('data-sermon-card'),id(14));
  // Back to phone: no duplicate sidebar, all remaining canonical cards stay accessible.
  await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>!document.querySelector('.nh7-adaptive570-sidebar'));const phoneList=mode==='legacy'?'.sermon-list':list;assert.equal(await p.locator(phoneList+' [data-sermon-card]').count(),12);
  await p.locator(phoneList+' [data-sermon-card]').last().scrollIntoViewIfNeeded();assert.ok(await p.locator(phoneList+' [data-sermon-card]').last().isVisible());
  cases++;
 }
 assert.equal(api.calls.filter(c=>c.name==='nh7-public-sermon-sign-v581').length,0,'Browsing never signs/plays');await c.close();
}
console.log('PASS '+cases+' wide/phone audio locale/platform/catalog cases: categories separate, all rows and last controls accessible, filter correct, no signing; simulated geometry only.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
