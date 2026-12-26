(() => {
 "use strict";
 const params=new URLSearchParams(location.search),id=params.get("id")||"",token=params.get("token")||"";
 const el=(tag,text="")=>{const n=document.createElement(tag);n.textContent=text;return n};
 const body=document.querySelector("#reviewBody");
 let materials=[];
 async function request(method="GET",payload=null){
  const url="../api/review.php"+(method==="GET"?"?id="+encodeURIComponent(id)+"&token="+encodeURIComponent(token):"");
  const response=await fetch(url,{method,credentials:"same-origin",cache:"no-store",headers:payload?{"Content-Type":"application/json"}:{},body:payload?JSON.stringify(payload):undefined});
  let data={};try{data=await response.json()}catch{}
  return {response,data};
 }
 async function render(){
  body.replaceChildren();
  try{
   const result=await request();
   if(!result.response.ok||!result.data.success){body.append(el("p",result.data.message||"Не удалось загрузить согласование."));return}
   materials=Array.isArray(result.data.materials)?result.data.materials:[];
   document.querySelector("#reviewTitle").textContent="Проект №"+id;
   if(!materials.length){body.append(el("p","Материалы для согласования пока не добавлены."));return}
   const list=el("div");list.className="stack";
   materials.forEach(m=>{
    const row=el("div");row.className="list-row";
    const link=el("a","Открыть видео ↗");link.href=m.url;link.target="_blank";link.rel="noopener";
    row.append(el("b",m.name+" · "+(m.version||"Без версии")),link);list.append(row);
   });
   body.append(list);
   const form=el("form");form.className="dialog-section";
   const versionLabel=el("label","Версия"),version=el("select");
   materials.forEach((m,i)=>{const op=el("option",m.name+" · "+(m.version||"Без версии"));op.value=String(i);version.append(op)});
   versionLabel.append(version);
   const noteLabel=el("label","Комментарий"),note=el("textarea");note.placeholder="Что нужно изменить?";noteLabel.append(note);
   const actions=el("div");actions.className="toolbar";
   const approve=el("button","Принять"),changes=el("button","Запросить правки");
   approve.type=changes.type="submit";approve.value="Принято";changes.value="Нужны правки";
   approve.className="primary-btn";changes.className="secondary-btn";actions.append(approve,changes);
   const message=el("p");message.setAttribute("role","status");
   const current=el("p","Текущее решение: "+(result.data.approval||"Не отправлено"));
   form.append(versionLabel,noteLabel,actions,message);body.append(form,current);
   form.addEventListener("submit",async e=>{
    e.preventDefault();const decision=e.submitter?.value;
    if(!["Принято","Нужны правки"].includes(decision))return;
    if(decision==="Нужны правки"&&!note.value.trim()){message.textContent="Опиши необходимые правки.";return}
    approve.disabled=changes.disabled=true;message.textContent="Сохраняю решение…";
    try{
     const saved=await request("POST",{id,token,decision,comment:note.value.trim(),materialIndex:Number(version.value)});
     if(!saved.response.ok||!saved.data.success)throw new Error(saved.data.message||"Не удалось сохранить решение.");
     message.textContent="Решение сохранено.";current.textContent="Текущее решение: "+decision;note.value="";
    }catch(error){message.textContent=error.message||"Не удалось сохранить решение."}
    approve.disabled=changes.disabled=false;
   });
  }catch{body.append(el("p","Не удалось связаться с сервером CRM."))}
 }
 render();
})();