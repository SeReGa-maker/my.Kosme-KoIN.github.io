// ===== Косметон: script.js =====
// Товары рендерятся из products.js. Админка: admin.html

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

// --- Состояние ---
var CART_KEY = 'auracare_cart';
var FAV_KEY = 'auracare_favs';
var cart = store(CART_KEY) || [];
var favs = store(FAV_KEY) || [];

// ===== 0. Рендер товаров из products.js =====
function productCard(p) {
  var badge = '';
  if (p.badge) {
    badge = '<span class="badge' + (p.badgeType === 'limit' ? ' badge--limit' : '') + '">' + escHtml(p.badge) + '</span>';
  }
  var pic = p.img
    ? '<img src="' + escHtml(p.img) + '" alt="' + escHtml(p.name) + '" style="width:100%;height:100%;object-fit:cover;border-radius:12px;">'
    : escHtml(p.emoji || '🧴');
  return '<article class="product" data-name="' + escHtml((p.name + ' ' + (p.sub || '') + ' ' + (p.zone || '')).toLowerCase()) + '">'
    + '<button class="fav" aria-label="В избранное">♡</button>'
    + '<div class="product-img" style="--g1:' + (p.g1 || '#f2a5b4') + ';--g2:' + (p.g2 || '#c86b85') + ';">' + pic + '</div>'
    + badge
    + '<h3>' + escHtml(p.name) + '</h3>'
    + '<p class="product-sub">' + escHtml(p.sub || '') + '</p>'
    + '<div class="product-row">'
    + '<strong>' + (Number(p.price) || 0).toLocaleString('ru-RU') + ' ₽</strong>'
    + '<button class="btn btn--small add-to-cart">В корзину</button>'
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
    var titles = ['Популярное сейчас', 'Хиты покупателей', 'Любимое у нас'];
    var grads = [['#f2a5b4', '#c86b85'], ['#c8e6c9', '#7cb87e']];
    var slides = [];
    if (!best.length) {
      slides.push('<div class="hero-slide hero-slide--wide" style="--g1:#f2a5b4;--g2:#c86b85;"><h2>Популярное сейчас</h2><p>Скоро здесь появятся товары ✨</p></div>');
    }
    for (var i = 0; i < best.length; i += 3) {
      var chunk = best.slice(i, i + 3);
      var gr = grads[i % 2];
      slides.push('<div class="hero-slide hero-slide--wide" style="--g1:' + gr[0] + ';--g2:' + gr[1] + ';">'
        + '<h2>' + titles[Math.floor(i / 3) % titles.length] + '</h2>'
        + '<div class="hero-products">' + chunk.map(productCard).join('') + '</div></div>');
    }
    track.innerHTML = slides.join('');
  }
  paintFavs();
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
  for (var i = 0; i < slides; i++) {
    var d = document.createElement('button');
    d.className = 'car-dot';
    d.setAttribute('aria-label', 'Слайд ' + (i + 1));
    (function (n) {
      d.addEventListener('click', function () { go(n); resetTimer(); });
    })(i);
    if (dotsBox) dotsBox.appendChild(d);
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

// ===== 8. Кнопка «наверх» =====
var topBtn = $('#top-btn');
if (topBtn) {
  topBtn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// ===== 9. Выбор языка (пока просто запоминаем) =====
var langSelect = $('#lang-select');
if (langSelect) {
  var savedLang = store('auracare_lang');
  if (savedLang) langSelect.value = savedLang;
  langSelect.addEventListener('change', function () {
    store('auracare_lang', langSelect.value);
  });
}

// ===== Старт =====
renderCart();
