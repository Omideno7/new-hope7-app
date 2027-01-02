/* Exercise the shipped app entry in Web, simulated Capacitor iOS/Android and Cordova. No live provider. */
const assert=require('node:assert/strict'),{chromium}=require('playwright'),f=require('./fixtures/wave6-user.cjs');
const base=process.argv[2]||'http://127.0.0.1:8878';assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});try{
 for(const platform of ['web','android','ios','platform-only','cordova']){
  const ctx=await browser.newContext({serviceWorkers:'block'});try{
   await f.seed(ctx);await ctx.addInitScript(platform=>{
    const registrations=[],updates=[];window.__nativeStartup585={registrations,updates,webLoads:0,webInits:0,initialURL:location.href};
    const fake={register:async(...a)=>{registrations.push(a[0]);return{update:async()=>updates.push(1)}},addEventListener:()=>{},ready:new Promise(()=>{}),controller:null};
    Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:fake});
    if(platform==='android'||platform==='ios')window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>platform,Plugins:{}};
    if(platform==='platform-only')window.Capacitor={getPlatform:()=> 'ios',Plugins:{}};
    if(platform==='cordova')window.cordova={platformId:'android'};
   },platform);
   await f.intercept(ctx,base);let cdn=0;
   await ctx.route('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js',r=>{cdn++;return r.fulfill({contentType:'text/javascript',body:"window.__nativeStartup585.webLoads++; const queued=window.OneSignalDeferred||[]; Promise.resolve(queued[0]?.({init:async()=>{window.__nativeStartup585.webInits++}}));"})});
   const p=await ctx.newPage();if(platform==='ios'){
    await p.goto(base+'/app-v239.html?test585=one#retained');await p.waitForFunction(()=>window.NH7_NAVIGATE&&window.NH7_MEDIA_PLAYER_V500);assert.equal(await p.evaluate(()=>window.__nativeStartup585.initialURL),base+'/index.html?test585=one#retained');
   }else await f.ready(p,base);
   if(platform==='web')await p.waitForFunction(()=>window.__nativeStartup585.webLoads===1&&window.__nativeStartup585.webInits===1);
   // Let the 250 ms background worker and pageshow/online registration run; native must schedule none.
   await p.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('online'))});await p.waitForTimeout(1450);
   const result=await p.evaluate(()=>({native:window.NH7IsNativePlatform585(),...window.__nativeStartup585}));
   if(platform==='web'){assert.equal(cdn,1);assert.equal(result.webLoads,1);assert.equal(result.webInits,1);assert.ok(result.registrations.length>=1);assert.equal(result.native,false);}
   else{assert.equal(cdn,0,platform);assert.equal(result.webLoads,0);assert.equal(result.webInits,0);assert.deepEqual(result.registrations,[]);assert.deepEqual(result.updates,[]);assert.equal(result.native,true);}
  }finally{await ctx.close()}}
 console.log('PASS actual app entry: Web OneSignal exactly once and Web worker registration retained; simulated Capacitor Android/iOS, platform-only detection and Cordova skip Web CDN/init and all worker registration, native legacy entry opens bundled index; no real push requests or physical device claim.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
