/* New Hope 7 v3.2.7 — protected content with offline-safe access cache */
(()=>{'use strict';
const VERSION='3.2.7-offline-access';
const SUPABASE_URL='https://gpzcwffxnddhaeaogdyo.supabase.co';
const PUBLISHABLE_KEY='sb_publishable_v3xXEaJ5Fml7-te1mI4-0g_7R86oM37';
const SESSION_KEY='nh7_user_session_v170';
const LOGOUT_KEY='nh7_explicit_logout';
const STATUS_CACHE_KEY='nh7_content_access_status_v230';
const STATUS_LOCAL_PREFIX='nh7_content_access_offline_';
const CATALOG_PREFIX='nh7_protected_catalog_v327_';
const STATUS_TTL=5*60*1000;
const originalFetch=window.fetch.bind(window);
let statusFlight=null,statusGeneration=0;

function session(){try{return JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch(_){return null}}
function token(){const s=session();return localStorage.getItem(LOGOUT_KEY)==='1'?'':String(s?.access_token||'')}
function userEmail(){return String(session()?.user?.email||'').trim().toLowerCase()}
function deviceId(){let id=localStorage.getItem('nh7_device_id');if(!id){id='dev_'+(crypto.randomUUID?.()||Date.now()+'_'+Math.random().toString(36).slice(2));localStorage.setItem('nh7_device_id',id)}return id}
function language(){return localStorage.getItem('nh7_lang')||'en'}
function hash(value){let h=2166136261;for(let i=0;i<String(value).length;i++){h^=String(value).charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16)}
function statusLocalKey(){return STATUS_LOCAL_PREFIX+hash(userEmail()||'guest')}
function parse(value){try{return JSON.parse(value||'null')}catch(_){return null}}
function cachedStatus(allowStale=!navigator.onLine){
  const sessionValue=parse(sessionStorage.getItem(STATUS_CACHE_KEY));
  const localValue=parse(localStorage.getItem(statusLocalKey()));
  const value=sessionValue||localValue;
  if(!value)return null;
  if(value.owner_uid!==String(session()?.user?.id||'')||value.token_hash!==hash(token())){
    if(!(allowStale&&!navigator.onLine&&token()&&value.user_email===userEmail()&&!value.owner_uid))return null;
  }
  if(!token()&&value.authenticated)return null;
  if(!allowStale&&Date.now()-Number(value.checked_at||0)>=STATUS_TTL)return null;
  if(value.user_email&&userEmail()&&String(value.user_email).toLowerCase()!==userEmail())return null;
  return value;
}
function saveStatus(value){
  const out=Object.assign({authenticated:false,approved:false,checked_at:Date.now(),user_email:userEmail()},value||{},{owner_uid:String(session()?.user?.id||''),token_hash:hash(token())});
  sessionStorage.setItem(STATUS_CACHE_KEY,JSON.stringify(out));
  if(out.authenticated&&userEmail())localStorage.setItem(statusLocalKey(),JSON.stringify(out));
  window.dispatchEvent(new CustomEvent('nh7-access-status',{detail:out}));
  return out;
}
function clearStatus(){statusGeneration++;statusFlight=null;sessionStorage.removeItem(STATUS_CACHE_KEY)}
function catalogKey(resource,query=''){return CATALOG_PREFIX+hash([userEmail(),resource,query].join('|'))}
function readCatalog(resource,query=''){const value=parse(localStorage.getItem(catalogKey(resource,query)));return value&&Array.isArray(value.items)?value:null}
function saveCatalog(resource,query,items){const value={items:Array.isArray(items)?items:[],saved_at:Date.now(),user_email:userEmail(),resource,query};try{localStorage.setItem(catalogKey(resource,query),JSON.stringify(value))}catch(_){ }return value}

async function edge(name,payload={},requireAuth=true){
  const accessToken=token();
  if(requireAuth&&!accessToken){const error=new Error('login_required');error.code='login_required';throw error}
  if(!navigator.onLine){const error=new Error('offline');error.code='offline';throw error}
  const headers={'apikey':PUBLISHABLE_KEY,'Content-Type':'application/json','x-device-id':deviceId(),'x-user-email':userEmail()};
  if(accessToken)headers.Authorization='Bearer '+accessToken;
  const response=await originalFetch(`${SUPABASE_URL}/functions/v1/${name}`,{method:'POST',headers,cache:'no-store',body:JSON.stringify(payload||{})});
  const text=await response.text();let data={};
  try{data=text?JSON.parse(text):{}}catch(_){data={error:text||response.statusText}}
  if(!response.ok){const error=new Error(data.error||data.message||response.statusText);error.code=data.code||'';error.status=response.status;throw error}
  return data;
}

async function checkStatus(force=false){
  const hit=!force&&cachedStatus(!navigator.onLine);if(hit)return hit;
  if(!token())return saveStatus({authenticated:false,approved:false,reason:'login_required'});
  if(!navigator.onLine){
    const stale=cachedStatus(true);
    return stale||{authenticated:true,approved:false,offline:true,reason:'offline_not_verified',checked_at:Date.now(),user_email:userEmail()};
  }
  const context=token()+'|'+userEmail(),generation=statusGeneration;
  if(statusFlight?.context===context)return statusFlight.promise;
  const promise=(async()=>{try{
    const result=await edge('nh7-content-access',{action:'status',language:language()},true);
    if(context!==token()+'|'+userEmail()||generation!==statusGeneration)return{authenticated:!!token(),approved:false,reason:'session_changed'};
    return saveStatus(result);
  }catch(error){
    if(context!==token()+'|'+userEmail()||generation!==statusGeneration)return{authenticated:!!token(),approved:false,reason:'session_changed'};
    if(error.status===401||error.status===403){sessionStorage.removeItem(STATUS_CACHE_KEY);localStorage.removeItem(statusLocalKey());return saveStatus({authenticated:!!token(),approved:false,reason:error.code||'denied'});}
    const stale=cachedStatus(true);
    if(stale)return Object.assign({},stale,{offline:error.code==='offline',reason:error.code||error.message});
    return saveStatus({authenticated:!!token(),approved:false,reason:error.code||error.message||'access_check_failed'});
  }})();
  statusFlight={context,promise};
  try{return await promise}finally{if(statusFlight?.promise===promise)statusFlight=null}
}

const protectedTables=new Map([
  ['sermons','sermons'],
  ['audio_bible_books_v220','audio_bible_books'],
  ['audio_bible_chapters_v220','audio_bible_chapters'],
  ['nh7_library_items_v222','library'],
  ['nh7_library_items_v224','library']
]);
function protectedRest(url){
  if(url.origin!==SUPABASE_URL||!url.pathname.includes('/rest/v1/'))return null;
  const table=decodeURIComponent(url.pathname.split('/rest/v1/')[1]||'').split('/')[0];
  const resource=protectedTables.get(table);return resource?{table,resource}:null;
}
function jsonResponse(body,status=200,extra={}){return new Response(JSON.stringify(body),{status,headers:Object.assign({'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'},extra)})}
async function protectedCatalog(url,resource){
  if(!token())return jsonResponse({message:'Registration and approved school access are required.',code:'login_required'},401);
  if(resource==='library'){
    // Legacy views use the same current UID-scoped RPC; never call the School-only Edge catalog.
    const bundle=await window.NH7LibrarySecurityV125?.catalog();
    let items=bundle?.items||[];
    for(const [field,filter] of url.searchParams){
      if(['select','order','limit','offset'].includes(field))continue;
      if(filter.startsWith('eq.'))items=items.filter(row=>String(row[field])===filter.slice(3));
      else if(filter.startsWith('is.'))items=items.filter(row=>String(row[field])===filter.slice(3));
      else return jsonResponse({code:'unsupported_library_filter'},400);
    }
    const order=url.searchParams.get('order');if(order){const [field,direction]=order.split('.');items=[...items].sort((a,b)=>String(a[field]??'').localeCompare(String(b[field]??''))*(direction==='desc'?-1:1))}
    const offset=Math.max(0,Number(url.searchParams.get('offset'))||0),limit=url.searchParams.get('limit');
    items=items.slice(offset,limit===null?undefined:offset+Math.max(0,Number(limit)||0));
    return jsonResponse(items);
  }
  const query=url.searchParams.toString(),stored=readCatalog(resource,query);
  if(!navigator.onLine){
    if(stored)return jsonResponse(stored.items,200,{'X-NH7-Offline':'1'});
    return jsonResponse({message:'This catalogue has not been saved on this device.',code:'offline_not_cached'},503);
  }
  try{
    const data=await edge('nh7-content-access',{action:'catalog',resource,query,language:language()},true);
    const items=Array.isArray(data.items)?data.items:[];
    saveCatalog(resource,query,items);
    saveStatus({authenticated:true,approved:true,user_email:data.user_email||userEmail()});
    return jsonResponse(items);
  }catch(error){
    if(stored)return jsonResponse(stored.items,200,{'X-NH7-Offline':'1'});
    if(error.code!=='offline')saveStatus({authenticated:!!token(),approved:false,reason:error.code||error.message});
    return jsonResponse({message:error.message||'Access denied',code:error.code||'access_denied'},error.status||503);
  }
}

window.fetch=async function nh7ProtectedFetch(input,init={}){
  let requestUrl='';
  try{requestUrl=typeof input==='string'?input:(input instanceof URL?input.href:input.url)}catch(_){return originalFetch(input,init)}
  let url;try{url=new URL(requestUrl,location.href)}catch(_){return originalFetch(input,init)}
  const protectedTarget=protectedRest(url);
  const method=String(init?.method||(input instanceof Request?input.method:'GET')||'GET').toUpperCase();
  if(protectedTarget&&method==='GET')return protectedCatalog(url,protectedTarget.resource);
  if(url.origin===SUPABASE_URL&&/^\/functions\/v1\/(nh7-library-access|nh7-content-access)$/.test(url.pathname)){
    if(!navigator.onLine)throw Object.assign(new TypeError('Offline'),{code:'offline'});
    const headers=new Headers(input instanceof Request?input.headers:undefined);
    new Headers(init?.headers||{}).forEach((value,key)=>headers.set(key,value));
    headers.set('apikey',PUBLISHABLE_KEY);headers.set('x-device-id',deviceId());headers.set('x-user-email',userEmail());
    if(token())headers.set('Authorization','Bearer '+token());
    return originalFetch(input,Object.assign({},init,{headers,cache:'no-store'}));
  }
  return originalFetch(input,init);
};

window.addEventListener('storage',event=>{if(event.key===SESSION_KEY||event.key===LOGOUT_KEY)clearStatus()});
window.addEventListener('nh7-library-auth-change',clearStatus);
window.addEventListener('nh7-session-refreshed',clearStatus);
window.NH7AccessV230={VERSION,session,token,userEmail,deviceId,language,edge,checkStatus,cachedStatus,clearStatus,isApproved:()=>!!cachedStatus(true)?.approved};
// Public-only sermon contract. Separate from authenticated content and private caches.
const PUBLIC_ACTIVE_KEY='nh7_public_sermon_contract_v581';
const publicLangs=new Set(['fa','en','hr']),publicUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const publicCatalogMemory=new Map(),publicFlights=new Map();let publicAvailable=false,missingUntil=0,publicRenderEpoch=0;try{publicAvailable=localStorage.getItem(PUBLIC_ACTIVE_KEY)==='1'}catch(_){}
function publicText(l,fa,en,hr){return l==='fa'?fa:l==='hr'?hr:en}
function publicItem(x){return x?.public_contract===581&&publicUuid.test(String(x.id||''))&&publicLangs.has(x.audio_language)}
function safePublicCover(v){try{const u=new URL(String(v||'')),prefix='/storage/v1/object/public/nh7-sermon-covers/';if(u.origin!==SUPABASE_URL||u.username||u.password||!u.pathname.startsWith(prefix)||u.search||u.hash)return null;return u.href}catch{return null}}
async function publicPost(path,body){if(!navigator.onLine)throw Error('offline');const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);try{const r=await originalFetch(SUPABASE_URL+path,{method:'POST',headers:{apikey:PUBLISHABLE_KEY,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',signal:controller.signal,body:JSON.stringify(body)}),data=await r.json().catch(()=>null);return {r,data}}finally{clearTimeout(timeout)}}
function publicPage(l,d){
 if(d?.contract!==581||d.language!==l||!Array.isArray(d.items)||d.items.length>60||!Array.isArray(d.categories)||d.categories.length>100)throw Error('invalid_public_catalog');
 const ids=new Set(),items=d.items.map(x=>{if(!publicUuid.test(String(x.id||''))||x.audio_language!==l||ids.has(x.id)||('audio_url'in x)||('audio_path'in x)||('youtube_url'in x))throw Error('invalid_public_catalog');ids.add(x.id);const title=typeof x.title==='string'&&x.title.trim()?x.title.trim().slice(0,500):publicText(l,'موعظه صوتی','Audio sermon','Audio propovijed');const desc=typeof x.description==='string'?x.description.slice(0,2000):'';return {id:x.id,category_id:publicUuid.test(String(x.category_id||''))?x.category_id:null,category_name:typeof x.category_name==='string'?x.category_name.slice(0,150):'',title,['title_'+l]:title,['description_'+l]:desc,cover_url:safePublicCover(x.cover_url),duration_seconds:Math.max(0,Number(x.duration_seconds)||0),duration_minutes:Math.max(0,Number(x.duration_minutes)||0),audio_language:l,public_contract:581,analytics_type:'sermon',analytics_id:x.id,analytics_language:l,is_published:true}});
 const ci=new Set(),categories=d.categories.map(x=>{if(!publicUuid.test(String(x.id||''))||ci.has(x.id))throw Error('invalid_public_catalog');ci.add(x.id);const name=typeof x.name==='string'&&x.name.trim()?x.name.slice(0,150):publicText(l,'دسته','Category','Kategorija');return{id:x.id,name,['name_'+l]:name}});
 const c=d.next_cursor;if(c!==null&&(!c||!Number.isInteger(c.sort)||!publicUuid.test(String(c.id||''))||!Number.isFinite(Date.parse(c.at))))throw Error('invalid_public_cursor');
 return {items,categories,next:c||null};
}
async function publicCatalog(l,params={},cursor=null){
 if(!publicLangs.has(l))throw Error('invalid_public_language');
 if(!publicAvailable&&Date.now()<missingUntil)return null;
 const open=publicUuid.test(String(params.open||''))?String(params.open):null;
 const body={p_language:l,p_limit:30,p_category:publicUuid.test(String(params.cat||''))?String(params.cat):null,p_query:open?null:(String(params.q||'').trim().slice(0,100)||null),p_after_sort:cursor?.sort??null,p_after_at:cursor?.at??null,p_after_id:cursor?.id??null,p_sermon_id:open};
 const key=JSON.stringify(body);if(publicFlights.has(key))return publicFlights.get(key);
 const promise=(async()=>{const {r,data}=await publicPost('/rest/v1/rpc/nh7_public_sermon_catalog_v581',body);
 if(!r.ok){if(!publicAvailable&&r.status===404&&data?.code==='PGRST202'&&JSON.stringify(data).includes('nh7_public_sermon_catalog_v581')){missingUntil=Date.now()+15000;return null}throw Error('public_catalog_unavailable')}
 const page=publicPage(l,data);publicAvailable=true;try{localStorage.setItem(PUBLIC_ACTIVE_KEY,'1')}catch(_){}return page})();publicFlights.set(key,promise);try{return await promise}finally{publicFlights.delete(key)}
}
async function publicSign(item){
 if(!publicItem(item))throw Error('invalid_public_recording');const l=item.audio_language,id=item.id;
 const {r,data}=await publicPost('/functions/v1/nh7-public-sermon-sign-v581',{sermon_id:id,language:l});if(!r.ok||data?.sermon_id!==id||data.language!==l||!Number.isInteger(data.expires_in)||data.expires_in<60||data.expires_in>900)throw Error('public_sermon_unavailable');
 const u=new URL(String(data.audio_url||''));if(u.origin!==SUPABASE_URL||u.username||u.password||!u.pathname.startsWith('/storage/v1/object/sign/church-audio/messages/')||!u.searchParams.get('token')||u.hash)throw Error('invalid_public_signature');return {signed_url:u.href,expires_in:data.expires_in};
}
function publicSearchSnapshot(l){return publicCatalogMemory.get(l)||{categories:[],sermons:[]}}
function publicStyle(){if(document.getElementById('nh7PublicSermons581Style'))return;const s=document.createElement('style');s.id='nh7PublicSermons581Style';s.textContent=`.nh7-public581{display:grid;gap:14px;min-width:0}.nh7-public581-hero{position:relative;overflow:hidden;border:1px solid var(--line);border-radius:24px;padding:22px;background:linear-gradient(145deg,color-mix(in srgb,var(--brand,#135c87) 13%,var(--card,#fff)),var(--card,#fff));color:var(--ink)}.nh7-public581-hero h2{margin:8px 0;font-size:clamp(1.35rem,3vw,2rem)}.nh7-public581-kicker{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:.73rem;font-weight:800;letter-spacing:.03em}.nh7-public581-pill{border-radius:999px;background:color-mix(in srgb,var(--accent,#16a34a) 18%,var(--card,#fff));padding:5px 10px}.nh7-public581-hero p{margin:0;line-height:1.75;color:var(--muted)}.nh7-public581-controls{display:flex;gap:8px;align-items:stretch;min-width:0}.nh7-public581-controls input{min-width:0;flex:1}.nh7-public581-categories{display:flex;gap:8px;overflow-x:auto;padding-block:2px 6px;min-width:0;scrollbar-width:thin}.nh7-public581-categories button{white-space:nowrap;flex:0 0 auto}.nh7-public581-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px!important}.nh7-public581-list .nh7-public581-card{min-width:0;overflow:hidden;border-radius:20px}.nh7-public581-list .nh7-public581-card-main{display:grid;grid-template-columns:68px minmax(0,1fr);gap:12px;align-items:center}.nh7-public581-list .nh7-public581-card-main img{width:68px;height:68px;object-fit:cover;border-radius:14px}.nh7-public581-list .nh7-public581-placeholder{display:grid;place-items:center;width:68px;height:68px;border-radius:14px;background:linear-gradient(145deg,var(--brand,#1d4ed8),var(--accent,#06b6d4));color:#fff;font-size:25px}.nh7-public581-list .nh7-public581-card-copy{min-width:0;overflow-wrap:anywhere;display:grid;gap:7px}.nh7-public581-card-copy strong,.nh7-public581-card-copy small{display:block;line-height:1.55}.nh7-public581-card-copy small{color:var(--muted);font-size:.77rem}.nh7-public581-card-actions button{min-height:44px}.nh7-public581-description{grid-column:1/-1;margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7}.nh7-public581-list .nh7-public581-card-actions{display:flex;gap:6px;flex-wrap:wrap}.nh7-public581-status{margin:0;line-height:1.7}.nh7-public581-more{justify-self:center;max-width:320px;width:100%}.nh7-public581-more[hidden]{display:none!important}.nh7-public581 [data-classic-player] [data-classic-download]{display:none!important}@media(min-width:768px){.nh7-public581{grid-template-columns:minmax(0,1fr) minmax(0,3fr);align-items:start}.nh7-public581-hero{grid-column:1/-1}.nh7-public581-controls{grid-column:1/-1}.nh7-public581-categories{display:grid;overflow:auto;max-height:70vh;position:sticky;top:8px;align-content:start}.nh7-public581-categories button{text-align:start;white-space:normal}.nh7-public581-body{min-width:0}.nh7-public581-list{grid-template-columns:1fr}}`;document.head.appendChild(s)}
function pubEl(tag,cls='',text=''){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
function publicMountCards(list,items,l){for(const x of items){const card=pubEl('article','card nh7-public581-card');card.dataset.sermonCard=x.id;card.dataset.nh7PublicCard581='';card.dataset.nh7DescriptionV424='1';const main=pubEl('div','nh7-public581-card-main');let cover;if(x.cover_url){cover=pubEl('img');cover.src=x.cover_url;cover.alt='';cover.loading='lazy'}else cover=pubEl('span','nh7-public581-placeholder','🎙');const copy=pubEl('div','nh7-public581-card-copy');copy.append(pubEl('strong','',x.title));const duration=x.duration_seconds?Math.round(x.duration_seconds/60):Math.round(x.duration_minutes);copy.append(pubEl('small','',[(x.category_name||''),duration?publicText(l,duration+' دقیقه',duration+' min',duration+' min'):''].filter(Boolean).join(' · ')));const actions=pubEl('div','nh7-public581-card-actions'),b=pubEl('button','primary-btn compact-player-btn',publicText(l,'▶ گوش دادن','▶ Listen','▶ Slušaj'));b.type='button';b.dataset.sermonPlay=x.id;actions.append(b);copy.append(actions);main.append(cover,copy);const desc=x['description_'+l];if(desc)main.append(pubEl('p','muted small nh7-public581-description',desc));card.append(main);list.append(card)}}
async function renderPublicSermons({params={},language:l,view,check,navigate}){
 const epoch=++publicRenderEpoch,live=()=>{check();return epoch===publicRenderEpoch};let page;
 try{page=await publicCatalog(l,params);if(!live())return true;if(page===null)return false}catch(error){if(!live())return true;if(!publicAvailable&&!navigator.onLine&&token())return false;publicCatalogMemory.delete(l);window.__sermonMap={};window.NH7_AUDIO_CLASSIC_V400?.adoptPublicCatalog?.([],l);view.innerHTML='';const box=pubEl('section','card');box.append(pubEl('h2','',publicText(l,'موعظه‌ها','Sermons','Propovijedi')),pubEl('p','muted',publicText(l,'فهرست عمومی موعظه‌ها اکنون در دسترس نیست. دوباره تلاش کنید.','The public sermon catalog is unavailable. Try again.','Javni katalog propovijedi nije dostupan. Pokušajte ponovno.')));const retry=pubEl('button','primary-btn',publicText(l,'تلاش دوباره','Try again','Pokušaj ponovno'));retry.onclick=()=>navigate('audio',params,true);box.append(retry);view.append(box);return true}
 publicStyle();const root=pubEl('section','nh7-public581');root.dataset.nh7PublicSermons581=l;const hero=pubEl('header','nh7-public581-hero'),kicker=pubEl('div','nh7-public581-kicker','NEW HOPE 7 · '+publicText(l,'صوت','AUDIO','AUDIO'));kicker.append(pubEl('span','nh7-public581-pill',publicText(l,'بدون ثبت‌نام','Free to listen','Slobodno slušanje')));hero.append(kicker,pubEl('h2','',publicText(l,'موعظه‌ها و پیام‌های صوتی','Sermons & audio messages','Propovijedi i audio poruke')),pubEl('p','',publicText(l,'پیام‌های زبان فارسی؛ گوش دادن برای همه آزاد است.','English recordings; everyone can listen without an account.','Hrvatske audiosnimke; slušanje je dostupno bez računa.')));
 const controls=pubEl('form','nh7-public581-controls'),search=pubEl('input');search.type='search';search.maxLength=100;search.placeholder=publicText(l,'جست‌وجوی موعظه‌ها','Search sermons','Pretraži propovijedi');search.setAttribute('aria-label',search.placeholder);search.value=String(params.q||'');const go=pubEl('button','secondary-btn',publicText(l,'جست‌وجو','Search','Pretraži'));go.type='submit';controls.append(search,go);controls.onsubmit=e=>{e.preventDefault();if(live())navigate('audio',{cat:params.cat||'',q:search.value.trim()},true)};
 const categories=pubEl('nav','nh7-public581-categories');categories.setAttribute('aria-label',publicText(l,'دسته‌بندی‌ها','Categories','Kategorije'));const catButton=(id,name)=>{const b=pubEl('button',String(params.cat||'')===id?'primary-btn':'secondary-btn',name);b.type='button';b.setAttribute('aria-pressed',String(String(params.cat||'')===id));b.onclick=()=>{if(live())navigate('audio',{cat:id,q:search.value.trim()},true)};categories.append(b)};catButton('',publicText(l,'همه','All','Sve'));for(const c of page.categories)catButton(c.id,c.name);
 const body=pubEl('div','nh7-public581-body'),status=pubEl('p','nh7-public581-status muted'),list=pubEl('div','nh7-public581-list'),more=pubEl('button','secondary-btn nh7-public581-more',publicText(l,'نمایش بیشتر','Show more','Prikaži više'));more.type='button';let items=[];const update=(p,append=false)=>{items=append?[...items,...p.items.filter(x=>!items.some(y=>y.id===x.id))]:p.items.slice();const map=Object.fromEntries(items.map(x=>[x.id,x]));window.__sermonMap=map;publicCatalogMemory.set(l,{categories:page.categories,sermons:items});if(!append)list.replaceChildren();publicMountCards(list,append?p.items.filter(x=>!list.querySelector('[data-sermon-card="'+CSS.escape(x.id)+'"]')):items,l);status.textContent=items.length?publicText(l,items.length+' موعظه',items.length+' recordings',items.length+' snimki'):publicText(l,'در این زبان هنوز موعظه‌ای منتشر نشده است.','No sermons published in this language yet.','Još nema objavljenih propovijedi na ovom jeziku.');page={...page,next:p.next};more.hidden=!p.next;window.NH7_AUDIO_CLASSIC_V400?.adoptPublicCatalog?.(items,l);window.NH7_AUDIO_CLASSIC_V400?.patch?.()};
 more.onclick=async()=>{if(!page.next||!live())return;more.disabled=true;try{const next=await publicCatalog(l,params,page.next);if(live()&&next)update(next,true)}catch(e){if(live())status.textContent=publicText(l,'بارگذاری ادامه فهرست انجام نشد.','Could not load more recordings.','Dodatne snimke nisu učitane.')}finally{if(more.isConnected)more.disabled=false}};
 body.append(status,list,more);root.append(hero,controls,categories,body);view.replaceChildren(root);update(page);if(params.open&&items.length===1){const play=list.querySelector('[data-sermon-play]');if(play)play.focus({preventScroll:true})}return true;
}
// Magazine metadata only. The public RPC never inherits an account token.
const MAGAZINE_ENDPOINT='nh7_public_magazines_v582',MAGAZINE_STATE='nh7_public_magazine_contract_v582';
const magazineMonth=/^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$/,magazineHash=/^[0-9a-f]{64}$/;
let magazineCapability='unknown';try{magazineCapability=localStorage.getItem(MAGAZINE_STATE)||'unknown'}catch(_){}
const magazineFlights=new Map();
function magazineCapabilitySet(value){magazineCapability=value;try{localStorage.setItem(MAGAZINE_STATE,value)}catch(_){}}
function magazinePage(l,d,before,month){
 const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===keys.split(',').sort().join(',');
 if(!exact(d,'contract,language,items,next_month')||d.contract!==582||d.language!==l||!Array.isArray(d.items)||d.items.length>12)throw Error('invalid_magazine_catalog');
 let previous=before;
 for(const x of d.items){
  if(!exact(x,'month,language,title,sha,bytes,pages,cover_sha,legacy')||x.language!==l||typeof x.month!=='string'||!magazineMonth.test(x.month)||(previous&&x.month>=previous)||(month&&x.month!==month)||typeof x.title!=='string'||!x.title.trim()||[...x.title.trim()].length>160||/[\u0000-\u001f\u007f]/.test(x.title)||typeof x.sha!=='string'||!magazineHash.test(x.sha)||typeof x.cover_sha!=='string'||!magazineHash.test(x.cover_sha)||!Number.isInteger(x.bytes)||x.bytes<10||x.bytes>20971520||!Number.isInteger(x.pages)||x.pages<1||x.pages>300||typeof x.legacy!=='boolean')throw Error('invalid_magazine_row');
  previous=x.month;
 }
 if(d.next_month!==null&&(month||d.items.length!==12||d.next_month!==previous))throw Error('invalid_magazine_cursor');
 return {items:d.items,next:d.next_month};
}
async function magazineCatalog(l,{before=null,month=null}={}){
 if(!publicLangs.has(l)||(before!==null&&(typeof before!=='string'||!magazineMonth.test(before)))||(month!==null&&(typeof month!=='string'||!magazineMonth.test(month)||before!==null)))throw Error('invalid_magazine_filter');
 try{if(localStorage.getItem(MAGAZINE_STATE)==='active')magazineCapability='active'}catch(_){}
 if(navigator.onLine===false){if(magazineCapability==='absent')return null;throw Error('offline_magazine_catalog')}
 const body={p_language:l,p_limit:12,p_before_month:before,p_month:month},key=JSON.stringify(body);
 if(magazineFlights.has(key))return magazineFlights.get(key);
 const promise=(async()=>{const {r,data}=await publicPost('/rest/v1/rpc/'+MAGAZINE_ENDPOINT,body);
  try{if(localStorage.getItem(MAGAZINE_STATE)==='active')magazineCapability='active'}catch(_){}
  if(!r.ok){if(magazineCapability!=='active'&&r.status===404&&data?.code==='PGRST202'&&typeof data.message==='string'&&data.message.includes(MAGAZINE_ENDPOINT)){magazineCapabilitySet('absent');return null}throw Error('magazine_catalog_unavailable')}
  // A responding endpoint is authoritative; malformed or empty must not resurrect starter rows.
  magazineCapabilitySet('active');return magazinePage(l,data,before,month)
 })();magazineFlights.set(key,promise);try{return await promise}finally{magazineFlights.delete(key)}
}
window.NH7PublicMagazinesV582=Object.freeze({catalog:magazineCatalog});
// Public calendar metadata: one exact civil date, no session credentials or PDF bytes.
// UI activation is separate; this client never starts a request at boot.
const DAILY_ENDPOINT='nh7_public_daily_v583',DAILY_STATE='nh7_public_daily_active_v583:';
const dailyActive=new Set(),dailyFlights=new Map(),dailyAdmitted=new WeakSet(),dailyDownloadAdmitted=new WeakSet();
// Public calendar hints only, never cached content or proof of current availability.
const DAILY_HINT='nh7_public_daily_calendar_v583:',dailyHints=new Map();
function dailyHintSetV583(series,row){
 const value=row?(row.kind==='word'?'calendar':row.anchor):null;
 if(value)dailyHints.set(series,value);else dailyHints.delete(series);
 try{const key=DAILY_HINT+series,previous=localStorage.getItem(key);if(value&&previous!==value)localStorage.setItem(key,value);else if(!value&&previous!==null)localStorage.removeItem(key)}catch(_){}
}
function dailyHintV583(kind,lang,date=dailyLocalV583()){
 if(!['word','faith'].includes(kind)||!publicLangs.has(lang))return null;
 const series=kind+':'+lang;if(!dailyWasActiveV583(series))return null;
 let hint=dailyHints.get(series);try{hint=localStorage.getItem(DAILY_HINT+series)}catch(_){}
 try{if(kind==='word'&&hint==='calendar')return dailyPositionV583(kind,date,null);if(kind==='faith'&&hint)return dailyPositionV583(kind,date,hint)}catch(_){}
 return null;
}

function dailyCivilV583(value){
 if(typeof value!=='string'||!/^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])-([0-2][0-9]|3[01])$/.test(value))throw Error('invalid_daily_date');
 const [y,m,d]=value.split('-').map(Number),time=Date.UTC(y,m-1,d);
 if(new Date(time).toISOString().slice(0,10)!==value)throw Error('invalid_daily_date');
 return {y,m,d,time};
}
function dailyLocalV583(date=new Date()){
 const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');dailyCivilV583(key);return key;
}
function dailyPositionV583(kind,date,anchor){
 const {y,m,d,time}=dailyCivilV583(date);
 if(kind==='word'&&anchor===null)return {day:(Date.UTC(2021,m-1,m===2&&d===29?28:d)-Date.UTC(2021,0,1))/86400000+1,total:365,cycle:String(y),date};
 if(kind!=='faith')throw Error('invalid_daily_anchor');
 const offset=(time-dailyCivilV583(anchor).time)/86400000;
 return offset<0?null:{day:offset%435+1,total:435,cycle:String(Math.floor(offset/435)+1),date};
}
function dailyExactV583(value,keys){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===keys.split(',').sort().join(',')}
function dailyMetaV583(kind,lang,date,row){
 const common='contract,kind,language,status,date';
 if(row?.contract!==583||row.kind!==kind||row.language!==lang||row.date!==date)throw Error('invalid_daily_metadata');
 if(row.status==='unconfigured'&&dailyExactV583(row,common))return null;
 if(row.status==='not_started'&&dailyExactV583(row,common+',anchor')&&kind==='faith'&&dailyPositionV583(kind,date,row.anchor)===null)return Object.freeze({...row});
 const bounded=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 if(row.status!=='ready'||!dailyExactV583(row,common+',anchor,version,position,sha,bytes,pages,width_mpt,height_mpt,segments')||
 !dailyExactV583(row.position,'day,total,cycle,date')||typeof row.version!=='string'||!publicUuid.test(row.version)||typeof row.sha!=='string'||!/^[a-f0-9]{64}$/.test(row.sha)||
 !bounded(row.bytes,10,20971520)||!bounded(row.pages,1,1000)||!bounded(row.width_mpt,100000,2000000)||!bounded(row.height_mpt,100000,2000000)||!Array.isArray(row.segments)||!bounded(row.segments.length,1,4))throw Error('invalid_daily_metadata');
 const expected=dailyPositionV583(kind,date,row.anchor);
 if(!expected||Object.keys(expected).some(k=>row.position[k]!==expected[k]))throw Error('invalid_daily_position');
 const segments=dailySegmentsV583(row,row.segments);
 return Object.freeze({...row,position:Object.freeze(expected),segments});
}
function dailySegmentsV583(row,items){
 const bounded=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 if(!Array.isArray(items)||!bounded(items.length,1,4))throw Error('invalid_daily_segment');
 let last=0;
 const segments=items.map(s=>{
  if(!dailyExactV583(s,'p,rect')||!bounded(s.p,last+1,row.pages)||!Array.isArray(s.rect)||s.rect.length!==4||!s.rect.every((v,i)=>bounded(v,0,i%2?row.height_mpt:row.width_mpt))||s.rect[0]>=s.rect[2]||s.rect[1]>=s.rect[3])throw Error('invalid_daily_segment');
  last=s.p;return Object.freeze({p:s.p,rect:Object.freeze([...s.rect])});
 });
 return Object.freeze(segments);
}
function dailyWasActiveV583(key){try{if(localStorage.getItem(DAILY_STATE+key)==='1')dailyActive.add(key)}catch(_){}return dailyActive.has(key)}
async function dailyResponseV583(r,limit=8192){
 const length=r.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))throw Error('daily_metadata_size');
 if(!r.body||!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')||''))throw Error('daily_metadata_response');
 const reader=r.body.getReader(),out=new Uint8Array(limit);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>out.length)throw Error('daily_metadata_size');out.set(value,n);n+=value.length}}
 finally{try{await reader.cancel()}catch(_){}}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.subarray(0,n)));
}
async function dailyMetadataV583(kind,lang,date,{signal}={}){
 if(!['word','faith'].includes(kind)||!publicLangs.has(lang))throw Error('invalid_daily_filter');dailyCivilV583(date);
 const series=kind+':'+lang,key=series+':'+date;
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(navigator.onLine===false){if(!dailyWasActiveV583(series))return null;throw Error('daily_offline')}
 const old=dailyFlights.get(key);if(old&&old.signal===signal)return old.promise;
 const controller=new AbortController(),abort=()=>controller.abort(),timeout=setTimeout(abort,8000);signal?.addEventListener('abort',abort,{once:true});
 const promise=(async()=>{
  try{
   const r=await originalFetch(SUPABASE_URL+'/rest/v1/rpc/'+DAILY_ENDPOINT,{method:'POST',headers:{apikey:PUBLISHABLE_KEY,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal,body:JSON.stringify({p_kind:kind,p_lang:lang,p_date:date})});
   const data=await dailyResponseV583(r);if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');
   if(!r.ok){if(!dailyWasActiveV583(series)&&r.status===404&&data?.code==='PGRST202'&&typeof data.message==='string'&&data.message.includes(DAILY_ENDPOINT))return null;throw Error('daily_metadata_unavailable')}
   const meta=dailyMetaV583(kind,lang,date,data);
   if(!meta){dailyHintSetV583(series,null);if(dailyWasActiveV583(series))throw Error('daily_metadata_withdrawn');return null}
   dailyActive.add(series);try{localStorage.setItem(DAILY_STATE+series,'1')}catch(_){}
   dailyHintSetV583(series,meta);if(meta.status==='ready')dailyAdmitted.add(meta);return meta;
  }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort)}
 })();
 dailyFlights.set(key,{signal,promise});
 try{return await promise}finally{if(dailyFlights.get(key)?.promise===promise)dailyFlights.delete(key)}
}
const DAILY_DOWNLOAD_ENDPOINT='nh7_public_daily_download_v583';
const dailyIdentityFieldsV583=['contract','kind','language','version','anchor','sha','bytes','pages','width_mpt','height_mpt'];
async function dailyValidateDownloadV583(record){
 if(!dailyExactV583(record,dailyIdentityFieldsV583.join(',')+',manifest_sha,manifest')||record.contract!==583||
 !['word','faith'].includes(record.kind)||!publicLangs.has(record.language)||typeof record.version!=='string'||!publicUuid.test(record.version)||
 typeof record.sha!=='string'||!/^[a-f0-9]{64}$/.test(record.sha)||typeof record.manifest_sha!=='string'||!/^[a-f0-9]{64}$/.test(record.manifest_sha)||
 typeof record.manifest!=='string'||record.manifest.length>524288||!crypto.subtle)throw Error('invalid_daily_download');
 const bounded=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 if(!bounded(record.bytes,10,20971520)||!bounded(record.pages,1,1000)||!bounded(record.width_mpt,100000,2000000)||!bounded(record.height_mpt,100000,2000000))throw Error('invalid_daily_download');
 dailyPositionV583(record.kind,'2100-12-31',record.anchor);
 const raw=new TextEncoder().encode(record.manifest);
 if(raw.byteLength>524288)throw Error('daily_manifest_size');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==record.manifest_sha)throw Error('daily_manifest_checksum');
 const items=JSON.parse(record.manifest);
 if(!Array.isArray(items)||items.length!==(record.kind==='faith'?435:365))throw Error('invalid_daily_manifest');
 const days=items.map((item,i)=>{if(!dailyExactV583(item,'day,segments')||item.day!==i+1)throw Error('invalid_daily_manifest');return dailySegmentsV583(record,item.segments)});
 return Object.freeze(days);
}
async function dailyDownloadV583(row,{signal}={}){
 if(!dailyAdmitted.has(row)||navigator.onLine===false)throw Error('daily_download_not_current');
 const controller=new AbortController(),abort=()=>controller.abort(),timeout=setTimeout(abort,12000);
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 try{
  if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');
  const r=await originalFetch(SUPABASE_URL+'/rest/v1/rpc/'+DAILY_DOWNLOAD_ENDPOINT,{method:'POST',headers:{apikey:PUBLISHABLE_KEY,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal,body:JSON.stringify({p_kind:row.kind,p_lang:row.language,p_version:row.version,p_sha:row.sha})});
  const data=await dailyResponseV583(r,1048576);
  if(!r.ok||!dailyIdentityFieldsV583.every(k=>data?.[k]===row[k]))throw Error('daily_download_not_current');
  const days=await dailyValidateDownloadV583(data);
  if(JSON.stringify(days[row.position.day-1])!==JSON.stringify(row.segments))throw Error('daily_manifest_day_mismatch');
  if(controller.signal.aborted)throw new DOMException('Aborted','AbortError');
  const record=Object.freeze({...data});dailyDownloadAdmitted.add(record);return record;
 }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort)}
}
window.NH7PublicDailyV583=Object.freeze({read:dailyMetadataV583,localDate:dailyLocalV583,position:dailyPositionV583,hint:dailyHintV583,download:dailyDownloadV583,validateDownload:dailyValidateDownloadV583,isCurrentRow:row=>dailyAdmitted.has(row),isAdmittedDownload:record=>dailyDownloadAdmitted.has(record)});

window.NH7PublicSermonsV581=Object.freeze({render:renderPublicSermons,catalog:publicCatalog,sign:publicSign,isItem:publicItem,active:()=>publicAvailable,legacyUnavailable:()=>!publicAvailable&&Date.now()<missingUntil,snapshot:publicSearchSnapshot});

checkStatus(false).catch(()=>{});
})();
