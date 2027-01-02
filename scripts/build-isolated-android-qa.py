#!/usr/bin/env python3
"""Build a private, network-denied Android layout QA APK from an exact reviewed export. Never publish or use owner signing keys."""
import argparse,hashlib,json,os,re,shutil,subprocess,sys,zipfile
from pathlib import Path
ID='com.omideno7.newhope7.qa.offline'
CAP='8.7.2';FILESYSTEM='8.1.3'
LOCK_PINS={'@capacitor/core':'sha512-0cVoop+A1cvGwkKUnZRAeqUHgNXXkwFfYTNQR+51Ar037+2M4GOq0dCeLOL7iqRHABogwsBaVDoMpJIn1knJHw==',
           '@capacitor/android':'sha512-X9ZGpz7UFBwJUHpQngEX7dVn1fcrjW/ZQ4nuLl61j74hVc4Yp9xuXhSgmgoizPC0AdUMXnA7gVqbw+lRehBLAA==',
           '@capacitor/cli':'sha512-mLRyzNS5lCsg7IygoxKryRSHniGs77Uw2UurXc63cve95oNfmba6KlMAfxY847VhIB96XQfuEZ6TRFhD6izreg=='}
ROOT=Path(__file__).resolve().parents[1]
def require(ok,message):
 if not ok: raise ValueError(message)
def digest(b):return hashlib.sha256(b).hexdigest()
def hashes(root):return {str(f.relative_to(root)):digest(f.read_bytes()) for f in root.rglob('*') if f.is_file() and not f.is_symlink()}
def run(cmd,cwd=None,env=None):subprocess.run(cmd,cwd=cwd,env=env,check=True)
def capture(cmd,cwd=None,env=None):return subprocess.check_output(cmd,cwd=cwd,env=env,text=True)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--export',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--sdk',type=Path,required=True);p.add_argument('--gradle',type=Path,required=True);p.add_argument('--npm-cache',type=Path,required=True);args=p.parse_args()
 exp=args.export.resolve();out=args.output.resolve();sdk=args.sdk.resolve();gradle=args.gradle.resolve();cache=args.npm_cache.resolve()
 require(not out.exists() and not out.is_relative_to(ROOT),'Use a new private wrapper directory outside the repo')
 java=Path(os.environ.get('JAVA_HOME','/missing')).resolve();require((java/'bin/javac').is_file(),'Set JAVA_HOME to a complete JDK21')
 require('21.' in capture([str(java/'bin/javac'),'-version']),'JDK21 required')
 require((sdk/'platforms/android-36/android.jar').is_file() and (sdk/'build-tools/36.0.0/aapt2').is_file() and (sdk/'licenses/android-sdk-license').is_file(),'Install official API36/build tools; accept SDK terms separately')
 require(gradle.is_file() and 'Gradle 8.14.3' in capture([str(gradle),'--version']),'Verified Gradle8.14.3 required')
 meta=json.loads((exp/'final-payload-metadata.json').read_text());source=meta.get('git_sha','');expected=meta.get('final_payload_file_sha256')
 require(meta.get('artifact_kind')=='exact-shared-native-QA-source-not-installable' and meta.get('source_mode')=='qa-only' and re.fullmatch('[a-f0-9]{40}',source),'Only reviewed QA source export')
 require(source==capture(['git','rev-parse','origin/develop^{commit}'],cwd=ROOT).strip(),'Export must match fetched develop')
 require(isinstance(expected,dict) and expected==hashes(exp/'www'),'Export runtime bytes differ')
 require('data/school/foundation_exam_50_trilingual.json' not in expected and not any(p.startswith('admin') for p in expected),'Retired/private content in export')
 out.mkdir(parents=True);shutil.copytree(exp/'www',out/'www');env=dict(os.environ,npm_config_cache=str(cache),ANDROID_HOME=str(sdk),ANDROID_SDK_ROOT=str(sdk),JAVA_HOME=str(java))
 pkg={'name':'new-hope7-offline-layout-qa','private':True,'version':'0.0.0','dependencies':{'@capacitor/android':CAP,'@capacitor/core':CAP,'@capacitor/filesystem':FILESYSTEM},'devDependencies':{'@capacitor/cli':CAP}}
 cfg={'appId':ID,'appName':'New Hope 7 · Offline QA','webDir':'www','server':{'androidScheme':'https','cleartext':False,'allowNavigation':[]},'android':{'backgroundColor':'#ffffff','webContentsDebuggingEnabled':False},'plugins':{'SystemBars':{'insetsHandling':'css'},'CapacitorHttp':{'enabled':False,'disabled':True},'CapacitorCookies':{'enabled':False,'disabled':True}}}
 (out/'package.json').write_text(json.dumps(pkg,indent=2)+'\n');(out/'capacitor.config.json').write_text(json.dumps(cfg,indent=2)+'\n')
 run(['npm','install','--ignore-scripts','--no-audit','--no-fund'],cwd=out,env=env)
 lock=json.loads((out/'package-lock.json').read_text());require(all(lock['packages']['node_modules/'+n]['version']==CAP and lock['packages']['node_modules/'+n]['integrity']==v for n,v in LOCK_PINS.items()),'Core dependency integrity mismatch')
 audit=subprocess.run(['npm','audit','--json'],cwd=out,env=env,capture_output=True,text=True);(out/'npm-audit.json').write_text(audit.stdout);require(audit.returncode==0 and json.loads(audit.stdout).get('metadata',{}).get('vulnerabilities',{}).get('total')==0,'Dependency audit failed; do not build')
 run([str(out/'node_modules/.bin/cap'),'add','android'],cwd=out,env=env)
 native=out/'android';manifest=native/'app/src/main/AndroidManifest.xml';s=manifest.read_text()
 require(s.count('<manifest xmlns:android="http://schemas.android.com/apk/res/android">')==1 and s.count('android:allowBackup="true"')==1 and s.count('<uses-permission android:name="android.permission.INTERNET" />')==1,'Unexpected wrapper manifest')
 s=s.replace('<manifest xmlns:android="http://schemas.android.com/apk/res/android">','<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">').replace('android:allowBackup="true"','android:allowBackup="false"\n        android:fullBackupContent="false"\n        android:usesCleartextTraffic="false"').replace('<uses-permission android:name="android.permission.INTERNET" />','<uses-permission android:name="android.permission.INTERNET" tools:node="remove" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" tools:node="remove" />');manifest.write_text(s)
 build=native/'app/build.gradle';s=build.read_text();require(s.count('versionName "1.0"')==1 and f'applicationId "{ID}"' in s,'Unexpected build template');build.write_text(s.replace('versionName "1.0"','versionName "0.0.0-offline-qa"'))
 require(not (native/'app/google-services.json').exists(),'Unexpected production provider configuration')
 (native/'local.properties').write_text('sdk.dir='+str(sdk)+'\n')
 # Caller must set a writable Gradle home/normal trusted proxy; no TLS bypass or automatic license acceptance.
 run([str(gradle),'--no-daemon','--console=plain','--max-workers=2','assembleDebug'],cwd=native,env=env)
 apk=native/'app/build/outputs/apk/debug/app-debug.apk';require(apk.is_file(),'Debug APK absent')
 aapt=sdk/'build-tools/36.0.0/aapt2';signer=sdk/'build-tools/36.0.0/apksigner'
 perms=capture([str(aapt),'dump','permissions',str(apk)],env=env);badging=capture([str(aapt),'dump','badging',str(apk)],env=env);tree=capture([str(aapt),'dump','xmltree',str(apk),'--file','AndroidManifest.xml'],env=env);sig=capture([str(signer),'verify','--verbose','--print-certs',str(apk)],env=env)
 for name,value in [('apk-permissions.txt',perms),('apk-badging.txt',badging),('apk-manifest-tree.txt',tree),('apk-signature.txt',sig)]:(out/name).write_text(value)
 require('android.permission.INTERNET' not in perms and 'android.permission.POST_NOTIFICATIONS' not in perms and f"name='{ID}'" in badging and "targetSdkVersion:'36'" in badging,'APK is not isolated')
 require('Android Debug' in sig and 'Verified using v2 scheme (APK Signature Scheme v2): true' in sig,'Expected debug signature not verified')
 for name in ('allowBackup','fullBackupContent','usesCleartextTraffic'):require(re.search(rf'{name}\([^)]*\)=false',tree),'Manifest false flag missing: '+name)
 with zipfile.ZipFile(apk) as z:
  prefix='assets/public/';names={n[len(prefix):] for n in z.namelist() if n.startswith(prefix) and not n.endswith('/')};require(names==set(expected)|{'cordova.js','cordova_plugins.js'},'Unexpected embedded file')
  require(all(digest(z.read(prefix+f))==h for f,h in expected.items()),'Embedded app bytes differ')
  installed=json.loads(z.read('assets/capacitor.config.json'));plugins=json.loads(z.read('assets/capacitor.plugins.json'));require(installed==cfg and len(plugins)==1 and plugins[0]['pkg']=='@capacitor/filesystem','Unexpected native provider or config')
 result={'source_sha':source,'purpose':'isolated offline layout QA debug; not release/full app','apk_sha256':digest(apk.read_bytes()),'bytes':apk.stat().st_size,'exact_payload_files':len(expected),'app_id':ID,'sdk_target':36,'runtime_dependencies':{'capacitor':CAP,'filesystem':FILESYSTEM},'package_lock_sha256':digest((out/'package-lock.json').read_bytes()),'no_internet_permission':True,'no_notification_permission':True,'no_owner_signing_key_used':True,'physical_installation':False,'store_upload':False};(out/'apk-verification.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
if __name__=='__main__':main()
