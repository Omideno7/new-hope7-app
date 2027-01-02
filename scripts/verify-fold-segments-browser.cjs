/* Actual player, simulated geometry only; never a hardware claim. */
const assert=require('node:assert/strict'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878';assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
const rect=(x,y,width,height)=>({x,y,width,height});
const tabletop=[rect(0,0,720,440),rect(0,460,720,440)];
const book=[rect(0,0,350,900),rect(370,0,350,900)];
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});try{
 for(const platform of ['web','android','ios'])for(const l of ['fa','en','hr']){
 const ctx=await browser.newContext({viewport:{width:720,height:900},deviceScaleFactor:platform==='android'?2:1,serviceWorkers:'block',reducedMotion:'reduce'});ctx.setDefaultTimeout(15000);await f.seed(ctx);
 await ctx.addInitScript(platform=>{
  if(platform!=='web')window.Capacitor={getPlatform:()=>platform,isNativePlatform:()=>true};
  if(platform==='android'){
   const calls={listen:0,read:0};let receiver;
   Capacitor.isPluginAvailable=name=>name==='NH7FoldLayout';
   Capacitor.Plugins={NH7FoldLayout:{addListener:async(name,cb)=>{if(name!=='layoutChanged')throw Error('wrong event');calls.listen++;receiver=cb;return {remove:async()=>{}}},getLayout:()=>{calls.read++;return new Promise(resolve=>window.__nativeResolve=resolve)}}};
   window.__nativeCalls=calls;window.__nativeEmit=data=>receiver(data);
  }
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
  await set([],'');
  if(platform==='android'){
   const native=(revision,rows,w=1440,h=1800)=>({revision,known:true,width:w,height:h,segments:rows.map(r=>({x:r.x*2,y:r.y*2,width:r.width*2,height:r.height*2}))});
   const emit=async(data,mode)=>{await p.evaluate(data=>__nativeEmit(data),data);await p.waitForFunction(mode=>(document.documentElement.dataset.nh7FoldPlayer||'')===mode,mode)};
   await p.waitForFunction(()=>typeof __nativeResolve==='function');
   await emit(native(2,tabletop),'tabletop');within(await box('.nh7p500-fold-controls'),460,900);await p.locator('.nh7p500-main').evaluate(e=>e.scrollIntoView({block:'nearest'}));within(await box('.nh7p500-main'),460,900);
   await p.evaluate(data=>__nativeResolve(data),native(1,[]));await p.waitForTimeout(100);assert.equal(await p.locator('html').getAttribute('data-nh7-fold-player'),'tabletop','older initial read must not undo new event');
   await emit(native(3,book),'single');assert.equal((await box('.nh7p500-full')).x,l==='fa'?370:0);
   await emit(native(4,tabletop,1400,1800),''); // stale width or invalid rectangle
   await emit(native(5,tabletop),'tabletop');await set([],'single',410);within(await box('.nh7p500-full'),0,410);await set([],'tabletop');
   await emit(native(6,[]),''); // flat native result is authoritative over stale browser geometry
   await set(tabletop,'');
   await emit(native(7,tabletop,1440,1900),'tabletop'); // stale height uses real browser fallback
   await set([],'');
   await emit({revision:8,known:true,width:1440,height:1800,segments:[{x:0,y:0,width:1440,height:1800}]},'');
   await emit(native(9,tabletop),'tabletop');await p.setViewportSize({width:900,height:720});await p.waitForFunction(()=>!document.documentElement.dataset.nh7FoldPlayer);
   await emit(native(10,[rect(0,0,440,720),rect(460,0,440,720)],1800,1440),'single');
   await p.setViewportSize({width:720,height:900});await p.waitForFunction(()=>!document.documentElement.dataset.nh7FoldPlayer);await emit(native(11,[]),'');await set(tabletop,'');await emit({...native(12,[]),known:false},'tabletop');await set([],'');
   assert.deepEqual(await p.evaluate(()=>__nativeCalls),{listen:1,read:1},'no extra listeners or native reads');
   assert.deepEqual(await p.evaluate(()=>({history:JSON.stringify(history.state),value:__foldInput.value,start:__foldInput.selectionStart,end:__foldInput.selectionEnd})),prior);
   assert.ok(await p.evaluate(()=>__foldInput===document.activeElement&&__foldInput===document.querySelector('[data-note-input]')));
  }
  assert.ok(await engine());assert.equal(api.calls.length,calls,'posture and keyboard transitions must not call services '+JSON.stringify(api.calls.slice(calls)));
  assert.equal(await input.inputValue(),prior.value);await p.locator('[data-note-close]').click();await p.locator('[data-full] [data-close]').click();
 await ctx.close();console.log('PASS '+platform+' '+l+': hinge exclusion, Quick Bible, keyboard, same engine/editor, RTL pane, malformed fallback, no requests');
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
