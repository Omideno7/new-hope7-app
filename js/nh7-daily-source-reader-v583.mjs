// Source-only daily reader. Fixed, locally packaged PDF.js; no third-party runtime
// loading, annotation/JavaScript layers, embedded links or full-document iframe.
const PDF_VERSION='6.5.438';
const VENDOR=new URL('../assets/vendor/pdfjs-6.5.438/',import.meta.url);
const MAX_BYTES=20*1024*1024,MAX_PIXELS=8000000;
let memory=null;
export function sourceURL(row){
 if(row?.status!=='ready'||!['word','faith'].includes(row.kind)||!['fa','en','hr'].includes(row.language)||typeof row.sha!=='string'||!/^[a-f0-9]{64}$/.test(row.sha)||!Number.isInteger(row.bytes)||row.bytes<10||row.bytes>MAX_BYTES)throw Error('invalid_daily_source');
 return 'https://omideno7church.com/assets/daily/'+row.kind+'/'+row.language+'/'+row.sha+'/source.pdf';
}
function live(signal){if(signal?.aborted)throw new DOMException('Aborted','AbortError')}
async function verifiedBytes(row,signal){
 const url=sourceURL(row);live(signal);
 if(memory?.url===url&&memory.data.byteLength===row.bytes)return memory.data.slice();
 const res=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal});
 if(!res.ok||!res.body||!/^application\/pdf(?:;|$)/i.test(res.headers.get('content-type')||''))throw Error('daily_source_response');
 const length=res.headers.get('content-length');if(length!==null&&Number(length)!==row.bytes)throw Error('daily_source_length');
 const reader=res.body.getReader(),data=new Uint8Array(row.bytes);let offset=0;
 try{while(true){live(signal);const {done,value}=await reader.read();if(done)break;if(offset+value.length>data.length)throw Error('daily_source_overflow');data.set(value,offset);offset+=value.length}}
 finally{try{await reader.cancel()}catch(_){}}
 if(offset!==data.length)throw Error('daily_source_bytes');
 await verifySourceBytes(row,data,signal);
 // One exact public source in memory at a time; no persisted data or eager load.
 memory={url,data};return data.slice();
}
async function verifySourceBytes(row,data,signal){
 sourceURL(row);
 if(!(data instanceof Uint8Array)||data.byteLength!==row.bytes||new TextDecoder().decode(data.subarray(0,5))!=='%PDF-'||!crypto.subtle)throw Error('daily_source_bytes');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');live(signal);
 if(hash!==row.sha)throw Error('daily_source_hash');
 return data;
}

export function disposeCanvases(canvases){for(const c of canvases){c.width=0;c.height=0;c.remove()}}
export async function renderSource(row,{signal,localBytes}={}){
 const controller=new AbortController(),abort=()=>controller.abort(),timer=setTimeout(abort,25000);
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const stop=controller.signal;let loading=null,rendering=null;const canvases=[];
 const cancel=()=>{try{rendering?.cancel()}catch(_){}if(loading)void loading.destroy().catch(()=>{})};
 stop.addEventListener('abort',cancel,{once:true});
 try{
  sourceURL(row);live(stop);
  if(!Number.isInteger(row.pages)||row.pages<1||row.pages>1000||!Number.isInteger(row.width_mpt)||!Number.isInteger(row.height_mpt)||!Array.isArray(row.segments)||row.segments.length<1||row.segments.length>4)throw Error('invalid_daily_segments');
  let previous=0;
  for(const s of row.segments){if(!Number.isInteger(s.p)||s.p<=previous||s.p>row.pages||!Array.isArray(s.rect)||s.rect.length!==4||!s.rect.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i%2?row.height_mpt:row.width_mpt))||s.rect[2]<=s.rect[0]||s.rect[3]<=s.rect[1])throw Error('invalid_daily_segment');previous=s.p}
  const pdf=await import(new URL('pdf.min.mjs',VENDOR).href);live(stop);
  if(pdf.version!==PDF_VERSION)throw Error('daily_pdf_version');
  pdf.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',VENDOR).href;
  const data=localBytes===undefined?await verifiedBytes(row,stop):(await verifySourceBytes(row,localBytes,stop)).slice();
  loading=pdf.getDocument({data,enableXfa:false,isEvalSupported:false,useWasm:false,useSystemFonts:false,useWorkerFetch:false,stopAtErrors:true,disableAutoFetch:true,disableStream:true,disableRange:true,maxImageSize:8000000,canvasMaxAreaInBytes:32000000});
  const doc=await loading.promise;live(stop);
  if(doc.numPages!==row.pages)throw Error('daily_page_count');
  let pixels=0;
  for(const s of row.segments){
   const page=await doc.getPage(s.p);live(stop);
   const v=page.getViewport({scale:1});
   if(page.rotate!==0||Math.abs(v.width-row.width_mpt/1000)>.02||Math.abs(v.height-row.height_mpt/1000)>.02)throw Error('daily_page_geometry');
   const [x0,y0,x1,y1]=s.rect.map(z=>z/1000),w=x1-x0,h=y1-y0;
   // Fixed readability cap, never allocate a full page image or a device-DPR-sized buffer.
   const scale=Math.min(3,1200/w,Math.sqrt((MAX_PIXELS/row.segments.length-5000)/(w*h)));
   const canvas=document.createElement('canvas');canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
   pixels+=canvas.width*canvas.height;if(pixels>MAX_PIXELS||canvas.width<1||canvas.height<1)throw Error('daily_pixel_budget');
   canvases.push(canvas);canvas.setAttribute('role','img');canvas.style.cssText='display:block;width:100%;height:auto;max-width:720px;margin:0 auto;background:#fff';
   rendering=page.render({canvas,viewport:page.getViewport({scale}),transform:[1,0,0,1,-x0*scale,-y0*scale],annotationMode:pdf.AnnotationMode.DISABLE,background:'#ffffff'});
   await rendering.promise;live(stop);rendering=null;page.cleanup();
  }
  return canvases;
 }catch(error){disposeCanvases(canvases);throw error}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);stop.removeEventListener('abort',cancel);if(loading)try{await loading.destroy()}catch(_){}}
}

// Separate bounded public-download database. No private stores, cache scans,
// automatic eviction, or opening the database at startup.
const DAILY_DB='nh7-public-daily-downloads-v583',DAILY_LIMIT=2,DAILY_TOTAL=40*1024*1024;
const identity=['contract','kind','language','version','anchor','sha','bytes','pages','width_mpt','height_mpt'];
const sameIdentity=(a,b)=>identity.every(k=>a?.[k]===b?.[k]);
const api=()=>window.NH7PublicDailyV583;
const storageKey=r=>r.kind+':'+r.language+':'+r.version;
function openDailyDB(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(DAILY_DB,1);let settled=false;
  req.onupgradeneeded=()=>{req.result.createObjectStore('metadata',{keyPath:'key'});req.result.createObjectStore('bytes')};
  req.onerror=()=>{settled=true;reject(req.error)};
  req.onblocked=()=>{settled=true;reject(Error('daily_storage_blocked'))};
  req.onsuccess=()=>{const db=req.result;if(settled){db.close();return}db.onversionchange=()=>db.close();resolve(db)};
 });
}
function requestResult(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function txDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||Error('daily_storage_aborted'));tx.onerror=()=>reject(tx.error||Error('daily_storage_error'))})}
function storageMeta(m){
 const r=m?.record;
 return m&&Object.keys(m).sort().join(',')==='key,record,saved_at'&&typeof m.key==='string'&&r&&storageKey(r)===m.key&&['word','faith'].includes(r.kind)&&['fa','en','hr'].includes(r.language)&&typeof r.version==='string'&&/^[a-f0-9-]{36}$/i.test(r.version)&&Number.isInteger(r.bytes)&&r.bytes>=10&&r.bytes<=MAX_BYTES&&typeof m.saved_at==='string'&&Number.isFinite(Date.parse(m.saved_at));
}
function inventory(rows){
 if(!Array.isArray(rows)||rows.length>DAILY_LIMIT||!rows.every(storageMeta)||rows.reduce((n,m)=>n+m.record.bytes,0)>DAILY_TOTAL)throw Error('daily_storage_inventory');
 return rows;
}
async function readInventory(){
 const db=await openDailyDB();
 try{const tx=db.transaction('metadata','readonly');const done=txDone(tx);const rows=await requestResult(tx.objectStore('metadata').getAll(undefined,DAILY_LIMIT+1));await done;return inventory(rows)}
 finally{db.close()}
}
export async function savedDailyList(kind,language){
 if(!['word','faith'].includes(kind)||!['fa','en','hr'].includes(language))throw Error('daily_saved_filter');
 const rows=(await readInventory()).filter(x=>x.record.kind===kind&&x.record.language===language),valid=[];
 for(const m of rows){let damaged=false;try{await api().validateDownload(m.record)}catch(_){damaged=true}valid.push(Object.freeze({key:m.key,kind,language,version:m.record.version,sha:typeof m.record.sha==='string'?m.record.sha.slice(0,64):'',bytes:m.record.bytes,saved_at:m.saved_at,damaged}))}
 return valid;
}
function hasSpace(rows,row){
 const old=rows.find(m=>m.key===storageKey(row));
 if(old){if(!sameIdentity(old.record,row))throw Error('daily_saved_conflict');return true}
 return rows.length<DAILY_LIMIT&&rows.reduce((n,m)=>n+m.record.bytes,0)+row.bytes<=DAILY_TOTAL;
}
async function putDailyDownload(record,data,signal){
 if(!api().isAdmittedDownload(record))throw Error('daily_download_not_admitted');
 await api().validateDownload(record);await verifySourceBytes({...record,status:'ready'},data,signal);live(signal);
 const db=await openDailyDB();
 try{
  live(signal);const tx=db.transaction(['metadata','bytes'],'readwrite'),done=txDone(tx);done.catch(()=>{});
  const abort=()=>{try{tx.abort()}catch(_){}};signal?.addEventListener('abort',abort,{once:true});
  try{
   const ms=tx.objectStore('metadata'),bs=tx.objectStore('bytes'),rows=inventory(await requestResult(ms.getAll(undefined,DAILY_LIMIT+1)));live(signal);
   if(!hasSpace(rows,record))throw Error('daily_storage_capacity');
   const key=storageKey(record);ms.put({key,record,saved_at:new Date().toISOString()});bs.put(data,key);await done;
   return key;
  }catch(error){abort();await done.catch(()=>{});throw error}
  finally{signal?.removeEventListener('abort',abort)}
 }finally{db.close()}
}
// Only prepare executable bytes on explicit Save. Native packages ship these
// exact assets locally; an uncontrolled Web page can still retain the PDF but
// cannot claim cold-start offline readiness.
export async function prepareDailyOfflineRuntime(signal){
 const worker=navigator.serviceWorker?.controller;
 if(!worker)return false;
 const paths=[new URL(import.meta.url),new URL('pdf.min.mjs',VENDOR),new URL('pdf.worker.min.mjs',VENDOR)];
 for(const u of paths){
  live(signal);u.search='?nh7-daily-offline=1';
  const res=await fetch(u.href,{credentials:'omit',cache:'no-store',redirect:'error',signal});
  if(!res.ok||res.headers.get('X-NH7-Daily-Verified')!=='583')throw Error('daily_runtime_unavailable');
  await res.body?.cancel();
 }
 return true;
}
export async function saveDailyOffline(row,{signal}={}){
 if(!api().isCurrentRow(row)||navigator.onLine===false)throw Error('daily_download_not_current');
 const ctl=new AbortController(),cancel=()=>ctl.abort(),timer=setTimeout(cancel,40000);signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
 const stop=ctl.signal;
 try{
  live(stop);if(!hasSpace(await readInventory(),row))throw Error('daily_storage_capacity');
  await prepareDailyOfflineRuntime(stop);
  const record=await api().download(row,{signal:stop}),data=await verifiedBytes(row,stop);
  // Recheck pointer and exact day after transfer, before committing local copy.
  const current=await api().read(row.kind,row.language,row.date,{signal:stop});
  if(!sameIdentity(current,row)||JSON.stringify(current?.segments)!==JSON.stringify(row.segments))throw Error('daily_download_changed');
  return await putDailyDownload(record,data,stop);
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
}
export async function savedDailyRow(key,kind,language,date){
 if(!['word','faith'].includes(kind)||!['fa','en','hr'].includes(language)||typeof key!=='string')throw Error('daily_saved_filter');
 const m=(await readInventory()).find(x=>x.key===key&&x.record.kind===kind&&x.record.language===language);
 if(!m)throw Error('daily_saved_missing');
 const r=m.record,days=await api().validateDownload(r),pos=api().position(kind,date,r.anchor);
 if(!pos)return Object.freeze({contract:583,kind,language,date,anchor:r.anchor,status:'not_started'});
 return Object.freeze({...Object.fromEntries(identity.map(k=>[k,r[k]])),date,status:'ready',position:Object.freeze(pos),segments:days[pos.day-1]});
}
export async function savedDailyBytes(key,row,{signal}={}){
 live(signal);const db=await openDailyDB();let m,data;
 try{const tx=db.transaction(['metadata','bytes'],'readonly'),done=txDone(tx),mp=requestResult(tx.objectStore('metadata').get(key)),bp=requestResult(tx.objectStore('bytes').get(key));[m,data]=await Promise.all([mp,bp]);await done}
 finally{db.close()}
 if(!storageMeta(m)||!sameIdentity(m.record,row)||key!==storageKey(row))throw Error('daily_saved_mismatch');
 const days=await api().validateDownload(m.record),pos=api().position(row.kind,row.date,row.anchor);
 if(!pos||JSON.stringify(pos)!==JSON.stringify(row.position)||JSON.stringify(days[pos.day-1])!==JSON.stringify(row.segments))throw Error('daily_saved_mismatch');
 return verifySourceBytes(row,data,signal);
}
export async function removeDailyOffline(key,kind,language){
 if(typeof key!=='string'||!['word','faith'].includes(kind)||!['fa','en','hr'].includes(language)||!key.startsWith(kind+':'+language+':'))throw Error('daily_saved_filter');
 const db=await openDailyDB();
 try{
  const tx=db.transaction(['metadata','bytes'],'readwrite'),done=txDone(tx);done.catch(()=>{});
  try{const ms=tx.objectStore('metadata'),m=await requestResult(ms.get(key));
   if(!m||m.key!==key||m.record?.kind!==kind||m.record?.language!==language)throw Error('daily_saved_missing');
   ms.delete(key);tx.objectStore('bytes').delete(key);await done;
  }catch(error){try{tx.abort()}catch(_){}await done.catch(()=>{});throw error}
 }finally{db.close()}
}
