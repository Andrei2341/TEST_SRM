(() => {
 const data=Object.assign({},D,L(K,{}));
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 document.querySelectorAll("[data-info]").forEach(el=>{
  const key=el.dataset.info;
  if(key==="sched")el.innerHTML=(data.sched||[]).map(r=>"<dt>"+esc(r[0])+"</dt><dd>"+esc(r[1])+"</dd>").join("");
  else if(key==="reviews")el.innerHTML=(data.reviews||[]).map(r=>'<figure class="card"><q>'+esc(r.x)+'</q><figcaption><b>'+esc(r.n)+'</b></figcaption></figure>').join("")||'<p class="mu">Отзывов пока нет.</p>';
  else if(data[key]!==undefined)el.textContent=data[key];
 });
 const note=document.querySelector("[data-review-note]");
 if(note){
  const examples=(data.reviews||[]).some(r=>/пример отзыва/i.test(r.x));
  note.hidden=!examples;
  note.textContent=examples?"Часть отзывов показана как пример оформления.":"";
 }
 const theme=document.querySelector("#theme"),menu=document.querySelector("#menu"),nav=document.querySelector("#nav");
 const saved=L(KT,null);
 if(saved)document.documentElement.dataset.theme=saved;
 theme.addEventListener("click",()=>{
  const root=document.documentElement,dark=root.dataset.theme==="dark"||(!root.dataset.theme&&matchMedia("(prefers-color-scheme:dark)").matches);
  root.dataset.theme=dark?"light":"dark";Sv(KT,root.dataset.theme);
 });
 menu.addEventListener("click",()=>menu.setAttribute("aria-expanded",nav.classList.toggle("on")));
 nav.addEventListener("click",()=>{nav.classList.remove("on");menu.setAttribute("aria-expanded","false")});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){nav.classList.remove("on");menu.setAttribute("aria-expanded","false")}});
})();
