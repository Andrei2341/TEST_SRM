(() => {
 "use strict";
 const gate=document.querySelector("#crmGate"),shell=document.querySelector(".crm-shell"),form=document.querySelector("#crmLogin"),message=document.querySelector("#crmAuthMessage");
 const allowed=["kirillkirilenko837@gmail.com","kastaenjoyer@gmail.com"];
 const isAllowed=user=>allowed.includes(String(user?.email||"").toLowerCase());
 const showGate=()=>{gate.hidden=false;shell.hidden=true};
 const showShell=user=>{window.crmUser=user;gate.hidden=true;shell.hidden=false};
 async function jsonFetch(url,options={}){
  const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options});
  let data={};try{data=await response.json()}catch{}
  return {response,data};
 }
 window.CrmAuthReady=(async()=>{
  let current=null;
  try{
   const check=await jsonFetch("../api/check.php");
   if(check.data.loggedIn&&isAllowed(check.data.user)){showShell(check.data.user);return true}
   if(check.data.loggedIn&&!isAllowed(check.data.user))message.textContent="Этот аккаунт не добавлен в список доступа. Войди под одним из аккаунтов команды.";
  }catch{message.textContent="Не удалось связаться с сервером авторизации."}
  showGate();
  return await new Promise(resolve=>{
   form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.querySelector("button[type=submit]");
    button.disabled=true;message.textContent="Проверяю вход…";
    try{
     const result=await jsonFetch("../api/login.php",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:form.elements.email.value.trim(),password:form.elements.password.value})});
     if(!result.response.ok||!result.data.success){message.textContent=result.data.message||"Не удалось войти.";button.disabled=false;return}
     if(!isAllowed(result.data.user)){message.textContent="У этого аккаунта нет доступа к CRM.";button.disabled=false;return}
     showShell(result.data.user);resolve(true);
    }catch{message.textContent="Не удалось связаться с сервером.";button.disabled=false}
   });
  });
 })();
})();