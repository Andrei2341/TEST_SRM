
/* Состояние, отрисовка, корзина, заказ, кабинет, админ-режим */

let S = Object.assign({}, D, L(K, {}));
let cart = L(KC, []);
let orders = L(KO, []);
let user = null;

const waDestinationRevision = "mobi_wa_destination_v3";

if (!L(waDestinationRevision, false)) {
    S.phone = D.phone;
    Sv(K, Object.assign({}, L(K, {}), { phone: D.phone }));
    Sv(waDestinationRevision, true);
}

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* Открытие и закрытие окон на странице */
function closeAll() {
    $$(".ov").forEach(el => el.classList.remove("on"));
}
function showOverlay(id) {
    const el = $(id);
    if (!el) return;
    closeAll();
    el.classList.add("on");
}

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
}[c]));

const fm = n => Number(n).toLocaleString("ru-RU") + " ₸";

const toast = m => {
    const t = $("#toast");
    t.textContent = m;
    t.classList.add("on");
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove("on"), 2400);
};

function waPhone(value) {
    const raw = String(value ?? "").trim();

    if (!raw || /[^+0-9 ().-]/.test(raw) || raw.slice(1).includes("+")) {
        return "";
    }

    let digits = raw.replace(/[^0-9]/g, "");

    if (digits.startsWith("00")) digits = digits.slice(2);

    if (!/^[1-9][0-9]{7,14}$/.test(digits)) return "";
    if (digits.startsWith("7") && digits.length !== 11) return "";

    return digits;
}

const wa = m => {
    const phone = waPhone(S.phone);

    return phone
        ? "https://wa.me/" + phone + "?text=" + encodeURIComponent(m)
        : "#wa-number";
};

const waHint = "Проверьте номер WhatsApp в редакторе сайта. Для кода +7 нужно 11 цифр с кодом страны.";

document.addEventListener("click", e => {
    if (e.target.closest('a[href="#wa-number"]')) {
        e.preventDefault();
        toast(waHint);
    }
});

const orderWhatsAppMessage = o => [
    "Новая заявка №" + o.id,
    "Клиент и тип: " + o.client,
    "Контактное лицо и телефон: " + o.contact,
    "Услуги: " + o.items.join(", "),
    "Сумма: " + (o.sumFrom ? "от " : "") + fm(o.sum),
    "Дата: " + o.date,
    "Время: " + o.slot,
    "Формат: " + o.fmt,
    "Комментарий: " + (o.comment || "Не указан")
].join("\n");

const pr = x => (x.pre || "") + fm(x.price);

const find = id => S.tariffs.concat(S.extras).find(x => x.id === id);

let filt = "Все";

/* Отрисовка сайта */

function render() {
    $("#portfolioCount").textContent = String(S.examples.length).padStart(2, "0");

    $("#brand").textContent = S.brand;
    $("#hTitle").textContent = S.hTitle;
    $("#hSub").textContent = S.hSub;
    $("#cInfo").textContent = S.contacts;

    $("#wa1").href = $("#wa2").href = wa("Здравствуйте! Хочу заказать съёмку.");

    $("#tGrid").innerHTML = S.tariffs.map(t => `
        <article class="card ${t.hot ? "hot" : ""} rv-in">
            ${t.hot ? '<span class="tag">Выгодно</span>' : ""}
            <h3>${esc(t.name)}</h3>
            <div class="price">
                ${t.old ? `<s class="old">${fm(t.old)}</s> ` : ""}
                ${fm(t.price)}
            </div>
            <ul>
                ${t.items.map(i => `<li>${esc(i)}</li>`).join("")}
            </ul>
            <div class="cta" style="margin:0">
                <button class="btn p s" data-add="${t.id}">В корзину</button>
                <a class="btn s" target="_blank" rel="noopener"
                   href="${wa("Интересует тариф «" + t.name + "» (" + fm(t.price) + ")")}">
                    Спросить
                </a>
            </div>
        </article>
    `).join("");

    $("#xGrid").innerHTML = S.extras.map(x => `
        <div class="card rv-in">
            <b>${esc(x.name)}</b>
            <div class="price" style="font-size:1.2rem">${pr(x)}</div>
            <button class="btn s" data-add="${x.id}">Добавить</button>
        </div>
    `).join("");

    $("#cs").innerHTML = S.slots.map(s => `
        <option>${esc(s)}</option>
    `).join("");

    renderCart();
    reveal();

    document.dispatchEvent(new Event("site:render"));
}

function reveal() {
    if (
        !("IntersectionObserver" in window) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
        return;
    }

    document.documentElement.classList.add("js-reveal");

    const io = new IntersectionObserver(es => {
        es.forEach((e, i) => {
            if (e.isIntersecting) {
                e.target.style.transitionDelay = (i % 4) * 80 + "ms";
                e.target.classList.add("in");
                io.unobserve(e.target);
            }
        });
    }, { threshold: 0.12 });

    $$(".rv-in:not(.in)").forEach(el => io.observe(el));
}

/* Корзина */

function cartGroups() {
    const groups = [];

    cart.forEach((id, index) => {
        const x = find(id);
        if (!x) return;

        const g = groups.find(g => g.id === id);

        if (g) {
            g.count++;
        } else {
            groups.push({ id, index, count: 1, x });
        }
    });

    return groups;
}

const cartEstimate = () =>
    cartGroups().some(g => String(g.x.pre || "").includes("от"));

function renderCart() {
    cart = cart.filter(id => find(id));
    Sv(KC, cart);

    const groups = cartGroups();

    $("#cnt").textContent = cart.length;

    $("#cartList").innerHTML = groups.length
        ? groups.map(g => `
            <div class="row">
                <span>
                    ${esc(g.x.name)}${g.count > 1 ? " × " + g.count : ""}
                </span>
                <span>
                    ${pr(g.x)}
                    <button class="btn s"
                        data-rm="${g.index}"
                        aria-label="Удалить одну позицию ${esc(g.x.name)}">
                        ✕
                    </button>
                </span>
            </div>
        `).join("")
        : '<p class="mu">Пусто. Добавьте тариф или воспользуйтесь калькулятором.</p>';

    $("#totalLabel").textContent = cartEstimate() ? "Итого от" : "Итого";

    $("#total").textContent = fm(
        cart.reduce((s, id) => s + Number(find(id).price), 0)
    );
}

/* Авторизация: вход и регистрация */

let authMode = "login";

async function accView() {
    const b = $("#accBody");

    if (!user) {
        b.innerHTML = `
            <form id="lg">
                <h3>${authMode === "login" ? "Вход в аккаунт" : "Регистрация"}</h3>

                ${authMode === "register" ? `
                    <label for="ln">Имя или компания</label>
                    <input id="ln" maxlength="50" required
                        placeholder="Ваше имя">
                ` : ""}

                <label for="le">Email</label>
                <input id="le" type="email" required
                    placeholder="example@mail.com">

                <label for="lp">Пароль</label>
                <input id="lp" type="password" minlength="8" required
                    placeholder="Минимум 8 символов">

                <div class="cta">
                    <button class="btn p" type="submit">
                        ${authMode === "login" ? "Войти" : "Зарегистрироваться"}
                    </button>
                </div>

                <p class="mu" style="margin-top:14px">
                    ${authMode === "login"
                        ? 'Нет аккаунта? <button type="button" class="btn s" id="switchAuth">Зарегистрироваться</button>'
                        : 'Уже есть аккаунт? <button type="button" class="btn s" id="switchAuth">Войти</button>'}
                </p>

                <p id="authMessage" class="mu"></p>
            </form>
        `;

        $("#switchAuth").onclick = () => {
            authMode = authMode === "login" ? "register" : "login";
            accView();
        };

        $("#lg").onsubmit = async e => {
            e.preventDefault();

            const message = $("#authMessage");
            const button = $("#lg button[type='submit']");

            const login = authMode === "register"
                ? $("#ln").value.trim()
                : "";

            const email = $("#le").value.trim();
            const password = $("#lp").value;

            button.disabled = true;
            message.textContent = "Подождите...";

            try {
                const endpoint = authMode === "login"
                    ? "api/login.php"
                    : "api/register.php";

                const payload = authMode === "login"
                    ? { email, password }
                    : { login, email, password };

                const response = await fetch(endpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "same-origin",
                    body: JSON.stringify(payload)
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    message.textContent = result.message || "Ошибка авторизации";
                    button.disabled = false;
                    return;
                }

                user = {
                    n: result.user.login,
                    p: result.user.email
                };

                accView();

            } catch (error) {
                console.error("Ошибка авторизации:", error);
                message.textContent = "Не удалось связаться с сервером";
                button.disabled = false;
            }
        };

        return;
    }

    /* Авторизованный пользователь */

    const accountEmail = user.p;
    let mine = orders.filter(o => o.u === accountEmail);
    try {
        const response = await fetch("api/orders.php", {
            credentials: "same-origin",
            cache: "no-store"
        });
        const result = await response.json();
        if (response.ok && result.success && Array.isArray(result.orders) && user?.p === accountEmail) {
            mine = result.orders;
            orders = [...orders.filter(o => o.u !== accountEmail), ...mine];
            Sv(KO, orders);
        }
    } catch (error) {
        console.warn("Не удалось обновить заявки аккаунта с сервера:", error);
    }
    if (!user || user.p !== accountEmail) return;

    b.innerHTML = `
        <p>
            <b>${esc(user.n)}</b><br>
            <span class="mu">${esc(user.p)}</span>
            <button class="btn s" id="out">Выйти</button>
        </p>

        <h3>Мои заявки</h3>
    ` + (
        mine.length
            ? mine.map(o => `
                <div class="card" style="margin-bottom:12px">
                    <b>№${o.id}</b> ·
                    <span class="tag">${esc(o.st)}</span>
                    <p class="mu" style="margin:6px 0">
                        ${esc(o.date)} ${esc(o.slot)} · ${esc(o.fmt)}
                    </p>
                    <p style="margin:0">
                        ${o.items.map(esc).join(", ")}
                    </p>
                    <b>${fm(o.sum)}</b>
                </div>
            `).join("")
            : '<p class="mu">Заявок пока нет.</p>'
    );

    /* Выход из аккаунта */

    $("#out").onclick = async () => {
        try {
            const response = await fetch("api/logout.php", {
                method: "POST",
                credentials: "same-origin"
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                alert("Не удалось выйти из аккаунта");
                return;
            }

            user = null;
            authMode = "login";
            accView();

        } catch (error) {
            console.error("Ошибка выхода:", error);
            alert("Ошибка соединения с сервером");
        }
    };
}

/* Админ-панель */

function admView() {
    const f = (k, l, r = 3) => `
        <label>${l}</label>
        <textarea data-k="${k}" rows="${r}"
            style="font-family:inherit;font-size:.95rem">${esc(S[k])}</textarea>
    `;

    const j = (k, l) => `
        <label>${l} (JSON)</label>
        <textarea data-j="${k}" rows="7">${esc(JSON.stringify(S[k], null, 1))}</textarea>
    `;

    $("#admBody").innerHTML = `
        <div class="row">
            <h3 style="margin:0">Редактор сайта</h3>
            <button class="btn s" data-x>Закрыть</button>
        </div>

        <label>Название</label>
        <input data-k="brand" value="${esc(S.brand)}">

        <label>Заголовок</label>
        <input data-k="hTitle" value="${esc(S.hTitle)}">

        ${f("hSub", "Подзаголовок", 2)}
        ${f("about", "О нас")}
        ${f("bio", "Капля биографии")}
        ${f("trips", "Выезды (до Костаная)")}
        ${f("contacts", "Контакты")}

        <label>Телефон WhatsApp (цифры)</label>
        <input data-k="phone" value="${esc(S.phone)}">

        ${f("note", "Заметка в примерах", 2)}
        ${f("foot", "Подвал", 1)}

        ${j("sched", "График")}
        ${j("tariffs", "Тарифы")}
        ${j("extras", "Допы")}
        ${j("examples", "Примеры")}
        ${j("refs", "Ссылки на портфолио")}
        ${j("reviews", "Отзывы")}
        ${j("slots", "Слоты")}

        <div class="cta">
            <button class="btn p" id="sv">Сохранить</button>
            <button class="btn" id="ex">Экспорт JSON</button>
            <label class="btn" style="margin:0">
                Импорт
                <input id="im" type="file" accept=".json" hidden>
            </label>
            <button class="btn" id="rs">Сбросить</button>
        </div>

        <p class="mu" style="font-size:.85rem">
            Пароль хранится в браузере и защищает только от случайных правок.
            Для боевой версии нужен сервер.
        </p>
    `;

    $("#sv").onclick = () => {
        try {
            const n = {};

            $$("#admBody [data-k]").forEach(e => {
                n[e.dataset.k] = e.value;
            });

            $$("#admBody [data-j]").forEach(e => {
                n[e.dataset.j] = JSON.parse(e.value);
            });

            if (n.phone !== undefined && !waPhone(n.phone)) {
                toast(waHint);
                return;
            }

            S = Object.assign({}, S, n);
            Sv(K, S);

            render();
            toast("Сохранено");

        } catch (e) {
            toast("Ошибка JSON: проверьте запятые и кавычки");
        }
    };

    $("#ex").onclick = () => {
        const a = document.createElement("a");

        a.href = URL.createObjectURL(
            new Blob([JSON.stringify(S, null, 2)], {
                type: "application/json"
            })
        );

        a.download = "site-config.json";
        a.click();
    };

    $("#im").onchange = e => {
        const r = new FileReader();

        r.onload = () => {
            try {
                S = Object.assign({}, D, JSON.parse(r.result));
                Sv(K, S);

                render();
                admView();
                toast("Импортировано");

            } catch (x) {
                toast("Файл не подходит");
            }
        };

        if (e.target.files[0]) {
            r.readAsText(e.target.files[0]);
        }
    };

    $("#rs").onclick = () => {
        if ($("#rs").dataset.c) {
            S = Object.assign({}, D);
            Sv(K, S);

            render();
            admView();
            toast("Сброшено");

        } else {
            $("#rs").dataset.c = 1;
            $("#rs").textContent = "Точно сбросить?";
        }
    };
}

/* Обработчики кнопок сайта */

document.addEventListener("click", e => {
    const t = e.target.closest("button,a,.ov");
    if (!t) return;

    if (t.dataset.add) {
        if (t.dataset.add === "x3" && cart.includes("x3")) {
            return toast("Срочность уже добавлена");
        }

        cart.push(t.dataset.add);
        renderCart();
        toast("Добавлено в корзину");

    } else if (t.dataset.rm !== undefined) {
        cart.splice(+t.dataset.rm, 1);
        renderCart();

    } else if (t.dataset.f) {
        filt = t.dataset.f;
        render();

    } else if (
        t.hasAttribute("data-x") ||
        (t.classList.contains("ov") && e.target === t)
    ) {
        closeAll();
    }
});

$("#cartBtn").onclick = () => showOverlay("#ovCart");

$("#toCheck").onclick = () => {
    if (!cart.length) return toast("Сначала добавьте тариф");

    closeAll();

    if (user) {
        $("#cn").value = user.n;
    }

    $("#cd").min = new Date().toISOString().slice(0, 10);

    showOverlay("#ovCheck");
};

/* Оформление заявки */

$("#chk").onsubmit = async e => {
    e.preventDefault();

    if (!waPhone(S.phone)) return toast(waHint);

    const p = $("#cc").value;
    const o = {
        id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
        u: user ? user.p : p,
        contact: p,
        st: "Новая",
        createdAt: new Date().toISOString(),
        assignee: "",
        date: $("#cd").value,
        slot: $("#cs").value,
        fmt: $("#cf").value,
        items: cartGroups().map(g =>
            g.x.name + (g.count > 1 ? " × " + g.count : "")
        ),
        sumFrom: cartEstimate(),
        sum: cart.reduce((s, id) => s + Number(find(id).price), 0),
        client: $("#cn").value + " (" + $("#ct").value + ")",
        comment: $("#cm").value
    };

    const submitButton = e.submitter || $("#chk button[type='submit']");
    if (submitButton) submitButton.disabled = true;
    orders.push(o);
    Sv(KO, orders);
    let serverSaved = false;
    try {
        const response = await fetch("api/orders.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ order: o })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Не удалось сохранить заявку");
        serverSaved = true;
        const index = orders.findIndex(item => String(item.id) === String(o.id));
        if (index >= 0 && result.order) orders[index] = result.order;
        Sv(KO, orders);
    } catch (error) {
        console.warn("Не удалось сохранить заказ на сервере:", error);
    }

    cart = [];
    renderCart();
    closeAll();
    toast(serverSaved
        ? "Заявка №" + o.id + " сохранена и открывается в WhatsApp"
        : "Не удалось сохранить в CRM. Открываем WhatsApp с заявкой №" + o.id);
    setTimeout(() => { window.location.href = wa(orderWhatsAppMessage(o)); }, serverSaved ? 400 : 1300);
};

/* Личный кабинет */

$("#acc").onclick = () => {
    accView();
    showOverlay("#ovAcc");
};

/* Вход в админку */

$("#adm").onclick = e => {
    e.preventDefault();

    const b = $("#admBody");

    b.innerHTML = `
        <div class="row">
            <h3 style="margin:0">Вход для владельца</h3>
            <button class="btn s" data-x>Закрыть</button>
        </div>

        <form id="pf">
            <label for="pw">Пароль (по умолчанию admin)</label>
            <input id="pw" type="password" autocomplete="off">

            <div class="cta">
                <button class="btn p">Войти</button>
            </div>
        </form>
    `;

    showOverlay("#ovAdm");

    $("#pf").onsubmit = ev => {
        ev.preventDefault();

        if ($("#pw").value === S.pw) {
            admView();
        } else {
            toast("Неверный пароль");
        }
    };
};

/* Форма обратной связи */

$("#fb").onsubmit = e => {
    e.preventDefault();

    if (!waPhone(S.phone)) return toast(waHint);

    window.open(
        wa(`Сообщение с сайта от ${$("#fn").value} (${$("#fp").value}): ${$("#fm").value}`),
        "_blank",
        "noopener"
    );

    e.target.reset();
    toast("Открываем WhatsApp");
};

/* Мобильное меню */

$("#menu").onclick = () => {
    const n = $("#nav").classList.toggle("on");
    $("#menu").setAttribute("aria-expanded", n);
};

$("#nav").onclick = () => {
    $("#nav").classList.remove("on");
};

/* Переключение темы */

$("#theme").onclick = () => {
    const r = document.documentElement;

    const d =
        r.dataset.theme === "dark" ||
        (!r.dataset.theme && matchMedia("(prefers-color-scheme:dark)").matches);

    r.dataset.theme = d ? "light" : "dark";
    Sv(KT, r.dataset.theme);
};

/* Закрытие окон клавишей Escape */

document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeAll();
});

/* Первоначальная отрисовка и применение темы */

const th = L(KT, null);

if (th) {
    document.documentElement.dataset.theme = th;
}

render();

/* Восстановление авторизации через PHP-сессию */

async function restoreAuth() {
    try {
        const response = await fetch("api/check.php", {
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Ошибка HTTP: " + response.status);
        }

        const result = await response.json();

        if (result.loggedIn && result.user) {
            user = {
                n: result.user.login,
                p: result.user.email
            };
        } else {
            user = null;
        }

    } catch (error) {
        console.error("Ошибка проверки авторизации:", error);
        user = null;
    }
}

restoreAuth();
