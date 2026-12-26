/* Рабочая панель видеопроектов с серверным хранилищем и локальным кешем. */
(() => {
 "use strict";
 const ORDER_KEY="mobi_orders", META_KEY="mobi_crm_v1", MIGRATED_KEY="mobi_crm_server_migrated";
 const statuses=["Новая","На согласовании","Съёмка назначена","Съёмка завершена","На монтаже","Цветокоррекция","Готово","Отменена"];
 const team=["kirillkirilenko837@gmail.com","kastaenjoyer@gmail.com"];
 const views=[
  ["Обзор","dashboard","grid","Дашборд","Сводка по заявкам, съёмкам и оплатам."],
  ["Работа","orders","list","Заявки","Доска проектов и список заказов."],
  ["","clients","users","Клиенты","Контакты, заметки и история заказов."],
  ["","calendar","calendar","Календарь","Съёмки и сроки сдачи проектов."],
  ["","tasks","check","Задачи","Работа над проектами и сроки."],
  ["","materials","file","Материалы","Ссылки на исходники и версии роликов."],
  ["","approvals","check","Согласования","Комментарии и решения по роликам."],
  ["","whatsapp","chat","WhatsApp","Подготовка сообщений для WhatsApp."],
  ["Учёт","finance","money","Финансы","Платежи, расходы и остатки."],
  ["","analytics","chart","Аналитика","Динамика выручки и популярные услуги."],
  ["","team","users","Команда","Ответственные и загрузка команды."],
  ["","alerts","bell","Уведомления","Новые заявки и ближайшие события."]
 ];
 const $=s=>document.querySelector(s);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const read=(key,fallback)=>{try{const v=JSON.parse(localStorage.getItem(key));return v??fallback}catch{return fallback}};
  const write=(key,value)=>{localStorage.setItem(key,JSON.stringify(value))};
  let serverRevision=0,serverReady=false,serverBusy=false,serverQueued=false,serverTimer=null,lastSynced={orders:[],meta:{}};
  function setSyncStatus(text,kind=""){const el=document.querySelector("#syncStatus");if(el){el.textContent=text;el.dataset.kind=kind}}
  const cloneServerState=value=>JSON.parse(JSON.stringify(value));
  const currentState=()=>({orders:cloneServerState(orders),meta:cloneServerState(meta)});
  const normalize=value=>({orders:Array.isArray(value?.orders)?value.orders:[],meta:value?.meta&&typeof value.meta==="object"?value.meta:{},revision:Number(value?.revision)||0});
  function mergeState(remote,local,remoteWins=false){
   const baseOrders=Object.fromEntries((lastSynced.orders||[]).map(o=>[String(o.id),o]));
   const localOrders=Object.fromEntries((local.orders||[]).map(o=>[String(o.id),o]));
   const remoteOrders=Object.fromEntries((remote.orders||[]).map(o=>[String(o.id),o]));
   const rows={...remoteOrders};
   if(remoteWins){
    for(const [id,order] of Object.entries(localOrders))if(!Object.prototype.hasOwnProperty.call(rows,id))rows[id]=order;
   }else{
    for(const [id,order] of Object.entries(localOrders)){
     if(!Object.prototype.hasOwnProperty.call(baseOrders,id)||JSON.stringify(order)!==JSON.stringify(baseOrders[id]))rows[id]=order;
    }
   }
   const baseMeta=lastSynced.meta||{},localMeta=local.meta||{},remoteMeta=remote.meta||{},mergedMeta={...remoteMeta};
   for(const key of ["projects","clients","dismissed"]){
    const bucket={...(remoteMeta[key]||{})},baseBucket=baseMeta[key]||{},localBucket=localMeta[key]||{};
    if(remoteWins){mergedMeta[key]={...localBucket,...bucket};continue}
    for(const itemKey of new Set([...Object.keys(baseBucket),...Object.keys(localBucket)])){
     if(JSON.stringify(baseBucket[itemKey])===JSON.stringify(localBucket[itemKey]))continue;
     if(Object.prototype.hasOwnProperty.call(localBucket,itemKey))bucket[itemKey]=localBucket[itemKey];else delete bucket[itemKey];
    }
    mergedMeta[key]=bucket;
   }
   for(const key of new Set([...Object.keys(baseMeta),...Object.keys(localMeta)])){
    if(["projects","clients","dismissed"].includes(key)||JSON.stringify(baseMeta[key])===JSON.stringify(localMeta[key]))continue;
    if(Object.prototype.hasOwnProperty.call(localMeta,key))mergedMeta[key]=localMeta[key];else delete mergedMeta[key];
   }
   return {orders:Object.values(rows),meta:mergedMeta};
  }
  async function serverRequest(method="GET",data=null){
   const response=await fetch("../api/crm.php",{method,credentials:"same-origin",cache:"no-store",headers:data?{"Content-Type":"application/json"}:{},body:data?JSON.stringify(data):undefined});
   let body={};try{body=await response.json()}catch{}
   return {response,body};
  }
  function scheduleServerSave(){
   if(!serverReady)return;
   serverQueued=true;if(serverBusy)return;
   clearTimeout(serverTimer);serverTimer=setTimeout(pushServer,250);
  }
  async function pushServer(){
   if(!serverReady||serverBusy)return false;
   serverBusy=true;setSyncStatus("Синхронизация…","busy");
   let saved=false,tries=0;
   try{
    while(serverQueued&&tries<3){
     serverQueued=false;const data=currentState();
     const result=await serverRequest("PUT",{...data,revision:serverRevision});
     if(result.response.status===409&&result.body.state){
      const remote=normalize(result.body.state),merged=mergeState(remote,currentState());
      orders=merged.orders;meta=merged.meta;write(ORDER_KEY,orders);write(META_KEY,meta);
      lastSynced={orders:remote.orders,meta:remote.meta};serverRevision=remote.revision;
      serverQueued=true;tries++;continue;
     }
     if(!result.response.ok||!result.body.success)throw new Error(result.body.message||"Ошибка сохранения");
     serverRevision=Number(result.body.revision)||serverRevision;lastSynced=data;saved=true;
    }
    if(serverQueued)throw new Error("Данные CRM меняются одновременно");
    setSyncStatus("Сохранено на сервере","ok");
   }catch(error){
    serverQueued=false;setSyncStatus("Нет синхронизации","error");
    toast("Не удалось передать изменения CRM на сервер.");
   }finally{
    serverBusy=false;
    if(serverQueued){clearTimeout(serverTimer);serverTimer=setTimeout(pushServer,500)}
   }
   return saved;
  }
  async function refreshServer(){
   if(!serverReady||serverBusy||serverQueued||document.querySelector("dialog[open]"))return;
   try{
    const result=await serverRequest();if(!result.response.ok||!result.body.success)return;
    const remote=normalize(result.body);if(remote.revision===serverRevision)return;
    orders=remote.orders;meta=remote.meta;serverRevision=remote.revision;
    lastSynced={orders:remote.orders,meta:remote.meta};write(ORDER_KEY,orders);write(META_KEY,meta);load();render();
    setSyncStatus("Сохранено на сервере","ok");
   }catch{setSyncStatus("Нет соединения с сервером","error")}
  }
  async function initializeServer(){
   let migrationSaved=true;
   load();const legacy={orders:cloneServerState(orders),meta:cloneServerState(meta)};
   const legacyExists=legacy.orders.length>0||Object.keys(legacy.meta).length>0;
   try{
    const result=await serverRequest();if(!result.response.ok||!result.body.success)throw new Error(result.body.message||"Не удалось загрузить CRM");
    const remote=normalize(result.body);serverRevision=remote.revision;lastSynced={orders:remote.orders,meta:remote.meta};
    if(localStorage.getItem(MIGRATED_KEY)!=="1"&&legacyExists){
     const merged=mergeState(remote,legacy,true);orders=merged.orders;meta=merged.meta;
     write(ORDER_KEY,orders);write(META_KEY,meta);
     if(JSON.stringify({orders,meta})!==JSON.stringify({orders:remote.orders,meta:remote.meta})){
      serverReady=true;serverQueued=true;migrationSaved=await pushServer();
      if(migrationSaved&&JSON.stringify(lastSynced)===JSON.stringify({orders,meta}))localStorage.setItem(MIGRATED_KEY,"1");
     }else localStorage.setItem(MIGRATED_KEY,"1");
    }else{
     orders=remote.orders;meta=remote.meta;write(ORDER_KEY,orders);write(META_KEY,meta);
     localStorage.setItem(MIGRATED_KEY,"1");
    }
    load();serverReady=true;
    let tokenAdded=false;for(const item of Object.values(meta.projects||{})){if(item&&typeof item==="object"&&!item.reviewToken){item.reviewToken=makeReviewToken();tokenAdded=true}}
    if(tokenAdded)persist();
    setSyncStatus(migrationSaved?"Сохранено на сервере":"Не удалось синхронизировать",migrationSaved?"ok":"error");render();setInterval(refreshServer,12000);if(!migrationSaved){serverQueued=true;setTimeout(pushServer,3000)}
   }catch(error){
    serverReady=false;load();setSyncStatus("Нет соединения с сервером","error");render();
    toast("Не удалось загрузить CRM с сервера. Локальные данные сохранены.");
   }
  }
  const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 const today=()=>dateKey(new Date());
 const dateObj=s=>{const parts=String(s||"").split("-").map(Number);return parts.length===3?new Date(parts[0],parts[1]-1,parts[2]):new Date()};
 const fmtDate=s=>s?dateObj(s).toLocaleDateString("ru-RU"):"Не указана";
 const money=n=>Number(n||0).toLocaleString("ru-RU")+" ₸";
 const num=n=>Number.isFinite(Number(n))?Number(n):0;
 const uid=()=>Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
 const makeReviewToken=()=>{const bytes=new Uint8Array(24);if(window.crypto?.getRandomValues){window.crypto.getRandomValues(bytes);return [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("")}return uid()+uid()+uid()};
 const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
 const button=(text,action,id="",cls="small-btn")=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+esc(id)+'">'+esc(text)+'</button>';
 const pill=(text,cls="")=>'<span class="pill '+cls+'">'+esc(text)+'</span>';
 const empty=text=>'<p class="empty">'+esc(text)+'</p>';
 const section=(title,body,extra="")=>'<section class="panel"><div class="panel-title"><h2>'+esc(title)+'</h2>'+extra+'</div>'+body+'</section>';
 const sum=(arr,key)=>arr.reduce((a,x)=>a+num(x[key]),0);
 const state={view:"dashboard",board:true,query:"",month:today().slice(0,7),editing:null,draft:null,client:null};
 let orders=[],meta={};
 function load(){
  const o=read(ORDER_KEY,[]),m=read(META_KEY,{});
  orders=Array.isArray(o)?o:[];meta=m&&typeof m==="object"?m:{};
  meta.projects??={};meta.clients??={};meta.dismissed??={};
 }
  function persist(){
   try{write(ORDER_KEY,orders);write(META_KEY,meta);scheduleServerSave();return true}
   catch{toast("Не удалось сохранить данные в браузере");return false}
  }
 const project=id=>orders.find(o=>String(o.id)===String(id));
 const details=id=>meta.projects[String(id)]??={};
 const status=o=>o.st||"Новая";
 const active=o=>!["Готово","Отменена"].includes(status(o));
 const clientName=o=>o.client||"Клиент";
 const clientKey=o=>String(o.contact||o.u||o.client||"").trim().toLocaleLowerCase("ru");
 const paid=o=>sum(details(o.id).payments||[],"amount");
 const expense=o=>sum(details(o.id).expenses||[],"amount");
 const approval=o=>details(o.id).approval||"Не отправлено";
 const due=o=>details(o.id).deadline||"";
 const tasks=o=>details(o.id).tasks||[];
 const materials=o=>details(o.id).materials||[];
 const remaining=o=>Math.max(0,num(o.sum)-paid(o));
 const statusClass=s=>s==="Готово"?"good":s==="Отменена"?"bad":s==="Новая"?"warn":"";
 let toastTimer;
 function toast(message){const el=$("#crmToast");el.textContent=message;el.classList.add("on");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("on"),2400)}
 function nav(){
  $("#crmNav").innerHTML=views.map(([group,key,ic,title])=>(group?'<div class="nav-group">'+esc(group.toUpperCase())+'</div>':"")+
   '<button type="button" class="nav-btn '+(state.view===key?"active":"")+'" data-action="nav" data-view="'+key+'" aria-current="'+(state.view===key?"page":"false")+'">'+icon(ic)+esc(title)+'</button>').join("");
 }
 function go(view){
  if(!views.some(v=>v[1]===view))return;
  state.view=view;state.query="";$("#sidebar").classList.remove("on");$("#menuToggle").setAttribute("aria-expanded","false");render();
 }
 function stat(label,value,note=""){return '<div class="stat"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>'}
 function row(title,sub,end=""){return '<div class="list-row"><div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div>'+end+'</div>'}
 function orderRow(o){return row("№"+o.id+" · "+clientName(o),[o.date&&fmtDate(o.date),o.assignee||"Без ответственного"].filter(Boolean).join(" · "),button("Открыть","edit",o.id))}
 const refusalReasons=["Нет бюджета","Слишком дорого","Выбрали другого исполнителя","Не подходят сроки","Проект перенесли","Клиент не ответил","Другое"];
 const refusalLabel=o=>status(o)==="Отменена"?(details(o.id).refusalReason||""):"";
 function projectCard(o){
  return '<article class="project-card" tabindex="0" role="button" draggable="true" data-action="edit" data-id="'+esc(o.id)+'" data-drag="'+esc(o.id)+'"><b>№'+esc(o.id)+'</b><div>'+esc(clientName(o))+'</div><small>'+esc(o.date?fmtDate(o.date):"Дата не назначена")+'</small><br>'+pill(money(o.sum))+(refusalLabel(o)?'<small>Причина: '+esc(refusalLabel(o))+'</small>':"")+'</article>';
 }
 function allPayments(){return orders.flatMap(o=>(details(o.id).payments||[]).map(p=>({...p,order:o})))}
 function chart(){
  const months=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-5+i);return {key:dateKey(d).slice(0,7),label:d.toLocaleDateString("ru-RU",{month:"short"}),value:0}});
  for(const p of allPayments()){const m=months.find(x=>x.key===String(p.date).slice(0,7));if(m)m.value+=num(p.amount)}
  const max=Math.max(1,...months.map(m=>m.value));
  return '<div class="bars">'+months.map(m=>'<div class="bar-col"><b>'+esc(money(m.value))+'</b><div class="bar-track"><div class="bar-fill" style="height:'+Math.max(2,100*m.value/max)+'%"></div></div>'+esc(m.label)+'</div>').join("")+'</div>';
 }
 function dashboard(){
  const upcoming=orders.filter(o=>active(o)&&o.date&&o.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  const recent=[...orders].reverse().slice(0,5);
  return '<div class="stats">'+stat("Получено оплат",money(sum(allPayments(),"amount")),"За всё время")+stat("Новые заявки",orders.filter(o=>status(o)==="Новая").length,"Ожидают обработки")+stat("Активные проекты",orders.filter(active).length,"В работе")+stat("Съёмки сегодня",orders.filter(o=>active(o)&&o.date===today()).length,"По календарю")+'</div>'+
   '<div class="section-grid">'+section("Оплаты за 6 месяцев",chart(),button("Аналитика","nav-analytics"))+
   section("Ближайшие съёмки",upcoming.map(orderRow).join("")||empty("Съёмок пока нет."),button("Календарь","nav-calendar"))+'</div>'+
   '<div class="section-grid">'+section("Последние заявки",recent.map(orderRow).join("")||empty("Заявок пока нет."),button("Все заявки","nav-orders"))+
   section("Требует внимания",alerts().slice(0,5).map(alertRow).join("")||empty("Срочных событий нет."),button("Все","nav-alerts"))+'</div>';
 }
 function completedProfit(){
  const completed=orders.filter(o=>status(o)==="Готово");
  const revenue=sum(completed,"sum"),costs=completed.reduce((n,o)=>n+expense(o),0);
  return {completed,revenue,costs,profit:revenue-costs,estimated:completed.some(o=>o.sumFrom)};
 }
 function profitSummary(){
  const p=completedProfit(),prefix=p.estimated?"≈ ":"";
  return '<section class="panel profit-summary"><div class="panel-title"><div><div class="eyebrow">ГОТОВЫЕ ЗАЯВКИ</div><h2>Сумма и прибыль</h2></div>'+
   button("Детализация","profit")+'</div><div class="profit-metrics">'+
   stat("Стоимость заказов",prefix+money(p.revenue),p.completed.length+" заявок")+
   stat("Расходы",money(p.costs),"По готовым заявкам")+
   stat("Прибыль",prefix+money(p.profit),"После указанных расходов")+'</div></section>';
 }
 function drawProfit(){
  const p=completedProfit(),prefix=p.estimated?"≈ ":"";
  const rows=p.completed.map(o=>row("№"+o.id+" · "+clientName(o),
   "Стоимость "+(o.sumFrom?"≈ ":"")+money(o.sum)+" · расходы "+money(expense(o)),
   pill((o.sumFrom?"≈ ":"")+money(num(o.sum)-expense(o)),num(o.sum)-expense(o)<0?"bad":"good"))).join("");
  $("#profitDialog").innerHTML='<div class="dialog-head"><h2 id="profitTitle">Прибыль по готовым заявкам</h2>'+button("Закрыть","close-profit")+'</div>'+
   '<div class="profit-metrics">'+stat("Стоимость",prefix+money(p.revenue))+stat("Расходы",money(p.costs))+stat("Прибыль",prefix+money(p.profit))+'</div>'+
   '<section class="dialog-section"><h2>Разбивка по заявкам</h2>'+(rows||empty("Готовых заявок пока нет."))+'</section>'+
   '<p class="muted">Расчёт по стоимости заказов за вычетом записанных расходов. Оплаты учитываются отдельно в разделе «Финансы».</p>';
 }

 function orderView(){
  const q=state.query.toLocaleLowerCase("ru"),filtered=orders.filter(o=>[o.id,o.client,o.contact,...(o.items||[])].join(" ").toLocaleLowerCase("ru").includes(q));
  const toolbar='<div class="toolbar"><input id="viewSearch" aria-label="Поиск заявок" placeholder="Поиск по заявкам" value="'+esc(state.query)+'">'+
   button("Доска","board","","secondary-btn")+button("Список","list","","secondary-btn")+'</div>';
  if(!state.board)return profitSummary()+toolbar+section("Все заявки",filtered.map(orderRow).join("")||empty("Заявок нет."));
  const lanes=[...new Set([...statuses,...filtered.map(status)])];
  return profitSummary()+toolbar+'<div class="board">'+lanes.map(s=>{
   const group=filtered.filter(o=>status(o)===s);
   return '<section class="lane" data-lane="'+esc(s)+'"><div class="lane-head"><span>'+esc(s)+'</span>'+pill(group.length)+'</div>'+group.map(projectCard).join("")+(group.length?"":empty("Пусто"))+'</section>';
  }).join("")+'</div>';
 }
 function clientGroups(){
  const groups=new Map();
  for(const o of orders){const key=clientKey(o);if(!key)continue;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o)}
  return groups;
 }
 function clientsView(){
  const q=state.query.toLocaleLowerCase("ru");
  const groups=[...clientGroups()].filter(([k,os])=>[k,...os.map(clientName)].join(" ").toLocaleLowerCase("ru").includes(q));
  return '<div class="toolbar"><input id="viewSearch" aria-label="Поиск клиентов" placeholder="Имя или контакт" value="'+esc(state.query)+'"></div><div class="cards">'+
   groups.map(([key,os])=>section(clientName(os[os.length-1]),'<p class="muted">'+esc(key)+'</p><p>'+os.length+' заказов · '+esc(money(sum(os,"sum")))+'</p><div class="dialog-actions">'+button("Карточка","client",key)+'</div>')).join("")+'</div>'+(groups.length?"":empty("Клиентов пока нет."));
 }
 function calendarView(){
  const first=dateObj(state.month+"-01"),offset=(first.getDay()+6)%7,start=new Date(first);start.setDate(1-offset);
  const days=Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d});
  const head='<div class="toolbar">'+button("←","prev-month")+'<h2>'+esc(first.toLocaleDateString("ru-RU",{month:"long",year:"numeric"}))+'</h2>'+button("→","next-month")+button("Сегодня","this-month")+'</div>';
  const weeks=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(d=>'<div class="cal-week">'+d+'</div>').join("");
  return head+'<div class="calendar">'+weeks+days.map(d=>{
   const key=dateKey(d),events=orders.filter(o=>active(o)&&(o.date===key||due(o)===key));
   return '<div class="cal-day '+(key.slice(0,7)!==state.month?"out ":"")+(key===today()?"today":"")+'"><b>'+d.getDate()+'</b>'+
    events.map(o=>'<button type="button" class="cal-event" data-action="edit" data-id="'+esc(o.id)+'">'+esc((o.date===key?"Съёмка":"Сдача")+" №"+o.id)+'</button>').join("")+'</div>';
  }).join("")+'</div>';
 }
 function tasksView(){
  const rows=orders.flatMap(o=>tasks(o).map((t,i)=>({o,t,i})));
  return section("Все задачи",rows.map(({o,t,i})=>'<div class="list-row"><label class="task-line '+(t.done?"done":"")+'"><input type="checkbox" data-task="'+i+'" data-id="'+esc(o.id)+'" '+(t.done?"checked":"")+'><span>'+esc(t.text)+(t.date?" · "+esc(fmtDate(t.date)):"")+'</span></label>'+button("№"+o.id,"edit",o.id)+'</div>').join("")||empty("Добавь задачи в карточке проекта."));
 }
 function materialsView(){
  const rows=orders.flatMap(o=>materials(o).map(m=>({o,m})));
  return section("Материалы проектов",rows.map(({o,m})=>row(m.name+" · "+(m.version||"Без версии"),"Проект №"+o.id+" · "+clientName(o),
   '<div class="toolbar"><a class="small-btn" href="'+esc(m.url)+'" target="_blank" rel="noopener">Открыть</a>'+button("Проект","edit",o.id)+'</div>')).join("")||empty("Ссылки на материалы добавляются в карточке проекта."));
 }
 function approvalsView(){
  return section("Согласование роликов",orders.map(o=>row("№"+o.id+" · "+clientName(o),details(o.id).feedback||"Комментариев пока нет",
   '<div class="toolbar">'+pill(approval(o),approval(o)==="Принято"?"good":"warn")+button("Изменить","edit",o.id)+'</div>')).join("")||empty("Нет проектов для согласования."));
 }
 function financeView(){
  return '<div class="stats">'+stat("Оплаты",money(sum(allPayments(),"amount")))+stat("Расходы",money(orders.reduce((a,o)=>a+expense(o),0)))+
   stat("К получению",money(orders.filter(active).reduce((a,o)=>a+remaining(o),0)))+'</div><div class="section-grid">'+
   section("Расчёты по проектам",orders.map(o=>row("№"+o.id+" · "+clientName(o),"Оплачено "+money(paid(o))+" из "+money(o.sum)+" · расходы "+money(expense(o)),button("Изменить","edit",o.id))).join("")||empty("Нет проектов."))+
   section("Последние платежи",allPayments().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(p=>row(money(p.amount),"№"+p.order.id+" · "+fmtDate(p.date),button("Проект","edit",p.order.id))).join("")||empty("Платежей пока нет."))+'</div>';
 }
 function analyticsView(){
  const counts=new Map();
  orders.forEach(o=>(o.items||[]).forEach(item=>counts.set(item,(counts.get(item)||0)+1)));
  const popular=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,10);
  return '<div class="section-grid">'+section("Выручка по месяцам",chart())+
   section("Популярные услуги",popular.map(([name,n])=>row(name,n+" заказов")).join("")||empty("Недостаточно данных."))+'</div>'+
   '<div class="stats" style="margin-top:16px">'+stat("Средний чек",money(orders.length?sum(orders,"sum")/orders.length:0),"По суммам заявок")+stat("Завершено",orders.filter(o=>status(o)==="Готово").length)+'</div>';
 }
 function teamView(){
  return '<div class="cards">'+team.map(email=>{
   const os=orders.filter(o=>o.assignee===email&&active(o));
   const pending=os.reduce((a,o)=>a+tasks(o).filter(t=>!t.done).length,0);
   return section(email,stat("Активные проекты",os.length,pending+" незавершённых задач")+os.map(orderRow).join(""));
  }).join("")+'</div>';
 }
 function alerts(){
  const result=[];
  for(const o of orders){
   if(status(o)==="Новая")result.push({key:"new:"+o.id,title:"Новая заявка",sub:"№"+o.id+" · "+clientName(o),id:o.id});
   if(active(o)&&o.date&&o.date>=today()&&o.date<=dateKey(new Date(Date.now()+86400000)))result.push({key:"shoot:"+o.id+":"+o.date,title:"Ближайшая съёмка",sub:"№"+o.id+" · "+fmtDate(o.date),id:o.id});
   if(active(o)&&due(o)&&due(o)<=dateKey(new Date(Date.now()+86400000)))result.push({key:"due:"+o.id+":"+due(o),title:"Срок сдачи",sub:"№"+o.id+" · "+fmtDate(due(o)),id:o.id});
   tasks(o).forEach((t,i)=>{if(!t.done&&t.date&&t.date<=dateKey(new Date(Date.now()+86400000)))result.push({key:"task:"+o.id+":"+i+":"+t.date,title:"Срок задачи",sub:t.text+" · №"+o.id,id:o.id})});
   if(approval(o)==="На проверке")result.push({key:"approval:"+o.id,title:"Ожидает согласования",sub:"№"+o.id,id:o.id});
  }
  return result.filter(a=>!meta.dismissed[a.key]);
 }
 function alertRow(a){return row(a.title,a.sub,'<div class="toolbar">'+button("Проект","edit",a.id)+button("Прочитано","dismiss",a.key)+'</div>')}
 function render(){
  nav();
  const view=views.find(v=>v[1]===state.view);
  $("#viewTitle").textContent=view[3];$("#viewSubtitle").textContent=view[4];
  $("#viewEyebrow").textContent=state.view==="dashboard"?"ОБЗОР":"РАБОЧЕЕ ПРОСТРАНСТВО";
  const renderers={dashboard,whatsapp:()=>window.CrmWhatsApp.render(orders),orders:orderView,clients:clientsView,calendar:calendarView,tasks:tasksView,materials:materialsView,approvals:approvalsView,finance:financeView,analytics:analyticsView,team:teamView,alerts:()=>section("Уведомления",alerts().map(alertRow).join("")||empty("Новых уведомлений нет."))};
  $("#view").innerHTML=renderers[state.view]();
  if(state.view==="whatsapp")window.CrmWhatsApp.bind(orders);
  if($("#profitDialog").open)drawProfit();
  const n=alerts().length;$("#alertBadge").hidden=!n;$("#alertBadge").textContent=n;
 }
 const clone=v=>JSON.parse(JSON.stringify(v));
 const selectOptions=(values,selected)=>values.map(v=>'<option value="'+esc(v)+'" '+(v===selected?"selected":"")+'>'+esc(v||"Не назначен")+'</option>').join("");
 const input=(label,name,value,type="text",extra="")=>'<label>'+esc(label)+'<input type="'+type+'" name="'+name+'" value="'+esc(value??"")+'" '+extra+'></label>';
 const select=(label,name,values,value)=>'<label>'+esc(label)+'<select name="'+name+'">'+selectOptions(values,value)+'</select></label>';
 const area=(label,name,value)=>'<label class="full">'+esc(label)+'<textarea name="'+name+'">'+esc(value||"")+'</textarea></label>';
 const listInput=(list,i,key,value,type="text",placeholder="")=>'<input aria-label="'+esc(key)+'" data-list="'+list+'" data-index="'+i+'" data-field="'+key+'" type="'+type+'" value="'+esc(value??"")+'" placeholder="'+esc(placeholder)+'" '+(type==="number"?'min="0" step="any"':"")+'>';
 const listSelect=(list,i,key,values,value)=>'<select aria-label="'+esc(key)+'" data-list="'+list+'" data-index="'+i+'" data-field="'+key+'">'+selectOptions(values,value)+'</select>';
 const remove=(list,i)=>'<button type="button" class="small-btn" data-action="remove-row" data-list-name="'+list+'" data-index="'+i+'" aria-label="Удалить строку">×</button>';
 function editorRows(list){
  const rows=state.draft.meta[list]||[];
  return rows.map((r,i)=>{
   let fields="";
   if(list==="tasks")fields='<input type="checkbox" aria-label="Выполнено" data-list="tasks" data-index="'+i+'" data-field="done" '+(r.done?"checked":"")+' style="width:20px;flex:none">'+listInput(list,i,"text",r.text,"text","Название задачи")+listInput(list,i,"date",r.date,"date");
   if(list==="materials")fields=listInput(list,i,"name",r.name,"text","Название")+listSelect(list,i,"type",["Исходники","Черновик","Готовое"],r.type)+listInput(list,i,"version",r.version,"text","Версия")+listInput(list,i,"url",r.url,"url","https://…");
   if(list==="payments"||list==="expenses")fields=listInput(list,i,"amount",r.amount,"number","Сумма ₸")+listInput(list,i,"date",r.date,"date")+listInput(list,i,"note",r.note,"text","Комментарий");
   return '<div class="inline-fields">'+fields+remove(list,i)+'</div>';
  }).join("")||empty("Пока пусто.");
 }
 const listTitles={tasks:"Задачи",materials:"Материалы и версии",payments:"Платежи",expenses:"Расходы"};
 const addTitles={tasks:"Добавить задачу",materials:"Добавить материал",payments:"Добавить платёж",expenses:"Добавить расход"};
 function listEditor(list){
  return '<section class="dialog-section"><div class="panel-title"><h2>'+listTitles[list]+'</h2>'+
   '<button type="button" class="small-btn" data-action="add-row" data-list-name="'+list+'">＋ '+addTitles[list]+'</button></div>'+
   '<div class="stack">'+editorRows(list)+'</div></section>';
 }
 function drawProject(){
  const d=state.draft,o=d.order,m=d.meta,allStatuses=[...new Set([...statuses,status(o)])];
  const reviewUrl="review.html?id="+encodeURIComponent(o.id)+"&token="+encodeURIComponent(m.reviewToken||"");
  $("#projectDialog").innerHTML='<form id="projectForm"><div class="dialog-head"><h2 id="projectTitle">'+(d.isNew?"Новая заявка":"Проект №"+esc(o.id))+'</h2>'+button("Закрыть","close-project")+'</div>'+
   '<div class="form-grid">'+input("Клиент / компания","client",o.client)+input("Контакт","contact",o.contact||o.u)+
   select("Статус","st",allStatuses,status(o))+select("Ответственный","assignee",[...new Set(["",...team,o.assignee||""])],o.assignee||"")+
   input("Дата съёмки","date",o.date,"date")+input("Время","slot",o.slot,"time")+
   input("Срок сдачи","deadline",m.deadline,"date")+input("Стоимость, ₸","sum",o.sum||0,"number",'min="0" step="any"')+
   input("Услуги через запятую","items",(o.items||[]).join(", "))+
   input("Формат","fmt",o.fmt)+area("Комментарий к заказу","comment",o.comment)+area("Рабочие заметки","notes",m.notes)+'</div>'+
   '<section class="dialog-section"><h2>Причина отказа</h2><div class="form-grid">'+
   select("Причина отказа","refusalReason",[...new Set(["Не указана",...refusalReasons,m.refusalReason||"Не указана"])],m.refusalReason||"Не указана")+
   area("Комментарий к отказу","refusalNote",m.refusalNote)+'</div></section>'+
   listEditor("tasks")+listEditor("materials")+listEditor("payments")+listEditor("expenses")+
   '<section class="dialog-section"><h2>Согласование</h2><div class="form-grid">'+
   select("Решение","approval",["Не отправлено","На проверке","Нужны правки","Принято"],m.approval||"Не отправлено")+
   area("Комментарий клиента","feedback",m.feedback)+'</div><p class="muted">Страница согласования использует общие данные CRM.</p>'+
   (d.isNew?"":'<a class="small-btn" href="'+reviewUrl+'" target="_blank" rel="noopener">Открыть предпросмотр</a>')+
   ((m.reviews||[]).length?'<div class="stack">'+m.reviews.map(r=>row(r.decision,r.at?new Date(r.at).toLocaleString("ru-RU"):"")).join("")+'</div>':"")+'</section>'+
   (!d.isNew&&(o.history||[]).length?'<section class="dialog-section"><h2>История статусов</h2>'+
    o.history.map(h=>row(h.status||"Статус",[h.at?new Date(h.at).toLocaleString("ru-RU"):"",h.assignee||"Без ответственного"].filter(Boolean).join(" · "))).join("")+'</section>':"")+
   '<div class="dialog-actions">'+button("Отмена","close-project")+'<button type="submit" class="primary-btn">Сохранить</button></div></form>';
 }
 function editProject(id){
  const found=id?project(id):null;
  if(id&&!found){toast("Проект не найден");return}
  const o=found?clone(found):{id:uid(),client:"",contact:"",u:"",st:"Новая",assignee:"",date:"",slot:"",fmt:"",items:[],sum:0,comment:"",createdAt:new Date().toISOString()};
  const m=found?clone(details(id)):{tasks:["Сценарий","Съёмка","Монтаж","Цветокоррекция","Сдача"].map(text=>({text,done:false,date:""}))};
  for(const key of ["tasks","materials","payments","expenses","reviews"])m[key]??=[];
  m.reviewToken??=makeReviewToken();
  state.draft={order:o,meta:m,isNew:!found};
  drawProject();$("#projectDialog").showModal();
 }
 function syncDraft(){
  const form=$("#projectForm");if(!form||!state.draft)return;
  const {order:o,meta:m}=state.draft;
  const value=name=>form.elements.namedItem(name)?.value||"";
  for(const k of ["client","contact","st","assignee","date","slot","fmt","comment"])o[k]=value(k);
  o.sum=num(value("sum"));o.items=value("items").split(",").map(x=>x.trim()).filter(Boolean);
  for(const k of ["deadline","notes","approval","feedback","refusalReason","refusalNote"])m[k]=value(k);
  if(m.refusalReason==="Не указана")m.refusalReason="";
  form.querySelectorAll("[data-list]").forEach(el=>{
   const r=m[el.dataset.list]?.[Number(el.dataset.index)];if(r)r[el.dataset.field]=el.type==="checkbox"?el.checked:el.value;
  });
 }
 function addRow(list){
  if(!Object.hasOwn(listTitles,list))return;
  syncDraft();
  const values={tasks:{text:"",done:false,date:""},materials:{name:"",type:"Черновик",version:"v1",url:""},
   payments:{amount:"",date:today(),note:""},expenses:{amount:"",date:today(),note:""}};
  state.draft.meta[list].push(values[list]);drawProject();
 }
 function saveProject(){
  syncDraft();
  const d=state.draft,o=d.order,m=d.meta;
  if(!o.client.trim()){toast("Укажи клиента");return}
  if(m.materials.some(r=>!r.name.trim()||!/^https?:\/\//i.test(r.url))){toast("Укажи название и ссылку http или https для каждого материала");return}
  if(m.tasks.some(t=>!t.text.trim())){toast("Укажи название каждой задачи");return}
  if([...m.payments,...m.expenses].some(p=>num(p.amount)<=0||!p.date)){toast("Укажи сумму и дату платежей и расходов");return}
  const old=project(o.id),changed=!old||status(old)!==o.st||(old.assignee||"")!==o.assignee;
  if(d.isNew)o.u=o.contact;
  if(changed)o.history=[...(old?.history||[]),{at:new Date().toISOString(),status:o.st,assignee:o.assignee}];
  if(old)orders[orders.indexOf(old)]=o;else orders.push(o);
  meta.projects[String(o.id)]=m;
  if(!persist())return;
  $("#projectDialog").close();state.draft=null;render();toast("Проект сохранён");
 }
 function editClient(key){
  const os=clientGroups().get(key);if(!os)return;
  state.client=key;
  const data=meta.clients[key]||{};
  $("#clientDialog").innerHTML='<form id="clientForm"><div class="dialog-head"><h2 id="clientTitle">'+esc(clientName(os[os.length-1]))+'</h2>'+button("Закрыть","close-client")+'</div>'+
   '<p class="muted">'+esc(key)+'</p><div class="dialog-section">'+area("Заметки о клиенте","notes",data.notes)+'</div>'+
   '<section class="dialog-section"><h2>История заказов</h2>'+os.map(orderRow).join("")+'</section>'+
   '<div class="dialog-actions"><button type="submit" class="primary-btn">Сохранить заметки</button></div></form>';
  $("#clientDialog").showModal();
 }
 function shiftMonth(delta){
  const d=dateObj(state.month+"-01");d.setMonth(d.getMonth()+delta);state.month=dateKey(d).slice(0,7);render();
 }
 function changeStatus(id,newStatus){
  const o=project(id);if(!o||status(o)===newStatus||!statuses.includes(newStatus))return;
  o.st=newStatus;o.history=[...(o.history||[]),{at:new Date().toISOString(),status:newStatus,assignee:o.assignee||""}];
  if(persist()){render();toast("Статус изменён")}
 }
 function exportData(){
  const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),orders,meta},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="mobilograf-crm-"+today()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 let importData=null;
 async function prepareImport(file){
  if(!file)return;
  try{
   const data=JSON.parse(await file.text());
   if(data.version!==1||!Array.isArray(data.orders)||!data.meta||data.orders.some(o=>!o||o.id==null||!Array.isArray(o.items)))throw new Error();
   importData=data;
   $("#importDialog").innerHTML='<div class="dialog-head"><h2 id="importTitle">Импорт данных</h2>'+button("Закрыть","close-import")+'</div>'+
    '<p>Заявок в файле — '+data.orders.length+'. Совпадающие номера и их данные будут обновлены из файла.</p>'+
    '<div class="dialog-actions">'+button("Отмена","close-import")+'<button type="button" class="primary-btn" data-action="confirm-import">Импортировать</button></div>';
   $("#importDialog").showModal();
  }catch{toast("Не удалось прочитать файл CRM")}
 }
 function confirmImport(){
  if(!importData)return;
  const merged=new Map(orders.map(o=>[String(o.id),o]));
  importData.orders.forEach(o=>merged.set(String(o.id),o));orders=[...merged.values()];
  for(const key of ["projects","clients","dismissed"])meta[key]={...meta[key],...(importData.meta[key]||{})};
  if(persist()){importData=null;$("#importDialog").close();render();toast("Данные импортированы")}
 }
 document.addEventListener("click",e=>{
  const el=e.target.closest("[data-action]");if(!el)return;
  const action=el.dataset.action,id=el.dataset.id||"";
  if(action==="nav")go(el.dataset.view);
  else if(action.startsWith("nav-"))go(action.slice(4));
  else if(action==="new-project")editProject();
  else if(action==="profit"){drawProfit();$("#profitDialog").showModal()}
  else if(action==="close-profit")$("#profitDialog").close();
  else if(action==="edit")editProject(id);
  else if(action==="client")editClient(id);
  else if(action==="close-project")$("#projectDialog").close();
  else if(action==="close-client")$("#clientDialog").close();
  else if(action==="add-row")addRow(el.dataset.listName);
  else if(action==="remove-row"){
   syncDraft();const list=el.dataset.listName;
   if(Object.hasOwn(listTitles,list)){state.draft.meta[list].splice(Number(el.dataset.index),1);drawProject()}
  }
  else if(action==="board"||action==="list"){state.board=action==="board";render()}
  else if(["prev-month","next-month","this-month"].includes(action)){
   if(action==="this-month"){state.month=today().slice(0,7);render()}else shiftMonth(action==="prev-month"?-1:1);
  }
  else if(action==="dismiss"){meta.dismissed[id]=true;if(persist())render()}
  else if(action==="export")exportData();
  else if(action==="close-import"){importData=null;$("#importDialog").close()}
  else if(action==="confirm-import")confirmImport();
 });
 document.addEventListener("submit",e=>{
  if(e.target.id==="projectForm"){e.preventDefault();saveProject()}
  if(e.target.id==="clientForm"){
   e.preventDefault();meta.clients[state.client]={notes:e.target.elements.namedItem("notes").value};
   if(persist()){$("#clientDialog").close();render();toast("Заметки сохранены")}
  }
 });
 document.addEventListener("input",e=>{
  if(e.target.id==="viewSearch"){
   const pos=e.target.selectionStart;state.query=e.target.value;render();
   const input=$("#viewSearch");input.focus();if(pos!==null)input.setSelectionRange(pos,pos);
  }
 });
 document.addEventListener("change",e=>{
  if(e.target.id==="importFile"){prepareImport(e.target.files[0]);e.target.value=""}
  if(e.target.matches("[data-task]")){
   const m=details(e.target.dataset.id),task=(m.tasks||[])[Number(e.target.dataset.task)];
   if(task){task.done=e.target.checked;if(persist())render()}
  }
 });
 document.addEventListener("keydown",e=>{
  if((e.key==="Enter"||e.key===" ")&&e.target.matches(".project-card")){
   e.preventDefault();editProject(e.target.dataset.id);
  }
 });
 document.addEventListener("dragstart",e=>{
  const card=e.target.closest("[data-drag]");if(card)e.dataTransfer.setData("text/plain",card.dataset.drag);
 });
 document.addEventListener("dragover",e=>{
  const lane=e.target.closest("[data-lane]");if(lane){e.preventDefault();lane.classList.add("drag-over")}
 });
 document.addEventListener("dragleave",e=>{const lane=e.target.closest("[data-lane]");if(lane&&!lane.contains(e.relatedTarget))lane.classList.remove("drag-over")});
 document.addEventListener("drop",e=>{
  const lane=e.target.closest("[data-lane]");if(!lane)return;
  e.preventDefault();lane.classList.remove("drag-over");changeStatus(e.dataTransfer.getData("text/plain"),lane.dataset.lane);
 });
 document.addEventListener("dragend",()=>document.querySelectorAll(".drag-over").forEach(el=>el.classList.remove("drag-over")));
 $("#menuToggle").addEventListener("click",()=>{
  const on=$("#sidebar").classList.toggle("on");$("#menuToggle").setAttribute("aria-expanded",String(on));
 });
 window.addEventListener("storage",e=>{
  if(e.key===ORDER_KEY||e.key===META_KEY){load();render();if(document.querySelector("dialog[open]"))toast("Данные обновлены в другой вкладке")}
 });
 if(window.CrmAuthReady)window.CrmAuthReady.then(ok=>{if(ok)initializeServer()});else initializeServer();
})();
