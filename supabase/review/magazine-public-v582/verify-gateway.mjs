// REVIEW ONLY. Server-only handler factory; no live routes or credentials.
// Adapter must verify JWT with Supabase Auth and call the dedicated service-only
// prepare/attest RPCs, never accept actor, URL or role from the request.
import {verifyMagazineAsset,magazineAssetPaths} from './verify-asset.mjs';
const keys='bytes,cover_sha,expected_revision,language,legacy,month,pages,sha';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY=1024,MAX_TOKEN=8192;
function validate(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!==keys||
 typeof input.month!=='string'||typeof input.sha!=='string'||typeof input.cover_sha!=='string'||
 !Number.isInteger(input.expected_revision)||input.expected_revision<1||input.expected_revision>2147483647)throw Error('invalid_request');
 const {expected_revision,...meta}=input;magazineAssetPaths(meta);return {expected_revision,meta};
}
function live(signal){if(signal.aborted)throw Error('request_aborted')}
async function body(req,signal){
 if((req.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json'||!req.body)throw Error('invalid_request');
 const contentLength=req.headers.get('content-length');
 if(contentLength!==null&&(!/^\d+$/.test(contentLength)||Number(contentLength)>MAX_BODY))throw Error('invalid_request');
 const reader=req.body.getReader(),out=new Uint8Array(MAX_BODY);let n=0;
 const stop=()=>{reader.cancel().catch(()=>{})};signal.addEventListener('abort',stop,{once:true});
 try{while(true){live(signal);const {done,value}=await reader.read();live(signal);if(done)break;if(n+value.length>MAX_BODY)throw Error('invalid_request');out.set(value,n);n+=value.length}}
 finally{signal.removeEventListener('abort',stop);try{await reader.cancel()}catch(_){}}
 return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.slice(0,n))));
}
const rpcArgs=(actor,rev,m)=>({p_actor:actor,p_month:m.month,p_expected_revision:rev,p_language:m.language,p_sha:m.sha,p_bytes:m.bytes,p_pages:m.pages,p_cover_sha:m.cover_sha,p_legacy:m.legacy});
export function createMagazineVerificationGateway({allowedOrigins,verifiedUser,prepare,attest,inspectPdf,fetchImpl=fetch,deadlineMs=55000}){
 if(!Array.isArray(allowedOrigins)||!allowedOrigins.length||allowedOrigins.some(o=>typeof o!=='string'||o==='*'||o==='null')||
 ![verifiedUser,prepare,attest,inspectPdf,fetchImpl].every(f=>typeof f==='function')||
 !Number.isInteger(deadlineMs)||deadlineMs<1||deadlineMs>55000)throw Error('invalid_gateway_configuration');
 const origins=new Set(allowedOrigins);
 return async req=>{
  const origin=req.headers.get('origin'),allowed=!!origin&&origins.has(origin);
  const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','Vary':'Origin'};
  if(allowed)headers['Access-Control-Allow-Origin']=origin;
  const reply=(status,code,extra={})=>new Response(JSON.stringify({ok:status===200,code,...extra}),{status,headers});
  // No wildcard or null origin. Non-browser server callers still require Auth.
  if(origin&&!allowed)return reply(403,'origin_denied');
  if(req.method==='OPTIONS'){
   if(!allowed||req.headers.get('access-control-request-method')!=='POST'||
   (req.headers.get('access-control-request-headers')||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean).some(h=>!['authorization','content-type','apikey'].includes(h)))return reply(403,'origin_denied');
   return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, content-type, apikey'}});
  }
  if(req.method!=='POST')return reply(405,'method_not_allowed');
  const token=(req.headers.get('authorization')||'').match(/^Bearer ([^\s]+)$/i)?.[1];
  if(!token||token.length>MAX_TOKEN)return reply(401,'auth_required');
  const abort=new AbortController(),relay=()=>abort.abort(),timer=setTimeout(relay,deadlineMs);
  if(req.signal.aborted)relay();else req.signal.addEventListener('abort',relay,{once:true});
  try{
   let parsed;try{parsed=await body(req,abort.signal)}catch(_){return reply(400,'invalid_request')}
   live(abort.signal);
   let user;try{user=await verifiedUser(token,abort.signal)}catch(_){return reply(401,'auth_required')}
   // Ignore all metadata, role claims and body-supplied identity.
   if(!user||typeof user.id!=='string'||!uuid.test(user.id))return reply(401,'auth_required');
   const args=rpcArgs(user.id,parsed.expected_revision,parsed.meta);live(abort.signal);
   let admitted;try{admitted=await prepare(args,abort.signal)}catch(_){return reply(403,'verification_not_allowed')}
   if(admitted!==true)return reply(429,'verification_limited');
   live(abort.signal);
   const v=await verifyMagazineAsset(parsed.meta,{fetchImpl,inspectPdf,signal:abort.signal});
   // The verifier emits the exact asset fields only. Check it before invoking
   // the atomic, owner/draft-revalidating service-only attestation RPC.
   if(Object.entries(v).some(([k,val])=>args[k]!==val)||Object.keys(v).length!==7)throw Error('verification_mismatch');
   live(abort.signal);
   const receipt=await attest(args,abort.signal);
   if(!receipt||receipt.contract!==582||receipt.verified!==true||receipt.month!==args.p_month||receipt.language!==args.p_language||receipt.sha!==args.p_sha)throw Error('verification_not_confirmed');
   live(abort.signal);
   return reply(200,'verified',{contract:582,month:args.p_month,language:args.p_language,sha:args.p_sha});
  }catch(_){return reply(409,'verification_not_confirmed')}
  finally{clearTimeout(timer);req.signal.removeEventListener('abort',relay)}
 };
}
