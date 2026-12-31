/* Compare actual accepted/current registration functions in a deterministic DOM/timer fixture.
   No live request, no battery/thermal claim. Browser and native checks remain separate. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const path='js/nh7-registration-canonical-v353.js',base='0cb8fc2b507c2e3764c002d84b81d95c5271448c';
const old=execFileSync('git',['show',base+':'+path],{encoding:'utf8'}),current=fs.readFileSync(path,'utf8');
function fixture(source){
 const doc=new EventTarget(),win=new EventTarget(),items=new Map(),storage=new Map(),timers=new Map();
 let writes=0,serial=0,fetches=0,observer;
 const mk=(id,text='',markup='')=>{let t=text,m=markup;const o={id,value:'',dataset:{},classList:{add(){},remove(){}},closest:()=>row,setAttribute(){},insertAdjacentElement(){},get textContent(){return t},set textContent(v){writes++;t=v},get innerHTML(){return m},set innerHTML(v){writes++;m=v}};items.set(id,o);return o};
 const row={insertAdjacentElement(){},appendChild(){}};
 const p=mk('reg_password'),box=mk('nh7PasswordRulesV353'),hint=mk('nh7PhoneHelpWave65'),submit=mk('submit');
 for(const id of ['reg_email','reg_phone','reg_confirmPassword','nh7RegGuideV353','nh7CanonicalRegistrationStyleV353'])mk(id);
 Object.assign(doc,{hidden:false,documentElement:{lang:'en'},getElementById:id=>items.get(id)||null,querySelector:s=>s.includes('submit-registration')?submit:null});
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 Object.assign(win,{NH7SecurityWave65:{message:(k,l)=>'phone '+l},fetch:()=>{fetches++;throw Error('network forbidden')}});
 const ctx=vm.createContext({window:win,document:doc,localStorage,location:{href:'https://fixture.invalid'},URL,Request,Headers,Date,JSON,console,MutationObserver:class{constructor(cb){observer=cb}observe(){}},setTimeout:(fn,delay)=>{const id=++serial;timers.set(id,{fn,delay});return id},clearTimeout:id=>timers.delete(id),setInterval:(fn,delay)=>{const id=++serial;timers.set(id,{fn,delay,interval:true});return id},clearInterval:id=>timers.delete(id)});
 vm.runInContext(fs.readFileSync('js/nh7-performance-wave1.js','utf8'),ctx);
 vm.runInContext(source.replace(/\}\)\(\);\s*$/,'window.fixturePatch=patch;window.fixtureChecklist=passwordChecklist;})();'),ctx);
 assert.equal(typeof win.fixturePatch,'function');
 return {win,doc,p,box,hint,submit,storage,timers,writes:()=>writes,fetches:()=>fetches,mutation:()=>observer(),patch:()=>win.fixturePatch(),intervalCount:()=>[...timers.values()].filter(x=>x.interval).length};
}
const a=fixture(old),b=fixture(current);
for(const f of [a,b]){f.patch();assert.match(f.box.innerHTML,/At least 10 characters/);assert.equal(f.hint.textContent,'phone en');assert.equal(f.submit.textContent,'Submit complete request');}
const before=a.writes(),after=b.writes();
for(let i=0;i<30;i++){a.patch();b.patch()}
assert.equal(a.writes()-before,90);assert.equal(b.writes()-after,0);
b.p.value='Strong1!Password';b.win.fixtureChecklist();assert.equal((b.box.innerHTML.match(/class="ok"/g)||[]).length,5);
b.storage.set('nh7_lang','fa');b.patch();assert.match(b.box.innerHTML,/حداقل/);assert.equal(b.hint.textContent,'phone fa');
b.storage.set('nh7_lang','hr');b.patch();assert.match(b.box.innerHTML,/Najmanje/);assert.equal(b.submit.textContent,'Pošalji potpuni zahtjev');
b.storage.set('nh7_lang','en');b.patch();assert.equal(b.submit.textContent,'Submit complete request');
assert.equal(b.intervalCount(),1);
b.doc.hidden=true;b.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(b.intervalCount(),0);
const hiddenWrites=b.writes(),hiddenTimers=b.timers.size;
b.mutation();b.patch();assert.equal(b.writes(),hiddenWrites);assert.equal(b.timers.size,hiddenTimers);assert.equal(b.fetches(),0);
b.doc.hidden=false;b.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(b.intervalCount(),1);
b.win.dispatchEvent(new Event('pagehide'));assert.equal(b.intervalCount(),0);b.win.dispatchEvent(new Event('pageshow'));assert.equal(b.intervalCount(),1);
assert.equal(b.fetches(),0);console.log('PASS registration UI fixture: 30 repeated scans 90 DOM writes -> 0; password rules/language updates; hidden interval stops and restores without duplicate timer or remote request.');
