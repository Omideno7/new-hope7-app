/* Review-only adapter: exact ID+language, no caller-supplied path, one bounded signature. */
const ORIGINS=new Set(['https://omideno7.github.io','https://omideno7church.com','http://localhost','https://localhost','capacitor://localhost']);
const HOST='https://gpzcwffxnddhaeaogdyo.supabase.co';
const LANG=new Set(['fa','en','hr']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TTL=900;
function validPath(path){return typeof path==='string'&&path.startsWith('messages/')&&path.length<=1024&&/\.(mp3|m4a)$/i.test(path)&&!/[\x00-\x1f\x7f%?#\\]/.test(path)&&!path.includes('//')&&!/(^|\/)\.{1,2}(\/|$)/.test(path)}
function validSigned(value,path){try{const u=new URL(value);const prefix='/storage/v1/object/sign/church-audio/';return u.origin===HOST&&!u.username&&!u.password&&u.pathname.startsWith(prefix)&&decodeURIComponent(u.pathname.slice(prefix.length))===path&&!!u.searchParams.get('token')&&!u.hash}catch{return false}}
async function boundedJSON(req){if(!req.body)throw Error('invalid');const reader=req.body.getReader(),chunks=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>512){await reader.cancel();throw Error('invalid')}chunks.push(value)}const all=new Uint8Array(total);let at=0;for(const x of chunks){all.set(x,at);at+=x.byteLength}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all))}finally{reader.releaseLock()}}
export async function handlePublicSermonSign(req,{lookup,sign}){
 const origin=req.headers.get('origin');const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};if(origin&&ORIGINS.has(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='apikey, authorization, content-type, x-client-info';headers['Access-Control-Allow-Methods']='POST, OPTIONS'}
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply(405,{code:'method_not_allowed'});
 if(origin&&!ORIGINS.has(origin))return reply(403,{code:'origin_denied'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return reply(415,{code:'json_required'});
 let body;try{body=await boundedJSON(req)}catch{return reply(400,{code:'invalid_request'})}
 if(!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).sort().join(',')!=='language,sermon_id'||typeof body.sermon_id!=='string'||!UUID.test(body.sermon_id)||!LANG.has(body.language))return reply(400,{code:'invalid_request'});
 try{
  const objectPath=await lookup(body.sermon_id,body.language);
  if(!validPath(objectPath))return reply(404,{code:'sermon_unavailable'});
  const signedUrl=await sign(objectPath,TTL);
  if(!validSigned(signedUrl,objectPath))return reply(503,{code:'sermon_temporarily_unavailable'});
  return reply(200,{sermon_id:body.sermon_id,language:body.language,audio_url:signedUrl,expires_in:TTL});
 }catch{return reply(503,{code:'sermon_temporarily_unavailable'})}
}
