// REVIEW ONLY. Pure validation for a trusted publication process, never an exposed
// endpoint. Caller must authenticate owner, provide bounded PDF inspector and use
// service-only RPC after verification. No service credentials or writes here.
const ORIGIN='https://omideno7church.com', MONTH=/^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$/, SHA=/^[0-9a-f]{64}$/;
export function magazineAssetPaths(meta){
 if(!meta||!MONTH.test(meta.month)||!['fa','en','hr'].includes(meta.language)||!SHA.test(meta.sha)||!SHA.test(meta.cover_sha)||!Number.isInteger(meta.bytes)||meta.bytes<10||meta.bytes>20971520||!Number.isInteger(meta.pages)||meta.pages<1||meta.pages>300||typeof meta.legacy!=='boolean')throw Error('invalid_magazine_asset');
 const root=ORIGIN+'/assets/magazines/'+meta.month+'/'+meta.language+'/';
 return meta.legacy?{pdf:root+'magazine.pdf',cover:root+'cover.webp'}:{pdf:root+meta.sha+'/magazine.pdf',cover:root+meta.sha+'/cover-'+meta.cover_sha+'.webp'};
}
async function boundedBytes(response,size,type,exact=false){
 if(!response?.ok||!response.body||(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!==type)throw Error('magazine_mime');
 const len=response.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>size||(exact&&Number(len)!==size)))throw Error('magazine_length');
 const reader=response.body.getReader(),out=new Uint8Array(size);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>size)throw Error('magazine_overflow');out.set(value,offset);offset+=value.length}}
 finally{try{await reader.cancel()}catch{}}
 if(offset<12||exact&&offset!==size)throw Error('magazine_length');return out.slice(0,offset);
}
const sha256=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
export async function verifyMagazineAsset(meta,{fetchImpl=fetch,inspectPdf,signal}={}){
 const urls=magazineAssetPaths(meta);if(typeof inspectPdf!=='function')throw Error('pdf_inspector_required');
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),45000);
 const relay=()=>abort.abort();if(signal?.aborted)relay();else signal?.addEventListener('abort',relay,{once:true});
 try{
  const get=async(url)=>{const r=await fetchImpl(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:abort.signal});if(r.redirected||r.url&&r.url!==url)throw Error('magazine_redirect');return r};
  const pdf=await boundedBytes(await get(urls.pdf),meta.bytes,'application/pdf',true);
  if(new TextDecoder().decode(pdf.slice(0,5))!=='%PDF-'||await sha256(pdf)!==meta.sha)throw Error('magazine_pdf_checksum');
  const pages=await inspectPdf(pdf,{maxPages:300,signal:abort.signal});if(pages!==meta.pages||abort.signal.aborted)throw Error('magazine_pdf_pages');
  const cover=await boundedBytes(await get(urls.cover),2*1024*1024,'image/webp');
  if(new TextDecoder().decode(cover.slice(0,4))!=='RIFF'||new TextDecoder().decode(cover.slice(8,12))!=='WEBP'||await sha256(cover)!==meta.cover_sha||abort.signal.aborted)throw Error('magazine_cover_checksum');
  return {p_month:meta.month,p_language:meta.language,p_sha:meta.sha,p_bytes:meta.bytes,p_pages:meta.pages,p_cover_sha:meta.cover_sha,p_legacy:meta.legacy};
 }finally{clearTimeout(timeout);signal?.removeEventListener('abort',relay)}
}
