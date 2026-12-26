const fs=require("node:fs"),path=require("node:path");
module.exports=function buildInfo(root,data,siteBase){
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const pages=[
  {slug:"about",label:"О нас",title:"О мобилографе — съёмка и монтаж в Алматы",description:"Подход к мобильной видеосъёмке в Алматы, созданию рекламных Reels, монтажу в Adobe Premiere Pro и цветокоррекции.",heading:"О нас",intro:"Знакомство с подходом к мобильной видеосъёмке и монтажу для бизнеса."},
  {slug:"trips",label:"Выезды",title:"Выездная видеосъёмка в Алматы и других городах",description:"География выездной съёмки мобилографа в Алматы и области, график работы и обсуждение условий поездки в другие города.",heading:"Выезды на съёмку",intro:"География съёмок, график и условия согласования поездки."},
  {slug:"reviews",label:"Отзывы",title:"Отзывы о мобильной видеосъёмке и монтаже",description:"Отзывы о работе мобилографа, съёмке рекламных Reels и монтаже видео для бизнеса.",heading:"Отзывы",intro:"Впечатления заказчиков о съёмке, монтаже и взаимодействии по проекту."}
 ];
 const nav=active=>[
  '<a href="../index.html#tariffs">Тарифы</a>',
  '<a href="../portfolio/index.html">Портфолио</a>',
  ...pages.map(p=>'<a href="../'+p.slug+'/index.html"'+(p.slug===active?' aria-current="page"':"")+'>'+p.label+'</a>')
 ].join("");
 const reviewNote=(data.reviews||[]).some(r=>/пример отзыва/i.test(r.x))?"Часть отзывов показана как пример оформления.":"";
 const bodies={
  about:'<div class="two"><article class="card info-panel"><h2>Подход к работе</h2><p data-info="about">'+esc(data.about)+'</p></article>'+
    '<article class="card info-panel"><h2>О мобилографе</h2><p data-info="bio">'+esc(data.bio)+'</p></article></div>'+
    '<section class="info-related"><h2>Как создаётся видео</h2><p class="mu">Сначала обсуждаем задачу и формат. Затем планируем съёмку, собираем материал в Adobe Premiere Pro и согласуем готовый ролик.</p></section>',
  trips:'<div class="two"><article class="card info-panel"><h2>География съёмок</h2><p data-info="trips">'+esc(data.trips)+'</p></article>'+
    '<article class="card info-panel"><h2>График работы</h2><dl data-info="sched">'+(data.sched||[]).map(r=>'<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>').join("")+'</dl></article></div>'+
    '<section class="info-related"><h2>Как обсудить выезд</h2><p class="mu">При обращении укажите город, желаемую дату и формат съёмки. Стоимость поездки и детали работы можно согласовать в WhatsApp.</p></section>',
  reviews:'<p class="mu" data-review-note'+(reviewNote?"":' hidden')+'>'+esc(reviewNote)+'</p>'+
    '<div class="grid info-reviews" data-info="reviews">'+((data.reviews||[]).map(r=>'<figure class="card"><q>'+esc(r.x)+'</q><figcaption><b>'+esc(r.n)+'</b></figcaption></figure>').join("")||'<p class="mu">Отзывов пока нет.</p>')+'</div>'
 };
 for(const p of pages){
  const url=siteBase?new URL(p.slug+"/",siteBase).href:"";
  const schema={"@context":"https://schema.org","@type":p.slug==="about"?"AboutPage":"WebPage",name:p.title,description:p.description,...(url?{url}:{})};
  const html=`<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ru_RU">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
${url?'<link rel="canonical" href="'+esc(url)+'"><meta property="og:url" content="'+esc(url)+'">':""}
<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,"\\u003c")}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&family=Unbounded:wght@500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../css/styles.css">
<link rel="stylesheet" href="../css/ambient.css">
<link rel="stylesheet" href="../css/studio.css">
</head><body>
<div class="ambient" aria-hidden="true"><div class="ambient-orb ambient-orb-a"></div><div class="ambient-orb ambient-orb-b"></div><div class="ambient-orb ambient-orb-c"></div><div class="ambient-grid"></div><div class="ambient-rings"></div></div>
<header class="info-header"><div class="w">
<a class="brand" href="../index.html" data-info="brand">${esc(data.brand)}</a>
<nav id="nav" aria-label="Основное меню">${nav(p.slug)}</nav>
<button class="btn s ib" id="theme" aria-label="Сменить тему">◐</button>
<a class="btn s p" href="../index.html#calculator">Заказать</a>
<button class="btn s ib" id="menu" aria-label="Меню" aria-expanded="false">☰</button>
</div></header>
<main>
<section class="info-hero"><div class="w">
<div class="info-crumb"><a href="../index.html">Главная</a> / <span aria-current="page">${p.label}</span></div>
<h1>${p.heading}</h1><p class="mu">${p.intro}</p>
</div></section>
<section class="info-content"><div class="w">${bodies[p.slug]}</div></section>
<section class="info-related"><div class="w"><h2>Далее</h2><div class="cta">
${pages.filter(q=>q.slug!==p.slug).map(q=>'<a class="btn" href="../'+q.slug+'/index.html">'+q.label+' ↗</a>').join("")}
<a class="btn p" href="../index.html#calculator">Рассчитать заказ</a>
</div></div></section>
</main>
<footer><div class="w"><a href="../index.html" data-info="brand">${esc(data.brand)}</a> · ${p.label}</div></footer>
<script src="../js/data.js"></script><script src="../js/storage.js"></script>
<script src="../js/info-page.js"></script><script src="../js/ambient.js"></script>
</body></html>
`;
  fs.mkdirSync(path.join(root,p.slug),{recursive:true});
  fs.writeFileSync(path.join(root,p.slug,"index.html"),html,"utf8");
 }
};
