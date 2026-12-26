// ===== Kosme-KoIN: script.js =====
// Товары рендерятся из products.js. Админка: admin.html
(function () {
'use strict';

// --- Утилиты ---
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function escHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function store(key, val) {
  if (val === undefined) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
}

var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Состояние физических эффектов (объявлены заранее — используются и ниже по коду)
var tiltItems = [], tiltRAF = null;
var blobs = [], parallaxPending = false;

// --- Состояние ---
var CART_KEY = 'auracare_cart';
var FAV_KEY = 'auracare_favs';
var cart = store(CART_KEY) || [];
var favs = store(FAV_KEY) || [];

// ===== Палитра зон: бежевый · белый · чёрный · градиенты =====
var ZONE_PALETTE = {
  'Волосы и голова':  ['#EBDFC9', '#B3986E'],
  'Лицо':             ['#F2EBDE', '#C9AE85'],
  'Шея и декольте':   ['#E6D6BE', '#A98D63'],
  'Уши':              ['#F0E6D6', '#C0A67F'],
  'Руки':             ['#EADCC7', '#AD9166'],
  'Подмышки':         ['#E5D7C1', '#B99F77'],
  'Спина и корпус':   ['#ECDFC9', '#A68B5F'],
  'Интимная зона':    ['#F1E7D8', '#C2A87F'],
  'Ноги':             ['#E4D4BA', '#9E8258'],
  'Ванная и ритуалы': ['#EDE2CE', '#BCA173']
};
function paletteFor(p) {
  var c = ZONE_PALETTE[p.zone];
  return c || ['#EBDFC9', '#B3986E'];
}

// ===== 0. Рендер товаров из products.js =====
function productCard(p) {
  var badge = '';
  if (p.badge) {
    badge = '<span class="badge' + (p.badgeType === 'limit' ? ' badge--limit' : '') + '">' + escHtml(p.badge) + '</span>';
  }
  var pic = p.img
    ? '<img src="' + escHtml(p.img) + '" alt="' + escHtml(p.name) + '">'
    : '<span class="product-emoji">' + escHtml(p.emoji || '🧴') + '</span>';
  var pal = paletteFor(p);
  return '<article class="product" data-name="' + escHtml((p.name + ' ' + (p.sub || '') + ' ' + (p.zone || '')).toLowerCase()) + '">'
    + '<button class="fav" aria-label="В избранное">♡</button>'
    + '<div class="product-img" style="--g1:' + pal[0] + ';--g2:' + pal[1] + ';">' + pic + '<i class="glare"></i></div>'
    + badge
    + '<h3>' + escHtml(p.name) + '</h3>'
    + '<p class="product-sub">' + escHtml(p.sub || '') + '</p>'
    + '<div class="product-row">'
    + '<strong>' + (Number(p.price) || 0).toLocaleString('ru-RU') + ' ₽</strong>'
    + '<button class="add-to-cart">В корзину</button>'
    + '</div></article>';
}

function renderProducts() {
  if (typeof PRODUCTS === 'undefined') {
    var g = $('#product-grid');
    if (g) g.innerHTML = '<p class="search-note">Не найден файл products.js — загрузи его в папку сайта.</p>';
    return;
  }
  var best = PRODUCTS.filter(function (p) { return p.hit && !p.limited; });
  var lim = PRODUCTS.filter(function (p) { return p.limited; });
  var grid = $('#product-grid');
  if (grid) grid.innerHTML = best.map(productCard).join('');
  var lg = $('#limited-grid');
  if (lg) lg.innerHTML = lim.map(productCard).join('') ||
    '<p class="search-note">Лимитированных товаров пока нет — добавь их в админке 😉</p>';

  // Слайды первого экрана: бестселлеры по 3 на слайд
  var track = $('#hero-track');
  if (track) {
    var slides = [
      { kicker: 'Kosme-KoIN', title: 'Уход, который хочется ощущать', sub: 'От волос до кончиков пальцев — бережные формулы в тёплой гамме.' },
      { kicker: 'Бестселлеры', title: 'Популярное сейчас', sub: 'То, что покупатели берут чаще всего.' },
      { kicker: 'Хиты', title: 'Любимое у нас', sub: 'Проверенные фавориты нашего каталога.' }
    ];
    var grads = [
      ['#3A2F1C', '#14110C'],
      ['#4A3B22', '#171209'],
      ['#2E2618', '#0E0C09']
    ];
    var out = '';
    if (!best.length) {
      out += '<div class="hero-slide"><span class="hero-kicker">Kosme-KoIN</span><h2>Популярное сейчас</h2><p>Скоро здесь появятся товары ✨</p></div>';
    }
    for (var i = 0; i < best.length; i += 3) {
      var chunk = best.slice(i, i + 3);
      var s = slides[Math.floor(i / 3) % slides.length];
      var gr = grads[Math.floor(i / 3) % grads.length];
      out += '<div class="hero-slide hero-slide--wide" style="background:linear-gradient(120deg,' + gr[0] + ',' + gr[1] + ')">'
        + '<span class="hero-kicker">' + escHtml(s.kicker) + '</span>'
        + '<h2>' + escHtml(s.title) + '</h2>'
        + '<p>' + escHtml(s.sub) + '</p>'
        + '<div class="hero-products">' + chunk.map(productCard).join('') + '</div></div>';
    }
    track.innerHTML = out;
  }
  paintFavs();
  if (!reduceMotion) initTilt();
}
renderProducts();

// ===== 1. Панели: бургер и корзина =====
var overlay = $('#overlay');
var burgerPanel = $('#burger-panel');
var cartPanel = $('#cart-panel');

function openPanel(p) {
  if (!p) return;
  p.classList.add('open');
  p.setAttribute('aria-hidden', 'false');
  if (overlay) overlay.classList.add('show');
}
function closePanels() {
  [burgerPanel, cartPanel].forEach(function (p) {
    if (!p) return;
    p.classList.remove('open');
    p.setAttribute('aria-hidden', 'true');
  });
  if (overlay) overlay.classList.remove('show');
}
if ($('#burger-btn')) {
  $('#burger-btn').addEventListener('click', function () {
    if (burgerPanel.classList.contains('open')) closePanels();
    else { closePanels(); openPanel(burgerPanel); }
  });
}
if ($('#cart-open-btn')) {
  $('#cart-open-btn').addEventListener('click', function () {
    if (cartPanel.classList.contains('open')) closePanels();
    else { closePanels(); openPanel(cartPanel); renderCart(); }
  });
}
if (overlay) overlay.addEventListener('click', closePanels);
$$('[data-close-panel]').forEach(function (btn) {
  btn.addEventListener('click', closePanels);
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closePanels();
});

// ===== 2. Аккордеон каталога =====
$$('.cat-toggle').forEach(function (t) {
  t.addEventListener('click', function () {
    t.parentElement.classList.toggle('open');
  });
});

// ===== 3. Карусель на первом экране =====
(function () {
  var track = $('#hero-track');
  if (!track) return;
  var slides = track.children.length;
  var idx = 0;
  var dotsBox = $('#hero-dots');
  if (dotsBox) {
    for (var i = 0; i < slides; i++) {
      var d = document.createElement('button');
      d.className = 'car-dot';
      d.setAttribute('aria-label', 'Слайд ' + (i + 1));
      (function (n) {
        d.addEventListener('click', function () { go(n); resetTimer(); });
      })(i);
      dotsBox.appendChild(d);
    }
  }
  var dots = dotsBox ? dotsBox.children : [];
  function go(n) {
    idx = (n + slides) % slides;
    track.style.transform = 'translateX(-' + (idx * 100) + '%)';
    for (var j = 0; j < dots.length; j++) dots[j].classList.toggle('active', j === idx);
  }
  var prev = $('[data-hero-prev]');
  var next = $('[data-hero-next]');
  if (prev) prev.addEventListener('click', function () { go(idx - 1); resetTimer(); });
  if (next) next.addEventListener('click', function () { go(idx + 1); resetTimer(); });
  var timer = setInterval(function () { go(idx + 1); }, 6000);
  function resetTimer() {
    clearInterval(timer);
    timer = setInterval(function () { go(idx + 1); }, 6000);
  }
  go(0);
})();

// ===== 4. Корзина =====
var itemsBox = $('#cart-items');
var totalCount = $('#cart-count');
var totalSum = $('#cart-total');

function renderCart() {
  if (!itemsBox) return;
  if (!cart.length) {
    itemsBox.innerHTML = '<p class="cart-empty">Пока пусто 🛒<br>Добавьте что-нибудь из бестселлеров!</p>';
  } else {
    itemsBox.innerHTML = cart.map(function (it, i) {
      return '<div class="cart-item" data-i="' + i + '">'
        + '<div class="cart-item__info"><b>' + escHtml(it.name) + '</b><br>'
        + '<small>' + it.price.toLocaleString('ru-RU') + ' ₽</small></div>'
        + '<div class="cart-item__ctrl">'
        + '<button data-act="minus" aria-label="Меньше">−</button>'
        + '<span>' + it.qty + '</span>'
        + '<button data-act="plus" aria-label="Больше">+</button>'
        + '<button data-act="del" aria-label="Удалить">✕</button>'
        + '</div></div>';
    }).join('');
  }
  var n = 0, s = 0;
  cart.forEach(function (it) { n += it.qty; s += it.qty * it.price; });
  if (totalCount) totalCount.textContent = n;
  if (totalSum) totalSum.textContent = s.toLocaleString('ru-RU') + ' ₽';
  store(CART_KEY, cart);
}

if (itemsBox) {
  itemsBox.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var i = +btn.closest('.cart-item').dataset.i;
    if (btn.dataset.act === 'plus') cart[i].qty++;
    if (btn.dataset.act === 'minus') { cart[i].qty--; if (cart[i].qty <= 0) cart.splice(i, 1); }
    if (btn.dataset.act === 'del') cart.splice(i, 1);
    renderCart();
  });
}

// Кнопки «В корзину»
document.addEventListener('click', function (e) {
  var btn = e.target.closest('.add-to-cart');
  if (!btn) return;
  var card = btn.closest('.product');
  if (!card) return;
  var name = card.querySelector('h3').textContent.trim();
  var priceEl = card.querySelector('.product-row strong');
  var price = parseInt(priceEl.textContent.replace(/\D/g, ''), 10) || 0;
  var found = null;
  for (var i = 0; i < cart.length; i++) {
    if (cart[i].name === name) { found = cart[i]; break; }
  }
  if (found) found.qty++;
  else cart.push({ name: name, price: price, qty: 1 });
  renderCart();
  if (totalCount) {
    totalCount.classList.remove('bump');
    void totalCount.offsetWidth;
    totalCount.classList.add('bump');
  }
  var old = btn.textContent;
  btn.textContent = 'Добавлено ✓';
  btn.disabled = true;
  setTimeout(function () { btn.textContent = old; btn.disabled = false; }, 900);
});

// Оформление заказа (демо)
var checkoutBtn = $('#checkout-btn');
if (checkoutBtn) {
  checkoutBtn.addEventListener('click', function () {
    if (!cart.length) { alert('Корзина пуста 🛒'); return; }
    alert('Заказ оформлен! Это демо — позже подключим настоящую оплату 🙂');
    cart = [];
    renderCart();
    closePanels();
  });
}

// ===== 5. Избранное =====
function favName(card) { return card.querySelector('h3').textContent.trim(); }
function paintFavs() {
  $$('.fav').forEach(function (b) {
    var card = b.closest('.product');
    if (!card) return;
    b.textContent = '♡';
    b.classList.toggle('active', favs.indexOf(favName(card)) !== -1);
  });
}
document.addEventListener('click', function (e) {
  var btn = e.target.closest('.fav');
  if (!btn) return;
  var card = btn.closest('.product');
  if (!card) return;
  var name = favName(card);
  var i = favs.indexOf(name);
  if (i === -1) favs.push(name); else favs.splice(i, 1);
  store(FAV_KEY, favs);
  paintFavs();
});

// ===== 6. Поиск по каталогу =====
var searchForm = $('#search-form');
if (searchForm) {
  searchForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = ($('#search-input').value || '').trim().toLowerCase();
    var grid = $('#product-grid');
    if (!grid) return;
    var shown = 0;
    $$('.product', grid).forEach(function (card) {
      var hay = (card.dataset.name + ' ' + card.textContent).toLowerCase();
      var ok = !q || hay.indexOf(q) !== -1;
      card.classList.toggle('hidden-by-search', !ok);
      if (ok) shown++;
    });
    var note = $('#search-note');
    if (note) note.hidden = !(q && shown === 0);
    if (q) {
      var target = $('#bestsellers');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }
  });
}

// ===== 7. Тема =====
var themeBtn = $('#theme-btn');
function setTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  if (themeBtn) themeBtn.textContent = (t === 'dark') ? '☀️' : '🌙';
  store('auracare_theme', t);
}
if (themeBtn) {
  themeBtn.addEventListener('click', function () {
    var cur = document.documentElement.getAttribute('data-theme') || 'light';
    setTheme(cur === 'dark' ? 'light' : 'dark');
  });
  var savedTheme = store('auracare_theme');
  if (savedTheme) setTheme(savedTheme);
}

// ===== 8. Кнопки «наверх» и «шапка при прокрутке» =====
var topBtn = $('#top-btn');
if (topBtn) {
  topBtn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
var header = $('.header');
function onScroll() {
  if (header) header.classList.toggle('scrolled', window.scrollY > 10);
  if (topBtn) topBtn.classList.toggle('show', window.scrollY > 400);
  parallaxTick();
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ===== 9. Выбор языка (пока просто запоминаем) =====
var langSelect = $('#lang-select');
if (langSelect) {
  var savedLang = store('auracare_lang');
  if (savedLang) langSelect.value = savedLang;
  langSelect.addEventListener('change', function () {
    store('auracare_lang', langSelect.value);
  });
}

// ===== 10. Отзывы покупателей (хранение в localStorage) =====
(function () {
  var KEY = 'auracare_reviews';
  var list = document.getElementById('review-list');
  var form = document.getElementById('review-form');
  if (!list || !form) return;

  var stars = 5;
  var picker = document.getElementById('stars-picker');
  picker.addEventListener('click', function (e) {
    var btn = e.target.closest('.star-btn');
    if (!btn) return;
    stars = +btn.dataset.star;
    renderPicker();
  });
  function renderPicker() {
    picker.dataset.stars = stars;
    picker.querySelectorAll('.star-btn').forEach(function (b, i) {
      b.textContent = i < stars ? '\u2605' : '\u2606';
    });
  }
  renderPicker();

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; }
    catch (e) { return []; }
  }
  function save(reviews) { localStorage.setItem(KEY, JSON.stringify(reviews)); }
  function esc(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function render() {
    var reviews = load();
    if (!reviews.length) {
      list.innerHTML = '<div class="review-empty">Пока отзывов нет \uD83D\uDE48 Ваш отзыв откроет этот раздел.</div>';
      return;
    }
    list.innerHTML = reviews.slice().reverse().map(function (r) {
      var initials = r.name.trim().charAt(0).toUpperCase() + '.';
      return '<article class="review-item">'
        + '<div class="review-item__head">'
        + '<div class="review-item__avatar">' + esc(initials) + '</div>'
        + '<div><div class="review-item__name">' + esc(r.name) + '</div>'
        + '<div class="review-item__date">' + esc(r.date) + '</div></div>'
        + '</div>'
        + '<div class="review-item__stars">' + '\u2605'.repeat(r.stars) + '\u2606'.repeat(5 - r.stars) + '</div>'
        + '<p>' + esc(r.text) + '</p>'
        + '</article>';
    }).join('');
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('review-name').value.trim();
    var text = document.getElementById('review-text').value.trim();
    if (!name || !text) return;
    var reviews = load();
    reviews.push({ name: name, stars: stars, text: text,
      date: new Date().toLocaleDateString('ru-RU') });
    save(reviews);
    form.reset();
    stars = 5;
    renderPicker();
    render();
  });
  render();
})();

/* ============================================================
   ФИЗИКА: пружины, наклоны, магнетизм, параллакс и частицы
   ============================================================ */

// --- Пружинное приближение (модель Гука с затуханием) ---
function spring(cur, vel, target, k, d) {
  vel += (target - cur) * k;
  vel *= d;
  cur += vel;
  return [cur, vel];
}

// --- 11. Упругий наклон карточек 3D ---
function initTilt() {
  if (reduceMotion) return;
  $$('.product, .cat-tile, .pick').forEach(function (el) {
    if (el.__tilt) return;
    el.__tilt = true;
    var s = { el: el, rx: 0, ry: 0, vx: 0, vy: 0, trx: 0, try_: 0, gl: 0, vgl: 0, tgl: 0 };
    tiltItems.push(s);
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width * 2 - 1;
      var ny = (e.clientY - r.top) / r.height * 2 - 1;
      s.try_ = nx * 6;
      s.trx = -ny * 6;
      s.tgl = 1;
      var glare = el.querySelector('.glare');
      if (glare) {
        glare.style.setProperty('--gx', (nx * 50 + 50) + '%');
        glare.style.setProperty('--gy', (ny * 50 + 50) + '%');
      }
      el.classList.add('tilt-live');
    });
    el.addEventListener('pointerleave', function () {
      s.trx = 0; s.try_ = 0; s.tgl = 0;
      el.classList.remove('tilt-live');
    });
  });
  if (!tiltRAF) tiltRAF = requestAnimationFrame(tiltLoop);
}
function tiltLoop() {
  tiltRAF = requestAnimationFrame(tiltLoop);
  for (var i = tiltItems.length - 1; i >= 0; i--) {
    var s = tiltItems[i];
    var r1 = spring(s.rx, s.vx, s.trx, .12, .82); s.rx = r1[0]; s.vx = r1[1];
    var r2 = spring(s.ry, s.vy, s.try_, .12, .82); s.ry = r2[0]; s.vy = r2[1];
    var r3 = spring(s.gl, s.vgl, s.tgl, .14, .8); s.gl = r3[0]; s.vgl = r3[1];
    if (Math.abs(s.rx) < .002 && Math.abs(s.ry) < .002 && !s.tgl) {
      s.el.style.transform = '';
      tiltItems.splice(i, 1);
      continue;
    }
    s.el.style.transform =
      'perspective(800px) rotateX(' + s.rx.toFixed(2) + 'deg) rotateY(' + s.ry.toFixed(2) + 'deg)';
  }
}

// --- 12. Магнитные кнопки ---
if (!reduceMotion && window.matchMedia && window.matchMedia('(hover:hover)').matches) {
  $$('.cart-btn, .btn, .add-to-cart').forEach(function (el) {
    el.__magnet = true;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - r.left - r.width / 2) / (r.width / 2);
      var dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
      el.style.transform = 'translate(' + (dx * 4).toFixed(1) + 'px,' + (dy * 3).toFixed(1) + 'px)';
    });
    el.addEventListener('pointerleave', function () {
      el.style.transition = 'transform .45s cubic-bezier(.34,1.56,.64,1)';
      el.style.transform = '';
      setTimeout(function () { el.style.transition = ''; }, 460);
    });
  });
}

// --- 13. Параллакс декоративных пятен ---
blobs = $$('[data-parallax]');
function parallaxTick() {
  if (parallaxPending || reduceMotion) return;
  parallaxPending = true;
  requestAnimationFrame(function () {
    parallaxPending = false;
    var sy = window.scrollY;
    blobs.forEach(function (b) {
      var sp = parseFloat(b.dataset.parallax) || .1;
      var rect = b.parentElement.getBoundingClientRect();
      var off = (rect.top + sy) * sp;
      b.style.transform = 'translateY(' + (off * .4 - sy * sp * .4).toFixed(1) + 'px)';
    });
  });
}
blobs.forEach(function (b) { b.style.willChange = 'transform'; });

// --- 14. Пыль с физикой в герое (canvas) ---
(function () {
  var canvas = $('#dust');
  if (!canvas || reduceMotion) return;
  var ctx = canvas.getContext('2d');
  var parts = [], mouse = { x: -9999, y: -9999 }, running = false;
  function resize() {
    var r = canvas.parentElement.getBoundingClientRect();
    canvas.width = r.width; canvas.height = r.height;
    var n = Math.min(46, Math.floor(r.width * r.height / 26000));
    parts = [];
    for (var i = 0; i < n; i++) {
      parts.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2.2 + .8,
        vx: (Math.random() - .5) * .18,
        vy: -(Math.random() * .25 + .06),
        phase: Math.random() * Math.PI * 2,
        a: Math.random() * .4 + .12
      });
    }
  }
  canvas.parentElement.addEventListener('pointermove', function (e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  });
  canvas.parentElement.addEventListener('pointerleave', function () {
    mouse.x = -9999; mouse.y = -9999;
  });
  function tick() {
    if (!running) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.phase += .01;
      p.vx += Math.sin(p.phase) * .002;      // лёгкое «дыхание» воздуха
      // отталкивание от курсора (закон Кулона на плоскости)
      var dx = p.x - mouse.x, dy = p.y - mouse.y;
      var d2 = dx * dx + dy * dy;
      if (d2 < 16900 && d2 > .01) {
        var d = Math.sqrt(d2), f = (130 - d) / 130 * .9;
        p.vx += dx / d * f; p.vy += dy / d * f;
      }
      p.vx *= .985; p.vy = p.vy * .985 - .004; // сопротивление среды + подъём
      p.x += p.vx; p.y += p.vy;
      if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; p.vx = 0; }
      if (p.x < -10) p.x = canvas.width + 10;
      if (p.x > canvas.width + 10) p.x = -10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(216,198,166,' + p.a.toFixed(2) + ')';
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }
  resize();
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var was = running;
        running = en.isIntersecting;
        if (running && !was) requestAnimationFrame(tick);
      });
    }).observe(canvas);
    running = true;
    requestAnimationFrame(tick);
  } else {
    running = true;
    requestAnimationFrame(tick);
  }
})();

// --- 15. Мягкое появление блоков при прокрутке ---
(function () {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  var obs = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        obs.unobserve(en.target);
      }
    });
  }, { threshold: .12 });
  $$('.section-head, .cat-grid, .pick-grid, .product-grid, .review-list, .review-form').forEach(function (el, i) {
    el.classList.add('reveal');
    el.style.transitionDelay = (i % 4) * 60 + 'ms';
    obs.observe(el);
  });
})();

// --- 16. Свечение за курсором ---
(function () {
  if (reduceMotion || !window.matchMedia || !window.matchMedia('(hover:hover)').matches) return;
  var glow = document.createElement('div');
  glow.className = 'cursor-glow';
  document.body.appendChild(glow);
  var gx = -200, gy = -200, tx = gx, ty = gy, on = false;
  document.addEventListener('pointermove', function (e) {
    tx = e.clientX; ty = e.clientY;
    if (!on) { on = true; glow.classList.add('on'); loop(); }
  }, { passive: true });
  function loop() {
    gx += (tx - gx) * .08;
    gy += (ty - gy) * .08;
    glow.style.left = gx + 'px';
    glow.style.top = gy + 'px';
    requestAnimationFrame(loop);
  }
})();

// ===== Старт =====
renderCart();

})();
