/* Калькулятор использует цены из редактора сайта и те же позиции корзины. */
const calcExtraById=id=>S.extras.find(x=>x.id===id);
const calcMoney=(n,from=false)=>(from?"от ":"")+fm(n);
function calcQuantity(value){
 const n=Number(value);
 return Number.isFinite(n)?Math.max(0,Math.min(99,Math.floor(n))):0;
}
function calcSelection(){
 const tariff=S.tariffs.find(t=>t.id===$("#calcTariff").value);
 const editing=calcExtraById("x1"),extra=calcExtraById("x2"),urgent=calcExtraById("x3");
 const qty=calcQuantity($("#calcExtra").value);
 const lines=[],ids=[];
 const add=(item,count=1)=>{
  if(!item||!count)return;
  lines.push({name:item.name+(count>1?" × "+count:""),price:Number(item.price)*count,from:!!item.pre&&item.pre.includes("от")});
  for(let i=0;i<count;i++)ids.push(item.id);
 };
 add(tariff);
 if($("#calcEditing").checked)add(editing);
 add(extra,qty);
 const hasBase=ids.length>0;
 if($("#calcUrgent").checked&&hasBase)add(urgent);
 return {lines,ids,total:lines.reduce((s,l)=>s+l.price,0),from:lines.some(l=>l.from),hasBase};
}
function updateCalc(){
 const r=calcSelection();
 $("#calcBreakdown").innerHTML=r.lines.length?r.lines.map(l=>`<li><span>${esc(l.name)}</span><span>${calcMoney(l.price,l.from)}</span></li>`).join(""):"<li>Выберите услуги для расчёта</li>";
 $("#calcTotal").textContent=calcMoney(r.total,r.from);
 $("#calcNote").textContent=r.from?"Стоимость монтажа зависит от сложности. Окончательную сумму согласуем после просмотра исходников.":"Итог можно уточнить при согласовании задачи.";
 $("#calcAdd").disabled=!r.hasBase;
}
function refreshCalc(){
 const select=$("#calcTariff"),old=select.value;
 select.innerHTML='<option value="">Без тарифа</option>'+S.tariffs.map(t=>`<option value="${esc(t.id)}">${esc(t.name)} · ${fm(t.price)}</option>`).join("");
 if(S.tariffs.some(t=>t.id===old))select.value=old;
 else if(old===null&&S.tariffs.length)select.value=S.tariffs[0].id;
 const editing=calcExtraById("x1"),extra=calcExtraById("x2"),urgent=calcExtraById("x3");
 $("#calcEditing").disabled=!editing;
 $("#calcExtra").disabled=!extra;
 $("#calcUrgent").disabled=!urgent;
 if(!editing)$("#calcEditing").checked=false;
 if(!extra)$("#calcExtra").value=0;
 if(!urgent)$("#calcUrgent").checked=false;
 if(editing)$("#calcEditingPrice").textContent=calcMoney(editing.price,!!editing.pre)+" за ролик";
 if(extra)$("#calcExtraPrice").textContent=fm(extra.price)+" за ролик";
 if(urgent)$("#calcUrgentPrice").textContent="+ "+fm(urgent.price)+" к заказу";
 updateCalc();
}
$("#calcForm").addEventListener("input",updateCalc);
$("#calcExtra").addEventListener("change",e=>{e.target.value=calcQuantity(e.target.value);updateCalc()});
$("#calcForm").addEventListener("submit",e=>{
 e.preventDefault();
 const r=calcSelection();
 if(!r.hasBase)return;
 cart.push(...r.ids.filter(id=>id!=="x3"||!cart.includes("x3")));
 renderCart();showOverlay("#ovCart");toast("Расчёт добавлен в корзину");
});
document.addEventListener("site:render",refreshCalc);
refreshCalc();
