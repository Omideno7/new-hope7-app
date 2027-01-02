import {mountMoreReviewV469} from './nh7-store-review-v469.js?v=4.6.9';
import {createSchoolDraftsV468} from './nh7-school-drafts-v468.js?v=4.6.8';
import {createSoulWinningV472} from './nh7-soul-winning-v472.js?v=4.7.2';
import {createBibleKeywordsV451} from './nh7-bible-keywords-v451.js?v=4.5.1';
import {createExamReviewV566} from './nh7-exam-review-v566.js?v=5.6.6';
// NH7 v2.2.3 targeted update: Bible navigation, protected content, reliable analytics, and secure PDF viewer.
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
const view = $('#view');
const STORE_PREFIX = 'nh7_';

const state = {
  lang: localStorage.getItem('nh7_lang') || 'en',
  route: 'home',
  params: {},
  stack: [],
  data: {},
  bible: { groups:{}, books:null, verses:null, book:null, chapter:null },
  dailyTab: 'word'
};


const schoolDraftsV468=createSchoolDraftsV468({account:()=>isAccountLoggedIn()?authSession()?.user:null,lang:()=>state.lang,cycle:()=>window.NH7SchoolCyclesV580?.cycleForView()||0});
const soulWinningV472=createSoulWinningV472({mount:()=>view,lang:()=>state.lang,navigate:(route,params,replace)=>navigate(route,params,replace)});
const nh7ExamReviewV566=createExamReviewV566({lang:()=>state.lang,html,localNum,questionText:examQuestionText,optionText:examOptionText});

const OFFLINE_MEDIA_PREFIX='nh7_offline_media_';
const NATIVE_OFFLINE_DIR='offline_media';
function capacitorPlugin(name){return window.Capacitor?.Plugins?.[name]||window.Capacitor?.[name]||null}
function isNativeCapacitor(){try{return !!(window.Capacitor?.isNativePlatform?.()||['ios','android'].includes(window.Capacitor?.getPlatform?.()))}catch(e){return false}}
function offlineMetaKey(url){const s=String(url||'');return OFFLINE_MEDIA_PREFIX+simpleHash(s)+'_'+s.length}
function offlineMeta(url){try{return JSON.parse(localStorage.getItem(offlineMetaKey(url))||'null')}catch(e){return null}}
function saveOfflineMeta(url,data){localStorage.setItem(offlineMetaKey(url),JSON.stringify(Object.assign({url,at:new Date().toISOString()},data||{})))}
function removeOfflineMeta(url){localStorage.removeItem(offlineMetaKey(url))}
function simpleHash(value){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16)}
(function migrateOfflineMediaKeys(){
  const marker='nh7_offline_media_key_v2';
  if(localStorage.getItem(marker)==='1')return;
  const remove=[];
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(k?.startsWith(OFFLINE_MEDIA_PREFIX))remove.push(k);
  }
  remove.forEach(k=>localStorage.removeItem(k));
  localStorage.setItem(marker,'1');
})();
function mediaExtension(url){try{const m=new URL(url,location.href).pathname.match(/\.([a-zA-Z0-9]{2,6})$/);if(m)return'.'+m[1].toLowerCase()}catch(e){}return'.bin'}
function nativeOfflinePath(url){return `${NATIVE_OFFLINE_DIR}/${simpleHash(url)}${mediaExtension(url)}`}
async function nativeFileUri(path){const F=capacitorPlugin('Filesystem');if(!F)throw new Error('Filesystem plugin unavailable');return(await F.getUri({directory:'DATA',path})).uri}
function playableNativeUri(uri){try{return window.Capacitor?.convertFileSrc?window.Capacitor.convertFileSrc(uri):uri}catch(e){return uri}}
async function ensureNativeOfflineDir(){const F=capacitorPlugin('Filesystem');if(!F)throw new Error('Filesystem plugin unavailable');try{await F.mkdir({directory:'DATA',path:NATIVE_OFFLINE_DIR,recursive:true})}catch(e){if(!String(e?.message||'').toLowerCase().includes('exist'))throw e}}
function swMessage(type,payload={}){return new Promise(async(resolve,reject)=>{if(!('serviceWorker'in navigator)){reject(new Error('Service worker unavailable'));return}try{const reg=await navigator.serviceWorker.ready;const target=navigator.serviceWorker.controller||reg.active||reg.waiting;if(!target){reject(new Error('Service worker is not active'));return}const channel=new MessageChannel();const timer=setTimeout(()=>reject(new Error('Offline request timed out')),120000);channel.port1.onmessage=e=>{clearTimeout(timer);const d=e.data||{};d.ok===false?reject(new Error(d.error||'Offline action failed')):resolve(d)};target.postMessage(Object.assign({type},payload),[channel.port2])}catch(e){reject(e)}})}
async function offlineMediaStatus(url){if(!url)return{cached:false};if(isNativeCapacitor()){const F=capacitorPlugin('Filesystem'),m=offlineMeta(url);if(!F||!m?.path)return{cached:false};try{const st=await F.stat({directory:'DATA',path:m.path});return{cached:true,bytes:Number(st?.size||m.bytes||0),path:m.path,uri:m.uri||''}}catch(e){removeOfflineMeta(url);return{cached:false}}}try{return await swMessage('MEDIA_STATUS',{url})}catch(e){return{cached:false}}}
async function nativeDownloadForOffline(url,title,button){const F=capacitorPlugin('Filesystem'),T=capacitorPlugin('FileTransfer');if(!F||!T)throw new Error('Native file plugins unavailable');await ensureNativeOfflineDir();const path=nativeOfflinePath(url),targetUri=await nativeFileUri(path);let handle=null;try{if(button&&T.addListener)handle=await T.addListener('progress',p=>{if(p?.type==='download'&&p.lengthComputable&&p.contentLength>0){const n=Math.min(100,Math.round(Number(p.bytes||0)/Number(p.contentLength)*100));button.textContent=(state.lang==='fa'?'در حال دانلود ':state.lang==='hr'?'Preuzimanje ':'Downloading ')+n+'%'}});await T.downloadFile({url,path:targetUri,progress:true,connectTimeout:60000,readTimeout:120000});const st=await F.stat({directory:'DATA',path});saveOfflineMeta(url,{title:title||'',path,uri:targetUri,bytes:Number(st?.size||0),native:true});return{bytes:Number(st?.size||0),path,uri:targetUri}}finally{try{await handle?.remove?.()}catch(e){}}}
async function downloadForOffline(url,title,button){if(!url)return;const original=button?.textContent||'';try{if(button){button.disabled=true;button.textContent=state.lang==='fa'?'در حال دانلود…':state.lang==='hr'?'Preuzimanje…':'Downloading…'}const r=isNativeCapacitor()?await nativeDownloadForOffline(url,title,button):await swMessage('DOWNLOAD_URL',{url,title:title||''});if(!isNativeCapacitor())saveOfflineMeta(url,{title:title||'',bytes:r.bytes||0,native:false});if(button){button.textContent=state.lang==='fa'?'دانلود شد ✓':state.lang==='hr'?'Preuzeto ✓':'Downloaded ✓';button.dataset.offlineCached='1'}}catch(e){console.warn('Offline download failed',e);const d=String(e?.message||'');alert(state.lang==='fa'?'دانلود آفلاین انجام نشد.'+(d?'\n'+d:''):state.lang==='hr'?'Izvanmrežno preuzimanje nije uspjelo.'+(d?'\n'+d:''):'Offline download failed.'+(d?'\n'+d:''));if(button)button.textContent=original}finally{if(button)button.disabled=false}}
async function removeOfflineDownload(url,button){try{if(isNativeCapacitor()){const F=capacitorPlugin('Filesystem'),m=offlineMeta(url);if(F&&m?.path)try{await F.deleteFile({directory:'DATA',path:m.path})}catch(e){}removeOfflineMeta(url)}else{await swMessage('REMOVE_URL',{url});removeOfflineMeta(url)}if(button){button.textContent=state.lang==='fa'?'دانلود برای آفلاین':state.lang==='hr'?'Preuzmi offline':'Download offline';button.dataset.offlineCached='0'}}catch(e){console.warn(e)}}
async function refreshOfflineButtons(){const bs=$$('[data-offline-download]:not([data-library-offline])');await Promise.all(bs.map(async b=>{const u=b.dataset.offlineDownload;if(!u)return;const st=await offlineMediaStatus(u);b.dataset.offlineCached=st.cached?'1':'0';b.textContent=st.cached?(state.lang==='fa'?'آفلاین آماده ✓':state.lang==='hr'?'Offline spremno ✓':'Offline ready ✓'):(state.lang==='fa'?'دانلود برای آفلاین':state.lang==='hr'?'Preuzmi offline':'Download offline')}))}
async function resolveOfflineMediaUrl(url){if(!url||!isNativeCapacitor())return url;const st=await offlineMediaStatus(url);if(!st.cached)return url;const m=offlineMeta(url);let uri=m?.uri||st.uri||'';if(!uri&&m?.path)uri=await nativeFileUri(m.path);return uri?playableNativeUri(uri):url}
async function clearDownloadedMedia(){if(isNativeCapacitor()){const F=capacitorPlugin('Filesystem');if(F)try{await F.rmdir({directory:'DATA',path:NATIVE_OFFLINE_DIR,recursive:true})}catch(e){}const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(OFFLINE_MEDIA_PREFIX))ks.push(k)}ks.forEach(k=>localStorage.removeItem(k));return}await swMessage('CLEAR_MEDIA')}
async function prepareCoreOffline(button){const old=button?.textContent||'';try{if(button){button.disabled=true;button.textContent=state.lang==='fa'?'در حال آماده‌سازی…':state.lang==='hr'?'Priprema…':'Preparing…'}if(isNativeCapacitor()){localStorage.setItem('nh7_offline_core_ready',new Date().toISOString());alert(state.lang==='fa'?'محتوای اصلی داخل برنامه نصب شده و برای استفاده آفلاین آماده است.':state.lang==='hr'?'Osnovni sadržaj ugrađen je u aplikaciju i spreman je za offline korištenje.':'Core content is bundled in the app and ready offline.')}else{const r=await swMessage('CACHE_CORE');localStorage.setItem('nh7_offline_core_ready',new Date().toISOString());alert(state.lang==='fa'?`محتوای اصلی برای استفاده آفلاین آماده شد. (${r.cached||0} فایل)`:state.lang==='hr'?'Osnovni sadržaj je spreman za offline korištenje.':'Core content is ready for offline use.')}}catch(e){console.warn(e);alert(l223('آماده‌سازی آفلاین کامل نشد. دوباره تلاش کنید.','Offline preparation did not finish. Please try again.','Izvanmrežna priprema nije dovršena. Pokušajte ponovno.'))}finally{if(button){button.disabled=false;button.textContent=old}}}
async function offlineStorageSummary(){if(isNativeCapacitor()){let count=0,bytes=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k?.startsWith(OFFLINE_MEDIA_PREFIX))continue;try{const m=JSON.parse(localStorage.getItem(k)||'{}');if(m.native){count++;bytes+=Number(m.bytes||0)}}catch(e){}}const mb=(bytes/1048576).toFixed(1);return state.lang==='fa'?`${count} فایل رسانه‌ای (${mb} مگابایت) روی دستگاه ذخیره شده است.`:state.lang==='hr'?`${count} medijskih datoteka (${mb} MB) spremljeno je na uređaju.`:`${count} media files (${mb} MB) are stored on this device.`}try{const r=await swMessage('OFFLINE_STATUS');const mb=(Number(r.mediaBytes||0)/1048576).toFixed(1);return state.lang==='fa'?`${r.coreCount||0} فایل اصلی و ${r.mediaCount||0} فایل رسانه‌ای (${mb} مگابایت) آماده آفلاین است.`:state.lang==='hr'?`${r.coreCount||0} osnovnih i ${r.mediaCount||0} medijskih datoteka (${mb} MB) spremljeno je offline.`:`${r.coreCount||0} core files and ${r.mediaCount||0} media files (${mb} MB) are available offline.`}catch(e){return l223('وضعیت فضای آفلاین در دسترس نیست.','Offline storage status unavailable.','Status izvanmrežne pohrane nije dostupan.')}}

const sermonPlayerState={audio:null,current:null,saveTimer:null,cloudTimer:null,analyticsSessionId:'',analyticsTotalSeconds:0,analyticsLastFlushedSeconds:0,analyticsLastWallAt:0,analyticsSending:false,analyticsSeekCount:0,analyticsMaxRate:1,analyticsStartedPosition:0};
function sermonProgressKey(id){return 'nh7_sermon_progress_'+String(id)}
function sermonNoteKey(id){return 'nh7_sermon_note_'+String(id)}
function formatAudioTime(sec){sec=Math.max(0,Number(sec)||0);const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),ss=Math.floor(sec%60);return h?`${h}:${String(m).padStart(2,'0')}:${String(ss).padStart(2,'0')}`:`${m}:${String(ss).padStart(2,'0')}`}
function sermonDurationSeconds(item){const exact=Number(item?.duration_seconds||0);if(exact>0)return exact;const mins=Number(item?.duration_minutes||0);return mins>0?Math.round(mins*60):0}
function sermonDurationLabel(item){const sec=sermonDurationSeconds(item);return sec?formatAudioTime(sec):''}
function audioAnalyticsMeta(item={}){
  const id=String(item.analytics_id||item.id||'');
  const type=String(item.analytics_type||(id.startsWith('school-')?'school':id.startsWith('bible-')?'audio_bible':'sermon'));
  return {
    mediaType:['sermon','school','audio_bible'].includes(type)?type:'sermon',
    mediaId:id,
    title:String(item['title_'+state.lang]||item.title_fa||item.title_en||item.title_hr||item.title||'Audio'),
    topic:String(item.analytics_topic||item.topic||item.category_name||''),
    sourceGroup:String(item.analytics_source_group||item.course_code||item.book_code||item.category_id||''),
    language:String(item.analytics_language||state.lang||'fa'),
    duration:sermonDurationSeconds(item)
  };
}
function newAudioAnalyticsSession(item){
  sermonPlayerState.analyticsSessionId='aud_'+(globalThis.crypto?.randomUUID?globalThis.crypto.randomUUID():Date.now()+'_'+Math.random().toString(36).slice(2));
  sermonPlayerState.analyticsTotalSeconds=0;
  sermonPlayerState.analyticsLastFlushedSeconds=0;
  sermonPlayerState.analyticsLastWallAt=Date.now();
  sermonPlayerState.analyticsSeekCount=0;
  sermonPlayerState.analyticsMaxRate=1;
  sermonPlayerState.analyticsStartedPosition=Math.max(0,Math.round(Number(sermonPlayerState.audio?.currentTime||0)));
  sermonPlayerState.current=Object.assign({},sermonPlayerState.current||{},audioAnalyticsMeta(item));
}
function captureAudioListenTime(){
  const a=sermonPlayerState.audio;if(!a||a.paused||!sermonPlayerState.current)return;
  const now=Date.now(),last=Number(sermonPlayerState.analyticsLastWallAt||now),delta=Math.min(5,Math.max(0,(now-last)/1000));
  sermonPlayerState.analyticsLastWallAt=now;
  if(delta>0&&delta<10)sermonPlayerState.analyticsTotalSeconds+=delta;
}
async function flushAudioAnalytics(eventName='progress',force=false){
  // Generic sermon/audio-bible session analytics are intentionally disabled.
  // Playback progress, offline playback and School listening progress use separate paths.
  return false;
}
const appSectionLastSent=new Map();
function trackAppSection(section){
  // Nonessential per-section analytics retired to reduce Supabase I/O.
  return false;
}
function ensureSermonPlayer(){
  if(sermonPlayerState.audio)return sermonPlayerState.audio;
  const audio=new Audio();audio.preload='metadata';sermonPlayerState.audio=audio;
  const sync=()=>{
    const cur=sermonPlayerState.current;if(!cur)return;
    if(!audio.paused)captureAudioListenTime();
    const snapshot={time:audio.currentTime,duration:audio.duration||cur.duration||0,updatedAt:new Date().toISOString()};
    clearTimeout(sermonPlayerState.saveTimer);
    sermonPlayerState.saveTimer=setTimeout(()=>localStorage.setItem(sermonProgressKey(cur.id),JSON.stringify(snapshot)),500);
    clearTimeout(sermonPlayerState.cloudTimer);
    sermonPlayerState.cloudTimer=setTimeout(()=>saveProgressCloud(sermonProgressKey(cur.id),snapshot).catch(console.warn),5000);
    updateInlineSermonPlayers();
  };
  ['timeupdate','loadedmetadata','durationchange'].forEach(ev=>audio.addEventListener(ev,sync));
  audio.addEventListener('seeking',()=>{sermonPlayerState.analyticsSeekCount=Math.min(1000,Number(sermonPlayerState.analyticsSeekCount||0)+1)});
  audio.addEventListener('ratechange',()=>{sermonPlayerState.analyticsMaxRate=Math.max(Number(sermonPlayerState.analyticsMaxRate||1),Number(audio.playbackRate||1))});
  audio.addEventListener('play',()=>{sermonPlayerState.analyticsLastWallAt=Date.now();sync()});
  audio.addEventListener('pause',()=>{sync();flushAudioAnalytics('pause',true).catch(()=>{})});
  audio.addEventListener('ended',()=>{
    captureAudioListenTime();
    // A pause/progress flush may still be in flight. Retry once so completion is not lost.
    flushAudioAnalytics('ended',true).then(ok=>{if(!ok)setTimeout(()=>flushAudioAnalytics('ended',true).catch(()=>{}),600)}).catch(()=>{});
    if(sermonPlayerState.current){
      const key=sermonProgressKey(sermonPlayerState.current.id);
      const snapshot={time:0,duration:audio.duration||0,completed:true,updatedAt:new Date().toISOString()};
      localStorage.setItem(key,JSON.stringify(snapshot));
      saveProgressCloud(key,snapshot).catch(console.warn);
    }
    updateInlineSermonPlayers();
  });
  return audio;
}
function updateInlineSermonPlayers(){
  const audio=sermonPlayerState.audio,cur=sermonPlayerState.current;
  document.querySelectorAll('[data-inline-player]').forEach(panel=>{
    const same=cur&&String(cur.id)===String(panel.dataset.inlinePlayer);
    panel.classList.toggle('hidden',!same);
    if(!same)return;
    const play=panel.querySelector('[data-inline-play]'),seek=panel.querySelector('[data-inline-seek]'),now=panel.querySelector('[data-inline-now]'),total=panel.querySelector('[data-inline-total]'),speed=panel.querySelector('[data-inline-speed]');
    if(play)play.textContent=audio?.paused?'▶':'❚❚';
    if(now)now.textContent=formatAudioTime(audio?.currentTime||0);
    if(total)total.textContent=formatAudioTime((Number.isFinite(audio?.duration)&&audio.duration)||cur.duration||0);
    if(seek)seek.value=Number.isFinite(audio?.duration)&&audio.duration?Math.round((audio.currentTime/audio.duration)*1000):0;
    if(speed)speed.value=String(audio?.playbackRate||1);
  });
  document.querySelectorAll('[data-sermon-play]').forEach(btn=>{const same=cur&&String(cur.id)===String(btn.dataset.sermonPlay);btn.textContent=same&&!audio?.paused?'❚❚':`▶ ${same?tr('continueListening'):tr('listenAudio')}`});
}
async function playSermon(item,restart=false){
  if(!item?.audio_url)return;const audio=ensureSermonPlayer(),same=sermonPlayerState.current&&String(sermonPlayerState.current.id)===String(item.id);
  if(same&&!restart){audio.paused?audio.play():audio.pause();updateInlineSermonPlayers();return}
  if(sermonPlayerState.current)await flushAudioAnalytics('switch',true).catch(()=>{});
  const meta=audioAnalyticsMeta(item);
  sermonPlayerState.current={id:item.id,title:meta.title,audio_url:item.audio_url,duration:meta.duration,mediaType:meta.mediaType,mediaId:meta.mediaId,topic:meta.topic,sourceGroup:meta.sourceGroup,language:meta.language};
  newAudioAnalyticsSession(item);
  const sourceUrl=await resolveOfflineMediaUrl(item.audio_url).catch(()=>item.audio_url);audio.src=sourceUrl;audio.playbackRate=Number(localStorage.getItem('nh7_sermon_speed')||1);
  audio.addEventListener('loadedmetadata',function restore(){audio.removeEventListener('loadedmetadata',restore);if(!restart){try{const st=JSON.parse(localStorage.getItem(sermonProgressKey(item.id))||'{}');if(st.time>5&&(!audio.duration||st.time<audio.duration-10))audio.currentTime=st.time}catch(e){}}audio.play().catch(()=>{});updateInlineSermonPlayers()});
  if('mediaSession'in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:sermonPlayerState.current.title,artist:'New Hope 7',artwork:item.cover_url?[{src:item.cover_url}]:[]});try{navigator.mediaSession.setActionHandler('seekbackward',()=>audio.currentTime=Math.max(0,audio.currentTime-15));navigator.mediaSession.setActionHandler('seekforward',()=>audio.currentTime=Math.min(audio.duration||Infinity,audio.currentTime+30));navigator.mediaSession.setActionHandler('play',()=>audio.play());navigator.mediaSession.setActionHandler('pause',()=>audio.pause())}catch(e){}}
  updateInlineSermonPlayers();
}
function normalizeSermonNoteTextV448(value){
  if(window.NH7NoteTextV501?.normalize)return window.NH7NoteTextV501.normalize(value);
  return String(value??'')
    .replace(/&(?:amp;)?#(?:10|13);/gi,'\n')
    .replace(/&(?:amp;)?#x0*(?:a|d);/gi,'\n')
    .replace(/&lt;br\s*\/?&gt;/gi,'\n')
    .replace(/<br\s*\/?>/gi,'\n')
    .replace(/&(?:amp;)?nbsp;/gi,' ')
    .replace(/%0D%0A|%0A%0D|%0D|%0A/gi,'\n')
    .replace(/%20/gi,' ')
    .replace(/\\r\\n|\\n\\r|\\r|\\n/g,'\n')
    .replace(/\u00a0/g,' ')
    .replace(/\r\n?/g,'\n');
}
window.NH7_SERMON_NOTE_BRIDGE_V527={
  read:(id)=>{
    const raw=localStorage.getItem(sermonNoteKey(id))||'';
    return normalizeSermonNoteTextV448(raw);
  },
  save:async(id,value)=>{
    const clean=normalizeSermonNoteTextV448(value||'').slice(0,5000);
    localStorage.setItem(sermonNoteKey(id),clean);
    try{await saveNoteCloud('sermon_note_'+id,clean)}catch(e){console.warn(e)}
    try{window.dispatchEvent(new CustomEvent('nh7:sermon-note-saved',{detail:{id:String(id),value:clean}}))}catch(e){}
    return clean;
  }
};

function openSermonNote(item){
  let modal=document.getElementById('sermonNoteModal');if(!modal){modal=document.createElement('div');modal.id='sermonNoteModal';modal.className='sermon-note-modal hidden';document.body.appendChild(modal)}
  const title=item['title_'+state.lang]||item.title_fa||item.title_en||tr('sermonNotes');
  const rawNote=localStorage.getItem(sermonNoteKey(item.id))||'';
  const note=normalizeSermonNoteTextV448(rawNote);
  modal.innerHTML=`<div class="sermon-note-dialog"><div class="note-dialog-head"><h3>${html(title)}</h3><button class="icon-btn" data-close-note>×</button></div><p class="muted">${tr('sermonNotes')}</p><textarea id="sermonModalNote" rows="8" placeholder="${tr('notes')}"></textarea><div class="button-row"><button class="primary-btn" data-save-modal-note="${html(item.id)}">${tr('saveSermonNote')}</button><button class="secondary-btn" data-close-note>${tr('back')}</button></div></div>`;
  const textarea=modal.querySelector('#sermonModalNote');
  if(textarea)textarea.value=note;
  modal.classList.remove('hidden');
  modal.querySelectorAll('[data-close-note]').forEach(b=>b.onclick=()=>modal.classList.add('hidden'));
  modal.querySelector('[data-save-modal-note]')?.addEventListener('click',async e=>{
    const value=normalizeSermonNoteTextV448(modal.querySelector('#sermonModalNote')?.value||'').slice(0,5000);
    localStorage.setItem(sermonNoteKey(item.id),value);
    saveNoteCloud('sermon_note_'+item.id,value).catch(console.warn);
    e.currentTarget.textContent=tr('saved')
  });
  modal.onclick=e=>{if(e.target===modal)modal.classList.add('hidden')};
}


const T = {
  en:{
    'nav.home':'Home','nav.daily':'Daily','nav.bible':'Bible','nav.plans':'Plans','nav.school':'School','nav.more':'More',
    home:'Home',daily:'Daily',bible:'Bible',plans:'Plans',school:'School',more:'More',audio:'Audio Messages',salvation:'Need Salvation',about:'About Church',settings:'Settings',gratitude:'Gratitude Plan',meetings:'Church Meetings',youversion:'My Church on YouVersion',amen:'Amen',read:'I read; unlock next day',register:'Register',requestAccess:'Request access',pending:'Pending review',approved:'Approved',guest:'Guest',login:'Registration / Access',offline:'Offline mode active',search:'Search',oldtestament:'Old Testament',newtestament:'New Testament',chapters:'Chapters',back:'Back',save:'Save',saved:'Saved',notes:'Notes',assignment:'Assignment',fullLesson:'Full Written Lesson',playAudio:'Audio',
    appTitle:'OmideNo7 Church',welcome:'Welcome to the OmideNo7 Church app',todayMessage:'Today’s message',continueToday:'Continue today',savedVerses:'My saved verses',progress:'My progress',points:'Points',badges:'Badges',nextMeeting:'Next church meeting',enableNotifications:'Enable notifications',notifications:'Notifications',notificationStatus:'Notification status',notificationEnabled:'Notifications are allowed on this device.',notificationDenied:'Notifications are blocked by the browser.',notificationDefault:'Notifications are not active yet.',language:'Language',clearProgress:'Clear local progress',refreshData:'Refresh app data',version:'App version',dailyWord:'Daily Word',faithProclamation:'Faith Proclamation',dailyJuice:'Daily Juice',gratitudeCourse:'Gratitude Course',day:'Day',mainVerse:'Main Verse',message:'Message',prayer:'Prayer / Confession',proclamation:'Proclamation',actionStep:'Action Step',furtherStudy:'Further Study',openVerse:'Open verse',startCourse:'Start course',completeDay:'Save and complete this day',lockedUntilTomorrow:'The next day will unlock tomorrow.',completed:'Completed',notStarted:'Not started',videos:'New Birth Videos',part:'Part',ourVision:'Our Vision',ourBeliefs:'Our Beliefs',churchIntro:'Church Introduction',meetingsInfo:'Meeting Information',contact:'Contact',openToday:'Open today’s reading',noSavedVerses:'No saved verses yet.',readings:'Readings',openToRead:'Open to read',bookmarks:'Bookmarks',noAudio:'Audio files will be added soon.',audioFormat:'Audio files must be MP3.',schoolAccessText:'To enter the school, register and wait for admin approval.',meetingAccessText:'After school registration and admin approval, the meeting link and security code are shown here. A separate meeting registration is not required.',registerDone:'Your request was sent to admin. Please wait for approval.',name:'Name',email:'Email',book:'Book',chapter:'Chapter',verseSaved:'Verse saved',dailyCompleted:'Today’s item completed',all:'All',showVerse:'Show verse',hideVerse:'Hide verse'
  },
  fa:{
    'nav.home':'خانه','nav.daily':'روزانه','nav.bible':'کتاب','nav.plans':'برنامه‌ها','nav.school':'مدرسه','nav.more':'بیشتر',
    home:'خانه',daily:'روزانه',bible:'کتاب‌مقدس',plans:'برنامه‌ها',school:'مدرسه',more:'بیشتر',audio:'پیام‌های صوتی',salvation:'نیاز به نجات',about:'درباره کلیسا',settings:'تنظیمات',gratitude:'دوره شکرگزاری',meetings:'جلسات کلیسا',youversion:'کلیسای من در YouVersion',amen:'آمین',read:'خواندم؛ روز بعد باز شود',register:'ثبت‌نام',requestAccess:'درخواست دسترسی',pending:'در انتظار تأیید',approved:'تأیید شده',guest:'مهمان',login:'ثبت‌نام / دسترسی',offline:'حالت آفلاین فعال است',search:'جستجو',oldtestament:'عهد عتیق',newtestament:'عهد جدید',chapters:'باب‌ها',back:'برگشت',save:'ذخیره',saved:'ذخیره شد',notes:'یادداشت‌ها',assignment:'تکلیف',fullLesson:'متن کامل درس',playAudio:'صوت',
    appTitle:'کلیسای امیدنو۷',welcome:'به اپ کلیسای امید نو ۷ خوش آمدید',todayMessage:'پیام امروز',continueToday:'ادامه امروز',savedVerses:'آیات ذخیره‌شده من',progress:'پیشرفت من',points:'امتیازها',badges:'مدال‌ها',nextMeeting:'جلسه بعدی کلیسا',enableNotifications:'فعال‌سازی اعلان‌ها',notifications:'اعلان‌ها',notificationStatus:'وضعیت اعلان‌ها',notificationEnabled:'اعلان‌ها روی این دستگاه فعال هستند.',notificationDenied:'اعلان‌ها توسط مرورگر مسدود شده‌اند.',notificationDefault:'اعلان‌ها هنوز فعال نشده‌اند.',language:'زبان برنامه',clearProgress:'پاک کردن پیشرفت محلی',refreshData:'تازه‌سازی داده‌های اپ',version:'نسخه برنامه',dailyWord:'کلام روزانه',faithProclamation:'اعلان ایمان',dailyJuice:'آبمیوه روزانه',gratitudeCourse:'دوره شکرگزاری',day:'روز',mainVerse:'آیه اصلی',message:'پیام',prayer:'دعا / اعتراف',proclamation:'اعلان',actionStep:'قدم عملی',furtherStudy:'مطالعه بیشتر',openVerse:'باز کردن آیه',startCourse:'شروع دوره',completeDay:'ذخیره و تکمیل این روز',lockedUntilTomorrow:'روز بعد فردا باز می‌شود.',completed:'کامل شد',notStarted:'شروع نشده',videos:'ویدیوهای تولد تازه',part:'قسمت',ourVision:'رویای ما',ourBeliefs:'اعتقادات ما',churchIntro:'معرفی کلیسا',meetingsInfo:'اطلاعات جلسات',contact:'ارتباط با ما',openToday:'باز کردن مطالعه امروز',noSavedVerses:'هنوز آیه‌ای ذخیره نشده است.',readings:'مطالعه‌ها',openToRead:'برای خواندن باز کن',bookmarks:'آیات ذخیره‌شده',noAudio:'فایل‌های صوتی به‌زودی اضافه می‌شوند.',audioFormat:'فایل‌های صوتی باید با فرمت MP3 باشند.',schoolAccessText:'برای ورود به مدرسه، ثبت‌نام کنید و منتظر تأیید ادمین بمانید.',meetingAccessText:'بعد از ثبت‌نام در مدرسه و تأیید ادمین، لینک جلسه و کد امنیتی همین‌جا نمایش داده می‌شود. ثبت‌نام جداگانه برای جلسه لازم نیست.',registerDone:'درخواست شما روی این دستگاه ذخیره شد. تأیید ادمین بعداً از طریق سیستم امن وصل می‌شود.',name:'نام',email:'ایمیل',book:'کتاب',chapter:'باب',verseSaved:'آیه ذخیره شد',dailyCompleted:'مورد امروز کامل شد',all:'همه',showVerse:'نمایش آیه',hideVerse:'بستن آیه'
  },
  hr:{
    'nav.home':'Početna','nav.daily':'Dnevno','nav.bible':'Biblija','nav.plans':'Planovi','nav.school':'Škola','nav.more':'Više',
    home:'Početna',daily:'Dnevno',bible:'Biblija',plans:'Planovi',school:'Škola',more:'Više',audio:'Audio poruke',salvation:'Trebam spasenje',about:'O crkvi',settings:'Postavke',gratitude:'Plan zahvalnosti',meetings:'Crkveni sastanci',youversion:'Moja crkva na YouVersionu',amen:'Amen',read:'Pročitao sam; otključaj sljedeći dan',register:'Registracija',requestAccess:'Zatraži pristup',pending:'Čeka odobrenje',approved:'Odobreno',guest:'Gost',login:'Registracija / Pristup',offline:'Izvanmrežni način je aktivan',search:'Pretraži',oldtestament:'Stari zavjet',newtestament:'Novi zavjet',chapters:'Poglavlja',back:'Natrag',save:'Spremi',saved:'Spremljeno',notes:'Bilješke',assignment:'Zadatak',fullLesson:'Cijela pisana lekcija',playAudio:'Audio',
    appTitle:'Crkva OmideNo7',welcome:'Dobrodošli u aplikaciju crkve OmideNo7',todayMessage:'Današnja poruka',continueToday:'Nastavi danas',savedVerses:'Moji spremljeni stihovi',progress:'Moj napredak',points:'Bodovi',badges:'Medalje',nextMeeting:'Sljedeći crkveni sastanak',enableNotifications:'Uključi obavijesti',notifications:'Obavijesti',notificationStatus:'Status obavijesti',notificationEnabled:'Obavijesti su dopuštene na ovom uređaju.',notificationDenied:'Preglednik je blokirao obavijesti.',notificationDefault:'Obavijesti još nisu aktivne.',language:'Jezik aplikacije',clearProgress:'Obriši lokalni napredak',refreshData:'Osvježi podatke aplikacije',version:'Verzija aplikacije',dailyWord:'Dnevna Riječ',faithProclamation:'Proglas vjere',dailyJuice:'Dnevni sok',gratitudeCourse:'Tečaj zahvalnosti',day:'Dan',mainVerse:'Glavni stih',message:'Poruka',prayer:'Molitva / Ispovijed',proclamation:'Proglas',actionStep:'Praktični korak',furtherStudy:'Daljnje proučavanje',openVerse:'Otvori stih',startCourse:'Započni tečaj',completeDay:'Spremi i dovrši ovaj dan',lockedUntilTomorrow:'Sljedeći dan otključava se sutra.',completed:'Dovršeno',notStarted:'Nije započeto',videos:'Video lekcije o novom rođenju',part:'Dio',ourVision:'Naša vizija',ourBeliefs:'Naša vjerovanja',churchIntro:'Uvod o crkvi',meetingsInfo:'Informacije o sastancima',contact:'Kontakt',openToday:'Otvori današnje čitanje',noSavedVerses:'Još nema spremljenih stihova.',readings:'Čitanja',openToRead:'Otvori za čitanje',bookmarks:'Spremljeni stihovi',noAudio:'Audio datoteke bit će uskoro dodane.',audioFormat:'Audio datoteke moraju biti u MP3 formatu.',schoolAccessText:'Za ulazak u školu registrirajte se i pričekajte odobrenje administratora.',meetingAccessText:'Nakon registracije za školu i odobrenja administratora ovdje se prikazuju poveznica sastanka i sigurnosni kod. Posebna registracija za sastanak nije potrebna.',registerDone:'Vaš je zahtjev spremljen na ovom uređaju. Odobrenje administratora kasnije će biti povezano sigurnim sustavom.',name:'Ime',email:'Email',book:'Knjiga',chapter:'Poglavlje',verseSaved:'Stih je spremljen',dailyCompleted:'Današnja stavka je dovršena',all:'Sve',showVerse:'Prikaži stih',hideVerse:'Sakrij stih'
  }
};


const EXTRA_T = {
  en:{
    loginAccount:'Sign in / restore access',logoutAccount:'Sign out from this device',restoreAccess:'Restore access by email',restoreAccessHint:'Enter the email you used for school registration to restore approved access on this device.',restoreAccessDone:'Access check completed. If your email is approved, school and meeting access are now restored.',accountActions:'Account access',
    myNotes:'My notes',showSavedVerses:'Show saved verses',showMyNotes:'Show my notes',hide:'Hide',noNotes:'No notes yet.',registrationForm:'Registration Form',firstName:'First Name',lastName:'Last Name',birthDate:'Date of Birth',city:'City',country:'Country of Residence',spiritualAge:'How long have you been a believer?',churchMember:'Are you a member of a church?',churchName:'Church name',pastorName:'Pastor name',waterBaptism:'Have you received water baptism?',salvationPrayer:'Have you prayed the prayer of salvation?',eventsInterest:'Interested in in-person seminars/conferences?',testimony:'Testimony of coming to faith',howFound:'How did you hear about OmideNo7?',phone:'Phone number',requiredField:'Please complete all required fields.',yes:'Yes',no:'No',submitRegistration:'Submit registration',goToSalvation:'Go to salvation prayer',schoolNotApproved:'Your school access is waiting for admin approval.',meetingNotApproved:'Your meeting access is waiting for admin approval.',finalExam:'Final Exam',submitExam:'Submit exam',correctAnswers:'Correct answers',openReadingHere:'Show reading here',closeReading:'Close reading',oldAndNew:'Old Testament + New Testament',savedVersesCollapsed:'Saved verses are available here.',notesCollapsed:'All your notes are collected here.'
  },
  fa:{
    loginAccount:'ورود / بازیابی دسترسی',logoutAccount:'خروج از حساب در این دستگاه',restoreAccess:'بازیابی دسترسی با ایمیل',restoreAccessHint:'ایمیلی را که برای ثبت‌نام مدرسه استفاده کرده‌اید وارد کنید تا دسترسی تأییدشده در این دستگاه بازیابی شود.',restoreAccessDone:'بررسی دسترسی انجام شد. اگر این ایمیل تأیید شده باشد، دسترسی مدرسه و جلسات بازیابی شد.',accountActions:'دسترسی حساب',
    myNotes:'یادداشت‌های من',showSavedVerses:'نمایش آیات ذخیره‌شده',showMyNotes:'نمایش یادداشت‌های من',hide:'بستن',noNotes:'هنوز یادداشتی ذخیره نشده است.',registrationForm:'فرم ثبت‌نام',firstName:'نام',lastName:'نام خانوادگی',birthDate:'تاریخ تولد',city:'شهر محل سکونت',country:'کشور محل سکونت',spiritualAge:'چند وقت است ایمان آورده‌اید؟',churchMember:'آیا عضو کلیسایی هستید؟',churchName:'نام کلیسا',pastorName:'نام شبان',waterBaptism:'آیا تعمید آب گرفته‌اید؟',salvationPrayer:'آیا دعای نجات را خوانده‌اید؟',eventsInterest:'آیا علاقه به شرکت در سمینارها و کنفرانس‌های حضوری دارید؟',testimony:'شهادت ایمان‌آوری شما',howFound:'از چه طریقی با کلیسای امید نو ۷ آشنا شده‌اید؟',phone:'شماره تماس',requiredField:'لطفاً همه فیلدهای ضروری را کامل کنید.',yes:'بله',no:'خیر',submitRegistration:'ارسال ثبت‌نام',goToSalvation:'رفتن به دعای نجات',schoolNotApproved:'دسترسی شما به مدرسه در انتظار تأیید ادمین است.',meetingNotApproved:'دسترسی شما به جلسات در انتظار تأیید ادمین است.',finalExam:'امتحان پایان دوره',submitExam:'ارسال امتحان',correctAnswers:'پاسخ‌های درست',openReadingHere:'نمایش مطالعه در همین صفحه',closeReading:'بستن مطالعه',oldAndNew:'عهد عتیق + عهد جدید',savedVersesCollapsed:'آیات ذخیره‌شده شما اینجا قرار دارد.',notesCollapsed:'همه یادداشت‌های شما اینجا جمع می‌شود.'
  },
  hr:{
    loginAccount:'Prijava / obnova pristupa',logoutAccount:'Odjavi se s ovog uređaja',restoreAccess:'Obnovi pristup putem emaila',restoreAccessHint:'Unesite email koji ste koristili za registraciju u školu kako biste obnovili odobreni pristup na ovom uređaju.',restoreAccessDone:'Provjera pristupa je završena. Ako je email odobren, pristup školi i sastancima je obnovljen.',accountActions:'Pristup računu',
    myNotes:'Moje bilješke',showSavedVerses:'Prikaži spremljene stihove',showMyNotes:'Prikaži moje bilješke',hide:'Sakrij',noNotes:'Još nema spremljenih bilješki.',registrationForm:'Obrazac za registraciju',firstName:'Ime',lastName:'Prezime',birthDate:'Datum rođenja',city:'Grad prebivališta',country:'Država prebivališta',spiritualAge:'Koliko dugo ste vjernik?',churchMember:'Jeste li član crkve?',churchName:'Naziv crkve',pastorName:'Ime pastora',waterBaptism:'Jeste li primili krštenje u vodi?',salvationPrayer:'Jeste li molili molitvu spasenja?',eventsInterest:'Zanimate li se za seminare i konferencije uživo?',testimony:'Svjedočanstvo obraćenja',howFound:'Kako ste čuli za crkvu OmideNo7?',phone:'Broj telefona',requiredField:'Molimo ispunite sva obavezna polja.',yes:'Da',no:'Ne',submitRegistration:'Pošalji registraciju',goToSalvation:'Idi na molitvu spasenja',schoolNotApproved:'Vaš pristup školi čeka odobrenje administratora.',meetingNotApproved:'Vaš pristup sastancima čeka odobrenje administratora.',finalExam:'Završni ispit',submitExam:'Pošalji ispit',correctAnswers:'Točni odgovori',openReadingHere:'Prikaži čitanje ovdje',closeReading:'Zatvori čitanje',oldAndNew:'Stari zavjet + Novi zavjet',savedVersesCollapsed:'Spremljeni stihovi dostupni su ovdje.',notesCollapsed:'Sve vaše bilješke skupljene su ovdje.'
  }
};
Object.keys(EXTRA_T).forEach(lang=>Object.assign(T[lang], EXTRA_T[lang]));

const QA_T = {
  en:{qna:'Questions & Answers',askQuestion:'Ask a question',questionText:'Write your question',submitQuestion:'Submit question',publicAnswers:'Public answered questions',myQuestions:'My questions',answered:'Answered',waitingAnswer:'Waiting for answer',questionSent:'Your question was sent. It will be answered by the church team.',noQuestions:'No questions yet.',anonymousNote:'Questions and answers are shown publicly without showing the person’s name.',answer:'Answer'},
  fa:{qna:'پرسش و پاسخ',askQuestion:'پرسش خود را بنویسید',questionText:'متن پرسش',submitQuestion:'ارسال پرسش',publicAnswers:'پرسش‌ها و پاسخ‌های عمومی',myQuestions:'پرسش‌های من',answered:'پاسخ داده شده',waitingAnswer:'در انتظار پاسخ',questionSent:'پرسش شما ارسال شد. خادمین کلیسا پاسخ خواهند داد.',noQuestions:'هنوز پرسشی ثبت نشده است.',anonymousNote:'پرسش‌ها و پاسخ‌ها بدون نمایش نام شخص، به‌صورت گمنام برای دیگر کاربران نمایش داده می‌شود.',answer:'پاسخ'},
  hr:{qna:'Pitanja i odgovori',askQuestion:'Postavite pitanje',questionText:'Napišite svoje pitanje',submitQuestion:'Pošalji pitanje',publicAnswers:'Javna odgovorena pitanja',myQuestions:'Moja pitanja',answered:'Odgovoreno',waitingAnswer:'Čeka odgovor',questionSent:'Vaše pitanje je poslano. Crkveni služitelji će odgovoriti.',noQuestions:'Još nema pitanja.',anonymousNote:'Pitanja i odgovori prikazuju se javno bez imena osobe.',answer:'Odgovor'}
};
Object.keys(QA_T).forEach(lang=>Object.assign(T[lang], QA_T[lang]));

const AUDIO_BIBLE_T = {
  en:{audioBible:'Audio Bible',audioBibleIntro:'Choose a testament, then a book and chapter.',uploadedChapters:'Uploaded chapters',chapterAudio:'Chapter audio',noChapterAudio:'No chapter audio has been published yet.',oldTestament:'Old Testament',newTestament:'New Testament',backToBooks:'Back to books',downloadOffline:'Download offline'},
  fa:{audioBible:'کتاب مقدس صوتی',audioBibleIntro:'ابتدا عهد، سپس کتاب و باب مورد نظر را انتخاب کنید.',uploadedChapters:'باب‌های صوتی موجود',chapterAudio:'فایل صوتی باب',noChapterAudio:'هنوز فایل صوتی برای این کتاب منتشر نشده است.',oldTestament:'عهد عتیق',newTestament:'عهد جدید',backToBooks:'بازگشت به فهرست کتاب‌ها',downloadOffline:'دانلود برای آفلاین'},
  hr:{audioBible:'Audio Biblija',audioBibleIntro:'Odaberite zavjet, zatim knjigu i poglavlje.',uploadedChapters:'Prenesena poglavlja',chapterAudio:'Audio poglavlja',noChapterAudio:'Za ovu knjigu još nema objavljenog audio zapisa.',oldTestament:'Stari zavjet',newTestament:'Novi zavjet',backToBooks:'Natrag na knjige',downloadOffline:'Preuzmi offline'}
};
Object.keys(AUDIO_BIBLE_T).forEach(lang=>Object.assign(T[lang], AUDIO_BIBLE_T[lang]));

const MEETING_T = {
  en:{meetingApproved:'Your meeting access is approved.',meetingDetails:'Meeting details',meetingLink:'Meeting link',accessCode:'Access code',securityCode:'Security code',phoneNumber:'Phone number',openMeeting:'Open meeting',notConfigured:'Meeting details are not configured yet by admin.',checkingApproval:'Checking your approval status...',syncApproval:'Refresh approval status'},
  fa:{meetingApproved:'دسترسی شما به جلسه تأیید شده است.',meetingDetails:'اطلاعات ورود به جلسه',meetingLink:'لینک جلسه',accessCode:'کد دسترسی',securityCode:'کد امنیتی',phoneNumber:'شماره تماس',openMeeting:'باز کردن جلسه',notConfigured:'اطلاعات جلسه هنوز توسط ادمین تنظیم نشده است.',checkingApproval:'در حال بررسی وضعیت تأیید شما...',syncApproval:'تازه‌سازی وضعیت تأیید'},
  hr:{meetingApproved:'Vaš pristup sastanku je odobren.',meetingDetails:'Podaci za pristup sastanku',meetingLink:'Link sastanka',accessCode:'Pristupni kod',securityCode:'Sigurnosni kod',phoneNumber:'Telefonski broj',openMeeting:'Otvori sastanak',notConfigured:'Podaci za sastanak još nisu postavljeni od administratora.',checkingApproval:'Provjera statusa odobrenja...',syncApproval:'Osvježi status odobrenja'}
};
Object.keys(MEETING_T).forEach(lang=>Object.assign(T[lang], MEETING_T[lang]));


const INBOX_T = {
  en:{inbox:'Inbox',unread:'Unread',markAllRead:'Mark all as read',noInboxMessages:'No messages yet.',notificationInbox:'Notification Inbox',readMessage:'Read message',newMessage:'New message',messageRead:'Message marked as read',dailyWordReminder:'Daily Word is ready',faithReminder:'Faith proclamation is ready',juiceReminder:'Daily Juice is ready',gratitudeReminder:'Gratitude reminder',morningMeetingReminder:'Morning prayer meeting reminder',sundayMeetingReminder:'Sunday church meeting reminder',notificationAutoNote:'Your messages and reminders are kept here.',deleteMessage:'Delete message',deleteAllInbox:'Delete all visible messages',cleanInbox:'Clean old mixed-language messages',deleteConfirm:'Delete this message?',deleteAllConfirm:'Delete all visible inbox messages?'},
  fa:{inbox:'صندوق ورودی',unread:'خوانده‌نشده',markAllRead:'علامت‌گذاری همه به‌عنوان خوانده‌شده',noInboxMessages:'هنوز پیامی دریافت نشده است.',notificationInbox:'صندوق ورودی اعلان‌ها',readMessage:'خواندن پیام',newMessage:'پیام جدید',messageRead:'پیام خوانده شد',dailyWordReminder:'کلام روزانه آماده است',faithReminder:'اعلان ایمان آماده است',juiceReminder:'آبمیوه روزانه آماده است',gratitudeReminder:'یادآوری شکرگزاری',morningMeetingReminder:'یادآوری جلسه دعای صبحگاهی',sundayMeetingReminder:'یادآوری جلسه کلیسای یکشنبه',notificationAutoNote:'پیام‌ها و یادآوری‌های شما اینجا نگهداری می‌شوند.',deleteMessage:'پاک کردن پیام',deleteAllInbox:'پاک کردن همه پیام‌های نمایان',cleanInbox:'پاک‌سازی پیام‌های زبان دیگر',deleteConfirm:'این پیام پاک شود؟',deleteAllConfirm:'همه پیام‌های نمایان صندوق ورودی پاک شوند؟'},
  hr:{inbox:'Ulazna pošta',unread:'Nepročitano',markAllRead:'Označi sve kao pročitano',noInboxMessages:'Još nema poruka.',notificationInbox:'Ulazna pošta obavijesti',readMessage:'Pročitaj poruku',newMessage:'Nova poruka',messageRead:'Poruka je pročitana',dailyWordReminder:'Dnevna Riječ je spremna',faithReminder:'Proglas vjere je spreman',juiceReminder:'Dnevni sok je spreman',gratitudeReminder:'Podsjetnik zahvalnosti',morningMeetingReminder:'Podsjetnik za jutarnju molitvu',sundayMeetingReminder:'Podsjetnik za nedjeljni sastanak',notificationAutoNote:'Ovdje se čuvaju vaše poruke i podsjetnici.',deleteMessage:'Obriši poruku',deleteAllInbox:'Obriši sve vidljive poruke',cleanInbox:'Očisti stare poruke na drugim jezicima',deleteConfirm:'Obrisati ovu poruku?',deleteAllConfirm:'Obrisati sve vidljive poruke iz ulazne pošte?'}
};
Object.keys(INBOX_T).forEach(lang=>Object.assign(T[lang], INBOX_T[lang]));

// V1.5.0 production-fix labels
Object.assign(T.en, {openSingleVerse:'Open this verse', openWholeChapter:'Open full chapter', deleteSavedVerse:'Delete saved verse', writeNote:'Write note', saveNote:'Save note', share:'Share', undoComplete:'Undo completion', viewPreviousDays:'View previous days', selectDay:'Select day', approvedRefreshHint:'If approved access is not visible, tap Refresh approval status or refresh app data from Settings.'});
Object.assign(T.fa, {openSingleVerse:'باز کردن همین آیه', openWholeChapter:'باز کردن کل فصل', deleteSavedVerse:'حذف آیه ذخیره‌شده', writeNote:'نوشتن یادداشت', saveNote:'ذخیره یادداشت', share:'اشتراک‌گذاری', undoComplete:'لغو تکمیل امروز', viewPreviousDays:'مشاهده روزهای قبلی', selectDay:'انتخاب روز', approvedRefreshHint:'اگر دسترسی تأیید شده هنوز دیده نمی‌شود، «تازه‌سازی وضعیت تأیید» یا «تازه‌سازی داده‌های اپ» را بزنید.'});
Object.assign(T.hr, {openSingleVerse:'Otvori ovaj stih', openWholeChapter:'Otvori cijelo poglavlje', deleteSavedVerse:'Izbriši spremljeni stih', writeNote:'Napiši bilješku', saveNote:'Spremi bilješku', share:'Podijeli', undoComplete:'Poništi završetak', viewPreviousDays:'Prikaži prethodne dane', selectDay:'Odaberi dan', approvedRefreshHint:'Ako se odobreni pristup ne vidi, dodirnite Osvježi status odobrenja ili Osvježi podatke aplikacije u postavkama.'});

Object.assign(T.en, {highlight:'Highlight', account:'Account', forgotPassword:'Forgot password?', resetPassword:'Send password reset email', resetPasswordSent:'If this email exists, a reset link has been sent.', enterSchool:'Enter school', refreshApproval:'Refresh approval status', enterMeeting:'Enter meeting', myAccess:'My access', previousDay:'Previous day', today:'Today', nextDay:'Next day', alreadyAsked:'This question has already been submitted. Please wait for the answer in the app.', questionSent:'Your question was submitted anonymously to the public list. Please wait up to two weeks for the answer in the app.', qnaWaitNotice:'After submitting a question, please wait up to two weeks. The answer will appear inside the app.', askQuestionOnce:'Please do not submit the same question more than once.'});
Object.assign(T.fa, {highlight:'هایلایت', account:'حساب کاربری', forgotPassword:'فراموشی رمز عبور؟', resetPassword:'ارسال لینک بازیابی رمز', resetPasswordSent:'اگر این ایمیل در سیستم وجود داشته باشد، لینک بازیابی رمز ارسال شد.', enterSchool:'ورود به مدرسه', refreshApproval:'تازه‌سازی وضعیت تأیید', enterMeeting:'ورود به جلسه', myAccess:'دسترسی من', previousDay:'روز قبل', today:'امروز', nextDay:'روز بعد', alreadyAsked:'این سؤال قبلاً ثبت شده است. لطفاً منتظر پاسخ در اپ بمانید.', questionSent:'سؤال شما ثبت شد. برای همه به صورت گمنام نمایش داده می‌شود. لطفاً تا دو هفته منتظر پاسخ در اپ بمانید.', qnaWaitNotice:'بعد از ثبت سؤال، لطفاً تا دو هفته منتظر پاسخ باشید. پاسخ داخل اپ نمایش داده می‌شود.', askQuestionOnce:'لطفاً سؤال تکراری ثبت نکنید.'});
Object.assign(T.hr, {highlight:'Označi', account:'Račun', forgotPassword:'Zaboravili ste lozinku?', resetPassword:'Pošalji email za reset lozinke', resetPasswordSent:'Ako ova email adresa postoji, poveznica za reset je poslana.', enterSchool:'Uđi u školu', refreshApproval:'Osvježi status odobrenja', enterMeeting:'Uđi u sastanak', myAccess:'Moj pristup', previousDay:'Prethodni dan', today:'Danas', nextDay:'Sljedeći dan', alreadyAsked:'Ovo pitanje je već poslano. Molimo pričekajte odgovor u aplikaciji.', questionSent:'Vaše pitanje je poslano anonimno na javni popis. Pričekajte odgovor u aplikaciji do dva tjedna.', qnaWaitNotice:'Nakon slanja pitanja pričekajte do dva tjedna. Odgovor će se prikazati u aplikaciji.', askQuestionOnce:'Nemojte slati isto pitanje više puta.'});
Object.assign(T.en,{library:'Books & Handouts',publicLibrary:'Public books',ministersLibrary:'Ministers library',openPdf:'Open PDF',protectedLibrary:'Ministers-only resources; only items enabled by the administrator for your account are shown.',enterAccessCode:'',invalidAccessCode:'The access code is invalid, expired, or has reached its limit.',libraryEmpty:'No published books or handouts yet.',pdfExpires:'The secure PDF link is valid for 10 minutes.'});
Object.assign(T.fa,{library:'کتاب‌ها و جزوه‌ها',publicLibrary:'کتاب‌ها و جزوه‌های عمومی',ministersLibrary:'کتابخانه خادمان',openPdf:'باز کردن PDF',protectedLibrary:'منابع مخصوص خادمان؛ فقط مواردی که ادمین برای حساب شما فعال کرده نمایش داده می‌شوند.',enterAccessCode:'',invalidAccessCode:'کد نامعتبر است، منقضی شده یا سقف استفاده آن تمام شده است.',libraryEmpty:'هنوز کتاب یا جزوه‌ای منتشر نشده است.',pdfExpires:'لینک امن PDF ده دقیقه اعتبار دارد.'});
Object.assign(T.hr,{library:'Knjige i materijali',publicLibrary:'Javne knjige',ministersLibrary:'Knjižnica za služitelje',openPdf:'Otvori PDF',protectedLibrary:'Materijali samo za služitelje; prikazuju se samo stavke koje je administrator omogućio za vaš račun.',enterAccessCode:'',invalidAccessCode:'Kod nije valjan, istekao je ili je dosegnuo ograničenje.',libraryEmpty:'Još nema objavljenih knjiga ili materijala.',pdfExpires:'Sigurna PDF poveznica vrijedi 10 minuta.'});




const V170_T = {
  en:{signIn:'Sign in',signUp:'Create account',password:'Password',confirmPassword:'Confirm password',showPassword:'Show password',hidePassword:'Hide password',signedOut:'You are signed out.',signInHint:'Enter your email and password to sign in.',loginFailed:'Email or password is incorrect.',passwordMismatch:'Passwords do not match.',passwordMin:'Password must be at least 6 characters.',accountCreated:'Account created. If email confirmation is enabled, check your email.',legacyRestore:'Restore approved access for an older account',sermons:'Sermons',watchYouTube:'Watch on YouTube',listenAudio:'Listen in app',sermonSearch:'Search sermons',allCategories:'All categories',noSermons:'No published sermons yet.',duration:'Duration',notificationNativeUnsupported:'Native notifications are not available in this build.',notificationSettingsOpen:'Open notification settings',notificationUpdated:'Notification schedule updated.',loginRequired:'Please sign in to continue.',sermonNotes:'Notes for this sermon',saveSermonNote:'Save note',continueListening:'Continue listening',restart:'Restart',closePlayer:'Close player',back15:'Back 15 seconds',forward30:'Forward 30 seconds',playbackSpeed:'Playback speed',nowPlaying:'Now playing',listened:'Listened'},
  fa:{signIn:'ورود',signUp:'ساخت حساب',password:'رمز عبور',confirmPassword:'تکرار رمز عبور',showPassword:'نمایش رمز',hidePassword:'پنهان کردن رمز',signedOut:'شما از حساب خارج هستید.',signInHint:'برای ورود، ایمیل و رمز عبور خود را وارد کنید.',loginFailed:'ایمیل یا رمز عبور صحیح نیست.',passwordMismatch:'رمز عبور و تکرار آن یکسان نیستند.',passwordMin:'رمز عبور باید حداقل ۶ حرف باشد.',accountCreated:'حساب ساخته شد. اگر تأیید ایمیل فعال باشد، ایمیل خود را بررسی کنید.',legacyRestore:'بازیابی دسترسی تأییدشده حساب‌های قدیمی',sermons:'موعظه‌ها',watchYouTube:'تماشا در YouTube',listenAudio:'گوش دادن در اپ',sermonSearch:'جستجوی موعظه',allCategories:'همه دسته‌بندی‌ها',noSermons:'هنوز موعظه‌ای منتشر نشده است.',duration:'مدت',notificationNativeUnsupported:'اعلان بومی در این نسخه نصب‌شده در دسترس نیست.',notificationSettingsOpen:'باز کردن تنظیمات اعلان‌ها',notificationUpdated:'برنامه اعلان‌ها به‌روزرسانی شد.',loginRequired:'لطفاً ابتدا وارد حساب شوید.',sermonNotes:'یادداشت این موعظه',saveSermonNote:'ذخیره یادداشت',continueListening:'ادامه شنیدن',restart:'شروع از ابتدا',closePlayer:'بستن پخش‌کننده',back15:'۱۵ ثانیه عقب',forward30:'۳۰ ثانیه جلو',playbackSpeed:'سرعت پخش',nowPlaying:'در حال پخش',listened:'شنیده‌شده'},
  hr:{signIn:'Prijava',signUp:'Izradi račun',password:'Lozinka',confirmPassword:'Potvrdi lozinku',showPassword:'Prikaži lozinku',hidePassword:'Sakrij lozinku',signedOut:'Odjavljeni ste.',signInHint:'Unesite email i lozinku za prijavu.',loginFailed:'Email ili lozinka nisu ispravni.',passwordMismatch:'Lozinke se ne podudaraju.',passwordMin:'Lozinka mora imati najmanje 6 znakova.',accountCreated:'Račun je izrađen. Ako je potvrda emaila uključena, provjerite email.',legacyRestore:'Obnovi odobreni pristup starijeg računa',sermons:'Propovijedi',watchYouTube:'Gledaj na YouTubeu',listenAudio:'Slušaj u aplikaciji',sermonSearch:'Pretraži propovijedi',allCategories:'Sve kategorije',noSermons:'Još nema objavljenih propovijedi.',duration:'Trajanje',notificationNativeUnsupported:'Izvorne obavijesti nisu dostupne u ovoj verziji.',notificationSettingsOpen:'Otvori postavke obavijesti',notificationUpdated:'Raspored obavijesti je ažuriran.',loginRequired:'Najprije se prijavite.',sermonNotes:'Bilješke za ovu propovijed',saveSermonNote:'Spremi bilješku',continueListening:'Nastavi slušati',restart:'Počni ispočetka',closePlayer:'Zatvori reproduktor',back15:'15 sekundi natrag',forward30:'30 sekundi naprijed',playbackSpeed:'Brzina reprodukcije',nowPlaying:'Sada svira',listened:'Poslušano'}
};
Object.keys(V170_T).forEach(l=>Object.assign(T[l],V170_T[l]));
Object.assign(T.en,{soulWinning:'Soul Winning'});
Object.assign(T.fa,{soulWinning:'نجات جان‌ها'});
Object.assign(T.hr,{soulWinning:'Osvajanje duša'});
Object.assign(T.en,{schoolExistingLogin:'Sign in to school',schoolNewRegistration:'New registration',schoolLoginHelp:'Already registered? Sign in with the same email and password on any device.',sermonNoteButton:'Notes'});
Object.assign(T.fa,{schoolExistingLogin:'ورود به مدرسه',schoolNewRegistration:'ثبت‌نام جدید',schoolLoginHelp:'اگر قبلاً ثبت‌نام کرده‌اید، در هر دستگاه با همان ایمیل و رمز عبور وارد شوید.',sermonNoteButton:'یادداشت'});
Object.assign(T.hr,{schoolExistingLogin:'Prijava u školu',schoolNewRegistration:'Nova registracija',schoolLoginHelp:'Ako ste se već registrirali, prijavite se istim emailom i lozinkom na bilo kojem uređaju.',sermonNoteButton:'Bilješke'});
Object.assign(T.en,{testimonies:'Testimonies',prayerRequest:'Prayer Request',profile:'My Profile'});
Object.assign(T.fa,{testimonies:'شهادت‌ها',prayerRequest:'درخواست دعا',profile:'پروفایل من'});
Object.assign(T.hr,{testimonies:'Svjedočanstva',prayerRequest:'Molitveni zahtjev',profile:'Moj profil'});

// UI-only copy: keep route, persistence and transport behavior unchanged.
Object.assign(T.fa,{"verseActions": "ابزارهای آیه", "clearHighlight": "پاک کردن هایلایت", "document": "سند", "exam": "امتحان", "enterAccessCode": "کد دسترسی را وارد کنید", "mainNavigation": "ناوبری اصلی", "loading": "در حال بارگذاری…", "playPause": "پخش / توقف", "playbackPosition": "موقعیت پخش"});
Object.assign(T.en,{"verseActions": "Verse actions", "clearHighlight": "Clear highlight", "document": "Document", "exam": "Exam", "enterAccessCode": "Enter access code", "mainNavigation": "Main navigation", "loading": "Loading…", "playPause": "Play / Pause", "playbackPosition": "Playback position"});
Object.assign(T.hr,{"verseActions": "Alati za stih", "clearHighlight": "Ukloni isticanje", "document": "Dokument", "exam": "Ispit", "enterAccessCode": "Unesite pristupni kod", "mainNavigation": "Glavna navigacija", "loading": "Učitavanje…", "playPause": "Reproduciraj / Pauziraj", "playbackPosition": "Pozicija reprodukcije"});

const NEW_BIRTH_VIDEOS = [
  'https://youtu.be/u-G6r7rYNEE?is=8kokBIcdqkvQGayt',
  'https://youtu.be/_NNh_EZYKTk?is=4UkXpWX2ziuZOyuI',
  'https://youtu.be/NkhUL9CTWcs?is=b1RAH8qmJwNMFciF',
  'https://youtu.be/LbJ1Fba5sww?is=kFsEup6CxLNId6Pb',
  'https://youtu.be/BYyCOXIA944?is=29lwY491PLjLwqdl',
  'https://youtu.be/ByEg4dcb6zs?is=gzcGJdHnEzKgXqe9'
];


const SUPABASE_CONFIG = {
  url: 'https://gpzcwffxnddhaeaogdyo.supabase.co',
  key: 'sb_publishable_v3xXEaJ5Fml7-te1mI4-0g_7R86oM37'
};
const CLOUD_ENABLED = Boolean(SUPABASE_CONFIG.url && SUPABASE_CONFIG.key);
const AUTH_SESSION_KEY='nh7_user_session_v170';
const EXPLICIT_LOGOUT_KEY='nh7_explicit_logout';
const NH7_PASSWORD_RESET_URL='https://omideno7.github.io/new-hope7-app/reset-password.html';
const LEGACY_SCHOOL_SESSION_KEY='nh7_legacy_school_session_v1';
function clearLegacySchoolSession(){localStorage.removeItem(LEGACY_SCHOOL_SESSION_KEY)}
function isLegacySchoolLoggedIn(){return false}
function isSchoolIdentityAvailable(){return isAccountLoggedIn()}

function authSession(){ try{return JSON.parse(localStorage.getItem(AUTH_SESSION_KEY)||'null')}catch(e){return null} }
function saveAuthSession(v){ if(v){localStorage.setItem(AUTH_SESSION_KEY,JSON.stringify(v));localStorage.removeItem(EXPLICIT_LOGOUT_KEY);}else localStorage.removeItem(AUTH_SESSION_KEY); window.dispatchEvent(new Event('nh7-library-auth-change')); }
function isExplicitlyLoggedOut(){ return localStorage.getItem(EXPLICIT_LOGOUT_KEY)==='1'; }
function isAccountLoggedIn(){ const x=authSession(); return !!(x&&x.access_token&&!isExplicitlyLoggedOut()); }
async function authApi(path,options={}){
  const headers=Object.assign({'apikey':SUPABASE_CONFIG.key,'Content-Type':'application/json'},options.headers||{});
  const r=await fetch(SUPABASE_CONFIG.url+'/auth/v1/'+path,Object.assign({},options,{headers}));
  const text=await r.text(); let data={}; try{data=text?JSON.parse(text):{}}catch(e){data={message:text}}
  if(!r.ok){const error=new Error(data.msg||data.message||data.error_description||text||r.statusText);error.status=r.status;error.code=String(data.code||data.error_code||'');throw error}
  return data;
}
async function invokeEdgeFunction(name,payload={}){
  if(!CLOUD_ENABLED)throw new Error('Cloud disabled');
  const headers={
    'apikey':SUPABASE_CONFIG.key,
    'Content-Type':'application/json'
  };
  const r=await fetch(SUPABASE_CONFIG.url+'/functions/v1/'+name,{
    method:'POST',
    headers,
    body:JSON.stringify(payload||{})
  });
  const text=await r.text();let data={};
  try{data=text?JSON.parse(text):{}}catch(e){data={message:text}}
  if(!r.ok){
    const err=new Error(data.error||data.message||text||r.statusText);
    err.code=data.code||'';
    throw err;
  }
  return data;
}

async function refreshUserSession(){
  const old=authSession(); if(!old?.refresh_token)return null;
  const current=()=>authSession()?.access_token===old.access_token&&authSession()?.user?.id===old.user?.id;
  try{const d=await authApi('token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:old.refresh_token})});if(!current())return null;saveAuthSession(d);return d}catch(e){if(current())saveAuthSession(null);return null}
}
function authEmail(){ return String(authSession()?.user?.email||'').trim().toLowerCase(); }

async function signInOrClaimLegacyAccount(email,password){
  try{
    return await authApi('token?grant_type=password',{
      method:'POST',
      body:JSON.stringify({email,password})
    });
  }catch(loginErr){
    const claimPayload={email,password,device_id:deviceId(),language:state.lang};
    const runClaim=async payload=>{
      const claimed=await invokeEdgeFunction('nh7-claim-legacy-auth',payload);
      const session=claimed?.session||claimed;
      if(!session?.access_token)throw new Error('No authenticated session was returned.');
      return session;
    };
    try{
      return await runClaim(claimPayload);
    }catch(claimErr){
      const code=String(claimErr?.code||'');
      if(code==='ACCOUNT_EXISTS'||code==='EXISTING_CONFIRMED_ACCOUNT')throw loginErr;
      if(code==='PROFILE_VERIFICATION_REQUIRED'){
        const dobPrompt=state.lang==='fa'
          ?'برای تأیید حساب قدیمی، تاریخ تولدی را که هنگام ثبت‌نام نوشته‌اید به شکل سال-ماه-روز وارد کنید. مثال: 1980-09-19'
          :state.lang==='hr'
            ?'Za potvrdu starog računa unesite datum rođenja iz prijave u obliku GGGG-MM-DD.'
            :'To verify the old account, enter the date of birth used during registration in YYYY-MM-DD format.';
        const phonePrompt=state.lang==='fa'
          ?'شماره تلفنی را که هنگام ثبت‌نام نوشته‌اید وارد کنید.'
          :state.lang==='hr'
            ?'Unesite telefonski broj korišten pri registraciji.'
            :'Enter the phone number used during registration.';
        const birthDate=window.prompt(dobPrompt,'')?.trim()||'';
        if(!birthDate)throw claimErr;
        const phone=window.prompt(phonePrompt,'')?.trim()||'';
        if(!phone)throw claimErr;
        return await runClaim(Object.assign({},claimPayload,{birth_date:birthDate,phone}));
      }
      throw claimErr;
    }
  }
}

function accountLoginError(error){
  const code=String(error?.code||'').toLowerCase(),message=String(error?.message||'').toLowerCase();
  const invalid=code==='invalid_credentials'||message.includes('invalid login credentials')||message.includes('invalid credentials')||message.includes('wrong password');
  if(invalid)return state.lang==='fa'
    ?'ایمیل یا رمز عبور درست نیست. اگر این ایمیل قبلاً حساب داشته است، «فراموشی رمز عبور» را بزنید و یک رمز تازه بسازید.'
    :state.lang==='hr'
      ?'E-mail ili lozinka nisu ispravni. Ako je ovaj e-mail već imao račun, odaberite „Zaboravili ste lozinku?” i postavite novu lozinku.'
      :'The email or password is incorrect. If this email had an account before, choose “Forgot password” and set a new password.';
  if(code==='email_not_confirmed'||message.includes('email not confirmed'))return state.lang==='fa'
    ?'ایمیل این حساب هنوز تأیید نشده است. ایمیل تأیید و پوشه Spam/Junk را بررسی کنید.'
    :state.lang==='hr'
      ?'E-mail računa još nije potvrđen. Provjerite poruku za potvrdu i mapu Spam/Junk.'
      :'This account email is not confirmed yet. Check the confirmation email and Spam/Junk.';
  if(!navigator.onLine||message==='failed to fetch')return state.lang==='fa'?'اینترنت در دسترس نیست. اتصال را بررسی کنید.':state.lang==='hr'?'Nema internetske veze. Provjerite vezu.':'No internet connection. Check your connection.';
  return String(error?.message||tr('loginFailed'));
}

function deviceId(){
  let id=localStorage.getItem('nh7_device_id');
  if(!id){ id='dev_'+(globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : Date.now()+'_'+Math.random().toString(16).slice(2)); localStorage.setItem('nh7_device_id',id); }
  return id;
}
function currentUserEmail(){
  if(isExplicitlyLoggedOut()) return '';
  const ae=authEmail(); if(ae) return ae;
  try{
    const manual=(localStorage.getItem('nh7_manual_email')||'').trim().toLowerCase();
    const m=JSON.parse(localStorage.getItem('nh7_meeting_access')||'{}');
    const sc=JSON.parse(localStorage.getItem('nh7_school_access')||'{}');
    return (manual || sc.email || m.email || '').trim().toLowerCase();
  }catch(e){ return (localStorage.getItem('nh7_manual_email')||'').trim().toLowerCase(); }
}
async function cloudFetch(path, options={}){
  if(!CLOUD_ENABLED) throw new Error('Cloud disabled');
  const makeHeaders=()=>Object.assign({
    'apikey': SUPABASE_CONFIG.key,
    'Authorization': 'Bearer '+(authSession()?.access_token||SUPABASE_CONFIG.key),
    'Content-Type':'application/json','Prefer':'return=representation',
    'x-device-id': deviceId(),'x-user-email': currentUserEmail()
  }, options.headers||{});
  let res=await fetch(SUPABASE_CONFIG.url + '/rest/v1/' + path, Object.assign({}, options, {headers:makeHeaders()}));
  if(!res.ok){
    const txt=await res.text().catch(()=>'');
    if((res.status===401||txt.toLowerCase().includes('jwt expired')) && await refreshUserSession()){
      res=await fetch(SUPABASE_CONFIG.url + '/rest/v1/' + path, Object.assign({}, options, {headers:makeHeaders()}));
      if(res.ok){if(res.status===204)return null;return res.json().catch(()=>null)}
      throw new Error(await res.text().catch(()=>res.statusText));
    }
    throw new Error(txt || res.statusText);
  }
  if(res.status===204) return null;
  return res.json().catch(()=>null);
}

async function cloudRpc(name, payload={}){
  return cloudFetch('rpc/'+name, {method:'POST', body:JSON.stringify(payload)});
}

// Community 2.5 web parity bridge. Keep this limited to publishable-key/session-scoped APIs.
// Existing local profile-photo v563/v564 remains authoritative for the current top bar;
// cloud Profile is exposed as its own route to avoid changing existing users' header state.
window.NH7_COMMUNITY_CTX_V502={
  lang:()=>state.lang,
  html,
  card,
  view:()=>view,
  navigate,
  isLoggedIn:isAccountLoggedIn,
  session:authSession,
  email:authEmail,
  profileName:()=>getKnownUserProfile().name||'',
  cloudFetch,
  cloudRpc,
  publicStorageUrl:(bucket,path)=>SUPABASE_CONFIG.url+'/storage/v1/object/public/'+encodeURIComponent(bucket)+'/'+String(path||'').split('/').map(encodeURIComponent).join('/'),
  storageUpload:async(bucket,path,body,contentType='application/octet-stream',upsert=false)=>{
    const makeHeaders=()=>({apikey:SUPABASE_CONFIG.key,Authorization:'Bearer '+(authSession()?.access_token||SUPABASE_CONFIG.key),'Content-Type':contentType,'x-upsert':upsert?'true':'false'});
    const url=SUPABASE_CONFIG.url+'/storage/v1/object/'+encodeURIComponent(bucket)+'/'+String(path||'').split('/').map(encodeURIComponent).join('/');
    let res=await fetch(url,{method:'POST',headers:makeHeaders(),body});
    if(!res.ok&&(res.status===401||res.status===403)&&await refreshUserSession())res=await fetch(url,{method:'POST',headers:makeHeaders(),body});
    if(!res.ok)throw new Error(await res.text().catch(()=>res.statusText));
    return res.json().catch(()=>({}));
  },
  storageRemove:async(bucket,paths)=>{
    const list=(Array.isArray(paths)?paths:[paths]).filter(Boolean);if(!list.length)return{};
    const makeHeaders=()=>({apikey:SUPABASE_CONFIG.key,Authorization:'Bearer '+(authSession()?.access_token||SUPABASE_CONFIG.key),'Content-Type':'application/json'});
    const url=SUPABASE_CONFIG.url+'/storage/v1/object/'+encodeURIComponent(bucket);
    let res=await fetch(url,{method:'DELETE',headers:makeHeaders(),body:JSON.stringify({prefixes:list})});
    if(!res.ok&&(res.status===401||res.status===403)&&await refreshUserSession())res=await fetch(url,{method:'DELETE',headers:makeHeaders(),body:JSON.stringify({prefixes:list})});
    if(!res.ok)throw new Error(await res.text().catch(()=>res.statusText));
    return res.json().catch(()=>({}));
  },
  privateStorageObjectUrl:async(bucket,path)=>{
    const makeHeaders=()=>({apikey:SUPABASE_CONFIG.key,Authorization:'Bearer '+(authSession()?.access_token||SUPABASE_CONFIG.key)});
    const url=SUPABASE_CONFIG.url+'/storage/v1/object/authenticated/'+encodeURIComponent(bucket)+'/'+String(path||'').split('/').map(encodeURIComponent).join('/');
    let res=await fetch(url,{headers:makeHeaders()});
    if(!res.ok&&(res.status===401||res.status===403)&&await refreshUserSession())res=await fetch(url,{headers:makeHeaders()});
    if(!res.ok)throw new Error(await res.text().catch(()=>res.statusText));
    return URL.createObjectURL(await res.blob());
  }
};

const NH7_FAST_CLOUD_TIMEOUT_V470=5000;
function nh7WithTimeoutV470(promise,timeoutMs=NH7_FAST_CLOUD_TIMEOUT_V470){
  let timer=0;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('NH7 cloud timeout')),Math.max(500,Number(timeoutMs)||NH7_FAST_CLOUD_TIMEOUT_V470))});
  return Promise.race([Promise.resolve(promise),timeout]).finally(()=>clearTimeout(timer));
}
async function nh7TimedCloudFetchV470(path,options={},timeoutMs=NH7_FAST_CLOUD_TIMEOUT_V470){
  const ms=Math.max(500,Number(timeoutMs)||NH7_FAST_CLOUD_TIMEOUT_V470);
  if(typeof AbortController==='undefined')return nh7WithTimeoutV470(cloudFetch(path,options),ms);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
  try{return await nh7WithTimeoutV470(cloudFetch(path,Object.assign({},options,{signal:controller.signal})),ms)}
  finally{clearTimeout(timer);controller.abort()}
}
function nh7TimedCloudRpcV470(name,payload={},timeoutMs=NH7_FAST_CLOUD_TIMEOUT_V470){
  return nh7TimedCloudFetchV470('rpc/'+name,{method:'POST',body:JSON.stringify(payload)},timeoutMs);
}
function enqueueCloud(op){
  if(window.NH7LocalFirstWave2&&nh7LocalFirstEligibleWave2(op))return window.NH7LocalFirstWave2.enqueue(op);
  const owner=window.NH7LocalFirstWave2?.identity();if(owner)op={...op,owner_uid:owner.uid,owner_scope:owner.owner};
  const q=JSON.parse(localStorage.getItem('nh7_cloud_queue')||'[]');
  q.push(Object.assign({id:Date.now()+'_'+Math.random().toString(16).slice(2),createdAt:new Date().toISOString()},op));
  localStorage.setItem('nh7_cloud_queue',JSON.stringify(q));
  localStorage.setItem('nh7_cloud_status','queued');
}
let nh7CloudDrainWave1=null;
function syncCloudQueue(){
  window.NH7LocalFirstWave2?.importLegacyMain();
  window.NH7LocalFirstWave2?.flush().catch(console.warn);
  if(!navigator.onLine)return Promise.resolve();
  if(nh7CloudDrainWave1)return nh7CloudDrainWave1;
  nh7CloudDrainWave1=drainCloudQueueWave1().finally(()=>{nh7CloudDrainWave1=null});
  return nh7CloudDrainWave1;
}
async function drainCloudQueueWave1(){
  const attempted=new Set(),send=(path,options)=>window.NH7LocalFirstWave2?window.NH7LocalFirstWave2.legacySend(path,options):cloudFetch(path,options);
  while(navigator.onLine){
    const queue=JSON.parse(localStorage.getItem('nh7_cloud_queue')||'[]'),activeEmail=authEmail();
    const batch=queue.filter(op=>(!window.NH7LocalFirstWave2||window.NH7LocalFirstWave2.legacyEligible(op))&&!attempted.has(op.id||JSON.stringify(op))&&(!op.owner_email||String(op.owner_email).toLowerCase()===activeEmail));
    if(!batch.length)break;
    for(const op of batch){
      if(!navigator.onLine)break;
      if(window.NH7LocalFirstWave2&&!window.NH7LocalFirstWave2.legacyEligible(op))continue;
      if(op.owner_email&&String(op.owner_email).toLowerCase()!==authEmail())continue;
      attempted.add(op.id||JSON.stringify(op));
      try{
        if(op.type==='insert')await send(op.table,{method:'POST',body:JSON.stringify(op.payload)});
        else if(op.type==='upsert')await send(op.table+'?on_conflict='+encodeURIComponent(op.conflict||'device_id'),{method:'POST',headers:{'Prefer':'resolution=merge-duplicates,return=representation'},body:JSON.stringify(op.payload)});
        else if(op.type==='delete')await send(op.path,{method:'DELETE'});
        else continue;
        // Acknowledge only this successful operation against the latest queue.
        const latest=JSON.parse(localStorage.getItem('nh7_cloud_queue')||'[]');
        const index=latest.findIndex(row=>op.id?row.id===op.id:JSON.stringify(row)===JSON.stringify(op));
        if(index>=0)latest.splice(index,1);
        localStorage.setItem('nh7_cloud_queue',JSON.stringify(latest));
      }catch(e){console.warn('Cloud sync failed',e)}
    }
  }
  const remaining=JSON.parse(localStorage.getItem('nh7_cloud_queue')||'[]');
  localStorage.setItem('nh7_cloud_status',remaining.length||window.NH7LocalFirstWave2?.pending().length?'queued':'synced');
}
function nh7LocalFirstEligibleWave2(op){return ['user_notes','nh7_account_notes','user_progress','nh7_account_progress','saved_verses','nh7_account_saved_verses'].includes(op.table)||/^(user_notes|nh7_account_notes|saved_verses|nh7_account_saved_verses)\?/.test(op.path||'')}
async function saveCloud(op){
  if(window.NH7LocalFirstWave2&&nh7LocalFirstEligibleWave2(op)){enqueueCloud(op);return true}
  enqueueCloud(op);await syncCloudQueue();
}
window.NH7LocalFirstWave2?.configure(async(path,options,owner,edge=false)=>{
  if(!window.NH7LocalFirstWave2.isCurrent(owner))throw Error('session_changed');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  try{
    const response=await fetch(SUPABASE_CONFIG.url+(edge?'/functions/v1/':'/rest/v1/')+path,{...options,signal:controller.signal,headers:{apikey:SUPABASE_CONFIG.key,Authorization:'Bearer '+(owner.token||SUPABASE_CONFIG.key),'Content-Type':'application/json','x-device-id':deviceId(),'x-user-email':owner.email,...options.headers}});
    if(!response.ok)throw Error('Personal sync HTTP '+response.status);
    if(response.status===204)return null;
    return await response.json();
  }finally{clearTimeout(timer)}
});
window.NH7_PERSONAL_SYNC_BRIDGE_WAVE2={saveNote:(...args)=>saveNoteCloud(...args),saveProgress:(...args)=>saveProgressCloud(...args),deleteNote:(...args)=>deleteNoteCloudWave2(...args),clearVerse:async(key,value,payload)=>{localStorage.setItem(key,JSON.stringify(value));await saveProgressCloud(key,value);if(payload)await window.NH7BibleBatchV230?.syncPayload?.(payload)}};
async function deleteNoteCloudWave2(key){
  const localKey='nh7_'+key,email=accountCloudEmail(),expected_content=localStorage.getItem(localKey);
  localStorage.removeItem(localKey);
  const ops=[{type:'delete',sync_key:'user_notes:'+key,expected_content,local_key:localKey,path:'user_notes?device_id=eq.'+encodeURIComponent(deviceId())+'&note_key=eq.'+encodeURIComponent(key)}];
  if(email)ops.push({type:'delete',owner_email:email,sync_key:'nh7_account_notes:'+key,expected_content,local_key:localKey,path:'nh7_account_notes?user_email=eq.'+encodeURIComponent(email)+'&note_key=eq.'+encodeURIComponent(key)});
  for(const op of ops)enqueueCloud(op);
}

function cloudStatusText(){
  const s=localStorage.getItem('nh7_cloud_status')||'local';
  if(state.lang==='fa') return s==='synced'?'ذخیره ابری همگام است.':s==='queued'?'چند مورد برای همگام‌سازی ابری در صف است.':'ذخیره محلی فعال است؛ بعد از ساخت جدول‌ها ذخیره ابری فعال می‌شود.';
  if(state.lang==='hr') return s==='synced'?'Cloud spremanje je sinkronizirano.':s==='queued'?'Neke stavke čekaju sinkronizaciju u oblak.':'Lokalno spremanje je aktivno; cloud se uključuje nakon stvaranja tablica.';
  return s==='synced'?'Cloud save is synced.':s==='queued'?'Some items are waiting for cloud sync.':'Local save is active; cloud starts after the tables are created.';
}
async function saveRegistrationCloud(data){
  const payload=Object.assign({},data,{device_id:deviceId()});
  try{
    const result=await cloudRpc('nh7_submit_registration_v3',{
      p_type:data.kind||'general',p_email:data.email||'',p_device_id:deviceId(),p_language:state.lang,p_payload:payload
    });
    return Array.isArray(result)?result[0]:result;
  }catch(e){console.warn('Registration RPC unavailable',e);throw e}
}
function accountCloudEmail(){return isAccountLoggedIn()?authEmail():''}
function accountProgressKey(key){const k=String(key||'');return k.startsWith('nh7_')?k:'nh7_'+k}
async function saveVerseCloud(ref){
  const email=accountCloudEmail(),now=new Date().toISOString();
  const ops=[{type:'upsert',table:'saved_verses',conflict:'device_id,ref',payload:{device_id:deviceId(),ref,language:state.lang}}];
  if(email)ops.push({type:'upsert',table:'nh7_account_saved_verses',conflict:'user_email,ref',owner_email:email,payload:{user_email:email,ref,language:state.lang,updated_at:now}});
  await Promise.all(ops.map(saveCloud));
}
async function deleteVerseCloud(ref){
  const email=accountCloudEmail();
  const ops=[{type:'delete',sync_key:'saved_verses:'+ref,path:'saved_verses?device_id=eq.'+encodeURIComponent(deviceId())+'&ref=eq.'+encodeURIComponent(ref)}];
  if(email)ops.push({type:'delete',sync_key:'nh7_account_saved_verses:'+ref,owner_email:email,path:'nh7_account_saved_verses?user_email=eq.'+encodeURIComponent(email)+'&ref=eq.'+encodeURIComponent(ref)});
  await Promise.all(ops.map(saveCloud));
}
async function saveNoteCloud(key,content){
  const email=accountCloudEmail(),now=new Date().toISOString();
  localStorage.setItem('nh7_'+key,content);
  const ops=[{type:'upsert',table:'user_notes',conflict:'device_id,note_key',local_key:'nh7_'+key,payload:{device_id:deviceId(),note_key:key,content,language:state.lang,updated_at:now}}];
  if(email)ops.push({type:'upsert',table:'nh7_account_notes',conflict:'user_email,note_key',owner_email:email,local_key:'nh7_'+key,payload:{user_email:email,note_key:key,content,language:state.lang,updated_at:now}});
  await Promise.all(ops.map(saveCloud));
}
async function saveProgressCloud(key,value){
  const email=accountCloudEmail(),now=new Date().toISOString();
  restoreAccountProgressValue(accountProgressKey(key),value);
  const ops=[{type:'upsert',table:'user_progress',conflict:'device_id,progress_key',local_key:accountProgressKey(key),payload:{device_id:deviceId(),progress_key:key,value,language:state.lang,updated_at:now}}];
  if(email)ops.push({type:'upsert',table:'nh7_account_progress',conflict:'user_email,progress_key',owner_email:email,local_key:accountProgressKey(key),payload:{user_email:email,progress_key:accountProgressKey(key),value,language:state.lang,updated_at:now}});
  await Promise.all(ops.map(saveCloud));
}
function nh7UnwrapCloudValueV544(value){
  let current=value;
  for(let i=0;i<4;i++){
    if(current&&typeof current==='object'&&!Array.isArray(current)&&Object.prototype.hasOwnProperty.call(current,'value')){current=current.value;continue}
    if(typeof current!=='string')break;
    const raw=current.trim();if(!(raw.startsWith('{')&&raw.endsWith('}')))break;
    let parsed=null;try{parsed=JSON.parse(raw)}catch(_){break}
    if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)&&Object.prototype.hasOwnProperty.call(parsed,'value')){current=parsed.value;continue}
    break;
  }
  return current;
}
function restoreAccountProgressValue(key,value){
  value=nh7UnwrapCloudValueV544(value);
  if(key==='nh7_gratitude_completed'&&value&&Array.isArray(value.completed)){
    localStorage.setItem(key,JSON.stringify(value.completed));
    return;
  }
  if(value&&typeof value==='object'&&!Array.isArray(value)&&Object.prototype.hasOwnProperty.call(value,'__raw')){
    localStorage.setItem(key,String(value.__raw??''));
    return;
  }
  localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value??{}));
}
function nh7MergeBibleStateV544(key,cloudValue){
  const incoming=nh7UnwrapCloudValueV544(cloudValue);
  if(!incoming||typeof incoming!=='object'||Array.isArray(incoming)){if(localStorage.getItem(key)===null)restoreAccountProgressValue(key,incoming);return}
  let local={};try{local=JSON.parse(localStorage.getItem(key)||'{}')}catch(_){local={}}
  if(!local||typeof local!=='object'||Array.isArray(local))local={};
  const merged=Object.assign({},incoming,local);
  if(!String(local.note||'').trim()&&String(incoming.note||'').trim())merged.note=incoming.note;
  if(local.saved!==true&&incoming.saved===true)merged.saved=true;
  if(!local.highlight&&incoming.highlight){merged.highlight=true;merged.highlightColor=incoming.highlightColor||merged.highlightColor||'yellow'}
  localStorage.setItem(key,JSON.stringify(merged));
}
function restoreAccountCloudData(force=false){
  return window.NH7LocalFirstWave2?window.NH7LocalFirstWave2.readOnce('account-restore',()=>restoreAccountCloudDataWave2(force)):restoreAccountCloudDataWave2(force);
}
async function restoreAccountCloudDataWave2(force=false){
  const email=accountCloudEmail(),sync=window.NH7LocalFirstWave2,owner=sync?.identity();
  if(!email||!navigator.onLine)return false;
  const marker='nh7_account_cloud_restore_v544_'+email;
  if(!force&&sessionStorage.getItem(marker)==='1')return true;
  try{
    const base=await Promise.all([
      cloudFetch('nh7_account_notes?select=note_key,content,updated_at&user_email=eq.'+encodeURIComponent(email),{method:'GET'}),
      cloudFetch('nh7_account_progress?select=progress_key,value,updated_at&user_email=eq.'+encodeURIComponent(email),{method:'GET'}),
      cloudFetch('nh7_account_saved_verses?select=ref&user_email=eq.'+encodeURIComponent(email),{method:'GET'})
    ]);
    if(sync&&!sync.isCurrent(owner))return false;
    const notes=base[0],progress=base[1],verses=base[2];
    let verseMarks=[];
    try{verseMarks=await cloudFetch('nh7_account_verse_marks_v230?select=verse_key,verse_ref,saved,highlight_color,note,updated_at&user_email=eq.'+encodeURIComponent(email),{method:'GET'})}catch(e){console.warn('Verse marks restore unavailable',e)}
    if(sync&&!sync.isCurrent(owner))return false;
    (Array.isArray(notes)?notes:[]).forEach(row=>{
      const key='nh7_'+String(row.note_key||'');
      const incoming=window.NH7NoteTextV501?.normalize?.(nh7UnwrapCloudValueV544(row.content))??String(nh7UnwrapCloudValueV544(row.content)??'');
      const localRaw=localStorage.getItem(key);
      const local=window.NH7NoteTextV501?.normalize?.(localRaw||'')??String(localRaw||'');
      sync?.observe('nh7_account_notes',key,row);
      if(sync&&(!sync.allowRestore(key)||local&&incoming&&local!==incoming)){sync.preserveRemote(key,local,row);return}
      // Cloud restore is fill-only for note text. Existing local text, including a
      // repairable legacy wrapper, always wins so upgrades cannot erase user edits.
      if(incoming&&!String(local).trim())localStorage.setItem(key,String(incoming));
    });
    (Array.isArray(progress)?progress:[]).forEach(row=>{
      const key=accountProgressKey(row.progress_key);if(!key)return;
      sync?.observe('nh7_account_progress',key,row);
      if(sync&&!sync.allowRestore(key)){sync.preserveRemote(key,localStorage.getItem(key),row);return}
      if(key.startsWith('nh7_bible_state_'))nh7MergeBibleStateV544(key,row.value);
      else if(localStorage.getItem(key)===null)restoreAccountProgressValue(key,row.value);
    });
    const refs=new Set((Array.isArray(verses)?verses:[]).map(x=>String(x.ref||'')).filter(Boolean));
    (Array.isArray(verseMarks)?verseMarks:[]).forEach(row=>{
      const key=accountProgressKey(row.verse_key);if(!key||!key.startsWith('nh7_bible_state_'))return;
      sync?.observe('nh7_account_verse_marks_v230',key,row);
      if(sync&&!sync.allowRestore(key))return;
      let local={};try{local=JSON.parse(localStorage.getItem(key)||'{}')}catch(_){local={}}
      if(!local||typeof local!=='object'||Array.isArray(local))local={};
      if(!String(local.note||'').trim()&&String(row.note||'').trim())local.note=String(row.note);
      if(row.saved){local.saved=true;if(row.verse_ref)refs.add(String(row.verse_ref))}
      if(row.highlight_color&&!local.highlight){local.highlight=true;local.highlightColor=String(row.highlight_color)}
      localStorage.setItem(key,JSON.stringify(local));
    });
    if(refs.size){
      let local=[];try{local=JSON.parse(localStorage.getItem('nh7_bookmarks')||'[]')}catch(e){}
      localStorage.setItem('nh7_bookmarks',JSON.stringify(sync?sync.mergeRefs(local,[...refs]):[...new Set([...(Array.isArray(local)?local:[]),...refs])]));
    }
    sessionStorage.setItem(marker,'1');
    localStorage.setItem('nh7_account_cloud_restored_at',new Date().toISOString());
    try{window.NH7NoteTextV501?.repairKnownNotes?.();window.NH7MyNotesV234?.renderNotesPanel?.();window.dispatchEvent(new CustomEvent('nh7-account-data-restored-v544'))}catch(_){}
    return true;
  }catch(e){
    console.warn('Account cloud restore failed',e);
    return false;
  }
}
function schoolSnapshotCacheKey(email){return 'nh7_school_snapshot_'+String(email||'').trim().toLowerCase()}
function readSchoolSnapshotCache(email){
  try{
    const v=JSON.parse(localStorage.getItem(schoolSnapshotCacheKey(email))||'null');
    return v&&Array.isArray(v.progress)&&Array.isArray(v.assignments)?v:null;
  }catch(e){return null}
}
function invalidateSchoolSnapshot(email=currentUserEmail()){if(email)localStorage.removeItem(schoolSnapshotCacheKey(email))}
async function getSchoolSnapshot(email=currentUserEmail(),force=false){
  email=String(email||'').trim().toLowerCase();
  const cycleTicket580=window.NH7SchoolCyclesV580?.ticket();
  const cached=window.NH7SchoolCyclesV580?.filterSnapshot(readSchoolSnapshotCache(email))||readSchoolSnapshotCache(email);
  if(!email||!isAccountLoggedIn())return Object.assign({progress:[],assignments:[],from_cache:true,error:'login_required'},cached||{});
  if(!navigator.onLine)return Object.assign({progress:[],assignments:[],from_cache:true,offline:true},cached||{});
  try{
    let snapshot=null;
    try{
      snapshot=await cloudRpc('nh7_get_my_school_snapshot_v2110',{});
      if(Array.isArray(snapshot))snapshot=snapshot[0]||{};
    }catch(rpcError){
      if(cycleTicket580?.uid&&!window.NH7SchoolCyclesV580.current(cycleTicket580))return {progress:[],assignments:[],error:'school_account_changed'};
      console.warn('School snapshot RPC unavailable; using REST fallback',rpcError);
      const [progress,assignments]=await Promise.all([
        cloudFetch('school_progress?select=*&user_email=eq.'+encodeURIComponent(email),{method:'GET'}),
        cloudFetch('school_assignments?select=*&user_email=eq.'+encodeURIComponent(email),{method:'GET'})
      ]);
      snapshot={progress:Array.isArray(progress)?progress:[],assignments:Array.isArray(assignments)?assignments:[]};snapshot=window.NH7SchoolCyclesV580?.filterSnapshot(snapshot)||snapshot;
    }
    if(cycleTicket580?.uid&&!window.NH7SchoolCyclesV580.current(cycleTicket580))return {progress:[],assignments:[],error:'school_account_changed'};
    if(window.NH7SchoolCyclesV580?.observe(snapshot,cycleTicket580)===false)return {progress:[],assignments:[],error:'school_cycle_changed'};
    const clean={
      ...(snapshot?.school_cycle?.contract===580?{school_cycle:snapshot.school_cycle}:{}),
      progress:Array.isArray(snapshot?.progress)?snapshot.progress:[],
      assignments:Array.isArray(snapshot?.assignments)?snapshot.assignments:[],
      saved_at:new Date().toISOString(),
      from_cache:false
    };
    localStorage.setItem(schoolSnapshotCacheKey(email),JSON.stringify(clean));
    return clean;
  }catch(e){
    if(cycleTicket580?.uid&&!window.NH7SchoolCyclesV580.current(cycleTicket580))return {progress:[],assignments:[],error:'school_account_changed'};
    console.warn('School snapshot load failed',e);
    return Object.assign({progress:[],assignments:[],from_cache:true,error:String(e?.message||e)},cached||{});
  }
}
async function saveQuestionCloud(item){
  const profile=getKnownUserProfile();
  const questionText=typeof item==='string'?item:item?.question;
  const clientId=typeof item==='object'?(item.client_question_id||item.id||''):'';
  const payload={device_id:deviceId(),client_question_id:clientId||null,question_text:questionText,author_name:profile.name||null,author_email:(currentUserEmail()||profile.email||null),language:state.lang,status:'pending'};
  await saveCloud({type:'insert',table:'qa_questions',payload});
}
async function saveInboxCloud(item){
  const payload={
    id:String(item.id),
    device_id:deviceId(),
    user_email:currentUserEmail() || null,
    title:item.title,
    body:item.body,
    category:item.category || 'app',
    language:item.language || item.lang || state.lang,
    delivered_at:item.createdAt || new Date().toISOString(),
    read_at:item.read ? (item.readAt || new Date().toISOString()) : null
  };
  await saveCloud({type:'upsert', table:'notification_inbox', conflict:'id', payload});
}

async function fetchLatestRegistration(kind){
  if(!CLOUD_ENABLED || !navigator.onLine) return null;
  const localKey = kind==='meeting' ? 'nh7_meeting_access' : 'nh7_school_access';
  const requestOwner=String(authSession()?.access_token||'')+'|'+currentUserEmail();
  const stillOwner=()=>requestOwner===String(authSession()?.access_token||'')+'|'+currentUserEmail();
  try{
    let local = JSON.parse(localStorage.getItem(localKey)||'{}');
    if(local.email&&authEmail()&&String(local.email).trim().toLowerCase()!==authEmail())local={};
    const email = (currentUserEmail() || local.email || '').trim().toLowerCase();
    const normalize = (row)=>Object.assign({}, row?.payload||{}, {
      email: (row?.payload?.email || row?.email || email || local.email || '').trim().toLowerCase(),
      status: row?.status || 'pending',
      cloudId: row?.registration_id || row?.id || local.cloudId || '',
      approvedBy: (row?.approved || row?.status==='approved') ? 'admin' : '',
      syncedAt: new Date().toISOString()
    });

    // Preferred v2 RPC: uses the signed-in account email, returns the approved row and its profile payload.
    try{
      const rpcRows = await cloudRpc('nh7_registration_access_v2', {p_type:kind, p_email:email, p_device_id:deviceId()});
      if(!stillOwner())return null;
      const r = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
      if(r && typeof r.found!=='undefined'){
        if(r.found){
          const data = Object.assign({}, local, r.payload||{}, normalize(r));
          localStorage.setItem(localKey, JSON.stringify(data));
          if(kind==='school') localStorage.setItem('nh7_user_profile', JSON.stringify({name:String((data.firstName||'')+' '+(data.lastName||'')).trim(),email:data.email||email,phone:data.phone||''}));
          return data;
        }
        return null;
      }
    }catch(v2Err){ console.warn('Registration v2 RPC unavailable, using legacy lookup', v2Err); }

    // Legacy secure RPC fallback.
    try{
      const rpcRows = await cloudRpc('nh7_registration_status', {p_type:kind, p_email:email, p_device_id:deviceId()});
      if(!stillOwner())return null;
      const r = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
      if(r && typeof r.found!=='undefined'){
        if(r.found){
          const data = Object.assign({}, local, normalize(r));
          localStorage.setItem(localKey, JSON.stringify(data));
          return data;
        }
        return null;
      }
    }catch(rpcErr){ console.warn('Registration RPC status check failed, using REST fallback', rpcErr); }

    // Robust REST fallback: load recent rows and match locally by email or device.
    let rows = await cloudFetch(`registrations?select=*&type=eq.${encodeURIComponent(kind)}&order=updated_at.desc,created_at.desc&limit=300`, {method:'GET'}).catch(()=>[]);
    if(!stillOwner())return null;
    rows = Array.isArray(rows) ? rows : [];
    const dev = deviceId();
    const matches = rows.filter(r=>{
      const p=r.payload||{};
      const re=String(p.email||'').trim().toLowerCase();
      return (email && re===email) || String(r.device_id||'')===dev;
    });
    const row = matches.find(r=>r.status==='approved') || matches[0] || null;
    if(row){ const data=normalize(row); localStorage.setItem(localKey, JSON.stringify(data)); return data; }
  }catch(e){ console.warn('Registration status check failed', e); }
  return null;
}
function defaultMeetingSettings(){
  // No bundled private credentials or offline authorization fallback.
  return {id:'unconfigured',meeting_url:'',phone_number:'',access_code:'',security_code:'',extra_info:''};
}
async function fetchMeetingSettings(){
  return null; // Legacy email/device RPC and direct table fallback are retired.
}
function renderMeetingDetails(){
  return `<p class="notice">${tr('notConfigured')}</p>`;
}

function tr(k){ return T[state.lang]?.[k] || T.en[k] || k; }
function l223(fa,en,hr){return state.lang==='fa'?fa:state.lang==='hr'?hr:en}
Object.assign(T.fa,{magazines:'مجلات ماهانه'});Object.assign(T.en,{magazines:'Monthly magazines'});Object.assign(T.hr,{magazines:'Mjesečni časopisi'});
Object.assign(T.en,{writtenBible:'Written Bible',apocrypha:'Apocrypha',bookList:'Book list',previousBook:'Previous book',nextBook:'Next book',previousChapter:'Previous chapter',nextChapter:'Next chapter',noteAvailable:'A note is saved for this verse',close:'Close',openExternal:'Open in browser',securePdfLoading:'Preparing the secure PDF…',schoolContentRequired:'School registration is required',schoolContentGate:'This protected teaching resource is available after school registration and administrator approval.',goToSchoolRegistration:'Go to school registration'});
Object.assign(T.fa,{writtenBible:'کتاب مقدس',apocrypha:'کتاب‌های اپوکریفا',bookList:'فهرست کتاب‌ها',previousBook:'کتاب قبلی',nextBook:'کتاب بعدی',previousChapter:'باب قبلی',nextChapter:'باب بعدی',noteAvailable:'برای این آیه یادداشت ذخیره شده است',close:'بستن',openExternal:'باز کردن در مرورگر',securePdfLoading:'در حال آماده‌سازی فایل امن PDF…',schoolContentRequired:'ثبت‌نام مدرسه لازم است',schoolContentGate:'این منبع آموزشی محافظت‌شده پس از ثبت‌نام در مدرسه و تأیید مدیر در دسترس قرار می‌گیرد.',goToSchoolRegistration:'رفتن به ثبت‌نام مدرسه'});
Object.assign(T.hr,{writtenBible:'Biblija',apocrypha:'Apokrifi',bookList:'Popis knjiga',previousBook:'Prethodna knjiga',nextBook:'Sljedeća knjiga',previousChapter:'Prethodno poglavlje',nextChapter:'Sljedeće poglavlje',noteAvailable:'Za ovaj redak spremljena je bilješka',close:'Zatvori',openExternal:'Otvori u pregledniku',securePdfLoading:'Priprema sigurne PDF datoteke…',schoolContentRequired:'Potrebna je registracija za školu',schoolContentGate:'Ovaj zaštićeni nastavni sadržaj dostupan je nakon registracije za školu i odobrenja administratora.',goToSchoolRegistration:'Idi na registraciju za školu'});

let nh7SchoolApprovalCacheV223={at:0,value:false,status:'none',owner:''};
function nh7ApprovalOwnerWave1(){return String(authSession()?.access_token||'')+'|'+currentUserEmail()}
async function nh7ApprovedSchoolAccessV223(force=false){
  const now=Date.now();
  const owner=nh7ApprovalOwnerWave1();
  if(!force&&owner===nh7SchoolApprovalCacheV223.owner&&now-nh7SchoolApprovalCacheV223.at<60000)return nh7SchoolApprovalCacheV223.value;
  let access={};
  try{access=JSON.parse(localStorage.getItem('nh7_school_access')||'{}')||{}}catch(e){}
  if(access.email&&authEmail()&&String(access.email).trim().toLowerCase()!==authEmail())access={};
  const localStatus=String(access?.status||'none').toLowerCase();
  const localValue=localStatus==='approved'||access?.approvedBy==='admin';
  if(localValue&&!force){
    nh7SchoolApprovalCacheV223={at:now,value:true,status:localStatus,owner};
    nh7WithTimeoutV470(fetchLatestRegistration('school'),4000).then(cloud=>{
      if(!cloud||owner!==nh7ApprovalOwnerWave1())return;
      const status=String(cloud?.status||'none').toLowerCase();
      nh7SchoolApprovalCacheV223={at:Date.now(),value:status==='approved'||cloud?.approvedBy==='admin',status,owner};
    }).catch(e=>console.warn('School access background check',e));
    return true;
  }
  try{
    const cloud=await nh7WithTimeoutV470(fetchLatestRegistration('school'),4000);
    if(cloud)access=cloud;
  }catch(e){console.warn('School access check',e)}
  if(owner!==nh7ApprovalOwnerWave1())return false;
  const status=String(access?.status||'none').toLowerCase();
  const value=status==='approved'||access?.approvedBy==='admin';
  nh7SchoolApprovalCacheV223={at:now,value,status,owner};
  return value;
}
function nh7RenderSchoolGateV223(resourceLabel=''){
  const status=nh7SchoolApprovalCacheV223.status;
  const statusText=status==='pending'?tr('pending'):tr('notStarted');
  view.innerHTML=card(tr('schoolContentRequired'),`<div class="nh7-school-content-gate"><div class="nh7-gate-icon">🎓</div><h2>${html(tr('schoolContentRequired'))}</h2><p>${html(tr('schoolContentGate'))}</p>${resourceLabel?`<p class="muted">${html(resourceLabel)}</p>`:''}<span class="badge">${html(statusText)}</span><div class="button-row"><button class="primary-btn" data-go="school" data-params='{"form":true}'>${html(tr('goToSchoolRegistration'))}</button><button class="secondary-btn" data-go="account">${html(tr('account'))}</button></div></div>`);
  return false;
}
async function nh7RequireSchoolAccessV223(resourceLabel=''){
  const ticket=routeTicketWave6();const approved=await nh7ApprovedSchoolAccessV223();try{routeCheckWave6(ticket)}catch{return false}if(approved)return true;
  return nh7RenderSchoolGateV223(resourceLabel);
}

const nh7ContentTrackLastV223=new Map();
function nh7TrackContentV223(contentType,contentId,title,completed=false,engagedSeconds=0){
  // Nonessential content-open/completion analytics retired to reduce Supabase I/O.
  return false;
}
function nh7TrackRenderedContentV223(route,params={}){
  const title=(view.querySelector('h1,h2,h3,strong')?.textContent||tr(route)||route).trim();
  let type=route,id='';
  if(route==='daily'){type='daily_content';id=String(params.tab||state.dailyTab||'word')+':'+String(params.gday||params.day||userCycleDay(365));}
  else if(route==='bible'&&params.mode==='chapter'){type='bible_chapter';id=String(params.bookId||'')+':'+String(params.chapter||1);}
  else if(route==='plans'){type='reading_plan';id=String(params.plan||params.day||'overview');}
  else if(route==='library'){type='library_section';id=String(params.tab||nh7LibraryTab||'public');}
  else {id=JSON.stringify(params||{}).slice(0,160)||'overview';}
  nh7TrackContentV223(type,id,title,false,0);
  window.NH7PerformanceWave1?.content(type,route==='daily'||route==='bible'||route==='plans'||route==='library'?id:'overview');
}

function pick(obj){ return (obj && (obj[state.lang] ?? obj.en ?? obj.fa ?? obj.hr)) || ''; }
function html(s){ return String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])).replace(/\n/g,'<br>'); }
function todayKey(d=new Date()){ return d.toISOString().slice(0,10); }
function dateDiffDays(a,b){ const A=new Date(a+'T00:00:00'); const B=new Date(b+'T00:00:00'); return Math.max(0, Math.floor((B-A)/86400000)); }
function firstUseDate(){let d=localStorage.getItem('nh7_first_use_date');if(!d){d=todayKey();localStorage.setItem('nh7_first_use_date',d);saveProgressCloud('nh7_first_use_date',{__raw:d}).catch(console.warn)}return d}
function userCycleDay(total){ return ((dateDiffDays(firstUseDate(), todayKey())) % total) + 1; }
function localNum(n){ return state.lang==='fa' ? String(n).replace(/\d/g, d=>'۰۱۲۳۴۵۶۷۸۹'[d]) : String(n); }
function localText(s){ return state.lang==='fa' ? String(s).replace(/\d/g, d=>'۰۱۲۳۴۵۶۷۸۹'[d]) : String(s); }
async function jfetch(path){ if(state.data[path]) return state.data[path]; const res=await fetch(path, {cache:'no-cache'}); if(!res.ok) throw new Error(path); const data=await res.json(); state.data[path]=data; return data; }
function itemsOf(data){ return data.items || data.days || data.proclamations || []; }

function nh7GamificationNormalize(raw){
  const g=raw&&typeof raw==='object'?raw:{};
  g.points=Math.max(0,Number(g.points||0)||0);
  g.badges=Array.isArray(g.badges)?[...new Set(g.badges.map(String))]:[];
  g.activity=g.activity&&typeof g.activity==='object'?g.activity:{};
  g.activityDays=Array.isArray(g.activityDays)?[...new Set(g.activityDays.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(String(x))))].sort().slice(-90):[];
  return g;
}
function nh7GamificationSave(g){const clean=nh7GamificationNormalize(g);localStorage.setItem('nh7_gamification',JSON.stringify(clean));saveProgressCloud('nh7_gamification',clean).catch(console.warn);return clean}
function addPoints(amount,badgeId,activity='general'){
  const g=nh7GamificationNormalize(JSON.parse(localStorage.getItem('nh7_gamification')||'{}'));
  g.points+=Math.max(0,Number(amount||0)||0);
  if(badgeId&&!g.badges.includes(String(badgeId)))g.badges.push(String(badgeId));
  for(const [threshold,id] of [[25,'growth_25'],[75,'growth_75'],[150,'growth_150'],[300,'growth_300']])if(g.points>=threshold&&!g.badges.includes(id))g.badges.push(id);
  const key=String(activity||badgeId||'general');g.activity[key]=Number(g.activity[key]||0)+1;
  const day=todayKey();if(!g.activityDays.includes(day))g.activityDays.push(day);
  nh7GamificationSave(g);
}
function gamification(){try{return nh7GamificationNormalize(JSON.parse(localStorage.getItem('nh7_gamification')||'{}'))}catch(_){return nh7GamificationNormalize({})}}
const NH7_GROWTH_LEVELS=[
  {min:0,fa:'شروع مسیر',en:'Beginning the Journey',hr:'Početak puta'},
  {min:25,fa:'در حال رشد',en:'Growing',hr:'Rast'},
  {min:75,fa:'استوار',en:'Steadfast',hr:'Postojan'},
  {min:150,fa:'پایدار',en:'Faithful',hr:'Vjeran'},
  {min:300,fa:'ثمرآور',en:'Fruitful',hr:'Plodonosan'},
  {min:600,fa:'خدمتگزار',en:'Serving',hr:'Služenje'},
  {min:1000,fa:'استوار در مسیر',en:'Established',hr:'Učvršćen'}
];
function nh7GrowthLevel(points){let idx=0;for(let i=0;i<NH7_GROWTH_LEVELS.length;i++)if(points>=NH7_GROWTH_LEVELS[i].min)idx=i;const cur=NH7_GROWTH_LEVELS[idx],next=NH7_GROWTH_LEVELS[idx+1]||null;return{number:idx+1,name:cur[state.lang]||cur.en,min:cur.min,nextMin:next?.min||null,nextName:next?.[state.lang]||next?.en||'',percent:next?Math.max(0,Math.min(100,Math.round((points-cur.min)/(next.min-cur.min)*100))):100}}
function nh7ActivityStreak(days){const set=new Set(days||[]);let streak=0,d=new Date();for(let i=0;i<366;i++){const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');if(!set.has(key)){if(i===0){d.setDate(d.getDate()-1);continue}break}streak++;d.setDate(d.getDate()-1)}return streak}
function badgeName(id){
  const names={
    first_verse:{fa:'اولین آیه ذخیره‌شده',en:'First Saved Verse',hr:'Prvi spremljeni stih'},
    daily_1:{fa:'شروع کلام روزانه',en:'Daily Word Starter',hr:'Početak dnevne Riječi'},
    gratitude_1:{fa:'شروع شکرگزاری',en:'Gratitude Starter',hr:'Početak zahvalnosti'},
    plan_1:{fa:'شروع برنامه کتاب‌مقدس',en:'Bible Plan Starter',hr:'Početak biblijskog plana'},
    growth_25:{fa:'قدم‌های استوار',en:'Steady Steps',hr:'Postojani koraci'},
    growth_75:{fa:'رشد پیوسته',en:'Consistent Growth',hr:'Stalan rast'},
    growth_150:{fa:'پایداری',en:'Faithful Progress',hr:'Vjeran napredak'},
    growth_300:{fa:'ثمرآوری',en:'Fruitful Journey',hr:'Plodonosan put'}
  };return names[id]?.[state.lang]||id;
}
function nh7GrowthHtml(g){
  const level=nh7GrowthLevel(g.points),streak=nh7ActivityStreak(g.activityDays),badges=g.badges||[];
  const next=level.nextMin==null?nh7UiL('بالاترین مرحله فعلی','Highest current level','Najviša trenutna razina'):nh7UiL(`تا مرحله بعد ${localNum(Math.max(0,level.nextMin-g.points))} امتیاز`,`${Math.max(0,level.nextMin-g.points)} points to next level`,`Još ${Math.max(0,level.nextMin-g.points)} bodova do sljedeće razine`);
  return `<div class="nh7-growth-dashboard-v458"><div class="nh7-growth-head-v458"><div><span class="nh7-growth-level-v458">${nh7UiL('مرحله','Level','Razina')} ${localNum(level.number)}</span><h3>${html(level.name)}</h3></div><div class="nh7-growth-score-v458"><strong>${localNum(g.points)}</strong><small>${tr('points')}</small></div></div><div class="nh7-growth-track-v458" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${level.percent}"><i style="width:${level.percent}%"></i></div><p class="muted">${html(next)}</p><div class="nh7-growth-stats-v458"><div><strong>🔥 ${localNum(streak)}</strong><span>${nh7UiL('روز استمرار','day streak','dana niza')}</span></div><div><strong>🏅 ${localNum(badges.length)}</strong><span>${tr('badges')}</span></div><div><strong>🌱 ${localNum((g.activityDays||[]).length)}</strong><span>${nh7UiL('روزهای فعال','active days','aktivni dani')}</span></div></div>${badges.length?`<div class="nh7-growth-badges-v458">${badges.map(id=>`<span class="badge">🏅 ${html(badgeName(id))}</span>`).join('')}</div>`:`<p class="muted">${nh7UiL('با مطالعه و تکمیل فعالیت‌ها، دستاوردهای مسیر رشد اینجا ظاهر می‌شوند.','Your growth achievements will appear here as you study and complete activities.','Postignuća rasta pojavit će se ovdje dok učite i dovršavate aktivnosti.')}</p>`}</div>`;
}

function setLang(lang){
  state.lang=lang; localStorage.setItem('nh7_lang',lang);
  document.documentElement.lang=lang; document.documentElement.dir=lang==='fa'?'rtl':'ltr'; document.body.dir = lang==='fa'?'rtl':'ltr';
  $('#langSelect').value=lang;
  $$('[data-i18n]').forEach(el=>el.textContent=tr(el.dataset.i18n));
  $$('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',tr(el.dataset.i18nAria)));
  const loadingCopy=$('#loadingTpl')?.content.querySelector('[data-i18n]');if(loadingCopy)loadingCopy.textContent=tr(loadingCopy.dataset.i18n);
  const brandStrong = $('.brand strong'); if(brandStrong) brandStrong.textContent = tr('appTitle');
  render(state.route, state.params, true);
}
function setCrumb(t){ $('#breadcrumb').textContent=t; $('#backBtn').classList.toggle('hidden', state.stack.length===0); $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.route===state.route)); }
function navigate(route, params={}, replace=false){
  if(route==='profile')route='account'; // Preserve legacy links without a second profile authority.
  if(!replace&&route===state.route&&JSON.stringify(params||{})===JSON.stringify(state.params||{}))return render(route,state.params);
  if(!replace && state.route) state.stack.push({route:state.route, params:state.params,scroll:document.getElementById('view')?.scrollTop||0,pageScroll:window.scrollY});
  state.route=route; state.params=params||{};
  try{ const url='#'+encodeURIComponent(route)+(Object.keys(state.params).length?':'+encodeURIComponent(JSON.stringify(state.params)):''); replace ? history.replaceState({route,params:state.params},'',url) : history.pushState({route,params:state.params},'',url); }catch(e){}
  const rendering=render(route,state.params),epoch=nh7NavigationEpochV456;return rendering.then(()=>{if(epoch===nh7NavigationEpochV456&&!params.verse){document.getElementById('view')?.scrollTo(0,0);window.scrollTo(0,0)}});
}
window.NH7_NAVIGATE=(route,params={},replace=false)=>navigate(route,params,replace);
function back(){
  const prev=state.stack.pop();
  if(prev){ state.route=prev.route; state.params=prev.params; const rendering=render(prev.route,prev.params,true),epoch=nh7NavigationEpochV456;rendering.then(()=>requestAnimationFrame(()=>{if(epoch===nh7NavigationEpochV456&&state.route===prev.route&&state.params===prev.params){view.scrollTop=prev.scroll||0;window.scrollTo(0,prev.pageScroll||0)}})); try{ history.replaceState({route:prev.route,params:prev.params},'', '#'+encodeURIComponent(prev.route)+(Object.keys(prev.params||{}).length?':'+encodeURIComponent(JSON.stringify(prev.params)):'')); }catch(e){} return; }
  if(state.route && state.route!=='home'){ state.route='home'; state.params={}; render('home',{},true); try{ history.replaceState({route:'home',params:{}},'', '#home'); }catch(e){} }
}
function card(title, body, cls=''){ return `<section class="card ${cls}">${title?`<h2>${html(title)}</h2>`:''}${body}</section>`; }
function tile(route, emoji, title, sub='', params={}){ return `<button class="tile" data-go="${html(route)}" data-params='${html(JSON.stringify(params||{}))}'><span class="emoji">${emoji}</span><strong>${html(title)}</strong>${sub?`<small>${html(sub)}</small>`:''}</button>`; }
function notice(text){ return `<div class="notice">${html(text)}</div>`; }
function registrationStatus(access={}){ return access.status==='pending'?tr('pending'):(access.status==='approved'?tr('approved'):tr('guest')); }
function optionYesNo(value=''){ return `<option value="">---</option><option value="yes" ${value==='yes'?'selected':''}>${tr('yes')}</option><option value="no" ${value==='no'?'selected':''}>${tr('no')}</option>`; }
function normalizeQuestionText(q){ return String(q||'').trim().replace(/\s+/g,' ').toLowerCase(); }
function getKnownUserProfile(){
  const person=window.NH7UserContextWave6?.person()||{name:'',email:authEmail()};let phone='';
  for(const key of ['nh7_user_profile','nh7_school_access','nh7_meeting_access'])try{const row=JSON.parse(localStorage.getItem(key)||'null');if(window.NH7UserContextWave6?.cacheOwned(row)&&row.phone){phone=String(row.phone);break}}catch{}
  return {...person,phone};
}

function registrationFormHtml(kind, access={}){
  const v=(k)=>html(access[k]||'');
  const dobHint = state.lang==='fa' ? 'روز / ماه / سال' : (state.lang==='hr' ? 'dan / mjesec / godina' : 'day / month / year');
  return card(tr('registrationForm'), `
    <div class="form-row"><input id="reg_firstName" required placeholder="${tr('firstName')} *" value="${v('firstName')}"></div>
    <div class="form-row"><input id="reg_lastName" required placeholder="${tr('lastName')} *" value="${v('lastName')}"></div>
    <div class="form-row"><label for="reg_birthDate"><strong>${tr('birthDate')} *</strong><small>${dobHint}</small></label><input id="reg_birthDate" required type="date" aria-label="${tr('birthDate')}" value="${v('birthDate')}"></div>
    <div class="form-row"><input id="reg_city" required placeholder="${tr('city')} *" value="${v('city')}"></div>
    <div class="form-row"><input id="reg_country" required placeholder="${tr('country')} *" value="${v('country')}"></div>
    <div class="form-row"><input id="reg_spiritualAge" required placeholder="${tr('spiritualAge')} *" value="${v('spiritualAge')}"></div>
    <div class="form-row"><label>${tr('churchMember')} *</label><select id="reg_churchMember" required>${optionYesNo(access.churchMember)}</select></div>
    <div class="form-row"><input id="reg_churchName" required placeholder="${tr('churchName')} *" value="${v('churchName')}"></div>
    <div class="form-row"><input id="reg_pastorName" required placeholder="${tr('pastorName')} *" value="${v('pastorName')}"></div>
    <div class="form-row"><label>${tr('waterBaptism')} *</label><select id="reg_waterBaptism" required>${optionYesNo(access.waterBaptism)}</select></div>
    <div class="form-row"><label>${tr('salvationPrayer')} *</label><select id="reg_salvationPrayer" required>${optionYesNo(access.salvationPrayer)}</select></div>
    <div class="form-row"><label>${tr('eventsInterest')} *</label><select id="reg_eventsInterest" required>${optionYesNo(access.eventsInterest)}</select></div>
    <div class="form-row"><textarea id="reg_testimony" required placeholder="${tr('testimony')} *">${v('testimony')}</textarea></div>
    <div class="form-row"><input id="reg_howFound" required placeholder="${tr('howFound')} *" value="${v('howFound')}"></div>
    <div class="form-row"><input id="reg_phone" required placeholder="${tr('phone')} *" value="${v('phone')}"></div>
    <div class="form-row"><input id="reg_email" required type="email" placeholder="${tr('email')} *" value="${v('email')}"></div>
    <div class="form-row password-wrap"><input id="reg_password" required type="password" minlength="6" placeholder="${tr('password')} *"><button type="button" class="password-eye" data-toggle-password="reg_password">👁</button></div>
    <div class="form-row password-wrap"><input id="reg_confirmPassword" required type="password" minlength="6" placeholder="${tr('confirmPassword')} *"><button type="button" class="password-eye" data-toggle-password="reg_confirmPassword">👁</button></div>
    <button class="primary-btn registration-submit-btn" data-submit-registration="${kind}">${tr('submitRegistration')}</button>
    <div class="registration-submit-status" id="registrationSubmitStatus" role="status" aria-live="polite"></div>
  `);
}
async function collectRegistration(kind){
  const button=document.querySelector(`[data-submit-registration="${CSS.escape(kind)}"]`),statusEl=document.getElementById('registrationSubmitStatus');
  if(button?.dataset.submitting==='1')return;
  const say=(fa,en,hr)=>state.lang==='fa'?fa:state.lang==='hr'?hr:en;
  const setBusy=(busy,text='')=>{if(button){button.dataset.submitting=busy?'1':'0';button.disabled=busy;button.classList.toggle('is-busy',busy);button.textContent=text||(busy?say('در حال ثبت درخواست…','Submitting request…','Slanje zahtjeva…'):tr('submitRegistration'))}if(statusEl){statusEl.textContent=text||'';statusEl.classList.toggle('success',!busy&&!!text)}};
  const fields=['firstName','lastName','birthDate','city','country','spiritualAge','churchMember','churchName','pastorName','waterBaptism','salvationPrayer','eventsInterest','testimony','howFound','phone','email'];
  const data={status:'pending',submittedAt:new Date().toISOString(),kind};
  for(const f of fields){const el=$('#reg_'+f);data[f]=(el?.value||'').trim();if(!data[f]){alert(tr('requiredField'));el?.focus();return}}
  data.email=data.email.toLowerCase();
  const password=$('#reg_password')?.value||'',confirmPassword=$('#reg_confirmPassword')?.value||'';
  if(password.length<6){alert(tr('passwordMin'));return}if(password!==confirmPassword){alert(tr('passwordMismatch'));return}
  setBusy(true,say('درخواست دریافت شد؛ لطفاً صبر کنید…','Request received; please wait…','Zahtjev je primljen; pričekajte…'));
  try{
    let existingAccount=false,resetLinkSent=false;
    try{
      const created=await authApi('signup?redirect_to='+encodeURIComponent(NH7_PASSWORD_RESET_URL),{method:'POST',body:JSON.stringify({email:data.email,password,data:{full_name:(data.firstName+' '+data.lastName).trim(),language:state.lang}})});
      if(created?.access_token)saveAuthSession(created);
      else if(Array.isArray(created?.user?.identities)&&created.user.identities.length===0)existingAccount=true;
    }catch(e){
      const msg=String(e.message||'').toLowerCase();
      existingAccount=msg.includes('already')||msg.includes('registered')||msg.includes('exists')||String(e?.code||'').toLowerCase()==='user_already_exists';
      if(!existingAccount)throw e;
    }
    if(existingAccount){
      try{const signed=await authApi('token?grant_type=password',{method:'POST',body:JSON.stringify({email:data.email,password})});if(signed?.access_token){saveAuthSession(signed);existingAccount=false}}
      catch(loginError){try{localStorage.setItem('nh7_recovery_requested_at',String(Date.now()));await authApi('recover?redirect_to='+encodeURIComponent(NH7_PASSWORD_RESET_URL),{method:'POST',body:JSON.stringify({email:data.email})});resetLinkSent=true}catch(error){console.warn('Existing-account recovery',error)}}
    }
    localStorage.removeItem(EXPLICIT_LOGOUT_KEY);localStorage.setItem('nh7_manual_email',data.email);localStorage.setItem('nh7_user_profile',JSON.stringify({name:(data.firstName+' '+data.lastName).trim(),email:data.email,phone:data.phone||''}));
    const key=kind==='meeting'?'nh7_meeting_access':'nh7_school_access';localStorage.setItem(key,JSON.stringify(data));
    const result=await saveRegistrationCloud(data),finalStatus=String(result?.status||'pending');
    data.status=finalStatus;localStorage.setItem(key,JSON.stringify(data));
    const message=existingAccount?(resetLinkSent?say('درخواست شما ذخیره شد. این ایمیل از قبل حساب داشته است؛ لینک تعیین رمز تازه ارسال شد. ایمیل و پوشه Spam/Junk را بررسی کنید و سپس با رمز جدید وارد شوید.','Your request was saved. This email already had an account, so a password-reset link was sent. Check your email and Spam/Junk, set a new password, then sign in.','Vaš zahtjev je spremljen. Ovaj e-mail već ima račun pa je poslana poveznica za obnovu lozinke. Provjerite e-mail i Spam/Junk, postavite novu lozinku i prijavite se.'):say('درخواست شما ذخیره شد. این ایمیل از قبل حساب دارد؛ از صفحه ورود «فراموشی رمز عبور» را بزنید و رمز تازه بسازید.','Your request was saved. This email already has an account; use “Forgot password” on the sign-in page to set a new password.','Vaš zahtjev je spremljen. Ovaj e-mail već ima račun; na prijavi odaberite „Zaboravili ste lozinku?” i postavite novu lozinku.')):finalStatus==='approved'?say('ثبت‌نام شما تأیید شده است.','Your registration is approved.','Vaša registracija je odobrena.'):say('ثبت‌نام شما با موفقیت انجام شد. اکنون باید منتظر تأیید مدیر مدرسه بمانید.','Your registration was submitted successfully. Please wait for school administrator approval.','Registracija je uspješno poslana. Pričekajte odobrenje administratora škole.');
    setBusy(false,'✓ '+message);alert(message);
    setTimeout(()=>{if(data.salvationPrayer==='no')navigate('salvation',{},true);else render(kind==='meeting'?'meetings':'school',{},true)},250);
  }catch(e){
    console.warn(e);setBusy(false,say('درخواست هنوز ثبت نشده است. اینترنت را بررسی کنید و دوباره تلاش کنید.','The request has not been submitted yet. Check your connection and try again.','Zahtjev još nije poslan. Provjerite vezu i pokušajte ponovno.'));
    alert(statusEl?.textContent||String(e.message||e));
  }
}
function collectNotes(){
  const out=[];
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(!k) continue;
    if(k.startsWith('nh7_note_') || k.startsWith('nh7_gratitude_note_')){
      const val=localStorage.getItem(k);
      if(val) out.push({key:k.replace(/^nh7_/,'').replace(/_/g,' '), text:val});
    }
  }
  return out;
}
function savedVersesPanel(bookmarks){
  const unique=[...new Set((bookmarks||[]).filter(Boolean))];
  const items=unique.slice().reverse().map(ref=>`
    <div class="saved-verse-card">
      <strong>${html(localizeRef(ref))}</strong>
      <div class="button-row saved-verse-actions">
        <button class="secondary-btn" data-open-ref="${html(ref)}" data-open-ref-mode="verse">${tr('openSingleVerse')}</button>
        <button class="secondary-btn" data-open-ref="${html(ref)}" data-open-ref-mode="chapter">${tr('openWholeChapter')}</button>
        <button class="danger-btn" data-delete-bookmark="${html(ref)}">${tr('deleteSavedVerse')}</button>
      </div>
    </div>`).join('');
  return `<button class="secondary-btn" data-toggle-panel="savedVersesPanel">${tr('showSavedVerses')}</button><div id="savedVersesPanel" class="collapsible-panel hidden">${unique.length?`<div class="list">${items}</div>`:`<p class="muted">${tr('noSavedVerses')}</p>`}</div>`;
}
function notesPanel(){
  const notes=collectNotes();
  return `<button class="secondary-btn" data-toggle-panel="notesPanel">${tr('showMyNotes')}</button><div id="notesPanel" class="collapsible-panel hidden">${notes.length?`<div class="list">${notes.reverse().map(n=>`<div class="notice"><strong>${html(n.key)}</strong><p>${html(n.text)}</p></div>`).join('')}</div>`:`<p class="muted">${tr('noNotes')}</p>`}</div>`;
}



function inboxMessages(){
  return window.NH7Batch3A?.inboxRows()||[];
}
function setInboxMessages(arr){
  if(!window.NH7Batch3A?.canWriteInbox())return;
  localStorage.setItem('nh7_inbox_messages', JSON.stringify(arr));
  updateInboxBadge();
}
function inboxDeletedIds(){
  try{ return new Set(JSON.parse(localStorage.getItem('nh7_inbox_deleted_ids')||'[]').map(String)); }catch(e){ return new Set(); }
}
function setInboxDeletedIds(set){
  localStorage.setItem('nh7_inbox_deleted_ids', JSON.stringify(Array.from(set).slice(-500)));
}
function markInboxDeleted(ids){
  const deleted=inboxDeletedIds();
  ids.filter(Boolean).map(String).forEach(id=>deleted.add(id));
  setInboxDeletedIds(deleted);
}
function rawInboxLanguage(m){ return String(m.language || m.lang || '').toLowerCase(); }
function rawInboxLooksLikeOtherLanguage(m){
  const key=inboxMessageKey(m);
  if(!key) return false;
  const lang=rawInboxLanguage(m);
  if(lang && lang!==state.lang) return true;
  const text=(String(m.title||'')+' '+String(m.body||'')).toLowerCase();
  if(state.lang==='fa') return /daily word|faith proclamation|daily juice|gratitude reminder|morning prayer|sunday church|dnevni|podsjetnik|proglas vjere|zahvalnosti|molitv/.test(text);
  if(state.lang==='en') return /کلام روزانه|اعلان ایمان|آبمیوه|آب حیات|شکرگزاری|صبحگاهی|یکشنبه|dnevni|podsjetnik|proglas vjere|zahvalnosti|molitv/.test(text);
  if(state.lang==='hr') return /کلام روزانه|اعلان ایمان|آبمیوه|آب حیات|شکرگزاری|صبحگاهی|یکشنبه|daily word|faith proclamation|daily juice|gratitude reminder|morning prayer|sunday church/.test(text);
  return false;
}
function cleanupInboxLanguage(){
  const deleted=inboxDeletedIds();
  const cleaned=inboxMessages().filter(m=>!deleted.has(String(m.id)) && !rawInboxLooksLikeOtherLanguage(m));
  if(cleaned.length!==inboxMessages().length) setInboxMessages(cleaned);
}
function inboxUserKey(){return (currentUserEmail()?'email:'+currentUserEmail():'device:'+deviceId()).toLowerCase()}
async function saveInboxReceipt(messageId,changes={}){
  if(!messageId)return; const payload={user_key:inboxUserKey(),message_id:String(messageId),device_id:deviceId(),user_email:currentUserEmail()||null,read_at:changes.read_at||null,deleted_at:changes.deleted_at||null,updated_at:new Date().toISOString()};
  try{await cloudFetch('notification_inbox_receipts?on_conflict=user_key,message_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify(payload)})}catch(e){console.warn('Inbox receipt sync failed',e)}
}
async function fetchInboxReceipts(){
  try{const rows=await cloudFetch(`notification_inbox_receipts?select=message_id,read_at,deleted_at&user_key=eq.${encodeURIComponent(inboxUserKey())}&limit=500`,{method:'GET'});return Array.isArray(rows)?rows:[]}catch(e){return []}
}

async function deleteInboxCloud(id){
  if(!id)return; await saveInboxReceipt(id,{deleted_at:new Date().toISOString()});
}
function deleteInboxLocal(id){
  const target=inboxMessages().find(m=>String(m.id)===String(id));
  const canonical=target?inboxCanonicalGroup(target):String(id);
  const ids=[];
  const remaining=inboxMessages().filter(m=>{const match=String(m.id)===String(id)||inboxCanonicalGroup(m)===canonical;if(match){ids.push(String(m.id));return false}return true});
  markInboxDeleted([canonical,...ids]); setInboxMessages(remaining);
  ids.filter(x=>!x.startsWith('scheduled:')).forEach(x=>deleteInboxCloud(x));
}
function deleteVisibleInbox(){
  const groups=new Set(inboxDisplayMessages().map(inboxCanonicalGroup)); const ids=[];
  const remaining=inboxMessages().filter(m=>{if(groups.has(inboxCanonicalGroup(m))){ids.push(String(m.id));return false}return true});
  markInboxDeleted([...groups,...ids]); setInboxMessages(remaining);
  ids.filter(x=>!x.startsWith('scheduled:')).forEach(x=>deleteInboxCloud(x));
}
const INBOX_LOCALIZED_MESSAGES = {
  daily_word:{
    en:['Daily Word is ready','Receive God’s Word today and start your day in faith.'],
    fa:['کلام روزانه آماده است','امروز کلام خدا را دریافت کن و روزت را با ایمان شروع کن.'],
    hr:['Dnevna Riječ je spremna','Primi Božju Riječ danas i započni dan u vjeri.']
  },
  faith:{
    en:['Faith proclamation is ready','It is time for your faith proclamation; speak the Word.'],
    fa:['اعلان ایمان آماده است','وقت اعلان ایمان است؛ کلام را با دهانت اعلام کن.'],
    hr:['Proglas vjere je spreman','Vrijeme je za proglas vjere; izgovori Riječ.']
  },
  daily_juice:{
    en:['Daily Juice is ready','Today’s Daily Juice is ready; take a few minutes to strengthen your spirit.'],
    fa:['آب حیات روزانه آماده است','آب حیات روزانه امروز آماده است؛ چند دقیقه برای تقویت روح خود وقت بگذار.'],
    hr:['Dnevni sok je spreman','Današnji Daily Juice je spreman; odvoji nekoliko minuta za svoj duh.']
  },
  gratitude:{
    en:['Gratitude reminder','End today with thanksgiving and remember God’s goodness.'],
    fa:['یادآوری شکرگزاری','امروز را با شکرگزاری به پایان برسان و نیکویی خدا را به یاد آور.'],
    hr:['Podsjetnik zahvalnosti','Završi dan zahvalnošću i sjeti se Božje dobrote.']
  },
  morning_meeting:{
    en:['Morning prayer meeting reminder','The morning prayer meeting starts in 5 minutes.'],
    fa:['یادآوری جلسه دعای صبحگاهی','جلسه دعای صبحگاهی کلیسا ۵ دقیقه دیگر آغاز می‌شود.'],
    hr:['Podsjetnik za jutarnju molitvu','Jutarnji molitveni sastanak počinje za 5 minuta.']
  },
  sunday_service:{
    en:['Sunday church meeting reminder','The Sunday church meeting is ready. Tap to join.'],
    fa:['یادآوری جلسه کلیسای یکشنبه','جلسه کلیسای یکشنبه آماده است. برای ورود به جلسه کلیک کن.'],
    hr:['Podsjetnik za nedjeljni sastanak','Nedjeljni crkveni sastanak je spreman. Dodirni za ulazak.']
  }
};
function inboxMessageKey(m){
  if(window.NH7NotificationIntentsWave4?.owned(m))return '';
  const c=String(m.category||'').toLowerCase();
  const t=String(m.title||'').toLowerCase();
  const b=String(m.body||'').toLowerCase();
  if(c==='daily_word' || t.includes('daily word') || t.includes('کلام روزانه') || t.includes('dnevna riječ')) return 'daily_word';
  if(c==='faith' || t.includes('faith proclamation') || t.includes('اعلان ایمان') || t.includes('proglas vjere')) return 'faith';
  if(c==='daily_juice' || c==='juice' || t.includes('daily juice') || t.includes('آبمیوه') || t.includes('آب حیات') || t.includes('dnevni sok')) return 'daily_juice';
  if(c==='gratitude' || t.includes('gratitude') || t.includes('شکرگزاری') || t.includes('zahvalnosti')) return 'gratitude';
  if(c==='morning_meeting' || t.includes('morning prayer') || t.includes('دعای صبحگاهی') || t.includes('jutarnju molitvu')) return 'morning_meeting';
  if(c==='sunday_service' || t.includes('sunday church') || t.includes('یکشنبه') || t.includes('nedjeljni')) return 'sunday_service';
  if(c==='meeting' && (b.includes('morning') || b.includes('صبح') || b.includes('jutarnji'))) return 'morning_meeting';
  if(c==='meeting' && (b.includes('sunday') || b.includes('یکشنبه') || b.includes('nedjeljni'))) return 'sunday_service';
  return '';
}
function inboxDateKey(m){
  const raw=String(m.createdAt||m.delivered_at||new Date().toISOString());
  const d=new Date(raw); if(Number.isNaN(d.getTime())) return raw.slice(0,10);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function inboxCanonicalGroup(m){
  const key=inboxMessageKey(m);
  return key ? `scheduled:${key}:${inboxDateKey(m)}` : `message:${String(m.id)}`;
}
function normalizedInboxMessage(m){
  if(window.NH7NotificationIntentsWave4?.owned(m))return Object.assign({},m,{displayLang:m.language||m.lang||state.lang});
  const lang = String(m.language || m.lang || '').toLowerCase();
  const key = inboxMessageKey(m);
  if(lang && lang!==state.lang && !key) return null;
  if(key && INBOX_LOCALIZED_MESSAGES[key]){
    const [title, body] = INBOX_LOCALIZED_MESSAGES[key][state.lang] || INBOX_LOCALIZED_MESSAGES[key].en;
    return Object.assign({}, m, {title, body, category:key, displayLang:state.lang});
  }
  if(lang && lang!==state.lang) return null;
  return Object.assign({}, m, {displayLang: lang || state.lang});
}
function inboxDisplayMessages(){
  const deleted=inboxDeletedIds();
  const seen=new Map();
  inboxMessages().filter(m=>!deleted.has(String(m.id)) && !deleted.has(inboxCanonicalGroup(m))).map(normalizedInboxMessage).filter(Boolean).forEach(m=>{
    const group=inboxCanonicalGroup(m);
    const existing=seen.get(group);
    if(!existing) seen.set(group,m);
    else {
      const mLocal=(m.language||m.lang)===state.lang;
      const eLocal=(existing.language||existing.lang)===state.lang;
      if(mLocal&&!eLocal) seen.set(group,m);
      else if(m.read && !existing.read) seen.set(group,{...m,read:false});
    }
  });
  return Array.from(seen.values()).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
}
function unreadCount(){ return inboxDisplayMessages().filter(m=>!m.read).length; }
function updateInboxBadge(){
  const count=unreadCount();
  const badge=$('#inboxBadge');
  if(badge){ badge.textContent=count>99?'99+':String(count); badge.classList.toggle('hidden', count===0); }
  window.NH7Batch3A?.badge(count);
  if('setAppBadge' in navigator){ try{ count>0 ? navigator.setAppBadge(count) : navigator.clearAppBadge(); }catch(e){} }
}
function addInboxMessage(title, body, category='app', id=null){
  const arr=inboxMessages();
  const scheduled=!!INBOX_LOCALIZED_MESSAGES[String(category||'').toLowerCase()];
  const mid=scheduled ? `scheduled:${category}:${todayKey()}` : (id ? String(id) : `${category}:${globalThis.crypto?.randomUUID?globalThis.crypto.randomUUID():Date.now()}`);
  if(inboxDeletedIds().has(mid)) return;
  if(arr.some(m=>String(m.id)===mid || inboxCanonicalGroup(m)===mid)) return;
  const item={id:mid,title,body,category,createdAt:new Date().toISOString(),read:false,lang:state.lang,language:state.lang};
  arr.unshift(item); setInboxMessages(arr.slice(0,150));
  if(!scheduled) saveInboxCloud(item).catch(console.warn);
}
function notificationBodies(){
  if(state.lang==='fa') return {
    daily:'امروز کلام خدا را دریافت کن و روزت را با ایمان شروع کن.',
    faith:'وقت اعلان ایمان است؛ کلام را با دهانت اعلام کن.',
    juice:'آبمیوه روزانه امروز آماده است؛ چند دقیقه برای تقویت روح خود وقت بگذار.',
    gratitude:'امروز را با شکرگزاری به پایان برسان و نیکویی خدا را به یاد آور.',
    morning:'جلسه دعای صبحگاهی کلیسا ۵ دقیقه دیگر آغاز می‌شود.',
    sunday:'جلسه کلیسای یکشنبه آماده است. برای ورود به جلسه کلیک کن.'
  };
  if(state.lang==='hr') return {
    daily:'Primi Božju Riječ danas i započni dan u vjeri.',
    faith:'Vrijeme je za proglas vjere; izgovori Riječ.',
    juice:'Današnji Daily Juice je spreman; odvoji nekoliko minuta za svoj duh.',
    gratitude:'Završi dan zahvalnošću i sjeti se Božje dobrote.',
    morning:'Jutarnji molitveni sastanak počinje za 5 minuta.',
    sunday:'Nedjeljni crkveni sastanak je spreman. Dodirni za ulazak.'
  };
  return {
    daily:'Receive God’s Word today and start your day in faith.',
    faith:'It is time for your faith proclamation; speak the Word.',
    juice:'Today’s Daily Juice is ready; take a few minutes to strengthen your spirit.',
    gratitude:'End today with thanksgiving and remember God’s goodness.',
    morning:'The morning prayer meeting starts in 5 minutes.',
    sunday:'The Sunday church meeting is ready. Tap to join.'
  };
}
async function maybeCreateScheduledInboxMessages(){
  const inboxTicket3A=routeTicketWave6();
  if(localStorage.getItem('nh7_notifications_enabled_v252')==='0'||localStorage.getItem('nh7_notifications_permission')!=='granted')return;const rows=await fetchNotificationSchedules().catch(()=>[]);try{routeCheckWave6(inboxTicket3A)}catch{return}const now=new Date();const dateKey=todayKey();
  for(const row of rows){if(window.NH7SettingsBatch4&&!window.NH7SettingsBatch4.allows(row.key))continue;let compare=now;if(row.timezone_mode&&row.timezone_mode!=='local'){try{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:row.timezone_mode,weekday:'short',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(now);const hh=Number(parts.find(p=>p.type==='hour')?.value||0),mm=Number(parts.find(p=>p.type==='minute')?.value||0),wd=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(parts.find(p=>p.type==='weekday')?.value);const [th,tm]=String(row.time_value||'00:00').split(':').map(Number);if(Array.isArray(row.days_of_week)&&!row.days_of_week.includes(wd))continue;if(hh>th||(hh===th&&mm>=tm))addInboxMessage(scheduleText(row,'title'),scheduleText(row,'body'),row.key,row.key+'_'+dateKey)}catch(e){}}else{const [th,tm]=String(row.time_value||'00:00').split(':').map(Number);if(Array.isArray(row.days_of_week)&&!row.days_of_week.includes(now.getDay()))continue;if(now.getHours()>th||(now.getHours()===th&&now.getMinutes()>=tm))addInboxMessage(scheduleText(row,'title'),scheduleText(row,'body'),row.key,row.key+'_'+dateKey)}}
}
const INBOX_CLOUD_REFRESH_KEY='nh7_inbox_cloud_refresh_at_v1';
const INBOX_CLOUD_REFRESH_MS=10*60*1000;
async function refreshInboxFromCloud(force=false){
  try{
    if(window.NH7_INBOX_BADGE_SYNC?.sync){
      const shared=await window.NH7_INBOX_BADGE_SYNC.sync(!!force);
      if(shared?.stale){updateInboxBadge();return false}
      if(shared?.ok){updateInboxBadge();localStorage.setItem(INBOX_CLOUD_REFRESH_KEY,String(Date.now()));return true}
    }
    const last=Number(localStorage.getItem(INBOX_CLOUD_REFRESH_KEY)||0);
    if(!force&&last>0&&Date.now()-last<INBOX_CLOUD_REFRESH_MS){updateInboxBadge();return false}
    const email=currentUserEmail();
    const q=email?`notification_inbox?select=id,title,body,category,language,delivered_at,read_at,admin_deleted_at&or=(device_id.eq.${encodeURIComponent(deviceId())},user_email.eq.${encodeURIComponent(email)})&order=delivered_at.desc&limit=100`:`notification_inbox?select=id,title,body,category,language,delivered_at,read_at,admin_deleted_at&device_id=eq.${encodeURIComponent(deviceId())}&order=delivered_at.desc&limit=100`;
    const rawOwnRows=await cloudFetch(q,{method:'GET'}); const ownRows=Array.isArray(rawOwnRows)?rawOwnRows:[];
    let globalRows=[];try{globalRows=await cloudFetch(`notification_inbox?select=id,title,body,category,language,delivered_at,read_at,admin_deleted_at&device_id=is.null&user_email=is.null&language=eq.${encodeURIComponent(state.lang)}&order=delivered_at.desc&limit=100`,{method:'GET'})}catch(e){}
    const receipts=await fetchInboxReceipts(); const receiptMap=new Map(receipts.map(r=>[String(r.message_id),r])); const deleted=inboxDeletedIds();
    const local=inboxMessages().filter(x=>!deleted.has(String(x.id))); const byId=new Map(local.map(x=>[String(x.id),x]));
    [...ownRows,...(Array.isArray(globalRows)?globalRows:[])].forEach(r=>{const id=String(r.id),rc=receiptMap.get(id);if(r.admin_deleted_at||rc?.deleted_at||deleted.has(id)){byId.delete(id);if(r.admin_deleted_at)deleted.add(id);return}const old=byId.get(id)||{};byId.set(id,{...old,id,title:r.title,body:r.body,category:r.category||'cloud',language:r.language||state.lang,createdAt:r.delivered_at,read:!!(rc?.read_at||r.read_at),readAt:rc?.read_at||r.read_at||null,lang:r.language||state.lang})});
    localStorage.setItem('nh7_inbox_deleted_ids',JSON.stringify(Array.from(deleted).slice(-1000))); setInboxMessages(Array.from(byId.values()).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,200)); updateInboxBadge();
    localStorage.setItem(INBOX_CLOUD_REFRESH_KEY,String(Date.now()));
    return true;
  }catch(e){console.warn('Inbox cloud refresh failed',e);return false}
}
function inboxTimestampLabel(message){
  const value=message.createdAt||message.delivered_at||message.sent_at;
  const date=value?new Date(value):null;
  if(!date||Number.isNaN(date.getTime()))return html(l223('زمان پیام در دسترس نیست','Message time unavailable','Vrijeme poruke nije dostupno'));
  return `<time datetime="${html(date.toISOString())}">${html(date.toLocaleString({fa:'fa-IR',en:'en-GB',hr:'hr-HR'}[state.lang]||'en-GB'))}</time>`;
}
async function inbox(){
  const ticket=routeTicketWave6();
  maybeCreateScheduledInboxMessages(); await refreshInboxFromCloud(false);routeCheckWave6(ticket);
  window.NH7Batch3A.inbox(view,{rows:inboxDisplayMessages,raw:inboxMessages,set:setInboxMessages,group:inboxCanonicalGroup,time:inboxTimestampLabel,receipt:saveInboxReceipt,current:()=>{try{routeCheckWave6(ticket);return true}catch{return false}},badge:updateInboxBadge});
}

async function showAmen(){
  const data=await jfetch('data/app/opening_messages_365.json').catch(()=>null);
  const it=data?.items?.[userCycleDay(data.items?.length||365)-1];
  const msg = it ? (it[state.lang] || it.en || it.fa || it.hr) : null;
  $('#amenTitle').textContent = msg?.title || tr('appTitle');
  $('#amenMessage').textContent = msg?.message || tr('welcome');
  $('#amenButton').textContent = tr('amen');
  $('#amenGate').classList.remove('hidden');
}

let nh7NavigationEpochV456=0;
let presentedRouteWave6='';
const routeTicketWave6=(publicRead=false)=>({publicRead,epoch:nh7NavigationEpochV456,actor:window.NH7UserContextWave6?.identity(),language:state.lang});
function routeCheckWave6(ticket){if(ticket.epoch!==nh7NavigationEpochV456||ticket.language!==state.lang||(ticket.actor&&(ticket.publicRead?ticket.actor.owner!==window.NH7UserContextWave6.identity().owner:!window.NH7UserContextWave6?.current(ticket.actor))))throw new DOMException('Navigation superseded','AbortError')}

async function render(route, params={}, preserve=false){
  const presentationKeyWave6=JSON.stringify({route,params});if(presentedRouteWave6&&presentedRouteWave6!==presentationKeyWave6)window.dispatchEvent(new Event('nh7-route-changed-wave6'));presentedRouteWave6=presentationKeyWave6;
  schoolDraftsV468.unmount();
  if(route!=='plans'||params.tab!=='spiritual')window.NH7_SPIRITUAL_PLANS?.dispose?.();
  try{window.NH7CommunityV502?.dispose?.()}catch(e){console.warn('[NH7 Community dispose]',e)}
  const navigationEpochV456=++nh7NavigationEpochV456;
  closeMagazineReaderV582();
  closeDailyReaderV583();
  view.innerHTML='<section class="card"><p>...</p></section>';
  try{
    if(route==='home') await home();
    else if(route==='daily') await daily(params);
    else if(route==='bible') await bible(params);
    else if(route==='plans') {if(params.tab==='spiritual'&&window.NH7_SPIRITUAL_PLANS)await window.NH7_SPIRITUAL_PLANS.render(params);else await plans(params);}
    else if(route==='school') await school(params);
    else if(route==='more') await more();
    else if(route==='testimonies') { if(!window.NH7CommunityV502?.renderTestimonies)throw new Error('Community module is unavailable.'); await window.NH7CommunityV502.renderTestimonies(); }
    else if(route==='prayerRequest') { if(!window.NH7CommunityV502?.renderPrayer)throw new Error('Community module is unavailable.'); await window.NH7CommunityV502.renderPrayer(); }
    else if(route==='profile') await account();
    else if(route==='soulWinning') soulWinningV472.render(params);
    else if(route==='library') await library(params);
    else if(route==='magazines') await magazinesV582(params);
    else if(route==='audio') await audio(params);
    else if(route==='audioBible') await audioBible(params);
    else if(route==='apocrypha') await apocrypha(params);
    else if(route==='salvation') await salvation(params);
    else if(route==='about') await about();
    else if(route==='meetings') await meetings(params);
    else if(route==='settings') await settings();
    else if(route==='qna') await qna();
    else if(route==='inbox') await inbox();
    else if(route==='gratitude'){ state.dailyTab='gratitude'; await daily(Object.assign({}, params, {tab:'gratitude'})); }
    else if(route==='account') await account();
    else await home();
    if(navigationEpochV456!==nh7NavigationEpochV456)return;
    bindDynamic();
    if(route==='library'&&params.open&&window.NH7LibrarySecurityV125?.searchItems?.().some(x=>String(x.id)===String(params.open)))openLibraryPdf(nh7LibraryCatalog.find(x=>String(x.id)===String(params.open))).catch(console.warn);
    if(route==='bible'&&params.verse)requestAnimationFrame(()=>{if(navigationEpochV456===nh7NavigationEpochV456){const verse=document.getElementById('v-'+Number(params.verse));verse?.scrollIntoView({block:'center'});verse?.classList.add('nh7-note-source-focus-v234')}});
    const detail=params?.lesson?':lesson':params?.exam?':exam':params?.mode==='chapter'?':chapter':params?.book?':book':params?.tab?':'+String(params.tab):'';
    trackAppSection(String(route||'home')+detail);
    nh7TrackRenderedContentV223(route,params);
    setCrumb(tr(route));
  }catch(e){ if(navigationEpochV456!==nh7NavigationEpochV456)return;console.error(e); view.innerHTML=card(l223('خطا','Error','Greška'),`<p role="alert">${html(l223('این بخش موقتاً در دسترس نیست؛ دوباره تلاش کنید.','This section is temporarily unavailable; try again.','Ovaj dio privremeno nije dostupan; pokušajte ponovno.'))}</p><div class="button-row"><button type="button" class="secondary-btn" id="routeRetryBatch1">${html(l223('تلاش دوباره','Try again','Pokušaj ponovno'))}</button><button type="button" class="secondary-btn" id="routeBackBatch1">${html(tr('back'))}</button></div>`);setCrumb(tr(route));$('#routeRetryBatch1').onclick=()=>render(state.route,state.params,true);$('#routeBackBatch1').onclick=back; }
}

async function home(){
  const g=gamification();
  const bookmarks=JSON.parse(localStorage.getItem('nh7_bookmarks')||'[]');
  const now=new Date(),date=window.NH7PublicDailyV583?.localDate?.(now)||[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  const hint=kind=>window.NH7PublicDailyV583?.hint?.(kind,state.lang,date);
  const target=kind=>html(JSON.stringify({tab:kind,...(hint(kind)?{date}: {})}));
  const calendarLabel=(kind,copy)=>{const pos=hint(kind);return html(copy)+(pos?' <small data-home-calendar-day="'+kind+'">'+html(localNum(pos.day)+' / '+localNum(pos.total))+'</small>':'')};
  view.innerHTML =
    card(tr('appTitle'), `<time class="batch2-today" datetime="${html(date)}">${html(new Intl.DateTimeFormat(state.lang,{weekday:'long',year:'numeric',month:'long',day:'numeric'}).format(new Date()))}</time><p>${tr('welcome')}</p><div class="button-row"><button class="primary-btn" data-go="daily" data-params='${target('word')}'>${tr('continueToday')}</button><button class="secondary-btn" id="quickNotify">${tr('enableNotifications')}</button></div>`, 'hero') +
    card(tr('todayMessage'), `<div class="button-row"><button class="secondary-btn" data-go="daily" data-params='${target('word')}'>${calendarLabel('word',tr('dailyWord'))}</button><button class="secondary-btn" data-go="daily" data-params='${target('faith')}'>${calendarLabel('faith',tr('faithProclamation'))}</button><button class="secondary-btn" data-go="daily" data-params='{"tab":"juice"}'>${tr('dailyJuice')}</button></div>`) +
    card(tr('savedVerses'), `<p class="muted">${tr('savedVersesCollapsed')}</p>${savedVersesPanel(bookmarks)}`) +
    card(tr('myNotes'), `<p class="muted">${tr('notesCollapsed')}</p>${notesPanel()}`) +
    card(tr('progress'), nh7GrowthHtml(g), 'nh7-growth-card-v458');
  $('#quickNotify')?.addEventListener('click', enableNotifications);
}


// Dynamic public messages use exact dates, independently of first-use/account progress.
let dailyAbortV583=null,dailyCanvasesV583=[];
function closeDailyReaderV583(){
 if(dailyAbortV583){dailyAbortV583.abort();dailyAbortV583=null}
 for(const c of dailyCanvasesV583){c.width=0;c.height=0;c.remove()}dailyCanvasesV583=[];
}
function shiftDailyV583(date,days){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
async function calendarDailyV583(kind,params,ticket){
 const api=window.NH7PublicDailyV583;if(!api)return null;
 const controller=new AbortController();dailyAbortV583=controller;
 const today=api.localDate();let date=typeof params.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(params.date)?params.date:today,invalidExact=params.exactDate===true&&date!==params.date;
 try{api.position('word',date,null)}catch{invalidExact=params.exactDate===true;date=today}
 const saved=params.saved===true, savedKey=saved&&typeof params.copy==='string'?params.copy:null;
 const heading=kind==='word'?tr('dailyWord'):tr('faithProclamation');
 const labelSaved=l223('نسخه‌های ذخیره‌شده','Saved copies','Spremljena izdanja');
 const link=(label,p,disabled=false)=>`<button type="button" class="secondary-btn" data-go="daily" data-params='${html(JSON.stringify({tab:kind,...p}))}' ${disabled?'disabled':''}>${html(label)}</button>`;
 const button=(label,d,disabled=false)=>link(label,{date:d,...(params.exactDate===true?{exactDate:true}:{}),...(saved?{saved:true,copy:savedKey}:{})},disabled);
 const savedLink=link(labelSaved,{saved:true,date});
 const onlineLink=link(l223('نسخهٔ آنلاین','Online edition','Internetsko izdanje'),{date});
 const offlineNotice=l223('نسخهٔ ذخیره‌شده روی این دستگاه؛ ممکن است نسخهٔ آنلاین جدیدتر باشد.','Copy saved on this device; a newer online edition may exist.','Kopija na ovom uređaju; novije internetsko izdanje može postojati.');
 const failure=()=>({markup:card(heading,'<p role="status">'+html(l223('پیام این روز در دسترس نیست. دوباره تلاش کنید.','The message for this date is unavailable. Try again.','Poruka za ovaj datum nije dostupna. Pokušajte ponovno.'))+'</p>'+button(l223('تلاش دوباره','Try again','Pokušaj ponovno'),date)+(saved?onlineLink:savedLink))});
 try{
  if(invalidExact)return failure();
  let mod=null;
  if(saved){
   mod=await import('./nh7-daily-source-reader-v583.mjs');routeCheckWave6(ticket);
   if(!savedKey){
    const rows=await mod.savedDailyList(kind,state.lang);routeCheckWave6(ticket);
    return {savedList:true,kind,date,markup:card(labelSaved,'<p>'+html(offlineNotice)+'</p>'+onlineLink+rows.map(m=>'<section class="notice"><p>'+html(localNum((m.bytes/1048576).toFixed(1))+' '+l223('مگابایت','MB','MB')+' · '+m.sha.slice(0,12))+'</p>'+(m.damaged?'<p role="status">'+html(l223('نسخهٔ آسیب‌دیده؛ حذف و دانلود دوباره لازم است.','Damaged copy; remove it and download again.','Oštećeno izdanje; uklonite ga i preuzmite ponovno.'))+'</p>':link(l223('مطالعه','Read','Čitaj'),{saved:true,copy:m.key,date}))+'<button type="button" class="secondary-btn" data-daily-remove583="'+html(m.key)+'">'+html(l223('حذف از دستگاه','Remove from device','Ukloni s uređaja'))+'</button></section>').join('')+(rows.length?'':'<p role="status">'+html(l223('نسخه‌ای برای این زبان ذخیره نشده است.','No saved copy for this language.','Nema spremljenog izdanja za ovaj jezik.'))+'</p>')+'<p role="status" data-daily-saved-status583></p>')};
   }
  }
  let row=saved?await mod.savedDailyRow(savedKey,kind,state.lang,date):await api.read(kind,state.lang,date,{signal:controller.signal});routeCheckWave6(ticket);
  if(row===null)return params.exactDate===true||kind==='faith'&&Number(params.day)>365?failure():null; // Never resolve an exact dated intent to unrelated legacy content.
  // Legacy notification links with day numbers choose the day in the current calendar/cycle.
  const day=Number(params.day);
  if(!saved&&row.status==='ready'&&!params.date&&Number.isInteger(day)&&day>=1&&day<=row.position.total&&day!==row.position.day){
   if(kind==='word'){const d=new Date(Date.UTC(2021,0,day));date=today.slice(0,4)+d.toISOString().slice(4,10)}
   else date=shiftDailyV583(date,day-row.position.day);
   row=await api.read(kind,state.lang,date,{signal:controller.signal});routeCheckWave6(ticket);
   if(!row)return failure();
  }
  const label=new Intl.DateTimeFormat(({fa:'fa-IR',en:'en-GB',hr:'hr-HR'}[state.lang]||'en-GB')+'-u-ca-gregory',{weekday:'long',year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
  const prev=shiftDailyV583(date,-1),next=shiftDailyV583(date,1);
  const nav='<div class="button-row daily-nav">'+button(tr('previousDay'),prev,prev<'2020-01-01'||(kind==='faith'&&row.anchor&&prev<row.anchor))+button(tr('today'),today)+button(tr('nextDay'),next,next>'2100-12-31')+'</div>';
  if(row.status==='not_started')return {markup:nav+card(heading,'<p role="status">'+html(l223('چرخهٔ اعلان ایمان هنوز آغاز نشده است.','The faith proclamation cycle has not started yet.','Ciklus proglasa vjere još nije započeo.'))+'</p>'+(saved?link(labelSaved,{saved:true,date})+onlineLink:savedLink))};
  const key='nh7_daily_done_v583:'+row.kind+':'+row.language+':'+row.version+':'+row.position.cycle+':'+row.position.day;
  const done=localStorage.getItem(key)==='1';
  return {row,savedKey,markup:nav+card(heading,'<time datetime="'+html(date)+'">'+html(label)+'</time><p><span class="badge" data-daily-position583>'+html(tr('day')+' '+localNum(row.position.day)+' / '+localNum(row.position.total))+'</span></p><p class="muted">'+html(saved?offlineNotice:l223('متن و دعای اصلی بدون تغییر در نسخهٔ تصویری.','Original text and prayer preserved in the visual edition.','Izvorni tekst i molitva očuvani u vizualnom izdanju.'))+'</p><div class="button-row"><button type="button" class="primary-btn" data-daily-read583>'+html(l223('مطالعهٔ پیام','Read message','Čitaj poruku'))+'</button><button type="button" class="secondary-btn" data-daily-zoom583 hidden style="display:none">'+html(l223('بزرگ‌نمایی','Zoom','Povećaj'))+'</button></div><div class="button-row">'+(saved?link(labelSaved,{saved:true,date})+onlineLink:savedLink+'<button type="button" class="secondary-btn" data-daily-save583>'+html(l223('ذخیرهٔ همه برای آفلاین','Save all for offline','Spremi sve za offline'))+'</button>')+'</div><p role="status" data-daily-status583></p><div data-daily-pages583 style="overflow:auto;max-width:100%;border-radius:8px"></div><button type="button" class="secondary-btn" data-daily-done583 hidden style="display:none">'+html(done?tr('dailyCompleted'):tr('completeDay'))+'</button>','nh7-daily583')};
 }catch(e){routeCheckWave6(ticket);return failure()}
}
function bindDailyReaderV583(row,ticket,savedKey){
 const host=view.querySelector('.nh7-daily583'),read=host?.querySelector('[data-daily-read583]'),target=host?.querySelector('[data-daily-pages583]'),status=host?.querySelector('[data-daily-status583]'),zoom=host?.querySelector('[data-daily-zoom583]'),done=host?.querySelector('[data-daily-done583]'),controller=dailyAbortV583;
 const current=()=>{try{routeCheckWave6(ticket);return !!host?.isConnected&&!controller?.signal.aborted}catch{return false}};
 if(!read||!target||!status||!zoom||!done||!controller)return;
 let busy=false,large=false;
 read.onclick=async()=>{
  if(busy||!current())return;busy=true;read.disabled=true;status.textContent=l223('در حال آماده‌سازی متن…','Preparing the text…','Priprema teksta…');
  try{
   const mod=await import('./nh7-daily-source-reader-v583.mjs');if(!current())return;
   const localBytes=savedKey?await mod.savedDailyBytes(savedKey,row,{signal:controller.signal}):undefined;
   const canvases=await mod.renderSource(row,{signal:controller.signal,localBytes});
   if(!current()){mod.disposeCanvases(canvases);return}
   dailyCanvasesV583=canvases;
   canvases.forEach((c,i)=>c.setAttribute('aria-label',l223('صفحهٔ تصویری','Visual page','Vizualna stranica')+' '+localNum(i+1)));
   target.replaceChildren(...canvases);status.textContent='';read.hidden=true;read.style.display='none';zoom.hidden=false;zoom.style.display='';done.hidden=false;done.style.display='';
  }catch(e){if(current()){status.textContent=l223('متن اصلی در دسترس نیست؛ دوباره تلاش کنید.','The original text is unavailable; try again.','Izvorni tekst nije dostupan; pokušajte ponovno.');read.disabled=false}}
  finally{busy=false}
 };
 const save=host.querySelector('[data-daily-save583]');
 if(save)save.onclick=async()=>{
  if(busy||!current())return;busy=true;save.disabled=true;const wasDisabled=read.disabled;read.disabled=true;
  status.textContent=l223('در حال ذخیرهٔ مجموعه…','Saving the collection…','Spremanje zbirke…');
  try{const mod=await import('./nh7-daily-source-reader-v583.mjs');if(!current())return;await mod.saveDailyOffline(row,{signal:controller.signal});if(current())status.textContent=navigator.serviceWorker?.controller||window.Capacitor?.isNativePlatform?.()?l223('مجموعه ذخیره شد. از نسخه‌های ذخیره‌شده باز کنید.','Collection saved. Open it from Saved copies.','Zbirka je spremljena. Otvorite je iz spremljenih izdanja.'):l223('مجموعه ذخیره شد. برای بازکردن پس از بستن برنامه، یک‌بار آنلاین باز کنید و دوباره ذخیره را بزنید.','Collection saved. Reopen online and save again to prepare offline startup.','Zbirka je spremljena. Ponovno otvorite uz internet i spremite za offline pokretanje.')}
  catch(e){if(current())status.textContent=e?.message==='daily_storage_capacity'?l223('ظرفیت پر است؛ ابتدا یک نسخهٔ ذخیره‌شده را حذف کنید.','Storage is full. Remove one saved copy first.','Pohrana je puna. Najprije uklonite spremljeno izdanje.'):l223('ذخیره ممکن نشد؛ دوباره تلاش کنید.','Could not save. Try again.','Spremanje nije uspjelo. Pokušajte ponovno.')}
  finally{busy=false;if(current()){save.disabled=false;read.disabled=wasDisabled}}
 };
 zoom.onclick=()=>{if(!current())return;large=!large;for(const c of dailyCanvasesV583){c.style.width=large?'160%':'100%';c.style.maxWidth=large?'none':'720px'}zoom.textContent=large?l223('اندازهٔ عادی','Normal size','Normalna veličina'):l223('بزرگ‌نمایی','Zoom','Povećaj')};
 done.onclick=()=>{if(!current()||!dailyCanvasesV583.length)return;const key='nh7_daily_done_v583:'+row.kind+':'+row.language+':'+row.version+':'+row.position.cycle+':'+row.position.day;if(localStorage.getItem(key)!=='1'){localStorage.setItem(key,'1');saveProgressCloud(key,{done:true,at:new Date().toISOString()}).catch(console.warn);addPoints(3,'daily_1')}done.textContent=tr('dailyCompleted')};
}

function bindDailySavedV583(calendar,ticket){
 const controller=dailyAbortV583,language=state.lang;
 for(const button of view.querySelectorAll('[data-daily-remove583]'))button.onclick=async()=>{
  try{routeCheckWave6(ticket);if(controller?.signal.aborted||button.disabled)return;
   if(!confirm(l223('این نسخه فقط از این دستگاه حذف شود؟','Remove this copy from this device only?','Ukloniti ovo izdanje samo s ovog uređaja?')))return;
   button.disabled=true;const mod=await import('./nh7-daily-source-reader-v583.mjs');routeCheckWave6(ticket);await mod.removeDailyOffline(button.dataset.dailyRemove583,calendar.kind,language);routeCheckWave6(ticket);navigate('daily',{tab:calendar.kind,date:calendar.date,saved:true},true);
  }catch(_){try{routeCheckWave6(ticket);button.disabled=false;const status=view.querySelector('[data-daily-saved-status583]');if(status)status.textContent=l223('حذف ممکن نشد.','Could not remove.','Uklanjanje nije uspjelo.')}catch(_){}}
 };
}

async function fetchDynamicDailyItem(contentType,day){
  // Always ask Supabase for the newest saved version. Do not keep stale daily
  // content in memory or the browser HTTP cache after an admin edit.
  if(!CLOUD_ENABLED) return null;
  try{
    const rows=await cloudFetch(`daily_content?select=content_data,updated_at&content_type=eq.${encodeURIComponent(contentType)}&day_number=eq.${Number(day)}&is_active=eq.true&order=updated_at.desc&limit=1`,{method:'GET',cache:'no-store'});
    let item=Array.isArray(rows)&&rows[0]?.content_data?rows[0].content_data:null;
    if(typeof item==='string'){
      try{ item=JSON.parse(item); }catch(_){ item=null; }
    }
    return item&&typeof item==='object'?item:null;
  }catch(e){console.warn('Dynamic daily content fallback',e);return null}
}
function mergeDailyItem(localItem,remoteItem){return remoteItem&&typeof remoteItem==='object'?Object.assign({},localItem||{},remoteItem):localItem}
async function daily(params={}){
  const routeViewTicketWave6=routeTicketWave6();
  Object.keys(dailyContentCache).forEach(k=>delete dailyContentCache[k]);
  if(params.tab) state.dailyTab = params.tab;
  const tabs=[['word',tr('dailyWord')],['faith',tr('faithProclamation')],['juice',tr('dailyJuice')],['gratitude',tr('gratitudeCourse')]];
  let out=`<div class="tabs">${tabs.map(([id,label])=>`<button class="tab ${state.dailyTab===id?'active':''}" data-dailytab="${id}">${html(label)}</button>`).join('')}</div>`;
  let calendar=null;
  if(['word','faith'].includes(state.dailyTab))calendar=await calendarDailyV583(state.dailyTab,params,routeViewTicketWave6);
  if(calendar)out+=calendar.markup;
  if(!calendar&&state.dailyTab==='word') out += await renderDailyType('data/daily/daily_word_365.json','message','prayer','word',null,params);
  if(!calendar&&state.dailyTab==='faith') out += await renderDailyType('data/daily/faith_proclamations_365.json','proclamation',null,'faith',null,params);
  if(state.dailyTab==='juice') out += await renderDailyType('data/daily/daily_juice_365.json','message','prayer','juice','actionStep',params);
  if(state.dailyTab==='gratitude') out += await renderGratitude();
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=out;if(calendar?.row)bindDailyReaderV583(calendar.row,routeViewTicketWave6,calendar.savedKey);if(calendar?.savedList)bindDailySavedV583(calendar,routeViewTicketWave6);
}
async function renderDailyType(path, mainKey, prayerKey, type, extraKey, params={}){
  const routeViewTicketWave6=routeTicketWave6();
  const d=await jfetch(path); const list=itemsOf(d); const todayDay=userCycleDay(list.length);
  let day=Number(params.day||0); if(!day || day<1 || day>list.length) day=todayDay;
  let it=list[day-1]||{};
  const dynamicType=type==='word'?'daily_word':type==='juice'?'daily_juice':type;
  it=mergeDailyItem(it,await fetchDynamicDailyItem(dynamicType,day));
  const prev=Math.max(1,day-1), next=Math.min(list.length,day+1);
  const nav=`<div class="button-row daily-nav"><button class="secondary-btn" data-go="daily" data-params='${html(JSON.stringify({tab:type==='word'?'word':type,day:prev}))}' ${day===1?'disabled':''}>${tr('previousDay')}</button><button class="secondary-btn" data-go="daily" data-params='${html(JSON.stringify({tab:type==='word'?'word':type,day:todayDay}))}'>${tr('today')}</button><button class="secondary-btn" data-go="daily" data-params='${html(JSON.stringify({tab:type==='word'?'word':type,day:next}))}' ${day===list.length?'disabled':''}>${tr('nextDay')}</button></div>`;
  return nav + await dailyDetail(it, day, list.length, mainKey, prayerKey, type, extraKey);
}
function verseRevealButton(ref, fallbackText=''){
  if(!ref) return '';
  const safeRef=html(ref);
  const safeText=html(fallbackText||'');
  return `<button class="verse-ref-btn" data-reveal-ref="${safeRef}" data-fallback-text="${safeText}">${html(localizeRef(ref))}</button><div class="inline-verse hidden"></div>`;
}
async function revealVerse(el){
  await loadBibleMeta();
  const ref=el.dataset.revealRef||'';
  const box=el.nextElementSibling;
  if(!box) return;
  if(!box.classList.contains('hidden')){ box.classList.add('hidden'); box.innerHTML=''; return; }
  const parsed=parseRef(ref);
  let text='';
  if(parsed){
    const data=await loadBook(parsed.bookId);
    const v=(data.verses||[]).find(x=>Number(x.chapter)===parsed.chapter && Number(x.verse)===parsed.verse);
    text=v ? (nh7BibleKeywordsV451.displayText(v)) : '';
  }
  text=text || el.dataset.fallbackText || '';
  box.innerHTML = text ? `<p><strong>${html(localizeRef(ref))}</strong></p><p>${html(text)}</p>` : `<p>${html(localizeRef(ref))}</p>`;
  box.classList.remove('hidden');
  addPoints(1);
}

async function dailyDetail(it, day, total, mainKey, prayerKey, type, extraKey){
  await loadBibleMeta();
  const title=pick(it.title)||`${tr('day')} ${localNum(day)}`;
  const verse=it.mainVerse || {};
  const doneKey='nh7_daily_done_'+type+'-'+day;
  const isDone=!!localStorage.getItem(doneKey);
  let body=`<span class="badge">${tr('day')} ${localNum(day)} / ${localNum(total)}</span>`;
  if(isDone) body+=`<div class="notice success-notice">${tr('dailyCompleted')}</div>`;
  if(verse.reference || pick(verse.text)) body += `<h3>${tr('mainVerse')}</h3><div class="notice verse-card">${verse.reference?verseRevealButton(verse.reference,pick(verse.text)):`<p>${html(pick(verse.text))}</p>`}</div>`;
  if(it[mainKey]) body += `<h3>${mainKey==='proclamation'?tr('proclamation'):tr('message')}</h3><p>${html(pick(it[mainKey]))}</p>`;
  if(extraKey && it[extraKey]) body += `<h3>${tr('actionStep')}</h3>${renderMulti(it[extraKey])}`;
  if(prayerKey && it[prayerKey]) body += `<h3>${tr('prayer')}</h3><p>${html(pick(it[prayerKey]))}</p>`;
  if(Array.isArray(it.furtherStudy) && it.furtherStudy.length){
    body += `<h3>${tr('furtherStudy')}</h3><div class="list">${it.furtherStudy.map(fs=>`<div class="verse-list-item">${verseRevealButton(fs.reference||'',pick(fs.text))}</div>`).join('')}</div>`;
  }
  body += `<div class="button-row"><button class="primary-btn" data-complete-daily="${type}-${day}">${isDone?tr('dailyCompleted'):tr('completeDay')}</button></div>`;
  return card(title, body);
}
function renderMulti(v){
  if(Array.isArray(v?.[state.lang])) return `<ul>${v[state.lang].map(x=>`<li>${html(x)}</li>`).join('')}</ul>`;
  if(Array.isArray(v)) return `<ul>${v.map(x=>`<li>${html(pick(x)||x)}</li>`).join('')}</ul>`;
  return `<p>${html(pick(v)||v)}</p>`;
}
async function renderGratitude(){
  const routeViewTicketWave6=routeTicketWave6();
  const data=await jfetch('data/gratitude/gratitude_plan_30_days.json'); const list=itemsOf(data);
  let start=localStorage.getItem('nh7_gratitude_start');
  if(!start){ return card(tr('gratitudeCourse'), `<p>${tr('gratitudeCourse')} - ${localNum(list.length||30)} ${tr('day')}</p><button class="primary-btn" id="startGratitude">${tr('startCourse')}</button>`); }
  const daysSince=dateDiffDays(start,todayKey());
  const completed=JSON.parse(localStorage.getItem('nh7_gratitude_completed')||'[]');
  const unlocked=Math.min(daysSince+1, list.length);
  let requested=Number(state.params?.gday||0);
  const nextDay=Math.min((completed.length+1), list.length);
  const current=requested && requested<=unlocked ? requested : Math.min(nextDay, unlocked);
  const it=list[current-1]||list[0];
  const isDone=completed.includes(current);
  const dayButtons=Array.from({length:unlocked},(_,i)=>i+1).map(n=>`<button class="secondary-btn ${n===current?'active-day':''}" data-go="daily" data-params='${html(JSON.stringify({tab:'gratitude',gday:n}))}'>${tr('day')} ${localNum(n)}${completed.includes(n)?' ✓':''}</button>`).join('');
  let body=`<span class="badge">${tr('day')} ${localNum(current)} / ${localNum(list.length)}</span>`;
  body+=`<div class="notice"><strong>${tr('viewPreviousDays')}</strong><div class="button-row day-selector">${dayButtons}</div></div>`;
  if(isDone) body+=`<div class="notice success-notice">${tr('completed')}</div>`;
  if(it.mainVerse) body+=`<h3>${tr('mainVerse')}</h3><div class="notice verse-card">${verseRevealButton(it.mainVerse.reference||'',pick(it.mainVerse.text))}</div>`;
  body+=`<h3>${tr('message')}</h3><p>${html(pick(it.teaching))}</p>`;
  if(it.dailyTasks) body+=`<h3>${tr('actionStep')}</h3>${renderMulti(it.dailyTasks)}`;
  if(it.understandingQuestions) body+=`<h3>${tr('notes')}</h3>${renderMulti(it.understandingQuestions)}`;
  const savedNote=localStorage.getItem('nh7_gratitude_note_'+current)||'';
  body+=`<textarea id="gratitudeNote" placeholder="${tr('notes')}">${html(savedNote)}</textarea><div class="button-row"><button class="primary-btn" id="completeGratitude" data-gratitude-day="${current}">${isDone?tr('dailyCompleted'):tr('completeDay')}</button>${isDone?`<button class="secondary-btn" id="undoGratitude" data-gratitude-day="${current}">${tr('undoComplete')}</button>`:''}</div>`;
  return card(pick(it.title), body);
}

async function loadBibleMeta(){
  if(state.bible.books) return;
  const planData = await jfetch('data/bible/plans/reading_plans_1yr_2yr.json').catch(()=>null);
  if(planData?.books?.length) state.bible.books = planData.books;
  else {
    const groups=await Promise.all(['01_18','19_39','40_66'].map(g=>jfetch(`data/bible/groups/bible_group_${g}.json`)));
    state.bible.books=groups.flatMap(g=>g.books||[]).sort((a,b)=>a.order-b.order);
  }
}
async function loadBook(bookId){
  await loadBibleMeta();
  const b=state.bible.books.find(x=>x.id===bookId);
  if(!b) return null;
  const group=b.order<=18?'01_18':b.order<=39?'19_39':'40_66';
  if(!state.bible.groups[group]) state.bible.groups[group]=await jfetch(`data/bible/groups/bible_group_${group}.json`);
  return {book:b, verses:state.bible.groups[group].verses.filter(v=>v.bookId===bookId)};
}
const nh7BibleKeywordsV451=createBibleKeywordsV451({state,view,html,card,tr,l223,localNum,jfetch,navigate,localizeRef,loadBibleMeta,showWritten:()=>bible({section:'written'})});
async function bibleKeywordsV450(params={}){return nh7BibleKeywordsV451.bibleKeywords(params);}

async function bible(params={}){
  const routeViewTicketWave6=routeTicketWave6(true);
  await loadBibleMeta();routeCheckWave6(routeViewTicketWave6);
  if(params.q)return bibleSearch(params.q,params);
  if(params.mode==='lexicon')return window.NH7OriginalLanguageV453.render(params);
  if(params.mode==='keywords')return bibleKeywordsV450(params);
  if(params.mode==='book')return bibleBook(params.bookId,params.testament||'');
  if(params.mode==='chapter')return bibleChapter(params.bookId,Number(params.chapter||1));
  if(!params.section&&!params.testament){
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('book'),`<p class="muted">${html(l223('منبع مورد نظر خود را انتخاب کنید.','Choose the resource you want to open.','Odaberite sadržaj koji želite otvoriti.'))}</p><div class="grid nh7-book-hub">${tile('bible','📖',tr('writtenBible'),l223('عهد عتیق و عهد جدید','Old and New Testaments','Stari i Novi zavjet'),{section:'written'})}${tile('audioBible','🎧📖',tr('audioBible'),l223('کتاب مقدس صوتی','Audio Bible','Audio Biblija'))}${tile('apocrypha','📜',tr('apocrypha'),l223('کتاب‌های تاریخی اپوکریفا','Apocryphal books','Apokrifne knjige'))}${tile('library','📚',tr('library'),l223('کتاب‌ها و جزوه‌ها','Books and handouts','Knjige i materijali'))}</div>`);
    return;
  }
  if(!params.testament){
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('writtenBible'),`<div class="nh7-step-back"><button class="secondary-btn" data-go="bible">‹ ${html(tr('back'))}</button></div><div class="form-row"><input id="bibleSearch" class="search-box" placeholder="${tr('search')}"></div><button class="secondary-btn" id="runBibleSearch">${tr('search')}</button><div class="grid">${tile('bible','📜',tr('oldtestament'),'',{section:'written',testament:'OT'})}${tile('bible','✝',tr('newtestament'),'',{section:'written',testament:'NT'})}${tile('bible','🔑',l223('کلیدواژه‌ها','Keywords','Ključne riječi'),l223('۲۵۰۰ واژه','2,500 words','2.500 riječi'),{section:'written',mode:'keywords'})}${tile('bible','🔤',l223('زبان اصلی','Original languages','Izvorni jezici'),l223('واژه، معنی و ارجاع‌های منتخب','Words, meanings and selected references','Riječi, značenja i odabrani navodi'),{section:'written',mode:'lexicon'})}</div>`);
    return;
  }
  const testament=String(params.testament).toUpperCase();
  const books=state.bible.books.filter(b=>b.testament===testament);
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=`<div class="nh7-step-back"><button class="secondary-btn" data-go="bible" data-params='${html(JSON.stringify({section:'written'}))}'>‹ ${html(tr('back'))}</button></div>`+renderBookList(testament==='OT'?tr('oldtestament'):tr('newtestament'),books,testament);
}
function renderBookList(title,books,testament=''){return card(title,`<div class="grid" data-batch2-master>${books.map(b=>`<button class="tile compact" data-go="bible" data-params='${html(JSON.stringify({section:'written',mode:'book',testament:testament||b.testament,bookId:b.id}))}'><strong>${html(b.names[state.lang]||b.names.en)}</strong><small>${localNum(b.chapters)} ${tr('chapters')}</small></button>`).join('')}</div>`)}
async function bibleBook(bookId,testament=''){
  const routeViewTicketWave6=routeTicketWave6(true);
  const data=await loadBook(bookId);if(!data)return bible({section:'written'});
  const chapters=Array.from({length:data.book.chapters},(_,i)=>i+1),test=data.book.testament||testament;
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=`<div class="nh7-step-back"><button class="secondary-btn" data-go="bible" data-params='${html(JSON.stringify({section:'written',testament:test}))}'>‹ ${html(tr('bookList'))}</button></div>`+card(data.book.names[state.lang]||data.book.names.en,`<div class="grid" data-batch2-master>${chapters.map(ch=>`<button class="tile compact" data-go="bible" data-params='${html(JSON.stringify({section:'written',mode:'chapter',bookId,chapter:ch}))}'><strong>${tr('chapter')} ${localNum(ch)}</strong></button>`).join('')}</div>`);
}
async function bibleChapter(bookId,chapter){
  const routeViewTicketWave6=routeTicketWave6(true);
  const data=await loadBook(bookId);if(!data)return bible({section:'written'});
  chapter=Math.min(Math.max(1,Number(chapter)||1),Number(data.book.chapters)||1);
  const verses=data.verses.filter(v=>Number(v.chapter)===chapter),focusVerse=Number(state.params?.verse||0),title=`${data.book.names[state.lang]||data.book.names.en} ${localNum(chapter)}`;
  let savedRefs=[];try{savedRefs=JSON.parse(localStorage.getItem('nh7_bookmarks')||'[]')}catch(e){}
  const savedRefSet=new Set(Array.isArray(savedRefs)?savedRefs:[]);
  const rows=verses.map(v=>{
    const ref=v.reference?.en||`${data.book.names.en} ${chapter}:${v.verse}`,key='nh7_bible_state_'+String(v.id||ref).replace(/[^a-zA-Z0-9_-]/g,'_');
    let st={};try{st=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}if(savedRefSet.has(ref))st.saved=true;
    const color=st.highlightColor||'yellow',cls=['reader-verse'];if(st.highlight)cls.push('highlighted','highlight-'+color);if(focusVerse===Number(v.verse))cls.push('saved-focus');
    const noteBoxId='noteBox_'+String(v.id||ref).replace(/[^a-zA-Z0-9_-]/g,'_');
    const colors=['yellow','red','green','blue'];
    return `<span class="${cls.join(' ')}" id="v-${v.verse}" data-verse-key="${html(key)}" tabindex="0"><sup class="num">${localNum(v.verse)}</sup><span class="verse-text">${html(nh7BibleKeywordsV451.displayText(v))}</span>${st.note?`<button class="verse-note-marker" data-note-marker="${html(noteBoxId)}" aria-label="${html(tr('noteAvailable'))}" title="${html(tr('noteAvailable'))}">📓</button>`:''}<span class="verse-tools hidden" aria-label="${html(tr('verseActions'))}"><button class="secondary-btn" data-bookmark="${html(ref)}">${st.saved?'★':'☆'} ${tr('save')}</button><span class="highlight-control"><button class="secondary-btn" data-highlight-menu="${html(key)}">✦ ${tr('highlight')}</button><span class="highlight-palette hidden" data-highlight-palette="${html(key)}">${colors.map(c=>`<button type="button" class="highlight-dot ${c} ${st.highlight&&color===c?'active':''}" data-highlight-color="${c}" data-highlight-key="${html(key)}" aria-label="${html(({yellow:l223('زرد','Yellow','Žuta'),red:l223('قرمز','Red','Crvena'),green:l223('سبز','Green','Zelena'),blue:l223('آبی','Blue','Plava')})[c])}"></button>`).join('')}<button type="button" class="highlight-clear" data-highlight-clear="${html(key)}" aria-label="${html(tr('clearHighlight'))}">×</button></span></span><button class="secondary-btn" data-note-verse="${html(noteBoxId)}">📝 ${tr('writeNote')}</button><button class="secondary-btn" data-share-verse="${html(ref)}" data-share-text="${html(nh7BibleKeywordsV451.displayText(v))}">↗ ${tr('share')}</button><button type="button" class="secondary-btn nh7-bible-cancel" data-clear-bible-selection aria-label="${html(l223('لغو انتخاب','Clear selection','Poništi odabir'))}">×</button></span><span id="${html(noteBoxId)}" class="verse-note-box hidden"><div class="verse-note-head"><strong>📓 ${html(tr('notes'))}</strong><button type="button" class="icon-btn" data-close-verse-note>×</button></div><textarea data-note-input="${html(key)}" maxlength="1000" placeholder="${tr('writeNote')}">${html(window.NH7NoteTextV501?.normalize?.(st.note||'')??(st.note||''))}</textarea><button class="primary-btn" data-save-verse-note="${html(key)}">${tr('saveNote')}</button></span></span>`;
  }).join(' ');
  const idx=state.bible.books.findIndex(b=>b.id===bookId),prevBook=idx>0?state.bible.books[idx-1]:null,nextBook=idx>=0&&idx<state.bible.books.length-1?state.bible.books[idx+1]:null;
  const topNav=`<div class="bible-book-nav"><button class="secondary-btn" ${prevBook?`data-go="bible" data-params='${html(JSON.stringify({section:'written',mode:'book',testament:prevBook.testament,bookId:prevBook.id}))}'`:'disabled'}>‹ ${html(tr('previousBook'))}</button><button class="primary-btn" data-go="bible" data-params='${html(JSON.stringify({section:'written',testament:data.book.testament}))}'>☷ ${html(tr('bookList'))}</button><button class="secondary-btn" ${nextBook?`data-go="bible" data-params='${html(JSON.stringify({section:'written',mode:'book',testament:nextBook.testament,bookId:nextBook.id}))}'`:'disabled'}>${html(tr('nextBook'))} ›</button></div>`;
  const prevChapter=chapter>1?chapter-1:null,nextChapter=chapter<data.book.chapters?chapter+1:null;
  const bottomNav=`<div class="bible-chapter-nav"><button class="secondary-btn" ${prevChapter?`data-go="bible" data-params='${html(JSON.stringify({section:'written',mode:'chapter',bookId,chapter:prevChapter}))}'`:'disabled'}>‹ ${html(tr('previousChapter'))}</button><span>${tr('chapter')} ${localNum(chapter)} / ${localNum(data.book.chapters)}</span><button class="secondary-btn" ${nextChapter?`data-go="bible" data-params='${html(JSON.stringify({section:'written',mode:'chapter',bookId,chapter:nextChapter}))}'`:'disabled'}>${html(tr('nextChapter'))} ›</button></div>`;
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=`<nav class="batch2-chapters" aria-label="${html(tr('chapters'))}" data-batch2-master>${Array.from({length:data.book.chapters},(_,i)=>`<button type="button" class="secondary-btn ${i+1===chapter?'active':''}" data-go="bible" data-params='${html(JSON.stringify({section:'written',mode:'chapter',bookId,chapter:i+1}))}'>${html(tr('chapter'))} ${localNum(i+1)}</button>`).join('')}</nav>`+card(title,`${topNav}<p class="muted bible-reader-hint">${html(l223('برای نمایش ابزارها روی آیه بزنید؛ برای باب بعدی یا قبلی صفحه را به چپ یا راست بکشید.','Tap a verse for tools; swipe left or right to change chapter.','Dodirnite redak za alate; povucite lijevo ili desno za drugo poglavlje.'))}</p><div class="reader continuous-reader" data-bible-swipe="1">${rows}</div>${bottomNav}`);
  bindBibleChapterSwipe(prevChapter?{bookId,chapter:prevChapter}:null,nextChapter?{bookId,chapter:nextChapter}:null);
  if(focusVerse)setTimeout(()=>document.getElementById('v-'+focusVerse)?.scrollIntoView({behavior:'smooth',block:'center'}),150);
}
function bindBibleChapterSwipe(prev,next){
  const reader=document.querySelector('[data-bible-swipe]');if(!reader)return;let sx=0,sy=0,tracking=false;
  reader.addEventListener('touchstart',e=>{if(e.touches.length!==1||e.target.closest('button,textarea,input,a'))return;tracking=true;sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
  reader.addEventListener('touchend',e=>{if(!tracking||!e.changedTouches.length)return;tracking=false;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)<65||Math.abs(dx)<Math.abs(dy)*1.35)return;const target=dx<0?next:prev;if(target)navigate('bible',{section:'written',mode:'chapter',bookId:target.bookId,chapter:target.chapter});},{passive:true});
}
const NH7_APOCRYPHA_BOOKS_V223=[
 {en:'Tobit',fa:'طوبیت',hr:'Tobija'},{en:'Judith',fa:'یهودیت',hr:'Judita'},{en:'Wisdom of Solomon',fa:'حکمت سلیمان',hr:'Knjiga Mudrosti'},{en:'Sirach',fa:'حکمت یشوع بن سیراخ',hr:'Sirah'},{en:'Baruch',fa:'باروخ',hr:'Baruh'},{en:'1 Maccabees',fa:'اول مکابیان',hr:'1. Makabejcima'},{en:'2 Maccabees',fa:'دوم مکابیان',hr:'2. Makabejcima'},{en:'Additions to Esther',fa:'افزوده‌های استر',hr:'Dodaci Esteri'},{en:'Additions to Daniel',fa:'افزوده‌های دانیال',hr:'Dodaci Danielu'}
];
async function apocrypha(params={}){
  if(!await nh7RequireSchoolAccessV223(tr('apocrypha')))return;
  await loadLibraryCatalog();
  const apoRows=nh7LibraryCatalog.filter(x=>(x.resource_type||'library')==='apocrypha');
  if(params.book!==undefined){
    const idx=Number(params.book),b=NH7_APOCRYPHA_BOOKS_V223[idx]||NH7_APOCRYPHA_BOOKS_V223[0],code=String(b.en||'').toLowerCase().replace(/[^a-z0-9]+/g,'_'),rows=apoRows.filter(x=>String(x.apocrypha_book||'').toLowerCase()===code||libraryText(x,'title').toLowerCase().includes(String(b[state.lang]||b.en).toLowerCase()));
    view.innerHTML=`<div class="nh7-step-back"><button class="secondary-btn" data-go="apocrypha">‹ ${html(tr('back'))}</button></div>`+card(b[state.lang]||b.en,`<div class="library-user-grid">${rows.map(x=>libraryUserCardV224(x,true)).join('')||`<p class="muted">${html(l223('هنوز فایل تأییدشده‌ای برای این کتاب بارگذاری نشده است.','No approved file has been uploaded for this book yet.','Za ovu knjigu još nema odobrene datoteke.'))}</p>`}</div>`);return
  }
  const countByBook=i=>{const code=String(NH7_APOCRYPHA_BOOKS_V223[i].en||'').toLowerCase().replace(/[^a-z0-9]+/g,'_');return apoRows.filter(x=>String(x.apocrypha_book||'').toLowerCase()===code).length};
  view.innerHTML=`<div class="nh7-step-back"><button class="secondary-btn" data-go="bible">‹ ${html(tr('back'))}</button></div>`+card(tr('apocrypha'),`<p class="muted">${html(l223('کتاب‌های اپوکریفا به‌صورت PDF یا Word از پنل مدیریت منتشر می‌شوند.','Apocrypha books are published as PDF or Word documents from the admin panel.','Apokrifne knjige objavljuju se kao PDF ili Word dokumenti.'))}</p><div class="grid">${NH7_APOCRYPHA_BOOKS_V223.map((b,i)=>`<button class="tile compact" data-go="apocrypha" data-params='${html(JSON.stringify({book:i}))}'><strong>${html(b[state.lang]||b.en)}</strong><small>${localNum(countByBook(i))}</small></button>`).join('')}</div>`);
}
async function bibleSearch(q,options={}){return nh7BibleKeywordsV451.search(q,options);}

function bibleNameAliases(book){
  const out=[book.names?.en, book.names?.fa, book.names?.hr, book.id].filter(Boolean);
  if(book.id==='PSA') out.push('Psalm','Psalms','Ps','مزمور','مزامیر');
  if(book.id==='SNG') out.push('Song of Solomon','Song of Songs','Canticles','غزل غزلها','غزل غزل‌ها');
  if(book.id==='1SA') out.push('1 Samuel','First Samuel','اول سموئیل');
  if(book.id==='2SA') out.push('2 Samuel','Second Samuel','دوم سموئیل');
  if(book.id==='1KI') out.push('1 Kings','First Kings','اول پادشاهان');
  if(book.id==='2KI') out.push('2 Kings','Second Kings','دوم پادشاهان');
  if(book.id==='1CO') out.push('1 Corinthians','First Corinthians','اول قرنتیان');
  if(book.id==='2CO') out.push('2 Corinthians','Second Corinthians','دوم قرنتیان');
  if(book.id==='1TH') out.push('1 Thessalonians','First Thessalonians','اول تسالونیکیان');
  if(book.id==='2TH') out.push('2 Thessalonians','Second Thessalonians','دوم تسالونیکیان');
  if(book.id==='1TI') out.push('1 Timothy','First Timothy','اول تیموتائوس');
  if(book.id==='2TI') out.push('2 Timothy','Second Timothy','دوم تیموتائوس');
  if(book.id==='1PE') out.push('1 Peter','First Peter','اول پطرس');
  if(book.id==='2PE') out.push('2 Peter','Second Peter','دوم پطرس');
  if(book.id==='1JN') out.push('1 John','First John','اول یوحنا');
  if(book.id==='2JN') out.push('2 John','Second John','دوم یوحنا');
  if(book.id==='3JN') out.push('3 John','Third John','سوم یوحنا');
  return [...new Set(out)];
}

const BOOK_REF_FALLBACK = {"fa": {"Genesis": "پیدایش", "Exodus": "خروج", "Leviticus": "لاویان", "Numbers": "اعداد", "Deuteronomy": "تثنیه", "Joshua": "یوشع", "Judges": "داوران", "Ruth": "روت", "1 Samuel": "اول سموئیل", "2 Samuel": "دوم سموئیل", "1 Kings": "اول پادشاهان", "2 Kings": "دوم پادشاهان", "1 Chronicles": "اول تواریخ", "2 Chronicles": "دوم تواریخ", "Ezra": "عزرا", "Nehemiah": "نحمیا", "Esther": "استر", "Job": "ایوب", "Psalms": "مزامیر", "Proverbs": "امثال", "Ecclesiastes": "جامعه", "Song of Songs": "غزل غزل‌ها", "Isaiah": "اشعیا", "Jeremiah": "ارمیا", "Lamentations": "مراثی", "Ezekiel": "حزقیال", "Daniel": "دانیال", "Hosea": "هوشع", "Joel": "یوئیل", "Amos": "عاموس", "Obadiah": "عوبدیا", "Jonah": "یونس", "Micah": "میکاه", "Nahum": "ناحوم", "Habakkuk": "حبقوق", "Zephaniah": "صفنیا", "Haggai": "حجی", "Zechariah": "زکریا", "Malachi": "ملاکی", "Matthew": "متی", "Mark": "مرقس", "Luke": "لوقا", "John": "یوحنا", "Acts": "اعمال رسولان", "Romans": "رومیان", "1 Corinthians": "اول قرنتیان", "2 Corinthians": "دوم قرنتیان", "Galatians": "غلاطیان", "Ephesians": "افسسیان", "Philippians": "فیلیپیان", "Colossians": "کولسیان", "1 Thessalonians": "اول تسالونیکیان", "2 Thessalonians": "دوم تسالونیکیان", "1 Timothy": "اول تیموتائوس", "2 Timothy": "دوم تیموتائوس", "Titus": "تیتوس", "Philemon": "فیلیمون", "Hebrews": "عبرانیان", "James": "یعقوب", "1 Peter": "اول پطرس", "2 Peter": "دوم پطرس", "1 John": "اول یوحنا", "2 John": "دوم یوحنا", "3 John": "سوم یوحنا", "Jude": "یهودا", "Revelation": "مکاشفه", "Psalm": "مزامیر", "Ps": "مزامیر", "Song of Solomon": "غزل غزل‌ها", "First Samuel": "اول سموئیل", "Second Samuel": "دوم سموئیل", "First Kings": "اول پادشاهان", "Second Kings": "دوم پادشاهان", "First Chronicles": "اول تواریخ", "Second Chronicles": "دوم تواریخ", "First Corinthians": "اول قرنتیان", "Second Corinthians": "دوم قرنتیان", "First Thessalonians": "اول تسالونیکیان", "Second Thessalonians": "دوم تسالونیکیان", "First Timothy": "اول تیموتائوس", "Second Timothy": "دوم تیموتائوس", "First Peter": "اول پطرس", "Second Peter": "دوم پطرس", "First John": "اول یوحنا", "Second John": "دوم یوحنا", "Third John": "سوم یوحنا"}, "hr": {"Genesis": "Postanak", "Exodus": "Izlazak", "Leviticus": "Levitski zakonik", "Numbers": "Brojevi", "Deuteronomy": "Ponovljeni zakon", "Joshua": "Jošua", "Judges": "Suci", "Ruth": "Ruta", "1 Samuel": "1. Samuelova", "2 Samuel": "2. Samuelova", "1 Kings": "1. Kraljevima", "2 Kings": "2. Kraljevima", "1 Chronicles": "1. Ljetopisa", "2 Chronicles": "2. Ljetopisa", "Ezra": "Ezra", "Nehemiah": "Nehemija", "Esther": "Estera", "Job": "Job", "Psalms": "Psalmi", "Proverbs": "Mudre izreke", "Ecclesiastes": "Propovjednik", "Song of Songs": "Pjesma nad pjesmama", "Isaiah": "Izaija", "Jeremiah": "Jeremija", "Lamentations": "Tužaljke", "Ezekiel": "Ezekiel", "Daniel": "Daniel", "Hosea": "Hošea", "Joel": "Joel", "Amos": "Amos", "Obadiah": "Obadija", "Jonah": "Jona", "Micah": "Mihej", "Nahum": "Nahum", "Habakkuk": "Habakuk", "Zephaniah": "Sefanija", "Haggai": "Hagaj", "Zechariah": "Zaharija", "Malachi": "Malahija", "Matthew": "Matej", "Mark": "Marko", "Luke": "Luka", "John": "Ivan", "Acts": "Djela apostolska", "Romans": "Rimljanima", "1 Corinthians": "1. Korinćanima", "2 Corinthians": "2. Korinćanima", "Galatians": "Galaćanima", "Ephesians": "Efežanima", "Philippians": "Filipljanima", "Colossians": "Kološanima", "1 Thessalonians": "1. Solunjanima", "2 Thessalonians": "2. Solunjanima", "1 Timothy": "1. Timoteju", "2 Timothy": "2. Timoteju", "Titus": "Titu", "Philemon": "Filemonu", "Hebrews": "Hebrejima", "James": "Jakovljeva", "1 Peter": "1. Petrova", "2 Peter": "2. Petrova", "1 John": "1. Ivanova", "2 John": "2. Ivanova", "3 John": "3. Ivanova", "Jude": "Judina", "Revelation": "Otkrivenje", "Psalm": "Psalmi", "Ps": "Psalmi", "Song of Solomon": "Pjesma nad pjesmama"}};

function localizeRef(ref){
  if(!ref) return '';
  let s=String(ref).trim();
  const pairs=[];
  const books=state.bible.books||[];
  for(const b of books){
    for(const alias of bibleNameAliases(b)){
      const loc=b.names?.[state.lang] || b.names?.en || alias;
      if(alias && loc) pairs.push([String(alias), String(loc)]);
    }
  }
  const fb=BOOK_REF_FALLBACK[state.lang] || {};
  for(const [en,loc] of Object.entries(fb)) pairs.push([en,loc]);
  const unique=[]; const seen=new Set();
  for(const [en,loc] of pairs){ const k=en.toLowerCase(); if(!seen.has(k)){ seen.add(k); unique.push([en,loc]); } }
  unique.sort((a,b)=>b[0].length-a[0].length);
  for(const [en,loc] of unique){
    const re=new RegExp('^'+en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=\\s|\\.|,|:|$)','i');
    if(re.test(s)){ s=s.replace(re,loc); break; }
  }
  return localText(s);
}
function parseRef(ref){
  const m=String(ref||'').match(/^(.+?)\s+(\d+):(\d+)/); if(!m) return null;
  const name=m[1].trim().toLowerCase(); const chapter=Number(m[2]); const verse=Number(m[3]);
  const b=(state.bible.books||[]).find(x=>bibleNameAliases(x).some(n=>String(n).toLowerCase()===name));
  return b?{bookId:b.id,chapter,verse}:null;
}

async function plans(params={}){
  const ticket=routeTicketWave6();
  const d=await jfetch('data/bible/plans/reading_plans_1yr_2yr.json'); await loadBibleMeta();
  routeCheckWave6(ticket);const plans=d.plans||[];
  const selected=plans.find(p=>String(p.id)===String(params.readingPlan||''));
  view.innerHTML=card(tr('plans'), `<div class="list">${plans.map((p,i)=>`<button class="list-btn" data-show-plan="${i}"><strong>${html(p.title?.[state.lang]||p.title?.en)}</strong><small>${localNum(p.durationDays||p.days?.length)} ${tr('day')}</small></button>`).join('')}</div><div id="planDetail"></div>`);
  $$('[data-show-plan]').forEach(btn=>btn.onclick=()=>navigate('plans',{tab:'bible',readingPlan:String(plans[Number(btn.dataset.showPlan)].id)}));
  if(selected){view.querySelector('.list').hidden=true;showPlan(selected)}
}
function planBookName(bookId){ const b=state.bible.books?.find(x=>x.id===bookId); return b?.names?.[state.lang] || b?.names?.en || bookId; }
function renderReading(r){
  const start=Number(r.startChapter); const end=Number(r.endChapter ?? r.startChapter);
  const label=start===end?`${planBookName(r.bookId)} ${localNum(start)}`:`${planBookName(r.bookId)} ${localNum(start)}–${localNum(end)}`;
  return `<button class="list-btn" data-read-range='${html(JSON.stringify({bookId:r.bookId,startChapter:start,endChapter:end}))}'><strong>${html(label)}</strong><small>${tr('openReadingHere')}</small></button><div class="inline-reading hidden"></div>`;
}
async function revealReadingRange(el){
  const box=el.nextElementSibling; if(!box) return;
  if(!box.classList.contains('hidden')){ box.classList.add('hidden'); box.innerHTML=''; el.querySelector('small').textContent=tr('openReadingHere'); return; }
  const r=JSON.parse(el.dataset.readRange||'{}'); const data=await loadBook(r.bookId); if(!data) return;
  let htmlOut='';
  for(let ch=Number(r.startChapter); ch<=Number(r.endChapter||r.startChapter); ch++){
    const verses=data.verses.filter(v=>Number(v.chapter)===ch);
    htmlOut += `<h3>${html((data.book.names[state.lang]||data.book.names.en)+' '+localNum(ch))}</h3><div class="reader compact-reader">${verses.map(v=>`<div class="reader-verse"><span class="num">${localNum(v.verse)}</span><span>${html(nh7BibleKeywordsV451.displayText(v))}</span></div>`).join('')}</div>`;
  }
  box.innerHTML=htmlOut; box.classList.remove('hidden'); el.querySelector('small').textContent=tr('closeReading'); addPoints(2);
}
function showPlan(p){
  const key='nh7_plan_'+(p.id||'plan'); const prog=JSON.parse(localStorage.getItem(key)||'{"completed":[]}');
  const total=p.days?.length||p.durationDays||365; const current=Math.min((prog.completed?.length||0)+1,total); const day=(p.days||[]).find(x=>Number(x.day)===current)||p.days?.[0]||{};
  const percent=Math.round(((prog.completed?.length||0)/total)*100);
  $('#planDetail').innerHTML=`<button type="button" class="secondary-btn" id="readingPlanBackBatch1">${html(tr('back'))}</button>`+card(p.title?.[state.lang]||p.title?.en, `<span class="badge">${tr('oldAndNew')}</span><div class="progress"><span style="width:${percent}%"></span></div><p><strong>${tr('day')} ${localNum(current)}</strong> / ${localNum(total)}</p><h3>${tr('readings')}</h3><div class="list">${(day.readings||[]).map(renderReading).join('')}</div><button class="primary-btn" id="markRead">${tr('read')}</button>`);
  $('#readingPlanBackBatch1').onclick=()=>state.stack.at(-1)?.route==='plans'?back():navigate('plans',{tab:'bible'},true);
  $('#markRead').onclick=()=>{if(!prog.completed.includes(current))prog.completed.push(current);localStorage.setItem(key,JSON.stringify(prog));saveProgressCloud(key,prog).catch(console.warn);addPoints(10,'plan_1');showPlan(p);bindDynamic()};
  bindDynamic();
}


async function loadSchoolContent(){
  const fallback=await jfetch('data/school/school_content.json');
  const baseLessons=Array.isArray(fallback?.lessons)?fallback.lessons:[];
  try{
    const rows=await cloudFetch('school_lessons?select=*&is_active=eq.true&order=lesson_order.asc',{method:'GET'});
    if(Array.isArray(rows)&&rows.length){
      const baseByCode=new Map(baseLessons.map(x=>[String(x.lesson_code||''),x]));
      const rawCloud=rows.map(r=>({
        row:r,
        code:String(r.lesson_code||''),
        order:Number(r.lesson_order||999),
        content:(r.content_data&&typeof r.content_data==='object')?r.content_data:{}
      })).filter(x=>x.code);

      // Detect accidental copies where several different lesson codes contain the exact same lesson content.
      const fingerprintCount=new Map();
      const audioCount=new Map();
      rawCloud.forEach(x=>{
        const c=x.content||{};
        const fp=JSON.stringify({
          translations:c.translations||null,
          written:c.written||null,
          audio:c.audio||null,
          video:c.video||null,
          pdf:c.pdf||null
        });
        x.fingerprint=fp;
        fingerprintCount.set(fp,(fingerprintCount.get(fp)||0)+1);
        const src=String(c.audio?.src||'').trim();
        if(src)audioCount.set(src,(audioCount.get(src)||0)+1);
      });

      const byCode=new Map(baseLessons.map(x=>[String(x.lesson_code||''),x]));
      rawCloud.forEach(x=>{
        const base=baseByCode.get(x.code)||null;
        const c=x.content||{};
        const embeddedCode=String(c.lesson_code||'').trim();
        const mismatchedCode=embeddedCode&&embeddedCode!==x.code;
        const duplicatedWholeContent=(fingerprintCount.get(x.fingerprint)||0)>1;
        const duplicatedAudio=String(c.audio?.src||'').trim()&&(audioCount.get(String(c.audio.src).trim())||0)>1;

        let merged;
        if(base&&(mismatchedCode||duplicatedWholeContent)){
          // A copied/mismatched cloud row must not replace the correct bundled lesson.
          merged=Object.assign({},base,{lesson_code:x.code,lesson_order:x.order});
        }else{
          merged=Object.assign({},base||{},c,{lesson_code:x.code,lesson_order:x.order});
          // If only the audio URL was accidentally copied, keep the correct bundled audio.
          if(base&&duplicatedAudio){
            merged.audio=Object.assign({},c.audio||{},base.audio||{});
          }
        }
        byCode.set(x.code,merged);
      });

      const merged=[...byCode.values()].sort((a,b)=>Number(a.lesson_order||999)-Number(b.lesson_order||999));
      return Object.assign({},fallback,{lessons:merged});
    }
  }catch(e){console.warn('school cloud fallback',e)}
  return fallback;
}
function schoolCourseInfo(l){
  const c=l?.course||l?.program||{};
  const code=String(c.code||'foundation_school');
  const defaults={fa:'مدرسه بنیادی مسیحی',en:'Christian Foundation School',hr:'Škola kršćanskih temelja'};
  const title=(c.title&&typeof c.title==='object')?c.title:{fa:c.title_fa,en:c.title_en,hr:c.title_hr};
  return {code,title:{fa:title?.fa||defaults.fa,en:title?.en||defaults.en,hr:title?.hr||defaults.hr},order:Number(c.order||1)};
}

function lessonHasAssignment(l){return ['fa','en','hr'].some(x=>String(l?.translations?.[x]?.assignment_question||'').trim())}
function assignmentGroupKey(lessonCode){const code=String(lessonCode||'');const m=code.match(/^(class_\d+)[a-z]?_/i);return m?m[1].toLowerCase():code}
function assignmentIsCompleted(row){return !!row&&['submitted','approved'].includes(String(row.status||'').toLowerCase())}
function assignmentScoreValue(row){if(!assignmentIsCompleted(row))return 0;const n=Number(row.score_percent);return Math.max(0,Math.min(100,Number.isFinite(n)?n:100))}
function courseAssignmentSummary(d,courseCode,rows=[]){
  const lessons=(Array.isArray(d?.lessons)?d.lessons:[]).filter(l=>schoolCourseInfo(l).code===courseCode&&lessonHasAssignment(l));
  const byLesson=new Map((Array.isArray(rows)?rows:[]).filter(r=>String(r.course_code||'foundation_school')===String(courseCode)).map(r=>[String(r.lesson_code||''),r]));
  const groups=new Map();
  lessons.forEach(l=>{const key=assignmentGroupKey(l.lesson_code);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(l)});
  const units=[...groups.entries()].map(([key,items])=>{const scores=items.map(l=>assignmentScoreValue(byLesson.get(String(l.lesson_code||''))));const complete=items.every(l=>assignmentIsCompleted(byLesson.get(String(l.lesson_code||''))));return {key,items,complete,score:scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):0}});
  const total=units.length,completed=units.filter(x=>x.complete).length,percent=total?Math.round(units.reduce((s,x)=>s+x.score,0)/total):100;
  return {lessons,units,total,completed,percent,rows:byLesson};
}
function assignmentStatusText(row){const s=String(row?.status||'').toLowerCase();if(state.lang==='fa')return s==='approved'?'تأیید شده':s==='needs_revision'?'نیاز به اصلاح':s==='submitted'?'ارسال شده؛ در انتظار بررسی':'ارسال نشده';if(state.lang==='hr')return s==='approved'?'Odobreno':s==='needs_revision'?'Potrebna dorada':s==='submitted'?'Poslano; čeka pregled':'Nije poslano';return s==='approved'?'Approved':s==='needs_revision'?'Needs revision':s==='submitted'?'Submitted; awaiting review':'Not submitted'}
async function submitSchoolAssignment(courseCode,lessonCode,answerText){
  const schoolActor580=window.NH7SchoolCyclesV580?.ticket();
  const draftTicketV468=schoolDraftsV468.ticket(lessonCode,answerText);
  const answer=String(answerText||'').trim();
  if(answer.length<10){
    alert(state.lang==='fa'?'لطفاً پاسخ تکلیف را کامل‌تر بنویسید.':state.lang==='hr'?'Molimo napišite potpuniji odgovor na zadatak.':'Please write a more complete assignment answer.');
    return;
  }
  const cycle580=window.NH7SchoolCyclesV580?.cycleForView()||0;
  if(!cycle580){localStorage.setItem('nh7_note_school-'+lessonCode,answer);saveNoteCloud('note_school-'+lessonCode,answer).catch(console.warn)}else schoolDraftsV468.flush();
  if(!navigator.onLine){
    alert(state.lang==='fa'?'پیش‌نویس روی این دستگاه حفظ شد. برای ارسال رسمی به اینترنت متصل شوید.':state.lang==='hr'?'Skica je sačuvana na ovom uređaju. Povežite se s internetom za službenu predaju.':'The draft is preserved on this device. Connect to the internet for official submission.');
    return;
  }
  if(!isAccountLoggedIn()){
    alert(tr('loginRequired'));
    return;
  }
  const profile=getKnownUserProfile();
  try{
    const draftReceiptV468=await cloudRpc(window.NH7SchoolCyclesV580?.state()?'nh7_school_assignment_submit_cycle_v580':'nh7_submit_school_assignment',{
      p_course_code:courseCode,
      p_lesson_code:lessonCode,
      p_answer_text:answer,
      p_language:state.lang,
      p_user_name:profile.name||'',
      ...(window.NH7SchoolCyclesV580?.state()?{p_cycle:cycle580}:{})
    });
    if(schoolActor580?.uid&&!window.NH7SchoolCyclesV580.current(schoolActor580,true))return;
    schoolDraftsV468.submitted(draftTicketV468,draftReceiptV468);
    invalidateSchoolSnapshot(currentUserEmail());
    await getSchoolSnapshot(currentUserEmail(),true);
    if(schoolActor580?.uid&&!window.NH7SchoolCyclesV580.current(schoolActor580,true))return;
    alert(state.lang==='fa'?'تکلیف ارسال شد و در انتظار بررسی ادمین است.':state.lang==='hr'?'Zadatak je predan i čeka pregled administratora.':'The assignment was submitted and is awaiting Admin review.');
    navigate('school',{lesson:lessonCode},true);
  }catch(e){
    if(schoolActor580?.uid&&!window.NH7SchoolCyclesV580.current(schoolActor580,true))return;
    console.warn('Official assignment submit failed',e);
    const raw=String(e?.message||'');
    const missing=/PGRST202|nh7_submit_school_assignment|function.*not found|schema cache/i.test(raw);
    const message=missing
      ? (state.lang==='fa'?'تابع ارسال رسمی تکلیف هنوز در Supabase نصب نشده است. فایل SQL نهایی این نسخه را یک‌بار اجرا کنید.':state.lang==='hr'?'Funkcija za službenu predaju još nije instalirana u Supabaseu. Pokrenite završnu SQL datoteku ove verzije.':'The official assignment function is not installed in Supabase yet. Run this version’s final SQL file once.')
      : (state.lang==='fa'?'ارسال رسمی تکلیف انجام نشد. اتصال اینترنت و ورود حساب را بررسی کنید و دوباره تلاش کنید.':state.lang==='hr'?'Službena predaja nije uspjela. Provjerite internet i prijavu pa pokušajte ponovno.':'The official submission failed. Check your internet connection and account sign-in, then try again.');
    alert(message+(raw&&!missing?'\n'+raw:''));
  }
}

async function school(params={}){
  const schoolEpochV465=nh7NavigationEpochV456;
  if(!params.login&&!params.form&&!params.lesson&&!params.exam&&!params.enter&&!params.guide){
    const t=(fa,en,hr)=>state.lang==='fa'?fa:state.lang==='hr'?hr:en;
    view.innerHTML=card(tr('school'),`<p class="muted">${html(t('یکی از گزینه‌های زیر را انتخاب کنید.','Choose one of the options below.','Odaberite jednu od opcija u nastavku.'))}</p><div class="school-entry-actions"><button class="secondary-btn wide-btn" data-go="school" data-params='{"guide":true}'>📘 ${html(t('راهنمای مدرسه','School Guide','Vodič škole'))}</button><button class="primary-btn wide-btn" data-go="school" data-params='{"enter":true}'>🔐 ${html(t('ورود به مدرسه','Sign in to School','Prijava u školu'))}</button><button class="secondary-btn wide-btn" data-go="school" data-params='{"form":true}'>📝 ${html(t('ثبت‌نام مدرسه','School Registration','Registracija za školu'))}</button></div><div class="notice"><strong>${html(t('هنوز عضو مدرسه نیستید؟','Not registered yet?','Još niste registrirani?'))}</strong><p>${html(t('برای استفاده از مدرسه، ابتدا «ثبت‌نام مدرسه» را انتخاب کنید و فرم را کامل و دقیق پر کنید. پس از بررسی و تأیید ادمین، ایمیل تأیید دریافت می‌کنید. سپس از بخش «ورود به مدرسه» با همان ایمیل و رمزی که هنگام ثبت‌نام ساخته‌اید وارد شوید.','To use the school, first choose “School Registration” and complete the form carefully and accurately. After the administrator reviews and approves your registration, you will receive a confirmation email. Then use “Sign in to School” with the same email and password you created during registration.','Za korištenje škole najprije odaberite „Registracija za školu” i pažljivo i točno ispunite obrazac. Nakon pregleda i odobrenja administratora primit ćete email potvrde. Zatim se u „Prijava u školu” prijavite istom email adresom i lozinkom koju ste izradili pri registraciji.'))}</p></div>`);
    return;
  }
  if(params.guide){
    const guide=window.NH7SchoolPathV351?.guideHtml?.()||'';
    view.innerHTML=guide+`<section class="card"><button class="secondary-btn wide-btn" data-go="school">${html(tr('back'))}</button></section>`;
    return;
  }
  if(params.login||(params.enter&&!isSchoolIdentityAvailable())){
    view.innerHTML=card(tr('schoolExistingLogin'),`<p>${tr('schoolLoginHelp')}</p><input id="schoolLoginEmail" type="email" autocomplete="email" placeholder="${tr('email')}"><div class="password-wrap"><input id="schoolLoginPassword" type="password" autocomplete="current-password" placeholder="${tr('password')}"><button type="button" class="password-eye" data-toggle-password="schoolLoginPassword">👁</button></div><button class="primary-btn wide-btn" id="schoolSignInBtn">${tr('schoolExistingLogin')}</button><button class="link-button" data-go="account">${tr('forgotPassword')}</button><button class="secondary-btn wide-btn" data-go="school">${tr('back')}</button>`);
    $('#schoolSignInBtn')?.addEventListener('click',signInSchool);bindPasswordToggles();return;
  }
  if(params.form){view.innerHTML=registrationFormHtml('school',JSON.parse(localStorage.getItem('nh7_school_access')||'{}'));return}
  if(!isSchoolIdentityAvailable()){
    view.innerHTML=card(tr('school'),`<p>${tr('schoolAccessText')}</p><p class="muted">${tr('schoolLoginHelp')}</p><div class="school-entry-actions"><button class="primary-btn wide-btn" data-go="school" data-params='{"login":true}'>${tr('schoolExistingLogin')}</button><button class="secondary-btn wide-btn" data-go="school" data-params='{"form":true}'>${tr('schoolNewRegistration')}</button></div>`);return;
  }
  let access=JSON.parse(localStorage.getItem('nh7_school_access')||'{"status":"none"}');
  const cloudAccess=await fetchLatestRegistration('school');
  if(schoolEpochV465!==nh7NavigationEpochV456)return;
  if(cloudAccess)access=cloudAccess;
  const approved=access.status==='approved'||access.approvedBy==='admin';
  if(!approved){
    window.NH7SearchSchoolMetadataWave6=()=>[];
    const status=access.status==='pending'?`<span class="badge">${tr('pending')}</span>`:'';
    view.innerHTML=card(tr('school'),`<p>${tr('schoolAccessText')}</p>${status}<p class="muted">${access.status==='pending'?tr('approvedRefreshHint'):tr('schoolNotApproved')}</p><div class="school-entry-actions">${access.status==='pending'?'':`<button class="primary-btn wide-btn" data-go="school" data-params='{"form":true}'>${tr('schoolNewRegistration')}</button>`}<button class="secondary-btn wide-btn" data-go="school" data-params='{"enter":true}'>${tr('refreshApproval')}</button><button class="secondary-btn wide-btn" id="schoolLogoutBtn">${tr('logoutAccount')}</button></div>`);
    $('#schoolLogoutBtn')?.addEventListener('click',()=>logoutAccount('school'));return;
  }
  // Load protected lessons only after the existing identity and approval checks.
  const schoolSearchActorWave6=window.NH7UserContextWave6.identity(),schoolSearchAtWave6=Date.now();
  const d=await loadSchoolContent();
  if(!window.NH7UserContextWave6.current(schoolSearchActorWave6))return;
  const schoolSearchRowsWave6=(d.lessons||[]).map(l=>({id:l.lesson_code,...Object.fromEntries(['fa','en','hr'].map(lang=>['title_'+lang,[l.translations?.[lang]?.class_title,l.translations?.[lang]?.lesson_title].filter(Boolean).join(' — ')]))}));
  window.NH7SearchSchoolMetadataWave6=()=>window.NH7UserContextWave6.current(schoolSearchActorWave6)&&Date.now()-schoolSearchAtWave6<120000?schoolSearchRowsWave6.map(x=>({...x})):[];
  if(schoolEpochV465!==nh7NavigationEpochV456)return;
  if(params.lesson)return schoolLesson(d,params.lesson);
  if(params.exam==='foundation_school'&&window.NH7SchoolPathV351?.openFinalExam)return window.NH7SchoolPathV351.openFinalExam();
  if(params.exam)return schoolCourseExam(d,params.exam);
  const profile=getKnownUserProfile();
  let courseExams=[];const email=currentUserEmail();
  try{courseExams=await cloudFetch('school_exams?select=*&exam_scope=eq.course&is_active=eq.true&order=sort_order.asc',{method:'GET'})}catch(e){console.warn('course exams unavailable',e)}
  const schoolSnapshot=await getSchoolSnapshot(email,true);
  if(schoolEpochV465!==nh7NavigationEpochV456)return;
  view.dataset.schoolCycle=String(schoolSnapshot.school_cycle?.cycle||0);
  const courseProgress=schoolSnapshot.progress||[],courseAssignments=schoolSnapshot.assignments||[];
  const schoolSyncNotice=schoolSnapshot.error
    ? `<div class="notice">${state.lang==='fa'?'نمایش وضعیت کلاس‌ها از نسخه ذخیره‌شده انجام شد. برای تازه‌سازی، اتصال اینترنت و ورود حساب را بررسی کنید.':state.lang==='hr'?'Status nastave prikazan je iz spremljene kopije. Provjerite internet i prijavu za osvježavanje.':'Class status is shown from the saved copy. Check internet and sign-in to refresh.'}</div>`
    : '';
  const progressByCode=new Map((Array.isArray(courseProgress)?courseProgress:[]).map(x=>[String(x.lesson_code||''),x]));
  const examByCourse=new Map((Array.isArray(courseExams)?courseExams:[]).map(x=>[String(x.course_code||String(x.lesson_code||'').replace(/^course:/,'')),x]));
  view.innerHTML=card(tr('school'),`<span class="badge">${tr('approved')}</span><div class="notice"><p><strong>${tr('name')}:</strong> ${html(profile.name||'-')}</p><p><strong>${tr('email')}:</strong> ${html(profile.email||currentUserEmail()||'')}</p></div><p class="success-text">${tr('enterSchool')}</p>${schoolSyncNotice}<div class="button-row"><button class="secondary-btn" data-go="account">${tr('accountActions')}</button><button class="secondary-btn" id="schoolLogoutBtn">${tr('logoutAccount')}</button></div><div class="list">${(()=>{const groups=new Map();d.lessons.forEach(l=>{const c=schoolCourseInfo(l);if(!groups.has(c.code))groups.set(c.code,{info:c,lessons:[]});groups.get(c.code).lessons.push(l)});return [...groups.values()].sort((a,b)=>a.info.order-b.info.order).map(g=>{const exam=examByCourse.get(g.info.code),summary=progressByCode.get('course:'+g.info.code),assignment=courseAssignmentSummary(d,g.info.code,courseAssignments);const lessons=g.lessons.sort((a,b)=>Number(a.lesson_order||999)-Number(b.lesson_order||999));const completed=lessons.filter(l=>progressByCode.get(l.lesson_code)?.completed_at).length;const lessonsLocked=exam?.require_course_completion===true&&completed<lessons.length;const assignmentsLocked=exam?.require_assignments_before_exam===true&&assignment.completed<assignment.total;const locked=lessonsLocked||assignmentsLocked;const examTitle=exam?.['title_'+state.lang]||exam?.title_en||tr('finalExam');return `<section class="school-course-group"><h3>${html(g.info.title[state.lang]||g.info.title.en)}</h3><p class="muted">${state.lang==='fa'?'پیشرفت دوره':state.lang==='hr'?'Napredak tečaja':'Course progress'}: ${localNum(completed)} / ${localNum(lessons.length)}</p>${assignment.total?`<p class="muted">${state.lang==='fa'?'تکالیف دارای نمره':state.lang==='hr'?'Ocjenjivani zadaci':'Graded assignments'}: ${localNum(assignment.completed)} / ${localNum(assignment.total)} · ${localNum(assignment.percent)}%</p>`:''}${lessons.map(l=>`<button class="list-btn" data-go="school" data-params='${html(JSON.stringify({lesson:l.lesson_code}))}'><strong>${html(l.translations?.[state.lang]?.class_title||l.translations?.en?.class_title)}</strong><small>${html(l.translations?.[state.lang]?.lesson_title||'')}${progressByCode.get(l.lesson_code)?.completed_at?' · ✅':''}${assignmentIsCompleted(assignment.rows.get(String(l.lesson_code||'')))?' · 📓':''}</small></button>`).join('')}${exam?`<button class="primary-btn wide-btn" ${locked?'disabled':''} data-go="school" data-params='${html(JSON.stringify({exam:g.info.code}))}'>📝 ${html(examTitle)}${summary?.exam_score!=null?' · '+html(summary.exam_score)+'%':''}</button>${locked?`<p class="muted">${lessonsLocked?(state.lang==='fa'?'برای ورود به آزمون ابتدا همه درس‌ها را تکمیل کنید.':state.lang==='hr'?'Za pristup ispitu najprije završite sve lekcije.':'Complete all lessons before taking the exam.'):(state.lang==='fa'?'برای ورود به آزمون ابتدا تکالیف لازم را ارسال کنید.':state.lang==='hr'?'Za pristup ispitu najprije predajte potrebne zadatke.':'Submit the required assignments before taking the exam.')}</p>`:''}`:''}</section>`}).join('')})()}</div>`);
  $('#schoolLogoutBtn')?.addEventListener('click',()=>logoutAccount('school'));
}
async function signInSchool(){return signInAccount({fromSchool:true})}

async function schoolLesson(d, code){
  schoolDraftsV468.flush();
  const draftOwnerV468=schoolDraftsV468.owner(),draftEpochV468=nh7NavigationEpochV456;
  const l=d.lessons.find(x=>x.lesson_code===code);if(!l){navigate('school',{},true);return}
  const tx=l.translations?.[state.lang]||l.translations?.en||{};const wr=l.written?.[state.lang]||l.written?.en||{};const courseCode=schoolCourseInfo(l).code;
  let audioSrc=l.audio?.src||'';const bundledLesson=(Array.isArray(d?.lessons)?d.lessons:[]).find(x=>x.lesson_code===code);if(!audioSrc&&bundledLesson?.audio?.src)audioSrc=bundledLesson.audio.src;
  const audioId='school-'+code;const duration=Number(l.audio?.duration_seconds||0)||Math.round(Number(l.audio?.duration_minutes||0)*60)||0;
  const item={id:audioId,audio_url:audioSrc,duration_seconds:duration,title_fa:l.translations?.fa?.lesson_title||l.translations?.fa?.class_title||code,title_en:l.translations?.en?.lesson_title||l.translations?.en?.class_title||code,title_hr:l.translations?.hr?.lesson_title||l.translations?.hr?.class_title||code,analytics_type:'school',analytics_id:code,analytics_topic:(l.translations?.[state.lang]?.class_title||l.translations?.en?.class_title||courseCode),analytics_source_group:courseCode,analytics_language:state.lang,course_code:courseCode};window.__sermonMap=window.__sermonMap||{};window.__sermonMap[audioId]=item;
  let schoolExam=null,schoolProgress=null,schoolAssignment=null;const email=currentUserEmail();
  try{const ex=await cloudFetch('school_exams?select=*&lesson_code=eq.'+encodeURIComponent(code)+'&is_active=eq.true&order=sort_order.asc&limit=1',{method:'GET'});schoolExam=Array.isArray(ex)?ex[0]:null}catch(e){console.warn('school exam',e)}
  const schoolSnapshot=await getSchoolSnapshot(email,false);
  if(draftOwnerV468!==schoolDraftsV468.owner()||draftEpochV468!==nh7NavigationEpochV456)return;
  view.dataset.schoolCycle=String(schoolSnapshot.school_cycle?.cycle||0);
  schoolProgress=(schoolSnapshot.progress||[]).find(x=>String(x.lesson_code||'')===String(code))||null;
  schoolAssignment=(schoolSnapshot.assignments||[]).find(x=>String(x.lesson_code||'')===String(code))||null;
  let progress={};try{progress=JSON.parse(localStorage.getItem(sermonProgressKey(audioId))||'{}')}catch(e){}
  const durationLabel=duration?formatAudioTime(duration):formatAudioTime(progress.duration||0);
  const player=audioSrc?`<article class="sermon-card school-audio-card" data-sermon-card="${html(audioId)}"><div class="sermon-card-main"><span class="sermon-placeholder">🎧</span><div class="sermon-card-copy"><strong>${html(tx.lesson_title||tx.class_title||tr('playAudio'))}</strong><small>${tr('duration')}: ${localText(durationLabel||'0:00')} · MP3</small><div class="sermon-card-actions"><button class="primary-btn compact-player-btn" data-sermon-play="${html(audioId)}">▶ ${progress.time>5?tr('continueListening'):tr('listenAudio')}</button><button class="secondary-btn compact-player-btn" data-offline-download="${html(audioSrc)}" data-offline-title="${html(tx.lesson_title||tx.class_title||tr('playAudio'))}">${state.lang==='fa'?'دانلود برای آفلاین':state.lang==='hr'?'Preuzmi offline':'Download offline'}</button></div></div></div><div class="inline-sermon-player hidden" data-inline-player="${html(audioId)}"><div class="inline-player-controls"><button class="player-round" data-inline-back aria-label="${html(tr('back15'))}">↶15</button><button class="player-main" data-inline-play aria-label="${html(tr('playPause'))}">▶</button><button class="player-round" data-inline-forward aria-label="${html(tr('forward30'))}">30↷</button><select data-inline-speed aria-label="${tr('playbackSpeed')}"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div><div class="inline-player-timeline"><span data-inline-now>0:00</span><input data-inline-seek aria-label="${html(tr('playbackPosition'))}" type="range" min="0" max="1000" value="0"><span data-inline-total>${durationLabel||'0:00'}</span></div></div></article>`:'';
  const examHtml=schoolExam?renderSchoolExamBlock(schoolExam,schoolProgress):'';const completeLabel=schoolProgress?.completed_at?(state.lang==='fa'?'تکمیل شده ✓':state.lang==='hr'?'Završeno ✓':'Completed ✓'):(state.lang==='fa'?'علامت‌گذاری درس به‌عنوان تکمیل‌شده':state.lang==='hr'?'Označi lekciju završenom':'Mark lesson complete');
  const assignmentQuestion=String(tx.assignment_question||'').trim();const assignmentDraft=schoolAssignment?.answer_text||((window.NH7SchoolCyclesV580?.cycleForView()||0)===0?localStorage.getItem('nh7_note_school-'+code):'')||'';const assignmentApproved=String(schoolAssignment?.status||'').toLowerCase()==='approved';
  const assignmentHtml=assignmentQuestion?`<section class="school-assignment"><h3>${tr('assignment')}</h3><p>${html(assignmentQuestion)}</p><div class="notice"><strong>${state.lang==='fa'?'وضعیت':state.lang==='hr'?'Status':'Status'}:</strong> ${html(assignmentStatusText(schoolAssignment))}${schoolAssignment?.admin_feedback?`<p>${html(schoolAssignment.admin_feedback)}</p>`:''}</div><textarea id="schoolAssignmentAnswer" rows="7" ${assignmentApproved?'disabled':''} placeholder="${state.lang==='fa'?'پاسخ تکلیف را اینجا بنویسید':state.lang==='hr'?'Ovdje napišite odgovor na zadatak':'Write your assignment answer here'}">${html(assignmentDraft)}</textarea><div class="button-row"><button class="secondary-btn" id="saveSchoolAssignmentDraft" ${assignmentApproved?'disabled':''}>${state.lang==='fa'?'ذخیره پیش‌نویس':state.lang==='hr'?'Spremi skicu':'Save draft'}</button><button class="primary-btn" id="submitSchoolAssignment" ${assignmentApproved?'disabled':''}>${assignmentApproved?(state.lang==='fa'?'تکلیف تأیید شده':state.lang==='hr'?'Zadatak odobren':'Assignment approved'):(state.lang==='fa'?'ارسال رسمی تکلیف':state.lang==='hr'?'Predaj zadatak':'Submit assignment')}</button></div><p class="muted">${state.lang==='fa'?'این تکلیف بخشی از ۳۰٪ نمره تکالیف دوره است.':state.lang==='hr'?'Ovaj zadatak dio je 30% ocjene za zadatke.':'This assignment is part of the 30% assignment grade.'}</p></section>`:'';
  view.innerHTML=card(tx.class_title||tr('school'),`${l.image?.url?`<img src="${html(l.image.url)}" alt="${html(tx.class_title||tx.lesson_title||tr('school'))}" style="width:100%;max-height:360px;object-fit:cover;border-radius:18px;margin-bottom:12px">`:''}<p>${html(tx.lesson_text||'')}</p>${player}${l.video?.url?`<p><a class="secondary-btn" href="${html(l.video.url)}" target="_blank" rel="noopener">Video</a></p>`:''}${l.pdf?.url?`<p><a class="secondary-btn" href="${html(l.pdf.url)}" target="_blank" rel="noopener">PDF</a> <button class="secondary-btn" data-offline-download="${html(l.pdf.url)}" data-offline-title="PDF ${html(tx.lesson_title||code)}">${state.lang==='fa'?'دانلود PDF برای آفلاین':state.lang==='hr'?'Preuzmi PDF offline':'Download PDF offline'}</button></p>`:''}<button class="primary-btn wide-btn" id="completeSchoolLesson">${completeLabel}</button>${assignmentHtml}<h3>${tr('fullLesson')}</h3><p>${html(wr.text||'')}</p>${examHtml}`);
  schoolDraftsV468.attach({element:$('#schoolAssignmentAnswer'),lesson:code,expectedOwner:draftOwnerV468,initialValue:assignmentApproved?(schoolAssignment?.answer_text||''):assignmentDraft,approved:assignmentApproved});
  $('#completeSchoolLesson')?.addEventListener('click',()=>saveSchoolProgress(code,{completed_at:new Date().toISOString(),progress_percent:100}));
  $('#saveSchoolAssignmentDraft')?.addEventListener('click',e=>{const answer=$('#schoolAssignmentAnswer')?.value||'';if(!(window.NH7SchoolCyclesV580?.cycleForView()||0)){localStorage.setItem('nh7_note_school-'+code,answer);saveNoteCloud('note_school-'+code,answer).catch(console.warn)}else schoolDraftsV468.flush();e.currentTarget.textContent=tr('saved')});
  $('#submitSchoolAssignment')?.addEventListener('click',()=>submitSchoolAssignment(courseCode,code,$('#schoolAssignmentAnswer')?.value||''));
  $('#submitSchoolExam')?.addEventListener('click',()=>submitSchoolExam(schoolExam,code));bindInlineSermonControls();updateInlineSermonPlayers();refreshOfflineButtons().catch(()=>{});
}


function examLocalized(exam,prefix,fallback=''){return exam?.[prefix+'_'+state.lang]||exam?.[prefix+'_en']||exam?.[prefix+'_fa']||fallback}
function examQuestionText(q){return q?.question?.[state.lang]||q?.question?.en||q?.question?.fa||q?.question||''}
function examOptionText(o){return o?.[state.lang]||o?.en||o?.fa||o||''}
function stableExamHash(value){let h=2166136261;for(const ch of String(value||'')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function examRandom(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function seededShuffle(list,seed){const out=list.slice(),rnd=examRandom(seed);for(let i=out.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[out[i],out[j]]=[out[j],out[i]]}return out}
function prepareExamForAttempt(exam,attemptNumber,email){let qs=Array.isArray(exam?.questions)?exam.questions.slice():[];if(exam?.shuffle_questions){const seed=stableExamHash(String(exam.id||exam.lesson_code||'exam')+'|'+String(email||'')+'|'+String(attemptNumber||1));qs=seededShuffle(qs,seed)}const count=Number(exam?.questions_per_attempt||0);if(count>0&&count<qs.length)qs=qs.slice(0,count);return Object.assign({},exam,{questions:qs})}
function renderExamQuestions(exam,namePrefix='exam_q_'){const qs=Array.isArray(exam?.questions)?exam.questions:[];let lastSection='';return qs.map((q,i)=>{const section=q?.section?.[state.lang]||q?.section?.en||'';const heading=section&&section!==lastSection?(lastSection=section,`<h3 class="exam-section-title">${html(section)}</h3>`):'';const opts=Array.isArray(q.options)?q.options:[];return `${heading}<fieldset data-exam-q="${i}"><legend>${i+1}. ${html(examQuestionText(q))}</legend>${opts.map((o,j)=>`<label class="exam-option"><input type="radio" name="${namePrefix}${i}" value="${j}"> ${html(examOptionText(o))}</label>`).join('')}</fieldset>`}).join('')}
function renderSchoolExamBlock(exam,progress){const qs=Array.isArray(exam?.questions)?exam.questions:[];if(!qs.length)return '';const title=examLocalized(exam,'title',tr('exam')),intro=examLocalized(exam,'intro','');return `<section class="school-exam"><h3>${html(title)}</h3>${intro?`<p>${html(intro)}</p>`:''}<p class="muted">${state.lang==='fa'?'نمره قبولی':state.lang==='hr'?'Prolazna ocjena':'Passing score'}: ${Number(exam.passing_score||70)}% · ${localNum(qs.length)} ${state.lang==='fa'?'سؤال':state.lang==='hr'?'pitanja':'questions'}</p>${renderExamQuestions(exam)}<button class="primary-btn wide-btn" id="submitSchoolExam">${state.lang==='fa'?'ارسال آزمون':state.lang==='hr'?'Pošalji ispit':'Submit exam'}</button>${progress?.exam_score!=null?`<p class="notice">${state.lang==='fa'?'آخرین نمره':state.lang==='hr'?'Zadnji rezultat':'Latest score'}: ${html(progress.exam_score)}%</p>`:''}</section>`}
function collectExamAnswers(exam,namePrefix='exam_q_'){const qs=Array.isArray(exam?.questions)?exam.questions:[];let correct=0,answered=0;const answers=qs.map((q,i)=>{const el=document.querySelector(`input[name="${namePrefix}${i}"]:checked`);const selected=el?Number(el.value):null;if(selected!==null){answered++;if(selected===Number(q.correct))correct++}return {question_number:Number(q.number||i+1),selected,correct:Number(q.correct),is_correct:selected!==null&&selected===Number(q.correct)}});return {answers,correct,answered,total:qs.length}}
function examResultMessage(exam,passed){return examLocalized(exam,passed?'pass_message':'fail_message',passed?(state.lang==='fa'?'تبریک! شما قبول شدید.':state.lang==='hr'?'Čestitamo! Položili ste.':'Congratulations! You passed.'):(state.lang==='fa'?'بهتر است درس‌ها را یک بار دیگر مطالعه کنید و دوباره در آزمون شرکت کنید.':state.lang==='hr'?'Preporučujemo da ponovno proučite lekcije i opet pristupite ispitu.':'Please review the lessons and take the exam again.'))}
async function saveSchoolProgress(lessonCode,patch={}){
  const schoolActor580=window.NH7SchoolCyclesV580?.ticket();
  const email=currentUserEmail();
  if(!email||!isAccountLoggedIn()){alert(tr('loginRequired'));return}
  const profile=getKnownUserProfile();
  const payload=Object.assign({user_email:email,user_name:profile.name||'',lesson_code:lessonCode,updated_at:new Date().toISOString(),...(window.NH7SchoolCyclesV580?.state()?{school_cycle:window.NH7SchoolCyclesV580.cycleForView()}:{})},patch);
  try{
    await cloudFetch('school_progress?on_conflict=user_email,lesson_code',{
      method:'POST',
      headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
      body:JSON.stringify(payload)
    });
    if(schoolActor580?.uid&&!window.NH7SchoolCyclesV580.current(schoolActor580,true))return;
    invalidateSchoolSnapshot(email);
    await getSchoolSnapshot(email,true);
    if(schoolActor580?.uid&&!window.NH7SchoolCyclesV580.current(schoolActor580,true))return;
    alert(state.lang==='fa'?'پیشرفت ذخیره شد.':state.lang==='hr'?'Napredak je spremljen.':'Progress saved.');
    navigate('school',{lesson:lessonCode},true);
  }catch(e){
    if(schoolActor580?.uid&&!window.NH7SchoolCyclesV580.current(schoolActor580,true))return;
    console.warn('School progress save failed',e);
    alert(state.lang==='fa'?'ذخیره پیشرفت انجام نشد. ورود حساب و اتصال اینترنت را بررسی کنید.':state.lang==='hr'?'Napredak nije spremljen. Provjerite prijavu i internet.':'Could not save progress. Check your account sign-in and internet connection.');
  }
}
async function submitSchoolExam(exam,lessonCode){if(!exam)return;const result=collectExamAnswers(exam);if(result.answered<result.total){alert(state.lang==='fa'?'لطفاً به همه سؤال‌ها پاسخ بده.':state.lang==='hr'?'Odgovorite na sva pitanja.':'Please answer all questions.');return}const score=Math.round((result.correct/Math.max(1,result.total))*100),passed=score>=Number(exam.passing_score||70);await saveSchoolProgress(lessonCode,{exam_id:exam.id,exam_score:score,exam_passed:passed,exam_attempted_at:new Date().toISOString()});alert((state.lang==='fa'?'نمره شما: ':state.lang==='hr'?'Vaš rezultat: ':'Your score: ')+score+'%\n\n'+examResultMessage(exam,passed))}
async function schoolCourseExam(d,courseCode){
  const email=currentUserEmail();if(!email){alert(tr('loginRequired'));navigate('school',{},true);return}
  let exam=null,attempts=[],assignments=[];
  try{const rows=await cloudFetch('school_exams?select=*&exam_scope=eq.course&course_code=eq.'+encodeURIComponent(courseCode)+'&is_active=eq.true&order=sort_order.asc&limit=1',{method:'GET'});exam=Array.isArray(rows)?rows[0]:null}catch(e){console.warn('course exam',e)}
  if(!exam){view.innerHTML=card(tr('finalExam'),`<p class="muted">${state.lang==='fa'?'آزمون فعالی برای این دوره پیدا نشد.':state.lang==='hr'?'Nije pronađen aktivan ispit za ovaj tečaj.':'No active exam was found for this course.'}</p><button class="secondary-btn wide-btn" data-go="school">${tr('back')}</button>`);return}
  try{attempts=await cloudFetch('school_exam_attempts?select=*&exam_id=eq.'+encodeURIComponent(exam.id)+'&user_email=eq.'+encodeURIComponent(email)+'&order=submitted_at.desc',{method:'GET'})}catch(e){console.warn('exam attempts',e)}
  try{const snapshot=await getSchoolSnapshot(email,false);assignments=(snapshot.assignments||[]).filter(x=>String(x.course_code||'foundation_school')===String(courseCode))}catch(e){console.warn('exam assignments',e)}
  const used=Array.isArray(attempts)?attempts.length:0,max=Number(exam.max_attempts||3),passedAlready=Array.isArray(attempts)&&attempts.some(x=>x.passed),remaining=passedAlready?0:Math.max(0,max-used),latest=attempts?.[0];const attemptNumber=used+1,attemptExam=prepareExamForAttempt(exam,attemptNumber,email),qs=Array.isArray(attemptExam.questions)?attemptExam.questions:[],title=examLocalized(exam,'title',tr('finalExam')),intro=examLocalized(exam,'intro',''),assignment=courseAssignmentSummary(d,courseCode,assignments);const latestExamV566=latest?prepareExamForAttempt(exam,Number(latest.attempt_number||Math.max(1,used)),email):null,latestReviewV566=latest?nh7ExamReviewV566.render(latestExamV566,latest.answers,!latest.passed):'';const examWeight=Number(exam.exam_weight??70),assignmentWeight=Number(exam.assignment_weight??30),assignmentLocked=exam.require_assignments_before_exam===true&&assignment.completed<assignment.total;
  view.innerHTML=card(title,`${intro?`<p>${html(intro)}</p>`:''}<div class="notice"><p><strong>${state.lang==='fa'?'ساختار نمره':state.lang==='hr'?'Struktura ocjene':'Grade structure'}:</strong> ${localNum(examWeight)}% ${state.lang==='fa'?'آزمون':state.lang==='hr'?'ispit':'exam'} + ${localNum(assignmentWeight)}% ${state.lang==='fa'?'تکالیف':state.lang==='hr'?'zadaci':'assignments'}</p><p><strong>${state.lang==='fa'?'نمره فعلی تکالیف':state.lang==='hr'?'Trenutačna ocjena zadataka':'Current assignment score'}:</strong> ${localNum(assignment.percent)}% (${localNum(assignment.completed)} / ${localNum(assignment.total)})</p><p><strong>${state.lang==='fa'?'حد قبولی نهایی':state.lang==='hr'?'Završni prag prolaza':'Final passing score'}:</strong> ${Number(exam.passing_score||70)}%</p><p><strong>${state.lang==='fa'?'تعداد سؤال این تلاش':state.lang==='hr'?'Broj pitanja u ovom pokušaju':'Questions in this attempt'}:</strong> ${localNum(qs.length)}</p><p><strong>${state.lang==='fa'?'فرصت باقی‌مانده':state.lang==='hr'?'Preostali pokušaji':'Attempts remaining'}:</strong> ${localNum(remaining)} / ${localNum(max)}</p>${exam.shuffle_questions?`<p class="muted">${state.lang==='fa'?'ترتیب سؤال‌ها برای هر تلاش تغییر می‌کند.':state.lang==='hr'?'Redoslijed pitanja mijenja se pri svakom pokušaju.':'Question order changes on each attempt.'}</p>`:''}${latest?`<p><strong>${state.lang==='fa'?'آخرین نتیجه نهایی':state.lang==='hr'?'Posljednji završni rezultat':'Latest final result'}:</strong> ${html(latest.final_score_percent??latest.score_percent)}% ${latest.passed?'✓':''}</p>`:''}</div>${latestReviewV566}${remaining>0&&!assignmentLocked?`${renderExamQuestions(attemptExam,'course_exam_q_')}<button class="primary-btn wide-btn" id="submitCourseExam">${state.lang==='fa'?'ثبت و دریافت نتیجه':state.lang==='hr'?'Pošalji i prikaži rezultat':'Submit and view result'}</button>`:assignmentLocked?`<p class="notice">${state.lang==='fa'?'ابتدا همه تکالیف لازم را ارسال کنید.':state.lang==='hr'?'Najprije predajte sve potrebne zadatke.':'Submit all required assignments first.'}</p>`:passedAlready?`<p class="notice" style="background:#ecfdf3;color:#08783d">${html(examResultMessage(exam,true))}</p>`:`<p class="notice">${state.lang==='fa'?'فرصت‌های تعیین‌شده برای این آزمون تمام شده است. لطفاً با مدیر مدرسه تماس بگیرید.':state.lang==='hr'?'Iskoristili ste sve dopuštene pokušaje. Obratite se administratoru škole.':'You have used all allowed attempts. Please contact the school administrator.'}</p>`}<button class="secondary-btn wide-btn" data-go="school">${tr('back')}</button><div id="courseExamResult"></div>`);
  $('#submitCourseExam')?.addEventListener('click',()=>submitCourseExam(exam,attemptExam,courseCode,used,assignment));
}
async function submitCourseExam(exam,attemptExam,courseCode,usedAttempts=0,assignment={percent:100,completed:0,total:0}){
  const button=$('#submitCourseExam');if(button?.disabled)return;const result=collectExamAnswers(attemptExam,'course_exam_q_');if(result.answered<result.total){alert(state.lang==='fa'?'لطفاً به همه سؤال‌ها پاسخ بدهید.':state.lang==='hr'?'Molimo odgovorite na sva pitanja.':'Please answer all questions.');return}if(button){button.disabled=true;button.textContent=state.lang==='fa'?'در حال ثبت نتیجه…':state.lang==='hr'?'Spremanje rezultata…':'Saving result…'}
  const email=currentUserEmail(),profile=getKnownUserProfile(),objectiveScore=Math.round(result.correct/Math.max(1,result.total)*100),examWeight=Number(exam.exam_weight??70),assignmentWeight=Number(exam.assignment_weight??30),weightTotal=Math.max(1,examWeight+assignmentWeight),assignmentScore=Number(assignment.percent??100),finalScore=Math.round((objectiveScore*examWeight+assignmentScore*assignmentWeight)/weightTotal),passed=finalScore>=Number(exam.passing_score||70),submitted=new Date().toISOString(),attemptNumber=Number(usedAttempts||0)+1;
  const attempt={exam_id:exam.id,user_email:email,user_name:profile.name||'',course_code:courseCode,lesson_code:'course:'+courseCode,attempt_number:attemptNumber,correct_count:result.correct,total_questions:result.total,objective_score_percent:objectiveScore,assignment_score_percent:assignmentScore,final_score_percent:finalScore,assignment_completed_count:Number(assignment.completed||0),assignment_total_count:Number(assignment.total||0),score_percent:finalScore,passed,answers:result.answers,submitted_at:submitted};
  try{await cloudFetch('school_exam_attempts',{method:'POST',body:JSON.stringify(attempt)});await cloudFetch('school_progress?on_conflict=user_email,lesson_code',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_email:email,user_name:profile.name||'',lesson_code:'course:'+courseCode,progress_percent:passed?100:finalScore,completed_at:passed?submitted:null,exam_id:exam.id,exam_score:finalScore,objective_score_percent:objectiveScore,assignment_score_percent:assignmentScore,final_score_percent:finalScore,exam_passed:passed,exam_attempted_at:submitted,updated_at:submitted})});invalidateSchoolSnapshot(email);await getSchoolSnapshot(email,true);const msg=examResultMessage(exam,passed),box=$('#courseExamResult');if(box)box.innerHTML=`<section class="notice" style="${passed?'background:#ecfdf3;color:#08783d':''}"><h3>${passed?'✓ ':''}${state.lang==='fa'?'نتیجه نهایی':state.lang==='hr'?'Završni rezultat':'Final result'}</h3><p><strong>${state.lang==='fa'?'آزمون کتبی':state.lang==='hr'?'Pisani ispit':'Written exam'}:</strong> ${localNum(result.correct)} / ${localNum(result.total)} · ${localNum(objectiveScore)}% × ${localNum(examWeight)}%</p><p><strong>${state.lang==='fa'?'تکالیف':state.lang==='hr'?'Zadaci':'Assignments'}:</strong> ${localNum(assignmentScore)}% × ${localNum(assignmentWeight)}%</p><p><strong>${state.lang==='fa'?'نمره نهایی':state.lang==='hr'?'Završna ocjena':'Final grade'}:</strong> ${localNum(finalScore)}%</p><p>${html(msg)}</p></section>${nh7ExamReviewV566.render(attemptExam,result.answers,!passed)}`;window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'})}catch(e){console.warn(e);alert(state.lang==='fa'?'ثبت نتیجه انجام نشد. لطفاً دوباره تلاش کنید.':state.lang==='hr'?'Rezultat nije spremljen. Pokušajte ponovno.':'The result could not be saved. Please try again.');if(button){button.disabled=false;button.textContent=state.lang==='fa'?'ثبت و دریافت نتیجه':state.lang==='hr'?'Pošalji i prikaži rezultat':'Submit and view result'}}
}
function bindInlineSermonControls(){
  $$('[data-sermon-play]').forEach(b=>b.onclick=e=>{e.stopPropagation();const item=window.__sermonMap?.[String(b.dataset.sermonPlay)];if(item)playSermon(item)});
  $$('[data-sermon-note]').forEach(b=>b.onclick=e=>{e.stopPropagation();const item=window.__sermonMap?.[String(b.dataset.sermonNote)];if(item)openSermonNote(item)});
  $$('[data-inline-player]').forEach(panel=>{const id=String(panel.dataset.inlinePlayer);panel.querySelector('[data-inline-play]')?.addEventListener('click',()=>{const item=window.__sermonMap?.[id];if(item)playSermon(item)});panel.querySelector('[data-inline-back]')?.addEventListener('click',()=>{const a=ensureSermonPlayer();a.currentTime=Math.max(0,a.currentTime-15)});panel.querySelector('[data-inline-forward]')?.addEventListener('click',()=>{const a=ensureSermonPlayer();a.currentTime=Math.min(a.duration||Infinity,a.currentTime+30)});panel.querySelector('[data-inline-seek]')?.addEventListener('input',e=>{const a=ensureSermonPlayer();if(Number.isFinite(a.duration))a.currentTime=(Number(e.target.value)/1000)*a.duration});panel.querySelector('[data-inline-speed]')?.addEventListener('change',e=>{const a=ensureSermonPlayer();a.playbackRate=Number(e.target.value)||1;localStorage.setItem('nh7_sermon_speed',String(a.playbackRate));saveProgressCloud('nh7_sermon_speed',{__raw:String(a.playbackRate)}).catch(console.warn)})});
}

const NH7_AUDIO_CATALOG_CACHE_V446='nh7_audio_catalog_cache_v446';
const NH7_AUDIO_CATALOG_PERSIST_V470='nh7_audio_catalog_cache_v470';
function nh7ReadAudioCatalogCacheV446(){
  for(const [store,key] of [[sessionStorage,NH7_AUDIO_CATALOG_CACHE_V446],[localStorage,NH7_AUDIO_CATALOG_PERSIST_V470]]){
    try{
      const d=JSON.parse(store.getItem(key)||'null');
      if(d&&Array.isArray(d.categories)&&Array.isArray(d.sermons)&&d.sermons.length)return d;
    }catch(e){}
  }
  return null;
}
function nh7WriteAudioCatalogCacheV446(categories,sermons){
  try{
    if(Array.isArray(categories)&&Array.isArray(sermons)&&sermons.length){
      const raw=JSON.stringify({categories,sermons,at:Date.now()});
      sessionStorage.setItem(NH7_AUDIO_CATALOG_CACHE_V446,raw);
      localStorage.setItem(NH7_AUDIO_CATALOG_PERSIST_V470,raw);
    }
  }catch(e){}
}
function nh7BuildSermonMapV535(categories,sermons){
  return Object.fromEntries((Array.isArray(sermons)?sermons:[]).map(x=>{
    const category=(Array.isArray(categories)?categories:[]).find(v=>String(v.id)===String(x.category_id));
    const topic=category?.['name_'+state.lang]||category?.name_fa||category?.name_en||'';
    return [String(x.id),Object.assign({},x,{analytics_type:'sermon',analytics_id:String(x.id),analytics_topic:topic,analytics_source_group:String(x.category_id||''),analytics_language:state.lang})];
  }));
}
function nh7ApplyFreshAudioCatalogV535(categories,sermons){
  if(!Array.isArray(sermons)||!sermons.length)return;
  nh7WriteAudioCatalogCacheV446(categories,sermons);
  const map=nh7BuildSermonMapV535(categories,sermons);
  window.__sermonMap=map;
  document.querySelectorAll('.sermon-list [data-sermon-card]').forEach(card=>{
    const item=map[String(card.dataset.sermonCard||'')];
    if(!item)return;
    const main=card.querySelector('.sermon-card-main');
    if(!main)return;
    const artNode=main.querySelector('img,.sermon-placeholder');
    if(item.cover_url){
      let img=artNode?.tagName==='IMG'?artNode:null;
      if(!img){
        img=document.createElement('img');
        img.alt='';
        if(artNode)artNode.replaceWith(img);else main.prepend(img);
      }
      if(img.src!==item.cover_url)img.src=item.cover_url;
    }else if(artNode?.tagName==='IMG'){
      const span=document.createElement('span');
      span.className='sermon-placeholder';
      span.textContent='🎙';
      artNode.replaceWith(span);
    }
    const title=main.querySelector('.sermon-card-copy>strong');
    if(title)title.textContent=item['title_'+state.lang]||item.title_fa||item.title_en||item.title_hr||title.textContent;
  });
  try{window.NH7_AUDIO_LIBRARY_V500_PATCH?.()}catch(e){console.warn('Audio library refresh patch',e)}
  try{window.NH7_MEDIA_PLAYER_V500?.sync?.()}catch(e){console.warn('Media player refresh sync',e)}
}
function nh7NormalizeSermonSearchV530(value){
  return String(value||'')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g,'')
    .replace(/[يى]/g,'ی')
    .replace(/ك/g,'ک')
    .replace(/[أإٱآ]/g,'ا')
    .replace(/ۀ/g,'ه')
    .replace(/\u200c/g,' ')
    .replace(/[’'`]/g,'')
    .replace(/[^\p{L}\p{N}]+/gu,' ')
    .replace(/\s+/g,' ')
    .trim();
}
function nh7FilterSermonsV530(sermons,categoryId,query){
  const source=(Array.isArray(sermons)?sermons:[]).filter(x=>!categoryId||String(x.category_id)===String(categoryId));
  const q=nh7NormalizeSermonSearchV530(query);
  if(!q)return source;
  const tokens=[...new Set(q.split(' ').filter(Boolean))];
  return source
    .map((item,index)=>{
      const titles=[item.title_fa,item.title_en,item.title_hr].map(nh7NormalizeSermonSearchV530).filter(Boolean);
      let score=0;
      for(const t of titles){
        if(t===q)score=Math.max(score,1000);
        else if(t.startsWith(q))score=Math.max(score,900);
        else if(t.includes(q))score=Math.max(score,800);
        else if(tokens.length&&tokens.every(token=>t.includes(token)))score=Math.max(score,700+tokens.length);
        else if(tokens.length===1&&t.includes(tokens[0]))score=Math.max(score,600);
      }
      return {item,index,score};
    })
    .filter(x=>x.score>0)
    .sort((a,b)=>b.score-a.score||a.index-b.index)
    .map(x=>x.item);
}
function nh7MountAudioEnhancementsV446(){
  const run=()=>{
    try{window.NH7_AUDIO_LIST_DETAIL_PATCH?.()}catch(e){}
    try{window.NH7_SERMON_SOCIAL_PATCH?.()}catch(e){}
  };
  requestAnimationFrame(run);
  setTimeout(run,80);
  setTimeout(run,260);
}

async function audio(params={}){
  const routeViewTicketWave6=routeTicketWave6();
  if(window.NH7PublicSermonsV581&&await window.NH7PublicSermonsV581.render({params,language:state.lang,view,check:()=>routeCheckWave6(routeViewTicketWave6),navigate}))return;routeCheckWave6(routeViewTicketWave6);
  if(!await nh7RequireSchoolAccessV223(tr('audio')))return;routeCheckWave6(routeViewTicketWave6);
  let categories=[],sermons=[];
  const cached=nh7ReadAudioCatalogCacheV446();
  const fetchFresh=()=>Promise.all([
    nh7TimedCloudFetchV470('sermon_categories?select=id,name_fa,name_en,name_hr,sort_order&is_active=eq.true&order=sort_order.asc,name_fa.asc',{method:'GET'},5000),
    nh7TimedCloudFetchV470('sermons?select=id,category_id,title_fa,title_en,title_hr,description_fa,description_en,description_hr,duration_seconds,duration_minutes,audio_url,youtube_url,cover_url,sort_order,published_at&is_published=eq.true&order=sort_order.asc,published_at.desc',{method:'GET'},5000)
  ]);
  if(cached){
    categories=cached.categories;sermons=cached.sermons;
    fetchFresh().then(([freshCategories,freshSermons])=>nh7ApplyFreshAudioCatalogV535(freshCategories,freshSermons))
      .catch(e=>console.warn('Audio catalog background refresh failed',e));
  }else{
    try{
      [categories,sermons]=await fetchFresh();
      nh7WriteAudioCatalogCacheV446(categories,sermons);
    }catch(e){
      console.warn('Dynamic sermons unavailable; using bundled audio list',e);
    }
  }
  if(Array.isArray(sermons)&&sermons.length){
    const catId=params.cat||'';
    const filtered=nh7FilterSermonsV530(sermons,catId,params.q||'');
    window.__sermonMap=nh7BuildSermonMapV535(categories,sermons);
    if(params.open){const x=sermons.find(v=>String(v.id)===String(params.open));if(x){await window.NH7_AUDIO_CLASSIC_V400?.playItem(window.__sermonMap[String(x.id)]);routeCheckWave6(routeViewTicketWave6)}navigate('audio',{cat:catId,q:params.q||''},true);return}
    const list=filtered.length?`<div class="sermon-list">${filtered.map(x=>{const title=x['title_'+state.lang]||x.title_fa||x.title_en;let progress={};try{progress=JSON.parse(localStorage.getItem(sermonProgressKey(x.id))||'{}')}catch(e){}const duration=sermonDurationLabel(x)||formatAudioTime(progress.duration||0);return `<article class="sermon-card" data-sermon-card="${html(x.id)}"><div class="sermon-card-main">${x.cover_url?`<img src="${html(x.cover_url)}" alt="">`:'<span class="sermon-placeholder">🎙</span>'}<div class="sermon-card-copy"><strong>${html(title)}</strong><small>${duration?`${tr('duration')}: ${localText(duration)} · `:''}${x.youtube_url?'YouTube · ':''}${x.audio_url?'MP3':''}</small><div class="sermon-card-actions">${x.audio_url?`<button class="primary-btn compact-player-btn" data-sermon-play="${html(x.id)}">▶ ${progress.time>5?tr('continueListening'):tr('listenAudio')}</button><button class="secondary-btn compact-player-btn" data-offline-download="${html(x.audio_url)}" data-offline-title="${html(title)}">${state.lang==='fa'?'دانلود برای آفلاین':state.lang==='hr'?'Preuzmi offline':'Download offline'}</button>`:''}<button class="secondary-btn compact-player-btn" data-sermon-note="${html(x.id)}">📝 ${tr('sermonNoteButton')}</button></div></div></div><div class="inline-sermon-player hidden" data-inline-player="${html(x.id)}"><div class="inline-player-controls"><button class="player-round" data-inline-back aria-label="${html(tr('back15'))}">↶15</button><button class="player-main" data-inline-play aria-label="${html(tr('playPause'))}">▶</button><button class="player-round" data-inline-forward aria-label="${html(tr('forward30'))}">30↷</button><select data-inline-speed aria-label="${tr('playbackSpeed')}"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div><div class="inline-player-timeline"><span data-inline-now>0:00</span><input data-inline-seek aria-label="${html(tr('playbackPosition'))}" type="range" min="0" max="1000" value="0"><span data-inline-total>${duration||'0:00'}</span></div></div></article>`}).join('')}</div>`:`<p class="muted">${tr('noSermons')}</p>`;
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('sermons'),`<input id="sermonSearch" placeholder="${tr('sermonSearch')}" value="${html(params.q||'')}"><div class="tabs"><button class="tab ${!catId?'active':''}" data-go="audio">${tr('allCategories')}</button>${(categories||[]).map(c=>`<button class="tab ${String(catId)===String(c.id)?'active':''}" data-go="audio" data-params='${html(JSON.stringify({cat:c.id}))}'>${html(c['name_'+state.lang]||c.name_fa||c.name_en)}</button>`).join('')}</div>${list}`);
    try{window.NH7_AUDIO_LIBRARY_V500_PATCH?.()}catch(e){console.warn('Audio Library v500 mount',e)}
    const sermonSearchEl=$('#sermonSearch');
    const runSermonSearch=e=>navigate('audio',{cat:catId,q:e.target.value},true);
    sermonSearchEl?.addEventListener('input',runSermonSearch);
    sermonSearchEl?.addEventListener('change',runSermonSearch);
    bindInlineSermonControls();updateInlineSermonPlayers();nh7MountAudioEnhancementsV446();return;
  }
  const d=await jfetch('data/audio/messages.json');
  if(params.cat){
    const c=d.categories.find(x=>x.id===params.cat),items=c?.items||[],topic=pick(c?.title)||tr('audio');
    window.__sermonMap=Object.fromEntries(items.map(it=>{const id='bundled-'+String(it.id||simpleHash(it.src||it.title||''));return[id,{id,audio_url:it.src||'',title_fa:it.title?.fa||it.title?.en||'Audio',title_en:it.title?.en||it.title?.fa||'Audio',title_hr:it.title?.hr||it.title?.en||'Audio',analytics_type:'sermon',analytics_id:String(it.id||id),analytics_topic:topic,analytics_source_group:String(c?.id||''),analytics_language:state.lang}]}));
    const list=items.length?`<div class="sermon-list">${items.map(it=>{const id='bundled-'+String(it.id||simpleHash(it.src||it.title||'')),title=pick(it.title)||it.title||tr('playAudio');let progress={};try{progress=JSON.parse(localStorage.getItem(sermonProgressKey(id))||'{}')}catch(e){}const duration=formatAudioTime(progress.duration||0);return`<article class="sermon-card" data-sermon-card="${html(id)}"><div class="sermon-card-main"><span class="sermon-placeholder">🎧</span><div class="sermon-card-copy"><strong>${html(title)}</strong><small>${duration!=='0:00'?`${tr('duration')}: ${localText(duration)} · `:''}MP3</small><div class="sermon-card-actions"><button class="primary-btn compact-player-btn" data-sermon-play="${html(id)}">▶ ${progress.time>5?tr('continueListening'):tr('listenAudio')}</button><button class="secondary-btn compact-player-btn" data-offline-download="${html(it.src||'')}" data-offline-title="${html(title)}">${state.lang==='fa'?'دانلود برای آفلاین':state.lang==='hr'?'Preuzmi offline':'Download offline'}</button></div></div></div><div class="inline-sermon-player hidden" data-inline-player="${html(id)}"><div class="inline-player-controls"><button class="player-round" data-inline-back aria-label="${html(tr('back15'))}">↶15</button><button class="player-main" data-inline-play aria-label="${html(tr('playPause'))}">▶</button><button class="player-round" data-inline-forward aria-label="${html(tr('forward30'))}">30↷</button><select data-inline-speed aria-label="${tr('playbackSpeed')}"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div><div class="inline-player-timeline"><span data-inline-now>0:00</span><input data-inline-seek aria-label="${html(tr('playbackPosition'))}" type="range" min="0" max="1000" value="0"><span data-inline-total>${duration}</span></div></div></article>`}).join('')}</div>`:`<p class="muted">${tr('noAudio')}</p>`;
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(topic,list);bindInlineSermonControls();updateInlineSermonPlayers();nh7MountAudioEnhancementsV446();return
  }
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('audio'),`<div class="grid">${d.categories.map(c=>tile('audio','🎧',pick(c.title),`${tr('all')}: ${localNum((c.items||[]).length)}`,{cat:c.id})).join('')}</div>`);
}

function audioBibleTitle(row){return row?.['name_'+state.lang]||row?.name_en||row?.name_fa||row?.code||''}
function audioBibleChapterTitle(row){
  const n=Number(row?.chapter_number||0);
  if(row?.['title_'+state.lang])return row['title_'+state.lang];
  return `${tr('chapter')} ${localNum(n)}`;
}
async function audioBible(params={}){
  const routeViewTicketWave6=routeTicketWave6();
  // Audio Bible is regular Bible content; do not require School approval.
  let books=[],chapters=[];
  try{
    [books,chapters]=await Promise.all([
      cloudFetch('audio_bible_books_v220?select=*&is_active=eq.true&order=book_order.asc',{method:'GET',cache:'no-store'}),
      cloudFetch('audio_bible_chapters_v220?select=*&is_published=eq.true&language=eq.'+encodeURIComponent(state.lang)+'&order=book_code.asc,chapter_number.asc',{method:'GET',cache:'no-store'})
    ]);
  }catch(e){
    console.warn('Audio Bible load failed',e);
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('audioBible'),`<p class="muted">${html(tr('noChapterAudio'))}</p>`);
    return;
  }
  books=Array.isArray(books)?books:[]; chapters=Array.isArray(chapters)?chapters:[];
  const testament=String(params.testament||'');
  const bookCode=String(params.book||'');
  if(!testament){
    const oldCount=chapters.filter(c=>books.find(b=>b.book_code===c.book_code)?.testament==='old').length;
    const newCount=chapters.filter(c=>books.find(b=>b.book_code===c.book_code)?.testament==='new').length;
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=`<div class="nh7-step-back"><button class="secondary-btn" data-go="bible">‹ ${html(tr('back'))}</button></div>`+card(tr('audioBible'),`<p class="muted">${html(tr('audioBibleIntro'))}</p><div class="grid">${tile('audioBible','📜',tr('oldTestament'),`${tr('uploadedChapters')}: ${localNum(oldCount)}`,{testament:'old'})}${tile('audioBible','✝',tr('newTestament'),`${tr('uploadedChapters')}: ${localNum(newCount)}`,{testament:'new'})}</div>`);
    return;
  }
  const testamentBooks=books.filter(b=>String(b.testament)===testament);
  if(!bookCode){
    const cards=testamentBooks.map(b=>{
      const count=chapters.filter(c=>String(c.book_code)===String(b.book_code)).length;
      return tile('audioBible','📘',audioBibleTitle(b),`${tr('uploadedChapters')}: ${localNum(count)} / ${localNum(b.chapter_count||0)}`,{testament,book:b.book_code});
    }).join('');
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=`<div class="nh7-step-back"><button class="secondary-btn" data-go="audioBible">‹ ${html(tr('back'))}</button></div>`+card(testament==='old'?tr('oldTestament'):tr('newTestament'),`<p class="muted">${html(tr('audioBibleIntro'))}</p><div class="grid">${cards}</div>`);
    return;
  }
  const book=books.find(b=>String(b.book_code)===bookCode);
  const rows=chapters.filter(c=>String(c.book_code)===bookCode).sort((a,b)=>Number(a.chapter_number)-Number(b.chapter_number));
  window.__audioBibleMap=Object.fromEntries(rows.map(r=>['bible-'+String(r.id),{id:'bible-'+String(r.id),title_fa:`${book?.name_fa||''} — باب ${r.chapter_number}`,title_en:`${book?.name_en||''} — Chapter ${r.chapter_number}`,title_hr:`${book?.name_hr||''} — Poglavlje ${r.chapter_number}`,audio_url:r.audio_url,duration_seconds:r.duration_seconds||0,cover_url:r.cover_url||'',analytics_type:'audio_bible',analytics_id:String(r.id),analytics_topic:audioBibleTitle(book),analytics_source_group:String(book?.book_code||''),analytics_language:r.language||state.lang,book_code:String(book?.book_code||'')}]));
  const list=rows.length?`<div class="sermon-list">${rows.map(r=>{
    const id='bible-'+String(r.id),title=audioBibleChapterTitle(r),duration=formatAudioTime(r.duration_seconds||0),progress=(()=>{try{return JSON.parse(localStorage.getItem(sermonProgressKey(id))||'{}')}catch(e){return{}}})();
    return `<article class="sermon-card" data-sermon-card="${html(id)}"><div class="sermon-card-main"><span class="sermon-placeholder">🔊</span><div class="sermon-card-copy"><strong>${html(title)}</strong><small>${duration?`${tr('duration')}: ${duration}`:''}</small><div class="sermon-card-actions"><button class="primary-btn compact-player-btn" data-sermon-play="${html(id)}">▶ ${progress.time>5?tr('continueListening'):tr('playAudio')}</button><button class="secondary-btn compact-player-btn" data-offline-download="${html(r.audio_url)}" data-offline-title="${html(audioBibleTitle(book)+' '+title)}">${tr('downloadOffline')}</button></div></div></div><div class="inline-sermon-player hidden" data-inline-player="${html(id)}"><div class="inline-player-controls"><button class="player-round" data-inline-back aria-label="${html(tr('back15'))}">↶15</button><button class="player-main" data-inline-play aria-label="${html(tr('playPause'))}">▶</button><button class="player-round" data-inline-forward aria-label="${html(tr('forward30'))}">30↷</button><select data-inline-speed aria-label="${tr('playbackSpeed')}"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div><div class="inline-player-timeline"><span data-inline-now>0:00</span><input data-inline-seek aria-label="${html(tr('playbackPosition'))}" type="range" min="0" max="1000" value="0"><span data-inline-total>${duration||'0:00'}</span></div></div></article>`;
  }).join('')}</div>`:`<p class="muted">${html(tr('noChapterAudio'))}</p>`;
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=`<div class="nh7-step-back"><button class="secondary-btn" data-go="audioBible" data-params='${html(JSON.stringify({testament}))}'>‹ ${html(tr('bookList'))}</button></div>`+card(audioBibleTitle(book)||tr('audioBible'),`<p class="muted">${html(testament==='old'?tr('oldTestament'):tr('newTestament'))}</p>${list}`);
  window.__sermonMap=Object.assign(window.__sermonMap||{},window.__audioBibleMap||{});bindInlineSermonControls();updateInlineSermonPlayers();
}

async function salvation(){
  const routeViewTicketWave6=routeTicketWave6();
  const d=await jfetch('data/salvation/need_salvation.json');
  const sections=(d.sections||[]).filter(s=>s.id!=='new_birth_videos');
  const introText = state.lang==='fa'
    ? 'برای مطالعه هر بخش، روی عنوان آن بزنید.'
    : state.lang==='hr'
      ? 'Za čitanje svakog dijela dodirnite njegov naslov.'
      : 'Tap each title to open its content.';
  const sectionButtons = sections.map((s,i)=>`
    <button class="list-btn accordion-toggle" data-salvation-toggle="salvation-section-${i}">
      <strong>${html(pick(s.title))}</strong>
      <small>${state.lang==='fa'?'برای باز کردن کلیک کنید':state.lang==='hr'?'Dodirnite za otvaranje':'Tap to open'}</small>
    </button>
    <div id="salvation-section-${i}" class="accordion-panel hidden">
      <p>${html(pick(s.content))}</p>
    </div>`).join('');
  const videoList = `<div class="list">${NEW_BIRTH_VIDEOS.map((url,i)=>`<a class="list-btn link-card" href="${html(url)}" target="_blank" rel="noopener"><strong>${tr('part')} ${localNum(i+1)}: ${state.lang==='fa'?'تولد تازه':state.lang==='hr'?'Novo rođenje':'New Birth'}</strong><small>YouTube</small></a>`).join('')}</div>`;
  const videosAccordion = `
    <button class="list-btn accordion-toggle" data-salvation-toggle="salvation-videos">
      <strong>${tr('videos')}</strong>
      <small>${state.lang==='fa'?'نمایش ویدیوها':state.lang==='hr'?'Prikaži video lekcije':'Show videos'}</small>
    </button>
    <div id="salvation-videos" class="accordion-panel hidden">${videoList}</div>`;
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('salvation'), `<p class="muted">${introText}</p><div class="list">${sectionButtons}${videosAccordion}</div>`);
  bindDynamic();
}
async function about(){
  const routeViewTicketWave6=routeTicketWave6();
  const d=await jfetch('data/church/about.json');
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('about'), `<h3>${tr('churchIntro')}</h3><p>${html(d.intro?.[state.lang]||'')}</p><h3>${tr('ourVision')}</h3><p>${html(d.vision?.[state.lang]||'')}</p><h3>${tr('ourBeliefs')}</h3><p>${html(d.beliefs?.[state.lang]||'')}</p><div class="button-row"><a class="secondary-btn" href="https://www.bible.com/organizations/da6136d1-04cd-4243-a52b-f9ba7f32ec79?utm_source=yvapp&utm_medium=share&utm_content=partner-page" target="_blank" rel="noopener">${tr('youversion')}</a></div>`);
}
async function meetings(params={}){
  const ticket=routeTicketWave6();
  routeCheckWave6(ticket);
  if(window.NH7ConnectBatch3B)return window.NH7ConnectBatch3B.render(view,params,(name,args,signal)=>cloudFetch('rpc/'+name,{method:'POST',body:JSON.stringify(args),cache:'no-store',signal}));
  view.innerHTML=card(tr('meetings'),`<p>${tr('notConfigured')}</p>`);
}

let nh7LibraryTab=sessionStorage.getItem('nh7_library_tab')||'public';
let nh7LibraryCatalog=[];
function libraryText(row,key){return row?.[key+'_'+state.lang]||row?.[key+'_en']||row?.[key+'_fa']||row?.[key+'_hr']||''}
function librarySize(bytes){bytes=Number(bytes||0);if(bytes<1024*1024)return Math.max(1,Math.round(bytes/1024))+' KB';return (bytes/1024/1024).toFixed(1)+' MB'}
async function loadLibraryCatalog(force=false){
  const bundle=await window.NH7LibrarySecurityV125?.catalog(force);
  nh7LibraryCatalog=Array.isArray(bundle?.items)?bundle.items:[];
  return nh7LibraryCatalog;
}
window.addEventListener('nh7-library-security',event=>{
  const changed=JSON.stringify(nh7LibraryCatalog)!==JSON.stringify(event.detail.bundle.items);
  nh7LibraryCatalog=event.detail.bundle.items;
  const allowed=new Set(nh7LibraryCatalog.map(row=>String(row.id)));
  document.querySelectorAll('[data-library-open]').forEach(button=>{if(!allowed.has(button.dataset.libraryOpen)||button.closest('.library-user-card')?.dataset.libraryAudience!==nh7LibraryCatalog.find(row=>String(row.id)===button.dataset.libraryOpen)?.audience)button.closest('.library-user-card')?.remove()});
  if(changed&&event.detail.reason==='verified'&&state.route==='library'){
    const root=document.querySelector('#view .library-user-tabs')?.closest('.card'),grid=root?.querySelector('[data-nh7-original-library-grid]')||root?.querySelector('.library-user-grid');
    if(grid){root.querySelectorAll('.library-user-card').forEach(card=>card.remove());grid.innerHTML=nh7LibraryCatalog.filter(x=>x.audience===nh7LibraryTab&&(x.resource_type||'library')==='library').map(x=>libraryUserCardV224(x,false)).join('');bindDynamic();}
  }
  if(nh7LibraryViewerItemV125&&(!allowed.has(nh7LibraryViewerItemV125)||(nh7LibraryViewerPublicV125&&nh7LibraryCatalog.find(row=>String(row.id)===nh7LibraryViewerItemV125)?.audience!=='public')))nh7ClosePdfViewerV223();
  nh7RefreshLibraryOfflineControlsV125();
});
let nh7LibraryBlobUrlV224='',nh7LibraryViewerItemV125='',nh7LibraryViewerPublicV125=false;
function nh7ClosePdfViewerV223(){nh7LibraryViewerItemV125='';nh7LibraryViewerPublicV125=false;if(nh7LibraryBlobUrlV224){URL.revokeObjectURL(nh7LibraryBlobUrlV224);nh7LibraryBlobUrlV224=''}document.getElementById('nh7PdfViewerV223')?.remove();document.body.classList.remove('nh7-modal-open')}
function nh7PdfErrorTextV223(err){
  const raw=String(err?.code||err?.message||err||'').trim(),key=raw.toLowerCase();
  if(key.includes('library_offline_unavailable'))return l223('برای باز کردن آفلاین، یک بار آنلاین شوید و این فایل عمومی را دانلود کنید.','Go online and download this public file once before opening it offline.','Povežite se i jednom preuzmite ovu javnu datoteku prije otvaranja offline.');
  if(key.includes('library_online_required'))return l223('این فایل به تأیید آنلاین نیاز دارد.','This file requires online authorization.','Ova datoteka zahtijeva mrežnu autorizaciju.');
  if(key.includes('school_approval_required'))return tr('schoolContentGate');
  if(key.includes('invalid_code')||key.includes('code_invalid')||key.includes('expired')||key.includes('max_uses'))return tr('invalidAccessCode');
  if(key.includes('item_not_found')||key.includes('not_found'))return l223('این فایل پیدا نشد یا دیگر منتشر نشده است.','This file was not found or is no longer published.','Datoteka nije pronađena ili više nije objavljena.');
  if(key.includes('storage')||key.includes('signed_url')||key.includes('no signed url'))return l223('لینک امن فایل ساخته نشد. چند لحظه بعد دوباره تلاش کنید.','The secure file link could not be created. Please try again shortly.','Sigurna poveznica nije stvorena. Pokušajte ponovno.');
  if(key.includes('failed to fetch')||key.includes('network'))return l223('ارتباط اینترنتی برقرار نشد. پنجره را ببندید و دوباره تلاش کنید.','The network connection failed. Close this window and try again.','Mrežna veza nije uspjela. Zatvorite prozor i pokušajte ponovno.');
  return raw||l223('فایل باز نشد. پنجره را ببندید و دوباره تلاش کنید.','The file could not be opened. Close this window and try again.','Datoteka se nije mogla otvoriti.');
}
function nh7ShowPdfViewerV223(title=''){
  nh7ClosePdfViewerV223();const modal=document.createElement('div');modal.id='nh7PdfViewerV223';modal.className='nh7-pdf-viewer-modal';modal.innerHTML=`<div class="nh7-pdf-viewer-dialog"><div class="nh7-pdf-viewer-head"><strong>${html(title||tr('library'))}</strong><div><a class="secondary-btn hidden" id="nh7PdfExternalV223" target="_blank" rel="noopener">${html(tr('openExternal'))}</a><button class="icon-btn" type="button" data-pdf-close aria-label="${html(tr('close'))}">×</button></div></div><div class="nh7-pdf-loading" id="nh7PdfLoadingV223"><div class="spinner"></div><p>${html(tr('securePdfLoading'))}</p></div><iframe class="hidden" id="nh7PdfFrameV223" title="${html(tr('document'))}"></iframe><div class="nh7-docx-reader hidden" id="nh7DocxReaderV224"></div></div>`;document.body.appendChild(modal);document.body.classList.add('nh7-modal-open');modal.querySelectorAll('[data-pdf-close]').forEach(b=>b.onclick=nh7ClosePdfViewerV223);modal.onclick=e=>{if(e.target===modal)nh7ClosePdfViewerV223()};return modal;
}
async function openLibraryPdf(item){
  if(nh7LibraryTextV125(item))return window.NH7_OPEN_BOOK?.(item.id);
  if(!item)return;if(!await nh7RequireSchoolAccessV223(tr('library')))return;
  const owner=window.NH7LibrarySecurityV125?.uid();
  const code='';
  const title=libraryText(item,'title')||item.file_name||'Document',modal=nh7ShowPdfViewerV223(title);
  nh7LibraryViewerItemV125=String(item.id);nh7LibraryViewerPublicV125=item.audience==='public';
  try{
    let local='',d;
    if(!navigator.onLine){
      await window.NH7LibrarySecurityV125?.catalog();
      const row=nh7LibraryCatalog.find(row=>String(row.id)===String(item.id));
      if(row?.audience!=='public'||owner!==window.NH7LibrarySecurityV125?.uid())throw new Error('library_online_required');
      const path=window.NH7LibrarySecurityV125?.publicFile(item.id);
      local=path?await window.NH7OfflineV325?.localPlayable(path):'';
      if(!local)throw new Error('library_offline_unavailable');
      if(owner!==window.NH7LibrarySecurityV125?.uid()||!window.NH7LibrarySecurityV125?.fileAllowed(path)||!modal.isConnected)return;
      d={mime_type:row.mime_type,file_name:row.file_name};
    }else d=await nh7LibrarySignedFileV125(item);

    if(owner!==window.NH7LibrarySecurityV125?.uid()||!modal.isConnected)return;
    if(!local&&!d?.signed_url)throw new Error(d?.error||'No signed URL');
    if(item.audience==='ministers')sessionStorage.setItem('nh7_minister_library_code',JSON.stringify({code,at:Date.now()}));
    trackAppSection('library:'+item.audience+':open');nh7TrackContentV223((item.resource_type||'library')==='apocrypha'?'apocrypha':'library_pdf',String(item.id),title);
    const external=modal.querySelector('#nh7PdfExternalV223'),loading=modal.querySelector('#nh7PdfLoadingV223'),mime=String(d.mime_type||item.mime_type||'application/pdf').toLowerCase();external.href=local||d.signed_url;external.classList.remove('hidden');
    if(local&&!mime.includes('wordprocessingml')&&!/\.docx$/i.test(d.file_name||item.file_name||'')){modal.querySelector('#nh7PdfFrameV223').src=local+'#toolbar=1&navpanes=0&view=FitH';modal.querySelector('#nh7PdfFrameV223').classList.remove('hidden');loading?.classList.add('hidden');return;}
    const response=await fetch(local||d.signed_url,{cache:'no-store'});if(!response.ok)throw new Error('Document download failed: '+response.status);
    const blob=await response.blob();
    if(owner!==window.NH7LibrarySecurityV125?.uid()||!modal.isConnected)return;
    if(mime.includes('wordprocessingml')||/\.docx$/i.test(d.file_name||item.file_name||'')){
      if(!window.mammoth)throw new Error(l223('نمایش Word هنوز بارگذاری نشده است؛ دوباره تلاش کنید.','Word reader is not loaded yet. Please retry.','Čitač Worda nije učitan. Pokušajte ponovno.'));
      const reader=modal.querySelector('#nh7DocxReaderV224'),result=await window.mammoth.convertToHtml({arrayBuffer:await blob.arrayBuffer()});reader.innerHTML=`<article class="nh7-docx-page"><h1>${html(title)}</h1>${result.value}</article>`;reader.classList.remove('hidden');
    }else{
      nh7LibraryBlobUrlV224=URL.createObjectURL(blob);const frame=modal.querySelector('#nh7PdfFrameV223');frame.src=nh7LibraryBlobUrlV224+'#toolbar=1&navpanes=0&view=FitH';frame.classList.remove('hidden');
    }
    loading?.classList.add('hidden');
  }catch(e){
    if(item.audience==='ministers')sessionStorage.removeItem('nh7_minister_library_code');
    const loading=modal.querySelector('#nh7PdfLoadingV223');if(loading)loading.innerHTML=`<div class="notice"><strong>${html(item.audience==='ministers'?tr('invalidAccessCode'):tr('library'))}</strong><p>${html(nh7PdfErrorTextV223(e))}</p><button class="secondary-btn" type="button" data-pdf-close>${html(tr('close'))}</button></div>`;modal.querySelectorAll('[data-pdf-close]').forEach(b=>b.onclick=nh7ClosePdfViewerV223);
  }
}

// Capabilities come from the verified catalog / authorized file proof, never pseudo paths.
function nh7LibraryTextV125(item){return item?.reader_mode==='text';}
function nh7LibraryDownloadableV125(item){return !nh7LibraryTextV125(item)&&(item?.reader_mode==='pdf'||item?.reader_mode==='file'||!!window.NH7LibrarySecurityV125?.publicFile(item?.id));}
// Public offline UI uses only UID/catalog/file proofs, never a filename or URL guess.
async function nh7LibrarySignedFileV125(item){
  const security=window.NH7LibrarySecurityV125,owner=security?.uid(),bundle=await security?.catalog();
  const current=bundle?.items.find(row=>String(row.id)===String(item.id));
  if(!navigator.onLine||!owner||owner!==security?.uid()||!current||nh7LibraryTextV125(current))throw new Error('library_online_required');
  const data=await invokeEdgeFunction('nh7-library-access',{item_id:item.id,code:'',device_id:deviceId(),user_email:currentUserEmail()||''});
  if(owner!==security?.uid())throw new Error('library_online_required');
  return data;
}
async function nh7RefreshLibraryOfflineControlsV125(){
  for(const button of document.querySelectorAll('[data-library-offline]')){
    if(button.disabled)continue;
    const id=button.dataset.libraryOffline,owner=window.NH7LibrarySecurityV125?.uid(),row=nh7LibraryCatalog.find(row=>String(row.id)===id);
    if(!owner||row?.audience!=='public'){button.remove();continue;}
    const text=nh7LibraryTextV125(row),path=text?null:window.NH7LibrarySecurityV125?.publicFile(id),status=text?{cached:await window.NH7LibraryReaderCacheV125?.ready(id)}:path?await window.NH7OfflineV325?.status(path):null;
    if(!button.isConnected||button.disabled||owner!==window.NH7LibrarySecurityV125?.uid())continue;
    if(!text)button.dataset.offlineDownload=path||'';else button.removeAttribute('data-offline-download');button.dataset.offlineCached=status?.cached?'1':'0';
    button.textContent=status?.cached?l223('آفلاین آماده ✓','Offline ready ✓','Offline spremno ✓'):text?l223('مطالعه و آماده‌سازی آفلاین','Read and prepare offline','Čitaj i pripremi offline'):l223('دانلود برای آفلاین','Download offline','Preuzmi offline');
  }
}
async function nh7DownloadPublicLibraryV125(button){
  if(button.disabled)return;button.disabled=true;
  const id=button.dataset.libraryOffline,owner=window.NH7LibrarySecurityV125?.uid();
  try{
    const bundle=await window.NH7LibrarySecurityV125?.catalog(),item=bundle?.items.find(row=>String(row.id)===id&&row.audience==='public');
    if(!owner||owner!==window.NH7LibrarySecurityV125?.uid()||!item)throw new Error('library_online_required');
    if(nh7LibraryTextV125(item)){await window.NH7_OPEN_BOOK?.(id);return;}
    if(!nh7LibraryDownloadableV125(item))throw new Error('library_online_required');
    const path=window.NH7LibrarySecurityV125.publicFile(id),status=path?await window.NH7OfflineV325?.status(path,true):null;
    if(status?.cached){if(confirm(l223('این فایل از حافظه آفلاین پاک شود؟','Remove this offline download?','Ukloniti ovu offline datoteku?')))await window.NH7OfflineV325.remove(path);}
    else{
      if(!navigator.onLine)throw new Error('library_offline_unavailable');
      const data=await nh7LibrarySignedFileV125(item);
      if(!data?.signed_url||owner!==window.NH7LibrarySecurityV125?.uid()||!window.NH7LibrarySecurityV125?.fileAllowed(data.signed_url))throw new Error('library_online_required');
      await window.NH7OfflineV325.download(data.signed_url,libraryText(item,'title')||item.file_name,button);
    }
  }catch(error){alert(nh7PdfErrorTextV223(error));}
  finally{button.disabled=false;nh7RefreshLibraryOfflineControlsV125();}
}

function libraryUserCardV224(x,isApocrypha=false){const mime=String(x.mime_type||'application/pdf'),label=nh7LibraryTextV125(x)?l223('متن','Text','Tekst'):mime.includes('wordprocessingml')||/\.docx$/i.test(x.file_name||'')?'DOCX':'PDF';return `<article class="library-user-card" data-library-audience="${html(x.audience||'')}"><div class="library-user-icon">${label}</div><span class="library-audience ${html(x.audience)}">${x.audience==='ministers'?'🔒 '+tr('ministersLibrary'):'🌍 '+tr('publicLibrary')}</span><h3>${html(libraryText(x,'title')||x.file_name||label)}</h3><p>${html(libraryText(x,'description')||'')}</p>${nh7LibraryTextV125(x)?'':`<small class="muted">${html(x.file_name||'')} · ${librarySize(x.file_size)}</small>`}<div class="button-row"><button class="primary-btn" data-library-open="${html(x.id)}">${x.audience==='ministers'?'🔐':'📖'} ${html(nh7LibraryTextV125(x)?l223('مطالعه','Read','Čitaj'):isApocrypha?l223('باز کردن','Open','Otvori'):tr('openPdf'))}</button>${x.audience==='public'&&(nh7LibraryTextV125(x)||nh7LibraryDownloadableV125(x))?`<button type="button" class="secondary-btn" data-library-offline="${html(x.id)}" ${nh7LibraryTextV125(x)?'':`data-offline-download="${html(window.NH7LibrarySecurityV125?.publicFile(x.id)||'')}"`} data-offline-title="${html(libraryText(x,'title')||x.file_name||'')}">${html(nh7LibraryTextV125(x)?l223('مطالعه و آماده‌سازی آفلاین','Read and prepare offline','Čitaj i pripremi offline'):l223('دانلود برای آفلاین','Download offline','Preuzmi offline'))}</button>`:''}</div>${nh7LibraryDownloadableV125(x)?`<p class="muted small">${tr('pdfExpires')}</p>`:''}</article>`}

async function library(params={}){
  const routeViewTicketWave6=routeTicketWave6();
  if(!await nh7RequireSchoolAccessV223(tr('library')))return;routeCheckWave6(routeViewTicketWave6);
  nh7LibraryTab=params.tab||nh7LibraryTab||'public';sessionStorage.setItem('nh7_library_tab',nh7LibraryTab);
  await loadLibraryCatalog(nh7LibraryTab==='ministers');
  const rows=nh7LibraryCatalog.filter(x=>x.audience===nh7LibraryTab&&(x.resource_type||'library')==='library');
  const title=nh7LibraryTab==='ministers'?tr('ministersLibrary'):tr('publicLibrary');
  const cards=rows.map(x=>libraryUserCardV224(x,false)).join('');
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('library'),`<div class="library-user-tabs"><button class="${nh7LibraryTab==='public'?'primary-btn':'secondary-btn'}" data-library-tab="public">${tr('publicLibrary')}</button><button class="${nh7LibraryTab==='ministers'?'primary-btn':'secondary-btn'}" data-library-tab="ministers">🔒 ${tr('ministersLibrary')}</button></div>${nh7LibraryTab==='ministers'?`<div class="library-lock-note">${tr('protectedLibrary')}</div>`:''}<h2>${title}</h2><div class="library-user-grid">${cards||`<p class="muted">${tr('libraryEmpty')}</p>`}</div>`);
}


// Public magazine starter catalog. These six reviewed originals are byte-identical
// to the church website assets. No credentials, protected library or extra Storage copies.
const NH7_MAGAZINE_ORIGIN='https://omideno7church.com', NH7_MAGAZINE_CACHE='nh7-public-magazines-v582';
const magazineIssuesV582=Object.freeze([
 ['2027-01','fa',731155,15,'6e01afe6742e9204a61b7cccfa936e1d54e946b0fcdd490437afb671ac680f6a','در او رشد کن','2edfcb2e2fb6f16c2ae1145733aaac8b2399dcedfeb38f6eb651e3caa121f790'],
 ['2027-01','en',967823,15,'ae0a05bf33d67f63fafb0cb8a85c3f66b28303e9b9598184d7041c9e746dd465','Grow in Him','1f8c9fb5c989819721517edaa9e14ef623db94d0cdbf9cac1e37f353570c82ac'],
 ['2027-01','hr',837809,15,'e805cbc142f58354fb7dc9b547871c91b6a82b2464832ab84360773e56612ed6','Rasti u Njemu','d37870ee77b36bf52beac376c4cd935b5dcead9a6844afcb4b3ca54b6de120e4'],
 ['2026-12','fa',4249444,14,'705d96e3c56bf905c415eb4002fd2e99f1bd6468d7a337ab7a2b9a77e25523fc','از جلال به جلال','29c3b4ac1d225ba589609e1037c14c9e372303e21e345394ab837c944d8925d2'],
 ['2026-12','en',3556396,14,'b7e418e647a93030bca078fdb29a17599c2162c59d062e9f9da0ffb2169d0f51','From Glory to Glory','220a9714536045bc9ee58480e3f87b6bc8128a2ffd39f2ba2581b0eb8c1375e4'],
 ['2026-12','hr',2739140,14,'beefc10fd084d4f55ce6d1bc6b46f0ebc7f51d3ffd5a4956c85dc120831e4366','Iz slave u slavu','907e86ac1ffc177b37f3632a33506d3a1f8bc73d474aba2272c782b36803bed2']
].map(([month,language,bytes,pages,sha,title,cover_sha])=>Object.freeze({month,language,bytes,pages,sha,title,cover_sha,legacy:true})));
let magazineBlobV582='',magazineAbortV582=null,magazineReconnectV582=null;
function closeMagazineReaderV582(){
 if(magazineReconnectV582){window.removeEventListener('online',magazineReconnectV582);magazineReconnectV582=null}
 if(magazineBlobV582){URL.revokeObjectURL(magazineBlobV582);magazineBlobV582=''}
 if(magazineAbortV582){magazineAbortV582.abort();magazineAbortV582=null}
}
const magazineAdmittedV582=new WeakSet();
function magazineStarterV582(row){return row.legacy===true&&magazineIssuesV582.some(x=>['month','language','bytes','pages','sha','cover_sha'].every(field=>x[field]===row[field]))}
function magazineAssetV582(row,file='magazine.pdf'){
 if((!magazineIssuesV582.includes(row)&&!magazineAdmittedV582.has(row))||!['magazine.pdf','cover.webp'].includes(file))throw Error('unknown_magazine');
 const base=NH7_MAGAZINE_ORIGIN+'/assets/magazines/'+row.month+'/'+row.language+'/';
 if(row.legacy){if(!magazineStarterV582(row))throw Error('invalid_legacy_magazine');return base+file}
 return base+row.sha+'/'+(file==='cover.webp'?'cover-'+row.cover_sha+'.webp':file);
}
function magazineKeyV582(row){return new Request(new URL('/__nh7_public_magazine_cache/'+row.sha,location.origin).href)}
async function magazineVerifiedV582(bytes,row){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==row.bytes||bytes.byteLength>20*1024*1024||
    new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-'||!crypto.subtle)return false;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 return digest===row.sha;
}
async function magazineCachedV582(row){
 if(!('caches' in window)||!magazineStarterV582(row))return null;
 try{const c=await caches.open(NH7_MAGAZINE_CACHE),res=await c.match(magazineKeyV582(row));
  if(!res)return null;const b=await res.arrayBuffer();if(await magazineVerifiedV582(b,row))return b;
  await c.delete(magazineKeyV582(row));return null}catch{return null}
}
async function magazineFetchV582(row,signal){
 // A bounded stream avoids accepting an oversized or changed response under an approved URL.
 const res=await fetch(magazineAssetV582(row),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal,cache:'no-store'});
 if(!res.ok||!/^application\/pdf(?:;|$)/i.test(res.headers.get('content-type')||'')||!res.body)throw Error('magazine_response');
 const len=res.headers.get('content-length');if(len!==null&&Number(len)!==row.bytes)throw Error('magazine_length');
 const reader=res.body.getReader(),out=new Uint8Array(row.bytes);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>out.length)throw Error('magazine_overflow');out.set(value,offset);offset+=value.length}}
 finally{try{await reader.cancel()}catch{}}
 if(offset!==out.length||!(await magazineVerifiedV582(out.buffer,row)))throw Error('magazine_checksum');
 return out.buffer;
}
async function magazineSaveV582(row,signal){
 if(!('caches' in window)||!magazineStarterV582(row))throw Error('offline_unavailable');
 const old=await magazineCachedV582(row);if(old)return old;
 const bytes=await magazineFetchV582(row,signal);if(signal.aborted)throw new DOMException('Aborted','AbortError');
 // Fixed starter inventory totals under 14MB; one immutable checksum key per exact file.
 // Future dynamic inventory needs an independent bounded LRU before activation.
 const c=await caches.open(NH7_MAGAZINE_CACHE);await c.put(magazineKeyV582(row),new Response(bytes,{headers:{'Content-Type':'application/pdf'}}));
 return bytes;
}
// Dynamic public PDF downloads use a separate metadata/data pair. No access to
// private caches, no automatic eviction, no database open at startup.
const NH7_MAGAZINE_DB='nh7-public-magazine-downloads-v582',NH7_MAGAZINE_MAX_ITEMS=8,NH7_MAGAZINE_MAX_BYTES=40*1024*1024;
function magazineDynamicRowV582(r){
 return !!r&&typeof r==='object'&&Object.keys(r).sort().join(',')==='bytes,cover_sha,language,legacy,month,pages,sha,title'
  &&r.legacy===false&&['fa','en','hr'].includes(r.language)&&typeof r.month==='string'&&/^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$/.test(r.month)
  &&typeof r.sha==='string'&&/^[0-9a-f]{64}$/.test(r.sha)&&typeof r.cover_sha==='string'&&/^[0-9a-f]{64}$/.test(r.cover_sha)
  &&typeof r.title==='string'&&r.title.trim()&&[...r.title.trim()].length<=160&&!/[\u0000-\u001f\u007f]/.test(r.title)
  &&Number.isInteger(r.bytes)&&r.bytes>=10&&r.bytes<=20*1024*1024&&Number.isInteger(r.pages)&&r.pages>=1&&r.pages<=300;
}
function magazineDynamicKeyV582(r){
 if(!magazineDynamicRowV582(r))throw Error('invalid_magazine_download');
 return r.month+'/'+r.language+'/'+r.sha;
}
function magazineDynamicMetaV582(m){
 return !!m&&Object.keys(m).sort().join(',')==='key,row'&&magazineDynamicRowV582(m.row)&&m.key===magazineDynamicKeyV582(m.row);
}
function magazineDynamicDBV582(){
 return new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(Error('offline_unavailable'));return}
  const req=indexedDB.open(NH7_MAGAZINE_DB,1);let settled=false;
  req.onupgradeneeded=()=>{req.result.createObjectStore('meta',{keyPath:'key'});req.result.createObjectStore('pdf')};
  req.onerror=()=>{settled=true;reject(req.error)};
  req.onblocked=()=>{settled=true;reject(Error('offline_unavailable'))};
  req.onsuccess=()=>{const db=req.result;if(settled){db.close();return}db.onversionchange=()=>db.close();resolve(db)};
 });
}
async function magazineDynamicTxnV582(mode,action,signal){
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 const db=await magazineDynamicDBV582();
 try{return await new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Aborted','AbortError'));return}
  let tx,result,failure;
  try{tx=db.transaction(['meta','pdf'],mode)}catch(e){reject(e);return}
  const abort=()=>{failure=new DOMException('Aborted','AbortError');try{tx.abort()}catch(_){}};
  const cleanup=()=>signal?.removeEventListener('abort',abort);
  tx.oncomplete=()=>{cleanup();resolve(result)};
  tx.onabort=()=>{cleanup();reject(failure||tx.error||Error('offline_transaction'))};
  signal?.addEventListener('abort',abort,{once:true});
  const fail=e=>{failure=e;try{tx.abort()}catch(_){}};
  const run=fn=>{try{fn()}catch(e){fail(e)}};
  run(()=>action(tx.objectStore('meta'),tx.objectStore('pdf'),v=>{result=v},run));
 })}finally{db.close()}
}
function magazineDynamicInventoryV582(store,run,visit){
 const req=store.getAll(undefined,NH7_MAGAZINE_MAX_ITEMS+1);
 req.onsuccess=()=>run(()=>{
  const rows=req.result;
  if(rows.length>NH7_MAGAZINE_MAX_ITEMS||!rows.every(magazineDynamicMetaV582)||rows.reduce((n,m)=>n+m.row.bytes,0)>NH7_MAGAZINE_MAX_BYTES)throw Error('invalid_magazine_inventory');
  visit(rows);
 });
}
async function magazineDynamicListV582(language){
 if(!['fa','en','hr'].includes(language))throw Error('invalid_magazine_language');
 return magazineDynamicTxnV582('readonly',(meta,pdf,set,run)=>magazineDynamicInventoryV582(meta,run,rows=>set(rows.filter(m=>m.row.language===language).map(m=>m.row).sort((a,b)=>b.month.localeCompare(a.month)||a.sha.localeCompare(b.sha)))));
}
async function magazineDynamicReadV582(row){
 const key=magazineDynamicKeyV582(row);
 const bytes=await magazineDynamicTxnV582('readonly',(meta,pdf,set,run)=>{
  const req=meta.get(key);
  req.onsuccess=()=>run(()=>{
   if(!req.result){set(null);return}
   if(!magazineDynamicMetaV582(req.result)||req.result.row.bytes!==row.bytes)throw Error('invalid_magazine_download');
   const data=pdf.get(key);data.onsuccess=()=>set(data.result||null);
  });
 });
 return bytes&&await magazineVerifiedV582(bytes,row)?bytes:null;
}
function magazineDynamicCapacityV582(rows,row){
 const rest=rows.filter(m=>m.key!==magazineDynamicKeyV582(row));
 if(rest.length>=NH7_MAGAZINE_MAX_ITEMS||rest.reduce((n,m)=>n+m.row.bytes,0)+row.bytes>NH7_MAGAZINE_MAX_BYTES)throw Error('magazine_capacity');
}
async function magazineDynamicPutV582(row,bytes,signal){
 // Only a row admitted by the validated online catalog can create a download.
 if(!magazineAdmittedV582.has(row)||!magazineDynamicRowV582(row)||!await magazineVerifiedV582(bytes,row))throw Error('invalid_magazine_download');
 const key=magazineDynamicKeyV582(row);
 return magazineDynamicTxnV582('readwrite',(meta,pdf,set,run)=>magazineDynamicInventoryV582(meta,run,rows=>{
  magazineDynamicCapacityV582(rows,row);
  meta.put({key,row});pdf.put(bytes,key);set(true);
 }),signal);
}
async function magazineDynamicRemoveV582(row){
 const key=magazineDynamicKeyV582(row);
 return magazineDynamicTxnV582('readwrite',(meta,pdf,set)=>{meta.delete(key);pdf.delete(key);set(true)});
}
async function magazineSavedRowsV582(language){
 let rows=[],error=false;
 try{rows=await magazineDynamicListV582(language)}catch(_){error=true}
 try{if('caches' in window&&await caches.has(NH7_MAGAZINE_CACHE)){
  const c=await caches.open(NH7_MAGAZINE_CACHE),keys=new Set((await c.keys()).map(k=>k.url));
  rows.push(...magazineIssuesV582.filter(r=>r.language===language&&keys.has(magazineKeyV582(r).url)));
 }}catch(_){error=true}
 return {rows:rows.sort((a,b)=>b.month.localeCompare(a.month)||a.sha.localeCompare(b.sha)),error};
}
const magazineSavedKeyV582=r=>r.legacy?'legacy/'+r.month+'/'+r.language+'/'+r.sha:magazineDynamicKeyV582(r);
async function magazineReadAnyV582(row){return row.legacy?magazineCachedV582(row):magazineDynamicReadV582(row)}
async function magazineSaveAnyV582(row,signal){
 if(row.legacy)return magazineSaveV582(row,signal);
 if(!magazineAdmittedV582.has(row))throw Error('invalid_magazine_download');
 const cached=await magazineDynamicReadV582(row);if(cached)return cached;
 // Reject known-full storage before a costly PDF transfer; the final writable
 // transaction still checks quota atomically against concurrent saves.
 await magazineDynamicTxnV582('readonly',(meta,pdf,set,run)=>magazineDynamicInventoryV582(meta,run,rows=>{magazineDynamicCapacityV582(rows,row);set(true)}),signal);
 const bytes=await magazineFetchV582(row,signal);
 await magazineDynamicPutV582(row,bytes,signal);return bytes;
}
async function magazineRemoveAnyV582(row){
 if(row.legacy){const c=await caches.open(NH7_MAGAZINE_CACHE);return c.delete(magazineKeyV582(row))}
 return magazineDynamicRemoveV582(row);
}
function magazineStyleV582(){
 if(document.getElementById('nh7MagazineStyleV582'))return;
 const el=document.createElement('style');el.id='nh7MagazineStyleV582';el.textContent=`
 .nh7-magazine582{display:grid;gap:14px;min-width:0}.nh7-magazine-hero582{padding:clamp(16px,4vw,27px);border:1px solid var(--line);border-radius:24px;background:linear-gradient(145deg,color-mix(in srgb,var(--brand,#135c87) 15%,var(--card,#fff)),var(--card,#fff));color:var(--ink)}.nh7-magazine-hero582 h2{margin:8px 0;font-size:clamp(1.35rem,3vw,2rem)}.nh7-magazine-hero582 p{margin:0;line-height:1.75;color:var(--muted)}.nh7-magazine-kicker582{font-size:.77rem;font-weight:800;color:var(--brand)}.nh7-magazine-grid582{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:14px}.nh7-magazine-card582{overflow:hidden;min-width:0;display:grid;grid-template-columns:minmax(88px,38%) minmax(0,1fr);gap:14px;align-items:start;padding:14px;border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink)}.nh7-magazine-cover582{width:100%;aspect-ratio:3/4;object-fit:contain;background:color-mix(in srgb,var(--brand,#135c87) 10%,var(--card,#fff));border-radius:12px}.nh7-magazine-local-card582{grid-template-columns:1fr}.nh7-magazine-nav582{display:flex;flex-wrap:wrap;gap:8px}.nh7-magazine-nav582 button{min-height:44px}.nh7-magazine-copy582{min-width:0;display:grid;gap:10px;overflow-wrap:anywhere}.nh7-magazine-copy582 h3{margin:0;line-height:1.5}.nh7-magazine-copy582 p{margin:0;color:var(--muted);font-size:.86rem}.nh7-magazine-copy582 button,.nh7-magazine-reader582 button,.nh7-magazine-reader582 a{min-height:44px}.nh7-magazine-reader582 [hidden]{display:none!important}.nh7-magazine-reader582{min-width:0;display:grid;gap:12px}.nh7-magazine-reader582 iframe{border:1px solid var(--line);border-radius:12px;width:100%;height:clamp(320px,67dvh,1000px);background:#fff}.nh7-magazine-reader-head582{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.nh7-magazine-reader582 [role=status]{line-height:1.65;margin:0}.nh7-magazine-reader582 a{display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
 `;document.head.appendChild(el)
}
function magazineMonthV582(row){
 const d=new Date(row.month+'-01T12:00:00Z');return new Intl.DateTimeFormat({fa:'fa-IR',en:'en-GB',hr:'hr-HR'}[row.language]+'-u-ca-gregory',{month:'long',year:'numeric',timeZone:'UTC'}).format(d)
}
function magazineMetaV582(row){return magazineMonthV582(row)+' · '+localNum(row.pages)+' '+l223('صفحه','pages','stranica')+' · '+localNum((row.bytes/1048576).toFixed(1))+' '+l223('مگابایت','MB','MB')}
async function magazinesV582(params={}){
 magazineStyleV582();const ticket=routeTicketWave6(true),language=state.lang;
 const live=()=>{try{routeCheckWave6(ticket);return true}catch{return false}};
 const validMonth=x=>typeof x==='string'&&/^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$/.test(x);
 const month=validMonth(params.issue)?params.issue:null,before=!month&&validMonth(params.before)?params.before:null;
 const explicitLocal=params.saved===true,local=explicitLocal||navigator.onLine===false;
 const savedLabel=l223('نسخه‌های ذخیره‌شده','Saved downloads','Spremljena izdanja');
 const allLabel=l223('همهٔ مجلات','All magazines','Svi časopisi');
 const button=(label,p={},cls='secondary-btn',attr='')=>`<button type="button" class="${cls}" data-go="magazines" data-params='${html(JSON.stringify(p))}' ${attr}>${html(label)}</button>`;
 if(!explicitLocal){magazineReconnectV582=()=>{if(live())navigate('magazines',params,true)};window.addEventListener('online',magazineReconnectV582)}
 let rows=[],next=null,localError=false;
 if(local){
  const saved=await magazineSavedRowsV582(language);if(!live())return;rows=saved.rows;localError=saved.error;
 }else try{
  const catalog=await window.NH7PublicMagazinesV582.catalog(language,{before,month});
  if(!live())return;
  if(catalog===null)rows=magazineIssuesV582.filter(x=>x.language===language&&(!before||x.month<before));
  else {rows=catalog.items.map(x=>{const r=Object.freeze({...x});if(r.legacy&&!magazineStarterV582(r))throw Error('unapproved_legacy');return r});for(const r of rows)magazineAdmittedV582.add(r);next=catalog.next}
 }catch(_){if(!live())return;view.innerHTML=`<section class="card" data-magazine-unavailable582><h2>${html(tr('magazines'))}</h2><p role="status">${html(l223('فهرست مجلات اکنون در دسترس نیست. دوباره تلاش کنید.','The magazine catalog is unavailable. Try again.','Katalog časopisa nije dostupan. Pokušajte ponovno.'))}</p>${button(l223('تلاش دوباره','Try again','Pokušaj ponovno'),{issue:month,before},'primary-btn')}${button(savedLabel,{saved:true},'secondary-btn','data-magazine-downloads582')}</section>`;return}
 // Local metadata is never admitted to the online public catalog or used for a network URL.
 const row=local?(typeof params.download==='string'?rows.find(r=>magazineSavedKeyV582(r)===params.download):month?rows.find(r=>r.month===month):null):month?rows.find(x=>x.month===month):null;
 if(!row){
  const nav=local?button(allLabel,{},'secondary-btn','data-magazine-online582'):button(savedLabel,{saved:true},'secondary-btn','data-magazine-downloads582');
  const subtitle=local?l223('فقط نسخه‌هایی که روی این دستگاه ذخیره کرده‌اید. نسخه‌های قدیمی ممکن است دیگر آنلاین منتشر نباشند.','Copies saved on this device only. Older copies may no longer be published online.','Samo izdanja spremljena na ovom uređaju. Starija izdanja možda više nisu objavljena.'):l223('هر ماه، مجلهٔ کلیسا را با طراحی و صفحات اصلی بخوانید؛ بدون نیاز به ثبت‌نام.','Read the church magazine in its original design and pages, without an account.','Čitajte crkveni časopis u izvornom dizajnu i formatu, bez računa.');
  view.innerHTML=`<section class="nh7-magazine582" ${local?'data-magazine-saved582':'data-magazine-lang582'}="${html(language)}"><header class="nh7-magazine-hero582"><span class="nh7-magazine-kicker582">${html(l223('امید نو ۷ · خواندن رایگان','NEW HOPE 7 · FREE READING','NEW HOPE 7 · BESPLATNO ČITANJE'))}</span><h2>${html(local?savedLabel:tr('magazines'))}</h2><p>${html(subtitle)}</p></header><nav class="nh7-magazine-nav582">${nav}</nav><div class="nh7-magazine-grid582">${rows.map(r=>`<article class="nh7-magazine-card582${local?' nh7-magazine-local-card582':''}" data-magazine-issue582="${r.month}">${local?'':`<img class="nh7-magazine-cover582" src="${html(magazineAssetV582(r,'cover.webp'))}" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="">`}<div class="nh7-magazine-copy582"><h3>${html(r.title)}</h3><p>${html(magazineMetaV582(r)+(local?' · '+r.sha.slice(0,12):''))}</p>${button(l223('مطالعهٔ مجله','Read magazine','Čitaj časopis'),local?{saved:true,download:magazineSavedKeyV582(r)}:{issue:r.month},'primary-btn')}</div></article>`).join('')}</div>${localError?'<p role="status">'+html(l223('بعضی نسخه‌های ذخیره‌شده در دسترس نیستند.','Some saved copies are unavailable.','Neka spremljena izdanja nisu dostupna.'))+'</p>':''}${!rows.length?'<p role="status">'+html(local?l223('نسخه‌ای برای این زبان ذخیره نشده است.','No saved copies in this language.','Nema spremljenih izdanja na ovom jeziku.'):l223('شماره‌ای در این زبان یافت نشد.','No issues found in this language.','Nema brojeva na ovom jeziku.'))+'</p>':''}${next?button(l223('شماره‌های قدیمی‌تر','Older issues','Stariji brojevi'),{before:next}):''}${!local&&(before||month)?button(allLabel):''}</section>`;return;
 }
 const source=local?'':magazineAssetV582(row);
 view.innerHTML=`<section class="card nh7-magazine-reader582" data-magazine-reader582="${row.month}" data-magazine-language582="${row.language}"><header><h2>${html(row.title)}</h2><p class="muted">${html(magazineMetaV582(row)+(local?' · '+row.sha.slice(0,12):''))}</p></header><div class="nh7-magazine-reader-head582">${button(local?savedLabel:allLabel,local?{saved:true}:{})}${local?'':button(savedLabel,{saved:true},'secondary-btn','data-magazine-downloads582')}<button type="button" class="primary-btn" data-magazine-save582 hidden>${html(l223('ذخیره برای آفلاین','Save offline','Spremi za offline'))}</button><button type="button" class="secondary-btn" data-magazine-remove582 hidden>${html(l223('حذف نسخهٔ آفلاین','Remove offline copy','Ukloni offline kopiju'))}</button>${local?'':`<a class="secondary-btn" href="${html(source)}" rel="noopener noreferrer" target="_blank">${html(l223('باز کردن PDF اصلی در مرورگر','Open original PDF in browser','Otvori izvorni PDF u pregledniku'))}</a>`}</div><p role="status" class="muted"></p><div data-magazine-frame582></div></section>`;
 const host=view.querySelector('[data-magazine-reader582]'),status=host.querySelector('[role=status]'),frameHost=host.querySelector('[data-magazine-frame582]'),save=host.querySelector('[data-magazine-save582]'),remove=host.querySelector('[data-magazine-remove582]');
 const active=()=>live()&&host.isConnected;
 const canSave=()=>!local&&navigator.onLine!==false;
 const display=(bytes)=>{if(!active())return;if(magazineBlobV582)URL.revokeObjectURL(magazineBlobV582);magazineBlobV582=bytes?URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})):'';
  frameHost.replaceChildren();
  if(bytes||canSave()){const frame=document.createElement('iframe');frame.title=row.title;frame.referrerPolicy='no-referrer';frame.src=magazineBlobV582||source;frameHost.append(frame)}
  save.hidden=!!bytes||!canSave();remove.hidden=!bytes&&!local;
  status.textContent=bytes?l223('نسخهٔ اصلی بررسی‌شده، برای مطالعهٔ آفلاین ذخیره است.','Verified original saved for offline reading.','Provjereni izvornik spremljen za offline čitanje.'):canSave()?l223('برای بزرگ‌نمایی و ورق زدن، از نمایشگر PDF یا دکمهٔ باز کردن فایل اصلی استفاده کنید.','Use the PDF viewer or open the original for zoom and page navigation.','Koristite PDF preglednik ili otvorite izvornik za zumiranje i stranice.'):l223('نسخهٔ ذخیره‌شده در دسترس نیست یا آسیب دیده است.','The saved copy is unavailable or damaged.','Spremljeno izdanje nije dostupno ili je oštećeno.')};
 let cached=null;try{cached=await magazineReadAnyV582(row)}catch(_){}
 if(!active())return;display(cached);
 save.onclick=async()=>{if(!active()||save.disabled||save.hidden||!canSave())return;save.disabled=true;const c=new AbortController();magazineAbortV582=c;status.textContent=l223('در حال بررسی و دریافت فایل اصلی…','Verifying and downloading the original…','Provjera i preuzimanje izvornika…');
  const timeout=setTimeout(()=>c.abort(),45000);
  try{const bytes=await magazineSaveAnyV582(row,c.signal);if(active())display(bytes)}catch(e){if(active())status.textContent=e.message==='magazine_capacity'?l223('فضای دانلود مجلات پر است. ابتدا یک نسخهٔ ذخیره‌شده را حذف کنید.','Magazine download limit reached. Remove a saved copy first.','Dosegnuto je ograničenje preuzimanja. Prvo uklonite spremljeno izdanje.'):l223('ذخیرهٔ آفلاین ممکن نشد. فایل اصلی را در مرورگر باز کنید یا دوباره تلاش کنید.','Offline save unavailable. Open the original in your browser or try again.','Offline spremanje nije dostupno. Otvorite izvornik u pregledniku ili pokušajte ponovno.')}
  finally{clearTimeout(timeout);if(magazineAbortV582===c)magazineAbortV582=null;if(active())save.disabled=false}};
 remove.onclick=async()=>{if(!active()||remove.disabled||remove.hidden)return;remove.disabled=true;try{await magazineRemoveAnyV582(row);if(active()){display(null);remove.hidden=true;status.textContent=l223('نسخهٔ آفلاین حذف شد.','Offline copy removed.','Offline kopija uklonjena.')}}catch{if(active())status.textContent=l223('حذف انجام نشد.','Could not remove.','Uklanjanje nije uspjelo.')}finally{if(active())remove.disabled=false}};
}

async function more(){
  const destinations=[['audio','🎧'],['magazines','📰'],['testimonies','✨'],['prayerRequest','🙏'],['meetings','☎'],['salvation','✝'],['soulWinning','🌾'],['qna','❓'],['account','🔐'],['about','ℹ'],['settings','⚙']];
  view.innerHTML=`<div class="grid" data-more-navigation456>${destinations.map(([route,icon])=>tile(route,icon,tr(route))).join('')}</div>`;
  mountMoreReviewV469(view.querySelector('[data-more-navigation456]'),{language:state.lang});
}

async function fetchMyQuestionsCloud(){
  const profile=getKnownUserProfile();
  const email=String(currentUserEmail()||profile.email||'').trim().toLowerCase();
  try{
    const rows=await cloudRpc('nh7_my_questions_v220',{p_email:email||null,p_device_id:deviceId()});
    return Array.isArray(rows)?rows:[];
  }catch(e){
    console.warn('My Q&A sync failed',e);
    try{
      const filters=[];
      if(email)filters.push(`author_email.eq.${encodeURIComponent(email)}`);
      filters.push(`device_id.eq.${encodeURIComponent(deviceId())}`);
      return await cloudFetch(`qa_questions?select=id,question_text,answer_text,status,language,created_at,answered_at&or=(${filters.join(',')})&order=created_at.desc&limit=100`,{method:'GET',cache:'no-store'});
    }catch(_){return []}
  }
}
function mergeMyQuestionState(localRows,cloudRows){
  const map=new Map();
  for(const q of (localRows||[])){
    const key=normalizeQuestionText(q.question||q.question_text);
    if(key)map.set(key,Object.assign({},q));
  }
  for(const q of (cloudRows||[])){
    const key=normalizeQuestionText(q.question_text||q.question);
    if(!key)continue;
    const prev=map.get(key)||{};
    map.set(key,Object.assign({},prev,{
      id:q.id||prev.id,
      question:q.question_text||q.question||prev.question,
      status:(String(q.answer_text||q.answer||'').trim()?'answered':String(q.status||prev.status||'pending')).toLowerCase(),
      answer:q.answer_text||q.answer||'',
      answeredAt:q.answered_at||prev.answeredAt||null,
      createdAt:q.created_at||prev.createdAt||new Date().toISOString()
    }));
  }
  const out=[...map.values()].sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
  localStorage.setItem('nh7_my_questions',JSON.stringify(out));
  return out;
}
const NH7_QNA_PUBLIC_CACHE_V470='nh7_qna_public_cache_v470';
function nh7ReadQnaPublicCacheV470(){
  try{
    const d=JSON.parse(localStorage.getItem(window.NH7Batch3A?.publicQuestionKey()||NH7_QNA_PUBLIC_CACHE_V470)||'null');
    return d&&Array.isArray(d.items)?d.items:[];
  }catch(e){return[]}
}
function nh7WriteQnaPublicCacheV470(items){
  try{if(Array.isArray(items))localStorage.setItem(window.NH7Batch3A?.publicQuestionKey()||NH7_QNA_PUBLIC_CACHE_V470,JSON.stringify({items,at:Date.now()}))}catch(e){}
}
function nh7MergeOwnQuestionsV470(local,ownCloud){
  const map=new Map();
  const keyFor=q=>String(q.client_question_id||q.id||'')||('q:'+normalizeQuestionText(q.question||q.question_text||''));
  (Array.isArray(local)?local:[]).forEach(q=>map.set(keyFor(q),q));
  (Array.isArray(ownCloud)?ownCloud:[]).forEach(row=>{
    const key=keyFor(row),old=map.get(key)||(Array.isArray(local)?local:[]).find(q=>normalizeQuestionText(q.question)===normalizeQuestionText(row.question_text))||{};
    map.set(key,{...old,id:row.client_question_id||old.id||row.id,client_question_id:row.client_question_id||old.client_question_id||'',cloud_id:row.id,question:row.question_text,status:String(row.answer_text||'').trim()?'answered':(row.status||'pending'),answer:row.answer_text||'',createdAt:row.created_at||old.createdAt,answeredAt:row.answered_at||null,updatedAt:row.updated_at||null});
  });
  const out=Array.from(map.values()).filter(q=>q&&q.question).sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
  try{window.NH7Batch3A.saveQuestions(out)}catch(e){}
  return out;
}
async function qna(opts={}){
  const routeViewTicketWave6=routeTicketWave6();
  let local=[];try{local=window.NH7Batch3A.questions()}catch(e){local=[]}
  local=Array.isArray(local)?local:[];
  let answered=nh7ReadQnaPublicCacheV470();
  const publicHtml3A=items=>items&&items.length?`<div class="list">${items.map((q,i)=>`<button class="list-btn qna-answer-toggle" data-qna-answer="pubq-${i}"><strong>${html(q.question_text)}</strong><small>${tapText}</small></button><div id="pubq-${i}" class="accordion-panel hidden"><p><strong>${tr('answer')}:</strong> ${html(q.answer_text||'')}</p></div>`).join('')}</div>`:`<p class="muted">${tr('noQuestions')}</p>`;

  if(!opts.cacheOnly){
    const qnaEpochV470=nh7NavigationEpochV456;
    const sync=Promise.allSettled([
      nh7TimedCloudRpcV470('nh7_my_questions_v220',{p_device_id:deviceId()},5000),
      nh7TimedCloudFetchV470('qa_questions?select=id,question_text,answer_text,language,answered_at&status=eq.answered&order=answered_at.desc&limit=50',{method:'GET'},5000)
    ]);
    const applyResults=results=>{
      try{routeCheckWave6(routeViewTicketWave6)}catch{return}
      const ownResult=results?.[0],publicResult=results?.[1];
      if(ownResult?.status==='fulfilled'){
        const own=Array.isArray(ownResult.value)?ownResult.value:(ownResult.value?[ownResult.value]:[]);
        let latest=[];try{latest=window.NH7Batch3A.questions()}catch(e){}
        local=window.NH7Batch3A.filterQuestions(nh7MergeOwnQuestionsV470(Array.isArray(latest)?latest:local,own));
      }else if(ownResult?.reason){console.warn('My Q&A cloud sync failed',ownResult.reason)}
      if(publicResult?.status==='fulfilled'&&Array.isArray(publicResult.value)){
        answered=publicResult.value;nh7WriteQnaPublicCacheV470(answered);
      }else if(publicResult?.reason){console.warn('Q&A load failed',publicResult.reason)}
    };
    if(local.length||answered.length){
      sync.then(results=>{
        applyResults(results);
        if(qnaEpochV470!==nh7NavigationEpochV456||state.route!=='qna')return;
        const draft=$('#qaQuestion')?.value||'';
        const interacting=!!draft||!!view.querySelector('.qna-section .accordion-panel:not(.hidden)');
        if(!interacting)qna({cacheOnly:true,draft}).then(()=>bindDynamic()).catch(()=>{});
        else if(results?.[1]?.status==='fulfilled'){const panel=$('#publicAnswersPanel');if(panel){panel.innerHTML=publicHtml3A(answered);bindDynamic()}}
      }).catch(()=>{});
    }else{
      const results=await sync;
      applyResults(results);
    }
  }else{
    try{local=window.NH7Batch3A.questions()}catch(e){local=[]}
    local=Array.isArray(local)?local:[];
    answered=nh7ReadQnaPublicCacheV470();
  }

  const my=window.NH7Batch3A.filterQuestions(local).filter(q=>q&&q.question).sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
  const tapText=state.lang==='fa'?'برای دیدن پاسخ کلیک کنید':state.lang==='hr'?'Dodirnite za prikaz odgovora':'Tap to view answer';
  const openText=state.lang==='fa'?'برای باز کردن کلیک کنید':state.lang==='hr'?'Dodirnite za otvaranje':'Tap to open';
  const myHtml=my.length?`<div class="list">${my.slice().reverse().map((q,i)=>{const done=String(q.answer||'').trim().length>0||q.status==='answered';return `<button class="list-btn qna-answer-toggle" data-qna-answer="myq-${i}"><strong>${html(q.question)}</strong><small>${done?tr('answered'):tr('waitingAnswer')} • ${tapText}</small></button><div id="myq-${i}" class="accordion-panel hidden">${authSession()?.user?.id?`<button type="button" class="danger-btn" data-qa-delete3a="${html(q.cloud_id||q.id)}">${html(l223('حذف پرسش من','Delete my question','Izbriši moje pitanje'))}</button>`:''}${done?`<p><strong>${tr('answer')}:</strong> ${html(q.answer)}</p>`:`<p class="muted">${tr('waitingAnswer')}</p>`}</div>`}).join('')}</div>`:`<p class="muted">${tr('noQuestions')}</p>`;
  const answeredHtml=publicHtml3A(answered);
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('qna'),`<p class="muted">${tr('anonymousNote')}</p><div class="notice"><p>${tr('qnaWaitNotice')}</p><p>${tr('askQuestionOnce')}</p></div><h3>${tr('askQuestion')}</h3><textarea id="qaQuestion" placeholder="${tr('questionText')}" required>${html(opts.draft||'')}</textarea><button class="primary-btn" id="submitQa">${tr('submitQuestion')}</button><div class="qna-section"><button class="secondary-btn wide-btn" data-qna-toggle="myQuestionsPanel">${tr('myQuestions')} <span>${openText}</span></button><div id="myQuestionsPanel" class="accordion-panel hidden">${myHtml}</div></div><div class="qna-section"><button class="secondary-btn wide-btn" data-qna-toggle="publicAnswersPanel">${tr('publicAnswers')} <span>${openText}</span></button><div id="publicAnswersPanel" class="accordion-panel hidden">${answeredHtml}</div></div>`);
  window.NH7Batch3A.bindQuestions(view,{current:()=>{try{routeCheckWave6(routeViewTicketWave6);return true}catch{return false}},rpc:cloudRpc,refresh:()=>qna({cacheOnly:true}).then(bindDynamic)});
  $('#submitQa').onclick=async()=>{
    const question=($('#qaQuestion').value||'').trim();if(!question){alert(tr('requiredField'));return}
    const norm=normalizeQuestionText(question),duplicateLocal=my.some(q=>normalizeQuestionText(q.question)===norm),duplicatePublic=(answered||[]).some(q=>normalizeQuestionText(q.question_text)===norm);
    if(duplicateLocal||duplicatePublic){alert(tr('alreadyAsked'));return}
    const id=(globalThis.crypto?.randomUUID?.()||('q-'+Date.now()+'-'+Math.random().toString(16).slice(2))),item={id,client_question_id:id,question,status:'pending',answer:'',createdAt:new Date().toISOString()};
    const arr=[...my,item];window.NH7Batch3A.saveQuestions(arr);
    await nh7WithTimeoutV470(saveQuestionCloud(item),5000).catch(console.warn);try{routeCheckWave6(routeViewTicketWave6)}catch{return}alert(tr('questionSent'));render('qna',{},true);
  };
}
async function myDocumentsV510(){
  const email=String(authEmail()||'').trim().toLowerCase();
  if(!authSession()?.user?.id||!email)return[];
  try{
    const q='school_certificates?select=id,certificate_number,certificate_type,language,title_fa,title_en,title_hr,status,issue_date,approved_at,created_at,public_token,preview_url&user_email=eq.'+encodeURIComponent(email)+'&order=created_at.desc&limit=100';
    const rows=await cloudFetch(q,{method:'GET'});
    return Array.isArray(rows)?rows:[];
  }catch(e){console.warn('[NH7 documents archive v510]',e);return[]}
}
function myDocumentsHtmlV510(rows){
  const L=(fa,en,hr)=>state.lang==='fa'?fa:state.lang==='hr'?hr:en;
  if(!rows.length)return `<section class="nh7-my-documents-v510"><h3>📜 ${L('مدارک من','My documents','Moji dokumenti')}</h3><p class="muted">${L('هنوز مدرکی برای این حساب صادر نشده است.','No document has been issued to this account yet.','Za ovaj račun još nije izdan dokument.')}</p></section>`;
  return `<section class="nh7-my-documents-v510"><h3>📜 ${L('مدارک من','My documents','Moji dokumenti')}</h3><p class="muted">${L('مدارک صادرشده در حساب شما بایگانی می‌شوند و هر زمان می‌توانید آن‌ها را باز، نمایش یا به صورت PDF ثابت دانلود کنید.','Issued documents stay in your account archive. You can open, show, or download a flattened PDF at any time.','Izdani dokumenti ostaju u arhivi računa. Možete ih otvoriti, pokazati ili preuzeti kao zaključani PDF.')}</p><div class="list">${rows.map(r=>{const title=r['title_'+state.lang]||r.title_en||r.title_fa||r.title_hr||r.certificate_type||L('مدرک','Document','Dokument'),url=r.public_token?new URL('certificate.html?token='+encodeURIComponent(r.public_token)+'&v=510',location.href).href:(r.preview_url||''),date=r.issue_date||r.approved_at||r.created_at||'',revoked=String(r.status||'').toLowerCase()==='revoked',statusLabel=({issued:L('صادرشده','Issued','Izdano'),approved:L('تأییدشده','Approved','Odobreno'),revoked:L('لغوشده','Revoked','Poništeno'),expired:L('منقضی‌شده','Expired','Isteklo')})[String(r.status||'').toLowerCase()]||L('وضعیت نامشخص','Status unavailable','Status nije dostupan');return `<article class="list-btn nh7-my-document-v510 ${revoked?'revoked':''}"><div><strong>${html(title)}</strong><small>${html(r.certificate_number||'')} · ${html(String(date).slice(0,10))} · ${html(statusLabel)}</small></div>${url?`<div class="button-row"><a class="secondary-btn" href="${html(url)}" target="_blank" rel="noopener">👁 ${L('باز کردن / نمایش','Open / show','Otvori / prikaži')}</a><a class="primary-btn" href="${html(url+(url.includes('?')?'&':'?')+'download=1')}" target="_blank" rel="noopener">⬇ PDF</a></div>`:''}</article>`}).join('')}</div></section>`;
}
async function account(){
  const routeViewTicketWave6=routeTicketWave6();
  const session=authSession();
  if(isAccountLoggedIn()){
    if(window.NH7CommunityV502?.resumePending?.())return;
    const profile=getKnownUserProfile(); const email=authEmail()||profile.email||'',documents=[];
    routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('account'), `<section id="nh7MyAccess3A"><h3>${tr('myAccess')}</h3><div class="notice"><p><strong>${tr('name')}:</strong> ${html(profile.name||session?.user?.user_metadata?.full_name||'-')}</p><p><strong>${tr('email')}:</strong> ${html(email)}</p></div>${myDocumentsHtmlV510(documents)}<div id="nh7DocumentsEntry3A"></div></section><section class="nh7-account-management3a" aria-label="${html(l223('مدیریت حساب','Account management','Upravljanje računom'))}"><h3>${html(l223('مدیریت حساب','Account management','Upravljanje računom'))}</h3><button class="danger-btn" id="logoutAccountBtn">${tr('logoutAccount')}</button></section>`);
    $('#logoutAccountBtn')?.addEventListener('click',logoutAccount);
    const archiveMessage=view.querySelector('.nh7-my-documents-v510 p');if(archiveMessage)archiveMessage.textContent=l223('در حال بارگذاری مدارک…','Loading documents…','Učitavanje dokumenata…');
    void myDocumentsV510().then(rows=>{try{routeCheckWave6(routeViewTicketWave6);const node=view.querySelector('.nh7-my-documents-v510');if(node)node.outerHTML=myDocumentsHtmlV510(rows)}catch{}});return;
  }
  routeCheckWave6(routeViewTicketWave6);view.innerHTML=card(tr('account'), `<p class="muted">${tr('signedOut')}</p><p>${tr('signInHint')}</p><input id="accountEmail" type="email" autocomplete="email" placeholder="${tr('email')}"><div class="password-wrap"><input id="accountPassword" type="password" autocomplete="current-password" placeholder="${tr('password')}"><button type="button" class="password-eye" data-toggle-password="accountPassword">👁</button></div><button class="primary-btn wide-btn" id="signInBtn">${tr('signIn')}</button><button class="link-button" id="forgotPasswordToggle">${tr('forgotPassword')}</button><div id="forgotPasswordPanel" class="hidden"><input id="resetEmail" type="email" placeholder="${tr('email')}"><button class="secondary-btn" id="resetPasswordBtn">${tr('resetPassword')}</button><p id="resetMsg" class="muted"></p></div>`);
  $('#signInBtn')?.addEventListener('click',signInAccount);
  $('#forgotPasswordToggle')?.addEventListener('click',()=>$('#forgotPasswordPanel')?.classList.toggle('hidden'));
  $('#resetPasswordBtn')?.addEventListener('click',resetPassword);
  bindPasswordToggles();
}
let loginAttemptBatch1=0;
async function signInAccount({fromSchool=false}={}){
  const email=($(fromSchool?'#schoolLoginEmail':'#accountEmail')?.value||'').trim().toLowerCase(),password=$(fromSchool?'#schoolLoginPassword':'#accountPassword')?.value||'';
  if(!email||!password){alert(tr('requiredField'));return}
  const attempt=++loginAttemptBatch1,context=window.NH7UserContextWave6,before=context?.identity(),button=$(fromSchool?'#schoolSignInBtn':'#signInBtn');
  if(button)button.disabled=true;
  try{
    const data=await signInOrClaimLegacyAccount(email,password);
    if(attempt!==loginAttemptBatch1||(before&&!context.current(before)))return;
    if(!data?.access_token)throw new Error('Authenticated session was not returned.');
    saveAuthSession(data);
    clearLegacySchoolSession();
    localStorage.setItem('nh7_manual_email',email);
    localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
    const actor=context?.identity(),current=()=>attempt===loginAttemptBatch1&&(!actor||context.current(actor));
    // Authentication has succeeded. Optional product hydration must not hold the shell.
    if(state.route!=='account'||!$('#logoutAccountBtn'))await navigate('account',{},true);
    const routeEpoch=nh7NavigationEpochV456;
    void (async()=>{
      const [school,meeting]=await Promise.all([fetchLatestRegistration('school'),fromSchool?Promise.resolve(null):fetchLatestRegistration('meeting')]);
      if(!current())return;
      if(school)localStorage.setItem('nh7_school_access',JSON.stringify(Object.assign({},school,{email})));
      if(meeting)localStorage.setItem('nh7_meeting_access',JSON.stringify(Object.assign({},meeting,{email})));
      await restoreAccountCloudData(true);
      if(!current())return;
      invalidateSchoolSnapshot(email);
      await getSchoolSnapshot(email,true);
      if(!current()||routeEpoch!==nh7NavigationEpochV456)return;
      if(window.NH7CommunityV502?.resumePending?.())return;
      navigate('school',fromSchool?{enter:true}:{},true);
    })().catch(e=>{if(current())console.warn('Optional account hydration unavailable',e)});
  }catch(e){
    if(attempt===loginAttemptBatch1&&(!before||context.current(before))){console.warn('Account sign-in failed',e);alert(accountLoginError(e))}
  }finally{if(attempt===loginAttemptBatch1&&button?.isConnected)button.disabled=false}
}

function bindPasswordToggles(){
  $$('[data-toggle-password]').forEach(btn=>{
    const label=()=>{const input=$('#'+btn.dataset.togglePassword),shown=input?.type==='text';btn.setAttribute('aria-label',shown?l223('پنهان کردن رمز عبور','Hide password','Sakrij lozinku'):l223('نمایش رمز عبور','Show password','Prikaži lozinku'));btn.setAttribute('aria-pressed',String(shown))};
    let selection=null;label();btn.onpointerdown=e=>{const input=$('#'+btn.dataset.togglePassword);selection=input?[input.selectionStart,input.selectionEnd]:null;e.preventDefault()};btn.onmousedown=e=>e.preventDefault();
    btn.onclick=()=>{const input=$('#'+btn.dataset.togglePassword);if(!input)return;const [start,end]=selection||[input.selectionStart,input.selectionEnd];selection=null;input.type=input.type==='password'?'text':'password';btn.textContent=input.type==='password'?'👁':'🙈';label();input.focus({preventScroll:true});if(start!==null){input.setSelectionRange(start,end);requestAnimationFrame(()=>{if(input.isConnected&&document.activeElement===input)input.setSelectionRange(start,end)})}};
  });
}


async function loginRestoreAccess(){
  const email=($('#loginEmail')?.value||'').trim().toLowerCase(); if(!email){alert(tr('requiredField'));return}
  localStorage.setItem('nh7_manual_email',email); localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
  try{const school=await fetchLatestRegistration('school');const meeting=await fetchLatestRegistration('meeting');if(school)localStorage.setItem('nh7_school_access',JSON.stringify(Object.assign({},school,{email})));if(meeting)localStorage.setItem('nh7_meeting_access',JSON.stringify(Object.assign({},meeting,{email})));}catch(e){console.warn(e)}
  alert(tr('restoreAccessDone'));render('account',{},true);
}
async function logoutAccount(targetRoute='account'){
  if(typeof targetRoute!=='string')targetRoute='account';
  if(!confirm(state.lang==='fa'?'از حساب خارج شوید؟':state.lang==='hr'?'Odjaviti se?':'Sign out?'))return;
  const session=authSession(); try{if(session?.access_token)await authApi('logout',{method:'POST',headers:{Authorization:'Bearer '+session.access_token}})}catch(e){}
  saveAuthSession(null); clearLegacySchoolSession(); localStorage.setItem(EXPLICIT_LOGOUT_KEY,'1');
  ['nh7_manual_email','nh7_school_access','nh7_meeting_access'].forEach(k=>localStorage.removeItem(k));
  state.stack=[]; state.params={}; alert(tr('signedOut')); navigate(targetRoute==='school'?'school':'account',{},true);
}
async function resetPassword(){
  const email=(($('#resetEmail')?.value||$('#accountEmail')?.value||'')).trim().toLowerCase();
  if(!email){alert(tr('requiredField'));return}
  const msg=$('#resetMsg');
  try{
    localStorage.setItem('nh7_recovery_requested_at',String(Date.now()));
    await authApi('recover?redirect_to='+encodeURIComponent(NH7_PASSWORD_RESET_URL),{method:'POST',body:JSON.stringify({email})});
    if(msg)msg.textContent=tr('resetPasswordSent');
    alert(tr('resetPasswordSent'));
  }catch(e){
    console.warn('Password reset request failed',e);
    const text=String(e?.message||'');
    if(msg)msg.textContent=text||tr('loginFailed');
    alert(text||tr('loginFailed'));
  }
}

let notificationSettingsCache=null;
let dailyContentCache={};

function nativeLocalNotifications(){return window.Capacitor?.Plugins?.LocalNotifications||window.Capacitor?.LocalNotifications||null}
async function fetchNotificationSchedules(force=false){
  if(notificationSettingsCache&&!force)return notificationSettingsCache;
  try{const rows=await cloudFetch('notification_schedules?select=*&is_active=eq.true&order=sort_order.asc',{method:'GET'});if(Array.isArray(rows)&&rows.length){notificationSettingsCache=rows;return rows}}catch(e){console.warn(e)}
  notificationSettingsCache=[
    {key:'daily_word',time_value:'07:00',timezone_mode:'local',days_of_week:[0,1,2,3,4,5,6],title_fa:'کلام روزانه آماده است',body_fa:'امروز کلام خدا را دریافت کن.',title_en:'Daily Word is ready',body_en:'Receive God’s Word today.',title_hr:'Dnevna Riječ je spremna',body_hr:'Primi Božju Riječ danas.'},
    {key:'faith',time_value:'12:00',timezone_mode:'local',days_of_week:[0,1,2,3,4,5,6],title_fa:'اعلان ایمان آماده است',body_fa:'وقت اعلان ایمان است.',title_en:'Faith proclamation is ready',body_en:'It is time for your faith proclamation.',title_hr:'Proglas vjere je spreman',body_hr:'Vrijeme je za proglas vjere.'},
    {key:'daily_juice',time_value:'17:00',timezone_mode:'local',days_of_week:[0,1,2,3,4,5,6],title_fa:'آب حیات روزانه آماده است',body_fa:'چند دقیقه برای تقویت روح خود وقت بگذار.',title_en:'Daily Juice is ready',body_en:'Take a few minutes to strengthen your spirit.',title_hr:'Dnevni sok je spreman',body_hr:'Odvoji nekoliko minuta za svoj duh.'},
    {key:'gratitude',time_value:'21:00',timezone_mode:'local',days_of_week:[0,1,2,3,4,5,6],title_fa:'یادآوری شکرگزاری',body_fa:'امروز را با شکرگزاری به پایان برسان.',title_en:'Gratitude reminder',body_en:'End today with thanksgiving.',title_hr:'Podsjetnik zahvalnosti',body_hr:'Završi dan zahvalnošću.'},
    {key:'morning_meeting',time_value:'04:55',timezone_mode:'Europe/Zagreb',days_of_week:[0,1,2,3,4,5,6],title_fa:'یادآوری دعای صبحگاهی',body_fa:'جلسه دعا پنج دقیقه دیگر آغاز می‌شود.',title_en:'Morning prayer reminder',body_en:'Prayer meeting starts in five minutes.',title_hr:'Podsjetnik jutarnje molitve',body_hr:'Molitveni sastanak počinje za pet minuta.'},
    {key:'sunday_service',time_value:'19:55',timezone_mode:'Europe/Zagreb',days_of_week:[0],title_fa:'یادآوری جلسه یکشنبه',body_fa:'جلسه یکشنبه پنج دقیقه دیگر آغاز می‌شود.',title_en:'Sunday service reminder',body_en:'Sunday service starts in five minutes.',title_hr:'Podsjetnik nedjeljne službe',body_hr:'Nedjeljna služba počinje za pet minuta.'}
  ];return notificationSettingsCache;
}
function scheduleText(row,field){return row[field+'_'+state.lang]||row[field+'_en']||row[field+'_fa']||''}
function zonedScheduleDate(baseDay,hh,mm,zone){
  if(!zone||zone==='local'){const d=new Date(baseDay);d.setHours(hh,mm,0,0);return d}
  const guess=new Date(Date.UTC(baseDay.getFullYear(),baseDay.getMonth(),baseDay.getDate(),hh,mm,0));
  try{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(guess);const val=t=>Number(parts.find(p=>p.type===t)?.value||0);const asUTC=Date.UTC(val('year'),val('month')-1,val('day'),val('hour'),val('minute'),val('second'));return new Date(guess.getTime()-(asUTC-guess.getTime()))}catch(e){return guess}
}
async function scheduleNativeNotifications(){
  const Native=nativeLocalNotifications();if(!Native)return false;const settings=await fetchNotificationSchedules(true);try{const pending=(await Native.getPending()).notifications||[];const legacy=pending.filter(x=>Number(x.id)>=17000&&Number(x.id)<=19999);if(legacy.length)await Native.cancel({notifications:legacy.map(x=>({id:x.id}))})}catch(e){}
  const now=new Date();const notifications=[];let id=17000;
  for(const row of settings){const [hh,mm]=String(row.time_value||'00:00').split(':').map(Number);for(let plus=0;plus<14;plus++){const base=new Date(now);base.setDate(base.getDate()+plus);const d=zonedScheduleDate(base,hh,mm,row.timezone_mode);if(d<=now)continue;let dow=d.getDay();if(row.timezone_mode&&row.timezone_mode!=='local'){try{const wd=new Intl.DateTimeFormat('en-US',{timeZone:row.timezone_mode,weekday:'short'}).format(d);dow=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(wd)}catch(e){}}if(Array.isArray(row.days_of_week)&&!row.days_of_week.includes(dow))continue;notifications.push({id:id++,title:scheduleText(row,'title'),body:scheduleText(row,'body'),schedule:{at:d,allowWhileIdle:true},extra:{route:row.target_route||'home',notificationKey:row.key}})}}
  if(notifications.length)await Native.schedule({notifications});return true;
}
async function notificationPermissionStatus(){const Native=nativeLocalNotifications();if(Native){try{const p=await Native.checkPermissions();return p.display==='granted'?'granted':p.display==='denied'?'denied':'default'}catch(e){}}return typeof Notification==='undefined'?'default':Notification.permission}

const NH7_UI_PREF_KEYS={theme:'nh7_ui_theme_v425',size:'nh7_ui_font_size_v425',font:'nh7_ui_font_family_v425',home:'nh7_ui_home_visual_v425',accent:'nh7_ui_accent_v430',custom:'nh7_ui_accent_custom_v431'};
function nh7UiL(fa,en,hr){return state.lang==='fa'?fa:state.lang==='hr'?hr:en}
function nh7UiRead(key,fallback){try{return localStorage.getItem(key)||fallback}catch(e){return fallback}}
function nh7UiWrite(key,value){try{localStorage.setItem(key,value)}catch(e){}}
function nh7UiPrefs(){
  const theme=['system','light','dark'].includes(nh7UiRead(NH7_UI_PREF_KEYS.theme,'system'))?nh7UiRead(NH7_UI_PREF_KEYS.theme,'system'):'system';
  const size=['90','100','110','120'].includes(nh7UiRead(NH7_UI_PREF_KEYS.size,'100'))?nh7UiRead(NH7_UI_PREF_KEYS.size,'100'):'100';
  const font=['default','system','readable','serif','persian',...Object.keys(window.NH7FontsV454?.fonts||{})].includes(nh7UiRead(NH7_UI_PREF_KEYS.font,'default'))?nh7UiRead(NH7_UI_PREF_KEYS.font,'default'):'default';
  const home=nh7UiRead(NH7_UI_PREF_KEYS.home,'1')==='0'?'0':'1';
  const accent=['blue','green','red','purple','orange','teal','pink','custom'].includes(nh7UiRead(NH7_UI_PREF_KEYS.accent,'blue'))?nh7UiRead(NH7_UI_PREF_KEYS.accent,'blue'):'blue';
  const rawCustom=nh7UiRead(NH7_UI_PREF_KEYS.custom,'#2563eb');
  const custom=/^#[0-9a-fA-F]{6}$/.test(rawCustom)?rawCustom:'#2563eb';
  return{theme,size,font,home,accent,custom};
}
function nh7UiResolvedTheme(mode){
  if(mode==='light'||mode==='dark')return mode;
  try{return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){return'light'}
}
function nh7UiFontStack(font){
  const added=window.NH7FontsV454?.fonts?.[font];if(added)return added.stack;
  if(font==='system')return 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif';
  if(font==='readable')return '"Trebuchet MS",Verdana,Arial,sans-serif';
  if(font==='serif')return 'Georgia,"Times New Roman",serif';
  if(font==='persian')return 'Tahoma,"Geeza Pro","Noto Naskh Arabic",Arial,sans-serif';
  return '';
}
function nh7UiApply(){
  const p=nh7UiPrefs(),root=document.documentElement,resolved=nh7UiResolvedTheme(p.theme);
  root.dataset.nh7Theme=resolved;
  root.dataset.nh7ThemeMode=p.theme;
  root.dataset.nh7HomeVisual=p.home;
  root.dataset.nh7Accent=p.accent;
  const palettes={blue:['#1d4ed8','#38bdf8','#16a34a'],green:['#15803d','#22c55e','#0f766e'],red:['#b91c1c','#ef4444','#f97316'],purple:['#7e22ce','#a855f7','#db2777'],orange:['#c2410c','#f97316','#f59e0b'],teal:['#0f766e','#14b8a6','#06b6d4'],pink:['#be185d','#ec4899','#a855f7'],custom:[p.custom,p.custom,p.custom]};
  const palette=palettes[p.accent]||palettes.blue;
  const softs={blue:'rgba(29,78,216,.14)',green:'rgba(21,128,61,.14)',red:'rgba(185,28,28,.14)',purple:'rgba(126,34,206,.14)',orange:'rgba(194,65,12,.14)',teal:'rgba(15,118,110,.14)',pink:'rgba(190,24,93,.14)',custom:p.custom+'24'};
  root.style.setProperty('--brand',palette[0]);root.style.setProperty('--brand2',palette[1]);root.style.setProperty('--accent',palette[2]);root.style.setProperty('--nh7-module-soft',softs[p.accent]||softs.blue);
  root.style.fontSize=p.size+'%';
  const stack=nh7UiFontStack(p.font);
  if(stack){root.dataset.nh7Font=p.font;root.style.setProperty('--nh7-user-font',stack)}
  else{delete root.dataset.nh7Font;root.style.removeProperty('--nh7-user-font')}
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute('content',resolved==='dark'?'#07111f':palette[0]);
  try{window.dispatchEvent(new CustomEvent('nh7:ui-preferences',{detail:p}))}catch(e){}
}
function nh7AppearanceSettingsHtml(){
  const p=nh7UiPrefs();
  const option=(value,label,current)=>`<option value="${value}"${value===current?' selected':''}>${label}</option>`;
  return `<section class="nh7-appearance-panel" id="nh7AppearancePanel" data-appearance-basics457>
    <h3>🎨 ${nh7UiL('فونت، اندازه و رنگ تأکید','Fonts, size and accent','Fontovi, veličina i naglasak')}</h3>
    <p class="nh7-appearance-help">${nh7UiL('تم را در مجموعهٔ بالا انتخاب کنید. فونت، اندازه و رنگ تأکید از اینجا هم فوراً قابل تغییرند.','Choose a theme in the gallery above. Font, size and accent changes here apply immediately.','Odaberite temu u galeriji iznad. Promjene fonta, veličine i naglaska ovdje se odmah primjenjuju.')}</p>
    <div class="nh7-appearance-grid">
      <label class="nh7-accent-control">${nh7UiL('رنگ ماژول‌ها','Module color','Boja modula')}<select id="nh7AccentSelect">${option('blue',nh7UiL('🔵 آبی','🔵 Blue','🔵 Plava'),p.accent)}${option('green',nh7UiL('🟢 سبز','🟢 Green','🟢 Zelena'),p.accent)}${option('red',nh7UiL('🔴 قرمز','🔴 Red','🔴 Crvena'),p.accent)}${option('purple',nh7UiL('🟣 بنفش','🟣 Purple','🟣 Ljubičasta'),p.accent)}${option('orange',nh7UiL('🟠 نارنجی','🟠 Orange','🟠 Narančasta'),p.accent)}${option('teal',nh7UiL('🟦 فیروزه‌ای','🟦 Teal','🟦 Tirkizna'),p.accent)}${option('pink',nh7UiL('🩷 صورتی','🩷 Pink','🩷 Ružičasta'),p.accent)}${option('custom',nh7UiL('🎨 رنگ دلخواه','🎨 Custom color','🎨 Prilagođena boja'),p.accent)}</select><input id="nh7AccentCustom" class="nh7-custom-color" type="color" value="${p.custom}" aria-label="${nh7UiL('انتخاب رنگ دلخواه','Choose custom color','Odaberi prilagođenu boju')}"></label>
      <label>${nh7UiL('اندازه نوشته','Text size','Veličina teksta')}
        <select id="nh7TextSizeSelect">
          ${option('90',nh7UiL('کوچک','Small','Malo'),p.size)}
          ${option('100',nh7UiL('معمولی','Normal','Normalno'),p.size)}
          ${option('110',nh7UiL('بزرگ','Large','Veliko'),p.size)}
          ${option('120',nh7UiL('خیلی بزرگ','Extra large','Vrlo veliko'),p.size)}
        </select>
      </label>
      <label>${nh7UiL('نوع فونت','Font style','Stil fonta')}
        <select id="nh7FontSelect">
          ${option('default',nh7UiL('پیش‌فرض برنامه','App default','Zadano aplikacije'),p.font)}
          ${option('system',nh7UiL('فونت دستگاه','Device font','Font uređaja'),p.font)}
          ${option('readable',nh7UiL('خوانا','Readable','Čitljivo'),p.font)}
          ${option('serif',nh7UiL('کلاسیک','Classic','Klasično'),p.font)}
          ${option('persian',nh7UiL('مناسب فارسی','Persian friendly','Prilagođeno perzijskom'),p.font)}
        </select>
      </label>
      <label class="nh7-appearance-toggle">
        <span>${nh7UiL('پس‌زمینه ظریف کارت اصلی Home','Subtle Home card background','Suptilna pozadina početne kartice')}</span>
        <input id="nh7HomeVisualToggle" type="checkbox"${p.home==='1'?' checked':''}>
      </label>
    </div>
    <div class="nh7-appearance-actions">
      <button type="button" class="secondary-btn" id="nh7AppearanceReset">↺ ${nh7UiL('بازنشانی ظاهر','Reset appearance','Vrati izgled')}</button>
      <span id="nh7AppearanceStatus" aria-live="polite"></span>
    </div>
  </section>`;
}
function nh7BindAppearanceSettings(){
  const tell=message=>{const n=$('#nh7AppearanceStatus');if(!n)return;n.textContent=message;clearTimeout(n.__nh7t);n.__nh7t=setTimeout(()=>{n.textContent=''},1800)};
  const theme=$('#nh7ThemeSelect'),accent=$('#nh7AccentSelect'),custom=$('#nh7AccentCustom'),size=$('#nh7TextSizeSelect'),font=$('#nh7FontSelect'),home=$('#nh7HomeVisualToggle');
  if(theme)theme.onchange=e=>{nh7UiWrite(NH7_UI_PREF_KEYS.theme,e.target.value);nh7UiApply();render('settings',{},true)};
  Array.from(document.querySelectorAll('[data-nh7-theme-quick]')).forEach(b=>b.onclick=()=>{nh7UiWrite(NH7_UI_PREF_KEYS.theme,b.dataset.nh7ThemeQuick);nh7UiApply();render('settings',{},true)});
  if(accent)accent.onchange=e=>{nh7UiWrite(NH7_UI_PREF_KEYS.accent,e.target.value);nh7UiApply();render('settings',{},true)};
  if(custom)custom.onchange=e=>{nh7UiWrite(NH7_UI_PREF_KEYS.custom,e.target.value);nh7UiWrite(NH7_UI_PREF_KEYS.accent,'custom');nh7UiApply();render('settings',{},true)};
  if(size)size.onchange=e=>{nh7UiWrite(NH7_UI_PREF_KEYS.size,e.target.value);nh7UiApply();tell('✓')};
  if(font)font.onchange=e=>{nh7UiWrite(NH7_UI_PREF_KEYS.font,e.target.value);nh7UiApply();tell('✓')};
  if(home)home.onchange=e=>{nh7UiWrite(NH7_UI_PREF_KEYS.home,e.target.checked?'1':'0');nh7UiApply();tell('✓')};
  $('#nh7AppearanceReset')?.addEventListener('click',()=>{
    Object.values(NH7_UI_PREF_KEYS).forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
    nh7UiApply();
    render('settings',{},true);
  });
}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(nh7UiPrefs().theme==='system')nh7UiApply()})}catch(e){}
nh7UiApply();
window.NH7_UI_PREFS={apply:nh7UiApply,get:nh7UiPrefs,version:'4.3.1'};

async function settings(){
  if(window.NH7SettingsBatch4){
    return window.NH7SettingsBatch4.render(view,{appearanceHTML:nh7AppearanceSettingsHtml,bindAppearance:nh7BindAppearanceSettings,setLanguage:setLang,sync:async()=>{
      const ticket=routeTicketWave6();routeCheckWave6(ticket);
      await Promise.all([syncCloudQueue(),window.NH7LocalFirstWave2?.flush?.()]);routeCheckWave6(ticket);
      const inbox=await refreshInboxFromCloud(true);routeCheckWave6(ticket);
      let pending=window.NH7LocalFirstWave2?.pending?.().length||0;
      try{pending+=JSON.parse(localStorage.getItem('nh7_cloud_queue')||'[]').filter(x=>window.NH7LocalFirstWave2?.legacyEligible?.(x)).length}catch(_){}
      return {pending,inbox};
    }});
  }
  view.innerHTML=card(tr('settings'),`<p role="status">${state.lang==='fa'?'ابزار تنظیمات بارگذاری نشده؛ برنامه را دوباره باز کنید. هیچ داده‌ای پاک نشد.':state.lang==='hr'?'Alati postavki nisu učitani. Ponovno otvorite aplikaciju; podaci nisu izbrisani.':'Settings tools are unavailable. Reopen the app; no data was cleared.'}</p>`);return;
  const loadingText=state.lang==='fa'?'در حال بررسی…':state.lang==='hr'?'Provjera…':'Checking…';
  view.innerHTML=card(tr('settings'),`
    <h3>${tr('language')}</h3>
    <select id="settingsLang"><option value="en">English</option><option value="fa">فارسی</option><option value="hr">Hrvatski</option></select>
    ${nh7AppearanceSettingsHtml()}
    <h3>${tr('notifications')}</h3>
    <p id="settingsNotificationStatus">${html(loadingText)}</p>
    <button class="primary-btn" id="enableNotify">${tr('enableNotifications')}</button>
    <div class="notice" id="settingsSchedules"><p class="muted">${html(loadingText)}</p></div>
    <h3>${state.lang==='fa'?'استفاده آفلاین کامل':state.lang==='hr'?'Potpuni izvanmrežni način':'Full offline access'}</h3>
    <p id="settingsOfflineSummary">${html(loadingText)}</p>
    <p class="muted">${state.lang==='fa'?'محتوای اصلی شامل کتاب‌مقدس، پیام‌های روزانه، دوره شکرگزاری، معرفی کلیسا و نسخه داخلی مدرسه است. فایل‌های صوتی و PDF را از کنار همان محتوا جداگانه دانلود کنید.':state.lang==='hr'?'Osnovni sadržaj uključuje Bibliju, dnevni sadržaj, zahvalnost i školu. Audio i PDF datoteke preuzmite uz svaki sadržaj.':'Core content includes the Bible, daily content, gratitude, church information and the built-in school. Download audio and PDF files individually beside each item.'}</p>
    <div class="button-row">
      <button class="primary-btn" id="prepareOffline">${state.lang==='fa'?'آماده‌سازی محتوای اصلی برای آفلاین':state.lang==='hr'?'Pripremi osnovni sadržaj offline':'Prepare core content offline'}</button>
      <button class="secondary-btn" id="clearOfflineMedia">${state.lang==='fa'?'پاک‌کردن فایل‌های دانلودشده':state.lang==='hr'?'Obriši preuzete datoteke':'Clear downloaded media'}</button>
    </div>
    <h3>${state.lang==='fa'?'ذخیره ابری / همگام‌سازی':state.lang==='hr'?'Cloud / sinkronizacija':'Cloud / sync'}</h3>
    <p>${cloudStatusText()}</p>
    <button class="secondary-btn" id="syncCloud">${state.lang==='fa'?'همگام‌سازی اکنون':state.lang==='hr'?'Sinkroniziraj sada':'Sync now'}</button>
    <button class="secondary-btn" id="clearCache">${tr('refreshData')}</button>
    <p class="muted small nh7-version-footer">New Hope 7 v${html(window.NH7_VERSION||'2.3.9.50')}</p>
  `);
  $('#settingsLang').value=state.lang;
  $('#settingsLang').onchange=e=>setLang(e.target.value);
  nh7BindAppearanceSettings();
  $('#enableNotify').onclick=enableNotifications;
  $('#prepareOffline')?.addEventListener('click',e=>prepareCoreOffline(e.currentTarget));
  $('#clearOfflineMedia')?.addEventListener('click',async()=>{
    if(!confirm(l223('همه فایل‌های صوتی و PDF دانلودشده از حافظه آفلاین پاک شوند؟','Clear all downloaded offline media?','Obrisati sve preuzete izvanmrežne medije?')))return;
    try{await clearDownloadedMedia();alert(tr('saved'));render('settings',{},true)}catch(e){console.warn(e)}
  });
  $('#clearCache').onclick=async()=>{
    try{
      await swMessage('CACHE_CORE');
      if('serviceWorker'in navigator){const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.update()))}
    }catch(e){}
    alert(tr('saved'));
    location.reload();
  };
  $('#syncCloud')?.addEventListener('click',async()=>{
    await syncCloudQueue();
    await refreshInboxFromCloud(true);
    notificationSettingsCache=null;
    alert(cloudStatusText());
    render('settings',{},true);
  });

  Promise.allSettled([
    notificationPermissionStatus(),
    fetchNotificationSchedules(),
    offlineStorageSummary()
  ]).then(results=>{
    if(!document.getElementById('settingsLang'))return;
    const perm=results[0].status==='fulfilled'?results[0].value:'default';
    const status=perm==='granted'?tr('notificationEnabled'):perm==='denied'?tr('notificationDenied'):tr('notificationDefault');
    const schedules=results[1].status==='fulfilled'&&Array.isArray(results[1].value)?results[1].value:[];
    const offlineSummary=results[2].status==='fulfilled'?results[2].value:(state.lang==='fa'?'وضعیت آفلاین در دسترس نیست.':state.lang==='hr'?'Offline status nije dostupan.':'Offline status is unavailable.');
    const n=$('#settingsNotificationStatus');if(n)n.textContent=status+' '+(window.NH7PushBindingWave4?.statusLabel?.()||'');
    const s=$('#settingsSchedules');if(s)s.innerHTML=schedules.length?schedules.map(x=>`<p><strong>${html(scheduleText(x,'title'))}</strong> — ${html(x.time_value||'')} ${x.timezone_mode&&x.timezone_mode!=='local'?`(${html(x.timezone_mode)})`:''}</p>`).join(''):`<p class="muted">${html(state.lang==='fa'?'برنامه‌ای ثبت نشده است.':state.lang==='hr'?'Nema zakazanih stavki.':'No schedules configured.')}</p>`;
    const o=$('#settingsOfflineSummary');if(o)o.textContent=String(offlineSummary||'');
  }).catch(()=>{});
}

async function enableNotifications(){
  let perm='default';const Native=nativeLocalNotifications();
  try{
    if(Native){const p=await Native.requestPermissions();perm=p.display==='granted'?'granted':p.display==='denied'?'denied':'default';if(perm==='granted')await scheduleNativeNotifications();}
    else if(window.OneSignalDeferred&&typeof Notification!=='undefined'){
      await new Promise(resolve=>{let done=false;const finish=()=>{if(!done){done=true;resolve()}};setTimeout(finish,7000);window.OneSignalDeferred.push(async OneSignal=>{try{if(OneSignal.Notifications?.requestPermission){const result=await OneSignal.Notifications.requestPermission();perm=result===true?'granted':Notification.permission}const settings=await fetchNotificationSchedules();const tags={app:'new_hope_7',language:state.lang,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'local',inbox_enabled:'true'};settings.forEach(x=>tags[x.key+'_time']=x.time_value);if(OneSignal.User?.addTags)await OneSignal.User.addTags(tags)}catch(e){console.warn(e)}finish()})});
      if(Notification.permission!=='granted')perm=await Notification.requestPermission();else perm='granted';
    }else if(typeof Notification!=='undefined'){perm=await Notification.requestPermission()}
    else perm='default';
  }catch(e){console.warn(e)}
  localStorage.setItem('nh7_notifications_permission',perm);localStorage.setItem('nh7_notifications_timezone',Intl.DateTimeFormat().resolvedOptions().timeZone||'local');
  if(perm==='granted'){addInboxMessage(tr('notificationEnabled'),state.lang==='fa'?'اعلان‌ها با موفقیت فعال شدند.':state.lang==='hr'?'Obavijesti su uspješno uključene.':'Notifications are enabled.','system','notifications_enabled_'+todayKey());alert(tr('notificationEnabled'))}
  else if(perm==='denied')alert(tr('notificationDenied'));else alert(state.lang==='fa'?'اجازه اعلان فعال نشد. لطفاً اجازه را در تنظیمات گوشی بررسی کنید.':tr('notificationDefault'));
  render(state.route,state.params,true);
}

function bindDynamic(){
  $$('[data-library-tab]').forEach(el=>el.onclick=()=>{nh7LibraryTab=el.dataset.libraryTab||'public';render('library',{tab:nh7LibraryTab},true)});
  $$('[data-library-offline]').forEach(el=>el.onclick=()=>nh7DownloadPublicLibraryV125(el));
  nh7RefreshLibraryOfflineControlsV125();
  $$('[data-library-open]').forEach(el=>el.onclick=()=>openLibraryPdf(nh7LibraryCatalog.find(x=>String(x.id)===String(el.dataset.libraryOpen))));
  $$('[data-go]').forEach(el=>el.onclick=()=>navigate(el.dataset.go, JSON.parse(el.dataset.params||'{}')));
  $$('[data-offline-download]:not([data-library-offline])').forEach(el=>el.onclick=async()=>{const url=el.dataset.offlineDownload;if(el.dataset.offlineCached==='1'){if(confirm(l223('این فایل از حافظه آفلاین پاک شود؟','Remove this offline download?','Ukloniti ovo izvanmrežno preuzimanje?')))await removeOfflineDownload(url,el)}else await downloadForOffline(url,el.dataset.offlineTitle||'',el)});
  refreshOfflineButtons().catch(()=>{});
  $$('.reader-verse').forEach(el=>{el.onclick=e=>{if(e.target.closest('button,textarea,input,a,.verse-tools,.verse-note-box'))return;const was=el.classList.contains('verse-selected');$$('.reader-verse.verse-selected').forEach(v=>{v.classList.remove('verse-selected');v.querySelector('.verse-tools')?.classList.add('hidden');v.querySelector('.verse-note-box')?.classList.add('hidden')});if(!was){el.classList.add('verse-selected');el.querySelector('.verse-tools')?.classList.remove('hidden')}};el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click()}}});
  $$('.verse-tools,.verse-note-box').forEach(el=>el.onclick=e=>e.stopPropagation());
  $$('[data-dailytab]').forEach(el=>el.onclick=()=>{ state.dailyTab=el.dataset.dailytab; const {exactDate,...rest}=state.params; navigate('daily',{...rest,tab:state.dailyTab,...(state.params.saved===true?{copy:null}: {})},true); });
  $$('[data-save-note]').forEach(el=>el.onclick=()=>{ const content=el.previousElementSibling?.value||''; localStorage.setItem('nh7_note_'+el.dataset.saveNote, content); saveNoteCloud('note_'+el.dataset.saveNote, content).catch(console.warn); el.textContent=tr('saved'); });
  $$('[data-bookmark]').forEach(el=>el.onclick=()=>{if((window.NH7BibleBatchV230?.selected?.size||0)>1)return;let arr=[];try{arr=JSON.parse(localStorage.getItem('nh7_bookmarks')||'[]')}catch(e){}if(!Array.isArray(arr))arr=[];const ref=el.dataset.bookmark,key=el.closest('.reader-verse')?.dataset?.verseKey;let st={};try{st=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}const on=!(arr.includes(ref)||st.saved===true);arr=on?[...arr,ref]:arr.filter(x=>x!==ref);localStorage.setItem('nh7_bookmarks',JSON.stringify(arr));if(key){st.saved=on;localStorage.setItem(key,JSON.stringify(st));saveProgressCloud(key,st).catch(console.warn)}if(on){saveVerseCloud(ref).catch(console.warn);addPoints(5,'first_verse')}else deleteVerseCloud(ref).catch(console.warn);el.textContent=(on?'★ ':'☆ ')+tr('save');});
  $$('[data-delete-bookmark]').forEach(el=>el.onclick=(ev)=>{ev.stopPropagation();const ref=el.dataset.deleteBookmark;const arr=JSON.parse(localStorage.getItem('nh7_bookmarks')||'[]').filter(x=>String(x)!==String(ref));localStorage.setItem('nh7_bookmarks',JSON.stringify(arr));deleteVerseCloud(ref).catch(console.warn);render(state.route,state.params,true)});
  $$('[data-highlight]').forEach(el=>el.onclick=()=>el.closest('.reader-verse')?.classList.toggle('highlighted'));
  $$('[data-highlight-menu]').forEach(el=>el.onclick=e=>{e.stopPropagation();const key=el.dataset.highlightMenu,p=document.querySelector(`[data-highlight-palette="${CSS.escape(key)}"]`);document.querySelectorAll('.highlight-palette').forEach(x=>{if(x!==p)x.classList.add('hidden')});p?.classList.toggle('hidden')});
  $$('[data-highlight-color]').forEach(el=>el.onclick=e=>{e.stopPropagation();const key=el.dataset.highlightKey,color=el.dataset.highlightColor,st=JSON.parse(localStorage.getItem(key)||'{}'),verse=el.closest('.reader-verse');st.highlight=true;st.highlightColor=color;localStorage.setItem(key,JSON.stringify(st));saveProgressCloud(key,st).catch(console.warn);verse?.classList.remove('highlight-yellow','highlight-red','highlight-green','highlight-blue');verse?.classList.add('highlighted','highlight-'+color);el.closest('.highlight-palette')?.querySelectorAll('.highlight-dot').forEach(x=>x.classList.toggle('active',x===el));el.closest('.highlight-palette')?.classList.add('hidden')});
  $$('[data-highlight-clear]').forEach(el=>el.onclick=e=>{e.stopPropagation();const key=el.dataset.highlightClear,st=JSON.parse(localStorage.getItem(key)||'{}'),verse=el.closest('.reader-verse');st.highlight=false;delete st.highlightColor;localStorage.setItem(key,JSON.stringify(st));saveProgressCloud(key,st).catch(console.warn);verse?.classList.remove('highlighted','highlight-yellow','highlight-red','highlight-green','highlight-blue');el.closest('.highlight-palette')?.classList.add('hidden')});
  $$('[data-note-verse],[data-note-marker]').forEach(el=>el.onclick=()=>{const id=el.dataset.noteVerse||el.dataset.noteMarker,box=$('#'+CSS.escape(id));if(box){$$('.verse-note-box').forEach(x=>{if(x!==box)x.classList.add('hidden')});box.classList.toggle('hidden')}});
  $$('[data-close-verse-note]').forEach(el=>el.onclick=()=>el.closest('.verse-note-box')?.classList.add('hidden'));
  // querySelectorAll ($$) keeps routes with zero verse-note controls safe in Safari.
  $$('[data-save-verse-note]').forEach(el=>el.onclick=()=>{const key=el.dataset.saveVerseNote,input=$(`[data-note-input="${CSS.escape(key)}"]`),verse=el.closest('.reader-verse');let st={};try{st=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}st.note=(window.NH7NoteTextV501?.normalize?.(input?.value||'')??(input?.value||'')).slice(0,1000);localStorage.setItem(key,JSON.stringify(st));saveProgressCloud(key,st).catch(console.warn);const ref=verse?.querySelector('[data-bookmark]')?.dataset.bookmark||verse?.querySelector('[data-share-verse]')?.dataset.shareVerse||'';const verseText=verse?.querySelector('.verse-text')?.textContent||'';window.NH7BibleBatchV230?.syncPayload?.({batch_id:crypto.randomUUID?.()||String(Date.now()),language:state.lang,items:[{verse_key:key,verse_ref:ref,verse_text:verseText,saved:!!st.saved,highlight_color:st.highlight?String(st.highlightColor||'yellow'):'',note:String(st.note||'')}]});let marker=verse?.querySelector('.verse-note-marker');if(st.note&&!marker&&verse){marker=document.createElement('button');marker.type='button';marker.className='verse-note-marker';marker.dataset.noteMarker=el.closest('.verse-note-box')?.id||'';marker.textContent='📓';marker.title=tr('noteAvailable');marker.onclick=()=>el.closest('.verse-note-box')?.classList.toggle('hidden');verse.querySelector('.verse-text')?.after(marker)}else if(!st.note&&marker)marker.remove();el.textContent=tr('saved');setTimeout(()=>el.closest('.verse-note-box')?.classList.add('hidden'),350)});
  $$('[data-share-verse]').forEach(el=>el.onclick=async()=>{ const txt=`${localizeRef(el.dataset.shareVerse)} — ${el.dataset.shareText||''}`; try{ if(navigator.share) await navigator.share({text:txt}); else { await navigator.clipboard.writeText(txt); alert(tr('saved')); } window.NH7BibleBatchV230?.clearSelection?.(); }catch(e){} });
  $$('[data-complete-daily]').forEach(el=>el.onclick=()=>{ const key='nh7_daily_done_'+el.dataset.completeDaily; if(!localStorage.getItem(key)){ localStorage.setItem(key,'1'); saveProgressCloud(key,{done:true,at:new Date().toISOString()}).catch(console.warn); addPoints(3,'daily_1'); } el.textContent=tr('dailyCompleted'); });
  $$('[data-open-ref]').forEach(el=>el.onclick=async()=>{ await loadBibleMeta(); const ref=parseRef(el.dataset.openRef); if(ref){ const params={mode:'chapter',bookId:ref.bookId,chapter:ref.chapter}; if((el.dataset.openRefMode||'verse')==='verse') params.verse=ref.verse; navigate('bible',params); } });
  $$('[data-reveal-ref]').forEach(el=>el.onclick=()=>revealVerse(el));
  $$('[data-read-range]').forEach(el=>el.onclick=()=>revealReadingRange(el));
  $$('[data-toggle-panel]').forEach(el=>el.onclick=()=>{ const p=$('#'+el.dataset.togglePanel); if(p){ p.classList.toggle('hidden'); el.textContent=p.classList.contains('hidden')?(el.dataset.togglePanel==='notesPanel'?tr('showMyNotes'):tr('showSavedVerses')):tr('hide'); }});
  $$('[data-salvation-toggle]').forEach(el=>el.onclick=()=>{ const p=$('#'+el.dataset.salvationToggle); if(p){ p.classList.toggle('hidden'); const small=el.querySelector('small'); if(small) small.textContent=p.classList.contains('hidden') ? (state.lang==='fa'?'برای باز کردن کلیک کنید':state.lang==='hr'?'Dodirnite za otvaranje':'Tap to open') : tr('hide'); }});
  $$('[data-qna-toggle]').forEach(el=>el.onclick=()=>{ const p=$('#'+el.dataset.qnaToggle); if(p){ p.classList.toggle('hidden'); const sp=el.querySelector('span'); if(sp) sp.textContent=p.classList.contains('hidden') ? (state.lang==='fa'?'برای باز کردن کلیک کنید':state.lang==='hr'?'Dodirnite za otvaranje':'Tap to open') : tr('hide'); }});
  $$('.qna-answer-toggle').forEach(el=>el.onclick=()=>{ const p=$('#'+el.dataset.qnaAnswer); if(p){ p.classList.toggle('hidden'); }});
  $$('[data-inbox-open]:not([data-inbox3a])').forEach(el=>el.onclick=()=>{ const id=el.dataset.inboxOpen; const safe=String(id).replace(/[^a-zA-Z0-9_-]/g,'_'); const p=$('#inbox-'+safe); if(p) p.classList.toggle('hidden'); const at=new Date().toISOString(); const arr=inboxMessages().map(m=>String(m.id)===String(id)?{...m,read:true,readAt:at}:m); setInboxMessages(arr); saveInboxReceipt(id,{read_at:at}).catch(console.warn); updateInboxBadge(); });
  $$('[data-inbox-delete]').forEach(el=>el.onclick=(ev)=>{ ev.stopPropagation(); const id=el.dataset.inboxDelete; if(confirm(tr('deleteConfirm'))){ deleteInboxLocal(id); render('inbox',{},true); } });
  $$('[data-submit-registration]').forEach(el=>el.onclick=()=>collectRegistration(el.dataset.submitRegistration)); bindPasswordToggles();
  $$('[data-clear-bible-selection]').forEach(el=>el.onclick=()=>window.NH7BibleBatchV230?.clearSelection?.());
  const run=$('#runBibleSearch'); if(run) run.onclick=()=>navigate('bible',{section:'written',q:$('#bibleSearch').value},true);
  $('#startGratitude')?.addEventListener('click',()=>{const start=todayKey();localStorage.setItem('nh7_gratitude_start',start);saveProgressCloud('nh7_gratitude_start',{__raw:start}).catch(console.warn);addPoints(5,'gratitude_1');render('daily',{tab:'gratitude'},true)});
  $('#completeGratitude')?.addEventListener('click',(ev)=>{ const current=Number(ev.currentTarget.dataset.gratitudeDay||1); const completed=JSON.parse(localStorage.getItem('nh7_gratitude_completed')||'[]'); if(!completed.includes(current)) completed.push(current); completed.sort((a,b)=>a-b); localStorage.setItem('nh7_gratitude_completed',JSON.stringify(completed)); const gnote=$('#gratitudeNote')?.value||''; localStorage.setItem('nh7_gratitude_note_'+current,gnote); saveNoteCloud('gratitude_note_'+current, gnote).catch(console.warn); saveProgressCloud('gratitude_completed',{completed}).catch(console.warn); addPoints(10,'gratitude_1'); render('daily',{tab:'gratitude',gday:current},true); });
  $('#undoGratitude')?.addEventListener('click',(ev)=>{ const current=Number(ev.currentTarget.dataset.gratitudeDay||1); const completed=JSON.parse(localStorage.getItem('nh7_gratitude_completed')||'[]').filter(x=>Number(x)!==current); localStorage.setItem('nh7_gratitude_completed',JSON.stringify(completed)); saveProgressCloud('gratitude_completed',{completed}).catch(console.warn); render('daily',{tab:'gratitude',gday:current},true); });
}

window.addEventListener('pagehide',()=>{flushAudioAnalytics('pagehide',true).catch(()=>{})});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushAudioAnalytics('hidden',true).catch(()=>{})});
window.addEventListener('popstate', (ev)=>{ const st=ev.state||{}; if(st.route){
  let index=-1;for(let n=state.stack.length-1;n>=0;n--){const x=state.stack[n];if(x.route===st.route&&JSON.stringify(x.params||{})===JSON.stringify(st.params||{})){index=n;break}}const previous=index>=0?state.stack[index]:null;
  if(previous)state.stack.splice(index);
  state.route=st.route==='profile'?'account':st.route;state.params=st.params||{};
  const rendering=render(state.route,state.params,true),epoch=nh7NavigationEpochV456;
  rendering.then(()=>requestAnimationFrame(()=>{if(epoch===nh7NavigationEpochV456&&previous){view.scrollTop=previous.scroll||0;window.scrollTo(0,previous.pageScroll||0)}}));
 } else { back(); } });
try{ history.replaceState({route:state.route,params:state.params},'', '#'+encodeURIComponent(state.route)); }catch(e){}
$('#langSelect').onchange=e=>setLang(e.target.value);
$('#inboxBtn')?.addEventListener('click',()=>navigate('inbox',{},false));
$('#backBtn').onclick=back;
$$('.nav-item').forEach(b=>b.onclick=()=>{ state.stack=[]; navigate(b.dataset.route,{},true); });
$('#amenButton').onclick=()=>$('#amenGate').classList.add('hidden');
window.addEventListener('nh7-personal-owner-wave2',()=>{if(state.route==='plans')render('plans',{tab:'spiritual'},true);else if(['bible','audio','daily','school'].includes(state.route))render(state.route,state.params,true)});
// One in-flight reconnect per exact account ticket; duplicate online events share existing work.
let nh7ReconnectFlightWave8=null;
function reconnectCurrentAccountWave8(){
  const context=window.NH7UserContextWave6,actor=context?.identity();
  if(!actor)return Promise.resolve();
  if(nh7ReconnectFlightWave8&&context.current(nh7ReconnectFlightWave8.actor))return nh7ReconnectFlightWave8.promise;
  const flight={actor,promise:null},current=()=>context.current(actor);
  flight.promise=Promise.resolve().then(async()=>{
    if(!current())return;
    await syncCloudQueue().catch(console.warn);
    if(!current()||!isAccountLoggedIn())return;
    await restoreAccountCloudData(true).catch(console.warn);
    if(!current())return;
    const email=authEmail();invalidateSchoolSnapshot(email);
    await getSchoolSnapshot(email,true).catch(console.warn);
    if(current()&&state.route==='school')render('school',state.params,true);
  }).finally(()=>{if(nh7ReconnectFlightWave8===flight)nh7ReconnectFlightWave8=null});
  nh7ReconnectFlightWave8=flight;return flight.promise;
}
window.addEventListener('online',()=>{$('.offline')?.remove();reconnectCurrentAccountWave8().catch(console.warn)});
window.addEventListener('offline',()=>{ if(!$('.offline')){ const d=document.createElement('div'); d.className='offline'; d.textContent=tr('offline'); document.body.appendChild(d);} });
if('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(console.warn);
try{const Native=nativeLocalNotifications();Native?.addListener?.('localNotificationActionPerformed',ev=>{const extra=ev?.notification?.extra||{};const intent=extra.nh7_intent||{version:4,route:extra.route||'home',params:{}};window.NH7NotificationIntentsWave4?.open(intent)});}catch(e){}
async function bootstrapApp(){
  clearLegacySchoolSession();
  if(isAccountLoggedIn()){
    await restoreAccountCloudData(true).catch(console.warn);
    await getSchoolSnapshot(authEmail(),true).catch(console.warn);
  }
  setLang(state.lang);
  ensureSermonPlayer();
  syncCloudQueue().catch(console.warn);
  // The central Inbox API starts at DOM-ready; avoid a pre-ready legacy startup fetch.
  const refreshStartupInboxWave8=()=>{if(typeof window.NH7_INBOX_BADGE_SYNC?.sync==='function')return;return refreshInboxFromCloud().catch(console.warn)};
  if(document.readyState==='complete')refreshStartupInboxWave8();
  else window.addEventListener('load',refreshStartupInboxWave8,{once:true});
  maybeCreateScheduledInboxMessages().catch(console.warn);
  notificationPermissionStatus().then(p=>{if(p==='granted'&&nativeLocalNotifications())scheduleNativeNotifications().catch(console.warn)}).catch(console.warn);
  updateInboxBadge();
  showAmen();
}
bootstrapApp().catch(console.warn);
window.dispatchEvent(new Event('nh7-router-ready-wave4'));


// Reader localization only. Canonical storage keys stay unchanged.
window.NH7ReaderSourceV452={
  open:async ref=>{const ticket=routeTicketWave6(true),row=await window.NH7ReaderSourceV452.resolve(ref,state.lang);routeCheckWave6(ticket);if(!row)throw Error('Invalid Bible reference');return navigate('bible',{section:'written',mode:'chapter',bookId:row.bookId,chapter:row.chapter,verse:row.verse});},
  recordSaved:()=>addPoints(5,'first_verse'),
  label:(bookId,chapter,verse,locale=state.lang)=>{
    const b=state.bible.books?.find(x=>x.id===bookId),n=v=>locale==='fa'?String(v).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]):String(v);
    return b?`${b.names?.[locale]||b.id} ${n(chapter)}:${n(verse)}`:'';
  },
  resolve:async(ref,locale=state.lang)=>{
    await loadBibleMeta();const p=parseRef(ref);if(!p)return null;
    const data=await loadBook(p.bookId),v=data?.verses.find(x=>+x.chapter===p.chapter&&+x.verse===p.verse);
    let text=String(v?.text?.[locale]||'').trim();if(locale==='en')text=text.replace(new RegExp('^\\s*'+p.verse+'\\.\\s+'),'');
    return{label:window.NH7ReaderSourceV452.label(p.bookId,p.chapter,p.verse,locale),bookName:data?.book.names?.[locale]||p.bookId,bookId:p.bookId,chapter:p.chapter,verse:p.verse,text,kind:locale==='fa'?'کتاب مقدس':locale==='hr'?'Biblija':'Bible'};
  },
  removeSaved:async ref=>{
    await loadBibleMeta();const p=parseRef(ref);if(!p)return;
    const key=`nh7_bible_state_${p.bookId}_${p.chapter}_${p.verse}`,raw=localStorage.getItem(key);
    if(raw){
      const st=JSON.parse(raw);if(!st||typeof st!=='object'||Array.isArray(st))throw Error('Invalid verse state');
      const pending=JSON.parse(localStorage.getItem('nh7_bible_batch_queue_v230')||'[]');if(!Array.isArray(pending))throw Error('Invalid pending reader data');
      st.saved=false;localStorage.setItem(key,JSON.stringify(st));saveProgressCloud(key,st).catch(console.warn);
      // Unsave must follow older queued saves, without deleting their notes or highlights.
      const row=await window.NH7ReaderSourceV452.resolve(ref,state.lang);
      await window.NH7BibleBatchV230.syncPayload({batch_id:crypto.randomUUID?.()||String(Date.now()),language:state.lang,items:[{verse_key:key,verse_ref:ref,verse_text:row?.text||'',saved:false,highlight_color:st.highlight?String(st.highlightColor||'yellow'):'',note:String(st.note||'')}]});
    }
  }
};

// Additive study routing; no change to verse identity or text.
window.NH7StudySourceV453={open:params=>navigate('bible',params)};

// Read-only access for the audio overlay; no navigate() and no audio operations.
window.NH7QuickBibleSourceV454={
 books:async()=>{await loadBibleMeta();return state.bible.books.map(b=>({id:b.id,names:{...b.names},chapters:b.chapters}))},
 chapter:async(bookId,chapter,locale=state.lang)=>{
  const data=await loadBook(bookId);if(!data)return[];
  return data.verses.filter(v=>+v.chapter===+chapter).map(v=>{
   let text=String(v.text?.[locale]||'');if(locale==='en')text=text.replace(new RegExp('^\\s*'+Number(v.verse)+'\\.\\s+'),'');
   return{verse:+v.verse,text};
  });
 }
};

// Same-page ownership changes invalidate transient route presentation, never stored data.
window.addEventListener('nh7-personal-owner-wave2',()=>{nh7NavigationEpochV456++;window.NH7SearchSchoolMetadataWave6=()=>[];navigate(state.route,state.params,true)});
