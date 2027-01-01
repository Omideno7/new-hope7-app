// REVIEW ONLY. Server composition, not a deployed route. A bounded, isolated
// PDF inspector is required; do not instantiate on the client or in Edge
// before its runtime/resource constraints have been proven.
import {createMagazineVerificationGateway} from './verify-gateway.mjs';
const PREPARE='nh7_service_prepare_magazine_verification_v582',ATTEST='nh7_service_attest_magazine_draft_v582';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jwt=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const key=(x,prefix)=>typeof x==='string'&&x.length<=8192&&(x.startsWith(prefix)&&/^[A-Za-z0-9_-]+$/.test(x)||jwt.test(x));
const fail=()=>Error('magazine_provider_unconfirmed');
function requireLive(signal){if(signal.aborted)throw fail()}
async function boundedJSON(response,url,signal,limit){
 if(!response?.ok||response.redirected||response.url&&response.url!==url||!response.body||
  (response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json'){
  response?.body?.cancel().catch(()=>{});throw fail();
 }
 const length=response.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit)){response.body.cancel().catch(()=>{});throw fail()}
 const reader=response.body.getReader(),out=new Uint8Array(limit);let n=0;
 const stop=()=>reader.cancel().catch(()=>{});signal.addEventListener('abort',stop,{once:true});
 try{while(true){requireLive(signal);const {done,value}=await reader.read();requireLive(signal);if(done)break;if(n+value.length>limit)throw fail();out.set(value,n);n+=value.length}}
 finally{signal.removeEventListener('abort',stop);stop()}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.slice(0,n)));
}
export function createMagazineVerificationTransport({projectURL,publishableKey,serviceKey,allowedOrigins,inspectPdf,fetchImpl=fetch,providerTimeoutMs=6000,deadlineMs=55000}){
 // Only the configured hosted project root; never derive from a token, Origin,
 // body, forwarded header, or user-supplied URL.
 if(typeof projectURL!=='string'||!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(projectURL)||
 !key(publishableKey,'sb_publishable_')||!key(serviceKey,'sb_secret_')||publishableKey===serviceKey||
 !Number.isInteger(providerTimeoutMs)||providerTimeoutMs<1||providerTimeoutMs>6000||
 typeof fetchImpl!=='function'||typeof inspectPdf!=='function')throw Error('invalid_verification_transport');
 const base=projectURL.replace(/\/$/,'');
 // New secret keys belong only in apikey. Legacy service JWT needs Authorization.
 const serviceHeaders={'apikey':serviceKey,'Content-Type':'application/json','Accept':'application/json'};
 if(jwt.test(serviceKey))serviceHeaders.Authorization='Bearer '+serviceKey;
 async function provider(path,headers,method,data,signal,limit){
  requireLive(signal);const url=base+path,controller=new AbortController();
  const stop=()=>controller.abort(),timer=setTimeout(stop,providerTimeoutMs);
  signal.addEventListener('abort',stop,{once:true});
  // Deadline also rejects if a transport ignores cancellation; never retries a
  // request because a lost attestation response can mean a committed write.
  let rejectAbort;
  const aborted=new Promise((_,reject)=>{rejectAbort=()=>reject(fail());controller.signal.addEventListener('abort',rejectAbort,{once:true})});
  try{
   return await Promise.race([aborted,(async()=>{
    requireLive(controller.signal);
    const response=await fetchImpl(url,{method,headers,body:data===undefined?undefined:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
    if(controller.signal.aborted){response?.body?.cancel().catch(()=>{});throw fail()}
    return boundedJSON(response,url,controller.signal,limit);
   })()]);
  }finally{clearTimeout(timer);signal.removeEventListener('abort',stop);controller.signal.removeEventListener('abort',rejectAbort);stop()}
 }
 async function auth(token,signal){
  if(typeof token!=='string'||!jwt.test(token)||token.length>8192)throw fail();
  const result=await provider('/auth/v1/user',{'apikey':publishableKey,'Authorization':'Bearer '+token,'Accept':'application/json'},'GET',undefined,signal,65536);
  // Only the identity from verified Auth. SQL separately requires active,
  // confirmed owner membership; no use of editable metadata or JWT claims.
  if(!result||typeof result.id!=='string'||!UUID.test(result.id)||result.is_anonymous===true)throw fail();
  return {id:result.id};
 }
 // Gateway creates request-local state. No shared identity, bearer or receipt.
 return async req=>{
  let verifiedToken=null,verifiedID=null;
  const gateway=createMagazineVerificationGateway({allowedOrigins,deadlineMs,inspectPdf,fetchImpl,
   verifiedUser:async(token,signal)=>{const u=await auth(token,signal);verifiedToken=token;verifiedID=u.id;return u},
   prepare:async(args,signal)=>{
    if(!verifiedID||args.p_actor!==verifiedID)throw fail();
    return provider('/rest/v1/rpc/'+PREPARE,serviceHeaders,'POST',args,signal,1024);
   },
   attest:async(args,signal)=>{
    if(!verifiedToken||args.p_actor!==verifiedID||(await auth(verifiedToken,signal)).id!==verifiedID)throw fail();
    requireLive(signal);
    return provider('/rest/v1/rpc/'+ATTEST,serviceHeaders,'POST',args,signal,1024);
   }
  });
  return gateway(req);
 };
}
