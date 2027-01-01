"""Independent, exact current Stage 1 scope + behavior; no bypass of historical guards."""
from pathlib import Path
import subprocess
from battery_stage1_accepted_source import BASE,RUNTIME,READER,EXISTING,NEW,DATE_FIXTURES,RETRY_REVIEW,before_battery,battery_paths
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
p='scripts/batch4_accepted_source.py';s=before_battery(p).decode().replace('from functools import lru_cache','from functools import lru_cache\nif __package__:\n from .battery_stage1_accepted_source import prior_battery_bytes,battery_paths,RETRY_REVIEW\nelse:\n from battery_stage1_accepted_source import prior_battery_bytes,battery_paths,RETRY_REVIEW').replace('Path(p).read_bytes()','prior_battery_bytes(p)').replace("return set(verify4()['approved_paths'])","return set(verify4()['approved_paths'])|battery_paths()").replace("p.startswith(('js/','css/','supabase/'))}","p.startswith(('js/','css/','supabase/'))}|{RETRY_REVIEW}");assert Path(p).read_text()==s
exact('scripts/verify-batch4-safety.py',[
 ('m=verify4();changed=',"from battery_stage1_accepted_source import battery_paths\nsubprocess.run(['python3','scripts/verify-battery-stage1.py'],check=True)\nm=verify4();changed="),
 ("assert changed==set(m['approved_paths']),changed^set(m['approved_paths'])","changed-=battery_paths()-set(m['approved_paths'])\nassert changed==set(m['approved_paths']),changed^set(m['approved_paths'])")
])
assert DATE_FIXTURES=={'scripts/verify-batch1-browser.cjs','scripts/verify-batch2-browser.cjs'}
assert EXISTING==DATE_FIXTURES|{RUNTIME,READER,'docs/RELEASE_ROADMAP_2026_2027_FA.md','scripts/batch4_accepted_source.py','scripts/verify-batch4-safety.py'}
assert NEW=={'scripts/battery_stage1_accepted_source.py','scripts/verify-battery-stage1.cjs','scripts/verify-battery-stage1.py','scripts/verify-battery-reader.cjs','scripts/build-school-retry-policy.py','scripts/verify-school-retry-policy.cjs','supabase/review/school-progression-v580/retry-policy.sql'}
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
assert {x for x in paths if x.startswith('supabase/')}=={RETRY_REVIEW}
subprocess.run(['python3','scripts/build-school-retry-policy.py','--check'],check=True)
subprocess.run(['node','scripts/verify-school-retry-policy.cjs'],check=True)
print('PASS exact Stage 1 UI/polling scope plus independently verified review-only School retry policy; no existing backend, migration, data or worker changes.')

# Unrelated navigation and password fixtures must not depend on today's feast.
# Fixed Date leaves real timers/events and every existing assertion intact.
# The separate Batch3B Christmas/neutral-date celebration regression is unchanged.
exact('scripts/verify-batch1-browser.cjs',[
 ("p.on('dialog',d=>d.accept());await f.ready(p,base);","p.on('dialog',d=>d.accept());await p.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(p,base);"),
 ("const ep=await ec.newPage();await f.ready(ep,base);","const ep=await ec.newPage();await ep.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(ep,base);")
])
exact('scripts/verify-batch2-browser.cjs',[
 ("p=await ctx.newPage();await f.ready(p,base);","p=await ctx.newPage();await p.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));await f.ready(p,base);")
])
for path in DATE_FIXTURES:subprocess.run(['node','--check',path],check=True)
assert Path('scripts/verify-batch3b-browser.cjs').read_bytes()==before_battery('scripts/verify-batch3b-browser.cjs')
print('PASS exact date-only browser-fixture stabilization: all assertions preserved, calendar coverage unchanged.')
