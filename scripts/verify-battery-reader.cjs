/* Actual reader source before/after, deterministic DOM/network fixture; no production requests. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const path='js/nh7-book-reader-v283.js',base='87f359035fc7a554fb8bb6e7eefe7aba887d6743';
const old=execFileSync('git',['show',base+':'+path],{encoding:'utf8'}),current=fs.readFileSync(path,'utf8');
function fixture(source){
 const doc=new EventTarget(),win=new EventTarget(),timers=new Map(),storage=new Map();let now=100000,serial=0,writes=0,queries=0,requests=0,observer,onRoute=true,readButton=null,fail=false;
 class Clock extends Date{static now(){return now}}
 const row={id:'fixture',reader_available:true,reader_mode:'pdf',audience:'public'};
 const mk=()=>{let text='';return {style:{},dataset:{},classList:{add(){},remove(){}},get textContent(){return text},set textContent(v){writes++;text=v},remove(){if(this===readButton)readButton=null}}};
 const file=mk();file.dataset.libraryOpen=row.id;
 file.parentElement={querySelector:()=>readButton,insertBefore:b=>{readButton=b}};
 Object.assign(doc,{hidden:false,documentElement:{lang:'en'},body:{classList:{remove(){}}},getElementById:id=>id==='nh7BookReaderV283Style'?{}:null,querySelector:s=>s==='[data-library-open]'&&onRoute?file:null,querySelectorAll:s=>{queries++;return s==='[data-library-open]'&&onRoute?[file]:s==='[data-nh7-book-open]'&&readButton?[readButton]:[]},createElement:mk});
 Object.assign(win,{fetch:()=>{throw Error('real fetch forbidden')},NH7LibrarySecurityV125:{catalog:async()=>{requests++;if(fail)throw Error('synthetic unavailable');return {items:[row]}}}});
 const ctx=vm.createContext({window:win,document:doc,navigator:{onLine:true},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},location:{href:'https://fixture.invalid'},URL,Request,Headers,Date:Clock,JSON,CSS:{escape:x=>x},console:{warn(){}},MutationObserver:class{constructor(cb){observer=cb}observe(){}},setTimeout:(fn,delay)=>{const id=++serial;timers.set(id,{fn,delay});return id},clearTimeout:id=>timers.delete(id),setInterval:(fn,delay)=>{const id=++serial;timers.set(id,{fn,delay,interval:true});return id},clearInterval:id=>timers.delete(id)});
 vm.runInContext(fs.readFileSync('js/nh7-performance-wave1.js','utf8'),ctx);
 vm.runInContext(source.replace(/\}\)\(\);\s*$/,'window.fixture={loadCatalog,ensureItem,decorate};})();'),ctx);
 const event=()=>{const e=new Event('nh7-library-security');Object.defineProperty(e,'detail',{value:{bundle:{items:[]}}});win.dispatchEvent(e)};
 return {win,doc,file,row,storage,api:win.fixture,requests:()=>requests,writes:()=>writes,queries:()=>queries,mutate:()=>observer(),route:v=>onRoute=v,fail:v=>fail=v,advance:ms=>now+=ms,readButton:()=>readButton,event,intervals:()=>[...timers.values()].filter(x=>x.interval).length};
}
(async()=>{
 const a=fixture(old),b=fixture(current);
 for(const f of [a,b]){await f.api.loadCatalog(true);assert.equal(f.file.textContent,'📄 Original file');assert.match(f.readButton().textContent,/Read book/)}
 const aw=a.writes(),bw=b.writes();for(let i=0;i<30;i++){a.api.decorate();b.api.decorate()}
 assert.equal(a.writes()-aw,30);assert.equal(b.writes()-bw,0);
 for(const lang of ['fa','hr','en']){b.storage.set('nh7_lang',lang);b.api.decorate();assert.match(b.file.textContent,lang==='fa'?/فایل اصلی/:lang==='hr'?/Izvorna datoteka/:/Original file/)}
 b.route(false);let q=b.queries();for(let i=0;i<30;i++)b.mutate();assert.equal(b.queries(),q);
 assert.equal(b.intervals(),1);b.doc.hidden=true;b.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(b.intervals(),0);
 b.route(true);q=b.queries();b.mutate();assert.equal(b.queries(),q);
 b.event();assert.equal(b.readButton(),null,'security revocation must still remove button while hidden');
 b.doc.hidden=false;b.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(b.intervals(),1);
 b.win.dispatchEvent(new Event('pagehide'));assert.equal(b.intervals(),0);b.win.dispatchEvent(new Event('pageshow'));assert.equal(b.intervals(),1);
 const x=fixture(old),y=fixture(current);x.fail(true);y.fail(true);
 for(let i=0;i<6;i++){await x.api.loadCatalog();await y.api.loadCatalog()}
 assert.equal(x.requests(),6);assert.equal(y.requests(),1);
 y.advance(14999);await y.api.loadCatalog();assert.equal(y.requests(),1);
 y.advance(1);await y.api.loadCatalog();assert.equal(y.requests(),2);
 y.fail(false);assert.equal((await y.api.ensureItem('fixture')).id,'fixture','direct user action bypasses UI retry cooldown');assert.equal(y.requests(),3);
 await y.api.loadCatalog(true);assert.equal(y.requests(),4,'explicit force not suppressed');
 console.log('PASS reader fixture: 30 repeated label writes -> 0; off-route/hidden DOM scans suppressed; 6 failing automatic refreshes -> 1 per 15s; explicit access and security revocation unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1});
