(() => {
  const data = Object.assign({}, D, L(K, {}));
  const grid = document.querySelector("#portfolioGrid");
  const filters = document.querySelector("#portfolioFilters");
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  let selected = "Все";
  function reveal() {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.documentElement.classList.add("js-reveal");
    const observer = new IntersectionObserver(entries => entries.forEach((entry,i) => {
      if (!entry.isIntersecting) return;
      entry.target.style.transitionDelay = (i%4)*70+"ms";
      entry.target.classList.add("in");
      observer.unobserve(entry.target);
    }), {threshold:.12});
    document.querySelectorAll(".rv-in:not(.in)").forEach(el => observer.observe(el));
  }
  function render() {
    const examples = data.examples || [];
    const categories = ["Все", ...new Set(examples.map(e => e.c).filter(Boolean))];
    filters.innerHTML = categories.map(c => '<button class="btn s" data-filter="' + esc(c) + '" aria-pressed="' + (selected===c) + '">' + esc(c) + '</button>').join("");
    grid.innerHTML = examples.filter(e => selected==="Все" || e.c===selected).map(e => {
      const colors = e.g || ["#2f3dff","#0d1718"];
      const poster = e.image ? '<img class="portfolio-poster" src="' + esc(e.image) + '" alt="' + esc(e.imageAlt || e.t) + '" loading="lazy">' : "";
      const link = /^https?:/.test(e.u) ? '<a class="btn s" target="_blank" rel="noopener" href="' + esc(e.u) + '">Открыть пример ↗</a>' : "";
      return '<article class="card portfolio-work rv-in"><div class="cover" style="background:linear-gradient(160deg,' + esc(colors[0]) + ',' + esc(colors[1]) + ')">' +
        poster + '<span>' + esc(e.c) + '</span></div><h3>' + esc(e.t) + '</h3><p class="mu">' + esc(e.d) + '</p>' + link + '</article>';
    }).join("") || '<p class="mu">Примеров в этой категории пока нет.</p>';
    document.querySelector("#portfolioBrand").textContent = data.brand || "Мобилограф";
    document.querySelector("#portfolioNote").textContent = data.note || "Подборка форматов для вдохновения.";
    document.querySelector("#portfolioRefs").innerHTML = (data.refs || []).map(r => '<a class="btn s" target="_blank" rel="noopener" href="' + esc(r[1]) + '">' + esc(r[0]) + '</a>').join("");
    reveal();
  }
  filters.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    selected = button.dataset.filter;
    render();
  });
  const theme = document.querySelector("#theme");
  const saved = L(KT, null);
  if (saved) document.documentElement.dataset.theme = saved;
  theme.addEventListener("click", () => {
    const root = document.documentElement;
    const dark = root.dataset.theme==="dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.theme = dark ? "light" : "dark";
    Sv(KT,root.dataset.theme);
  });
  const menu = document.querySelector("#menu"), nav = document.querySelector("#nav");
  menu.addEventListener("click", () => menu.setAttribute("aria-expanded", String(nav.classList.toggle("on"))));
  nav.addEventListener("click", event => {
    if (event.target.closest("a")) { nav.classList.remove("on"); menu.setAttribute("aria-expanded","false"); }
  });
  render();
})();
