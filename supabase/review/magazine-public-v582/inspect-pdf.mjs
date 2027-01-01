// REVIEW ONLY: Linux x86_64 isolated parser for the trusted server process.
// Never use in a browser/Edge or run an untrusted PDF outside the sandbox.
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,lstat,realpath} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';

export const QPDF_RELEASE=Object.freeze({
 version:'12.4.4',
 url:'https://github.com/qpdf/qpdf/releases/download/v12.4.4/qpdf-12.4.4-bin-linux-x86_64.zip',
 archiveSha256:'97a6a97d983827e9e89694b02936c41bd832af0646a7dd0058825cb4f6da4f04'
});
const FILES=Object.freeze({
 'bin/qpdf':'f69c3eb80251a0ce241a225c7c6dde860d5cc6049acdd33436cbc393609ee08e',
 'lib/libffi.so.8':'1ae3d582f75ac136e9ff223acf7e1a1c6fcea7dfd792f4b3b401888082e47ec8',
 'lib/libgnutls.so.30':'1333e5627c3e0c9c67079abf8f46df1e9369e4d6aed800723e852b657467fbb9',
 'lib/libhogweed.so.6':'5cf6f6da565d6f8132918f7c9b3558239e4193ea2299eb53082d92458f56b42e',
 'lib/libidn2.so.0':'a8e6f7c0d5770294830db63b7dc8fd005362e20b109c74ee600689d5f8317324',
 'lib/libjpeg.so.8':'21661bf728676700a61be235403cedc0c6f61247b45baa685904414a5ecd8f69',
 'lib/libnettle.so.8':'250d19ee04109927927fbbe8a3be63572cd242481dc6cb7106279461244ccf33',
 'lib/libp11-kit.so.0':'6f908a6c1cc40d0da1df4f921acedc39cab2a84e92146cbbecfeb58354f0ddc3',
 'lib/libqpdf.so.30.4.4':'dcfeb7be36f38fa8934c0f6993ae2c530249dd1778c079c5548de99462847761',
 'lib/libtasn1.so.6':'28a1d44689c3e88c0b8004d97387b75880e8d75e9d7ea8c968b29a3653caec52',
 'lib/libunistring.so.2':'a821050079d149d6f0a0e58fd90c27eba52f259da80075c6b96c965af0b4a224'
});
const SYSTEM_LIBS=['libstdc++.so.6','libgcc_s.so.1','libc.so.6','libz.so.1','libm.so.6','libgmp.so.10'];
const MAX_BYTES=20*1024*1024,MAX_OUTPUT=8192,DEADLINE=12000;
const fail=()=>Error('magazine_pdf_inspection_failed');
function live(signal){if(signal?.aborted)throw fail()}
async function pinnedRuntime(root){
 if(process.platform!=='linux'||process.arch!=='x64'||typeof root!=='string'||!isAbsolute(root)||await realpath(root)!==root)throw fail();
 const mounts=[];
 for(const [rel,hash] of Object.entries(FILES)){
  const file=join(root,rel),s=await lstat(file);
  if(!s.isFile()||s.size>8*1024*1024||await realpath(file)!==file||
   createHash('sha256').update(await readFile(file)).digest('hex')!==hash)throw fail();
  mounts.push('--ro-bind',file,'/opt/qpdf/'+rel);
 }
 return mounts;
}
// The subprocess has no inherited secret environment, no shell, no ambient
// descriptors, and an isolated PID/net/user/mount namespace. The only PDF is
// copied into a seekable read-only file in the sandbox via a pipe.
function sandboxRun(mounts,mode,bytes,signal){
 live(signal);
 const args=['--as=536870912:536870912','--cpu=4:4','--fsize=20971520:20971520','--nofile=64:64','--core=0:0','--',
  '/usr/bin/bwrap','--unshare-user','--unshare-net','--unshare-pid','--unshare-ipc','--unshare-uts',
  '--disable-userns','--cap-drop','ALL','--die-with-parent','--new-session','--clearenv','--setenv','LANG','C',
  '--dir','/opt/qpdf/bin','--dir','/opt/qpdf/lib','--dir','/lib64','--dir','/lib/x86_64-linux-gnu',
  '--ro-bind','/lib64/ld-linux-x86-64.so.2','/lib64/ld-linux-x86-64.so.2'];
 for(const n of SYSTEM_LIBS)args.push('--ro-bind','/lib/x86_64-linux-gnu/'+n,'/lib/x86_64-linux-gnu/'+n);
 args.push(...mounts,'--symlink','libqpdf.so.30.4.4','/opt/qpdf/lib/libqpdf.so.30');
 if(mode!=='version')args.push('--ro-bind-data','3','/input.pdf');
 args.push('--remount-ro','/','--chdir','/','--','/lib64/ld-linux-x86-64.so.2','--library-path','/opt/qpdf/lib:/lib/x86_64-linux-gnu','/opt/qpdf/bin/qpdf',
  ...(mode==='version'?['--version']:mode==='check'?['--check','/input.pdf']:['--show-npages','/input.pdf']));
 return new Promise((resolve,reject)=>{
  const child=spawn('/usr/bin/prlimit',args,{shell:false,env:{LANG:'C'},cwd:'/',stdio:['ignore','pipe','pipe',mode==='version'?'ignore':'pipe']});
  let failed=false,settled=false,n=0;const out=[],err=[];
  const stop=()=>{failed=true;child.kill('SIGKILL')};
  signal?.addEventListener('abort',stop,{once:true});
  const done=(code,signalled)=>{
   if(settled)return;settled=true;signal?.removeEventListener('abort',stop);
   if(failed||signalled||code!==0||signal?.aborted)return reject(fail());
   resolve({code,stdout:Buffer.concat(out).toString('utf8'),stderr:Buffer.concat(err).toString('utf8')});
  };
  const capture=(where,chunk)=>{n+=chunk.length;if(n>MAX_OUTPUT){stop();return}where.push(chunk)};
  child.stdout.on('data',chunk=>capture(out,chunk));child.stderr.on('data',chunk=>capture(err,chunk));
  child.on('error',()=>{failed=true;done(-1,true)});child.on('close',done);
  if(mode!=='version'){child.stdio[3].on('error',stop);child.stdio[3].end(bytes)}
  if(signal?.aborted)stop();
 });
}
// Kept separate for deterministic test of the orchestration; only the real
// factory below passes sandboxRun, and no service route is installed.
export async function inspectPdfWithRunner(pdf,{maxPages=300,signal,run,deadlineMs=DEADLINE}){
 if(!(pdf instanceof Uint8Array)||pdf.byteLength<10||pdf.byteLength>MAX_BYTES||
  Buffer.from(pdf.subarray(0,5)).toString()!=='%PDF-'||!Number.isInteger(maxPages)||maxPages<1||maxPages>300||
  !Number.isInteger(deadlineMs)||deadlineMs<1||deadlineMs>DEADLINE||typeof run!=='function')throw fail();
 live(signal);
 const controller=new AbortController(),relay=()=>controller.abort(),timer=setTimeout(relay,deadlineMs);
 signal?.addEventListener('abort',relay,{once:true});
 let rejectAbort;
 const aborted=new Promise((_,reject)=>{rejectAbort=()=>reject(fail());controller.signal.addEventListener('abort',rejectAbort,{once:true})});
 const execute=async mode=>{
  live(controller.signal);const r=await Promise.race([aborted,run(mode,pdf,controller.signal)]);
  live(controller.signal);
  if(!r||r.code!==0||typeof r.stdout!=='string'||typeof r.stderr!=='string'||r.stderr!==''||Buffer.byteLength(r.stdout)>MAX_OUTPUT)throw fail();
  return r.stdout;
 };
 try{
  // Reject even empty-password encrypted PDFs. --check validates structure and
  // streams; merely parsing page count would accept repaired malformed files.
  const check=await execute('check');
  if(!/^File is not encrypted\r?$/m.test(check)||!/^No syntax or stream encoding errors found;/m.test(check))throw fail();
  const count=await execute('pages');
  if(!/^[1-9][0-9]{0,2}\r?\n?$/.test(count))throw fail();
  const pages=Number(count);if(pages>maxPages)throw fail();
  return pages;
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',relay);controller.signal.removeEventListener('abort',rejectAbort);controller.abort()}
}
export async function createMagazineQpdfInspector({runtimeDir}){
 // Installation must be an operator-owned immutable directory from the pinned
 // archive; reject bad file hashes. Preflight requires real sandbox execution.
 const mounts=await pinnedRuntime(runtimeDir);
 const preflight=new AbortController(),timer=setTimeout(()=>preflight.abort(),4000);
 try{
  const result=await sandboxRun(mounts,'version',null,preflight.signal);
  if(result.stderr||!/^qpdf version 12\.4\.4\r?$/m.test(result.stdout))throw fail();
 }finally{clearTimeout(timer)}
 let busy=false;
 return async (pdf,{maxPages,signal}={})=>{
  if(busy)throw fail();busy=true;
  let pending=null;
  const run=(mode,bytes,s)=>{
   const job=sandboxRun(mounts,mode,bytes,s);pending=job;
   const closed=()=>{if(pending===job)pending=null};job.then(closed,closed);return job;
  };
  try{return await inspectPdfWithRunner(pdf,{maxPages,signal,run})}
  finally{
   // On a deadline the controller may reject before the child closes. Do not
   // admit another PDF until the killed process has actually exited.
   if(pending){const release=()=>{busy=false};pending.then(release,release)}else busy=false;
  }
 };
}
