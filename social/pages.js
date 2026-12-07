import {renderEngagement} from './engagement.js';
const demo=await fetch(new URL('./examples.json',import.meta.url)).then(r=>r.json());
const crm='https://koktau-crm-demo.vercel.app/';
const safe=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sheet=document.createElement('link');
sheet.rel='stylesheet';
sheet.href=new URL('./style.css',import.meta.url).href;
document.head.append(sheet);
const active=()=>/^#(marketing|feedback)(?:\?|$)/.test(location.hash);
const setStyle=()=>{sheet.disabled=!active();};
setStyle();window.addEventListener('hashchange',setStyle);
export function renderSocial(el,section,params){
 setStyle();
 if(params.get('mode')==='work'||params.get('tab')==='channels'){location.replace(crm+location.hash);return;}
 params.set('mode','demo');
 const ui={
   safe,header:title=>'<header class="page-head"><h1>'+safe(title)+'</h1></header>',
   pill:(v,t)=>'<span class="pill '+safe(t)+'">'+safe(v)+'</span>',
   button:(v)=>'<a class="btn small" href="'+crm+safe(location.hash)+'">'+safe(v)+' ↗</a>'
 };
 el.innerHTML=renderEngagement(demo,params,ui,section);
 for(const a of el.querySelectorAll('a[href^="#leasing"]'))a.href=crm+a.hash;
 el.onchange=e=>{
   const field=e.target.dataset.engFilter;if(!field)return;
   if(e.target.value)params.set(field,e.target.value);else params.delete(field);
   params.delete('item');location.hash=section+'?'+params;
 };
}
