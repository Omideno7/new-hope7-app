/* Shared presentation geometry only. Current router, v570 navigation and v558 media dock own behavior. */
(()=>{'use strict';
if(window.NH7PlatformWave7)return;
const root=document.documentElement;let frame=0,started=false,frames=0,observations=0;
function set(name,value){if(root.style.getPropertyValue(name)!==value)root.style.setProperty(name,value)}
// Only a real pair of layout-viewport segments can enable the fold layout.
// CSS-pixel rectangles must completely partition one axis, with a nonnegative
// hinge gap. Clip to the visible viewport rather than putting controls behind
// the keyboard. Unsupported/invalid/stale geometry keeps the normal layout.
function foldGeometry(){
 const w=innerWidth,h=innerHeight,t=2;
 let seg;try{seg=window.viewport?.segments}catch(_){return null}
 if(!seg||seg.length!==2||!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)return null;
 const pair=Array.from(seg,r=>r&&[r.x,r.y,r.width,r.height]);
 if(pair.some(r=>!r||!r.every(Number.isFinite)||r[0]<-t||r[1]<-t||r[2]<=0||r[3]<=0||r[0]+r[2]>w+t||r[1]+r[3]>h+t))return null;
 const near=(a,b)=>Math.abs(a-b)<=t;
 const horizontal=pair.slice().sort((a,b)=>a[1]-b[1]),vertical=pair.slice().sort((a,b)=>a[0]-b[0]);
 const splits=(rows,axis,along,across)=>rows.every(r=>near(r[1-axis],0)&&near(r[1-axis+2],across))&&near(rows[0][axis],0)&&near(rows[1][axis]+rows[1][axis+2],along)&&rows[1][axis]>=rows[0][axis]+rows[0][axis+2];
 const table=splits(horizontal,1,h,w),book=splits(vertical,0,w,h);
 if(table===book)return null;
 const v=window.visualViewport;
 const vx=v?.offsetLeft??0,vy=v?.offsetTop??0,vw=v?.width??w,vh=v?.height??h;
 if(![vx,vy,vw,vh].every(Number.isFinite)||vw<=0||vh<=0)return null;
 const clip=([x,y,width,height])=>{
  const l=Math.ceil(Math.max(0,x,vx)),u=Math.ceil(Math.max(0,y,vy)),
   r=Math.floor(Math.min(w,x+width,vx+vw)),b=Math.floor(Math.min(h,y+height,vy+vh));
  return [l,u,Math.max(0,r-l),Math.max(0,b-u)];
 };
 const panes=(table?horizontal:vertical).map(clip);
 if(table&&panes[0][2]>=280&&panes[1][2]>=280&&panes[0][3]>=240&&panes[1][3]>=220)
  return {mode:'tabletop',panes};
 // A short visible half (e.g. keyboard or a narrow book pane) must not
 // make the player straddle the hinge. Keep all canonical controls in
 // the largest visible pane. Equal book panes follow reading direction.
 const priority=book&&root.dir==='rtl'?[panes[1],panes[0]]:panes;
 const pane=priority.filter(r=>r[2]>0&&r[3]>0).sort((a,b)=>b[2]*b[3]-a[2]*a[3])[0];
 return pane?{mode:'single',panes:[pane]}:null;
}
let foldSignature='';
function measureFold(){
 const geometry=foldGeometry(),signature=geometry?JSON.stringify(geometry):'';
 if(signature===foldSignature)return;
 foldSignature=signature;
 if(!geometry)root.removeAttribute('data-nh7-fold-player');
 else {
  geometry.panes.forEach((rect,i)=>rect.forEach((value,j)=>set('--nh7-fold-'+i+'-'+['x','y','w','h'][j],value+'px')));
  if(root.dataset.nh7FoldPlayer!==geometry.mode)root.dataset.nh7FoldPlayer=geometry.mode;
 }
 // Keep the existing focused editor visible on a genuine geometry change.
 // No blur, focus replacement, text write, or scroll on an idle frame.
 const active=document.activeElement;
 if(active?.matches('input:not([type=range]),textarea,select')&&active.closest('.nh7p500-full:not([hidden])'))
  active.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
}
function measure(){
 frame=0;frames++;
 let platform='web';try{platform=window.Capacitor?.getPlatform?.()||window.cordova?.platformId||'web'}catch(_){}
 root.classList.toggle('nh7-platform-native',platform==='ios'||platform==='android');
 const height=Math.min(innerHeight,window.visualViewport?.height||innerHeight);
 if(height>0)set('--nh7-platform-height',Math.round(height)+'px');
 for(const [name,selector]of [['header','.topbar'],['nav','.bottom-nav']]){
  const box=document.querySelector('#appShell > '+selector)?.getBoundingClientRect();
  if(box?.height)set('--nh7-platform-'+name,Math.ceil(box.height)+'px');
 }
 measureFold();
 root.classList.add('nh7-platform-ready');
}
function schedule(){if(!frame)frame=requestAnimationFrame(measure)}
function start(){
 if(started)return;started=true;
 const header=document.querySelector('#appShell > .topbar'),nav=document.querySelector('#appShell > .bottom-nav');
 if(window.ResizeObserver){const observer=new ResizeObserver(()=>{observations++;schedule()});if(header)observer.observe(header);if(nav)observer.observe(nav)}
 schedule();
}
window.NH7PlatformWave7={refresh:schedule,metrics:()=>({frames,observations,started})};
addEventListener('resize',schedule,{passive:true});addEventListener('orientationchange',schedule,{passive:true});
addEventListener('pageshow',schedule,{passive:true});
addEventListener('nh7-route-changed-wave6',()=>{if(root.classList.contains('nh7-platform-native')){const view=document.getElementById('view');if(view)view.scrollTop=0}schedule()});
// Posture changes may occur without a viewport resize. Use the same
// frame-coalesced measurement; no polling or device-name heuristics.
window.matchMedia?.('(horizontal-viewport-segments: 2)')?.addEventListener?.('change',schedule);
window.matchMedia?.('(vertical-viewport-segments: 2)')?.addEventListener?.('change',schedule);
window.matchMedia?.('(device-posture: folded)')?.addEventListener?.('change',schedule);
window.visualViewport?.addEventListener('resize',schedule,{passive:true});
window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
document.addEventListener('deviceready',schedule,{once:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
