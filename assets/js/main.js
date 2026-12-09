const THEME_STORAGE_KEY = 'techshop_theme';
const CART_STORAGE_KEY = 'techshop_cart';
const FAVORITES_STORAGE_KEY = 'techshop_favorites';
const DRAFT_ORDER_KEY = 'techshop_order_draft';

const themeToggleBtn = document.getElementById('themeToggleBtn');

// Функція встановлення та синхронізації теми
function applyTheme(themeName) {
  if (!themeToggleBtn) return;

  const themeText = themeToggleBtn.querySelector('.theme-text');
  const currentIcon = themeToggleBtn.querySelector('.ui-icon');
  const iconName = themeName === 'dark' ? 'sun' : 'moon';

  // Замінюємо іконку Lucide на сонце або місяць і перемальовуємо SVG
  if (currentIcon) {
    const newIcon = document.createElement('i');
    newIcon.setAttribute('data-lucide', iconName);
    newIcon.className = 'ui-icon';
    currentIcon.replaceWith(newIcon);
  }

  if (themeName === 'dark') {
    document.body.classList.add('dark-theme');
    if (themeText) themeText.textContent = 'Light theme';
  } else {
    document.body.classList.remove('dark-theme');
    if (themeText) themeText.textContent = 'Dark theme';
  }

  refreshIcons();
}

// Ініціалізація теми при старті сторінки (перевірка сховища та системних налаштувань ОС)
function initTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

  if (savedTheme) {
    applyTheme(savedTheme);
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }
}

// Обробник кліку на перемикач
if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const isCurrentlyDark = document.body.classList.contains('dark-theme');
    const newTheme = isCurrentlyDark ? 'light' : 'dark';

    applyTheme(newTheme);
    // Зберігаємо вибір у localStorage для довготривалої пам'яті
    localStorage.setItem(THEME_STORAGE_KEY, newTheme);
  });
}

initTheme();

// Безпечне зчитування кошика з localStorage із захистом від пошкодженого JSON
function loadCartFromStorage() {
  const rawData = localStorage.getItem(CART_STORAGE_KEY);
  if (!rawData) {
    return []; // якщо сховище порожнє — повертаємо чистий масив
  }

  try {
    const parsedCart = JSON.parse(rawData);
    // Переконуємося, що в сховищі дійсно зберігся масив, а не довільний об'єкт чи примітив
    if (Array.isArray(parsedCart)) {
      return parsedCart;
    }
    return [];
  } catch (error) {
    console.error('Помилка парсингу кошика з localStorage:', error);
    // У разі пошкодження формату безпечно очищаємо некоректний запис
    localStorage.removeItem(CART_STORAGE_KEY);
    return [];
  }
}

// Серіалізація та запис актуального масиву cart у сховище
function saveCartToStorage() {
  try {
    const serializedData = JSON.stringify(cart);
    localStorage.setItem(CART_STORAGE_KEY, serializedData);
  } catch (error) {
    console.error('Помилка збереження кошика у Web Storage:', error);
  }
}

// 1. Завантаження масиву ID улюблених товарів
function loadFavoritesFromStorage() {
  try {
    const rawData = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return rawData ? JSON.parse(rawData) : [];
  } catch (error) {
    console.error('Помилка завантаження Favorites:', error);
    return [];
  }
}

// Збереження масиву ID у сховище
function saveFavoritesToStorage() {
  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteProductIds));
}

let globalStoreProducts = [];
let cart = loadCartFromStorage(); // кошик береться зі сховища
let favoriteProductIds = loadFavoritesFromStorage(); // улюблені беруться зі сховища

const productsContainer = document.getElementById('product-container');
const favoritesZone = document.getElementById('favoritesZone');

const cartButton = document.querySelector('.btn-cart');
const cartOverlay = document.getElementById('cartOverlay');
const closeBtn = document.getElementById('closeCartBtn');
const cartTotalSum = document.getElementById('cartTotalSum');
const orderForm = document.getElementById('checkoutOrderForm');

const cartItemsContainer = document.getElementById('cartItemsContainer');

// Запасний список товарів на випадок, якщо API не відповідає
const FALLBACK_PRODUCTS = [
  { id: 1, title: 'Laptop ProBook 15', price: 799.99, category: 'electronics', image: 'https://via.placeholder.com/200', rating: { rate: 4.8, count: 42 } },
  { id: 2, title: 'Wireless ANC Headphones', price: 149.50, category: 'electronics', image: 'https://via.placeholder.com/200', rating: { rate: 4.6, count: 85 } },
  { id: 3, title: 'Mechanical RGB Keyboard', price: 89.00, category: 'electronics', image: 'https://via.placeholder.com/200', rating: { rate: 4.9, count: 64 } },
  { id: 4, title: 'Laptop Backpack', price: 45.00, category: 'accessories', image: 'https://via.placeholder.com/200', rating: { rate: 4.5, count: 30 } }
];

async function fetchProducts() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    // Надсилаємо мережевий GET-запит із таймаутом 5 секунд
    const response = await fetch('https://fakestoreapi.com/products', { signal: controller.signal });
    clearTimeout(timeoutId);

    // Перевіряємо чи статус відповіді ОК (200-299)
    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    // Розпаковуємо тіло відповіді з JSON у звичайний масив JavaScript
    const realProducts = await response.json();

    // Повертаємо масив, щоб ним міг скористатися initShop()
    return realProducts;
  } catch (error) {
    clearTimeout(timeoutId);
    console.warn('Error loading products, використовуються локальні товари:', error.message);
    return FALLBACK_PRODUCTS;
  }
}

function renderProducts(products) {
  if (products.length === 0) {
    productsContainer.innerHTML = `<p>Nothing found</p>`;
    return;
  }

  productsContainer.innerHTML = products.map((product, index) => `
    <article class="product-card" draggable="true" data-id="${product.id}" data-aos="fade-up" data-aos-delay="${index * 50}">
      <img src="${product.image}" alt="${product.title}" draggable="false">
      <h3>${product.title}</h3>
      <p class="author">Category: ${product.category}</p>
      <p class="rating">${Number.isFinite(product.rating?.rate)
        ? `★ ${product.rating.rate.toFixed(1)} (${product.rating.count ?? 0} reviews)`
        : 'No customer rating'}</p>
      <p class="price">$${product.price.toFixed(2)}</p>
      <button class="btn btn-buy" data-id="${product.id}">Buy</button>
    </article>
  `).join('');

  // Повторна ініціалізація іконок Lucide та позицій AOS після оновлення DOM
  refreshIcons();
  refreshScrollAnimations();
}

productsContainer.addEventListener('dragstart', (event) => {
  if (event.target.classList.contains('product-card')) {
    // Зберігаємо ID товару, який ми почали тягнути в спеціальний "буфер обміну" Drag-and-Drop
    event.dataTransfer.setData('text/plain', event.target.dataset.id);
    event.target.classList.add('dragging'); // Додаємо CSS-клас для напівпрозорості
  }
});

productsContainer.addEventListener('dragend', (event) => {
  if (event.target.classList.contains('product-card')) {
    // Прибираємо клас напівпрозорості після завершення перетягування
    event.target.classList.remove('dragging');
  }
});

// Функція візуального відображення зони улюбленого
function renderFavoritesZone() {
  if (!favoritesZone) return;

  if (favoriteProductIds.length === 0) {
    favoritesZone.innerHTML = `
      <i data-lucide="heart" class="ui-icon"></i>
      <p class="empty-fav">Drag products here to add to Favorites</p>
    `;
    refreshIcons();
    return;
  }

  // Знаходимо повні об'єкти товарів із завантаженого каталогу
  const favoriteItems = globalStoreProducts.filter(product => favoriteProductIds.includes(product.id));

  favoritesZone.innerHTML = `
    <h4>Favorite products (${favoriteItems.length}):</h4>
    <div class="fav-chips" style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px;">
      ${favoriteItems.map(item => `
        <span class="fav-chip" style="background: var(--bg-primary); border: 1px solid var(--border-color); padding: 4px 10px; border-radius: 20px; font-size: 13px; display: inline-flex; align-items: center; gap: 6px;">
          ${item.title.substring(0, 18)}...
          <button class="btn-remove-fav" data-id="${item.id}" style="border:none; background:none; cursor:pointer; color:red;">×</button>
        </span>
      `).join('')}
    </div>
  `;
  refreshIcons();
}

if (favoritesZone) {
  // Дозвіл на кидання
  favoritesZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    favoritesZone.classList.add('drag-over'); // Підсвічуємо зону, коли над нею тягнуть товар
  });

  // Коли курсор залишає зону - прибираємо підсвітку
  favoritesZone.addEventListener('dragleave', () => {
    favoritesZone.classList.remove('drag-over');
  });

  // Відпускання мишки, обробка кидання
  favoritesZone.addEventListener('drop', (event) => {
    event.preventDefault();
    favoritesZone.classList.remove('drag-over');
    const productId = Number(event.dataTransfer.getData('text/plain'));

    if (productId && !favoriteProductIds.includes(productId)) {
      favoriteProductIds.push(productId);
      saveFavoritesToStorage();
      renderFavoritesZone();
      showToast(' Product added to «Favorites»', 'info');
    }
  });

  // Видалення товару з улюбленого за кліком на хрестик (делегування)
  favoritesZone.addEventListener('click', (event) => {
    if (event.target.classList.contains('btn-remove-fav')) {
      const idToRemove = Number(event.target.dataset.id);
      favoriteProductIds = favoriteProductIds.filter(id => id !== idToRemove);
      saveFavoritesToStorage();
      renderFavoritesZone();
    }
  });
}

productsContainer.addEventListener('click', (event) => {
  if (event.target.classList.contains('btn-buy')) {
    addToCart(event.target.dataset.id);
  }
});

// інтерактивна кнопка «Додати в кошик» у слайдері Swiper
const promoSwiperEl = document.getElementById('promoSwiper');
if (promoSwiperEl) {
  promoSwiperEl.addEventListener('click', (event) => {
    const buyBtn = event.target.closest('.promo-buy-btn');
    if (!buyBtn) return;

    const productId = Number(buyBtn.dataset.productId);
    const product = globalStoreProducts.find(item => item.id === productId);

    if (!product) {
      showToast(' Product is still loading, please try again in a second', 'info');
      return;
    }

    addToCart(productId);
  });
}

// Додавання товару до кошика
function addToCart(productId) {
  const product = globalStoreProducts.find(item => item.id === Number(productId));
  if (!product) return;

  const exists = cart.some(item => item.id === product.id);
  cart = exists
    ? updateCartQuantityImmutable(cart, product.id, 1)
    : [...cart, sanitizeProductForCart(product)];

  saveCartToStorage();
  updateUI();
  showToast(`«${product.title.slice(0, 28)}...» додано до кошика`, 'success');
}

// Оновлення функції зміни кількості
function changeCartQuantity(productId, delta) {
  cart = updateCartQuantityImmutable(cart, Number(productId), delta);
  saveCartToStorage();
  updateUI();
}

// Повне очищення кошика
function clearCart() {
  cart = [];
  localStorage.removeItem(CART_STORAGE_KEY);
  updateUI();
}

function calculateTotal() {
  return cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  ); // підрахунок суми
}

function updateCartSummary() {
  const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotalSum = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const cartCounter = document.querySelector('.cart-counter');
  const cartBadge = document.getElementById('cartCountBadge');
  const headerBadge = document.getElementById('headerCartBadge');
  const cartPriceElement = document.getElementById('cartTotalPrice');

  if (cartCounter) cartCounter.textContent = totalItems;
  if (cartBadge) cartBadge.textContent = totalItems;
  if (headerBadge) headerBadge.textContent = totalItems;
  if (cartPriceElement) cartPriceElement.textContent = `${subtotalSum.toFixed(2)} $`;
  if (cartTotalSum) cartTotalSum.textContent = subtotalSum.toFixed(2);

  return subtotalSum;
}

function updateUI() {
  updateCartSummary();
  renderCartItems(); // Оновлюємо список товарів у кошику
}

function renderCartItems() {
  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `<p class="cart-empty">Cart is empty</p>`;
    cartTotalSum.textContent = calculateTotal().toFixed(2);
    return;
  }

  cartItemsContainer.innerHTML = ''; // Очищаємо контейнер перед рендером

  cart.forEach((item) => {
    const cartItem = document.createElement('div');
    cartItem.classList.add('cart-item');
    cartItem.innerHTML = `
      <img src="${item.image}" alt="${item.title}" width="60" height="60">
      <p>${item.title} — $${item.price.toFixed(2)} × ${item.quantity}</p>
      <div class="cart-item-controls">
        <button class="qty-btn" type="button" data-action="decrease" data-id="${item.id}" aria-label="Decrease quantity: ${item.title}">−</button>
        <span>${item.quantity}</span>
        <button class="qty-btn" type="button" data-action="increase" data-id="${item.id}" aria-label="Increase quantity: ${item.title}">+</button>
      </div>
      <p>$${(item.price * item.quantity).toFixed(2)}</p>
    `;
    cartItemsContainer.appendChild(cartItem);
  });

  cartTotalSum.textContent = calculateTotal().toFixed(2); // Оновлюємо загальну суму
  refreshIcons();
}

cartItemsContainer.addEventListener('click', (event) => {
  const button = event.target.closest('.qty-btn');

  if (!button) {
    return;
  }

  const productId = Number(button.dataset.id);

  if (button.dataset.action === 'increase') {
    changeCartQuantity(productId, +1);
  } else if (button.dataset.action === 'decrease') {
    changeCartQuantity(productId, -1);
  }
});

// Функція відкриття
function openCartModal() {
  cartOverlay.classList.remove('hidden');
  renderCartItems(); // Оновлення списку
  restoreOrderFormDraft();
}

// Функція закриття
function closeCartModal() {
  cartOverlay.classList.add('hidden');
}

// Вішання слухачів
cartButton.addEventListener('click', openCartModal);
closeBtn.addEventListener('click', closeCartModal);

// Закриття кліком по темному фону (оверлею) повз вікно
cartOverlay.addEventListener('click', (event) => {
  if (event.target === cartOverlay) {
    closeCartModal();
  }
});

// 1. Функція збереження поточного стану полів форми у sessionStorage
function saveOrderFormDraft() {
  if (!orderForm) return;

  const draftData = {
    clientName: document.getElementById('clientName')?.value || '',
    clientPhone: document.getElementById('clientPhone')?.value || '',
    clientEmail: document.getElementById('clientEmail')?.value || '',
    orderPromo: document.getElementById('orderPromo')?.value || ''
  };

  sessionStorage.setItem(DRAFT_ORDER_KEY, JSON.stringify(draftData));
}

// 2. Функція відновлення полів форми з sessionStorage при відкритті
function restoreOrderFormDraft() {
  const rawDraft = sessionStorage.getItem(DRAFT_ORDER_KEY);
  if (!rawDraft || !orderForm) return;

  try {
    const draft = JSON.parse(rawDraft);

    if (draft.clientName) document.getElementById('clientName').value = draft.clientName;
    if (draft.clientPhone) document.getElementById('clientPhone').value = draft.clientPhone;
    if (draft.clientEmail) document.getElementById('clientEmail').value = draft.clientEmail;
    if (draft.orderPromo) document.getElementById('orderPromo').value = draft.orderPromo;
  } catch (error) {
    console.error('Помилка відновлення чернетки замовлення:', error);
  }
}

// 3. Відстеження введення даних користувачем у формі (подія input з делегуванням)
if (orderForm) {
  orderForm.addEventListener('input', () => {
    // Автоматично записуємо кожну зміну в sessionStorage
    saveOrderFormDraft();
  });
}

// Слухач синхронізації між паралельними вкладками одного браузера
window.addEventListener('storage', (event) => {
  // 1. Якщо змінився стан кошика в іншій вкладці:
  if (event.key === CART_STORAGE_KEY) {
    console.log(' Cart has been updated in another tab!');
    // Перечитуємо масив кошика з оновленого localStorage
    cart = loadCartFromStorage();
    updateUI();
  }

  // 2. Якщо користувач перемкнув тему в сусідній вкладці:
  if (event.key === THEME_STORAGE_KEY) {
    applyTheme(event.newValue || 'light');
  }

  // 3. Якщо змінився список "Улюблене":
  if (event.key === FAVORITES_STORAGE_KEY) {
    favoriteProductIds = loadFavoritesFromStorage();
    renderFavoritesZone();
  }
});

// Значення за замовчуванням. Object.freeze() захищає їх від випадкової мутації
const CATALOG_DEFAULTS = Object.freeze({
  q: '',            // пошуковий запит
  category: 'all',  // категорія товару
  sort: 'default',  // критерій сортування
  minPrice: null,   // мінімальна ціна
  maxPrice: null,   // максимальна ціна
  perPage: 6,       // товарів на сторінці
  page: 1           // номер сторінки пагінації
});

// Білі списки (Allowlist) допустимих значень
const ALLOWED_SORTS = ['default', 'price_asc', 'price_desc', 'title_asc', 'rating_desc'];
const ALLOWED_PAGE_SIZES = [4, 6, 8, 12];

// Максимальна довжина пошукового запиту
const MAX_QUERY_LENGTH = 50;

// Поточний стан каталогу
let catalogState = { ...CATALOG_DEFAULTS };

// Посилання на елементи панелі керування
const searchInput = document.getElementById('searchInput');
const categorySelect = document.getElementById('categorySelect');
const sortSelect = document.getElementById('sortSelect');
const perPageSelect = document.getElementById('perPageSelect');
const minPriceInput = document.getElementById('minPriceInput');
const maxPriceInput = document.getElementById('maxPriceInput');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const shareLinkBtn = document.getElementById('shareLinkBtn');
const paginationContainer = document.getElementById('pagination');
const catalogInfo = document.getElementById('catalogInfo');

// Читання та перевірка ціни з URL
function readPriceParam(params, name) {
  const rawValue = params.get(name);
  if (rawValue === null || rawValue.trim() === '') return null;

  const value = Number(rawValue);
  return Number.isNaN(value) || !Number.isFinite(value) || value < 0
    ? null
    : value;
}

// Читає стан каталогу з поточного URL та валідує кожен параметр
function readStateFromURL() {
  const params = new URLSearchParams(window.location.search);

  // Пошуковий запит: обрізаємо пробіли та довжину
  const q = (params.get('q') || '').trim().slice(0, MAX_QUERY_LENGTH);

  // Категорія: остаточна перевірка виконується після завантаження товарів
  const category = params.get('category') || CATALOG_DEFAULTS.category;

  // Сортування: дозволені лише значення з білого списку
  const rawSort = params.get('sort');
  const sort = ALLOWED_SORTS.includes(rawSort) ? rawSort : CATALOG_DEFAULTS.sort;

  // Сторінка: лише ціле додатне число, інакше — 1
  const rawPage = Number.parseInt(params.get('page'), 10);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : CATALOG_DEFAULTS.page;

  const rawPerPage = Number(params.get('perPage'));
  const perPage = ALLOWED_PAGE_SIZES.includes(rawPerPage)
    ? rawPerPage
    : CATALOG_DEFAULTS.perPage;

  const minPrice = readPriceParam(params, 'minPrice');
  const maxPrice = readPriceParam(params, 'maxPrice');

  return { q, category, sort, minPrice, maxPrice, perPage, page };
}

// Повертає масив унікальних категорій
function getAvailableCategories(products) {
  return [...new Set(products.map(product => product.category))];
}

// Перевіряє, чи існує категорія з URL у реальному каталозі
function validateCategory(category) {
  const categories = getAvailableCategories(globalStoreProducts);
  return categories.includes(category) ? category : CATALOG_DEFAULTS.category;
}

// Формує об'єкт URL на основі поточного стану каталогу
function buildCatalogURL(state) {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();

  // Записуємо лише параметри, що відрізняються від значень за замовчуванням
  if (state.q) params.set('q', state.q);
  if (state.category !== CATALOG_DEFAULTS.category) params.set('category', state.category);
  if (state.sort !== CATALOG_DEFAULTS.sort) params.set('sort', state.sort);
  if (state.minPrice !== null) params.set('minPrice', String(state.minPrice));
  if (state.maxPrice !== null) params.set('maxPrice', String(state.maxPrice));
  if (state.perPage !== CATALOG_DEFAULTS.perPage) params.set('perPage', String(state.perPage));
  if (state.page !== CATALOG_DEFAULTS.page) params.set('page', String(state.page));

  url.search = params.toString();
  return url;
}

// Синхронізує адресний рядок зі станом каталогу
// mode: 'push' — новий запис в історії, 'replace' — заміна поточного запису
function syncURL(mode = 'push') {
  const newURL = buildCatalogURL(catalogState);

  // Якщо адреса не змінилася — не створюємо дублікат запису в історії
  if (newURL.href === window.location.href) return;

  // Передаємо копію стану як history.state
  const stateSnapshot = { ...catalogState };

  if (mode === 'replace') {
    history.replaceState(stateSnapshot, '', newURL);
  } else {
    history.pushState(stateSnapshot, '', newURL);
  }
}

// Етап 1. Фільтрація
function filterProducts(products, { q, category, minPrice, maxPrice }) {
  const normalizedQuery = q.toLowerCase();

  return products.filter(product => {
    const matchesQuery = product.title.toLowerCase().includes(normalizedQuery);
    const matchesCategory = category === 'all' || product.category === category;
    const matchesMinPrice = minPrice === null || product.price >= minPrice;
    const matchesMaxPrice = maxPrice === null || product.price <= maxPrice;
    return matchesQuery && matchesCategory && matchesMinPrice && matchesMaxPrice;
  });
}

// Етап 2. Сортування (працюємо з копією, бо sort() мутує масив!)
function sortProducts(products, sort) {
  const sorted = [...products];

  switch (sort) {
    case 'price_asc':
      return sorted.sort((a, b) => a.price - b.price);
    case 'price_desc':
      return sorted.sort((a, b) => b.price - a.price);
    case 'title_asc':
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case 'rating_desc':
      return sorted.sort((a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0));
    default:
      return sorted;
  }
}

// Етап 3. Пагінація
function paginateProducts(products, page, perPage) {
  const totalItems = products.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

  // Обмежуємо номер сторінки діапазоном [1; totalPages]
  const currentPage = Math.min(Math.max(page, 1), totalPages);

  const startIndex = (currentPage - 1) * perPage;
  const endIndex = startIndex + perPage;

  return {
    items: products.slice(startIndex, endIndex),
    totalItems,
    totalPages,
    currentPage,
    startIndex
  };
}

// Головна функція: стан → конвеєр → DOM → URL
function updateCatalog(historyMode = null) {
  const filtered = filterProducts(globalStoreProducts, catalogState);
  const sorted = sortProducts(filtered, catalogState.sort);
  const { items, totalItems, totalPages, currentPage, startIndex } =
    paginateProducts(sorted, catalogState.page, catalogState.perPage);

  // Неіснуюча сторінка в URL (наприклад, ?page=99) — виправляємо стан
  if (currentPage !== catalogState.page) {
    catalogState.page = currentPage;
    historyMode = historyMode || 'replace';
  }

  renderProducts(items);
  renderPagination(currentPage, totalPages);
  renderCatalogInfo(totalItems, startIndex, items.length);

  if (historyMode) {
    syncURL(historyMode);
  }
}

// Інформаційний рядок над каталогом
function renderCatalogInfo(totalItems, startIndex, shownCount) {
  if (!catalogInfo) return;

  if (totalItems === 0) {
    // textContent замість innerHTML — захист від XSS
    catalogInfo.textContent = catalogState.q
      ? `Nothing found for «${catalogState.q}»`
      : 'No products match these filters';
    return;
  }

  const from = startIndex + 1;
  const to = startIndex + shownCount;
  catalogInfo.textContent = `Showing ${from}–${to} of ${totalItems} products`;
}

// Генерація кнопок пагінації
function renderPagination(currentPage, totalPages) {
  if (!paginationContainer) return;

  // Якщо сторінка одна — пагінація не потрібна
  if (totalPages <= 1) {
    paginationContainer.innerHTML = '';
    return;
  }

  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1);

  paginationContainer.innerHTML = `
    <button class="page-btn" data-page="${currentPage - 1}"
      ${currentPage === 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>

    ${pageNumbers.map(number => `
      <button class="page-btn ${number === currentPage ? 'is-active' : ''}"
        data-page="${number}"
        ${number === currentPage ? 'aria-current="page"' : ''}>${number}</button>
    `).join('')}

    <button class="page-btn" data-page="${currentPage + 1}"
      ${currentPage === totalPages ? 'disabled' : ''} aria-label="Next page">›</button>
  `;
}

// Перехід на іншу сторінку — новий запис в історії
function navigateToPage(targetPage) {
  if (targetPage === catalogState.page) return;

  catalogState.page = targetPage;
  updateCatalog('push');

  document.querySelector('.catalog-toolbar')?.scrollIntoView({ behavior: 'smooth' });
}

// Делегування подій для пагінації
if (paginationContainer) {
  paginationContainer.addEventListener('click', (event) => {
    const button = event.target.closest('.page-btn');
    if (!button || button.disabled) return;

    navigateToPage(Number(button.dataset.page));
  });
}

// Затримка виклику (debounce)
function debounce(callback, delay = 300) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => callback(...args), delay);
  };
}

// Перенесення значень стану в елементи керування
function applyStateToControls() {
  if (searchInput) searchInput.value = catalogState.q;
  if (categorySelect) categorySelect.value = catalogState.category;
  if (minPriceInput) minPriceInput.value = catalogState.minPrice ?? '';
  if (maxPriceInput) maxPriceInput.value = catalogState.maxPrice ?? '';
  if (sortSelect) sortSelect.value = catalogState.sort;
  if (perPageSelect) perPageSelect.value = String(catalogState.perPage);
}

// 1. Живий пошук: replaceState
if (searchInput) {
  const handleSearch = debounce((value) => {
    catalogState.q = value.trim().slice(0, MAX_QUERY_LENGTH);
    catalogState.page = 1;
    updateCatalog('replace');
  }, 300);

  searchInput.addEventListener('input', (event) => handleSearch(event.target.value));
}

// 2. Категорія: pushState
if (categorySelect) {
  categorySelect.addEventListener('change', (event) => {
    catalogState.category = event.target.value;
    catalogState.page = 1;
    updateCatalog('push');
  });
}

// 3. Сортування: pushState
if (sortSelect) {
  sortSelect.addEventListener('change', (event) => {
    catalogState.sort = event.target.value;
    catalogState.page = 1;
    updateCatalog('push');
  });
}

// 4. Кількість товарів на сторінці
if (perPageSelect) {
  perPageSelect.addEventListener('change', (event) => {
    catalogState.perPage = Number(event.target.value);
    catalogState.page = 1;
    updateCatalog('push');
  });
}

// 5. Діапазон ціни
function handlePriceChange() {
  const params = new URLSearchParams({
    minPrice: minPriceInput.value,
    maxPrice: maxPriceInput.value
  });
  catalogState.minPrice = readPriceParam(params, 'minPrice');
  catalogState.maxPrice = readPriceParam(params, 'maxPrice');
  catalogState.page = 1;
  applyStateToControls();
  updateCatalog('push');
}

if (minPriceInput) minPriceInput.addEventListener('change', handlePriceChange);
if (maxPriceInput) maxPriceInput.addEventListener('change', handlePriceChange);

// 6. Скидання всіх фільтрів
if (resetFiltersBtn) {
  resetFiltersBtn.addEventListener('click', () => {
    catalogState = { ...CATALOG_DEFAULTS };
    applyStateToControls();
    updateCatalog('push');
    showToast('Фільтри скинуто', 'info');
  });
}

// Кнопки браузера «Назад / Вперед»
window.addEventListener('popstate', (event) => {
  console.log('popstate → history.state:', event.state);

  catalogState = readStateFromURL();
  catalogState.category = validateCategory(catalogState.category);

  applyStateToControls();
  updateCatalog(); // БЕЗ аргументу: в історію нічого не записуємо
});

// Перемикання сторінок стрілками клавіатури
document.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  const activeElement = document.activeElement;
  if (activeElement?.matches('input, textarea, select, [contenteditable="true"]')
      || activeElement?.isContentEditable) {
    return;
  }

  const targetPage = catalogState.page + (event.key === 'ArrowRight' ? 1 : -1);
  const filtered = filterProducts(globalStoreProducts, catalogState);
  const totalPages = Math.max(1, Math.ceil(filtered.length / catalogState.perPage));
  if (targetPage < 1 || targetPage > totalPages) return;

  event.preventDefault();
  navigateToPage(targetPage);
});

// Кнопка «Поділитися посиланням»
if (shareLinkBtn) {
  shareLinkBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Link copied', 'info');
    } catch (error) {
      console.error(' Failed to copy link:', error);
      window.prompt('Copy the link manually:', window.location.href);
    }
  });
}

// Заповнення списку категорій
function populateCategorySelect(products) {
  if (!categorySelect) return;

  categorySelect.innerHTML = '<option value="all">All categories</option>';

  getAvailableCategories(products).forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category.charAt(0).toUpperCase() + category.slice(1);
    categorySelect.append(option);
  });
}

async function initShop() {
  const loader = document.getElementById('loader');

  loader.classList.remove('hidden');
  productsContainer.innerHTML = '';

  try {
    globalStoreProducts = await fetchProducts();
    loader.classList.add('hidden');

    // 1. Список категорій з реальних даних
    populateCategorySelect(globalStoreProducts);

    // 2. Відновлення стану з адресного рядка
    catalogState = readStateFromURL();
    catalogState.category = validateCategory(catalogState.category);

    // 3. Перенесення стану в поля фільтрів
    applyStateToControls();

    // 4. Рендеринг; 'replace' виправить некоректні параметри в URL
    updateCatalog('replace');

    renderFavoritesZone();
    updateCartSummary();
  } catch (error) {
    loader.classList.add('hidden');
    productsContainer.innerHTML = `<p class="error">Error: ${error.message}</p>`;
  }
}

// Інтеграція сервісу замовлення
const orderService = new OrderProcessingService();
const dtoPreviewOutput = document.getElementById('dtoPreviewOutput');

if (orderForm) {
  orderForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const formData = Object.fromEntries(new FormData(orderForm).entries());

    try {
      const orderDTO = orderService.buildOrderDTO(formData, cart);
      const requestConfig = orderService.prepareRequestPayload(orderDTO);
      const formattedJson = JSON.stringify(orderDTO, null, 2);

      console.log('LR #18 — Frozen DTO:', orderDTO);
      console.log('LR #18 — Payload for fetch():', requestConfig);

      if (dtoPreviewOutput) {
        dtoPreviewOutput.textContent = formattedJson;
      }

      const mockServerResponse = {
        success: true,
        status: 201,
        data: {
          order_id: `ORD-${Date.now()}`,
          created_at: new Date().toISOString()
        }
      };

      const result = orderService.parseServerResponse(mockServerResponse);

      if (result.success) {
        showToast(result.confirmationMessage, 'success');
        sessionStorage.removeItem(DRAFT_ORDER_KEY);
        clearCart();
        orderForm.reset();
      } else {
        showToast(result.error, 'error');
      }
    } catch (error) {
      console.error('Error preparing order:', error.message);
      showToast(error.message, 'error');
    }
  });
}

// Імутабельне оновлення кошика
// Оновлення кількості товару без мутації існуючих об'єктів у масиві cart
function updateCartQuantityImmutable(currentCart, productId, delta) {
  return currentCart
    .map((item) => {
      if (item.id !== productId) {
        return item;
      }
      return {
        ...item,
        quantity: item.quantity + delta
      };
    })
    .filter((item) => item.quantity > 0);
}

// кнопка копіювання JSON DTO зі сповіщенням Toastify
const copyDtoBtn = document.getElementById('copyDtoBtn');

if (copyDtoBtn) {
  copyDtoBtn.addEventListener('click', async () => {
    const text = dtoPreviewOutput?.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      showToast('DTO copied to clipboard', 'info');
    } catch (error) {
      console.error('Failed to copy DTO:', error);
      showToast('Failed to copy DTO', 'error');
      window.prompt('Copy manually:', text);
    }
  });
}

// : старт плагінів та магазину після завантаження DOM =====================
document.addEventListener('DOMContentLoaded', () => {
  initPromoSlider();
  initScrollAnimations();
  refreshIcons();
  renderFavoritesZone();
  initShop();
});