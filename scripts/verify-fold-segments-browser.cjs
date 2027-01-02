/* Actual player, simulated geometry only; never a hardware claim. */
const assert=require('node:assert/strict'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878';assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const rect=(x,y,width,height)=>({x,y,width,height});
const tabletop=[rect(0,0,720,440),rect(0,460,720,440)];
const book=[rect(0,0,350,900),rect(370,0,350,900)];
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});try{
 for(const platform of ['web','android','ios'])for(const l of ['fa','en','hr']){
 const ctx=await browser.newContext({viewport:{width:720,height:900},serviceWorkers:'block',reducedMotion:'reduce'});ctx.setDefaultTimeout(15000);await f.seed(ctx);
 await ctx.addInitScript(platform=>{
  if(platform!=='web')window.Capacitor={getPlatform:()=>platform,isNativePlatform:()=>true};
  let segments=[],keyboard=0;
  Object.defineProperty(window,'viewport',{value:{get segments(){return segments}}});
  Object.defineProperty(visualViewport,'height',{get:()=>keyboard||innerHeight});
  window.__foldSet=(rows,h=0)=>{segments=rows;keyboard=h;visualViewport.dispatchEvent(new Event('resize'))};
 },platform);
 const api=await f.intercept(ctx,base),p=await ctx.newPage();await p.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(p,base,{waitForOpening:true});
  await p.selectOption('#langSelect',l);await p.evaluate(()=>NH7_NAVIGATE('audio'));
  await p.locator('[data-sermon-card] strong').first().click();await p.waitForFunction(()=>NH7_AUDIO_CLASSIC_V400.getState().audio?.src.includes('fixture.wav'));
  await p.locator('.nh7p500 [data-expand]').click();await p.waitForSelector('[data-full]:not([hidden])');
  await p.evaluate(()=>{window.__engine=NH7_AUDIO_CLASSIC_V400.getState().audio;__engine.pause();__engine.currentTime=37;__engine.playbackRate=1.25});
  const set=async(rows,mode,h=0)=>{await p.evaluate(({rows,h})=>__foldSet(rows,h),{rows,h});await p.waitForFunction(mode=>(document.documentElement.dataset.nh7FoldPlayer||'')===mode,mode)};
  const box=sel=>p.locator(sel).boundingBox(),within=(r,y,bottom)=>assert.ok(r.y>=y-1&&r.y+r.height<=bottom+1,JSON.stringify(r));
  const engine=()=>p.evaluate(()=>NH7_AUDIO_CLASSIC_V400.getState().audio===__engine&&__engine.currentTime===37&&__engine.playbackRate===1.25&&__engine.paused);
  await set(tabletop.slice().reverse(),'tabletop');within(await box('.nh7p500-cover'),0,440);within(await box('.nh7p500-meta'),0,440);within(await box('.nh7p500-main'),460,900);
  assert.equal(await p.locator('.nh7p500-full [data-play]').count(),1);
  for(const s of ['.nh7p500-head button','.nh7p500-main button','.nh7p500-tools button','.nh7p500-social button'])for(const control of await p.locator(s).all()){const b=await control.boundingBox();assert.ok(b.width>=44&&b.height>=44,'Fold touch target '+s+' '+JSON.stringify(b))}
  const control= p.locator('.nh7p500-full [data-p500-bible]');await control.click();await p.waitForSelector('#nh7QuickBible454');assert.ok(await p.locator('#nh7QuickBible454').evaluate(e=>e.closest('.nh7p500-fold-controls')!==null));
  await p.locator('[data-quick-close454]').first().click();
  await p.locator('[data-note]').click();const input=p.locator('[data-note-input]');await input.fill(l==='fa'?'نمونه یادداشت':'Fold fixture note');await input.focus();await input.evaluate(e=>{e.setSelectionRange(2,5);window.__foldInput=e});await p.waitForTimeout(1800);
  // Capture before resize: no new remote calls or engine, text, history or editor replacement.
  const calls=api.calls.length,prior=await p.evaluate(()=>({history:JSON.stringify(history.state),value:__foldInput.value,start:__foldInput.selectionStart,end:__foldInput.selectionEnd}));
  await set(tabletop,'single',410);within(await box('.nh7p500-full'),0,410);
  assert.ok(await input.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=-1&&r.bottom<=411}));
  await set(tabletop,'tabletop');assert.ok(await engine());
  assert.deepEqual(await p.evaluate(()=>({history:JSON.stringify(history.state),value:__foldInput.value,start:__foldInput.selectionStart,end:__foldInput.selectionEnd})),prior);
  assert.ok(await p.evaluate(()=>__foldInput===document.activeElement&&__foldInput===document.querySelector('[data-note-input]')));
  await set(book,'single');const pane=await box('.nh7p500-full');assert.equal(pane.x,l==='fa'?370:0);assert.equal(pane.width,350);
  await set([rect(0,0,720,500),rect(0,460,720,440)],''); // overlap
  await set([rect(0,0,719,440),rect(0,460,720,500)],''); // stale viewport/rotation
  await set([rect(0,0,720,440),rect(0,460,720,440),rect(0,0,1,1)],''); // unsupported topology
  await set([rect(0,0,720,440),rect(0,460,720,440)],'tabletop');
  await set([],'');assert.ok(await engine());assert.equal(api.calls.length,calls,'posture and keyboard transitions must not call services '+JSON.stringify(api.calls.slice(calls)));
  assert.equal(await input.inputValue(),prior.value);await p.locator('[data-note-close]').click();await p.locator('[data-full] [data-close]').click();
 await ctx.close();console.log('PASS '+platform+' '+l+': hinge exclusion, Quick Bible, keyboard, same engine/editor, RTL pane, malformed fallback, no requests');
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
