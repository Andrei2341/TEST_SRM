/* Панель заявок для локальных данных сайта. */
(() => {
 const statuses=["Новая","На согласовании","Съёмка назначена","Съёмка завершена","На монтаже","Цветокоррекция","Готово","Отменена"];
 const managers=["kirillkirilenko837@gmail.com","kastaenjoyer@gmail.com"];
 const panel=$("#ordersPanel"),list=$("#ordersPanelList"),filter=$("#ordersStatusFilter"),search=$("#ordersSearch");
 const make=(tag,cls="",text="")=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined&&text!==null)node.textContent=String(text);
  return node;
 };
 const options=(select,values,selected)=>{
  select.replaceChildren();
  values.forEach(([value,label])=>{const op=make("option","",label);op.value=value;select.append(op)});
  select.value=selected;
 };
 const statusOptions=()=>statuses.map(s=>[s,s]);
 const managerOptions=()=>[["","Не назначен"],...managers.map(m=>[m,m])];
 const timeLabel=value=>{
  if(!value)return "До начала истории";
  const date=new Date(value);
  return Number.isNaN(date.getTime())?"Дата неизвестна":date.toLocaleString("ru-RU");
 };
 const field=(label,select)=>{const wrap=make("label");wrap.append(make("span","",label),select);return wrap};
 function card(order){
  const article=make("article","card orders-card");
  const head=make("div","row");
  head.append(make("h3","","Заявка №"+order.id),make("span","tag",order.st||"Новая"));
  article.append(head);
  article.append(make("p","orders-meta",(order.client||"Клиент")+" · "+(order.contact||order.u||"Контакт не указан")));
  article.append(make("p","orders-meta",[order.date,order.slot,order.fmt].filter(Boolean).join(" · ")));
  article.append(make("p","orders-services",(order.items||[]).join(", ")));
  article.append(make("p","orders-meta","Сумма: "+(order.sumFrom?"от ":"")+fm(order.sum||0)));
  if(order.comment)article.append(make("p","orders-meta","Комментарий: "+order.comment));
  const form=make("form"),fields=make("div","orders-fields"),status=make("select"),manager=make("select");
  options(status,statusOptions(),order.st||"Новая");
  options(manager,managerOptions(),order.assignee||"");
  fields.append(field("Статус заявки",status),field("Ответственный",manager));
  const actions=make("div","cta"),save=make("button","btn p s","Сохранить изменения");
  save.type="submit";actions.append(save);form.append(fields,actions);article.append(form);
  form.addEventListener("submit",e=>{
   e.preventDefault();
   const latest=L(KO,[]),current=latest.find(o=>o.id===order.id);
   if(!current){orders=latest;draw();toast("Заявка больше не найдена");return}
   const oldStatus=current.st||"Новая",oldManager=current.assignee||"";
   if(oldStatus===status.value&&oldManager===manager.value){toast("Изменений нет");return}
   const history=Array.isArray(current.history)?current.history:[{at:current.createdAt||null,status:oldStatus,assignee:oldManager}];
   current.st=status.value;current.assignee=manager.value;
   current.history=[...history,{at:new Date().toISOString(),status:current.st,assignee:current.assignee}];
   orders=latest;Sv(KO,orders);draw();toast("Изменения сохранены");
  });
  const details=make("details"),summary=make("summary","","История изменений"),historyList=make("ol","orders-history");
  const history=Array.isArray(order.history)?order.history:(order.createdAt?[{at:order.createdAt,status:order.st||"Новая",assignee:order.assignee||""}]:[]);
  if(history.length)history.forEach(h=>historyList.append(make("li","",timeLabel(h.at)+" · "+h.status+" · "+(h.assignee||"Без ответственного"))));
  else historyList.append(make("li","","Изменений пока нет."));
  details.append(summary,historyList);article.append(details);
  return article;
 }
 function draw(){
  const all=L(KO,[]);orders=all;
  const query=search.value.trim().toLocaleLowerCase("ru"),st=filter.value;
  const visible=all.filter(o=>(!st||o.st===st)&&(!query||[o.id,o.client,o.contact,o.u,...(o.items||[])].join(" ").toLocaleLowerCase("ru").includes(query))).reverse();
  $("#ordersCount").textContent="Показано "+visible.length+" из "+all.length;
  list.replaceChildren();
  if(!visible.length)list.append(make("p","mu",all.length?"По выбранным условиям заявок нет.":"Заявок пока нет. Оформите заказ через корзину."));
  else visible.forEach(o=>list.append(card(o)));
 }
 options(filter,[["","Все статусы"],...statusOptions()],"");
 $("#ordersPanelOpen").addEventListener("click",()=>{draw();panel.showModal()});
 $("#ordersPanelClose").addEventListener("click",()=>panel.close());
 search.addEventListener("input",draw);filter.addEventListener("change",draw);
 window.addEventListener("storage",e=>{if(e.key===KO){orders=L(KO,[]);if(panel.open)draw()}});
})();
