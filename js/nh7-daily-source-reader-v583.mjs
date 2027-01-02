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
 if(offset!==data.length||new TextDecoder().decode(data.subarray(0,5))!=='%PDF-'||!crypto.subtle)throw Error('daily_source_bytes');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');live(signal);
 if(hash!==row.sha)throw Error('daily_source_hash');
 // One exact public source in memory at a time; no persisted data or eager load.
 memory={url,data};return data.slice();
}
export function disposeCanvases(canvases){for(const c of canvases){c.width=0;c.height=0;c.remove()}}
export async function renderSource(row,{signal}={}){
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
  const data=await verifiedBytes(row,stop);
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
