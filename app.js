import {renderSocial} from './social/pages.js';
import {icon} from './icons.js';
const root=document.getElementById('root');
const result=await fetch('./metrics.json');
if(!result.ok)throw Error('Не удалось загрузить опубликованный срез');
const s=await result.json();
const sections=[
 ['overview','Рабочий стол','grid'],['marketing','Маркетинг','chart'],['feedback','Обращения и отзывы','files'],['visitors','Посещаемость','traffic'],['floor-map','Помещения по этажам','layers'],['markup','На проверке','tool'],['agreements','Договоры и сроки','calendar'],['balances','Долги по 1С','wallet'],['payers','Кто платит','wallet'],['losses','Потери','chart'],['opportunities','Возможности','opportunity'],['forecast','Прогноз','trend'],['report','Отчёт собственнику','files'],['data','Данные','database'],['leasing','Воронка аренды','funnel'],['documents','Документы','files'],['handover','Передача помещения','key']
];
const h=x=>String(x??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>x==null?'—':new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(x);
const money=x=>x==null?'—':n(x)+' ₸';
const dt=x=>x?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(x)):'—';
const month=x=>new Date(x).toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
const statuses={VACANT:'Свободно',OCCUPIED:'Занято',RENOVATION:'Ремонт',RESERVED:'Бронь',ACTIVE:'Действует',ENDED:'Завершён',DRAFT:'Черновик',TERMINATED:'Расторгнут'};
const panel=(name,body)=>'<section class="panel"><div class="panel-head"><h2>'+h(name)+'</h2></div>'+body+'</section>';
const tab=(url,label,on=false)=>'<a href="#'+h(url)+'" class="btn small '+(on?'primary':'')+'">'+h(label)+'</a>';
const table=(cols,rows)=>'<div class="table-scroll"><table><thead><tr>'+cols.map(t=>'<th>'+h(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+h(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const card=(label,value,note,target,glyph)=>'<a class="metric" href="#'+target+'"><span class="metric-icon">'+icon(glyph)+'</span><div class="metric-label">'+h(label)+'</div><div class="metric-value">'+h(value)+'</div><div class="metric-note">'+h(note)+'</div></a>';
const total=(a,fn)=>a.reduce((v,r)=>v+fn(r),0);
const group=(a,key)=>Object.entries(Object.groupBy(a,key));
const floors=[...new Set(s.units.map(u=>u.floor))];
const tools=links=>'<div class="map-actions">'+links.join('')+'</div>';
const note=t=>'<p class="snapshot-note">'+h(t)+'</p>';
const overviewCards=()=>'<div class="metrics">'+[
 card('Начислено аренды',money(s.accrued),month(s.asOf),'report','files'),
 card('Поступления по 1С',money(s.received),dt(s.period.periodFrom)+' — '+dt(s.period.periodTo),'payers','wallet'),
 card('Долг по 1С',money(s.debt),'На '+dt(s.period.periodTo),'balances','wallet'),
 card('Заполняемость',n(s.occupancy.ratioBps/100)+'%',n(s.occupancy.occupied/100)+' м² занято','floor-map','layers')
].join('')+'</div>';
const rooms=rows=>table(['Помещение','Этаж','Площадь, м²','Статус','Арендатор'],rows.map(u=>[u.ref,u.floor,n(u.area),statuses[u.status]??u.status,u.tenant??'—']));
const leases=rows=>table(['Договор','Арендатор','Помещение','Начало','Окончание','Статус'],rows.map(c=>[c.ref,c.tenant,c.unit,dt(c.start),dt(c.end),statuses[c.status]??c.status]));
const expiry=()=>table(['Срок до окончания','Договоров','Аренда в месяц'],s.expiry.map(e=>[e.name,e.count,money(e.amount)]));
function chart(rows,key,label){
 if(!rows.length)return '';
 const w=720,max=Math.max(...rows.map(x=>x[key]),1), divisor=Math.max(rows.length-1,1);
 const points=rows.map((r,i)=>[12+i*696/divisor,115-r[key]/max*90].join(',')).join(' ');
 return '<div class="demo-chart"><svg viewBox="0 0 '+w+' 125" role="img" aria-label="'+h(label)+'"><polygon points="12,115 '+points+' 708,115" fill="#e3f1e9"/><polyline points="'+points+'" stroke-width="3" stroke="#247054" fill="none"/></svg><div class="legend">'+h(rows[0].label)+' — '+h(rows.at(-1).label)+'</div></div>';
}
function page(key,q){
 switch(key){
 case 'overview':return overviewCards()+'<div class="snapshot-grid">'+panel('Ближайшие окончания договоров',expiry()+tools([tab('agreements','Открыть договоры')]))+panel('На проверке',note('Передано на проверку разметок: '+s.reviews)+tools([tab('markup','Открыть раздел')]))+'</div>'+panel('Посещаемость',chart(s.traffic.slice(0,14).reverse().map(x=>({...x,label:dt(x.day)})),'entered','Входы за доступные дни')+tools([tab('visitors','Посмотреть по дням')]));
 case 'visitors':{
   const days=[7,14,30].includes(+q.get('days'))?+q.get('days'):30, daily=q.get('view')==='days';
   const cutoff=new Date(s.traffic[0].day).valueOf()-(days-1)*86400000;
   const rows=s.traffic.filter(d=>new Date(d.day).valueOf()>=cutoff);
   const full=rows.filter(r=>r.complete);
   const link=(d,v)=>'visitors?days='+d+'&view='+(v?'days':'summary');
   return tools([tab(link(days,false),'Общая',!daily),tab(link(days,true),'По дням',daily),...[7,14,30].map(d=>tab(link(d,daily),d+' дней',d===days))])+'<div class="metrics">'+card('Входы за полные дни',n(total(full,t=>t.entered)),full.length+' полных дней',link(days,true),'traffic')+card('Выходы за полные дни',n(total(full,t=>t.exited)),'По данным счётчиков',link(days,true),'traffic')+'</div>'+panel('Входы по дням',chart(rows.toReversed().map(t=>({...t,label:dt(t.day)})),'entered','Посещения'))+(daily?panel('Дневные значения',table(['День','Вошли','Вышли','Данные'],rows.map(r=>[dt(r.day),n(r.entered),n(r.exited),r.complete?'Полный день':'Предварительные']))):'');
 }
 case 'floor-map':{
   const floor=q.get('floor'),filtered=floor?s.units.filter(u=>u.floor===floor):s.units;
   return tools([tab('floor-map','Все этажи',!floor),...floors.map(f=>tab('floor-map?floor='+encodeURIComponent(f),f,f===floor))])+panel('Реестр площадей',rooms(filtered));
 }
 case 'agreements':return panel('Ближайшие окончания · на '+dt(s.asOf),expiry())+panel('Лента договоров',leases(s.contracts.toSorted((a,b)=>(a.end||'9999').localeCompare(b.end||'9999'))));
 case 'balances':return '<div class="metrics">'+card('Долг по 1С',money(s.debt),'На '+dt(s.period.periodTo),'balances','wallet')+card('Авансы',money(s.advance),'На ту же дату','balances','wallet')+'</div>'+panel('Остатки по контрагентам',table(['Контрагент','Задолженность'],s.debtors.map(d=>[d.name,money(d.amount)])));
 case 'payers':return panel('Арендаторы · на '+dt(s.asOf),table(['Арендатор','Аренда в месяц','Доля','Остаток по счетам'],s.tenants.toSorted((a,b)=>b.amount-a.amount).map(t=>[t.name,money(t.amount),n(t.monthlyShare/100)+'%',money(t.due)])));
 case 'losses':return panel('От прайса к начислениям',table(['Показатель','Сумма'],s.waterfall.map(x=>[x.name,(x.kind==='loss'?'−':'')+money(x.amount)])))+panel('На дату среза',table(['Показатель','Сумма'],[['Накопленный простой',money(s.vacancyToDate)],['Просроченный долг по счетам',money(s.overdue)],['Расчётная пеня',money(s.penalty)]]));
 case 'opportunities':return panel('Оценка возможностей',table(['Мера','Оценка эффекта в год'],s.opportunities.map(x=>[x.name,x.effect===null?'Без оценки':money(x.effect)])));
 case 'forecast':{
   const rows=s.forecast.map(x=>({...x,label:month(Date.UTC(x.year,x.month-1,1))}));return panel('Ожидаемые начисления за 12 месяцев',note(money(total(rows,r=>r.amount)))+chart(rows,'amount','Прогноз начислений по месяцам'))+panel('Прогноз по месяцам',table(['Период','Начисление'],rows.map(x=>[x.label,money(x.amount)])));
 }
 case 'report':return tools(['<button class="btn small" data-print>Печать отчёта</button>'])+overviewCards()+panel('По этажам',table(['Этаж','Помещений','Занятая площадь','Свободная площадь'],group(s.units,u=>u.floor).map(([f,units])=>[f,units.length,n(total(units.filter(u=>u.status==='OCCUPIED'),u=>u.area))+' м²',n(total(units.filter(u=>u.status==='VACANT'),u=>u.area))+' м²'])))+panel('Договоры по срокам',expiry());
 case 'data':{
   const mode=q.get('view')||'units',term=(q.get('q')||'').trim().toLocaleLowerCase('ru');
   const items=mode==='contracts'?s.contracts:s.units;
   const find=u=>Object.values(u).some(v=>String(v??'').toLocaleLowerCase('ru').includes(term));
   const found=items.filter(find);
   return tools([tab('data?view=units','Помещения · '+s.units.length,mode!=='contracts'),tab('data?view=contracts','Договоры · '+s.contracts.length,mode==='contracts')])+'<form class="lookup" data-lookup><input type="hidden" name="view" value="'+(mode==='contracts'?'contracts':'units')+'"><label for="lookup">Поиск по реестру</label><input id="lookup" name="q" value="'+h(term)+'" placeholder="Код или арендатор"><button class="btn small" type="submit">Найти</button></form>'+panel('Записей · '+found.length,mode==='contracts'?leases(found):rooms(found));
 }
 case 'markup':return panel('Разметки, ожидающие проверки',note('На проверке: '+s.reviews));
 case 'leasing':return panel('Заявки по этапам',table(['Этап','Заявок'],s.stages.map(x=>[x.name,x.count])));
 case 'documents':return panel('Документы в CRM',table(['Статус','Документов'],Object.entries(s.documents)));
 case 'handover':return panel('Передача помещений',table(['Статус','Количeство'],[['В работе',s.handover.total-s.handover.completed],['Завершено',s.handover.completed]]));
 }
}
let opened=false;
function render(){
 const [hash,query]=location.hash.slice(1).split('?');
 const aliases={map:'floor-map',debts:'balances',contracts:'agreements',summary:'overview'};
 const section=sections.find(x=>x[0]===(aliases[hash]||hash))||sections[0];
 const [key,title]=section;
 document.title=title+' · Коктал';
 if(!root.querySelector('.app-shell')){
  root.innerHTML='<div class="app-shell"><aside class="sidebar" id="section-menu"><a class="brand" href="#overview"><img width="35" height="35" src="./mark.svg" alt=""><span><strong>Коктал</strong><small>CRM торгового центра</small></span></a><nav aria-label="Разделы"></nav><div class="side-foot"><span class="pill">Срез CRM</span></div></aside><button class="nav-dismiss" type="button" aria-label="Закрыть меню" data-menu></button><div class="workspace"><header class="top"><button class="menu btn" data-menu type="button" aria-controls="section-menu" aria-label="Меню">'+icon('menu')+'</button><a class="search-trigger" href="#data">'+icon('search')+' Найти в реестре</a><span class="demo-indicator">Срез CRM</span></header><main></main></div></div>';
 }
 root.querySelector('nav').innerHTML=sections.map(([id,label,g])=>'<a href="#'+id+'" '+(id===key?'aria-current="page"':'')+'>'+icon(g)+'<span>'+h(label)+'</span></a>').join('');
 if(key==='marketing'||key==='feedback'){
   renderSocial(root.querySelector('main'),key,new URLSearchParams(query));
 } else root.querySelector('main').innerHTML='<header class="page-head"><h1>'+h(title)+'</h1></header>'+page(key,new URLSearchParams(query))+note('Опубликовано '+dt(s.published)+' · Обезличенный срез CRM. Реестр от '+dt(s.registry)+'.');
 root.querySelector('.sidebar').classList.toggle('open',opened);root.querySelector('[aria-controls=section-menu]').setAttribute('aria-expanded',String(opened));
}
root.addEventListener('click',e=>{if(e.target.closest('[data-menu]')){opened=!opened;render()}if(e.target.closest('[data-print]'))window.print()});
root.addEventListener('submit',e=>{if(e.target.matches('[data-lookup]')){e.preventDefault();location.hash='data?'+new URLSearchParams(new FormData(e.target))}});
window.addEventListener('hashchange',()=>{opened=false;render();window.scrollTo(0,0)});
render();
