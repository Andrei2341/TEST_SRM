/* Подготовка сообщений для перехода в WhatsApp. */
window.CrmWhatsApp=(()=>{
 "use strict";
 const business="77074501735",display="+7 707 450 17 35";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const phone=value=>{
  const match=String(value||"").match(/\+?\d[\d\s().-]{8,}\d/);
  if(!match)return "";
  let digits=match[0].replace(/\D/g,"");
  if(digits.length===11&&digits[0]==="8")digits="7"+digits.slice(1);
  return digits.length>=10&&digits.length<=15&&digits[0]!=="0"?digits:"";
 };
 const money=n=>Number(n||0).toLocaleString("ru-RU")+" ₸";
 function orderDetails(order){
  return [
   "🧾 Заявка №"+order.id,
   "👤 Клиент: "+(order.client||"Не указан"),
   "📞 Контакт: "+(order.contact||order.u||"Не указан"),
   "🎬 Услуги: "+((order.items||[]).join(", ")||"Не указаны"),
   "💰 Сумма: "+(order.sumFrom?"от ":"")+money(order.sum),
   "📅 Дата: "+(order.date||"Не назначена"),
   ...(order.slot?["🕒 Время: "+order.slot]:[]),
   ...(order.fmt?["📱 Формат: "+order.fmt]:[]),
   "📌 Статус: "+(order.st||"Новая"),
   "💬 Комментарий: "+(order.comment||"Не указан")
  ].join("\n");
 }
 function message(order,template,managerName){
  if(template==="manager"){
   const greeting="Здравствуйте, меня зовут "+(String(managerName||"").trim()||"[]")+", я буду вашим личным менеджером по вашей заявке😇";
   return order?orderDetails(order)+"\n\n"+greeting:greeting;
  }
  if(!order)return "Здравствуйте!";
  if(template==="order")return orderDetails(order);
  if(template==="status")return "Здравствуйте! Статус вашей заявки №"+order.id+": "+(order.st||"Новая")+".";
  if(template==="shoot")return "Здравствуйте! По заявке №"+order.id+" съёмка запланирована на "+(order.date||"согласованную дату")+(order.slot?" в "+order.slot:"")+".";
  return "Здравствуйте!";
 }

 function render(orders){
  return '<div class="section-grid wa-layout"><section class="panel wa-panel">'+
   '<div class="panel-title"><h2>Подготовить сообщение</h2></div>'+
   '<div class="stack"><label>Получатель<select id="waRecipient"><option value="business">Рабочий номер · '+display+'</option><option value="client">Клиент из заявки</option></select></label>'+
   '<label>Заявка<select id="waOrder"><option value="">Без заявки</option>'+
    [...orders].reverse().map(o=>'<option value="'+esc(o.id)+'">№'+esc(o.id)+' · '+esc(o.client||"Клиент")+'</option>').join("")+'</select></label>'+
   '<label>Шаблон<select id="waTemplate"><option value="order">Данные заявки</option><option value="manager">Представиться менеджером</option><option value="status">Статус заявки</option><option value="shoot">Напоминание о съёмке</option><option value="blank">Свободный текст</option></select></label>'+
   '<label class="wa-manager" id="waManagerField" hidden>Имя менеджера<input id="waManagerName" placeholder="Например, Александр" maxlength="80"></label>'+
   '<label>Сообщение<textarea id="waMessage" rows="10"></textarea></label>'+
   '<p class="muted" id="waHint" role="status"></p>'+
   '<a class="primary-btn wa-open" id="waOpen" target="_blank" rel="noopener">Открыть WhatsApp ↗</a></div></section>'+
   '<section class="panel wa-panel"><div class="eyebrow">РАБОЧИЙ НОМЕР</div><h2>'+display+'</h2>'+
   '<p class="muted">Открой чат с рабочим номером или подготовь сообщение клиенту по заявке.</p>'+
   '<a class="secondary-btn" href="https://wa.me/'+business+'" target="_blank" rel="noopener">Чат с рабочим номером ↗</a>'+
   '<p class="muted">WhatsApp откроется на твоём устройстве. Отправка сообщения выполняется в самом чате.</p></section></div>';
 }
 function bind(orders){
  const recipient=document.querySelector("#waRecipient"),select=document.querySelector("#waOrder"),
   template=document.querySelector("#waTemplate"),text=document.querySelector("#waMessage"),
   link=document.querySelector("#waOpen"),hint=document.querySelector("#waHint"),
   manager=document.querySelector("#waManagerName"),managerField=document.querySelector("#waManagerField");
  try{manager.value=localStorage.getItem("mobi_wa_manager_name")||""}catch{}
  const order=()=>orders.find(o=>String(o.id)===select.value);
  function updateLink(){
   const o=order(),target=recipient.value==="business"?business:phone(o?.contact||o?.u);
   const needsName=template.value==="manager"&&!manager.value.trim(),valid=!!target&&!needsName;
   if(valid){link.href="https://wa.me/"+target+"?text="+encodeURIComponent(text.value);link.removeAttribute("aria-disabled")}
   else{link.removeAttribute("href");link.setAttribute("aria-disabled","true")}
   hint.textContent=!target?"Выбери заявку с номером телефона клиента.":needsName?"Укажи имя менеджера.":"Получатель: "+(recipient.value==="business"?display:target);
  }
  function fill(){managerField.hidden=template.value!=="manager";text.value=message(order(),template.value,manager.value);updateLink()}
  recipient.addEventListener("change",()=>{template.value=recipient.value==="client"?"manager":"order";fill()});
  manager.addEventListener("input",()=>{try{localStorage.setItem("mobi_wa_manager_name",manager.value)}catch{};fill()});
  select.addEventListener("change",fill);template.addEventListener("change",fill);text.addEventListener("input",updateLink);
  fill();
 }
 return {render,bind};
})();
