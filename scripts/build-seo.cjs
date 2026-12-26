const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const publicUrl = process.argv[3] || "";
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const data = vm.runInNewContext(read("js/data.js") + "\n;D", {}, {timeout: 1000});
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const money = value => Number(value).toLocaleString("ru-RU") + " ₸";
const title = data.seoTitle || "Мобилограф для бизнеса — съёмка Reels и монтаж";
const description = data.seoDescription || "Мобильная видеосъёмка для бизнеса, монтаж в Adobe Premiere Pro и цветокоррекция. Рекламные Reels от 8 000 ₸.";
let url = "";
if (publicUrl) {
  const parsed = new URL(publicUrl);
  if (!["https:", "http:"].includes(parsed.protocol)) throw new Error("Укажите публичный адрес сайта с http или https.");
  parsed.hash = "";
  parsed.search = "";
  url = parsed.href;
}
let html = read("index.html");
function block(id, content) {
  const start = "<!-- seo:" + id + ":start -->";
  const end = "<!-- seo:" + id + ":end -->";
  return start + content + end;
}
function replaceBlock(id, content, insert) {
  const pattern = new RegExp("<!-- seo:" + id + ":start -->[\\s\\S]*?<!-- seo:" + id + ":end -->");
  if (pattern.test(html)) html = html.replace(pattern, () => block(id, content));
  else insert(block(id, content));
}
function fill(id, opening, closing, content) {
  replaceBlock(id, content, marked => {
    const empty = opening + closing;
    if (!html.includes(empty)) throw new Error("Не найден элемент " + id);
    html = html.replace(empty, () => opening + marked + closing);
  });
}
const offers = (data.tariffs || []).map(t => ({
  "@type": "Offer", name: t.name, price: t.price, priceCurrency: "KZT",
  description: (t.items || []).join(", ")
}));
const ld = {
  "@context": "https://schema.org", "@type": "Service",
  name: "Мобильная видеосъёмка и монтаж для бизнеса",
  serviceType: "Съёмка рекламных Reels и видеомонтаж",
  description, offers, ...(url ? {url} : {})
};
const head = [
  "\n<title>" + esc(title) + "</title>",
  '<meta name="description" content="' + esc(description) + '">',
  '<meta property="og:type" content="website">',
  '<meta property="og:locale" content="ru_RU">',
  '<meta property="og:title" content="' + esc(title) + '">',
  '<meta property="og:description" content="' + esc(description) + '">',
  ...(url ? ['<link rel="canonical" href="' + esc(url) + '">', '<meta property="og:url" content="' + esc(url) + '">'] : []),
  '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n"
].join("\n");
replaceBlock("head", head, marked => {
  html = html.replace(/<title>[\s\S]*?<\/title>\s*/i, "")
    .replace(/<meta\s+name="claude:search"[^>]*>\s*/i, "")
    .replace(/<meta\s+name="description"[^>]*>\s*/i, "");
  html = html.replace("</head>", () => marked + "\n</head>");
});
fill("brand", '<a class="brand" href="#top" id="brand">', "</a>", esc(data.brand));
fill("hTitle", '<h1 id="hTitle">', "</h1>", esc(data.hTitle));
fill("hSub", '<p class="mu" id="hSub">', "</p>", esc(data.hSub));
fill("tGrid", '<div class="grid" id="tGrid">', "</div>", (data.tariffs || []).map(t =>
  '<article class="card ' + (t.hot ? "hot " : "") + 'rv-in">' +
  (t.hot ? '<span class="tag">Выгодно</span>' : "") +
  "<h3>" + esc(t.name) + '</h3><div class="price">' +
  (t.old ? "<s class=\"old\">" + money(t.old) + "</s> " : "") + money(t.price) +
  "</div><ul>" + (t.items || []).map(i => "<li>" + esc(i) + "</li>").join("") +
  '</ul><div class="cta" style="margin:0"><button class="btn p s" data-add="' + esc(t.id) + '">В корзину</button></div></article>'
).join("\n"));
fill("xGrid", '<div class="grid" id="xGrid">', "</div>", (data.extras || []).map(x =>
  '<article class="card rv-in"><h3>' + esc(x.name) + '</h3><div class="price">' +
  esc(x.pre || "") + money(x.price) + '</div><button class="btn s" data-add="' + esc(x.id) + '">Добавить</button></article>'
).join("\n"));
fill("portfolioCount", '<span class="portfolio-count" id="portfolioCount">', "</span>", String((data.examples || []).length).padStart(2, "0"));
fill("cInfo", '<p id="cInfo">', "</p>", esc(data.contacts));
fill("foot", '<span id="foot">', "</span>", esc(data.foot));
const editing = '\n<section id="editing"><div class="w"><h2>Монтаж видео и цветокоррекция</h2>' +
  '<p>Монтирую видео в Adobe Premiere Pro из предоставленных исходников. Подбираю ритм, собираю кадры, добавляю титры и готовлю вертикальные ролики для Reels и Shorts.</p>' +
  '<p>Цветокоррекция включает выравнивание экспозиции и баланса белого, настройку контраста и согласование оттенков между кадрами. Объём работ согласуем по исходникам.</p>' +
  '<a class="btn p" href="#tariffs">Выбрать услугу</a></div></section>\n';
replaceBlock("editing", editing, marked => {
  if (!html.includes('<section id="examples"')) throw new Error("Не найден раздел примеров");
  html = html.replace('<section id="examples"', () => marked + '\n<section id="examples"');
});
if (!html.includes('href="#editing"')) html = html.replace('<a href="#examples">Примеры</a>', '<a href="#editing">Монтаж</a><a href="#examples">Примеры</a>');
const siteBase = url ? new URL(url) : null;
if (siteBase && !siteBase.pathname.endsWith("/")) {
  siteBase.pathname = /\.html?$/i.test(siteBase.pathname)
    ? siteBase.pathname.replace(/[^/]+$/, "")
    : siteBase.pathname + "/";
}
const portfolioUrl = siteBase ? new URL("portfolio/", siteBase).href : "";
const portfolioTitle = data.portfolioTitle || "Примеры работ мобилографа в Алматы — Reels и монтаж";
const portfolioDescription = data.portfolioDescription || "Примеры форматов мобильной видеосъёмки для бизнеса. Рекламные Reels, съёмка продукта, пространства и команды, монтаж и цветокоррекция.";
const cards = (data.examples || []).map(e => {
  const colors = e.g || ["#2f3dff", "#0d1718"];
  const image = e.image ? '<img class="portfolio-poster" src="' + esc(e.image) + '" alt="' + esc(e.imageAlt || e.t) + '" loading="lazy">' : "";
  return '<article class="card portfolio-work rv-in"><div class="cover" style="background:linear-gradient(160deg,' +
    esc(colors[0]) + "," + esc(colors[1]) + ')">' + image + '<span>' + esc(e.c) + '</span></div><h3>' +
    esc(e.t) + '</h3><p class="mu">' + esc(e.d) + "</p>" +
    (/^https?:/.test(e.u) ? '<a class="btn s" target="_blank" rel="noopener" href="' + esc(e.u) + '">Открыть пример ↗</a>' : "") + "</article>";
}).join("\n");
const references = (data.refs || []).map(r =>
  '<a class="btn s" target="_blank" rel="noopener" href="' + esc(r[1]) + '">' + esc(r[0]) + "</a>"
).join("");
const portfolioSchema = {"@context":"https://schema.org","@type":"CollectionPage",name:portfolioTitle,description:portfolioDescription,...(portfolioUrl ? {url:portfolioUrl} : {})};
const values = {
  title:esc(portfolioTitle), description:esc(portfolioDescription), brand:esc(data.brand),
  note:esc(data.note || "Подборка форматов для вдохновения. Ссылки ведут на внешние примеры."),
  count:String((data.examples || []).length).padStart(2,"0"), cards, references,
  canonical:portfolioUrl ? '<link rel="canonical" href="' + esc(portfolioUrl) + '"><meta property="og:url" content="' + esc(portfolioUrl) + '">' : "",
  schema:JSON.stringify(portfolioSchema).replace(/</g,"\\u003c")
};
const portfolioHtml = read("scripts/portfolio-template.html").replace(/\{\{([a-zA-Z]+)\}\}/g, (_, key) => {
  if (!(key in values)) throw new Error("Неизвестное поле шаблона " + key);
  return values[key];
});
fs.mkdirSync(path.join(root,"portfolio"), {recursive:true});
fs.writeFileSync(path.join(root,"portfolio/index.html"), portfolioHtml, "utf8");
fs.writeFileSync(path.join(root, "index.html"), html, "utf8");
require("./build-info.cjs")(root,data,siteBase);
if (url) {
  const urls=[url,portfolioUrl,...["about","trips","reviews"].map(slug=>new URL(slug+"/",siteBase).href)];
  const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    urls.map(u=>"<url><loc>"+esc(u)+"</loc></url>").join("")+"</urlset>\n";
  fs.writeFileSync(path.join(root,"sitemap.xml"),sitemap,"utf8");
}
