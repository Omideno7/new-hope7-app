/* Existing Workspace owner tool; existing server authority + independent RPC owner check. */
(()=>{'use strict';if(!document.getElementById('adminApp'))return;
const A=()=>window.NH7AdminAuthorityWave3?.snapshot?.()||{};
const language=()=>typeof lang==='string'?lang:document.documentElement.lang;
const L=(fa,en,hr)=>language()==='fa'?fa:language()==='hr'?hr:en;
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let rows=[],selected=null,epoch=0,busy=false,editing=false,statusKind="";
const title=()=>L('مدیریت ارتباط با کلیسا','Church Connect management','Upravljanje povezivanjem s crkvom');
const fieldLabels={platform:['سکو','Platform','Platforma'],destination:['پیوند HTTPS','HTTPS destination','HTTPS odredište'],meeting_id:['شناسه جلسه','Meeting ID','ID sastanka'],passcode:['کد ورود (فقط حافظه جاری)','Passcode (memory only)','Lozinka (samo memorija)'],starts_at:['شروع (UTC ISO)','Start (UTC ISO)','Početak (UTC ISO)'],ends_at:['پایان (UTC ISO)','End (UTC ISO)','Kraj (UTC ISO)'],timezone:['منطقه زمانی','Timezone','Vremenska zona'],sort_order:['ترتیب نمایش','Display order','Redoslijed prikaza']};
function cleared(){epoch++;rows=[];selected=null;busy=false;editing=false;statusKind="";document.getElementById('nh7ConnectAdmin3B')?.replaceChildren();document.querySelectorAll('[data-connect-admin-tab]').forEach(n=>n.remove())}
function panel(){return A().is_owner?`<section class="panel-card" id="nh7ConnectAdmin3B"><h2>${E(title())}</h2><p>${E(L('تغییر فقط با ذخیره و تأیید انجام می‌شود. سرور جدید باید جداگانه تأیید و فعال شود.','Changes require Save and confirmation. The new backend requires separate approval and activation.','Promjene zahtijevaju spremanje i potvrdu. Novi poslužiteljski dio zahtijeva zasebno odobrenje i aktivaciju.'))}</p><button id="nh7ConnectLoad3b" type="button" class="btn secondary" data-connect-admin-load ${busy?'disabled':''}>${E(L('بارگذاری / تازه‌سازی دستی','Load / manual refresh','Učitaj / ručno osvježi'))}</button><button id="nh7ConnectNew3b" type="button" class="btn secondary" data-connect-admin-new ${busy?'disabled':''}>${E(L('مورد جدید','New item','Nova stavka'))}</button><div id="nh7ConnectList3b" data-connect-admin-list>${listMarkup()}</div><div id="nh7ConnectFormHost3b" data-connect-admin-form>${editing?formMarkup():''}</div><p role="status" data-connect-admin-status>${E(statusText())}</p></section>`:''}
const previous=window.renderActivePanel;renderActivePanel=window.renderActivePanel=function(){return typeof activeTab==='string'&&activeTab==='churchconnect'?panel():previous()};
// Keep only a localized fixed status kind in memory across global Admin renders.
function statusText(){return ({
 invalid:()=>L('عنوان‌ها و پیوند امن را بررسی کنید؛ کد ورود عمومی مجاز نیست.','Check titles and HTTPS destination; public passcodes are not allowed.','Provjerite naslove i HTTPS odredište; javne lozinke nisu dopuštene.'),
 failed:()=>L('ذخیره تأیید نشد. متن فرم حفظ شد؛ اتصال یا تعارض نسخه را بررسی کنید.','Save not confirmed. Form retained; check connection or version conflict.','Spremanje nije potvrđeno. Obrazac je sačuvan; provjerite vezu ili sukob verzije.'),
 loading:()=>L('در حال بارگذاری…','Loading…','Učitavanje…'),
 unavailable:()=>L('قرارداد امن فعال نیست یا دسترسی ندارید.','Secure contract is inactive or access is denied.','Sigurni ugovor nije aktivan ili je pristup odbijen.')
})[statusKind]?.()||''}
function status(kind){statusKind=kind;const n=document.querySelector('[data-connect-admin-status]');if(n){const text=statusText();if(n.textContent!==text)n.textContent=text}}
async function request(name,body){const a=A(),g=epoch;if(!a.is_owner)throw Error('owner_required');const result=await window.adminRpc(name,body);if(g!==epoch||!A().is_owner||a.generation!==A().generation)throw Error('stale_admin');return result}
function fieldId(key){return 'nh7Connect3b-'+E(selected?.id||'new')+'-'+key}
function listMarkup(){return rows.map(r=>`<button id="nh7ConnectRow3b-${E(r.id)}" type="button" class="btn secondary" data-connect-admin-edit="${E(r.id)}" ${busy?'disabled':''}>${E(r.title?.[language()]||r.title?.en||r.id)} · ${Number(r.sort_order)||0} · ${E(r.active?L('فعال','Active','Aktivno'):L('غیرفعال','Inactive','Neaktivno'))}</button>`).join('')}
function formMarkup(){const row=selected||{};return `<form id="${fieldId('form')}"><fieldset ${busy?'disabled':''} style="border:0;padding:0;margin:0;min-width:0;display:contents"><h3 class="connect-wide3b">${E(title())}</h3>${['fa','en','hr'].map(l=>`<label>${E(L('عنوان','Title','Naslov'))} ${l.toUpperCase()}<input required id="${fieldId('title_'+l)}" name="title_${l}" dir="${l==='fa'?'rtl':'ltr'}" value="${E(row.title?.[l])}"></label><label>${E(L('توضیح','Description','Opis'))} ${l.toUpperCase()}<textarea id="${fieldId('description_'+l)}" name="description_${l}" dir="${l==='fa'?'rtl':'ltr'}">${E(row.description?.[l])}</textarea></label><label>${E(L('برنامه / راهنمای جلسه','Schedule / instructions','Raspored / upute'))} ${l.toUpperCase()}<textarea id="${fieldId('schedule_'+l)}" name="schedule_${l}" dir="${l==='fa'?'rtl':'ltr'}">${E(row.schedule?.[l])}</textarea></label>`).join('')}<label>${E(L('دسته‌بندی','Category','Kategorija'))}<select id="${fieldId('category')}" name="category">${[['meetings',L('جلسات','Meetings','Sastanci')],['groups',L('گروه‌ها','Groups','Grupe')],['media',L('رسانه‌ها','Media','Mediji')]].map(([v,t])=>`<option value="${v}" ${row.category===v?'selected':''}>${E(t)}</option>`).join('')}</select></label><label>${E(L('مخاطبان','Audience','Publika'))}<select id="${fieldId('audience')}" name="audience">${[['public',L('عمومی','Public','Javno')],['authenticated',L('واردشده','Signed-in','Prijavljen')],['admin',L('مدیر اصلی','Owner administrator','Glavni administrator')]].map(([v,t])=>`<option value="${v}" ${(row.audience||'admin')===v?'selected':''}>${E(t)}</option>`).join('')}</select></label>${Object.entries(fieldLabels).map(([key,t])=>`<label>${E(L(...t))}<input id="${fieldId(key)}" name="${key}" ${key==='passcode'?'type="password" autocomplete="new-password"':key==='sort_order'?'type="number" min="0" max="100000"':''} value="${E(row[key]??'')}"></label>`).join('')}<label><input id="${fieldId('active')}" type="checkbox" name="active" ${row.active!==false?'checked':''}>${E(L('فعال و قابل نمایش برای مخاطبان مجاز','Active and visible to authorized audience','Aktivno i vidljivo dopuštenoj publici'))}</label><button id="${fieldId('submit')}" class="btn" type="submit">${E(L('ذخیره با تأیید','Save with confirmation','Spremi uz potvrdu'))}</button><button id="${fieldId('cancel')}" class="btn secondary" type="button" data-connect-admin-cancel>${E(L('لغو','Cancel','Odustani'))}</button></fieldset></form>`}
function list(){const n=document.querySelector('[data-connect-admin-list]');if(n)n.innerHTML=listMarkup()}
function form(){editing=true;const host=document.querySelector('[data-connect-admin-form]');if(host&&A().is_owner)host.innerHTML=formMarkup()}
function busyState(value){busy=value;const root=document.getElementById('nh7ConnectAdmin3B');if(!root)return;root.querySelectorAll('[data-connect-admin-load],[data-connect-admin-new],[data-connect-admin-edit],form fieldset').forEach(el=>{el.disabled=value})}
function readDraft(target){
 const data=new FormData(target),draft={...(selected||{}),title:{},description:{},schedule:{}};
 for(const l of ['fa','en','hr'])for(const key of ['title','description','schedule'])draft[key][l]=String(data.get(key+'_'+l)||'');
 for(const key of ['category','audience',...Object.keys(fieldLabels)])draft[key]=String(data.get(key)||'');
 draft.active=data.get('active')==='on';selected=draft;
}
async function submit(e){
 e.preventDefault();if(busy||!A().is_owner||!editing)return;
 readDraft(e.target);const data=new FormData(e.target),row={id:selected?.id||crypto.randomUUID(),revision:selected?.revision||0,title:{},description:{},schedule:{}};
 for(const l of ['fa','en','hr'])for(const key of ['title','description','schedule'])row[key][l]=String(data.get(key+'_'+l)||'').trim();
 for(const key of ['category','audience',...Object.keys(fieldLabels)])row[key]=String(data.get(key)||'').trim();
 row.sort_order=Number(row.sort_order||0);row.active=data.get('active')==='on';row.starts_at=row.starts_at||null;row.ends_at=row.ends_at||null;
 if(!safeDestination(row.destination)||!['fa','en','hr'].every(l=>row.title[l])||row.audience==='public'&&row.passcode){status('invalid');return}
 if(!confirm(L('این تغییر ذخیره شود؟','Save this change?','Spremiti ovu promjenu?')))return;
 const g=epoch;busyState(true);
 try{const receipt=await request('nh7_connect_admin_save_b3b',{p_item:row});if(receipt?.id!==row.id||receipt?.revision!==row.revision+1)throw Error();
 selected=null;editing=false;document.querySelector('[data-connect-admin-form]')?.replaceChildren();busyState(false);await load()
 }catch(_){if(g===epoch&&A().is_owner)status('failed')}finally{if(g===epoch)busyState(false)}
}
// Delegate only this panel via the persistent admin root; global renders cannot detach handlers.
const adminRoot=document.getElementById('adminApp');
adminRoot.addEventListener('click',e=>{
 const button=e.target.closest?.('#nh7ConnectAdmin3B button');if(!button||busy||!A().is_owner)return;
 if(button.matches('[data-connect-admin-load]'))void load();
 else if(button.matches('[data-connect-admin-new]')){status('');selected={id:crypto.randomUUID(),revision:0,audience:'admin',active:true};form()}
 else if(button.matches('[data-connect-admin-edit]')){const found=rows.find(r=>r.id===button.dataset.connectAdminEdit);if(found){status('');selected=found;form()}}
 else if(button.matches('[data-connect-admin-cancel]')){selected=null;editing=false;status('');document.querySelector('[data-connect-admin-form]')?.replaceChildren()}
});
for(const event of ['input','change'])adminRoot.addEventListener(event,e=>{if(!busy&&A().is_owner&&editing){const target=e.target.closest?.('#nh7ConnectAdmin3B form');if(target)readDraft(target)}});
adminRoot.addEventListener('submit',e=>{if(e.target.matches?.('#nh7ConnectAdmin3B form'))void submit(e)});
function safeDestination(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!/^(localhost|127\.|0\.|\[|.*\.local$)/i.test(u.hostname)}catch(_){return false}}
async function load(){if(busy)return;const g=epoch;busyState(true);status('loading');try{const result=await request('nh7_connect_admin_list_b3b',{});rows=Array.isArray(result)?result:[];list();status('')}catch(_){if(g===epoch&&A().is_owner)status('unavailable')}finally{if(g===epoch)busyState(false)}}
function mount(){if(!A().is_owner)return;const tabs=document.querySelector('#adminApp .tabs');if(tabs&&!tabs.querySelector('[data-connect-admin-tab]')){const b=document.createElement('button');b.className='tab';b.dataset.connectAdminTab='';b.setAttribute('onclick',"setTab('churchconnect')");b.textContent=title();tabs.append(b)}}
let scheduled=false;function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;mount()})}new MutationObserver(schedule).observe(document.getElementById('adminApp'),{subtree:true,childList:true});addEventListener('nh7-admin-clear-wave3',cleared);addEventListener('nh7-admin-access-wave3',()=>{if(!A().is_owner)cleared();schedule()});addEventListener('popstate',()=>{selected=null;editing=false;status('');document.querySelector('[data-connect-admin-form]')?.replaceChildren()});schedule();
})();
