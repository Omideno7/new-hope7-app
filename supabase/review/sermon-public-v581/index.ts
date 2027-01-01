// REVIEW ONLY. Separate public Edge signer (verify_jwt=false only for this endpoint).
// Never replace the existing authenticated nh7-content-access or expose a service key.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { handlePublicSermonSign } from './guest-sign.mjs';
const url=Deno.env.get('SUPABASE_URL')||'';
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
Deno.serve(async (req:Request)=>{
 if(url!=='https://gpzcwffxnddhaeaogdyo.supabase.co'||!key)return new Response('{"code":"sermon_temporarily_unavailable"}',{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}});
 const server=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 return handlePublicSermonSign(req,{
  lookup:async(sermonId:string,language:string)=>{const {data,error}=await server.rpc('nh7_public_sermon_asset_v581',{p_sermon_id:sermonId,p_language:language});if(error)throw Error('lookup_failed');return data;},
  sign:async(path:string,ttl:number)=>{const {data,error}=await server.storage.from('church-audio').createSignedUrl(path,ttl);if(error)throw Error('sign_failed');return data?.signedUrl;},
 });
});
