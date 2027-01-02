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


// Magazine publication is a separate owner-only Content editor. It saves only
// metadata to the reviewed contract; the website remains the single PDF source.
const MAG_MONTH=/^(20[2-9][0-9]|2100)-(0[1-9]|1[0-2])$/,MAG_SHA=/^[a-f0-9]{64}$/,MAG_LANG=['fa','en','hr'];
// Review-only kill switch: do not activate until the exact project gateway,
// isolated inspector, CORS and staging/device tests are approved. No URL from UI/storage.
const MAG_VERIFY_ENABLED=false;
const MAG_VERIFY_PATH='/functions/v1/nh7-magazine-verify-v582';
const newMagazineEditor=()=>({generation:null,open:false,busy:false,stale:false,month:'',query:'',revision:0,loaded:false,items:[],message:'',draft:{},original:{},verifyAbort:null});
let magazineEditor=newMagazineEditor(),originalRenderDailyContent;
function currentMagazine(){const a=authority();if(!a?.is_owner||a.mode!=='owner'||magazineEditor.generation!==a.generation){magazineEditor.verifyAbort?.abort();magazineEditor=newMagazineEditor()}if(a?.is_owner&&a.mode==='owner')magazineEditor.generation=a.generation;return magazineEditor}
const magazineAlive=e=>isOwner()&&e===magazineEditor&&authority().generation===e.generation;
const magCopy=(fa,en,hr)=>escaped(label(fa,en,hr));
const blankMag=l=>({language:l,title:'',sha:'',bytes:'',pages:'',cover_sha:'',published:false,verified:false,legacy:false});
function parseMagDirectory(raw,month=null){
 if(raw?.contract!==582||!Array.isArray(raw.items)||raw.items.length>12||!(raw.next_month===null||MAG_MONTH.test(raw.next_month)))throw Error('magazine_contract');
 const seen=new Set();for(const m of raw.items){if(!MAG_MONTH.test(m.month)||seen.has(m.month)||month&&m.month!==month||!Number.isInteger(m.revision)||m.revision<1||!Array.isArray(m.issues)||m.issues.length>3)throw Error('magazine_contract');seen.add(m.month);const langs=new Set();for(const r of m.issues){if(!MAG_LANG.includes(r.language)||langs.has(r.language)||typeof r.title!=='string'||!r.title.trim()||r.title.length>160||!MAG_SHA.test(r.sha)||!MAG_SHA.test(r.cover_sha)||!Number.isInteger(r.bytes)||r.bytes<10||r.bytes>20971520||!Number.isInteger(r.pages)||r.pages<1||r.pages>300||typeof r.published!=='boolean'||typeof r.verified!=='boolean'||typeof r.legacy!=='boolean'||r.published&&!r.verified)throw Error('magazine_contract');langs.add(r.language)}}
 return raw;
}
function magPayload(d){return{language:d.language,title:d.title.trim(),sha:d.sha,bytes:Number(d.bytes),pages:Number(d.pages),cover_sha:d.cover_sha,published:d.published}}
function magChanged(e){return MAG_LANG.filter(l=>{const d=e.draft[l];if(!d)return false;const old=e.original[l];return old?JSON.stringify(magPayload(d))!==JSON.stringify(magPayload(old)):!!(d.title||d.sha||d.cover_sha||d.bytes||d.pages||d.published)})}
function magDiscard(e){return !magChanged(e).length||confirm(label('تغییرات ذخیره نشده کنار گذاشته شوند؟','Discard unsaved magazine changes?','Odbaciti nespremljene izmjene časopisa?'))}
function magAssetMatch(e,l){const d=e.draft[l],o=e.original[l];return !!(o?.verified&&d&&d.sha===o.sha&&Number(d.bytes)===Number(o.bytes)&&Number(d.pages)===Number(o.pages)&&d.cover_sha===o.cover_sha)}
function validMagPayload(c){return MAG_LANG.includes(c.language)&&c.title&&c.title.length<=160&&!/[\x00-\x1f]/.test(c.title)&&MAG_SHA.test(c.sha)&&MAG_SHA.test(c.cover_sha)&&Number.isInteger(c.bytes)&&c.bytes>=10&&c.bytes<=20971520&&Number.isInteger(c.pages)&&c.pages>=1&&c.pages<=300&&typeof c.published==='boolean'}
function magCanVerify(e,l){const o=e.original[l];return MAG_VERIFY_ENABLED&&magazineAlive(e)&&e.loaded&&!e.busy&&!e.stale&&e.revision>0&&!!o&&!o.verified&&!o.published&&validMagPayload(magPayload(o))&&!magChanged(e).length}
function magVerifyControls(e,l,verified){
 if(verified)return '';
 const copy=MAG_VERIFY_ENABLED?label('تأیید فایل اصلی','Verify original','Provjeri izvornik'):label('بررسی امن هنوز در دسترس نیست','Secure verification not available yet','Sigurna provjera još nije dostupna');
 return action('mag-verify',copy,'id="nh7-mag-'+e.month+'-'+l+'-verify" data-mag-verify="'+l+'" '+(magCanVerify(e,l)?'':'disabled'));
}
function updateMagVerifyButtons(e){for(const b of document.querySelectorAll('#nh7MagazineAdminV582 [data-mag-verify]'))b.disabled=!magCanVerify(e,b.dataset.magVerify)}
function magInput(e,l,field,copy,type='text',extra=''){
 const d=e.draft[l];return '<label style="display:grid;gap:4px;min-width:0">'+copy+'<input id="nh7-mag-'+e.month+'-'+l+'-'+field+'" type="'+type+'" dir="'+(field==='title'?'auto':'ltr')+'" data-mag-l="'+l+'" data-mag-field="'+field+'" value="'+escaped(d[field])+'" '+extra+' '+(e.busy||e.stale?'disabled':'')+'></label>';
}
function magazineBody(e){
 const disabled=e.busy?'disabled':'',notice=(e.message?'<p role="status" class="notice small">'+escaped(e.message)+'</p>':'')+(e.verifyAbort?action('mag-cancel-verify',label('توقف بررسی','Cancel verification','Otkaži provjeru'),'id="nh7-mag-cancel-verify"'):'');
 if(!e.open)return action('mag-open',label('مدیریت مجلات','Manage magazines','Upravljanje časopisima'));
 const monthControl='<div class="grid2" style="align-items:end"><label style="min-width:0">'+magCopy('شمارهٔ ماه','Issue month','Mjesec izdanja')+'<input id="nh7-mag-month-query" dir="ltr" type="month" value="'+escaped(e.query)+'" data-mag-month '+disabled+'></label>'+action('mag-load',label('باز کردن ماه','Open month','Otvori mjesec'),disabled)+'</div>';
 const list='<div style="display:flex;flex-wrap:wrap;gap:6px">'+e.items.map(x=>action('mag-select',x.month,'data-mag-month-value="'+x.month+'" '+disabled)).join('')+'</div>';
 const header=notice+monthControl+list+'<div class="actions">'+action('mag-list',label('شماره‌های اخیر','Recent issues','Nedavna izdanja'),disabled)+action('mag-close',label('بستن','Close','Zatvori'),disabled)+'</div>';
 if(!e.loaded)return header;
 const cards=MAG_LANG.map(l=>{const d=e.draft[l],verified=magAssetMatch(e,l),on=verified&&d.published;return '<article class="request-card" style="min-width:0;display:grid;gap:8px"><h4 style="margin:2px 0">'+escaped(languageName(l))+'</h4><p class="muted small" data-mag-status="'+l+'">'+(verified?magCopy('فایل اصلی تأییدشده','Verified original','Provjereni izvornik'):magCopy('در انتظار تأیید فایل اصلی','Awaiting original asset verification','Čeka provjeru izvornika'))+'</p>'+
 magInput(e,l,'title',magCopy('عنوان','Title','Naslov'),'text','maxlength="160"')+
 '<label style="min-width:0">'+magCopy('انتخاب PDF اصلی (فقط محاسبهٔ اثر انگشت؛ بدون آپلود)','Choose original PDF (fingerprint only; no upload)','Odaberi izvorni PDF (samo otisak; bez prijenosa)')+'<input id="nh7-mag-'+e.month+'-'+l+'-pdf" type="file" accept="application/pdf,.pdf" data-mag-file="pdf" data-mag-l="'+l+'" '+(e.busy||e.stale?'disabled':'')+'></label>'+
 '<span class="muted small" style="overflow-wrap:anywhere">'+escaped(d.pdfName||'')+'</span>'+
 magInput(e,l,'pages',magCopy('تعداد صفحات اصلی','Original page count','Broj izvornih stranica'),'number','min="1" max="300"')+
 '<label style="min-width:0">'+magCopy('انتخاب کاور WebP (بدون آپلود)','Choose WebP cover (no upload)','Odaberi WebP naslovnicu (bez prijenosa)')+'<input id="nh7-mag-'+e.month+'-'+l+'-cover" type="file" accept="image/webp,.webp" data-mag-file="cover" data-mag-l="'+l+'" '+(e.busy||e.stale?'disabled':'')+'></label>'+
 '<span class="muted small" style="overflow-wrap:anywhere">'+escaped(d.coverName||'')+'</span><details id="nh7-mag-'+e.month+'-'+l+'-technical"><summary>'+magCopy('مشخصات فنی فایل','File details','Podaci datoteke')+'</summary>'+magInput(e,l,'sha','SHA-256 · PDF','text','maxlength="64" readonly')+magInput(e,l,'bytes',magCopy('حجم بایت','Bytes','Bajtovi'),'number','min="10" max="20971520" readonly')+magInput(e,l,'cover_sha','SHA-256 · WebP','text','maxlength="64" readonly')+'</details>'+
 '<label style="display:flex;align-items:center;gap:8px;min-height:44px"><input id="nh7-mag-'+e.month+'-'+l+'-published" type="checkbox" style="width:auto" data-mag-field="published" data-mag-l="'+l+'" '+(on?'checked':'')+' '+(!verified||e.busy||e.stale?'disabled':'')+'> '+magCopy('انتشار عمومی (بدون ثبت‌نام)','Publish publicly (no account)','Javno objavi (bez računa)')+'</label>'+magVerifyControls(e,l,verified)+'</article>'}).join('');
 return header+'<h4>'+escaped(e.month)+'</h4><p class="muted small">'+magCopy('نسخهٔ واقعی PDF روی وب‌سایت کلیسا باید جداگانه بررسی شود. پیش‌نویس اینجا بدون انتشار ذخیره می‌شود؛ پس از تأیید سرور می‌توانید زبان موردنظر را منتشر کنید.','The original PDF on the church website must be independently verified. Save a draft here; after server verification, explicitly publish the selected language.','Izvorni PDF na web-stranici crkve mora se neovisno provjeriti. Spremite nacrt ovdje; nakon provjere poslužitelja izričito objavite odabrani jezik.')+'</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px">'+cards+'</div><div class="actions">'+action('mag-save',label('بررسی و ذخیرهٔ ماه','Review & save month','Pregledaj i spremi mjesec'),e.busy||e.stale?'disabled':'')+'</div>';
}
function magazineCard(){if(!isOwner())return '';const e=currentMagazine();return '<section id="nh7MagazineAdminV582" data-mag-locale="'+escaped(typeof lang==='string'?lang:'en')+'" class="panel-card"><h3>'+magCopy('مجلات ماهانه · مدیریت انتشار','Monthly magazines · Publication','Mjesečni časopisi · Objava')+'</h3><p class="muted small">'+magCopy('فارسی، انگلیسی و کرواتی؛ یک نسخهٔ اصلی فایل در سایت کلیسا.','Persian, English and Croatian; one original file on the church website.','Perzijski, engleski i hrvatski; jedna izvorna datoteka na web-stranici crkve.')+'</p>'+magazineBody(e)+'</section>'}
function redrawMagazine(e){if(!magazineAlive(e))return;const root=document.getElementById('nh7MagazineAdminV582');if(!root)return;root.outerHTML=magazineCard()}
// A global form guard may defer its render when an input has focus. Refresh only
// this editor on locale changes, preserving the active stable field and draft.
new MutationObserver(()=>{const root=document.getElementById('nh7MagazineAdminV582');if(!root||root.dataset.magLocale===document.documentElement.lang)return;const e=currentMagazine();if(!magazineAlive(e))return;const a=document.activeElement,active=root.contains(a)?a.id:'',start=a?.selectionStart,end=a?.selectionEnd;redrawMagazine(e);const next=active&&document.getElementById(active);if(next&&!next.disabled){next.focus({preventScroll:true});try{if(start!==null&&start!==undefined)next.setSelectionRange(start,end)}catch{}}}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
function selectMagazineMonth(e,m,record){e.month=m;e.query=m;e.revision=record?.revision||0;e.loaded=true;e.stale=false;e.original=Object.fromEntries((record?.issues||[]).map(r=>[r.language,{...r}]));e.draft=Object.fromEntries(MAG_LANG.map(l=>[l,{...(e.original[l]||blankMag(l))}]))}
async function loadMagazine(e,m=null){
 if(!magazineAlive(e)||e.busy||m&&!MAG_MONTH.test(m))return;e.busy=true;e.message=label('در حال بررسی…','Checking…','Provjera…');redrawMagazine(e);
 try{const res=parseMagDirectory(await adminRpc('nh7_admin_magazine_months_v582',{p_limit:12,p_before_month:null,p_month:m}),m);if(!magazineAlive(e))return;if(m){if(res.items.length>1)throw Error('magazine_contract');selectMagazineMonth(e,m,res.items[0])}else{e.items=res.items;e.loaded=false;e.draft={};e.original={};e.stale=false}e.message=''}catch{if(magazineAlive(e))e.message=label('مدیریت مجلات در دسترس نیست یا داده تأیید نشد.','Magazine management is unavailable or could not be verified.','Upravljanje časopisima nije dostupno ili nije potvrđeno.')}
 finally{if(magazineAlive(e)){e.busy=false;redrawMagazine(e)}}
}
const digestMag=async file=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
async function chooseMagazineFile(e,l,kind,file){
 if(!file||!magazineAlive(e)||e.busy||e.stale||!e.draft[l])return;
 e.busy=true;e.message='';redrawMagazine(e);
 try{const sig=new Uint8Array(await file.slice(0,12).arrayBuffer()),ascii=(a,n)=>String.fromCharCode(...sig.slice(a,a+n));if(kind==='pdf'&&(file.size<12||file.size>20971520||ascii(0,5)!=='%PDF-')||kind==='cover'&&(file.size<12||file.size>2097152||ascii(0,4)!=='RIFF'||ascii(8,4)!=='WEBP'))throw Error('invalid_magazine_file');
 const sha=await digestMag(file);if(!magazineAlive(e))return;
 const d=e.draft[l];if(kind==='pdf'){d.sha=sha;d.bytes=file.size;d.pdfName=String(file.name||'').slice(0,160)}else{d.cover_sha=sha;d.coverName=String(file.name||'').slice(0,160)};if(!magAssetMatch(e,l))d.published=false;
 e.message=label('اثر انگشت فایل آماده شد؛ فایل آپلود نشده است.','File fingerprint ready; no file uploaded.','Otisak datoteke spreman; datoteka nije prenesena.')
 }catch{if(magazineAlive(e))e.message=label('نوع یا حجم فایل معتبر نیست.','Invalid file type or size.','Neispravna vrsta ili veličina datoteke.')}
 finally{if(magazineAlive(e)){e.busy=false;redrawMagazine(e)}}
}
async function saveMagazine(e){
 if(!magazineAlive(e)||e.busy||!e.loaded||e.stale)return;const edits=magChanged(e);if(!edits.length)return;const changes=edits.map(l=>magPayload(e.draft[l]));
 if(!changes.every(validMagPayload)||changes.some(c=>c.published&&!magAssetMatch(e,c.language))){e.message=label('عنوان، فایل‌ها و تعداد صفحات را بررسی کنید. انتشار فقط پس از تأیید فایل ممکن است.','Check title, files and page count. Publication requires a verified asset.','Provjerite naslov, datoteke i broj stranica. Objava traži provjereni izvornik.');redrawMagazine(e);return}
 if(!confirm(label('ذخیرهٔ تغییرات ماه '+e.month+'؟','Save changes for '+e.month+'?','Spremiti izmjene za '+e.month+'?')+'\n'+changes.map(c=>languageName(c.language)+' — '+(c.published?label('عمومی','Public','Javno'):label('پیش‌نویس / مخفی','Draft / hidden','Nacrt / skriveno'))).join('\n')))return;
 e.busy=true;e.message=label('در حال ذخیره…','Saving…','Spremanje…');redrawMagazine(e);let sent=false;
 try{const check=parseMagDirectory(await adminRpc('nh7_admin_magazine_months_v582',{p_limit:12,p_before_month:null,p_month:e.month}),e.month);if(!magazineAlive(e))return;
 if((check.items[0]?.revision||0)!==e.revision){e.stale=true;throw Error('magazine_revision_changed')}
 sent=true;const res=await adminRpc('nh7_admin_save_magazine_month_v582',{p_month:e.month,p_expected_revision:e.revision,p_changes:changes});if(!magazineAlive(e))return;
 if(res?.contract!==582||res.month!==e.month||res.revision!==e.revision+1||res.saved!==changes.length)throw Error('magazine_save_unverified');
 const verify=parseMagDirectory(await adminRpc('nh7_admin_magazine_months_v582',{p_limit:12,p_before_month:null,p_month:e.month}),e.month);if(!magazineAlive(e))return;
 const row=verify.items[0];if(!row||row.revision!==res.revision||!changes.every(c=>row.issues.some(r=>JSON.stringify(magPayload(r))===JSON.stringify(c))))throw Error('magazine_readback');
 selectMagazineMonth(e,e.month,row);e.message=label('وضعیت ماه ذخیره و تأیید شد.','Month saved and verified.','Mjesec spremljen i potvrđen.');
 }catch{if(magazineAlive(e)){e.stale=e.stale||sent;e.message=label('ذخیره تأیید نشد؛ برای بررسی دوباره ماه را باز کنید.','Save not verified; reopen the month before retrying.','Spremanje nije potvrđeno; ponovno otvorite mjesec.')}}
 finally{if(magazineAlive(e)){e.busy=false;redrawMagazine(e)}}
}
async function magVerificationReceipt(request,bearer,signal){
 if(!MAG_VERIFY_ENABLED||typeof bearer!=='string'||!bearer||bearer.length>8192||navigator.onLine===false)throw Error('verification_unavailable');
 const url=SUPABASE_URL+MAG_VERIFY_PATH;
 const response=await fetch(url,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(request),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
 if(!response.ok||response.redirected||response.url&&response.url!==url||!response.body||(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/json'){response.body?.cancel().catch(()=>{});throw Error('verification_unconfirmed')}
 const length=response.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>1024)){response.body.cancel().catch(()=>{});throw Error('verification_unconfirmed')}
 const reader=response.body.getReader(),out=new Uint8Array(1024);let size=0;
 const stop=()=>reader.cancel().catch(()=>{});signal.addEventListener('abort',stop,{once:true});
 try{while(true){if(signal.aborted)throw Error('verification_cancelled');const {done,value}=await reader.read();if(signal.aborted)throw Error('verification_cancelled');if(done)break;if(size+value.length>1024)throw Error('verification_unconfirmed');out.set(value,size);size+=value.length}}
 finally{signal.removeEventListener('abort',stop);stop()}
 const r=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.slice(0,size)));
 if(!r||Object.keys(r).sort().join(',')!=='code,contract,language,month,ok,sha'||r.ok!==true||r.code!=='verified'||r.contract!==582||r.month!==request.month||r.language!==request.language||r.sha!==request.sha)throw Error('verification_unconfirmed');
 return r;
}
async function verifyMagazine(e,l){
 if(!magCanVerify(e,l))return;
 const original=e.original[l],expected=e.revision,month=e.month,bearer=token;
 const request={month,language:l,sha:original.sha,bytes:original.bytes,pages:original.pages,cover_sha:original.cover_sha,legacy:original.legacy,expected_revision:expected};
 const matches=r=>!!r&&r.language===l&&r.sha===request.sha&&r.bytes===request.bytes&&r.pages===request.pages&&r.cover_sha===request.cover_sha&&r.legacy===request.legacy&&!r.published;
 if(!confirm(label('بررسی مستقل PDF و کاور ماه '+month+'؟ انتشار خودکار انجام نمی‌شود.','Verify the original PDF and cover for '+month+'? Nothing will be published automatically.','Provjeriti izvorni PDF i naslovnicu za '+month+'? Ništa se ne objavljuje automatski.')+'\n'+languageName(l)))return;
 const abort=new AbortController();let sent=false;
 const alive=()=>magazineAlive(e)&&e.verifyAbort===abort&&token===bearer&&e.month===month&&e.revision===expected&&!magChanged(e).length&&typeof activeTab!=='undefined'&&activeTab==='dailycontent'&&!!document.getElementById('nh7MagazineAdminV582');
 const assertCurrent=()=>{if(!alive()||abort.signal.aborted)throw Error('verification_cancelled')};
 const stop=()=>abort.abort(),routeCheck=()=>{if(!alive())stop()};
 e.verifyAbort=abort;e.busy=true;e.message=label('در حال بررسی مستقل فایل اصلی…','Independently verifying original…','Neovisna provjera izvornika…');redrawMagazine(e);
 const observer=new MutationObserver(routeCheck);observer.observe(document.getElementById('adminApp'),{childList:true,subtree:true});
 window.addEventListener('nh7-admin-clear-wave3',stop);window.addEventListener('nh7-admin-access-wave3',routeCheck);window.addEventListener('pagehide',stop);
 const timer=setTimeout(stop,65000);
 try{
  assertCurrent();const pre=parseMagDirectory(await adminRpc('nh7_admin_magazine_months_v582',{p_limit:12,p_before_month:null,p_month:month}),month);assertCurrent();
  const preRow=pre.items[0],preIssue=preRow?.issues.find(r=>r.language===l);
  if(!preRow||preRow.revision!==expected||!matches(preIssue)||JSON.stringify(magPayload(preIssue))!==JSON.stringify(magPayload(original))||preIssue.verified){e.stale=true;throw Error('verification_stale')}
  sent=true;await magVerificationReceipt(request,bearer,abort.signal);assertCurrent();
  const read=parseMagDirectory(await adminRpc('nh7_admin_magazine_months_v582',{p_limit:12,p_before_month:null,p_month:month}),month);assertCurrent();
  const row=read.items[0],issue=row?.issues.find(r=>r.language===l);
  if(!row||row.revision!==expected||!matches(issue)||!issue.verified||JSON.stringify(magPayload(issue))!==JSON.stringify(magPayload(original)))throw Error('verification_readback');
  // Receipt alone never enables publication; authoritative unchanged draft only.
  selectMagazineMonth(e,month,row);e.message=label('فایل اصلی تأیید شد؛ هنوز منتشر نشده است.','Original verified; not published.','Izvornik potvrđen; još nije objavljen.');
 }catch{if(magazineAlive(e)){e.stale=e.stale||sent;e.message=label('بررسی تأیید نشد؛ قبل از تلاش دوباره ماه را باز کنید.','Verification not confirmed; reopen the month before retrying.','Provjera nije potvrđena; ponovno otvorite mjesec prije pokušaja.')}}
 finally{clearTimeout(timer);observer.disconnect();window.removeEventListener('nh7-admin-clear-wave3',stop);window.removeEventListener('nh7-admin-access-wave3',routeCheck);window.removeEventListener('pagehide',stop);if(e.verifyAbort===abort){e.verifyAbort=null;if(magazineAlive(e)){e.busy=false;redrawMagazine(e)}}}
}
document.addEventListener('input',ev=>{const n=ev.target;if(!n.closest?.('#nh7MagazineAdminV582'))return;const e=currentMagazine();if(!magazineAlive(e)||e.busy||e.stale)return;if(n.hasAttribute('data-mag-month'))e.query=n.value;else if(n.dataset.magField==='title'||n.dataset.magField==='pages'){const d=e.draft[n.dataset.magL];if(!d)return;d[n.dataset.magField]=n.value;const verified=magAssetMatch(e,n.dataset.magL);if(!verified)d.published=false;const check=document.getElementById('nh7-mag-'+e.month+'-'+n.dataset.magL+'-published'),status=document.querySelector('#nh7MagazineAdminV582 [data-mag-status="'+n.dataset.magL+'"]');if(check){check.checked=d.published;check.disabled=!verified}if(status)status.textContent=verified?label('فایل اصلی تأییدشده','Verified original','Provjereni izvornik'):label('در انتظار تأیید فایل اصلی','Awaiting original asset verification','Čeka provjeru izvornika');updateMagVerifyButtons(e)}});
document.addEventListener('change',ev=>{const n=ev.target;if(!n.closest?.('#nh7MagazineAdminV582'))return;const e=currentMagazine();if(!magazineAlive(e)||e.busy||e.stale)return;if(n.hasAttribute('data-mag-file'))void chooseMagazineFile(e,n.dataset.magL,n.dataset.magFile,n.files?.[0]);else if(n.dataset.magField==='published'&&e.draft[n.dataset.magL]){e.draft[n.dataset.magL].published=n.checked&&magAssetMatch(e,n.dataset.magL);updateMagVerifyButtons(e)}});
document.addEventListener('click',ev=>{const n=ev.target.closest?.('[data-nh7-lang-action]');if(!n||!n.closest('#nh7MagazineAdminV582'))return;ev.preventDefault();ev.stopPropagation();const e=currentMagazine();if(!magazineAlive(e))return;const a=n.dataset.nh7LangAction;if(a==='mag-cancel-verify'){e.verifyAbort?.abort();return}if(e.busy)return;
 if(a==='mag-open'){e.open=true;void loadMagazine(e)}else if(a==='mag-list'&&magDiscard(e))void loadMagazine(e);else if(a==='mag-close'&&magDiscard(e)){magazineEditor=newMagazineEditor();currentMagazine();redrawMagazine(magazineEditor)}else if((a==='mag-load'||a==='mag-select')&&magDiscard(e)){const m=a==='mag-select'?n.dataset.magMonthValue:e.query;if(MAG_MONTH.test(m))void loadMagazine(e,m)}else if(a==='mag-save')void saveMagazine(e);else if(a==='mag-verify')void verifyMagazine(e,n.dataset.magVerify)
},true);
window.addEventListener('nh7-admin-clear-wave3',()=>{magazineEditor.verifyAbort?.abort();magazineEditor=newMagazineEditor()});
window.addEventListener('nh7-admin-access-wave3',()=>{if(!isOwner()){magazineEditor.verifyAbort?.abort();magazineEditor=newMagazineEditor()}});
// Annual Daily Word editor: explicit owner-only status, local source matching,
// CAS draft, independent attestation, then separately confirmed activation.
// Faith has a read-only status; its initial service import is not an edit path.
const DAILY_ADMIN_VERIFY_ENABLED=false; // No approved isolated daily verifier deployed.
const DAILY_ADMIN_LIMIT=524288,DAILY_PDF_LIMIT=20971520;
const newDailyAdmin=()=>({generation:null,open:false,kind:'word',language:'fa',status:null,manifest:null,pdf:null,busy:false,stale:false,message:'',abort:null});
let dailyAdminEditor=newDailyAdmin();
function resetDailyAdmin(){dailyAdminEditor.abort?.abort();dailyAdminEditor=newDailyAdmin()}
function currentDailyAdmin(){const a=authority();if(!a?.is_owner||a.mode!=='owner'||dailyAdminEditor.generation!==a.generation)resetDailyAdmin();if(a?.is_owner&&a.mode==='owner')dailyAdminEditor.generation=a.generation;return dailyAdminEditor}
const dailyAdminAlive=e=>isOwner()&&e===dailyAdminEditor&&authority().generation===e.generation&&typeof activeTab!=='undefined'&&activeTab==='dailycontent';
const dailyKeys=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys.split(',').sort().join(',');
const dailyInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const dailyMeta=o=>MAG_SHA.test(o?.sha||'')&&dailyInt(o.bytes,10,DAILY_PDF_LIMIT)&&dailyInt(o.pages,1,1000)&&dailyInt(o.width_mpt,100000,2000000)&&dailyInt(o.height_mpt,100000,2000000);
const dailySame=(a,b)=>['sha','bytes','pages','width_mpt','height_mpt'].every(k=>a?.[k]===b?.[k]);
function parseDailyAdminStatus(raw,kind){
 if(!dailyKeys(raw,'contract,revision,active_version,draft')||raw.contract!==583||!dailyInt(raw.revision,0,2147483647)||!(raw.active_version===null||validId(raw.active_version))||(raw.revision===0)!==(raw.active_version===null))throw Error('daily_status_contract');
 const d=raw.draft;
 if(d!==null&&(!dailyKeys(d,'version,sha,bytes,pages,width_mpt,height_mpt,anchor,manifest_sha,verified')||!validId(d.version)||d.version===raw.active_version||!dailyMeta(d)||!MAG_SHA.test(d.manifest_sha||'')||typeof d.verified!=='boolean'||(kind==='word'?d.anchor!==null:typeof d.anchor!=='string'||!/^20\d\d-\d\d-\d\d$|^2100-\d\d-\d\d$/.test(d.anchor))))throw Error('daily_draft_contract');
 return raw;
}
async function parseDailyAdminManifest(file,language){
 if(!file||file.size<10||file.size>DAILY_ADMIN_LIMIT)throw Error('daily_manifest_size');
 const m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
 if(!dailyKeys(m,'contract,kind,language,sha,bytes,pages,width_mpt,height_mpt,items')||m.contract!==583||m.kind!=='word'||m.language!==language||!dailyMeta(m)||!Array.isArray(m.items)||m.items.length!==365)throw Error('daily_manifest_contract');
 const items=m.items.map((row,i)=>{
  if(!dailyKeys(row,'day,segments')||row.day!==i+1||!Array.isArray(row.segments)||!dailyInt(row.segments.length,1,4))throw Error('daily_manifest_day');
  let prior=0;return {day:row.day,segments:row.segments.map(s=>{
   if(!dailyKeys(s,'p,rect')||!dailyInt(s.p,prior+1,m.pages)||!Array.isArray(s.rect)||s.rect.length!==4||!s.rect.every((n,i)=>dailyInt(n,0,i%2?m.height_mpt:m.width_mpt))||s.rect[2]<=s.rect[0]||s.rect[3]<=s.rect[1])throw Error('daily_manifest_segment');
   prior=s.p;return {p:s.p,rect:[...s.rect]};
  })};
 });
 // Numeric-only exact PostgreSQL jsonb text serialization (key lengths in this schema
 // have a fixed order); no arbitrary strings or keys are included in this digest.
 const canonical=JSON.stringify(items).replace(/[:,]/g,c=>c+' ');
 const raw=new TextEncoder().encode(canonical);if(raw.length>DAILY_ADMIN_LIMIT)throw Error('daily_manifest_size');
 const manifest_sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
 return Object.freeze({...m,items,manifest_sha});
}
const dailyAdminMessage=code=>({
 checking:label('در حال بررسی…','Checking…','Provjera…'),
 unconfirmed:label('عملیات تأیید نشد؛ وضعیت را دوباره بررسی کنید.','Operation not confirmed; check status again.','Operacija nije potvrđena; ponovno provjerite stanje.'),
 staged:label('پیش‌نویس ذخیره و تأیید شد؛ نسخهٔ فعال تغییر نکرد.','Draft saved and confirmed; active edition unchanged.','Nacrt spremljen i potvrđen; aktivno izdanje nepromijenjeno.'),
 activated:label('نسخهٔ جدید فعال و تأیید شد.','New edition activated and confirmed.','Novo izdanje aktivirano i potvrđeno.'),
 discarded:label('فقط پیش‌نویس حذف شد.','Only the draft was discarded.','Odbačen je samo nacrt.')
})[code]||'';
const dailyAdminNumber=(n,d=0)=>new Intl.NumberFormat(({fa:'fa-IR',en:'en-GB',hr:'hr-HR'})[typeof lang==='string'?lang:'en']||'en-GB',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false}).format(n);
const dailyAdminId=v=>v.slice(0,6)+'…'+v.slice(-6);
const dailyMatch=e=>e.manifest&&e.pdf&&e.manifest.sha===e.pdf.sha&&e.manifest.bytes===e.pdf.bytes;
const dailyCanStage=e=>e.status&&!e.status.draft&&e.kind==='word'&&!e.stale&&!e.busy&&dailyMatch(e);
const dailyCanActivate=e=>e.status?.draft?.verified===true&&e.kind==='word'&&!e.stale&&!e.busy;
function dailyAdminCard(){
 if(!isOwner())return '';const e=currentDailyAdmin(),disabled=e.busy?'disabled':'';
 const b=(name,fa,en,hr,off=false)=>action('daily-'+name,label(fa,en,hr),'id="nh7-daily-'+name+'" '+(off?'disabled':''));
 const status=e.status,d=status?.draft;
 let body=b('open','مدیریت پیام‌های سالانه','Manage annual messages','Upravljaj godišnjim porukama');
 if(e.open){
  body='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px"><label>'+magCopy('مجموعه','Collection','Zbirka')+'<select id="nh7-daily-kind" '+disabled+'><option value="word" '+(e.kind==='word'?'selected':'')+'>'+magCopy('پیام روزانه · ۳۶۵','Daily Word · 365','Dnevna riječ · 365')+'</option><option value="faith" '+(e.kind==='faith'?'selected':'')+'>'+magCopy('اعلان ایمان · ۴۳۵','Faith proclamations · 435','Proglasi vjere · 435')+'</option></select></label><label>'+magCopy('زبان محتوا','Content language','Jezik sadržaja')+'<select id="nh7-daily-language" '+disabled+'>'+LANGS.map(l=>'<option value="'+l+'" '+(e.language===l?'selected':'')+'>'+escaped(languageName(l))+'</option>').join('')+'</select></label></div><div class="actions">'+b('load','بررسی وضعیت','Check status','Provjeri stanje',e.busy)+b('close','بستن','Close','Zatvori',e.busy)+'</div>';
  if(e.message)body+='<p role="status" class="notice small">'+escaped(dailyAdminMessage(e.message))+'</p>';
  if(status){
   body+='<div class="request-card"><p>'+magCopy('نسخهٔ فعال','Active edition','Aktivno izdanje')+': '+(status.active_version?'<bdi dir="ltr">'+escaped(dailyAdminId(status.active_version))+'</bdi>':magCopy('هنوز تنظیم نشده','Not configured','Nije postavljeno'))+'</p><p>'+magCopy('شمارهٔ بازبینی','Revision','Revizija')+': '+dailyAdminNumber(status.revision)+'</p>';
   if(d)body+='<p>'+magCopy('پیش‌نویس','Draft','Nacrt')+': <bdi dir="ltr">'+escaped(dailyAdminId(d.version))+'</bdi> · '+dailyAdminNumber(d.pages)+' '+magCopy('صفحه','pages','stranica')+' · ' +dailyAdminNumber(d.bytes/1048576,1)+' '+magCopy('مگابایت','MB','MB')+'</p><details id="nh7-daily-technical"><summary>'+magCopy('مشخصات فنی فایل','File details','Podaci datoteke')+'</summary><p style="overflow-wrap:anywhere" dir="ltr">SHA-256: '+escaped(d.sha)+'</p></details><p>'+ (d.verified?magCopy('تأیید مستقل سرور انجام شده','Independently verified by server','Neovisno potvrđeno na poslužitelju'):magCopy('در انتظار تأیید مستقل','Awaiting independent verification','Čeka neovisnu provjeru'))+'</p>';
   body+='</div>';
   if(e.kind==='faith')body+='<p class="notice">'+magCopy('همهٔ ۴۳۵ اعلان در یک چرخهٔ مستقل حفظ می‌شوند؛ این بخش قابل ویرایش یا انتشار مجدد نیست.','All 435 proclamations remain in one independent cycle; this panel cannot edit or republish them.','Svih 435 proglasa ostaje u jednom neovisnom ciklusu; uređivanje i ponovna objava nisu dopušteni.')+'</p>';
   else if(d)body+='<div class="actions">'+(!d.verified?b('verify','تأیید امن هنوز در دسترس نیست','Secure verification not available yet','Sigurna provjera još nije dostupna',!DAILY_ADMIN_VERIFY_ENABLED):'')+b('activate','فعال‌سازی نسخهٔ تأییدشده','Activate verified edition','Aktiviraj provjereno izdanje',!dailyCanActivate(e))+b('discard','حذف فقط پیش‌نویس','Discard draft only','Odbaci samo nacrt',e.busy||e.stale)+'</div>';
   else{
    body+='<p class="muted small">'+magCopy('PDF بررسی‌شده و فهرست دقیق ۳۶۵ روز را انتخاب کنید. فقط مشخصات و مختصات پیش‌نویس ذخیره می‌شوند؛ فایل هنوز آپلود نمی‌شود و نسخهٔ فعال تغییر نمی‌کند.','Select the reviewed PDF and exact 365-day manifest. Only draft metadata and page regions are saved; no PDF upload or active-edition change.','Odaberite pregledani PDF i točan popis od 365 dana. Spremaju se samo metapodaci i regije nacrta; PDF i aktivno izdanje ne mijenjaju se.')+'</p><div style="display:grid;gap:8px"><label>'+magCopy('PDF اصلی','Original PDF','Izvorni PDF')+'<input id="nh7-daily-pdf" type="file" accept=".pdf,application/pdf" '+(e.busy||e.stale?'disabled':'')+'></label><p class="small" style="overflow-wrap:anywhere">'+escaped(e.pdf?.name||'')+'</p><label>'+magCopy('فهرست بررسی‌شدهٔ روزها (JSON)','Reviewed day manifest (JSON)','Pregledani popis dana (JSON)')+'<input id="nh7-daily-manifest" type="file" accept=".json,application/json" '+(e.busy||e.stale?'disabled':'')+'></label><p class="small">'+(e.manifest?magCopy('۳۶۵ روز معتبر','365 valid days','365 valjanih dana'):'')+'</p><p class="small" data-daily-match>'+ (dailyMatch(e)?magCopy('اثر انگشت و اندازهٔ PDF تطبیق دارد','PDF fingerprint and size match','Otisak i veličina PDF-a podudaraju se'):magCopy('هر دو فایل باید با هم مطابق باشند','Both files must match','Obje datoteke moraju se podudarati'))+'</p></div><div class="actions">'+b('stage','ذخیرهٔ پیش‌نویس بدون انتشار','Save draft without publishing','Spremi nacrt bez objave',!dailyCanStage(e))+'</div>';
   }
  }
 }
 return '<section id="nh7DailyAdminV583" data-daily-locale="'+escaped(typeof lang==='string'?lang:'en')+'" class="panel-card"><h3>'+magCopy('پیام‌های روزانه و اعلان ایمان','Daily Word & faith proclamations','Dnevna riječ i proglasi vjere')+'</h3><p class="muted small">'+magCopy('به‌روزرسانی سالانه بدون نسخهٔ جدید اپ، با حفظ نسخهٔ فعال.','Annual updates without a new app version, preserving the active edition.','Godišnje ažuriranje bez nove verzije aplikacije uz očuvanje aktivnog izdanja.')+'</p>'+body+'</section>';
}
function redrawDailyAdmin(e){if(!dailyAdminAlive(e))return;const root=document.getElementById('nh7DailyAdminV583');if(root)root.outerHTML=dailyAdminCard()}
function dailyCancelLocal(e){return !e.manifest&&!e.pdf||confirm(label('فایل‌های انتخاب‌شده کنار گذاشته شوند؟','Discard selected local files?','Odbaciti odabrane lokalne datoteke?'))}
async function dailyAdminOperation(e,work){
 if(!dailyAdminAlive(e)||e.busy)return;const ctl=new AbortController(),bearer=token,kind=e.kind,language=e.language;
 const current=()=>dailyAdminAlive(e)&&e.abort===ctl&&token===bearer&&e.kind===kind&&e.language===language&&!ctl.signal.aborted;
 const check=()=>{if(!current())throw Error('daily_admin_cancelled')};
 const stop=()=>ctl.abort(),checkRoute=()=>{if(!current())stop()};
 e.abort=ctl;e.busy=true;e.message='checking';redrawDailyAdmin(e);
 const observer=new MutationObserver(checkRoute);observer.observe(document.getElementById('adminApp'),{childList:true,subtree:true});window.addEventListener('nh7-admin-access-wave3',checkRoute);window.addEventListener('nh7-admin-clear-wave3',stop);window.addEventListener('pagehide',stop);
 const timer=setTimeout(stop,40000);
 let sent=false;
 const rpc=async(name,body,write=false)=>{
  check();if(typeof bearer!=='string'||!bearer||bearer.length>8192||navigator.onLine===false)throw Error('daily_admin_unavailable');
  if(!['nh7_admin_daily_status_v583','nh7_admin_stage_daily_word_v583','nh7_admin_activate_daily_v583','nh7_admin_discard_daily_word_v583'].includes(name))throw Error('daily_rpc');
  if(write)sent=true;const url=SUPABASE_URL+'/rest/v1/rpc/'+name;
  const response=await fetch(url,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:ctl.signal});check();
  if(!response.ok||response.redirected||response.url&&response.url!==url||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||'')){await response.body?.cancel();throw Error('daily_admin_response')}
  const reader=response.body.getReader(),out=new Uint8Array(8192);let size=0;
  try{while(true){check();const {done,value}=await reader.read();if(done)break;if(size+value.length>out.length)throw Error('daily_admin_response');out.set(value,size);size+=value.length}}
  finally{try{await reader.cancel()}catch(_){}}
  check();return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.slice(0,size)));
 };
 const status=async()=>parseDailyAdminStatus(await rpc('nh7_admin_daily_status_v583',{p_kind:kind,p_lang:language}),kind);
 try{await work({check,rpc,status});check()}
 catch(_){if(e===dailyAdminEditor){e.stale=e.stale||sent;e.message='unconfirmed'}}
 finally{clearTimeout(timer);observer.disconnect();window.removeEventListener('nh7-admin-access-wave3',checkRoute);window.removeEventListener('nh7-admin-clear-wave3',stop);window.removeEventListener('pagehide',stop);if(e.abort===ctl){e.abort=null;e.busy=false;if(dailyAdminAlive(e))redrawDailyAdmin(e)}}
}
const dailyRead=e=>dailyAdminOperation(e,async({status,check})=>{const r=await status();check();e.status=r;e.stale=false;e.manifest=null;e.pdf=null;e.message=''});
async function dailyChoose(e,type,file){
 if(!file||!dailyAdminAlive(e)||e.busy||e.stale||e.kind!=='word'||!e.status||e.status.draft)return;
 e[type]=null;
 await dailyAdminOperation(e,async({check})=>{
  if(type==='manifest'){const m=await parseDailyAdminManifest(file,e.language);check();e.manifest=m}
  else{if(!dailyInt(file.size,10,DAILY_PDF_LIMIT)||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')throw Error('daily_pdf');const sha=await digestMag(file);check();e.pdf={sha,bytes:file.size,name:String(file.name).slice(0,160)}}
  e.message='';
 });
}
const dailySameStatus=(a,b)=>a.revision===b.revision&&a.active_version===b.active_version&&JSON.stringify(a.draft)===JSON.stringify(b.draft);
function dailyStage(e){
 if(!dailyCanStage(e)||!confirm(label('پیش‌نویس ۳۶۵ پیام '+languageName(e.language)+' بدون انتشار ذخیره شود؟','Save the 365-message '+languageName(e.language)+' draft without publishing?','Spremiti nacrt od 365 poruka bez objave?')))return;
 const initial=e.status,m=e.manifest;
 void dailyAdminOperation(e,async({status,rpc,check})=>{
  if(!dailySameStatus(await status(),initial)){e.stale=true;throw Error('daily_changed')}
  const res=await rpc('nh7_admin_stage_daily_word_v583',{p_lang:e.language,p_expected_revision:initial.revision,p_sha:m.sha,p_bytes:m.bytes,p_pages:m.pages,p_width:m.width_mpt,p_height:m.height_mpt,p_items:m.items},true);
  if(!dailyKeys(res,'contract,version,revision,manifest_sha,entries,verified')||res.contract!==583||!validId(res.version)||res.revision!==initial.revision||res.entries!==365||res.verified!==false||res.manifest_sha!==m.manifest_sha)throw Error('daily_stage_receipt');
  const r=await status();check();if(r.revision!==initial.revision||r.active_version!==initial.active_version||r.draft?.version!==res.version||r.draft.verified!==false||r.draft.manifest_sha!==m.manifest_sha||!dailySame(r.draft,m))throw Error('daily_stage_readback');
  e.status=r;e.manifest=null;e.pdf=null;e.message='staged';
 });
}
function dailyChangeDraft(e,activate){
 const initial=e.status,d=initial?.draft;if(e.kind!=='word'||!d||e.busy||e.stale||activate&&!dailyCanActivate(e))return;
 if(!confirm((activate?label('این نسخهٔ تأییدشده فعال شود؟ نسخهٔ قبلی محفوظ می‌ماند.','Activate this verified edition? The previous edition is retained.','Aktivirati provjereno izdanje? Prethodno izdanje ostaje.'):label('فقط این پیش‌نویس حذف شود؟ نسخهٔ فعال دست‌نخورده می‌ماند.','Discard only this draft? The active edition is unchanged.','Odbaciti samo ovaj nacrt? Aktivno izdanje ostaje.'))+'\n'+languageName(e.language)+' · '+d.version))return;
 void dailyAdminOperation(e,async({status,rpc,check})=>{
  if(!dailySameStatus(await status(),initial)){e.stale=true;throw Error('daily_changed')}
  const res=activate?await rpc('nh7_admin_activate_daily_v583',{p_kind:'word',p_lang:e.language,p_revision:initial.revision,p_version:d.version,p_manifest_sha:d.manifest_sha},true):await rpc('nh7_admin_discard_daily_word_v583',{p_lang:e.language,p_revision:initial.revision,p_version:d.version},true);
  if(activate?(!dailyKeys(res,'contract,version,revision')||res.contract!==583||res.version!==d.version||res.revision!==initial.revision+1):res!==true)throw Error('daily_change_receipt');
  const r=await status();check();if(r.draft!==null||r.active_version!==(activate?d.version:initial.active_version)||r.revision!==initial.revision+(activate?1:0))throw Error('daily_change_readback');
  e.status=r;e.message=activate?'activated':'discarded';
 });
}
document.addEventListener('change',ev=>{
 const n=ev.target;if(!n.closest?.('#nh7DailyAdminV583'))return;const e=currentDailyAdmin();if(!dailyAdminAlive(e)||e.busy)return;
 if(n.id==='nh7-daily-kind'||n.id==='nh7-daily-language'){
  if(!dailyCancelLocal(e)){redrawDailyAdmin(e);return}const field=n.id==='nh7-daily-kind'?'kind':'language',allowed=field==='kind'?['word','faith']:LANGS;if(!allowed.includes(n.value))return;e[field]=n.value;e.status=null;e.stale=false;e.manifest=null;e.pdf=null;e.message='';redrawDailyAdmin(e);
 }else if(n.id==='nh7-daily-pdf'||n.id==='nh7-daily-manifest')void dailyChoose(e,n.id.endsWith('pdf')?'pdf':'manifest',n.files?.[0]);
});
document.addEventListener('click',ev=>{
 const n=ev.target.closest?.('[data-nh7-lang-action]');if(!n||!n.closest('#nh7DailyAdminV583'))return;ev.preventDefault();ev.stopPropagation();const e=currentDailyAdmin();if(!dailyAdminAlive(e)||e.busy)return;
 const a=n.dataset.nh7LangAction;if(a==='daily-open'){e.open=true;redrawDailyAdmin(e)}else if(a==='daily-close'&&dailyCancelLocal(e)){resetDailyAdmin();redrawDailyAdmin(currentDailyAdmin())}else if(a==='daily-load'&&dailyCancelLocal(e))void dailyRead(e);else if(a==='daily-stage')dailyStage(e);else if(a==='daily-activate')dailyChangeDraft(e,true);else if(a==='daily-discard')dailyChangeDraft(e,false);
},true);
window.addEventListener('nh7-admin-clear-wave3',resetDailyAdmin);
window.addEventListener('nh7-admin-access-wave3',()=>{if(!isOwner())resetDailyAdmin()});
new MutationObserver(()=>{const root=document.getElementById('nh7DailyAdminV583');if(root&&root.dataset.dailyLocale!==document.documentElement.lang)redrawDailyAdmin(currentDailyAdmin())}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

function wrappedRenderDailyContent(){return dailyAdminCard()+magazineCard()+originalRenderDailyContent.apply(this,arguments)}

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
    if(typeof renderDailyContent==='function'){if(!originalRenderDailyContent)originalRenderDailyContent=renderDailyContent;if(renderDailyContent!==wrappedRenderDailyContent)renderDailyContent=window.renderDailyContent=wrappedRenderDailyContent;}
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
