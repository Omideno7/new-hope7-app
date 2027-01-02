/* New Hope 7 — isolated release core cache v4.0.3 */
'use strict';
// Issue #115 UI refresh: recache localized assets with the existing cache/storage contract.

const NH7_RELEASE_CORE_VERSION='5.7.1-user-writing-direction';
const NH7_RELEASE_CORE_CACHE='nh7-release-core-v571-wave4-notifications-wave5-documents-wave6-user-app-wave65-security-wave7-platform-wave75-documents-wave8-reconnect';
const NH7_RELEASE_DATA_CACHE='nh7-data-stable-v329';
const NH7_RELEASE_ASSETS=[
  './js/document-studio-v2/issuance.mjs',
  './js/nh7-admin-audio-cost-wave75.js',
  './js/nh7-platform-wave7.js',
  './css/nh7-platform-wave7.css',
  './js/nh7-security-registration-wave65.js',
  './js/nh7-admin-delete-wave65.js',
  './document-studio.html',
  './document-output.html',
  './document-verify.html',
  './my-documents.html',
  './css/document-studio-v2.css',
  './js/vendor/document-qrcode-1.5.4.js',
  './js/document-studio-v2/model.mjs',
  './js/document-studio-v2/catalog.mjs',
  './js/document-studio-v2/ui.mjs',
  './js/document-studio-v2/api.mjs',
  './js/document-studio-v2/editor.mjs',
  './js/document-studio-v2/renderer.mjs',
  './js/document-studio-v2/output.mjs',
  './js/document-studio-v2/output-page.mjs',
  './js/document-studio-v2/verification.mjs',
  './js/document-studio-v2/archive.mjs',
  './js/document-studio-v2/archive-entry.mjs',
  './js/document-studio-v2/admin-entry.mjs',
  './js/document-studio-v2/resource.mjs',
  './js/nh7-notification-contract-wave4.js',
  './js/nh7-notification-intents-wave4.js',
  './js/nh7-admin-workspace-wave3.js',

  './',
  './index.html',
  './app-v239.html',
  './reset-password.html',
  './manifest.json',
  './version.json',
  './offline/index.html',
  './assets/logo.png',
  './assets/new-hope7-logo-1024.png',
  './assets/new-hope7-logo-512.png',
  './assets/new-hope7-logo-192.png',
  './assets/new-hope7-logo-180.png',
  './css/styles.css',
  './css/v2.2.0.css',
  './css/v2.2.2.css',
  './css/v2.2.3.css',
  './css/v2.2.4.css',
  './css/v2.3.0-access-bible.css',
  './css/v2.3.4-my-notes.css',
  './css/nh7-book-reader-v280.css',
  './css/nh7-library-collections-v322.css',
  './css/nh7-secure-media-v270.css',
  './css/nh7-secure-media-watermark-v272.css',
  './css/nh7-apocrypha-v270.css',
  './css/nh7-spiritual-plans-v240.css',
  './css/nh7-appearance-v427.css',
  './css/nh7-bible-keywords-v450.css',
  './js/nh7-batch3a-v581.js',
  './js/nh7-church-connect-batch3b.js',
  './js/nh7-settings-storage-batch4.js',
  './js/nh7-settings-batch4.js',
  './css/nh7-settings-appearance-batch4.css',
  './css/nh7-church-connect-batch3b.css',
  './js/nh7-school-cycles-v580.js',
  './js/nh7-admin-school-cycles-v580.js',
  './js/nh7-security-core-v340.js',
  './js/nh7-qna-i18n-v341.js',
  './js/nh7-offline-startup-v327.js',
  './js/nh7-auto-update-v335.js',
  './js/nh7-notifications-zagreb-v334.js',
  './js/nh7-offline-core-v327.js',
  './js/nh7-offline-data-v422.js',
  './js/nh7-audio-route-stability-v423.js',
  './js/nh7-sermon-catalog-hotfix-v424.js',
  './js/nh7-library-security-v125.js',
  './js/nh7-performance-wave1.js',
  './js/nh7-local-first-wave2.js',
  './js/nh7-access-bootstrap-v230.js',
  './js/nh7-auth-signup-guard-v343.js',
  './js/nh7-registration-canonical-v353.js',
  './js/nh7-school-registration-v342.js',
  './js/nh7-registration-final-guard-v401.js',
  './js/nh7-registration-repeat-guard-v402.js',
  './js/nh7-offline-playback-bridge-v332.js',
  './js/nh7-offline-persistence-v323.js',
  './js/nh7-auth-recovery-v342.js',
  './js/nh7-audio-classic-v484.js',
  './js/nh7-audio-miniplayer-v487.js',
  './js/nh7-profile-photo-guard-v563.js',
  './js/nh7-bible-deeplink-v565.js',
  './js/nh7-finalqa-v558.js',
  './js/nh7-profile-photo-v563.js',
  './js/nh7-profile-photo-v564.js',
  './js/nh7-global-search-direct-v562.js',
  './js/nh7-sermon-social-v443.js',
  './js/nh7-sermon-list-detail-v445.js',
  './js/nh7-note-text-v501.js',
  './js/nh7-audio-library-v500.js',
  './js/nh7-community-v502.js',
  './js/nh7-exam-review-v566.js',
  './js/nh7-user-context-wave6.js',
  './css/nh7-user-app-wave6.css',
  './js/app.js',
  './js/nh7-media-player-v500.js',
  './js/nh7-user-writing-direction-v571.js',
  './js/nh7-bible-keywords-v451.js',
  './js/nh7-settings-controller-v403.js',
  './js/nh7-settings-account-v252.js',
  './js/nh7-delete-account-v253.js',
  './js/nh7-app-enhancements-v230.js',
  './js/nh7-my-notes-v234.js',
  './js/nh7-book-reader-v283.js',
  './js/nh7-book-reading-telemetry-v490.js',
  './js/nh7-library-language-v321.js',
  './js/nh7-library-collections-v322.js',
  './js/nh7-school-media-session-v262.js',
  './js/nh7-secure-media-v270.js',
  './js/nh7-secure-media-fix-v271.js',
  './js/nh7-large-mov-native-fallback-v273.js',
  './js/nh7-secure-media-watermark-v272.js',
  './js/nh7-apocrypha-v270.js',
  './js/nh7-protected-audio-gate-v316.js',
  './js/nh7-ui-stability-v329.js',
  './js/nh7-push-account-bind-v364.js',
  './js/nh7-inbox-badge-sync-v418.js',
  './js/nh7-school-exam-v344.js',
  './js/nh7-school-path-v351.js',
  './js/nh7-spiritual-plans-v412.js',
  './js/nh7-fasting-practical-note-removal-v413.js',
  './data/app/opening_messages_365.json',
  './data/church/church_config.json',
  './data/church/about.json',
  './data/daily/daily_word_365.json',
  './data/daily/faith_proclamations_365.json',
  './data/daily/daily_juice_365.json',
  './data/gratitude/gratitude_plan_30_days.json',
  './data/salvation/need_salvation.json',
  './data/community/testimony_guide_v502.json',
  './data/school/school_content.json',
  './data/bible/plans/reading_plans_1yr_2yr.json',
  './data/bible/groups/bible_group_01_18.json',
  './data/bible/groups/bible_group_19_39.json',
  './data/bible/groups/bible_group_40_66.json',
  './data/bible/keywords/bible_keywords_v450.json',
  './data/spiritual-plans/catalog.json',
  './data/spiritual-plans/prayer-30.json',
  './data/spiritual-plans/grace-14.json',
  './data/spiritual-plans/fasting-7.json',
  './data/spiritual-plans/fasting-types.json',
  './data/spiritual-plans/obedience-10.json',
  './data/spiritual-plans/salvation-10.json',
  './data/spiritual-plans/mind-renewal-days-01-07.json',
  './data/spiritual-plans/mind-renewal-days-08-14.json',
  './data/spiritual-plans/mind-renewal-days-15-18.json',
  './data/spiritual-plans/mind-renewal-days-19-22.json',
  './data/spiritual-plans/mind-renewal-days-23-26.json',
  './data/spiritual-plans/mind-renewal-days-27-30.json',
  './js/nh7-apocrypha-preview-v240.js',
  './js/nh7-apocrypha-actions-v393.js',
  './js/nh7-reader-ux-v251.js',
  './js/nh7-reader-toolbar-v452.js',
  './js/nh7-my-notes-categories-v452.js',
  './css/nh7-reader-toolbar-v452.css',
  './css/nh7-notes-categories-v452.css',
  './js/nh7-apocrypha-runtime-patch-v402.js',
  './js/nh7-apocrypha-reader-flow-v244.js',
  './js/nh7-saved-verses-chapter-v252.js',
  './js/nh7-apocrypha-inline-v392.js',
  './js/nh7-apocrypha-saved-nav-v394.js',
  './js/nh7-theme-studio-v453.js',
  './js/nh7-original-language-v453.js',
  './js/nh7-fonts-v454.js',
  './js/nh7-audio-quick-bible-v454.js',
  './css/nh7-theme-studio-v453.css',
  './css/nh7-study-reader-v453.css',
  './css/nh7-fonts-quick-bible-v454.css',
  './data/lexicon/original-language-core-v454.json',
  './assets/fonts/v453/estedad.woff2',
  './assets/fonts/v453/inter.woff2',
  './assets/fonts/v453/lora.woff2',
  './assets/fonts/v453/manifest.json',
  './assets/fonts/v453/notonaskharabic.woff2',
  './assets/fonts/v453/nunitosans.woff2',
  './assets/fonts/v453/vazirmatn.woff2',
  './assets/fonts/v454/amiri.woff2',
  './assets/fonts/v454/manifest.json',
  './assets/fonts/v454/markazitext.woff2',
  './js/nh7-header-date-v455.js',
  './css/nh7-header-date-v455.css',
  './css/nh7-navigation-v456.css',
  './css/nh7-theme-gallery-v457.css',
  './css/nh7-appearance-personalization-v514.css',
  './css/nh7-icons-v517.css',
  './css/nh7-player-volume-v521.css',
  './js/nh7-appearance-personalization-v514.js',
  './js/nh7-appearance-i18n-v515.js',
  './js/nh7-icons-v517.js',
  './js/nh7-celebrations-v464.js',
  './css/nh7-celebrations-v464.css',
  './css/nh7-growth-v463.css',
  './js/nh7-school-drafts-v468.js',
  './js/nh7-store-review-v469.js',
  './css/nh7-store-review-v469.css',
  './js/nh7-soul-winning-v472.js',
  './css/nh7-soul-winning-v472.css',
  './js/nh7-adaptive-layout-v570.js',
  './js/nh7-student-identity-v127.js'
];
function nh7ReleaseKey(raw){const u=new URL(raw,self.registration.scope);return new Request(u.origin+u.pathname,{method:'GET'})}
async function nh7CacheReleaseCore(){const core=await caches.open(NH7_RELEASE_CORE_CACHE),data=await caches.open(NH7_RELEASE_DATA_CACHE);let cached=0,failed=[];for(const path of NH7_RELEASE_ASSETS){try{const response=await fetch(new URL(path,self.registration.scope).href,{cache:'no-store'});if(!response.ok){failed.push(path);continue}const target=path.includes('/data/')||path.endsWith('.json')?data:core;await target.put(nh7ReleaseKey(path),response.clone());cached++}catch(_){failed.push(path)}}return{ok:failed.length===0,cached,total:NH7_RELEASE_ASSETS.length,failed}}
self.addEventListener('install',event=>event.waitUntil(nh7CacheReleaseCore().catch(()=>null)));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('nh7-release-core-')&&k!==NH7_RELEASE_CORE_CACHE).map(k=>caches.delete(k)))})()));
self.addEventListener('message',event=>{const data=event.data||{};if(data.type!=='CACHE_RELEASE_CORE'&&data.type!=='RELEASE_CORE_STATUS')return;const port=event.ports?.[0];event.waitUntil((async()=>{try{if(data.type==='CACHE_RELEASE_CORE'){port?.postMessage(await nh7CacheReleaseCore());return}const cache=await caches.open(NH7_RELEASE_CORE_CACHE),keys=await cache.keys();port?.postMessage({ok:true,cached:keys.length,total:NH7_RELEASE_ASSETS.length,version:NH7_RELEASE_CORE_VERSION})}catch(error){port?.postMessage({ok:false,error:error?.message||String(error)})}})())});

const NH7_READER_RELEASE_PATHS_V452=new Set(["js/nh7-platform-wave7.js", "css/nh7-platform-wave7.css", "js/nh7-library-language-v321.js", "js/nh7-library-security-v125.js", "js/nh7-access-bootstrap-v230.js", "js/nh7-library-collections-v322.js", "js/nh7-book-reader-v283.js", "js/nh7-offline-persistence-v323.js", "js/nh7-community-v502.js", "js/nh7-exam-review-v566.js", "js/app.js", "js/nh7-bible-deeplink-v565.js", "js/nh7-app-enhancements-v230.js", "js/nh7-my-notes-v234.js", "js/nh7-apocrypha-preview-v240.js", "js/nh7-apocrypha-actions-v393.js", "js/nh7-reader-ux-v251.js", "js/nh7-reader-toolbar-v452.js", "js/nh7-my-notes-categories-v452.js", "css/nh7-reader-toolbar-v452.css", "css/nh7-notes-categories-v452.css", "js/nh7-apocrypha-v270.js", "js/nh7-theme-studio-v453.js", "js/nh7-original-language-v453.js", "js/nh7-fonts-v454.js", "js/nh7-audio-quick-bible-v454.js", "css/nh7-theme-studio-v453.css", "css/nh7-study-reader-v453.css", "css/nh7-fonts-quick-bible-v454.css", "data/lexicon/original-language-core-v454.json", "assets/fonts/v453/estedad.woff2", "assets/fonts/v453/inter.woff2", "assets/fonts/v453/lora.woff2", "assets/fonts/v453/manifest.json", "assets/fonts/v453/notonaskharabic.woff2", "assets/fonts/v453/nunitosans.woff2", "assets/fonts/v453/vazirmatn.woff2", "assets/fonts/v454/amiri.woff2", "assets/fonts/v454/manifest.json", "assets/fonts/v454/markazitext.woff2", "js/nh7-header-date-v455.js", "css/nh7-header-date-v455.css", "css/nh7-navigation-v456.css", "css/nh7-theme-gallery-v457.css", "css/nh7-appearance-personalization-v514.css", "css/nh7-icons-v517.css", "css/nh7-player-volume-v521.css", "js/nh7-appearance-personalization-v514.js", "js/nh7-appearance-i18n-v515.js", "js/nh7-icons-v517.js", "js/nh7-celebrations-v464.js", "css/nh7-celebrations-v464.css", "css/nh7-growth-v463.css", "js/nh7-school-path-v351.js", "js/nh7-settings-controller-v403.js", "js/nh7-audio-classic-v484.js", "js/nh7-audio-route-stability-v423.js", "js/nh7-school-drafts-v468.js", "js/nh7-store-review-v469.js", "css/nh7-store-review-v469.css", "js/nh7-soul-winning-v472.js", "css/nh7-soul-winning-v472.css", "js/nh7-adaptive-layout-v570.js"]);

NH7_READER_RELEASE_PATHS_V452.add('js/document-studio-v2/issuance.mjs');
NH7_READER_RELEASE_PATHS_V452.add('js/nh7-admin-audio-cost-wave75.js');
// Wave 1 rotates executable assets only; stable data/readers/downloads retain their caches.
for(const path of ['js/nh7-library-security-v125.js','js/nh7-reader-ux-v251.js','js/nh7-apocrypha-actions-v393.js','js/nh7-book-reader-v283.js','js/nh7-local-first-wave2.js','js/nh7-my-notes-v234.js','js/nh7-app-enhancements-v230.js','js/nh7-spiritual-plans-v240.js','js/nh7-spiritual-plans-v412.js','js/nh7-performance-wave1.js','js/nh7-media-player-v500.js','js/nh7-audio-miniplayer-v487.js','js/nh7-inbox-badge-sync-v418.js'])NH7_READER_RELEASE_PATHS_V452.add(path);
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url),scope=new URL(self.registration.scope);
  if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  const relative=url.pathname.slice(scope.pathname.length);
  if(!NH7_READER_RELEASE_PATHS_V452.has(relative))return;
  event.respondWith((async()=>{
    const cache=await caches.open(NH7_RELEASE_CORE_CACHE),key=nh7ReleaseKey(url.href),cached=await cache.match(key);
    if(cached)return cached;
    try{const response=await fetch(event.request,{cache:'no-store'});if(response.ok)await cache.put(key,response.clone());return response}
    catch(_){return new Response('',{status:503,headers:{'Content-Type':relative.endsWith('.css')?'text/css':relative.endsWith('.woff2')?'font/woff2':relative.endsWith('.json')?'application/json':'application/javascript'}})}
  })());
  event.stopImmediatePropagation();
});

// Batch4 on-demand manifest verification; no stale marker or cache-length readiness claim.
self.addEventListener('message',event=>{if(event.data?.type!=='BATCH4_CORE_STATUS')return;event.waitUntil((async()=>{try{const core=await caches.open(NH7_RELEASE_CORE_CACHE),data=await caches.open(NH7_RELEASE_DATA_CACHE);let cached=0;for(const path of NH7_RELEASE_ASSETS){const target=path.includes('/data/')||path.endsWith('.json')?data:core;if(await target.match(nh7ReleaseKey(path)))cached++}event.ports?.[0]?.postMessage({ok:true,cached,total:NH7_RELEASE_ASSETS.length,version:NH7_RELEASE_CORE_VERSION})}catch(_){event.ports?.[0]?.postMessage({ok:false,error:'core_status_unavailable'})}})())});

// The former public exam template contained an answer key. Retire only that exact
// origin/scope asset (including query variants), not private history or other caches.
function nh7RetiredExamUrl584(raw){try{const u=new URL(raw),target=new URL('data/school/foundation_exam_50_trilingual.json',self.registration.scope);return u.origin===target.origin&&u.pathname===target.pathname}catch(_){return false}}
self.addEventListener('fetch',event=>{if(event.request.method==='GET'&&nh7RetiredExamUrl584(event.request.url)){event.respondWith(Promise.resolve(new Response('',{status:410,headers:{'Cache-Control':'no-store'}})));event.stopImmediatePropagation()}});
self.addEventListener('activate',event=>event.waitUntil((async()=>{try{for(const name of await caches.keys()){if(!/^(?:nh7[-r]|omideno7-)/.test(name))continue;const cache=await caches.open(name);for(const request of await cache.keys()){if(nh7RetiredExamUrl584(request.url))await cache.delete(request)}}}catch(_){}})()));

// Daily visual reader optional executable cache. Only these three exact
// same-origin module URLs are admitted; no startup transfer or other data.
const NH7_DAILY_RUNTIME_CACHE='nh7-daily-runtime-v583';
const NH7_DAILY_RUNTIME_PINS=Object.freeze({
 'js/nh7-daily-source-reader-v583.mjs':['5ae7ffe00f3ea20fb9225b14e8b991a6dfc125643d14345872a73011f45d8f5e',13806],
 'assets/vendor/pdfjs-6.5.438/pdf.min.mjs':['522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42',537769],
 'assets/vendor/pdfjs-6.5.438/pdf.worker.min.mjs':['b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31',1327591]
});
async function nh7DailyVerifiedRuntime(response,pin){
 if(!response?.ok||!response.body||!/(?:java|ecma)script/i.test(response.headers.get('content-type')||''))return null;
 const reader=response.body.getReader(),data=new Uint8Array(pin[1]);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>data.length)return null;data.set(value,offset);offset+=value.length}}
 finally{try{await reader.cancel()}catch(_){}}
 if(offset!==data.length)return null;
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
 if(sha!==pin[0])return null;
 return new Response(data,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-NH7-Daily-Verified':'583'}});
}
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url),scope=new URL(self.registration.scope);
 if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 const relative=url.pathname.slice(scope.pathname.length);
 if(!Object.prototype.hasOwnProperty.call(NH7_DAILY_RUNTIME_PINS,relative))return;
 const pin=NH7_DAILY_RUNTIME_PINS[relative],save=url.search==='?nh7-daily-offline=1';
 event.stopImmediatePropagation();
 event.respondWith((async()=>{
  try{
   if(url.search&&!save)throw Error('daily_runtime_query');
   const key=new Request(url.origin+url.pathname),cache=await caches.open(NH7_DAILY_RUNTIME_CACHE);
   const cached=await nh7DailyVerifiedRuntime(await cache.match(key),pin);if(cached)return cached;
   // A bad or superseded cache entry is not executable, even when offline.
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
    const response=await fetch(key,{credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
    const verified=await nh7DailyVerifiedRuntime(response,pin);
    if(!verified)throw Error('daily_runtime_hash');
    if(save)await cache.put(key,verified.clone());
    return verified;
   }finally{clearTimeout(timer)}
  }catch(_){return new Response('',{status:503,headers:{'Content-Type':'application/javascript','Cache-Control':'no-store'}})}
 })());
});
