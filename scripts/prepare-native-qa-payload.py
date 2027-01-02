#!/usr/bin/env python3
"""Export only the reviewed shared app payload for isolated native QA. No build, network, signing or deployment."""
import argparse, datetime, hashlib, io, json, os, posixpath, re, subprocess, sys, tarfile, tempfile
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
ROOT=Path(__file__).resolve().parents[1]
MANIFEST='scripts/native-qa-public-files-v585.json'
RETIRED='data/school/foundation_exam_50_trilingual.json'
PINS={'pdf.min.mjs':'522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42',
      'pdf.worker.min.mjs':'b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31',
      'LICENSE':'0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594'}
VENDOR_ROOT='assets/vendor/pdfjs-6.5.438/'
MANDATORY={'index.html','app-v239.html','js/app.js','manifest.json','version.json','service-worker.js','sw-release-core-v403.js','sw-offline-v329.js','js/nh7-daily-source-reader-v583.mjs'}
def require(ok,message):
 if not ok: raise ValueError(message)
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT)
def digest(data):return hashlib.sha256(data).hexdigest()
def read_list(raw):
 paths=json.loads(raw);require(isinstance(paths,list) and all(isinstance(p,str) for p in paths),'Invalid file list')
 require(paths==sorted(set(paths)) and 0<len(paths)<=500,'File list must be explicit, sorted, unique and bounded')
 for name in paths:
  p=PurePosixPath(name);require(not p.is_absolute() and '..' not in p.parts and '\\' not in name and not name.startswith(('admin','docs/','qa/','scripts/','supabase/','validation/','watchos/','.')) and name!=RETIRED,'Private/retired/unsafe source path: '+name)
 require(MANDATORY<=set(paths),'Mandatory runtime file missing');return paths
class Assets(HTMLParser):
 def __init__(self):super().__init__();self.refs=[]
 def handle_starttag(self,tag,attrs):
  for k,v in attrs:
   if (tag,k) in [('script','src'),('link','href'),('img','src')] and v and not urlsplit(v).scheme and not v.startswith(('#','//')):self.refs.append(unquote(urlsplit(v).path))
def no_answer_keys(value):
 if isinstance(value,dict):
  for key,child in value.items():
   require(key.lower() not in {'correct','correct_index','correctindex','answer_key','answerkey','correct_answer','correctanswer','answer_index'} or child is None,'Answer-key material in public data')
   no_answer_keys(child)
 elif isinstance(value,list):
  for child in value:no_answer_keys(child)
def check_references(root,paths):
 selected=set(paths)
 for name in paths:
  p=root/name;require(p.is_file() and not p.is_symlink(),'Missing or nonregular path: '+name)
  if name.endswith('.html'):
   parser=Assets();parser.feed(p.read_text())
   for ref in parser.refs:
    rel=posixpath.normpath(posixpath.join(posixpath.dirname(name),ref));require(rel in selected,f'Missing entry dependency: {name} -> {rel}')
  if name.startswith('data/') and name.endswith('.json'):no_answer_keys(json.loads(p.read_text()))
 for worker in ('sw-release-core-v403.js','sw-offline-v329.js','service-worker.js'):
  refs=set(re.findall(r"['\"]\./([^'\"?]+\.(?:html|js|mjs|css|json|woff2|png|svg))(?=[?'\"])",(root/worker).read_text()));require(refs<=selected,'Missing worker dependency: '+worker+' '+str(sorted(refs-selected)))
def verify_retired(raw):
 row=json.loads(raw);require(row.get('retired') is True and not any(k in row for k in ('questions','correct','answer_key')),'Public exam template is not retired')
def actual_hashes(root):return {str(f.relative_to(root)):digest(f.read_bytes()) for f in sorted(root.rglob('*')) if f.is_file() and not f.is_symlink()}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--check-list',action='store_true',help='Check the current source selection only, without exporting');p.add_argument('--sha');p.add_argument('--pdfjs-package',type=Path);p.add_argument('--output',type=Path);args=p.parse_args()
 paths=read_list((ROOT/MANIFEST).read_bytes());verify_retired((ROOT/RETIRED).read_bytes());check_references(ROOT,paths)
 if args.check_list:
  require(not any((args.sha,args.pdfjs_package,args.output)),'List check cannot export');print('PASS explicit public native QA source list:',len(paths),'files; no answer key');return
 require(args.sha and args.pdfjs_package and args.output,'Provide --sha, --pdfjs-package, --output')
 sha=args.sha;require(re.fullmatch('[a-f0-9]{40}',sha) and sha==git('rev-parse','origin/develop^{commit}').decode().strip() and sha!=git('rev-parse','origin/main^{commit}').decode().strip(),'Only exact fetched develop is allowed for QA')
 require(git('show',sha+':'+MANIFEST)==(ROOT/MANIFEST).read_bytes(),'Selection manifest differs from exact Git source')
 verify_retired(git('show',sha+':'+RETIRED));out=args.output.resolve();package=args.pdfjs_package.resolve();require(not out.exists() and not out.is_relative_to(ROOT),'Use a new private export directory outside the repo')
 tracked={}
 for row in git('ls-tree','-rz',sha).split(b'\0'):
  if row:
   header,name=row.split(b'\t');mode,kind,blob=header.decode().split();tracked[name.decode()]=(mode,kind,blob)
 require(all(f in tracked and tracked[f][0] in ('100644','100755') and tracked[f][1]=='blob' for f in paths),'Missing/unapproved Git file mode')
 out.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='.nh7-qa-',dir=out.parent) as temp:
  work=Path(temp)/'result';work.mkdir();www=work/'www';www.mkdir()
  with tarfile.open(fileobj=io.BytesIO(git('archive',sha,'--',*paths))) as archive:archive.extractall(www,filter='data')
  actual=actual_hashes(www);require(set(actual)==set(paths),'Export does not match explicit path set')
  for f,h in actual.items():require(digest(git('cat-file','blob',tracked[f][2]))==h,'Git asset differs: '+f)
  check_references(www,paths)
  # Existing recorder remains in use for exact Git bytes; final manifest includes verified vendor distribution.
  for platform in ('ios','android'):
   subprocess.run([sys.executable,str(ROOT/'scripts/record-build-metadata.py'),'--payload',str(www),'--platform',platform,'--version','native-qa-unbuilt','--build',sha[:12],'--sha',sha,'--output',str(work/(platform+'-git-build-metadata.json'))],cwd=ROOT,check=True)
  subprocess.run([sys.executable,str(ROOT/'scripts/prepare-daily-pdf-vendor.py'),'--package',str(package),'--export',str(www)],cwd=ROOT,check=True)
  final=actual_hashes(www);vendor={VENDOR_ROOT+n:h for n,h in PINS.items()};require(set(final)==set(actual)|set(vendor) and all(final[f]==h for f,h in {**actual,**vendor}.items()),'Final payload integrity mismatch')
  meta={'schema_version':1,'artifact_kind':'exact-shared-native-QA-source-not-installable','git_sha':sha,'source_mode':'qa-only','captured_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'verified_git_files':actual,'pinned_distribution_files':vendor,'final_payload_file_sha256':final,'file_count':len(final),'bytes':sum(f.stat().st_size for f in www.rglob('*') if f.is_file()),'native_builds':0,'signatures':0,'physical_tests':0,'store_uploads':0,'embedded_version_json':json.loads((www/'version.json').read_text())}
  (work/'final-payload-metadata.json').write_text(json.dumps(meta,sort_keys=True,indent=2)+'\n');require(not out.exists(),'Output already exists');os.rename(work,out)
 print('PASS exact shared native QA payload:',len(final),'files',meta['bytes'],'bytes; no native build; SHA',sha)
if __name__=='__main__':main()
