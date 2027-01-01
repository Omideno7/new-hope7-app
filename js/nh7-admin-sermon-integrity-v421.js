/* New Hope 7 v4.2.1 — isolated Admin sermon publication integrity.
   Scope: sermon/audio saves, recent unpublished-audio repair, and post-save verification.
   It does not alter School, Bible, Plans, Message Center, Auth, or the user app UI. */
(()=>{'use strict';
if(window.__NH7_ADMIN_SERMON_INTEGRITY_V421__)return;
window.__NH7_ADMIN_SERMON_INTEGRITY_V421__=true;

const VERSION='4.2.1-admin-sermon-integrity';
const RECENT_DAYS=14;
const TARGET_WORDS=['تکالیف','مدرسه','نبوی','prophetic','assignment','school'];
let installed=false;
let installing=false;
let originalSave=null;
let originalBulk=null;
let originalRenderSermons=null;

const label=(fa,en,hr)=>{
  try{return typeof lang!=='undefined'&&lang==='fa'?fa:typeof lang!=='undefined'&&lang==='hr'?hr:en}catch(_){return en}
};
const clean=value=>String(value??'').trim();
const lower=value=>clean(value).toLocaleLowerCase();
const escaped=value=>typeof h==='function'?h(value):clean(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=value=>Array.isArray(value)?value:[];
const nowIso=()=>new Date().toISOString();
const recentCutoff=()=>Date.now()-RECENT_DAYS*24*60*60*1000;
const isRecent=row=>{const t=Date.parse(row?.created_at||row?.updated_at||'');return Number.isFinite(t)&&t>=recentCutoff()};
const hasSource=row=>Boolean(clean(row?.audio_url)||clean(row?.youtube_url));
const categoryName=category=>clean(category?.name_fa||category?.name_en||category?.name_hr||'-');
const categoryText=category=>lower([category?.name_fa,category?.name_en,category?.name_hr].filter(Boolean).join(' '));
const isTargetCategory=category=>TARGET_WORDS.some(word=>categoryText(category).includes(lower(word)));
const currentCategories=()=>{try{return rows(state?.categories)}catch(_){return[]}};
const currentSermons=()=>{try{return rows(state?.sermons)}catch(_){return[]}};
const sermonTitle=row=>clean(row?.title_fa||row?.title_en||row?.title_hr||row?.id||'-');

async function readSermons(){
  if(typeof authFetch!=='function')throw new Error(label('ارتباط امن پنل هنوز آماده نیست.','The secure admin connection is not ready.','Sigurna veza panela još nije spremna.'));
  return rows(await authFetch('/rest/v1/sermons?select=*&order=updated_at.desc&limit=1000',{method:'GET',headers:{'Cache-Control':'no-store'}}));
}
async function readCategories(){
  if(typeof authFetch!=='function')throw new Error(label('ارتباط امن پنل هنوز آماده نیست.','The secure admin connection is not ready.','Sigurna veza panela još nije spremna.'));
  return rows(await authFetch('/rest/v1/sermon_categories?select=*&order=sort_order.asc,created_at.desc&limit=500',{method:'GET',headers:{'Cache-Control':'no-store'}}));
}
async function readSermon(id){
  if(!id)return null;
  const list=rows(await authFetch(`/rest/v1/sermons?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,{method:'GET',headers:{'Cache-Control':'no-store'}}));
  return list[0]||null;
}
async function publishSermon(row){
  if(!row?.id)return null;
  const payload={is_published:true,published_at:row.published_at||nowIso(),updated_at:nowIso()};
  await authFetch(`/rest/v1/sermons?id=eq.${encodeURIComponent(row.id)}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)});
  return readSermon(row.id);
}
async function probeAudio(url){
  url=clean(url);
  if(!url)return{ok:false,status:0,reason:'missing_url'};
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(url,{method:'GET',headers:{Range:'bytes=0-0'},cache:'no-store',signal:controller.signal});
    try{await response.body?.cancel?.()}catch(_){}
    return{ok:response.ok||response.status===206,status:response.status,type:response.headers.get('content-type')||''};
  }catch(error){
    return{ok:false,status:0,reason:error?.name==='AbortError'?'timeout':clean(error?.message||error)};
  }finally{clearTimeout(timer)}
}
function mergeState(latest){
  try{
    if(!latest?.id||typeof state==='undefined')return;
    const index=rows(state.sermons).findIndex(row=>String(row?.id)===String(latest.id));
    if(index>=0)state.sermons[index]=latest;else state.sermons.unshift(latest);
  }catch(_){}
}
function setPanelMessage(message,type='success'){
  try{if(typeof setMessage==='function')setMessage(message,type)}catch(_){}
}
function expectedSingle(beforeIds,editId,title,categoryId,list){
  if(editId)return list.find(row=>String(row?.id)===String(editId))||null;
  const candidates=list.filter(row=>!beforeIds.has(String(row?.id)));
  return candidates.find(row=>lower(row?.title_fa)===lower(title)&&String(row?.category_id||'')===String(categoryId||''))
    ||candidates.find(row=>lower(row?.title_fa)===lower(title))
    ||candidates[0]
    ||null;
}
async function verifyOne(row,{intendedPublished=false,selectedAudio=false}={}){
  if(!row?.id)return{ok:false,row:null,issues:['missing_database_row']};
  let latest=await readSermon(row.id)||row;
  const issues=[];
  if(intendedPublished&&latest.is_published!==true){
    latest=await publishSermon(latest)||latest;
    if(latest.is_published!==true)issues.push('not_published');
  }
  if(selectedAudio&&!clean(latest.audio_url))issues.push('missing_audio_url');
  if(!hasSource(latest))issues.push('missing_playable_source');
  let media={ok:true,status:null};
  if(clean(latest.audio_url)){
    media=await probeAudio(latest.audio_url);
    if(!media.ok)issues.push(`audio_http_${media.status||media.reason||'failed'}`);
  }
  mergeState(latest);
  return{ok:issues.length===0,row:latest,issues,media};
}
function issueText(result){
  const map={
    missing_database_row:label('رکورد در دیتابیس پیدا نشد','Database row was not found','Zapis nije pronađen u bazi'),
    not_published:label('وضعیت انتشار فعال نشد','Publication status was not activated','Status objave nije aktiviran'),
    missing_audio_url:label('آدرس فایل صوتی در رکورد ذخیره نشده','Audio URL was not saved in the record','Audio URL nije spremljen'),
    missing_playable_source:label('هیچ فایل صوتی یا لینک YouTube ثبت نشده','No audio file or YouTube link is saved','Nije spremljen audio ni YouTube poveznica')
  };
  return result.issues.map(code=>map[code]||(code.startsWith('audio_http_')?label(`فایل صوتی پاسخ معتبر نداد (${code.replace('audio_http_','')})`,`Audio file did not return a valid response (${code.replace('audio_http_','')})`,`Audio datoteka nije vratila valjan odgovor (${code.replace('audio_http_','')})`):code)).join('؛ ');
}

async function wrappedSaveSermon(){
  if(wrappedSaveSermon.__busy)return;
  wrappedSaveSermon.__busy=true;
  const before=currentSermons();
  const beforeIds=new Set(before.map(row=>String(row?.id)));
  let editId='',title='',categoryId='',intendedPublished=true,selectedAudio=false;
  try{
    try{if(typeof captureSermonDraft==='function')captureSermonDraft()}catch(_){}
    try{editId=clean(editingSermonId)}catch(_){}
    try{title=clean(sermonDraft?.title_fa)}catch(_){}
    try{categoryId=clean(sermonDraft?.category_id)}catch(_){}
    try{intendedPublished=sermonDraft?.is_published!==false}catch(_){intendedPublished=true}
    try{selectedAudio=Boolean(sermonAudioFile)}catch(_){}

    await originalSave.apply(this,arguments);

    const latestRows=await readSermons();
    const candidate=expectedSingle(beforeIds,editId,title,categoryId,latestRows);
    if(!candidate){
      alert(label('پنل پیام ذخیره نشان داد، اما رکورد تازه در دیتابیس تأیید نشد. فایل و فرم را دوباره بررسی کنید.','The panel reported saved, but the new database row could not be verified. Please review the file and form.','Panel je prijavio spremanje, ali novi zapis nije potvrđen u bazi.'));
      return;
    }
    const result=await verifyOne(candidate,{intendedPublished,selectedAudio});
    if(!result.ok){
      alert(label(`موعظه ذخیره شد، اما برای نمایش در اپ نیاز به بررسی دارد:\n${issueText(result)}`,`The sermon was saved, but it needs attention before it can appear in the app:\n${issueText(result)}`,`Propovijed je spremljena, ali je potrebna provjera:\n${issueText(result)}`));
      return;
    }
    setPanelMessage(label('ذخیره، انتشار و دسترسی فایل صوتی تأیید شد.','Save, publication, and audio access were verified.','Spremanje, objava i pristup audiju su potvrđeni.'),'success');
    try{if(typeof render==='function')render()}catch(_){}
  }catch(error){
    console.error('[NH7 sermon integrity] save verification failed',error);
    alert(label(`بررسی نهایی ذخیره انجام نشد: ${clean(error?.message||error)}`,`Final save verification failed: ${clean(error?.message||error)}`,`Završna provjera nije uspjela: ${clean(error?.message||error)}`));
  }finally{wrappedSaveSermon.__busy=false}
}

async function wrappedBulkUpload(){
  if(wrappedBulkUpload.__busy)return;
  wrappedBulkUpload.__busy=true;
  const beforeIds=new Set(currentSermons().map(row=>String(row?.id)));
  let files=[],categoryId='',intendedPublished=true;
  try{
    try{if(typeof nh7CaptureBulkDraft==='function')nh7CaptureBulkDraft()}catch(_){}
    try{files=Array.from(sermonBulkFiles||[])}catch(_){files=[]}
    try{categoryId=clean(nh7BulkAudioDraft?.category_id||sermonBulkDraft?.category_id)}catch(_){}
    try{intendedPublished=(nh7BulkAudioDraft?.published??sermonBulkDraft?.published)!==false}catch(_){intendedPublished=true}

    await originalBulk.apply(this,arguments);

    if(!files.length||!categoryId)return;
    const latestRows=await readSermons();
    const created=latestRows.filter(row=>!beforeIds.has(String(row?.id))&&String(row?.category_id||'')===String(categoryId));
    const issues=[];
    for(const row of created){
      const result=await verifyOne(row,{intendedPublished,selectedAudio:true});
      if(!result.ok)issues.push(`${sermonTitle(result.row||row)}: ${issueText(result)}`);
    }
    if(!created.length){
      issues.push(label('هیچ رکورد تازه‌ای برای فایل‌های انتخاب‌شده پیدا نشد.','No new database record was found for the selected files.','Nije pronađen novi zapis za odabrane datoteke.'));
    }
    if(issues.length){
      alert(label(`بررسی نهایی آپلود گروهی:\n${issues.slice(0,12).join('\n')}`,`Bulk upload verification:\n${issues.slice(0,12).join('\n')}`,`Provjera skupnog prijenosa:\n${issues.slice(0,12).join('\n')}`));
    }else{
      setPanelMessage(label(`نمایش ${created.length} فایل صوتی تازه در اپ تأیید شد.`,`Verified ${created.length} new audio items for app display.`,`Potvrđen prikaz ${created.length} novih audio zapisa.`),'success');
    }
    try{if(typeof loadAll==='function')await loadAll(true)}catch(_){}
  }catch(error){
    console.error('[NH7 sermon integrity] bulk verification failed',error);
    alert(label(`بررسی نهایی آپلود گروهی انجام نشد: ${clean(error?.message||error)}`,`Bulk upload verification failed: ${clean(error?.message||error)}`,`Provjera skupnog prijenosa nije uspjela: ${clean(error?.message||error)}`));
  }finally{wrappedBulkUpload.__busy=false}
}

function diagnostics(){
  const sermons=currentSermons(),categories=currentCategories();
  const published=sermons.filter(row=>row?.is_published===true).length;
  const unpublished=sermons.filter(row=>row?.is_published!==true).length;
  const missing=sermons.filter(row=>!hasSource(row)).length;
  const recentUnpublished=sermons.filter(row=>isRecent(row)&&hasSource(row)&&row?.is_published!==true);
  const targeted=recentUnpublished.filter(row=>isTargetCategory(categories.find(c=>String(c?.id)===String(row?.category_id))));
  return{total:sermons.length,published,unpublished,missing,recentUnpublished,targeted};
}
function diagnosticsCard(){
  const d=diagnostics();
  const warning=d.targeted.length||d.recentUnpublished.length;
  return `<section id="nh7SermonIntegrityV421" class="panel-card" style="border-color:${warning?'#f59e0b':'#b7e4c7'}"><div class="req-head"><div><h3>${warning?'⚠️':'✅'} ${escaped(label('سلامت انتشار فایل‌های صوتی','Audio publication health','Provjera objave audio sadržaja'))}</h3><p class="muted small">${escaped(label('این بررسی فقط موعظه‌ها و فایل‌های صوتی را کنترل می‌کند و به بخش‌های دیگر پنل دست نمی‌زند.','This check is limited to sermons and audio files; it does not change other panel modules.','Ova provjera obuhvaća samo propovijedi i audio zapise.'))}</p></div><span class="pill ${warning?'pending':'approved'}">v4.2.1</span></div><div class="exam-results-grid"><div class="stat"><b>${d.total}</b><span>${escaped(label('کل موارد','Total','Ukupno'))}</span></div><div class="stat"><b>${d.published}</b><span>${escaped(label('منتشرشده','Published','Objavljeno'))}</span></div><div class="stat ${d.unpublished?'alert-stat':''}"><b>${d.unpublished}</b><span>${escaped(label('منتشرنشده','Unpublished','Neobjavljeno'))}</span></div><div class="stat ${d.missing?'alert-stat':''}"><b>${d.missing}</b><span>${escaped(label('بدون فایل/لینک','No source','Bez izvora'))}</span></div></div>${warning?`<div class="notice"><strong>${escaped(label('فایل صوتی منتشرنشده اخیر پیدا شد: ','Recent unpublished audio found: ','Pronađen je nedavno neobjavljeni audio: '))}${d.recentUnpublished.length}</strong></div>`:''}<div class="actions"><button type="button" class="btn primary" onclick="nh7RepairRecentSermonVisibilityV421()">🔎 ${escaped(label('بررسی و اصلاح نمایش موارد اخیر','Check and repair recent visibility','Provjeri i popravi nedavne zapise'))}</button><button type="button" class="btn secondary" onclick="Promise.resolve(loadAll(true)).then(()=>render())">⟳ ${escaped(label('تازه‌سازی وضعیت','Refresh status','Osvježi status'))}</button></div></section>`;
}
// Owner-only v581 language editor; the legacy publication form and diagnostics above
// remain independent. No automatic catalog fetch, save, upload, or public approval.
const LANGS=['fa','en','hr'], PAGE=20, COVER_LIMIT=5*1024*1024;
const freshLangEditor=()=>({generation:null,open:false,loaded:false,busy:false,stale:false,query:'',offset:0,more:false,items:[],row:null,draft:{},message:''});
let languageEditor=freshLangEditor();
const authority=()=>window.NH7AdminAuthorityWave3?.snapshot?.();
const isOwner=()=>authority()?.is_owner===true&&authority()?.mode==='owner';
const validId=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
function currentEditor(){const a=authority();if(!a?.is_owner||a.mode!=='owner'||languageEditor.generation!==a.generation)languageEditor=freshLangEditor();if(a?.is_owner&&a.mode==='owner')languageEditor.generation=a.generation;return languageEditor}
const editorAlive=e=>isOwner()&&e===languageEditor&&authority().generation===e.generation;
const languageName=l=>({fa:label('فارسی','Persian','Perzijski'),en:label('انگلیسی','English','Engleski'),hr:label('کرواتی','Croatian','Hrvatski')})[l];
const txt=(row,key)=>clean(row?.[key+'_'+(typeof lang==='string'?lang:'en')]||row?.[key+'_en']||row?.[key+'_fa']||row?.[key+'_hr']||'');
const issueCopy=()=>label('عملیات تأیید نشد. اطلاعات را تازه‌سازی کنید؛ هیچ ذخیرهٔ دوباره‌ای خودکار انجام نمی‌شود.','Could not verify the operation. Refresh before retrying; no automatic save.','Operacija nije potvrđena. Osvježite prije ponovnog pokušaja; nema automatskog spremanja.');
const coverRoot=()=>String(SUPABASE_URL)+'/storage/v1/object/public/nh7-sermon-covers/';
function validCover(v){if(v==='')return true;if(typeof v!=='string'||!v.startsWith(coverRoot()))return false;const path=v.slice(coverRoot().length);return path.length<=1024&&path.length>0&&/^[^/%?#\\\x00-\x1f]+(?:\/[^/%?#\\\x00-\x1f]+)*\.(?:png|webp|jpe?g|avif)$/i.test(path)&&!path.split('/').some(x=>x==='.'||x==='..')}
function canPublish(row){return row?.is_published===true&&row?.school_private!==true&&row?.category_active===true&&row?.audio_available===true}
function normalizedDirectory(raw){
 if(raw?.contract!==581||!Array.isArray(raw.items)||raw.items.length>PAGE||typeof raw.has_more!=='boolean'||!Number.isInteger(raw.offset)||raw.limit!==PAGE)throw new Error('sermon_contract_unavailable');
 for(const r of raw.items){if(!validId(r.id)||!(/^[a-f0-9]{32}$/).test(r.revision)||!Array.isArray(r.classifications)||!Array.isArray(r.suggested_languages)||r.classifications.some(x=>!LANGS.includes(x.audio_language)||typeof x.public_listening!=='boolean'||typeof x.eligible!=='boolean'||!validCover(x.approved_cover_url||''))||new Set(r.classifications.map(x=>x.audio_language)).size!==r.classifications.length||r.suggested_languages.some(x=>!LANGS.includes(x))||!validCover(r.existing_cover_url||''))throw new Error('invalid_sermon_contract')}
 return raw;
}
function action(name,copy,extra=''){return '<button type="button" class="btn secondary" data-nh7-lang-action="'+name+'" '+extra+'>'+escaped(copy)+'</button>'}
function openCard(){if(!isOwner())return '';const e=currentEditor();return '<section class="panel-card" id="nh7SermonLanguageV581"><h3>'+escaped(label('زبان و کاور موعظه‌ها','Sermon languages and covers','Jezici i naslovnice propovijedi'))+'</h3><p class="muted small">'+escaped(label('یک ضبط، چند زبان؛ هر زبان کاور و اجازهٔ شنیدن مستقل دارد.','One recording, multiple languages; separate cover and guest access per language.','Jedan zapis, više jezika; zasebna naslovnica i pristup gostima za svaki jezik.'))+'</p>'+editorBody(e)+'</section>'}
// Stable identities prevent the generic Admin form snapshot from mixing checkbox and URL values.
function editorBody(e){
 const disabled=e.busy?'disabled':'';
 const notice=e.message?'<p role="status" class="notice small">'+escaped(e.message)+'</p>':'';
 if(!e.open)return action('open',label('مدیریت زبان‌ها','Manage languages','Upravljanje jezicima'));
 if(!e.loaded)return notice+'<div class="actions">'+action('refresh',label('بارگیری اطلاعات','Load directory','Učitaj popis'),disabled)+action('close',label('بستن','Close','Zatvori'),disabled)+'</div>';
 const r=e.row;
 const cards=e.items.map(x=>'<article class="request-card" style="min-width:0"><strong style="overflow-wrap:anywhere">'+escaped(txt(x,'title')||x.id)+'</strong><div class="muted small">'+escaped(txt(x,'category_name')||label('بدون دسته','No category','Bez kategorije'))+' · '+escaped(x.school_private?label('مدرسه؛ خصوصی','School; private','Škola; privatno'):x.classifications.length?x.classifications.map(z=>languageName(z.audio_language)+(z.eligible?' ✓':'')).join(' · '):label('زبان تأیید نشده','Unclassified','Neklasificirano'))+'</div>'+action('edit',label('زبان و کاور','Language & cover','Jezik i naslovnica'),'data-id="'+escaped(x.id)+'" '+disabled)+'</article>').join('');
 const list='<div class="grid2" style="align-items:center"><input type="search" id="nh7-v581-directory-query" data-sermon-language-query maxlength="100" value="'+escaped(e.query)+'" placeholder="'+escaped(label('عنوان یا دسته','Title or category','Naslov ili kategorija'))+'" '+disabled+'>'+action('search',label('جستجو','Search','Traži'),disabled)+'</div><div class="actions">'+action('previous',label('قبلی','Previous','Prethodno'),e.offset===0||e.busy?'disabled':'')+action('next',label('بعدی','Next','Sljedeće'),!e.more||e.busy?'disabled':'')+'<span class="muted small">'+(e.offset+1)+'–'+(e.offset+e.items.length)+'</span>'+action('refresh',label('تازه‌سازی','Refresh','Osvježi'),disabled)+action('close',label('بستن','Close','Zatvori'),disabled)+'</div>';
 if(!r)return notice+list+('<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px">'+cards+'</div>');
 const locked=!canPublish(r),status=r.school_private?label('تکالیف مدرسه خصوصی می‌ماند.','School assignments remain private.','Školski zadaci ostaju privatni.'):locked?label('تا زمان تأیید رکورد و فایل صوتی، دسترسی عمومی ممکن نیست.','Guest access is unavailable until recording and publication are valid.','Pristup gostima nije moguć dok zapis i objava nisu valjani.'):'';
 const suggest=r.suggested_languages.length?action('suggest',label('انتخاب پیشنهادی دسته: ','Category suggestion: ','Prijedlog kategorije: ')+r.suggested_languages.map(languageName).join(' + '),disabled):'';
 const sections=LANGS.map(l=>{
  const fieldId='nh7-v581-'+r.id+'-'+l+'-';
  const d=e.draft[l],old=r.classifications.find(x=>x.audio_language===l),off=!d.selected||e.busy||e.stale?'disabled':'';
  return '<article class="request-card" style="min-width:0"><h4 style="margin:2px 0 12px">'+escaped(languageName(l))+'</h4><div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;min-height:62px">'+(d.cover&&validCover(d.cover)?'<img alt="" loading="lazy" src="'+escaped(d.cover)+'" style="width:56px;height:56px;border-radius:10px;object-fit:cover">':'<div aria-hidden="true" style="width:56px;height:56px;border-radius:10px;background:var(--line,#e6efee);display:grid;place-items:center;flex:none">♫</div>')+'<span class="muted small">'+escaped(d.file?label('فایل جدید در انتظار ذخیره','New file pending save','Nova datoteka čeka spremanje'):d.cover?label('کاور انتخاب‌شده','Selected cover','Odabrana naslovnica'):label('بدون کاور اختصاصی','No dedicated cover','Bez posebne naslovnice'))+'</span></div><label style="display:flex;align-items:center;gap:9px;min-height:44px"><input style="width:auto;flex:none;margin:0" type="checkbox" id="'+fieldId+'select" data-lng-select="'+l+'" '+(d.selected?'checked':'')+' '+(old||e.busy||e.stale?'disabled':'')+'> '+escaped(label('زبان واقعی ضبط تأیید شده','Confirm spoken language','Potvrdi govorni jezik'))+'</label><label style="display:flex;align-items:center;gap:9px;min-height:44px"><input style="width:auto;flex:none;margin:0" type="checkbox" id="'+fieldId+'public" data-lng-public="'+l+'" '+(d.public_listening?'checked':'')+' '+(off||locked&&!d.public_listening?'disabled':'')+'> '+escaped(label('شنیدن بدون ثبت‌نام','Guest listening','Slušanje bez računa'))+'</label>'+(old?.public_listening&&!old.eligible?'<p class="muted small">'+escaped(label('نیاز به بازبینی مجدد فایل دارد.','Recording needs re-review.','Zapis zahtijeva ponovni pregled.'))+'</p>'+action('reapprove',label('تأیید مجدد این زبان','Reconfirm this language','Ponovno potvrdi ovaj jezik'),'data-lang="'+l+'" '+(off||locked?'disabled':'')):'')+'<label class="muted small">'+escaped(label('آدرس کاور این زبان یا خالی برای پیش‌فرض','Cover URL for this language, or blank for placeholder','URL naslovnice ovog jezika ili prazno za zamjenu'))+'<input type="url" id="'+fieldId+'cover" data-lng-cover="'+l+'" dir="ltr" value="'+escaped(d.cover)+'" '+off+'></label>'+(r.existing_cover_url?action('reuse',label('استفاده آگاهانه از کاور فعلی','Explicitly use existing cover','Izričito upotrijebi postojeću naslovnicu'),'data-lang="'+l+'" '+off):'')+'<p class="muted small">'+escaped(label('فایل کاور مستقل (حداکثر ۵ مگابایت؛ عمومی)','Separate cover file (max 5 MB; public)','Zasebna naslovnica (najviše 5 MB; javna)'))+'</p><input type="file" id="'+fieldId+'file" data-lng-file="'+l+'" accept="image/png,image/jpeg,image/webp,image/avif" '+off+'><span class="muted small" style="overflow-wrap:anywhere">'+escaped(d.file?.name||'')+'</span></article>';
 }).join('');
 const save=action('save',label('بررسی و ذخیرهٔ زبان‌ها','Review & save languages','Pregledaj i spremi jezike'),e.busy||e.stale?'disabled':'');
 return notice+'<div class="actions">'+action('back',label('بازگشت به فهرست','Back to list','Natrag na popis'),disabled)+'</div><h4 style="overflow-wrap:anywhere">'+escaped(txt(r,'title')||r.id)+'</h4><div class="muted small">'+escaped(txt(r,'category_name'))+'</div>'+(status?'<p class="notice small">'+escaped(status)+'</p>':'')+suggest+'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin-top:12px">'+sections+'</div><div class="actions">'+save+action('reload',label('بازخوانی رکورد','Reload recording','Ponovno učitaj zapis'),disabled)+'</div>';
}
function redraw(e){if(!editorAlive(e))return;const root=document.getElementById('nh7SermonLanguageV581');if(!root)return;root.innerHTML='<h3>'+escaped(label('زبان و کاور موعظه‌ها','Sermon languages and covers','Jezici i naslovnice propovijedi'))+'</h3><p class="muted small">'+escaped(label('یک ضبط، چند زبان؛ هر زبان کاور و اجازهٔ شنیدن مستقل دارد.','One recording, multiple languages; separate cover and guest access per language.','Jedan zapis, više jezika; zasebna naslovnica i pristup gostima za svaki jezik.'))+'</p>'+editorBody(e)}
function selectRecord(e,row){e.row=row;e.stale=false;e.draft=Object.fromEntries(LANGS.map(l=>{const x=row.classifications.find(z=>z.audio_language===l);return[l,{selected:!!x,public_listening:x?.public_listening===true,cover:x?.approved_cover_url||'',file:null,reapprove:false}]}))}
function changed(e){return e.row?LANGS.filter(l=>{const d=e.draft[l],old=e.row.classifications.find(x=>x.audio_language===l);return d.selected&&(!old||d.public_listening!==old.public_listening||d.cover!==(old.approved_cover_url||'')||d.file||d.reapprove)}):[]}
function discard(e){return !changed(e).length||confirm(label('تغییرات ذخیره نشده کنار گذاشته شوند؟','Discard unsaved language changes?','Odbaciti nespremljene jezične izmjene?'))}
async function loadLanguages(e,{id=null,offset=e.offset}={}){
 if(!editorAlive(e)||e.busy)return;e.busy=true;e.message=label('در حال بررسی…','Checking…','Provjera…');redraw(e);
 try{const raw=normalizedDirectory(await adminRpc('nh7_admin_sermon_classifications_v581',{p_limit:PAGE,p_offset:id?0:offset,p_sermon_id:id,p_query:id?null:e.query||null}));if(!editorAlive(e))return;
  if(id){if(raw.items.length!==1||raw.items[0].id!==id)throw new Error('sermon_missing');selectRecord(e,raw.items[0])}
  else{if(raw.offset!==offset)throw new Error('sermon_page_mismatch');e.items=raw.items;e.offset=raw.offset;e.more=raw.has_more;e.row=null;e.draft={};e.loaded=true}
  e.message='';
 }catch(_){if(!editorAlive(e))return;e.message=label('قرارداد مدیریت زبان در دسترس نیست یا دسترسی تأیید نشد؛ تغییری انجام نشد.','Language management is unavailable or access was not verified; nothing changed.','Upravljanje jezicima nije dostupno ili pristup nije potvrđen; ništa nije promijenjeno.');if(e.row)e.stale=true}
 finally{if(editorAlive(e)){e.busy=false;redraw(e)}}
}
const MIME_EXT={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/avif':'avif'};
async function validateImage(file){
 if(!file||!MIME_EXT[file.type]||file.size<12||file.size>COVER_LIMIT)throw new Error('invalid_cover_file');
 const b=new Uint8Array(await file.slice(0,32).arrayBuffer()),ascii=(a,n)=>String.fromCharCode(...b.slice(a,a+n));const ext=MIME_EXT[file.type];
 if(!(ext==='png'&&b[0]===137&&ascii(1,3)==='PNG'||ext==='jpg'&&b[0]===255&&b[1]===216&&b[2]===255||ext==='webp'&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'||ext==='avif'&&ascii(4,4)==='ftyp'&&ascii(8,4)==='avif'))throw new Error('invalid_cover_signature');
 const bitmap=await createImageBitmap(file);try{if(bitmap.width>4096||bitmap.height>4096||!bitmap.width||!bitmap.height)throw new Error('invalid_cover_dimensions')}finally{bitmap.close()}
 return ext;
}
async function uploadLanguageCover(e,l,file,ext){
 if(!editorAlive(e))throw new Error('stale_owner');
 // Separate from the legacy sermons/ cleanup prefix; no overwrite, private audio untouched.
 const path='language-covers/'+e.row.id+'/'+l+'/'+crypto.randomUUID()+'.'+ext;
 const resp=await fetchWithTimeout(SUPABASE_URL+'/storage/v1/object/nh7-sermon-covers/'+path,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'x-upsert':'false','Content-Type':file.type},body:file},30000);
 if(!editorAlive(e)||!resp.ok)throw new Error('cover_upload_unverified');
 return coverRoot()+path;
}
async function saveLanguages(e){
 if(!editorAlive(e)||!e.row||e.busy||e.stale)return;const edits=changed(e);if(!edits.length){e.message=label('تغییری برای ذخیره نیست.','No changes to save.','Nema izmjena za spremanje.');redraw(e);return}
 for(const l of edits){const d=e.draft[l];if(!validCover(d.cover)||d.public_listening&&!canPublish(e.row)){e.message=label('کاور یا وضعیت انتشار نامعتبر است؛ ذخیره نشد.','Invalid cover or publication status; not saved.','Nevaljana naslovnica ili status objave; nije spremljeno.');redraw(e);return}}
 const summary=edits.map(l=>languageName(l)+' — '+(e.draft[l].public_listening?label('عمومی','Guest access','Pristup gostima'):label('خصوصی','Not public','Nije javno'))).join('\n');
 if(!confirm(label('تأیید نهایی زبان و دسترسی (کاور آپلودی عمومی است):','Confirm language and guest access (uploaded covers are public):','Potvrdi jezik i pristup gostima (prenesene naslovnice su javne):')+'\n'+summary))return;
 const id=e.row.id,revision=e.row.revision;e.busy=true;e.message=label('در حال ذخیرهٔ بررسی‌شده…','Saving reviewed changes…','Spremanje provjerenih izmjena…');redraw(e);
 let acknowledged=false,saveSent=false;
 try{
  // Recheck the exact review state and owner before any Storage request.
  const check=normalizedDirectory(await adminRpc('nh7_admin_sermon_classifications_v581',{p_limit:PAGE,p_offset:0,p_sermon_id:id,p_query:null}));if(!editorAlive(e))return;if(check.items.length!==1||check.items[0].id!==id||check.items[0].revision!==revision)throw new Error('sermon_review_changed');
  const exts={};for(const l of edits){const d=e.draft[l];if(d.file)exts[l]=await validateImage(d.file);if(!editorAlive(e))return}
  for(const l of edits){const d=e.draft[l];if(d.file){d.cover=await uploadLanguageCover(e,l,d.file,exts[l]);d.file=null;if(!editorAlive(e))return}}
  const changes=edits.map(l=>({audio_language:l,public_listening:e.draft[l].public_listening,cover_url:e.draft[l].cover||null}));
  saveSent=true;const saved=await adminRpc('nh7_admin_sermon_save_languages_v581',{p_sermon_id:id,p_expected_revision:revision,p_changes:changes});if(!editorAlive(e))return;if(saved?.contract!==581||saved.id!==id||saved.saved!==changes.length)throw new Error('save_unverified');acknowledged=true;
  const verify=normalizedDirectory(await adminRpc('nh7_admin_sermon_classifications_v581',{p_limit:PAGE,p_offset:0,p_sermon_id:id,p_query:null}));if(!editorAlive(e))return;
  const row=verify.items[0];if(verify.items.length!==1||row.id!==id||!changes.every(c=>row.classifications.some(x=>x.audio_language===c.audio_language&&x.public_listening===c.public_listening&&x.approved_cover_url===c.cover_url&&(!c.public_listening||x.eligible))))throw new Error('save_verification_failed');
  e.items=e.items.map(x=>x.id===id?row:x);selectRecord(e,row);e.message=label('زبان‌ها و کاورها ذخیره و تأیید شدند.','Languages and covers saved and verified.','Jezici i naslovnice spremljeni su i potvrđeni.');
 }catch(error){if(!editorAlive(e))return;e.stale=saveSent||/sermon_review_changed|save_unverified|save_verification_failed/.test(String(error?.message||error));e.message=acknowledged?label('سرور ذخیره را پذیرفت، اما تأیید نهایی ممکن نبود؛ ابتدا بازخوانی کنید.','Server accepted the save, but final verification failed; reload first.','Poslužitelj je prihvatio spremanje, ali završna provjera nije uspjela; najprije osvježite.'):issueCopy()}
 finally{if(editorAlive(e)){e.busy=false;redraw(e)}}
}
document.addEventListener('input',ev=>{const n=ev.target,e=currentEditor();if(!n.closest?.('#nh7SermonLanguageV581')||!editorAlive(e)||e.busy||e.stale)return;if(n.matches('[data-sermon-language-query]'))e.query=n.value.slice(0,100);else if(e.row&&LANGS.includes(n.dataset.lngCover)){const d=e.draft[n.dataset.lngCover];if(d.selected){d.cover=n.value.trim();d.file=null}}});
document.addEventListener('change',ev=>{const n=ev.target,e=currentEditor();if(!n.closest?.('#nh7SermonLanguageV581')||!editorAlive(e)||e.busy||e.stale||!e.row)return;const l=n.dataset.lngSelect||n.dataset.lngPublic||n.dataset.lngFile;if(!LANGS.includes(l))return;const d=e.draft[l];if(n.hasAttribute('data-lng-select')){if(!e.row.classifications.some(x=>x.audio_language===l))d.selected=n.checked;if(!d.selected){d.public_listening=false;d.cover='';d.file=null}}else if(n.hasAttribute('data-lng-public')){d.public_listening=d.selected&&n.checked&&canPublish(e.row);d.reapprove=d.public_listening}else if(n.hasAttribute('data-lng-file')&&d.selected){d.file=n.files?.[0]||null}redraw(e)});
document.addEventListener('click',ev=>{const n=ev.target.closest?.('[data-nh7-lang-action]');if(!n||!n.closest('#nh7SermonLanguageV581'))return;ev.preventDefault();ev.stopPropagation();const e=currentEditor();if(!editorAlive(e)||e.busy)return;
 const a=n.dataset.nh7LangAction;if(a==='open'){e.open=true;void loadLanguages(e,{offset:0})}else if(a==='close'){if(discard(e)){languageEditor=freshLangEditor();currentEditor();redraw(languageEditor)}}else if(a==='search'||a==='previous'||a==='next'||a==='refresh'){if(discard(e))void loadLanguages(e,{offset:a==='next'?e.offset+PAGE:a==='previous'?Math.max(0,e.offset-PAGE):a==='search'?0:e.offset})}else if(a==='edit'&&validId(n.dataset.id)&&discard(e))void loadLanguages(e,{id:n.dataset.id});else if(a==='back'&&discard(e)){e.row=null;e.draft={};e.stale=false;e.message='';redraw(e)}else if(a==='reload'&&e.row&&discard(e))void loadLanguages(e,{id:e.row.id});else if(a==='suggest'&&e.row&&!e.stale){for(const l of e.row.suggested_languages)e.draft[l].selected=true;redraw(e)}else if(a==='reuse'&&e.row&&!e.stale&&LANGS.includes(n.dataset.lang)&&e.draft[n.dataset.lang].selected){e.draft[n.dataset.lang].cover=e.row.existing_cover_url||'';e.draft[n.dataset.lang].file=null;redraw(e)}else if(a==='reapprove'&&e.row&&!e.stale&&canPublish(e.row)&&LANGS.includes(n.dataset.lang)){const d=e.draft[n.dataset.lang];d.selected=true;d.public_listening=true;d.reapprove=true;e.message=label('تأیید مجدد در انتظار ذخیره است.','Reconfirmation is pending save.','Ponovna potvrda čeka spremanje.');redraw(e)}else if(a==='save')void saveLanguages(e);
},true);
window.addEventListener('nh7-admin-clear-wave3',()=>{languageEditor=freshLangEditor()});
window.addEventListener('nh7-admin-access-wave3',()=>{if(!isOwner())languageEditor=freshLangEditor()});

function wrappedRenderSermons(){
  const html=originalRenderSermons.apply(this,arguments);
  return diagnosticsCard()+openCard()+html;
}

async function repairRecent(){
  if(repairRecent.__busy)return;
  repairRecent.__busy=true;
  try{
    setPanelMessage(label('در حال بررسی فایل‌های صوتی اخیر…','Checking recent audio files…','Provjera nedavnih audio zapisa…'));
    const [categories,sermons]=await Promise.all([readCategories(),readSermons()]);
    try{state.categories=categories;state.sermons=sermons}catch(_){}
    const categoryMap=new Map(categories.map(category=>[String(category?.id),category]));
    const recent=sermons.filter(row=>isRecent(row)&&hasSource(row)&&row?.is_published!==true);
    const targeted=recent.filter(row=>isTargetCategory(categoryMap.get(String(row?.category_id))));
    const candidates=targeted.length?targeted:recent;
    if(!candidates.length){
      alert(label('هیچ فایل صوتی منتشرنشده‌ای در ۱۴ روز اخیر پیدا نشد. وضعیت انتشار رکوردهای اخیر سالم است.','No unpublished audio was found in the last 14 days. Recent publication status is healthy.','U posljednjih 14 dana nije pronađen neobjavljeni audio.'));
      return;
    }
    const preview=candidates.slice(0,20).map((row,index)=>`${index+1}. ${sermonTitle(row)} — ${categoryName(categoryMap.get(String(row?.category_id)))}`).join('\n');
    const question=label(`این موارد فایل صوتی دارند ولی منتشر نشده‌اند و در اپ نمایش داده نمی‌شوند:\n\n${preview}\n\nاین ${candidates.length} مورد منتشر شوند؟`,`These items have audio but are unpublished, so they cannot appear in the app:\n\n${preview}\n\nPublish these ${candidates.length} items?`,`Ovi zapisi imaju audio, ali nisu objavljeni:\n\n${preview}\n\nObjaviti ${candidates.length} zapisa?`);
    if(!confirm(question))return;
    const repaired=[],failed=[];
    for(const row of candidates){
      try{
        const latest=await publishSermon(row);
        const result=await verifyOne(latest||row,{intendedPublished:true,selectedAudio:Boolean(clean(row.audio_url))});
        if(result.ok)repaired.push(result.row);else failed.push(`${sermonTitle(row)}: ${issueText(result)}`);
      }catch(error){failed.push(`${sermonTitle(row)}: ${clean(error?.message||error)}`)}
    }
    const fresh=await readSermons();
    try{state.sermons=fresh}catch(_){}
    try{if(typeof render==='function')render()}catch(_){}
    if(failed.length){
      alert(label(`منتشر شد: ${repaired.length}\nنیازمند بررسی: ${failed.length}\n\n${failed.slice(0,12).join('\n')}`,`Published: ${repaired.length}\nNeeds attention: ${failed.length}\n\n${failed.slice(0,12).join('\n')}`,`Objavljeno: ${repaired.length}\nPotrebna provjera: ${failed.length}\n\n${failed.slice(0,12).join('\n')}`));
    }else{
      alert(label(`${repaired.length} فایل صوتی منتشر و دسترسی آنها تأیید شد. اکنون باید در اپ کاربران نمایش داده شوند.`,`${repaired.length} audio items were published and verified. They should now appear in the user app.`,`Objavljeno i potvrđeno audio zapisa: ${repaired.length}. Sada bi trebali biti vidljivi u aplikaciji.`));
    }
  }catch(error){
    console.error('[NH7 sermon integrity] repair failed',error);
    alert(label(`بررسی و اصلاح انجام نشد: ${clean(error?.message||error)}`,`Check and repair failed: ${clean(error?.message||error)}`,`Provjera i popravak nisu uspjeli: ${clean(error?.message||error)}`));
  }finally{repairRecent.__busy=false}
}

function install(){
  if(installing)return;
  installing=true;
  try{
    if(typeof saveSermon!=='function'||typeof uploadBulkSermonAudio!=='function'||typeof renderSermons!=='function'||typeof authFetch!=='function')return false;
    if(!originalSave)originalSave=saveSermon;
    if(!originalBulk)originalBulk=uploadBulkSermonAudio;
    if(!originalRenderSermons)originalRenderSermons=renderSermons;
    if(saveSermon!==wrappedSaveSermon)saveSermon=window.saveSermon=wrappedSaveSermon;
    if(uploadBulkSermonAudio!==wrappedBulkUpload)uploadBulkSermonAudio=window.uploadBulkSermonAudio=wrappedBulkUpload;
    if(renderSermons!==wrappedRenderSermons)renderSermons=window.renderSermons=wrappedRenderSermons;
    window.nh7RepairRecentSermonVisibilityV421=repairRecent;
    window.NH7_ADMIN_SERMON_INTEGRITY_VERSION=VERSION;
    installed=true;
    try{if(typeof render==='function')render()}catch(_){}
    return true;
  }finally{installing=false}
}

let attempts=0;
const timer=setInterval(()=>{attempts++;if(install()||attempts>120)clearInterval(timer)},250);
window.addEventListener('pageshow',install);
window.addEventListener('focus',install);
setTimeout(install,0);
})();
