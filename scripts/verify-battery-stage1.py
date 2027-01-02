"""Independent, exact current Stage 1 scope + behavior; no bypass of historical guards."""
from pathlib import Path
import subprocess,hashlib
from battery_stage1_accepted_source import BASE,RUNTIME,READER,EXISTING,NEW,ADAPTIVE_UI,ADAPTIVE_CHECK,FOLD_UI,DATE_FIXTURES,SCHOOL_UI,PUBLIC_UI,EXAM_TEMPLATE_RETIREMENT,NATIVE_STARTUP,RETRY_REVIEW,LIBRARY_ACL,SERMON_REVIEW,MAGAZINE_REVIEW,DAILY_REVIEW,before_battery,battery_paths
paths=set(subprocess.check_output(['git','diff','--name-only',BASE]).decode().splitlines())|set(subprocess.check_output(['git','ls-files','--others','--exclude-standard']).decode().splitlines())
assert paths==battery_paths(),paths^battery_paths()
def exact(p,pairs):
 s=before_battery(p).decode()
 for a,b in pairs:
  assert s.count(a)==1,(p,a)
  s=s.replace(a,b)
 assert Path(p).read_text()==s,'Unexpected change: '+p
exact(RUNTIME,[
 ("box.innerHTML=item(r.length", "const markup=item(r.length"),
 ("L('یک نشانه ! @ #','One symbol ! @ #','Jedan simbol ! @ #'))}", "L('یک نشانه ! @ #','One symbol ! @ #','Jedan simbol ! @ #'));if(box.innerHTML!==markup)box.innerHTML=markup}"),
 ("hint.textContent=security.message('phone',language());", "const phoneHelp=security.message('phone',language());if(hint.textContent!==phoneHelp)hint.textContent=phoneHelp;"),
 ("submit.textContent=L('ارسال درخواست کامل','Submit complete request','Pošalji potpuni zahtjev')", "const submitCopy=L('ارسال درخواست کامل','Submit complete request','Pošalji potpuni zahtjev');if(submit.textContent!==submitCopy)submit.textContent=submitCopy"),
 ("function patch(){decorateForm();patchAccount();checkSchoolCompletion()}", "function patch(){if(document.hidden)return;decorateForm();patchAccount();checkSchoolCompletion()}"),
 ("function schedule(){clearTimeout(patchTimer);patchTimer=setTimeout(patch,35)}", "function schedule(){if(document.hidden)return;clearTimeout(patchTimer);patchTimer=setTimeout(patch,35)}"),
 ("setInterval(patch,1800);setTimeout(patch,120);", "if(window.NH7PerformanceWave1?.visibleLoop)window.NH7PerformanceWave1.visibleLoop(patch,1800);else setInterval(patch,1800);setTimeout(patch,120);")
])
# The frozen Batch4 guard is retained; only the scope projection and new independent test are added.
p='scripts/batch4_accepted_source.py';s=before_battery(p).decode().replace('from functools import lru_cache','from functools import lru_cache\nif __package__:\n from .battery_stage1_accepted_source import prior_battery_bytes,battery_paths,RETRY_REVIEW,LIBRARY_ACL,SERMON_REVIEW,MAGAZINE_REVIEW,DAILY_REVIEW\nelse:\n from battery_stage1_accepted_source import prior_battery_bytes,battery_paths,RETRY_REVIEW,LIBRARY_ACL,SERMON_REVIEW,MAGAZINE_REVIEW,DAILY_REVIEW').replace('Path(p).read_bytes()','prior_battery_bytes(p)').replace("return set(verify4()['approved_paths'])","return set(verify4()['approved_paths'])|battery_paths()").replace("p.startswith(('js/','css/','supabase/'))}","p.startswith(('js/','css/','supabase/'))}|{RETRY_REVIEW,LIBRARY_ACL}|SERMON_REVIEW|MAGAZINE_REVIEW|DAILY_REVIEW|{'js/nh7-daily-source-reader-v583.mjs'}");assert Path(p).read_text()==s
exact('scripts/verify-batch4-safety.py',[
 ('m=verify4();changed=',"from battery_stage1_accepted_source import battery_paths,prior_battery_bytes\nsubprocess.run(['python3','scripts/verify-battery-stage1.py'],check=True)\nm=verify4();changed="),
 ("assert changed==set(m['approved_paths']),changed^set(m['approved_paths'])","changed-=battery_paths()-set(m['approved_paths'])\nassert changed==set(m['approved_paths']),changed^set(m['approved_paths'])"),
 ("functions(Path('js/app.js').read_text())","functions(prior_battery_bytes('js/app.js').decode())"),
 ('assert Path(p).read_text()==x\n# This one stale','x=x.replace("assert Path(\'scripts/school_accepted_source_v580.py\').read_text()==x",\'x=x.replace(\\\'from pathlib import Path\\\',\\\'from pathlib import Path\\\\nfrom battery_stage1_accepted_source import PUBLIC_UI,EXAM_TEMPLATE_RETIREMENT,FOLD_UI,prior_battery_bytes\\\').replace("return names-(EXISTING|NEW_RUNTIME|NEW_BACKEND|BATCH3A_EXISTING|batch3a_additions()|set(contract3b()[\\\'files\\\']))","return names-(EXISTING|NEW_RUNTIME|NEW_BACKEND|BATCH3A_EXISTING|batch3a_additions()|set(contract3b()[\\\'files\\\']))-{p for p in names&(PUBLIC_UI|EXAM_TEMPLATE_RETIREMENT|FOLD_UI) if prior_battery_bytes(p)==subprocess.check_output([\\\'git\\\',\\\'show\\\',base+\\\':\\\'+p])}")\\nassert Path(\\\'scripts/school_accepted_source_v580.py\\\').read_text()==x\')\nx=x.replace("Path(\'admin.html\').read_text()","prior_batch4_bytes(\'admin.html\').decode()")\nassert Path(p).read_text()==x\n# This one stale')
])
assert DATE_FIXTURES=={'scripts/verify-batch1-browser.cjs','scripts/verify-batch2-browser.cjs','scripts/fixtures/wave6-user.cjs','scripts/verify-batch3b-browser.cjs','scripts/verify-performance-wave1-browser.cjs','scripts/verify-local-first-wave2-browser.cjs','scripts/verify-sermon-note-direction.cjs','scripts/verify-user-writing-direction.cjs','scripts/verify-profile-search-inbox-qa.cjs','scripts/fixtures/wave3-admin.cjs'}
assert PUBLIC_UI=={'js/app.js','js/nh7-access-bootstrap-v230.js','js/nh7-audio-classic-v484.js','js/nh7-global-search-direct-v562.js','js/nh7-protected-audio-gate-v316.js','js/nh7-sermon-social-v443.js','js/nh7-admin-sermon-integrity-v421.js','js/nh7-admin-storage-orphan-guard-v510.js','js/nh7-admin-connect-batch3b.js','js/nh7-admin-ui-stability-v439.js','sw-release-core-v403.js','js/nh7-notification-contract-wave4.js','js/nh7-notification-intents-wave4.js'}
assert EXAM_TEMPLATE_RETIREMENT=={'js/nh7-offline-data-v422.js', 'data/school/foundation_exam_50_trilingual.json', 'js/nh7-offline-data-v329.js', 'admin-cover-test-v538.html', 'sw-offline-v328.js', 'sw-offline-v329.js', 'admin.html'}
assert NATIVE_STARTUP=={'app-v239.html', 'js/nh7-auto-update-v335.js', 'docs/RELEASE_PROVENANCE.md', 'index.html'}
assert ADAPTIVE_UI=={'js/nh7-adaptive-layout-v570.js','css/nh7-platform-wave7.css'}
assert ADAPTIVE_CHECK=='scripts/verify-responsive-v570.mjs'
assert FOLD_UI=={'js/nh7-platform-wave7.js','js/nh7-media-player-v500.js','js/nh7-audio-quick-bible-v454.js'}
assert EXISTING=={ADAPTIVE_CHECK}|ADAPTIVE_UI|FOLD_UI|DATE_FIXTURES|SCHOOL_UI|PUBLIC_UI|EXAM_TEMPLATE_RETIREMENT|NATIVE_STARTUP|{RUNTIME,READER,'scripts/verify-wave66-postgres.cjs','docs/RELEASE_ROADMAP_2026_2027_FA.md','scripts/batch4_accepted_source.py','scripts/verify-batch4-safety.py','scripts/school_accepted_source_v580.py','scripts/verify-batch3b-safety.py','scripts/verify-wave8-safety.py'}
assert NEW=={'native/review/android-fold/NH7FoldLayoutPlugin.java','scripts/verify-wide-audio-browser.cjs','scripts/verify-fold-segments-browser.cjs','scripts/battery_stage1_accepted_source.py','scripts/verify-battery-stage1.cjs','scripts/verify-battery-stage1.py','scripts/verify-battery-reader.cjs','scripts/build-school-retry-policy.py','scripts/verify-school-retry-policy.cjs','supabase/review/school-progression-v580/retry-policy.sql',LIBRARY_ACL,'scripts/verify-school-assessment-restart.cjs','scripts/fixtures/school-legacy-live-v581.json','scripts/verify-public-sermon-review.cjs','scripts/verify-public-sermon-browser.cjs','scripts/verify-public-sermon-admin-browser.cjs','scripts/verify-magazine-browser.cjs','scripts/verify-magazine-review.cjs','scripts/verify-magazine-admin-browser.cjs','scripts/verify-daily-calendar-review.cjs','js/nh7-daily-source-reader-v583.mjs','scripts/prepare-daily-pdf-vendor.py','scripts/verify-daily-reader-browser.cjs'}|{'scripts/verify-native-startup-browser.cjs', 'scripts/native-qa-public-files-v585.json', 'scripts/build-isolated-android-qa.py', 'scripts/prepare-native-qa-payload.py'}|SERMON_REVIEW|MAGAZINE_REVIEW|DAILY_REVIEW
# Second narrow performance delta: retain all authority, openBook and server checks.
exact(READER,[
 ('  catalogBusy=true;\n  try{','  catalogBusy=true;lastCatalog=Date.now();\n  try{'),
 ("      fileButton.textContent='📄 '+L('فایل اصلی','Original file','Izvorna datoteka');","      const fileCopy='📄 '+L('فایل اصلی','Original file','Izvorna datoteka');\n      if(fileButton.textContent!==fileCopy)fileButton.textContent=fileCopy;"),
 ("const observer=new MutationObserver(()=>{if(document.querySelector('[data-library-open]'))loadCatalog();decorate()});\nobserver.observe(document.documentElement,{childList:true,subtree:true});\nsetInterval(()=>{if(document.querySelector('[data-library-open]'))loadCatalog();decorate()},4000);", "function scanLibrary(){\n  if(document.hidden||!document.querySelector('[data-library-open]'))return;\n  loadCatalog();decorate();\n}\nconst observer=new MutationObserver(scanLibrary);\nobserver.observe(document.documentElement,{childList:true,subtree:true});\nif(window.NH7PerformanceWave1?.visibleLoop)window.NH7PerformanceWave1.visibleLoop(scanLibrary,4000);else setInterval(scanLibrary,4000);")
])
subprocess.run(['node','--check',READER],check=True)
subprocess.run(['node','scripts/verify-battery-reader.cjs'],check=True)
subprocess.run(['node','--check',RUNTIME],check=True)
subprocess.run(['node','scripts/verify-battery-stage1.cjs'],check=True)
assert RETRY_REVIEW=='supabase/review/school-progression-v580/retry-policy.sql'
assert {x for x in paths if x.startswith('supabase/')}=={RETRY_REVIEW,LIBRARY_ACL}|SERMON_REVIEW|MAGAZINE_REVIEW|DAILY_REVIEW
subprocess.run(['python3','scripts/build-school-retry-policy.py','--check'],check=True)
subprocess.run(['node','scripts/verify-school-retry-policy.cjs'],check=True)
print('PASS exact Stage 1 UI/polling scope plus independently verified review-only School retry policy; no existing backend, migration, data or worker changes.')

# Unrelated navigation and password fixtures must not depend on today's feast.
# Fixed Date leaves real timers/events and every existing assertion intact.
# The separate Batch3B Christmas/neutral-date assertions are retained and January 1 is explicitly exercised.
exact('scripts/verify-batch1-browser.cjs',[
 ("p.on('dialog',d=>d.accept());await f.ready(p,base);","p.on('dialog',d=>d.accept());await p.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(p,base);"),
 ("const ep=await ec.newPage();await f.ready(ep,base);","const ep=await ec.newPage();await ep.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(ep,base);")
])
exact('scripts/verify-batch2-browser.cjs',[
 ("const title=await p.locator('[data-sermon-card] strong').first().textContent();await p.locator('.nh7-adaptive570-sidebar button').filter({hasText:title}).click();await p.waitForFunction(()=>NH7_AUDIO_CLASSIC_V400.getState().audio?.src.includes('fixture.wav'));await p.waitForSelector('[data-full]:not([hidden])');","await p.locator('.nh7-adaptive570-main [data-sermon-card] strong').first().click();await p.waitForFunction(()=>NH7_AUDIO_CLASSIC_V400.getState().audio?.src.includes('fixture.wav'));await p.locator('.nh7p500 [data-expand]').click();await p.waitForSelector('[data-full]:not([hidden])');"),
 ('}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});',"}finally{await browser.close()}})().then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-public-sermon-browser.cjs',base],{stdio:'inherit'})).then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-public-sermon-admin-browser.cjs',base],{stdio:'inherit'})).then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-magazine-browser.cjs',base],{stdio:'inherit'})).then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-magazine-admin-browser.cjs',base],{stdio:'inherit'})).then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-daily-reader-browser.cjs',base],{stdio:'inherit'})).then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-native-startup-browser.cjs',base],{stdio:'inherit'})).then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-wide-audio-browser.cjs',base],{stdio:'inherit'})).then(()=>require('node:child_process').execFileSync(process.execPath,['scripts/verify-fold-segments-browser.cjs',base],{stdio:'inherit'})).catch(e=>{console.error(e);process.exitCode=1});"),
 ("p=await ctx.newPage();await f.ready(p,base);","p=await ctx.newPage();await p.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(p,base,{waitForOpening:true});")
])
for path in DATE_FIXTURES:subprocess.run(['node','--check',path],check=True)
exact('scripts/fixtures/wave6-user.cjs',[("async function ready(page,base){await page.goto(base+'/');await page.waitForFunction(()=>window.NH7_NAVIGATE&&window.NH7_MEDIA_PLAYER_V500);if(await page.locator('#amenButton').isVisible())await page.locator('#amenButton').click()}", "async function ready(page,base,{waitForOpening=false}={}){await page.goto(base+'/');await page.waitForFunction(()=>window.NH7_NAVIGATE&&window.NH7_MEDIA_PLAYER_V500);if(waitForOpening||await page.locator('#amenButton').isVisible()){await page.locator('#amenButton').click();if(waitForOpening)await page.locator('#amenGate').waitFor({state:'hidden'})}}"),("if(u.pathname.includes('/auth/'))data=session(uid||A);","// Old backend fixtures explicitly advertise the new public contract as absent.\nif(name==='nh7_public_sermon_catalog_v581')return route.fulfill(state.publicSermons?await state.publicSermons(body,req.headers()):{status:404,json:{code:'PGRST202',message:'Could not find function nh7_public_sermon_catalog_v581 in schema cache'}});\nif(name==='nh7-public-sermon-sign-v581')return route.fulfill(state.publicSermonSign?await state.publicSermonSign(body,req.headers()):{status:404,json:{code:'not_found'}});\nif(name==='nh7_public_magazines_v582')return route.fulfill(state.publicMagazines?await state.publicMagazines(body,req.headers()):{status:404,json:{code:'PGRST202',message:'Could not find function nh7_public_magazines_v582 in schema cache'}});\nif(name==='nh7_public_daily_v583')return route.fulfill(state.publicDaily?await state.publicDaily(body,req.headers()):{status:404,json:{code:'PGRST202',message:'Could not find function nh7_public_daily_v583 in schema cache'}});\nif(name==='nh7_public_daily_download_v583')return route.fulfill(state.publicDailyDownload?await state.publicDailyDownload(body,req.headers()):{status:404,json:{code:'PGRST202'}});\nif(u.pathname.includes('/auth/'))data=session(uid||A);"),('async function seed(ctx,uid=A){await ctx.addInitScript(({uid,session})=>{', 'async function seed(ctx,uid=A,{feastAcknowledged=true}={}){await ctx.addInitScript(({uid,session,feastAcknowledged,actors})=>{'), ("localStorage.setItem('nh7_lang','en')}window.__hidden=false;", "localStorage.setItem('nh7_lang','en')}\n // General synthetic UI/energy scenarios represent users who have already\n // acknowledged today's optional feast. Keep real clocks, timers and expiry.\n // Dedicated feast tests opt out and exercise the real modal.\n if(feastAcknowledged){const d=new Date(),day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');for(const owner of actors){const key='nh7_feast_seen_v464:'+encodeURIComponent(owner)+':'+day;if(localStorage.getItem(key)!=='1')localStorage.setItem(key,'1')}}\n window.__hidden=false;"), ('},{uid,session:session(uid)})}', "},{uid,session:session(uid),feastAcknowledged,actors:[...new Set([A,B,uid,'guest'])]})}")])
exact('scripts/verify-batch3b-browser.cjs',[('await f.seed(c);await c.addInitScript(uid=>', 'await f.seed(c,f.A,{feastAcknowledged:false});await c.addInitScript(uid=>'), ('assert.ok(!api.calls.some(x=>/calendar|analytics|listening_session/.test(x.name)));await c.close();', "assert.ok(!api.calls.some(x=>/calendar|analytics|listening_session/.test(x.name)));\n// Actual first-of-year modal remains enabled and dismissible (no fixture pre-acknowledgment).\nawait p.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'));await p.evaluate(()=>{NH7_NAVIGATE('home');document.activeElement?.blur();NH7_CELEBRATIONS_V464.run()});await p.waitForSelector('.nh7-celebration-dialog464');assert.equal(await p.evaluate(()=>NH7_CELEBRATIONS_V464.eventFor().id),'holy_name');assert.equal(await p.locator('.nh7-celebration-dialog464 h2').innerText(),await p.evaluate(()=>NH7_CELEBRATIONS_V464.eventFor().title));assert.equal(await p.locator('#appShell').evaluate(e=>e.inert),true);await p.locator('.nh7-celebration-close464').click();assert.equal(await p.locator('#appShell').evaluate(e=>e.inert),false);await p.evaluate(()=>NH7_CELEBRATIONS_V464.run());assert.equal(await p.locator('.nh7-celebration-modal464').count(),0,'January 1 acknowledgment is once per actor/day');await c.close();"),("assert.equal(await ap.locator('[name=title_en]').inputValue(),'Retained after failure');adminFail=false;","assert.equal(await ap.locator('[name=title_en]').inputValue(),'Retained after failure');await ap.evaluate(()=>{document.activeElement?.blur();render()});await ap.waitForSelector('#nh7ConnectAdmin3B [type=submit]');assert.match(await ap.locator('[data-connect-admin-status]').textContent(),/Save not confirmed|ذخیره تأیید نشد|Spremanje nije potvrđeno/,'Failed save remains visible after a global render');assert.equal(await ap.locator('[name=title_en]').inputValue(),'Retained after failure');adminFail=false;"),('let saved=null,adminFail=false;const adminRows=[];','let saved=null,adminFail=false,holdSave=false,saveRelease=null,saveRequests=0;const adminRows=[];'),("if(name==='nh7_connect_admin_save_b3b'){if(adminFail)","if(name==='nh7_connect_admin_save_b3b'){saveRequests++;if(holdSave)await new Promise(resolve=>{saveRelease=resolve});if(adminFail)"),("await ap.evaluate(()=>render());await ap.waitForSelector('#nh7ConnectAdmin3B [type=submit]');","const same=await ap.evaluate(()=>{const target=document.querySelector('#nh7ConnectAdmin3B [type=submit]');document.activeElement?.blur();render();return target===document.querySelector('#nh7ConnectAdmin3B [type=submit]')&&target.isConnected});assert.equal(same,true,'Global render must retain actual submit element between pointerdown and click');await ap.waitForSelector('#nh7ConnectAdmin3B [type=submit]');"),("assert.equal(saved,null);ap.once('dialog',d=>d.accept());await ap.locator('#nh7ConnectAdmin3B [type=submit]').click();await ap.waitForSelector('[data-connect-admin-edit]');assert.equal(saved.active,true);","assert.equal(saved,null);assert.equal(saveRequests,0);holdSave=true;ap.once('dialog',d=>d.accept());const submitButton=ap.locator('#nh7ConnectAdmin3B [type=submit]');await submitButton.scrollIntoViewIfNeeded();const box=await submitButton.boundingBox();await ap.mouse.move(box.x+box.width/2,box.y+box.height/2);await ap.mouse.down();await ap.evaluate(()=>render());await ap.mouse.up();for(let i=0;i<200&&!saveRelease;i++)await new Promise(r=>setTimeout(r,10));assert.ok(saveRelease,'Exactly one confirmed save starts during a global render');assert.equal(saveRequests,1);await ap.evaluate(()=>render());assert.ok(await submitButton.isDisabled(),'Pending save remains locked after render');assert.equal(await ap.locator('[name=title_en]').inputValue(),'Fixture title en');holdSave=false;saveRelease();await ap.waitForSelector('[data-connect-admin-edit]');assert.equal(saved.active,true);assert.equal(await ap.locator('#nh7ConnectAdmin3B [type=submit]').count(),0);"),("await ap.locator('[name=sort_order]').fill('7');ap.once('dialog'","await ap.locator('[name=sort_order]').fill('7');await ap.evaluate(()=>render());assert.equal(await ap.locator('[name=active]').isChecked(),false);assert.equal(await ap.locator('[name=sort_order]').inputValue(),'7');ap.once('dialog'"),('assert.equal(saved.active,true);await ap.evaluate(()=>logout());',"assert.equal(saved.active,true);assert.equal(saveRequests,4,'Cancelled/rendered actions never duplicate a save');await ap.evaluate(()=>logout());")])
print('PASS exact date-only browser-fixture stabilization: all assertions preserved, explicit January 1 calendar coverage added.')

# Independent older full-app harnesses use their own synthetic session setup.
exact('scripts/verify-performance-wave1-browser.cjs',[("  localStorage.setItem('nh7_sermon_note_12345678-1234-4234-8234-123456789abc','Existing note');", "  // The synthetic audio/Library scenario begins after the optional feast is acknowledged.\n  const day=new Date(),date=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');for(const owner of [session.user.id,'guest','other'])localStorage.setItem('nh7_feast_seen_v464:'+encodeURIComponent(owner)+':'+date,'1');\n  localStorage.setItem('nh7_sermon_note_12345678-1234-4234-8234-123456789abc','Existing note');")])
exact('scripts/verify-local-first-wave2-browser.cjs',[("  localStorage.setItem('nh7_sermon_note_12345678-1234-4234-8234-123456789abc','Existing note');", "  // The synthetic audio/Library scenario begins after the optional feast is acknowledged.\n  const day=new Date(),date=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');for(const owner of [session.user.id,'guest','other'])localStorage.setItem('nh7_feast_seen_v464:'+encodeURIComponent(owner)+':'+date,'1');\n  localStorage.setItem('nh7_sermon_note_12345678-1234-4234-8234-123456789abc','Existing note');")])

# Explicit audit of remaining full-app browser fixtures (calendar/birthday tests unaffected).
exact('scripts/verify-sermon-note-direction.cjs',[("          localStorage.setItem('nh7_lang', 'fa');", "          // Unrelated note fixture: today's optional feast has already been acknowledged.\n          const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');for(const owner of ['guest'])localStorage.setItem('nh7_feast_seen_v464:'+encodeURIComponent(owner)+':'+date,'1');\n          localStorage.setItem('nh7_lang', 'fa');")])
exact('scripts/verify-user-writing-direction.cjs',[("await context.addInitScript(() => localStorage.setItem('nh7_lang', 'fa'));", "await context.addInitScript(() => {const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');for(const owner of ['guest'])localStorage.setItem('nh7_feast_seen_v464:'+encodeURIComponent(owner)+':'+date,'1');localStorage.setItem('nh7_lang', 'fa')});")])
exact('scripts/verify-profile-search-inbox-qa.cjs',[('return ctx.pages()[0]||await ctx.newPage();', "await ctx.addInitScript(()=>{const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');for(const owner of ['guest','qa-uid'])localStorage.setItem('nh7_feast_seen_v464:'+encodeURIComponent(owner)+':'+date,'1');});return ctx.pages()[0]||await ctx.newPage();")])
exact('scripts/fixtures/wave3-admin.cjs',[("if(panel){localStorage.setItem('nh7_admin_token',session.access_token);", "if(!panel){const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');for(const owner of [session.user.id,'guest','22345678-1234-4234-8234-123456789abc','32345678-1234-4234-8234-123456789abc'])localStorage.setItem('nh7_feast_seen_v464:'+encodeURIComponent(owner)+':'+date,'1');}if(panel){localStorage.setItem('nh7_admin_token',session.access_token);")])

# Jan 1 narrow Library ACL: preserve the entire original fixture; independent guarded SQL.
p='scripts/verify-wave66-postgres.cjs';src=Path(p).read_text();start=src.index('// BEGIN Jan 1 ACL regression:');end=src.index('// END Jan 1 ACL regression.')+len('// END Jan 1 ACL regression.\n')
assert src[:start]+src[end:]==before_battery(p).decode()
assert hashlib.sha256(src[start:end].encode()).hexdigest()=='84ef2b299bc3d4d92792151c419d0d5c3f4fa413f8aaf5c400dc8d682edc5ed1'
assert LIBRARY_ACL=='supabase/review/wave6_6-live-security/library-readonly-acl.sql'
assert hashlib.sha256(Path(LIBRARY_ACL).read_bytes()).hexdigest()=='b7006fe4e8e1a2a8620d8ad78e293ac1487bee52f4dbd51fe4c9709f301d9011'
subprocess.run(['node','scripts/verify-wave66-postgres.cjs'],check=True)

# Current School assessment UI: exact named changes, existing baseline browser checks retained.
assert SCHOOL_UI=={'js/nh7-school-cycles-v580.js','js/nh7-school-path-v351.js','js/nh7-security-core-v340.js','scripts/verify-school-secure-retry-v580.cjs'}
exact('scripts/verify-school-secure-retry-v580.cjs',[("console.log('PASS actual secure lesson quiz FA/EN/HR:","await require('./verify-school-assessment-restart.cjs')(b);console.log('PASS actual secure lesson quiz FA/EN/HR:")])
school_ui_hashes={
 'js/nh7-school-cycles-v580.js':'4a1a33e847eafb3aa913b7e7be7ec3fed2e3e6fe33ae5d057b4c137d72afaed7',
 'js/nh7-school-path-v351.js':'0cfcdaf4684cb54c8773cbf125b5a5b00f37e3875a9be0da91ed926170d58eab',
 'js/nh7-security-core-v340.js':'582c9e31a4a98b0ecf80e9c0581360cec906600a17edb8fb3ec30794955f6701',
 'scripts/verify-school-assessment-restart.cjs':'6f3e25da33027a342886afdb3d20f1056804184595aab48b43e92e75dbd3af77',
}
for path,digest in school_ui_hashes.items():
 assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==digest,'Unreviewed School UI or assessment fixture change: '+path
 subprocess.run(['node','--check',path],check=True)

# Exact metadata only: ten legacy SQL declarations plus hash/ACL preflight in the review compiler.
assert hashlib.sha256(Path('scripts/fixtures/school-legacy-live-v581.json').read_bytes()).hexdigest()=='0279f9195b204a6aa112cc24371b55a4833aebee928f95dcbe4339acad1821c7'

# Production-approved narrow ACL receipt: exact server statement MD5, no replay path.
acl_source=Path(LIBRARY_ACL).read_text()
activated_sql='BEGIN;\n'+acl_source.split('-- FIXTURE-SQL-BEGIN\n')[1].split('-- FIXTURE-SQL-END')[0]+'COMMIT;\n'
assert hashlib.md5(activated_sql.encode()).hexdigest()=='cfb752d43564da207283fd06c9b8e28e'
assert hashlib.sha256(activated_sql.encode()).hexdigest()=='5052f80873ffdf862589086a8f96957a597b9d3e59885477e219a402e01b0a6f'
assert SERMON_REVIEW=={'supabase/review/sermon-public-v581/index.ts', 'supabase/review/sermon-public-v581/catalog-contract.sql', 'supabase/review/sermon-public-v581/guest-sign.mjs'}
public_sermon_review_hashes={
 'supabase/review/sermon-public-v581/catalog-contract.sql':'b7e90ebbcc7476f1ac2b172da1b49f6befe7704c7c95e40c182f52b20ae2bbf8',
 'supabase/review/sermon-public-v581/guest-sign.mjs':'cd406291f99b31db15e02219897eeaf8822559f3a00d09b72f29b9e210d5b013',
 'supabase/review/sermon-public-v581/index.ts':'40098e5fcb2b119acbb9bb4703d01e9a555f0f6eb7c5defc96e3f979b58fedda',
 'scripts/verify-public-sermon-review.cjs':'9991b64439af1ce0b5100a3fd269b1d578a146146cee810e5730bd2f7a7c93c0',
}
for p,digest in public_sermon_review_hashes.items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==digest,p
subprocess.run(['node','scripts/verify-public-sermon-review.cjs'],check=True)
assert MAGAZINE_REVIEW=={'supabase/review/magazine-public-v582/catalog-contract.sql', 'supabase/review/magazine-public-v582/verify-asset.mjs','supabase/review/magazine-public-v582/verify-gateway.mjs','supabase/review/magazine-public-v582/verify-transport.mjs','supabase/review/magazine-public-v582/inspect-pdf.mjs'}
magazine_review_hashes={'supabase/review/magazine-public-v582/inspect-pdf.mjs': '092008c899425e3b1db9fd2d89fc0ed88c63fd3f63a7e40c497e6269ec9715a7', 'supabase/review/magazine-public-v582/verify-transport.mjs': 'f18cfb92d3a26da876f66bc03f6cbbb2b4a7a405eff493ea4f5cc0359dfefb75', 'supabase/review/magazine-public-v582/verify-gateway.mjs': '6f78cb52ea3b455ada79ba4fb671fa5485e36ae2dc5e6059ca433378c123d1fc', 'supabase/review/magazine-public-v582/catalog-contract.sql': 'd231e5563919f413d46e5b642e93091300896b8065064ce38e88162c5a48e63c', 'supabase/review/magazine-public-v582/verify-asset.mjs': '3318d40bcae15f19bdfa9552e32d7d8ccefe098ad33e2c5130033da62802c860', 'scripts/verify-magazine-review.cjs': '07e6fc3225b602afe374c2b0c2d210f281ec611e105ef79b331c651e15225ca4'}
for p,digest in magazine_review_hashes.items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==digest,p
subprocess.run(['node','scripts/verify-magazine-review.cjs'],check=True)
assert DAILY_REVIEW=={'supabase/review/daily-calendar-v583/catalog-contract.sql', 'supabase/review/daily-calendar-v583/calendar.mjs'}
daily_review_hashes={'scripts/verify-daily-calendar-review.cjs': 'ba48f5fe33ac3b07fd0f37a178dc89feab194bf1b031daaaf4492d66dae6ae0d', 'supabase/review/daily-calendar-v583/calendar.mjs': '1ed2c6c7c3c72914374f520969d70a82e3f34a6614029b8a69cc02faca4cf57c', 'supabase/review/daily-calendar-v583/catalog-contract.sql': '869f4877f69cfd0b2da4959ba0104db5bad2665ad6bc371dbbb269ad6645a5bd'}
for p,digest in daily_review_hashes.items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==digest,p
subprocess.run(['node','scripts/verify-daily-calendar-review.cjs'],check=True)


# Public UI scope and independent browser regression are pinned; legacy guards still run.
exact('js/nh7-admin-ui-stability-v439.js',[('   if(node!==cursor)parent.insertBefore(node,cursor);',"   // The final keyed Church Connect panel can already be in the right place\n   // after transient Workspace siblings. Remove only unmatched preceding siblings\n   // instead of detaching its live form (which cancels an in-progress touch/click).\n   if(node!==cursor&&cursor&&incoming.id==='nh7ConnectAdmin3B'&&!incoming.nextSibling&&node.parentNode===parent){\n     let probe=cursor;while(probe&&probe!==node)probe=probe.nextSibling;\n     if(probe===node){while(cursor!==node){const following=cursor.nextSibling;cursor.remove();cursor=following}}\n   }\n   if(node!==cursor)parent.insertBefore(node,cursor);")])
public_sermon_ui_hashes={
 'js/nh7-notification-intents-wave4.js':'54979c66b6409753e98329e269f1eeaede0e1434807c9ece311672ee3bfa4f1c',
 'js/nh7-notification-contract-wave4.js':'b54446a88b7355a2bc4f4802e899dc0db6a60fff77c0cd1b39499c55daf8e8b2',
 'sw-release-core-v403.js':'b21225be069f170bdaef6cda070c484dac3fd24ec7bdf0e61bdd91b53906fb51',
 'js/nh7-admin-ui-stability-v439.js':'1edc0e3cbb74198f0b51c92b4f569a7bf67b16334376b4f549be4e61ee15780a',
 'js/nh7-admin-connect-batch3b.js':'9ddad5fb962a7ddf0c5433a652e2cd2490c571148cdc5a5be8b5819c329ab770',
 'scripts/verify-magazine-admin-browser.cjs':'112489a01276a961d6aa05f8b43bab1b3e5211b1ea854e6a766c868f145a6c0d',
 'scripts/verify-magazine-browser.cjs':'263371d29de3aed771c6e12f1153b93deb5e8ccb69697db3341f90437a411a31',
 'js/nh7-admin-sermon-integrity-v421.js':'91e6d0c97d9d63b93a11aefa757cc88f3430d917292d7bb38b7ddf4f8e5ca3b2',
 'js/nh7-admin-storage-orphan-guard-v510.js':'417ce44d07bc4d76c7b677c3f9139d6ec5970f6f4ebb0a8984968ddfc1c35039',
 'scripts/verify-public-sermon-admin-browser.cjs':'8a12f26ffa8260a4caf96ee05e5c9865e5b6b699fcb8ddbcab8ad075623a7b95',
 'js/app.js':'bb3d515f4a6f588416296f16225e1e8ca7bda435cc13c17672a7895d0ba47a64',
 'js/nh7-access-bootstrap-v230.js':'2e03fcefd4dbb4f63f1c0c56ec3aeeafc61173474549882e305d456519ab711e',
 'js/nh7-audio-classic-v484.js':'a1423f06da57121965cfc2763780a8cbefb5e9cf1b6df990738150f272cbef59',
 'js/nh7-global-search-direct-v562.js':'2212e170f98d6f904ace0df94d6d8a686a97e109db6be8164f2bed6109518463',
 'js/nh7-protected-audio-gate-v316.js':'479dafc884ea35efa9fca19bd8326085fdedbae7259a4080cbb619bfabc1375f',
 'js/nh7-sermon-social-v443.js':'a453f0cb7c2e3f7c23d2ab17b587c7911e4c6795592e77febb7e65cbda44ac98',
 'scripts/verify-public-sermon-browser.cjs':'29fcecb963248d2290e85b95b1a95b7c2b10bb802dcefb9cb03380df808ccd8e',
}
for p,digest in public_sermon_ui_hashes.items():
 assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==digest,p
 subprocess.run(['node','--check',p],check=True)

for p,digest in {'scripts/school_accepted_source_v580.py': '60ec39349a8db10cb0f1462b516ddadadcdea995cac009e25209be48e33df1f8', 'scripts/verify-batch3b-safety.py': '0d06a999467a3ec5f0ae49e13143a2fa331245112585dd0f253868ec64c6b064'}.items():
 raw=Path(p).read_bytes()
 assert raw.count(b',FOLD_UI,prior_battery_bytes')==1 and raw.count(b'|EXAM_TEMPLATE_RETIREMENT|FOLD_UI)')==1,p
 assert hashlib.sha256(raw.replace(b',FOLD_UI,prior_battery_bytes',b',prior_battery_bytes').replace(b'|EXAM_TEMPLATE_RETIREMENT|FOLD_UI)',b'|EXAM_TEMPLATE_RETIREMENT)')).hexdigest()==digest,p

exact('scripts/verify-wave8-safety.py',[("from pathlib import Path","from pathlib import Path\nfrom battery_stage1_accepted_source import prior_battery_bytes"),("assert Path(path).read_bytes()==subprocess.check_output(['git','show',BASE+':'+path])","assert prior_battery_bytes(path)==subprocess.check_output(['git','show',BASE+':'+path])")])

# Exact daily source reader, packaging and browser regression; no vendor bytes in the source checkout.
for p,digest in {'js/nh7-daily-source-reader-v583.mjs': '5ae7ffe00f3ea20fb9225b14e8b991a6dfc125643d14345872a73011f45d8f5e', 'scripts/prepare-daily-pdf-vendor.py': 'a5cf79a54e97e6a36aca1f0d2752f0cf228247e38bd5d8fb6f2a982958432110', 'scripts/verify-daily-reader-browser.cjs': '22a5c0fb5fda3fe23beb24f9b1c466bee3b512d07f3d4d5959ae6ca943e9b181'}.items():assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==digest,p
subprocess.run(['node','--check','js/nh7-daily-source-reader-v583.mjs'],check=True)

# Retire public legacy answer template without altering the historical source or other user data.
exam_retirement_hashes={'admin-cover-test-v538.html': '73ed4766d9a32c0152223cc8da3ed8786e2a25f76ac6255d6d86dc10291e1388', 'admin.html': 'eea4f5dfeca312b09f31596c314b624bb0253af35159fd8de712415108f1bdc8', 'data/school/foundation_exam_50_trilingual.json': '381870d7bc8eef8fecd4399d6ef2586f2ca5b820f2f1ff48424e2c22f0cea3fd', 'js/nh7-offline-data-v329.js': '70fe56874246abaed31d4d56ff30df8f883f06bcfd83e0f0f9dff893c5182739', 'js/nh7-offline-data-v422.js': '0cf1820332528accf13e4162d7516e67c0dc09013aa25a98ba309cae0fc3a8ab', 'sw-offline-v328.js': '0040c819c1488dd13c1da623fae0511543d9209e76728297ce5ee1a08978170a', 'sw-offline-v329.js': 'efe8c926ae3ff71f815b0120abc5656e741a59ed4e11e826aa1b946b66d209fa'}
assert set(exam_retirement_hashes)==EXAM_TEMPLATE_RETIREMENT
for path,digest in exam_retirement_hashes.items():assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==digest,path
import json
assert json.loads(Path("data/school/foundation_exam_50_trilingual.json").read_text())=={"schema_version":1,"retired":True,"reason":"Private exam templates must be imported by an authorized administrator from a local file."}
for path in ["admin.html","admin-cover-test-v538.html"]:
 s=Path(path).read_text();assert "importFoundationExam" not in s and "importExamFile(this)" in s
for path in ["sw-offline-v329.js","sw-offline-v328.js","sw-release-core-v403.js","js/nh7-offline-data-v422.js","js/nh7-offline-data-v329.js"]:
 s=Path(path).read_text();assert "foundation_exam_50_trilingual" not in s.split("];",1)[0],path
 subprocess.run(["node","--check",path],check=True)
print("PASS exact retired exam template and Admin local import retained; no public answer key or preload, targeted cache path only")

# Native startup and durable isolated packaging: exact named paths, no changes to native authorities.
native_qa_hashes={'app-v239.html': 'abf99f629228c6689c6d121fa556fba2149de303cf060247ce9febbed577fe41', 'index.html': '10ece11de2b7ab3f05d9bab7e3ae870af2f50185117ebc61ef4eed641849d7c7', 'js/nh7-auto-update-v335.js': 'd495b71bdc3aff8c3babda36efb3ea2cb6a484206f05755d1ac1e481715b1b32', 'scripts/build-isolated-android-qa.py': 'e38a72f7d286af915e92748cfbb859d784d506150438b45e1632af25724d987d', 'scripts/native-qa-public-files-v585.json': '6c62df973902d3ef91bde6799eef10f7377106f4d2bb14ef0eeb8e1a7ac79a4c', 'scripts/prepare-native-qa-payload.py': '8a416dfb783ae6cd4a58ba397114bc95d173adf990861af470d3fd4b8f964b16', 'scripts/verify-native-startup-browser.cjs': 'be5197aa6a7ecab668745b323011b5a50cb1c13973430eea9e386347ac32591e'}
for path,digest in native_qa_hashes.items():assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==digest,path
subprocess.run(["python3","scripts/prepare-native-qa-payload.py","--check-list"],check=True)
subprocess.run(["node","--check","scripts/verify-native-startup-browser.cjs"],check=True)
subprocess.run(["node","--check","js/nh7-auto-update-v335.js"],check=True)

# Wide audio layout: exact scoped presentation change and independently executable actual UI regression.
wide_audio_hashes={'js/nh7-adaptive-layout-v570.js': 'da1c4d936191cc56b17f9314674f320bcf00870ee8da474651393713253d2511', 'css/nh7-platform-wave7.css': '84487ff8b98540310b8a2036dfc96c2d8be7a2c3ecfca91bc7adfb5e4688a4bf', 'scripts/verify-wide-audio-browser.cjs': '34ca07372a194cf6d63df890ab554795b6bd4c6add80353efc8d0ae91a857cb6'}
assert set(wide_audio_hashes)==ADAPTIVE_UI|{'scripts/verify-wide-audio-browser.cjs'}
for path,digest in wide_audio_hashes.items():
 raw=Path(path).read_bytes()
 if path=='css/nh7-platform-wave7.css':
  raw=raw.split(b'\n/* Actual viewport segments only.',1)[0]
  old=b'.nh7-adaptive570-main[data-batch2-detail=audio] .sermon-card-actions button{min-height:44px}'
  new=b'.nh7-adaptive570-main[data-batch2-detail=audio] .sermon-card.nh7al500-open .sermon-card-actions button{min-width:44px!important;min-height:44px!important}'
  assert raw.count(new)==1
  raw=raw.replace(new,old)
 assert hashlib.sha256(raw).hexdigest()==digest,path
for path in ['js/nh7-adaptive-layout-v570.js','scripts/verify-wide-audio-browser.cjs']:subprocess.run(['node','--check',path],check=True)

# The historical responsive static gate now verifies the current signature AND source-identity guard.
exact(ADAPTIVE_CHECK,[("has(adaptive,'fresh.dataset.nh7Signature!==old.dataset.nh7Signature','Observer/sidebar signature guard missing');", "has(adaptive,'signature!==old.dataset.nh7Signature','Observer/sidebar signature guard missing');\nhas(adaptive,'sources.some((source,i)=>source!==previous[i])','Observer/sidebar canonical source identity guard missing');\nhas(adaptive,'sidebarSources.get(old)||[]','Observer/sidebar stable source reference guard missing');\nhas(adaptive,'sidebarSources.set(aside,sources)','Observer/sidebar source reference capture missing');")])
subprocess.run(['node',ADAPTIVE_CHECK],check=True)

# Fold segments: independently hash current exact delta; whole engine and Quick Bible behavior remain frozen except presentation wrappers.
fold_hashes={'js/nh7-platform-wave7.js': 'a3809472a873f66a7c1e6f52d93d04d72f5211d9762e03d29c7dee5cdf2d5269', 'js/nh7-media-player-v500.js': '5684b6149d034bf5606946c724bc7065f328b0982c45379aa276b361c62fd0dd', 'js/nh7-audio-quick-bible-v454.js': '6c20fb26b17d3cb52093cf0827a0f48adc1eca4454082ea9797769f12ec65440', 'css/nh7-platform-wave7.css': 'ef9dee51d4797d7490d5a9a86d2e8255ebb624b9080a877718741053f4afe0ab', 'scripts/verify-fold-segments-browser.cjs': 'a882fbcedf2cbb75b0a78ab8ecab1a3c1e198ea1372249a668bb84bc77810d76'}
assert set(fold_hashes)==FOLD_UI|{'css/nh7-platform-wave7.css','scripts/verify-fold-segments-browser.cjs'}
for path,digest in fold_hashes.items():assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==digest,path
exact('js/nh7-media-player-v500.js',[
 ('      <div class="nh7p500-sheet">\n        <header','      <div class="nh7p500-sheet">\n        <div class="nh7p500-fold-art">\n        <header'),
 ('        <div class="nh7p500-social">','        </div>\n        <div class="nh7p500-fold-controls">\n        <div class="nh7p500-social">'),
 ('      </div>\n      <div class="nh7p500-social-overlay"','        </div>\n      </div>\n      <div class="nh7p500-social-overlay"')
])
exact('js/nh7-audio-quick-bible-v454.js',[("(player||document.getElementById('view')||document.body).appendChild(modal)","(player?.querySelector('.nh7p500-fold-controls')||player||document.getElementById('view')||document.body).appendChild(modal)")])
for path in FOLD_UI|{'scripts/verify-fold-segments-browser.cjs'}:subprocess.run(['node','--check',path],check=True)

# Exact read-only, isolated Android wrapper source (not a public payload file).
assert hashlib.sha256(Path('native/review/android-fold/NH7FoldLayoutPlugin.java').read_bytes()).hexdigest()=='d7cc611ecbe8a683cc8a83b01b7c4cd5facf90ffc78ca762e162b938908c1ccc'
