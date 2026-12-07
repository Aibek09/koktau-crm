const number = value => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(value);
const median = values => {
  const ordered = [...values].sort((a,b)=>a-b);
  const i=Math.floor(ordered.length/2);
  return ordered.length%2?ordered[i]:(ordered[i-1]+ordered[i])/2;
};
const rate = v => v.views>0 && [v.likes,v.comments,v.shares].every(Number.isFinite) ? (v.likes+v.comments+v.shares)*100/v.views : null;
const benchmarks=[['Просмотры',v=>v.views,''],['Вовлечение',rate,'%'],['Досмотры',v=>v.completion,'%']];
export function stats(video, videos) {
  const account=v=>v.account==='Подключённый TikTok'?v.link?.match(/tiktok\.com\/(@[\w.-]+)\//i)?.[1]:v.account;
  const peers=videos.filter(v=>account(video) && v.id!==video.id && account(v)===account(video) && v.channel===video.channel && v.days===video.days && !!v.demo===!!video.demo);
  const metrics=benchmarks.map(([name,get,unit])=>{
    const value=get(video), sample=peers.map(get).filter(Number.isFinite);
    const base=sample.length>=3?median(sample):null;
    return {name,value,unit,n:sample.length,base,index:Number.isFinite(value)&&base>0?value/base:null};
  });
  const indices=metrics.map(m=>m.index).filter(Number.isFinite);
  const ratio=indices.length?median(indices):null;
  const label=ratio===null?'Мало данных':ratio>=1.2?'Выше обычного':ratio<=.8?'Ниже обычного':'В пределах нормы';
  const evidence=metrics.filter(m=>m.index!==null).map(m=>m.name+' '+number(m.value)+m.unit+' / медиана '+number(m.base)+m.unit+' (n='+m.n+')').join(' · ');
  return {ratio,label,metrics,evidence:(evidence||'Недостаточно сопоставимых измерений')+' · '+video.channel+' · '+video.account+' · '+video.days+' дн.'};
}
export const ideaNext={'Идея':'Взять на отбор','Отбор':'Подготовить сценарий','Сценарий':'В производство','В производстве':'Записать публикацию','Опубликовано':'Разобрать результат','Разобрано':'Разбор завершён'};
export const isReview=t=>t.channel==='2GIS' && t.kind==='Отзыв';
export const awaitingReply=t=>t.status!=='Закрыто' && t.messages.filter(m=>m.from!=='CRM').at(-1)?.from==='Посетитель';
export const canAutoReply=t=>t.demo && !t.owner && awaitingReply(t) && t.topic==='Благодарность' && /^(спасибо|благодарю)( за (ролик|ответ|помощь))?[,! .]*(очень понравилось[!. ]*)?$/iu.test(t.messages.filter(m=>m.from!=='CRM').at(-1)?.text.trim());
export const localDay=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Almaty'});

export function topics(text) {
  const normalized=text.toLocaleLowerCase('ru');
  const match = [
    ['Аренда',/аренд|помещени.*(снят|сда)|свободн.*площад/],
    ['Парковка',/парков|паркинг|въезд/],
    ['Навигация',/указател|найти|вход|заблуд/],
    ['Чистота',/гряз|уборк|чистот|мусор/],
    ['Пожелание',/хотелось|было бы|пожелан|добавьте/],
    ['Благодарность',/понравил|спасибо|отличн|классн/],
  ].find(([,pattern])=>pattern.test(normalized));
  return match?.[0] ?? 'Другое';
}

const sourceHomes={Instagram:'https://www.instagram.com/direct/inbox/',TikTok:'https://www.tiktok.com/', '2GIS':'https://account.2gis.ru/',WhatsApp:'https://web.whatsapp.com/'};
const marketingTabs=[['overview','Обзор'],['content','Аналитика роликов'],['queue','Очередь контента'],['channels','Каналы']];
const feedbackTabs=[['inbox','Входящие сообщения'],['comments','Комментарии соцсетей'],['reviews','Отзывы 2GIS']];
export const tabs=[...marketingTabs,...feedbackTabs,['rent','Лиды на аренду']];
const threadTab=t=>isReview(t)?'reviews':t.kind==='Комментарий'?'comments':'inbox';
const sectionForTab=tab=>marketingTabs.some(([key])=>key===tab)?'marketing':'feedback';
export function renderEngagement(state,params,ui,section='marketing') {
  const {button,header}=ui, data=state.engagement;
  const marketing=section==='marketing', visibleTabs=marketing?marketingTabs:feedbackTabs;
  const title=marketing?'Маркетинг':'Обращения и отзывы';
  const requestedTab=params.get('tab');
  const tab=visibleTabs.some(([id])=>id===requestedTab)||(!marketing&&requestedTab==='rent')?requestedTab:visibleTabs[0][0];
  const requested=params.get('mode');
  const mode=requested==='work'||requested==='demo'?requested:(tab==='channels'?'work':'demo');
  const match=x=>!!x.demo===(mode==='demo');
  const nav=visibleTabs.map(([id,label])=>`<a class="btn small ${tab===id?'primary':''}" href="${href(id,mode)}" ${tab===id?'aria-current="page"':''}>${label}</a>`).join('');
  const addLabel={inbox:'Добавить сообщение',comments:'Добавить комментарий',reviews:'Добавить отзыв',rent:'Добавить обращение'};
  const add=mode==='demo'?'':tab==='content'?button('Внести статистику','eng-video','','primary'):addLabel[tab]?button(addLabel[tab],'eng-intake',tab==='reviews'?'2GIS':tab,'primary'):'';
  let body;
  if(tab==='overview') body=overview(state,match,mode,ui,params);
  else if(tab==='channels') body=channels(mode,params,ui);
  else if(tab==='content') body=content(data,match,ui,params,mode,tab);
  else if(tab==='queue') body=contentQueue(data,match,ui,params,mode);
  else body=inbox(state,data,match,tab,ui,params,mode);
  const rentals=marketing?'':`<a class="btn small" href="${href('rent',mode)}" ${tab==='rent'?'aria-current="page"':''}>Лиды на аренду</a>`;
  return header(title,add)+`<section class="eng-work"><div class="eng-toolbar"><nav aria-label="${title}">${nav}</nav><div class="eng-actions"><span class="data-mode" title="${mode==='demo'?'Примеры для знакомства с CRM':'Записи рабочего раздела CRM'}">${mode==='demo'?'Демо-версия':'Рабочие данные'}</span>${rentals}<a class="btn small" href="${href(tab,mode==='demo'?'work':'demo')}">${mode==='demo'?'Рабочие данные':'Открыть демо'}</a></div></div>
    ${body}</section>`;
}

const calendarDay = at => at && Number.isFinite(Date.parse(at)) ? new Date(at).toLocaleDateString('sv-SE',{timeZone:'Asia/Almaty'}) : '';
const offsetDay = (day,offset) => new Date(Date.parse(day+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);
const shortDate = day => day.slice(8)+'.'+day.slice(5,7);
const incoming = t => t.messages.filter(m=>m.from==='Посетитель');
const dueContact = l => l && !l.outcome && l.contactDate && l.contactDate<=localDay();
function overview(state,match,mode,{safe},params) {
  const demo=mode==='demo', length=[7,14,30].includes(+params.get('period'))?+params.get('period'):7;
  const end=demo?'2026-12-07':offsetDay(localDay(),-1);
  const days=Array.from({length:length*2},(_,i)=>offsetDay(end,i+1-length*2));
  const prior=days.slice(0,length), current=days.slice(length);
  const data=state.engagement, videos=data.videos.filter(match), threads=data.threads.filter(match);
  const messages=threads.filter(t=>threadTab(t)==='inbox'), comments=threads.filter(t=>threadTab(t)==='comments'), reviews=threads.filter(isReview);
  const ideas=data.ideas.filter(match);
  const rentals=threads.filter(t=>t.topic==='Аренда'||t.lead);
  const leads=state.leads.filter(l=>rentals.some(t=>t.lead===l.id));
  const series=channel=> {
    const clips=videos.filter(v=>v.channel===channel);
    if(!clips.length||clips.some(v=>!Array.isArray(v.dailyViews)||!v.publishedDay))return null;
    const totals=new Map();
    for(const v of clips)v.dailyViews.forEach((n,i)=>{const d=offsetDay(v.publishedDay,i);totals.set(d,(totals.get(d)||0)+n);});
    return days.map(d=>totals.get(d)||0);
  };
  const platforms=['Instagram','TikTok'].map(name=>({name,series:series(name)}));
  const totals=values=>values?[values.slice(length),values.slice(0,length)].map(a=>a.reduce((x,y)=>x+y,0)):[null,null];
  const views=platforms.every(p=>p.series)?totals(days.map((_,i)=>platforms.reduce((s,p)=>s+p.series[i],0))):[null,null];
  const pairs=(rows,dates)=> {
    const recorded=rows.flatMap(dates);
    if((!demo&&!recorded.length)||recorded.some(d=>!d))return [null,null];
    return [current,prior].map(period=>recorded.filter(d=>period.includes(d)).length);
  };
  const opened=t=>[calendarDay(incoming(t)[0]?.at)];
  const received=pairs([...messages,...comments],t=>incoming(t).map(m=>calendarDay(m.at)));
  const newReviews=pairs(reviews,opened), newLeads=pairs(rentals,opened);
  const display=n=>Number.isFinite(n)?number(n):'—';
  const delta=([a,b])=>a==null||b==null?'Нет базы сравнения':(a-b>0?'+':'')+number(a-b)+' к пред. периоду';
  const url=(tab,filters={})=>href(tab,mode,'',new URLSearchParams(filters));
  const focus=(tab,filters,title,n,action)=>`<a class="mk-queue ${n?'':'empty'}" href="${url(tab,filters)}"><strong>${title}</strong><b>${n}</b><small>${action} →</small></a>`;
  const rating=[current,prior].map(period=>{const scored=reviews.filter(t=>period.includes(opened(t)[0])&&Number.isFinite(t.rating));return scored.length?scored.reduce((s,t)=>s+t.rating,0)/scored.length:null;});
  const peak=Math.max(1,...platforms.flatMap(p=>p.series?.slice(length)||[]));
  const step=Math.pow(10,Math.floor(Math.log10(peak)));
  const max=Math.ceil(peak/step)*step;
  const range=a=>shortDate(a[0])+'–'+shortDate(a.at(-1));
  const published=pairs(videos,v=>[v.publishedDay||calendarDay(v.publishedAt)]);
  const kpis=[['Всего просмотров',views],...platforms.map(p=>['Просмотры '+p.name,totals(p.series)]),['Опубликовано роликов',published]];
  const badges=(tab,rows,status)=>[...new Set(rows.map(status))].map(s=>`<a class="mk-stage" href="${url(tab,{status:s})}">${safe(s)} <b>${rows.filter(r=>status(r)===s).length}</b></a>`).join('');
  const queueBlock=`<section class="mk-panel"><h3>Очередь контента</h3><small>Материалы по этапам сейчас</small><div class="mk-queue-stages">${Object.keys(ideaNext).map(stage=>{
    const n=ideas.filter(i=>i.status===stage).length;
    return `<a href="${url('queue',{status:stage})}"><span>${stage}</span><i aria-hidden="true"><i style="width:${ideas.length?100*n/ideas.length:0}%"></i></i><b>${n}</b></a>`;
  }).join('')}</div>${jump('Открыть очередь','queue',mode)}</section>`;
  const scoreLink=(channel,label)=>`<a href="${url('content',{group:channel,status:label})}">${videos.filter(v=>v.channel===channel&&stats(v,videos).label===label).length}</a>`;
  return `<div class="mk-overview"><header class="mk-heading"><div><h2>Результаты за период</h2><small>${range(current)}.${end.slice(0,4)} · сравнение с ${range(prior)}</small></div><nav aria-label="Период обзора">${[7,14,30].map(n=>`<a href="${url('overview',{period:n})}" aria-current="${n===length}">${n} дней</a>`).join('')}</nav></header>
  <div class="mk-kpis">${kpis.map(([label,pair])=>`<article><small>${label}</small><strong>${display(pair[0])}</strong><span>${pair[0]==null?'Нет истории за период':delta(pair)}</span></article>`).join('')}</div>
  <div class="mk-grid"><section class="mk-panel"><h3>Просмотры по дням</h3><div class="mk-legend">${platforms.map((p,i)=>`<span class="mk-key k${i}">${p.name}</span>`).join('')}</div>
  ${platforms.some(p=>p.series)?`<div class="mk-plot"><div class="mk-scale" aria-hidden="true"><span>${number(max)}</span><span>${number(max/2)}</span><span>0</span></div><div class="mk-chart" aria-label="Просмотры по дням">${current.map((day,i)=>`<div tabindex="0" title="${shortDate(day)} · ${platforms.map(p=>p.name+' '+display(p.series?.[length+i])).join(' · ')}">${platforms.map((p,j)=>`<i class="k${j}" style="height:${(p.series?.[length+i]||0)/max*100}%"></i>`).join('')}</div>`).join('')}</div><div class="mk-axis"><span>${shortDate(current[0])}</span><span>${shortDate(end)}</span></div></div>`:'<p>Дневная история просмотров недоступна.</p>'}</section>
  ${queueBlock}</div>
  <div class="mk-grid"><section class="mk-panel"><h3>Требует внимания</h3><div class="mk-work-queues">${focus('reviews',{queue:'waiting'},'Отзывы без ответа',reviews.filter(awaitingReply).length,'Ответить')}${focus('inbox',{queue:'waiting'},'Сообщения ждут ответа',messages.filter(awaitingReply).length,'Открыть')}${focus('comments',{queue:'waiting'},'Комментарии без ответа',comments.filter(awaitingReply).length,'Ответить')}${focus('rent',{queue:'due'},'Пора связаться с лидом',rentals.filter(t=>dueContact(leads.find(l=>l.id===t.lead))).length,'Связаться')}</div></section>
  <section class="mk-panel"><h3>Результаты роликов</h3><small>Все публикации · к медиане своего аккаунта</small><table><thead><tr><th>Платформа</th><th>Выше обычного</th><th>Ниже обычного</th></tr></thead><tbody>${platforms.map(p=>`<tr><td>${channelMark(p.name)} ${p.name}</td><td>${scoreLink(p.name,'Выше обычного')}</td><td>${scoreLink(p.name,'Ниже обычного')}</td></tr>`).join('')}</tbody></table></section></div>
  <div class="mk-grid"><section class="mk-panel"><h3>Обращения и отзывы</h3><small>Новые сообщения и комментарии · ${display(received[0])} (${delta(received)})</small><div>${badges('inbox',messages,t=>t.status)||'Нет сообщений'}</div><p>Отзывы за период <b>${display(newReviews[0])}</b> · ${delta(newReviews)}</p><p>Средняя оценка новых отзывов 2ГИС <b>${display(rating[0])}</b> / 5 · ранее ${display(rating[1])}</p></section>
  <section class="mk-panel"><h3>Заявки на аренду</h3><small>Новые заявки · ${display(newLeads[0])} (${delta(newLeads)})</small><p>Подтверждённых встреч: ${leads.filter(l=>!l.outcome&&l.meeting?.status==='Подтверждено').length}</p><div>${badges('rent',rentals,t=>{const l=leads.find(l=>l.id===t.lead);return l?.outcome?'Завершено':l?.stage||'Входящая заявка';})||'Нет заявок'}</div></section></div></div>`;
}

// Original color artwork distributed by the vector logo catalogue gilbarbara/logos.
const brandFiles={Instagram:'instagram-color.png',WhatsApp:'whatsapp-icon.svg',TikTok:'tiktok-icon.svg','2GIS':'2gis-icon.jpg'};
const channelMark = channel => {
  const file=brandFiles[channel];
  return file?`<span class="eng-mark brand-art" aria-hidden="true"><img width="24" height="24" alt="" src="${new URL('./brands/'+file,import.meta.url).href}"></span>`:`<span class="eng-mark gis" aria-hidden="true">•</span>`;
};
const demoAccounts={Instagram:'@koktal.demo',TikTok:'@koktal.demo',WhatsApp:'Коктал · демо-номер','2GIS':'Коктал · демо-карточка'};
const recordAccount = r => r.demo ? demoAccounts[r.channel] : r.accountLabel || (r.account==='Подключённый TikTok' ? '' : r.account) || 'Аккаунт не указан';
const href=(tab,mode,id='',params)=> {
  const query=new URLSearchParams({tab,mode});
  if(id) query.set('item',id);
  for(const key of ['group','status','period','queue']) if(params?.get(key)) query.set(key,params.get(key));
  return '#'+sectionForTab(tab)+'?'+query.toString().replaceAll('&','&amp;');
};
const jump=(label,tab,mode,id)=>`<a class="eng-jump" href="${href(tab,mode,id)}">${label} →</a>`;
function register(rows,params,tab,mode,ui,groupLabel) {
  const {safe,pill}=ui;
  const visible=rows.filter(r=>(!params.get('group')||params.get('group')===r.group) && (!params.get('status')||params.get('status')===r.status) && (!params.get('queue')||r.queues?.includes(params.get('queue'))));
  const selected=visible.find(r=>r.id===params.get('item'))||visible[0];
  function select(key,label) {
    const values=new Set(rows.map(r=>r[key]).filter(Boolean));
    if(params.get(key))values.add(params.get(key));
    return `<label>${label}<select data-eng-filter="${key}"><option value="">Все</option>${[...values].sort().map(v=>`<option ${params.get(key)===v?'selected':''} value="${safe(v)}">${safe(v)}</option>`).join('')}</select></label>`;
  }
  const list=`<div class="eng-filter">${select('group',groupLabel)}${select('status','Статус')}${params.has('queue')?`<a class="mk-stage" href="${href(tab,mode)}">${params.get('queue')==='due'?'Контакт наступил':'Ждут ответа'} ×</a>`:''}<small>${visible.length} из ${rows.length}</small></div><div class="eng-register"><div class="eng-columns"><span>Источник и запись</span><span>Статус</span><span>${tab==='content'?'Вовлечение':'Следующий шаг'}</span></div>${visible.map(r=>`<a href="${href(tab,mode,r.id,params)}" class="eng-row" aria-current="${r===selected}"><span class="eng-record">${channelMark(r.channel)}<span><strong>${safe(r.title)}</strong><small>${safe(r.channel)} · ${safe(r.meta)}</small></span></span>${pill(r.status,r.tone)}<span class="eng-next">${safe(r.next)}</span></a>`).join('')||'<p class="eng-blank">Нет записей по выбранным условиям.</p>'}</div>`;
  return {list,id:selected?.id};
}


function videoInsights(item, score) {
  const fmt=n=>Number.isFinite(n)?number(n):'—';
  const comparison=score.metrics.filter(m=>Number.isFinite(m.value)||m.name!=='Досмотры').map(m=>{
    const scale=Math.max(m.value||0,m.base||0,1);
    const bar=(label,value,kind)=>`<div class="reel-bar ${kind}"><span>${label}</span><i aria-hidden="true"><em style="width:${Number.isFinite(value)?100*value/scale:0}%"></em></i><b>${fmt(value)}${Number.isFinite(value)?m.unit:''}</b></div>`;
    return `<section><h4>${m.name}</h4>${bar('Ролик',m.value,'current')}${bar('Медиана ('+m.n+')',m.base,'baseline')}</section>`;
  }).join('');
  const entries=[['Лайки',item.likes,'#4169ba'],['Комментарии',item.comments,'#9774c4'],['Репосты',item.shares,'#44a195']];
  if(Number.isFinite(item.saved)) entries.push(['Сохранения',item.saved,'#d4a34f']);
  const total=entries.every(([,n])=>Number.isFinite(n))?entries.reduce((sum,[,n])=>sum+n,0):null;
  let end=0;
  const stops=total>0?entries.map(([,n,color])=>{const start=end; end+=100*n/total; return color+' '+start+'% '+end+'%';}).join(','):'';
  const extra=[['Охват',item.reach,''],['Среднее время просмотра',item.averageWatchMs,' с'],['Время просмотра всего',item.watchMs,' мин']].filter(([,v])=>Number.isFinite(v)).map(([label,v,unit])=>`<div><small>${label}</small><strong>${number(unit===' с'?v/1000:unit===' мин'?v/60000:v)}${unit}</strong></div>`).join('');
  return `<div class="reel-comparison">${comparison}</div>${extra?'<div class="reel-extra">'+extra+'</div>':''}<h3 class="reel-subtitle">Реакции</h3><div class="reel-reactions">${total!==null?`<div class="reel-ring" style="${stops?'background:conic-gradient('+stops+')':''}"><b aria-label="Всего реакций: ${total}">${fmt(total)}</b></div>`:''}<div class="reel-legend">${entries.map(([label,n,color])=>`<div><i style="background:${color}"></i><span>${label}</span><b>${fmt(n)}</b></div>`).join('')}</div></div>`;
}

function content(data,match,ui,params,mode,tab) {
  const {safe,button}=ui, videos=data.videos.filter(match);
  const rows=videos.map(video=>{
    const score=stats(video,videos), engagement=rate(video);
    return {id:video.id,channel:video.channel,group:video.channel,title:video.title,
      meta:recordAccount(video)+' · '+(Number.isFinite(video.views)?number(video.views)+' просмотров':'Просмотры не получены'),status:score.label,
      tone:score.label==='Выше обычного'?'green':score.label==='Ниже обычного'?'amber':'blue',
      next:engagement===null?'Нет данных':number(engagement)+'%'};
  });
  const {list,id}=register(rows,params,tab,mode,ui,'Платформа');
  const item=videos.find(r=>r.id===id);
  let detail='';
  if(item) {
    const score=stats(item,videos), idea=data.ideas.find(i=>match(i)&&i.video===item.id);
    detail=`<small>${safe(item.channel)} · ${safe(recordAccount(item))} · за ${item.days} дн.</small><h2>${safe(item.title)}</h2><div class="eng-result ${score.label==='Ниже обычного'?'reel-low':score.label==='Выше обычного'?'':'reel-neutral'}"><small>Оценка ролика</small><strong>${score.label}</strong><span>Индекс к базе · ${score.ratio===null?'—':score.ratio.toLocaleString('ru-RU',{maximumFractionDigits:3})+'×'}</span></div>
    ${videoInsights(item,score)}
    <div class="eng-actions">${idea?jump('Материал в очереди','queue',mode,idea.id):button('Добавить идею в очередь','eng-idea',item.id,'small')}</div>
    ${item.link && /^https:\/\//i.test(item.link)?`<a class="eng-jump" href="${safe(item.link)}" rel="noreferrer" target="_blank">Открыть ролик в ${safe(item.channel)} ↗</a>`:''}`;
  }
  return `<div class="eng-split"><section><h2>Аналитика роликов</h2>${list}</section>${detail?`<aside class="eng-detail">${detail}</aside>`:''}</div>`;
}

function contentQueue(data,match,{safe,button,pill},params,mode) {
  const ideas=data.ideas.filter(match), videos=data.videos.filter(match);
  const next=i=>i.status==='Опубликовано'&&!i.result?'Внести результат':ideaNext[i.status]||'Открыть материал';
  const rows=ideas.map(i=>{
    const source=videos.find(v=>v.id===i.video);
    return {id:i.id,title:i.title,channel:source?.channel||'Контент',meta:i.owner||'Ответственный не назначен',
      group:i.owner||'Не назначен',status:i.status,next:next(i),tone:i.result?'green':'blue'};
  });
  const {list,id}=register(rows,params,'queue',mode,{safe,pill},'Ответственный');
  const item=ideas.find(i=>i.id===id);
  let detail='';
  if(item){
    const source=videos.find(v=>v.id===item.video), result=item.result;
    const action={'Идея':'select','Отбор':'script','Сценарий':'produce','В производстве':'publish','Опубликовано':result?'review-result':'result'}[item.status];
    const link=result?.link||item.publication?.link;
    const script=item.script?.trim()||'';
    const scenes=script.split(/\s+(?=\d+\s*[–—-]\s*\d+\s*с\s*[·:])/u);
    const timed=scenes.map(line=>line.match(/^(\d+\s*[–—-]\s*\d+\s*с)\s*[·:]\s*([\s\S]+)$/u));
    const storyboard=timed.length && timed.every(Boolean)
      ? `<ol class="brief-scenes">${timed.map(([,time,text])=>`<li><b>${safe(time)}</b><span>${safe(text)}</span></li>`).join('')}</ol>`
      : `<p>${safe(script||'Сценарий пока не добавлен')}</p>`;
    detail=`<aside class="eng-detail brief-card">
      <div class="brief-meta">${pill(item.status,item.result?'green':'blue')}<small>${safe(item.owner||'Ответственный не назначен')}</small></div>
      <header><h2>${safe(item.title)}</h2><small>${safe(item.format||'Короткое вертикальное видео')}</small></header>
      ${item.hypothesis||item.hook?`<section><h4>Гипотеза</h4><p>${safe(item.hypothesis||item.hook)}</p></section>`:''}
      ${item.hook&&item.hypothesis&&item.hook!==item.hypothesis?`<section><h4>Начало ролика</h4><p>${safe(item.hook)}</p></section>`:''}
      <section><h4>Сценарий</h4>${storyboard}</section>
      ${source||item.evidence?`<section class="brief-source"><h4>Наблюдение${source?' · '+safe(source.channel):''}</h4>${source?`<a href="${href('content',mode,source.id)}">${safe(source.title)}</a>`:''}${item.evidence?`<p>${safe(item.evidence)}</p>`:''}</section>`:''}
      ${result?`<div class="eng-result"><small>За ${number(result.days)} дн.</small><strong>${number(result.views)} просмотров</strong><span>Вовлечение · ${rate(result)===null?'—':number(rate(result))+'%'}${source?.days===result.days&&source.views?' · '+number((result.views/source.views-1)*100)+'% просмотров к исходному ролику':''}</span></div>`:''}
      ${link&&/^https:\/\//i.test(link)?`<a class="eng-jump" rel="noreferrer" target="_blank" href="${safe(link)}">Открыть публикацию ↗</a>`:''}
      ${item.conclusion?`<h4>Вывод команды</h4><p>${safe(item.conclusion)}</p>`:''}
      <div class="eng-actions">${action?button(next(item),'eng-'+action,id,'primary'):''}${button('Редактировать','eng-brief',id,'small')}${result&&item.status==='Опубликовано'?button('Уточнить показатели','eng-result',id,'small'):''}</div></aside>`;
  }
  return `<div class="eng-split"><section><h2>Очередь контента</h2>${list}${!ideas.length?jump('Выбрать ролик для идеи','content',mode):''}</section>${detail}</div>`;
}

function inbox(state, data, match, tab, ui, params, mode) {
  const {safe,button,pill}=ui;
  const rent=tab==='rent';
  const threads=data.threads.filter(match);
  const reviews=tab==='reviews';
  const shown=threads.filter(t=>rent?(t.topic==='Аренда'||t.lead):threadTab(t)===tab);
  const themes=Object.entries(shown.reduce((counts,thread)=>({...counts,[thread.topic]:(counts[thread.topic]??0)+1}),{}))
    .filter(([,count])=>count>1).sort((a,b)=>b[1]-a[1]);
  const rows=shown.map(t=>{
    const lead=state.leads.find(item=>item.id===t.lead);
    return {queues:[awaitingReply(t)?'waiting':'',dueContact(lead)?'due':''],id:t.id,channel:t.channel,title:t.name,group:rent?t.source:reviews?t.topic:t.channel,meta:reviews?(t.rating?t.rating+' из 5 · ':'')+t.topic:rent?t.source:t.topic,status:rent?(lead?.outcome?'Завершено':lead?.stage||'Входящая заявка'):t.status,
      tone:t.status==='Закрыто'||lead?.meeting?'green':t.owner?'amber':'blue',next:rent?(lead?.next||'Создать лида'):t.status==='Закрыто'?'Посмотреть ответ':t.owner?'Проверить решение':awaitingReply(t)?'Ответить':'Проверить решение'};
  });
  const {list,id}=register(rows,params,tab,mode,ui,rent?'Источник':reviews?'Тема':'Канал');
  const selected=shown.find(t=>t.id===id);
  return `<div class="eng-summary">${pill('Открыто · '+shown.filter(t=>t.status!=='Закрыто').length,'blue')}${!rent?themes.map(([theme,count])=>pill(theme+' · '+count,'amber')).join(''):''}</div>
    <div class="eng-split"><section><h2>${rent?'Лиды на аренду':reviews?'Отзывы 2GIS':tab==='comments'?'Комментарии соцсетей':'Входящие сообщения'}</h2>${list}</section>${[selected].filter(Boolean).map(thread=>{
      const lead=state.leads.find(item=>item.id===thread.lead);
      const open=thread.status!=='Закрыто';
      const guide=reviews?'Публичный ответ проверяет сотрудник в кабинете 2ГИС.':rent?'Помощник уточняет параметры. Вариант и время согласует менеджер.':canAutoReply(thread)?'На простую благодарность помощник может ответить в демо.':'Помощник готовит черновик. Публикацию ответа и сложные вопросы ведёт сотрудник.';
      return `<aside class="eng-detail eng-card" id="eng-${safe(thread.id)}"><div class="eng-card-head"><div><small>${channelMark(thread.channel)} ${safe(thread.channel)} · ${safe(recordAccount(thread))} · ${safe(thread.kind)} · ${safe(thread.topic)}</small><h3>${safe(thread.name)}</h3></div>${pill(thread.status,open?'blue':'green')}</div>
      ${thread.owner?`<p>Ответственный · ${safe(thread.owner)}</p>`:''}
      ${reviews?'':`<small>${guide}</small>`}
      <p>${reviews && thread.rating?thread.rating+' из 5 · ':''}Источник · ${safe(thread.source)}${thread.reference?' · '+safe(thread.reference):''}</p>
      ${rent?jump('Исходное обращение',threadTab(thread),mode,thread.id):''}
      ${thread.video?jump('Ролик, с которого пришёл запрос','content',mode,thread.video):''}
      ${!rent && thread.lead?jump('Карточка лида','rent',mode,thread.id):''}
      ${reviews && thread.messages.length?`<blockquote class="review-quote">${safe(thread.messages[0].text)}</blockquote>`:''}
      ${reviews?`<details class="review-log"><summary>История обращения · ${thread.messages.length}</summary>`:''}<ol class="eng-messages">${thread.messages.map(message=>`<li><strong>${safe(message.from)}</strong><p>${safe(message.text)}</p></li>`).join('')}</ol>${reviews?'</details>':''}
      ${thread.draft?`<div class="eng-draft"><strong>Черновик помощника</strong><p>${safe(thread.draft)}</p>${button('Скопировать','eng-copy',thread.id,'small')}${button('Зафиксировать ответ','eng-reply',thread.id,'small')}</div>`:''}
      ${rent && lead?`<div class="eng-lead"><h4>${lead.outcome?'Завершено · '+safe(lead.outcome):'Сделка · '+safe(lead.stage)}</h4><small>Менеджер · ${safe(lead.owner)} · Контакт · ${safe(lead.contactDate||'не назначен')}</small><p>${safe(lead.need)}</p><p>Следующий шаг · ${safe(lead.next)}</p>
      ${lead.meeting?`<p><strong>${lead.meeting.status==='Предложено'?'Встреча предложена':'Встреча подтверждена'}</strong> · ${safe(lead.meeting.time.replace('T',' '))} (Астана)</p>`:''}
      ${lead.matches?.length?`<ul>${lead.matches.map(id=>state.units.find(unit=>unit.id===id)).filter(Boolean).map(unit=>`<li>${button('Помещение '+unit.id,'viewUnit',unit.id,'small')} ${number(unit.area)} м² · ${unit.rate==null?'ставка не указана':number(unit.rate)+' ₸/м² по реестру'}</li>`).join('')}</ul>`:lead.matches?'<p>Свободных вариантов в реестре не найдено.</p>':''}
      <div class="eng-actions">${!lead.outcome?button('Назначить контакт','eng-followup',thread.id,'primary')+button('Завершить работу','eng-finish-lead',thread.id,'small')+button('Уточнить параметры','eng-qualify',thread.id,'small'):''}${!lead.outcome && lead.criteria?button('Подобрать помещения','eng-match',thread.id,'small'):''}
      ${!lead.outcome && lead.matches?.length?button('Предложить встречу','eng-meeting',thread.id,'small'):''}${!lead.outcome && lead.meeting?.status==='Предложено'?button('Подтвердить встречу','eng-confirm',thread.id,'small'):''}
      <a class="btn small" href="#leasing?mode=${thread.demo?'demo':'work'}">Воронка аренды</a></div></div>`:''}
      <div class="eng-actions">${open && canAutoReply(thread) && !reviews?button('Ответ помощника · демо','eng-auto',thread.id,'primary'):''}${open?button('Подготовить ответ','eng-draft',thread.id,thread.draft?'small':'primary')+button('Добавить реплику','eng-message',thread.id,'small')+button('Передать сотруднику','eng-assign',thread.id,'small')+
        (!lead?button('Создать сделку','eng-lead',thread.id,'small'):'')+button('Закрыть','eng-close',thread.id,'small'):''}
      ${thread.demo?'':`<a class="btn small" target="_blank" rel="noopener noreferrer" href="${safe(thread.link||sourceHomes[thread.channel])}">${thread.link?'Исходное сообщение':'Открыть '+thread.channel}</a>`}</div></aside>`;
    }).join('')}</div>`;
}

const providers={
  instagram:{name:'Instagram',detail:'Импорт Reels, просмотров, взаимодействий и доступных комментариев. Публичные ответы и Direct — в Instagram.',docs:'https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api'},
  tiktok:{name:'TikTok',detail:'Импорт публичных роликов и счётчиков из Display API. Читать тексты комментариев и отвечать можно в TikTok.',docs:'https://developers.tiktok.com/docs/en/tiktok-api-v2-video-list'},
  whatsapp:{name:'WhatsApp',detail:'Проверка доступа к выбранному бизнес-номеру. Переписку переносит сотрудник. Для автоматических входящих нужен обработчик вебхуков Cloud API.',docs:'https://www.postman.com/meta/whatsapp-business-platform/documentation/wl'},
  '2gis':{name:'2GIS',detail:'Привязка карточки организации. Отзывы и публичные ответы — в кабинете компании. Обращение можно перенести в CRM вручную.',docs:'https://help.2gis.ru/question/kak-rabotat-s-otzyvami-klientov-instrukciya-dlya-kompaniy'}
};
const demoKey='koktal.engagement.connections.demo.v1';
function demoConnections(){
  try{return JSON.parse(localStorage.getItem(demoKey))||{};}catch{return {};}
}
async function channelRequest(id,action,search=''){
  const response=await fetch('/api/channels/'+id+'/'+action+search,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  const data=await response.json();
  if(!response.ok) throw Error(data.error||'Не удалось связаться с сервером.');
  return data;
}
function channels(mode,params,{safe}) {
  const demo=mode==='demo', selected=Object.hasOwn(providers,params.get('item'))?params.get('item'):'instagram';
  const provider=providers[selected],saved=demo?demoConnections():{};
  const action=(id,verb,text)=>`<button class="btn small ${verb==='connect'?'primary':''}" data-channel-action="${verb}" data-channel-id="${id}">${text}</button>`;
  if (!demo) queueMicrotask(()=>document.querySelectorAll('[data-channel-status]').forEach(async el=>{
    try{const r=await channelRequest(el.dataset.channelStatus,'status'); el.textContent=r.message; if(el.isConnected && selected===el.dataset.channelStatus)document.querySelector('[data-account-label]').textContent=r.accountLabel||'';}
    catch{el.textContent='Статус недоступен';}
  }));
  return `<div class="eng-split eng-channels" data-channel-mode="${mode}"><section><h2>Подключения</h2><div class="eng-register">${Object.entries(providers).map(([id,p])=>`<a class="eng-channel-row" aria-current="${selected===id}" href="${href('channels',mode,id)}">${channelMark(p.name)}<strong>${p.name}</strong><small data-channel-status="${id}">${demo?(saved[id]?'Подключён · демо':'Демо · готов к настройке'):'Проверяем настройки…'}</small><b>›</b></a>`).join('')}</div>
    <div class="eng-channel-tools"><div><small>Настройки канала</small><h2>${channelMark(provider.name)} ${provider.name}</h2><small data-account-label>${demo?safe(demoAccounts[provider.name]):''}</small></div><p>${provider.detail}</p><div class="eng-actions">${action(selected,'connect','Подключить')}${action(selected,'check','Проверить связь')}${action(selected,'sync','Синхронизировать')}</div>
    <a class="eng-jump" href="${provider.docs}" target="_blank" rel="noreferrer">Документация сервиса ↗</a>
    ${!demo&&selected==='2gis'?`<form data-card-form><label>Карточка организации в 2ГИС<input type="url" required name="card" placeholder="https://2gis.kz/astana/firm/…"></label><button class="btn small">Привязать карточку</button></form>`:''}</div></section>
    <aside class="eng-detail eng-chat"><small>Настройки CRM</small><h2>Локальный чат</h2><p>Назовите действие и канал. Вход в рабочий аккаунт откроется у сервиса.</p><div class="eng-chat-log" aria-live="polite">${params.has('oauth')?`<p>${params.get('oauth')==='ok'?'Аккаунт подключён.':'Вход не завершён. Проверьте разрешения и повторите.'}</p>`:''}</div>
    <form data-channel-chat><label for="eng-command">Команда</label><div><input autocomplete="off" maxlength="100" id="eng-command" placeholder="Проверь Instagram" required><button class="btn primary" aria-label="Выполнить команду">→</button></div></form>
    <small>Например, «Подключи TikTok», «Проверь WhatsApp» или «Синхронизируй Instagram».</small></aside></div>`;
}
function chatLine(text,type='assistant'){
  const el=document.createElement('p');el.className='eng-chat-'+type;el.textContent=text;
  document.querySelector('.eng-chat-log')?.append(el);el.scrollIntoView({block:'nearest'});
  return el;
}
export function bindChannelControls(sync, demoSync) {
  document.addEventListener('change',e=>{
    if(!e.target.matches('[data-eng-filter]')) return;
    const params=new URLSearchParams(location.hash.split('?')[1]);
    const key=e.target.dataset.engFilter;
    if(e.target.value)params.set(key,e.target.value);else params.delete(key);
    params.delete('item');
    location.hash=sectionForTab(params.get('tab')||'inbox')+'?'+params;
  });
  let busy=false;
  async function run(id,action) {
    const area=document.querySelector('[data-channel-mode]');if(!area)return;
    if(busy){chatLine('Дождитесь ответа на предыдущую команду.');return;}
    busy=true;
    const controls=area.querySelectorAll('[data-channel-action], [data-channel-chat] input, [data-channel-chat] button');
    controls.forEach(control=>control.disabled=true);
    const demo=area.dataset.channelMode==='demo',name=providers[id].name;
    try{
      if(demo){
        const state=demoConnections();
        if(action==='connect'){state[id]=true;localStorage.setItem(demoKey,JSON.stringify(state));area.querySelector('[data-channel-status="'+id+'"]').textContent='Подключён · демо';chatLine(name+' · тестовый аккаунт подключён.');}
        else if(!state[id])chatLine(name+' · сначала выполните «Подключи '+name+'».');
        else if(action==='sync'){const result=await demoSync(name);chatLine(result);}
        else chatLine(name+' · тестовое подключение работает. Внешних запросов нет.');
        return;
      }
      if(action==='sync' && ['instagram','tiktok'].includes(id)){
        await sync(name);chatLine(name+' · импорт завершён. Записи доступны в рабочих списках.');return;
      }
      const r=await channelRequest(id,action);
      const el=chatLine(name+' · '+r.message);
      if(r.accountLabel && area.querySelector('[aria-current=true] [data-channel-status]')?.dataset.channelStatus===id)area.querySelector('[data-account-label]').textContent=r.accountLabel;
      if(r.url){
        const link=document.createElement('a');link.className='eng-jump';link.href=r.url;link.textContent=id==='2gis'?'Открыть 2ГИС ↗':'Продолжить в '+name+' →';if(id==='2gis'){link.target='_blank';link.rel='noopener noreferrer';}el.append(document.createElement('br'),link);
      }
    }catch(error){chatLine(name+' · '+error.message);}
    finally{busy=false;controls.forEach(control=>control.disabled=false);}
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-channel-action]');if(b)run(b.dataset.channelId,b.dataset.channelAction);
  });
  document.addEventListener('submit',async e=>{
    if(e.target.matches('[data-card-form]')){
      e.preventDefault();try{const r=await channelRequest('2gis','link','?'+new URLSearchParams(new FormData(e.target)));chatLine(r.message);document.querySelector('[data-channel-status="2gis"]').textContent='Карточка привязана · вручную';}catch(error){chatLine(error.message);}return;
    }
    if(!e.target.matches('[data-channel-chat]'))return;
    e.preventDefault();const input=e.target.querySelector('input');const cmd=input.value.trim().toLowerCase();input.value='';
    const parts=cmd.match(/^(подключ\S*|настро\S*|провер\S*|синхрон\S*|обнов\S*)\s+(instagram|инстаграм|tiktok|тикток|whatsapp|ватсап|2gis|2гис)[.!?]?$/iu);
    if(!parts){chatLine('Введите команду из действия и названия канала, например «Подключи TikTok».');return;}
    const id=({инстаграм:'instagram',тикток:'tiktok',ватсап:'whatsapp','2гис':'2gis'})[parts[2]]||parts[2];
    const action=parts[1].startsWith('провер')?'check':/^(обнов|синхрон)/.test(parts[1])?'sync':'connect';
    chatLine(({check:'Проверить',sync:'Синхронизировать',connect:'Подключить'})[action]+' '+providers[id].name,'user');
    await run(id,action);
  });
}
