// ============================================================
// script.js — вся логика сайта: тема, карусели, корзина, поиск
// ============================================================

// ---------- ТЁМНАЯ / СВЕТЛАЯ ТЕМА ----------
const themeBtn = document.getElementById("theme-btn");

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.textContent = theme === "dark" ? "☀️" : "🌙";
  localStorage.setItem("theme", theme); // тема запоминается между визитами
}

const savedTheme = localStorage.getItem("theme") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
applyTheme(savedTheme);

themeBtn.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

// ---------- КНОПКА «НАВЕРХ» ----------
document.getElementById("top-btn").addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// ---------- ВЫЕЗЖАЮЩИЕ ПАНЕЛИ (бургер и корзина) ----------
const overlay = document.getElementById("overlay");
const burgerPanel = document.getElementById("burger-panel");
const cartPanel = document.getElementById("cart-panel");

function openPanel(panel) {
  panel.classList.add("open");
  panel.setAttribute("aria-hidden", "false");
  overlay.classList.add("show");
}
function closePanels() {
  [burgerPanel, cartPanel].forEach((p) => p.classList.remove("open"));
  [burgerPanel, cartPanel].forEach((p) => p.setAttribute("aria-hidden", "true"));
  overlay.classList.remove("show");
}

document.getElementById("burger-btn").addEventListener("click", () => {
  closePanels(); // если открыта корзина — закрываем её
  openPanel(burgerPanel);
});
document.getElementById("cart-open-btn").addEventListener("click", () => {
  closePanels();
  openPanel(cartPanel);
});
overlay.addEventListener("click", closePanels);
document.querySelectorAll("[data-close-panel]").forEach((btn) => {
  btn.addEventListener("click", closePanels);
});

// ---------- АККОРДЕОН КАТАЛОГА В БУРГЕР-МЕНЮ ----------
document.querySelectorAll(".cat-toggle").forEach((btn) => {
  btn.addEventListener("click", () => {
    btn.parentElement.classList.toggle("open");
  });
});

// ---------- УНИВЕРСАЛЬНАЯ КАРУСЕЛЬ ----------
// Работает для героя и отзывов: находит контейнер и вешает стрелки + точки.
function initCarousel(carousel, { interval = 0 } = {}) {
  const track = carousel.querySelector(".carousel-track");
  const slides = track.children;
  const arrows = carousel.querySelectorAll(".car-arrow");
  let index = 0;
  let timer = null;

  // Точки делаем только там, где есть отдельный контейнер для них
  const dotsBox = carousel.querySelector(".car-dots");
  if (dotsBox) {
    for (let i = 0; i < slides.length; i++) {
      const dot = document.createElement("button");
      dot.setAttribute("aria-label", "Слайд " + (i + 1));
      dot.addEventListener("click", () => { show(i); restart(); });
      dotsBox.appendChild(dot);
    }
  }

  function show(i) {
    index = (i + slides.length) % slides.length;
    track.style.transform = "translateX(-" + index * 100 + "%)";
    if (dotsBox) {
      [...dotsBox.children].forEach((d, j) => d.classList.toggle("active", j === index));
    }
  }

  function restart() {
    if (timer) clearInterval(timer);
    if (interval > 0) timer = setInterval(() => show(index + 1), interval);
  }

  arrows.forEach((btn) => {
    btn.addEventListener("click", () => {
      const dir = btn.hasAttribute("data-hero-next") || btn.hasAttribute("data-reviews-next") ? 1 : -1;
      show(index + dir);
      restart();
    });
  });

  show(0);
  restart();
}

initCarousel(document.getElementById("hero-carousel"), { interval: 5000 });
initCarousel(document.getElementById("reviews-carousel"));

// ---------- КОРЗИНА ----------
// Товары хранятся в массиве объектов {name, price, qty}
const cart = [];

const cartCount = document.getElementById("cart-count");
const cartItemsBox = document.getElementById("cart-items");
const cartTotalEl = document.getElementById("cart-total");
const cartEmptyEl = document.getElementById("cart-empty");
const cartTotalRow = document.getElementById("cart-total-row");
const checkoutBtn = document.getElementById("checkout-btn");

function formatPrice(n) {
  return n.toLocaleString("ru-RU") + " ₽";
}

function renderCart() {
  // Счётчик в шапке
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  cartCount.textContent = totalQty;
  cartCount.classList.remove("bump");
  void cartCount.offsetWidth; // перезапуск CSS-анимации
  cartCount.classList.add("bump");

  // Содержимое панели
  cartItemsBox.innerHTML = "";
  if (cart.length === 0) {
    cartItemsBox.appendChild(cartEmptyEl);
    cartEmptyEl.hidden = false;
    cartTotalRow.hidden = true;
    checkoutBtn.hidden = true;
    return;
  }
  cartEmptyEl.hidden = true;
  cartTotalRow.hidden = false;
  checkoutBtn.hidden = false;

  cart.forEach((item, i) => {
    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML =
      "<span>" + item.name + " × " + item.qty + "</span>" +
      "<span>" + formatPrice(item.price * item.qty) + "</span>" +
      "<button aria-label='Убрать'>✕</button>";
    row.querySelector("button").addEventListener("click", () => {
      cart.splice(i, 1);
      renderCart();
    });
    cartItemsBox.appendChild(row);
  });

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  cartTotalEl.textContent = formatPrice(total);
}

// Все кнопки «В корзину» на странице
document.querySelectorAll(".add-to-cart").forEach((btn) => {
  btn.addEventListener("click", () => {
    const card = btn.closest(".product");
    const name = card.querySelector("h3").textContent;
    const price = parseInt(card.querySelector(".product-row strong").textContent.replace(/\D/g, ""), 10);
    const existing = cart.find((item) => item.name === name);
    if (existing) existing.qty += 1; else cart.push({ name, price, qty: 1 });
    renderCart();
  });
});

checkoutBtn.addEventListener("click", () => {
  alert("Это демо-версия: здесь будет оформление заказа ✨");
});

renderCart(); // начальное состояние

// ---------- ИЗБРАННОЕ ----------
document.querySelectorAll(".fav").forEach((btn) => {
  btn.addEventListener("click", () => btn.classList.toggle("active"));
});

// ---------- ПОИСК ПО ТОВАРАМ ----------
const searchInput = document.getElementById("search-input");
const searchNote = document.getElementById("search-note");

function filterProducts() {
  const query = searchInput.value.trim().toLowerCase();
  const cards = document.querySelectorAll(".product");
  let visible = 0;

  cards.forEach((card) => {
    const match = !query || card.dataset.name.toLowerCase().includes(query);
    card.classList.toggle("hidden-by-search", !match);
    if (match) visible++;
  });

  // Если пользователь сейчас смотрит на результат поиска — показываем/прячем подсказку
  searchNote.hidden = !(query && visible === 0);
}

searchInput.addEventListener("input", filterProducts);
document.getElementById("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  filterProducts();
  document.getElementById("bestsellers").scrollIntoView({ behavior: "smooth" });
});

// ---------- ВЫБОР ЯЗЫКА (заглушка на будущее) ----------
document.getElementById("lang-select").addEventListener("change", (e) => {
  alert("Перевод на «" + e.target.value.toUpperCase() + "» появится позже 🙂");
});
