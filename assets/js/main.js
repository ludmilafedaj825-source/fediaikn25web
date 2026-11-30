const THEME_STORAGE_KEY = 'techshop_theme';
const CART_STORAGE_KEY = 'techshop_cart';
const FAVORITES_STORAGE_KEY = 'techshop_favorites';
const DRAFT_ORDER_KEY = 'techshop_order_draft';

const themeToggleBtn = document.getElementById('themeToggleBtn');

// Функція встановлення та синхронізації теми
function applyTheme(themeName) {
  const themeIcon = themeToggleBtn?.querySelector('.theme-icon');
  const themeText = themeToggleBtn?.querySelector('.theme-text');

  if (themeName === 'dark') {
    document.body.classList.add('dark-theme');
    if (themeIcon) themeIcon.textContent = '☀️';
    if (themeText) themeText.textContent = 'Light Theme';
  } else {
    document.body.classList.remove('dark-theme');
    if (themeIcon) themeIcon.textContent = '🌙';
    if (themeText) themeText.textContent = 'Dark Theme';
  }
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
    console.error('Problem with localStorage:', error);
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
    console.error('Problem with localStorage:', error);
  }
}

// 1. Завантаження масиву ID улюблених товарів
function loadFavoritesFromStorage() {
  try {
    const rawData = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return rawData ? JSON.parse(rawData) : [];
  } catch (error) {
    console.error('Problem with localStorage:', error);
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


const productsContainer = document.getElementById("product-container");
const favoritesZone = document.getElementById('favoritesZone');

const cartButton = document.querySelector(".btn-cart");
const cartOverlay = document.getElementById("cartOverlay");
const closeBtn = document.getElementById("closeCartBtn");
const cartTotalSum = document.getElementById("cartTotalSum");
const orderForm = document.getElementById('checkoutOrderForm');

const cartItemsContainer = document.getElementById("cartItemsContainer");

// Значення за замовчуванням. Object.freeze() захищає їх від випадкової мутації
const CATALOG_DEFAULTS = Object.freeze({
  q: '',            // пошуковий запит
  category: 'all',  // категорія товару
  sort: 'default',  // критерій сортування
  minPrice: null,
  maxPrice: null,
  perPage: 6,       // кількість товарів на сторінці
  page: 1           // номер сторінки пагінації
});

// Білий список (Allowlist) допустимих значень сортування
const ALLOWED_SORTS = ['default', 'price_asc', 'price_desc', 'title_asc', 'rating_desc'];

const ALLOWED_PAGE_SIZES = [4, 6, 8, 12];

// Максимальна довжина пошукового запиту (захист від надто довгих URL)
const MAX_QUERY_LENGTH = 50;

// Поточний стан каталогу: створюємо поверхневу копію дефолтів через spread
let catalogState = { ...CATALOG_DEFAULTS };

// Посилання на елементи панелі керування
const categorySelect = document.getElementById('categorySelect');
const minPriceInput = document.getElementById('minPriceInput');
const maxPriceInput = document.getElementById('maxPriceInput');
const sortSelect = document.getElementById('sortSelect');
const perPageSelect = document.getElementById('perPageSelect');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const shareLinkBtn = document.getElementById('shareLinkBtn');
const paginationContainer = document.getElementById('pagination');
const catalogInfo = document.getElementById('catalogInfo');
const searchInput = document.getElementById('searchInput');

// Читає стан каталогу з поточного URL та валідує кожен параметр
function readStateFromURL() {
  const params = new URLSearchParams(window.location.search);

  //  Пошуковий запит: обрізаємо пробіли та довжину
  const q = (params.get('q') || '').trim().slice(0, MAX_QUERY_LENGTH);

  // Категорія: остаточна перевірка виконується після завантаження товарів
  const category = params.get('category') || CATALOG_DEFAULTS.category;

  // Сортування: дозволені лише значення з білого списку
  const rawSort = params.get('sort');
  const sort = ALLOWED_SORTS.includes(rawSort) ? rawSort : CATALOG_DEFAULTS.sort;

  //Сторінка: лише ціле додатне число, інакше — 1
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

function readPriceParam(params, name) {
  const rawValue = params.get(name);
  if (rawValue === null || rawValue.trim() === '') return null;

  const value = Number(rawValue);
  return Number.isNaN(value) || !Number.isFinite(value) || value < 0
    ? null
    : value;
}

// Повертає масив унікальних категорій із завантажених товарів
function getAvailableCategories(products) {
  // Set автоматично прибирає дублікати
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

  // Записуємо лише ті параметри, що відрізняються від значень за замовчуванням
  if (state.q) params.set('q', state.q);
  if (state.category !== CATALOG_DEFAULTS.category) params.set('category', state.category);
  if (state.sort !== CATALOG_DEFAULTS.sort) params.set('sort', state.sort);
  if (state.minPrice !== null) params.set('minPrice', String(state.minPrice));
  if (state.maxPrice !== null) params.set('maxPrice', String(state.maxPrice));
  if (state.perPage !== CATALOG_DEFAULTS.perPage) params.set('perPage', String(state.perPage));
  if (state.page !== CATALOG_DEFAULTS.page) params.set('page', String(state.page));

  // URLSearchParams автоматично кодує пробіли, апострофи та кирилицю
  url.search = params.toString();
  return url;
}

// Синхронізує адресний рядок зі станом каталогу
// mode: 'push' — новий запис в історії, 'replace' — заміна поточного запису
function syncURL(mode = 'push') {
  const newURL = buildCatalogURL(catalogState);

  // Якщо адреса не змінилася — не створюємо дублікат запису в історії
  if (newURL.href === window.location.href) return;

  // Передаємо копію стану як history.state (знадобиться для налагодження)
  const stateSnapshot = { ...catalogState };

  if (mode === 'replace') {
    history.replaceState(stateSnapshot, '', newURL);
  } else {
    history.pushState(stateSnapshot, '', newURL);
  }
}

// Етап 1. Фільтрація за пошуковим запитом та категорією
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

// Етап 2. Сортування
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
      // Опціональний ланцюжок ?. захищає від товарів без рейтингу
      return sorted.sort((a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0));
    default:
      return sorted; // порядок, у якому товари прийшли з сервера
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

  // Якщо в URL була неіснуюча сторінка (наприклад, ?page=99) — виправляємо стан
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
    // textContent замість innerHTML: запит із URL не буде виконано як HTML-код (захист від XSS)
    catalogInfo.textContent = catalogState.q
      ? `In the search for «${catalogState.q}» nothing was found`
      : 'There are no products in this category yet';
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

  // Масив номерів [1, 2, ..., totalPages]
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

//Делагування подій для пагінації: клік на кнопки пагінації
if (paginationContainer) {
  paginationContainer.addEventListener('click', (event) => {
    const button = event.target.closest('.page-btn');
    if (!button || button.disabled) return;

    navigateToPage(Number(button.dataset.page));
  });
}

function navigateToPage(targetPage) {
  const filtered = filterProducts(globalStoreProducts, catalogState);
  const totalPages = Math.max(1, Math.ceil(filtered.length / catalogState.perPage));
  if (targetPage < 1 || targetPage > totalPages || targetPage === catalogState.page) return;

  catalogState.page = targetPage;
  updateCatalog('push');
  document.querySelector('.catalog-toolbar')?.scrollIntoView({ behavior: 'smooth' });
}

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

// Універсальна функція затримки виклику (debounce)
function debounce(callback, delay = 300) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => callback(...args), delay);
  };
}

// Перенесення значень стану в елементи керування (потрібно при старті та popstate)
function applyStateToControls() {
  if (searchInput) searchInput.value = catalogState.q;
  if (categorySelect) categorySelect.value = catalogState.category;
  if (minPriceInput) minPriceInput.value = catalogState.minPrice ?? '';
  if (maxPriceInput) maxPriceInput.value = catalogState.maxPrice ?? '';
  if (sortSelect) sortSelect.value = catalogState.sort;
  if (perPageSelect) perPageSelect.value = String(catalogState.perPage);
}

// 1. Живий пошук: replaceState, щоб не засмічувати історію
if (searchInput) {
  const handleSearch = debounce((value) => {
    catalogState.q = value.trim().slice(0, MAX_QUERY_LENGTH);
    catalogState.page = 1; // новий запит — завжди з першої сторінки
    updateCatalog('replace');
  }, 300);

  searchInput.addEventListener('input', (event) => handleSearch(event.target.value));
}

// 2. Категорія: pushState
if (categorySelect) {
  categorySelect.addEventListener('change', (event) => {
    catalogState.category = event.target.value;
    catalogState.page = 1; // інакше можна опинитися на неіснуючій сторінці нової вибірки
    updateCatalog('push');
  });
}

function handlePriceFilterChange() {
  const minPrice = readPriceInput(minPriceInput);
  const maxPrice = readPriceInput(maxPriceInput);
  if (minPrice === undefined || maxPrice === undefined) return;

  catalogState.minPrice = minPrice;
  catalogState.maxPrice = maxPrice;
  catalogState.page = 1;
  updateCatalog('push');
}

function readPriceInput(input) {
  if (!input) return null;

  const rawValue = input.value.trim();
  input.setCustomValidity('');
  if (rawValue === '') return null;

  const value = Number(rawValue);
  if (Number.isNaN(value) || !Number.isFinite(value) || value < 0) {
    input.setCustomValidity('Enter a valid non-negative price.');
    input.reportValidity();
    return undefined;
  }

  return value;
}

if (minPriceInput) minPriceInput.addEventListener('change', handlePriceFilterChange);
if (maxPriceInput) maxPriceInput.addEventListener('change', handlePriceFilterChange);

// 3. Сортування: pushState
if (sortSelect) {
  sortSelect.addEventListener('change', (event) => {
    catalogState.sort = event.target.value;
    catalogState.page = 1;
    updateCatalog('push');
  });
}

if (perPageSelect) {
  perPageSelect.addEventListener('change', (event) => {
    catalogState.perPage = Number(event.target.value);
    catalogState.page = 1;
    updateCatalog('push');
  });
}

// 4. Скидання всіх фільтрів до значень за замовчуванням
if (resetFiltersBtn) {
  resetFiltersBtn.addEventListener('click', () => {
    catalogState = { ...CATALOG_DEFAULTS };
    applyStateToControls();
    updateCatalog('push');
  });
}

window.addEventListener('popstate', (event) => {
  // event.state містить знімок, переданий у pushState (корисно для налагодження)
  console.log('popstate → history.state:', event.state);

  // Надійніше перечитати стан з URL: так коректно обробляються і записи,
  // створені вручну або до завантаження скрипта (у них event.state === null)
  catalogState = readStateFromURL();
  catalogState.category = validateCategory(catalogState.category);

  applyStateToControls();
  updateCatalog(); // БЕЗ аргументу: при навігації по історії нічого не записуємо в неї
});

// Заповнення списку категорій на основі завантажених товарів
function populateCategorySelect(products) {
  if (!categorySelect) return;

  const categories = getAvailableCategories(products);

  // Залишаємо пункт "Усі категорії" і додаємо решту
  categorySelect.innerHTML = '<option value="all">All categories</option>';

  categories.forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    // textContent — безпечне виведення даних, отриманих із зовнішнього API
    option.textContent = category.charAt(0).toUpperCase() + category.slice(1);
    categorySelect.append(option);
  });
}
//Кнопка "Поділитися посиланням"
if (shareLinkBtn) {
  shareLinkBtn.addEventListener('click', async () => {
    const originalText = shareLinkBtn.textContent;

    try {
      // Clipboard API доступний лише в безпечному контексті (https або localhost / 127.0.0.1)
      await navigator.clipboard.writeText(window.location.href);
      shareLinkBtn.textContent = '✅ Copied!';
    } catch (error) {
      console.error('Cannot copy to clipboard:', error);
      // Запасний варіант: показуємо адресу для ручного копіювання
      window.prompt('Copy the link manually:', window.location.href);
    }

    // Повертаємо текст кнопки через 2 секунди
    setTimeout(() => {
      shareLinkBtn.textContent = originalText;
    }, 2000);
  });
}

async function fetchProducts() {
    try {
        // Надсилаємо мережевий GET-запит
        const response = await fetch(
        "https://fakestoreapi.com/products",
        );

        // Перевіряємо чи статус відповіді ОК (200-299)
        if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
        }

        // Розпаковуємо тіло відповіді з JSON у звичайний масив JavaScript
        const realProducts = await response.json();

        // console.log("Дані з сервера:", realProducts);

        // Повертаємо масив, щоб ним міг скористатися initShop()
        return realProducts;
    } 

    catch (error) {
        console.error("Error loading products:", error.message);
        // Прокидаємо помилку далі, щоб спінер зник і користувач побачив "Помилка мережі"
        throw error;
    }
}


function renderProducts(products) {
    if (products.length === 0) {
        productsContainer.innerHTML = `<p>Nothing found </p>`
        return;
    }
    productsContainer.innerHTML = products.map((product) => `
        <article class="product-card" draggable="true" data-id="${product.id}">
            <img src="${product.image}" alt="${product.title}" draggable="false">
            <h3>${product.title}</h3>
            <p class="author"> Category: ${product.category}</p>
            <p class="rating">${Number.isFinite(product.rating?.rate)
              ? `★ ${product.rating.rate.toFixed(1)} (${product.rating.count ?? 0} reviews)`
              : 'No customer rating'}</p>
            <p class="price"> $${product.price.toFixed(2)}</p>
            <button class="btn btn-buy" data-id="${product.id}"> Buy </button>
        </article>
    `).join("");
}

async function initShop() {
  const loader = document.getElementById('loader');
  loader.classList.remove('hidden');
  productsContainer.innerHTML = '';
  try{
      globalStoreProducts = await fetchProducts();
      populateCategorySelect(globalStoreProducts);
      catalogState = readStateFromURL();
      catalogState.category = validateCategory(catalogState.category);
      applyStateToControls();
      updateCatalog('replace');
      renderFavoritesZone();
  }
  catch (error) {
    productsContainer.innerHTML = `<p class="error">Error loading products. Please try again later.</p>`;
    if (catalogInfo) catalogInfo.textContent = '';
  } finally {
    // #4: спінер ховається і при успіху, і при помилці
    loader.classList.add('hidden');
  }
}

productsContainer.addEventListener('dragstart', (event) => {
  if (event.target.classList.contains('product-card')) {
    // Зберігаємо ID товару, який ми почали тягнути в спеціальний "буфер обміну" Drag-and-Drop
    event.dataTransfer.setData('text/plain', event.target.dataset.id);
    event.target.classList.add('dragging'); // Додаємо CSS-клас для напівпрозорості
  }
});

productsContainer.addEventListener('dragend', (event) => {
    event.target.classList?.remove('dragging');
});

// Функція візуального відображення зони улюбленого
function renderFavoritesZone() {
  if (!favoritesZone) return;

  if (favoriteProductIds.length === 0) {
    favoritesZone.innerHTML = '<p class="empty-fav">Drag items here to add to favorites</p>';
    return;
  }

  // Знаходимо повні об'єкти товарів із завантаженого каталогу
  const favoriteItems = globalStoreProducts.filter(product => favoriteProductIds.includes(product.id));

  favoritesZone.innerHTML = `
    <h4>Favorite Products (${favoriteItems.length}):</h4>
    <div class="fav-chips" style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px;">
      ${favoriteItems.map(item => `
        <span class="fav-chip" style="background: var(--bg-primary); border: 1px solid var(--border-color); padding: 4px 10px; border-radius: 20px; font-size: 13px; display: inline-flex; align-items: center; gap: 6px;">
          ${item.title.substring(0, 18)}...
          <button class="btn-remove-fav" data-id="${item.id}" style="border:none; background:none; cursor:pointer; color:red;">×</button>
        </span>
      `).join('')}
    </div>
  `;
}

if (favoritesZone) {
    // дозвіл на кидання
    favoritesZone.addEventListener('dragover', (event) => {
        event.preventDefault()
        favoritesZone.classList.add('drag-over'); // Підсвічуємо зону, коли над нею тягнуть товар
    });
    // Коли курсор залишає зону - прибираємо підсвітку
    favoritesZone.addEventListener('dragleave', () => {
        favoritesZone.classList.remove('drag-over'); 
    });
    //відпускання мишки, обробка кидання
    favoritesZone.addEventListener('drop', (event) => {
        event.preventDefault();
        favoritesZone.classList.remove('drag-over');
        const productId = Number(event.dataTransfer.getData('text/plain'));

        if (productId && !favoriteProductIds.includes(productId)) {
            favoriteProductIds.push(productId);
            saveFavoritesToStorage();
            renderFavoritesZone();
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

productsContainer.addEventListener("click", (event) => {
    if (event.target.classList.contains("btn-buy")) {
        addToCart(event.target.dataset.id);
    }
});

//додавання товару до кошика
function addToCart(productId) {
  const product = globalStoreProducts.find(item => item.id === Number(productId));
  if (!product) return;

  const existingCartItem = cart.find(item => item.id === product.id);

  if (existingCartItem) {
    existingCartItem.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      title: product.title,
      price: product.price,
      image: product.image,
      quantity: 1
    });
  }

  // Обов'язково фіксуємо зміни у localStorage:
  saveCartToStorage();
  updateUI();
}

//Оновлення функції зміни кількості
function changeCartQuantity(productId, delta) {
  const itemIndex = cart.findIndex(item => item.id === Number(productId));
  if (itemIndex === -1) return;

  cart[itemIndex].quantity += delta;

  // Якщо кількість впала до 0 або менше — видаляємо позицію з кошика
  if (cart[itemIndex].quantity <= 0) {
    cart.splice(itemIndex, 1);
  }

  saveCartToStorage();
  updateUI();
}

//Повне очищення кошика
function clearCart() {
  cart = [];
  localStorage.removeItem(CART_STORAGE_KEY);
  updateUI();
}

function calculateTotal() {
    return cart.reduce(
        (total, item) => total+item.price * item.quantity,
        0,
    ); //підрахунок суми
}


function updateCartSummary(){
    const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
    
  const subtotalSum = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const cartCounter = document.querySelector(".cart-counter");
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


function updateUI(){  
    updateCartSummary();
    renderCartItems(); // Оновлюємо список товарів у кошику
}


function renderCartItems() { 
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = `<p class="cart-empty">Cart is empty</p>`;
        cartTotalSum.textContent = calculateTotal().toFixed(2);
        return;
    }
    cartItemsContainer.innerHTML = ""; // Очищаємо контейнер перед рендером

    cart.forEach((item) =>{
        const cartItem = document.createElement("div");
        cartItem.classList.add("cart-item");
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
}

cartItemsContainer.addEventListener("click", (event) => {
    const button = event.target.closest(".qty-btn");

    if (!button) {
        return;
    }

    const productId = Number(button.dataset.id);

    if (button.dataset.action === "increase") {
        changeCartQuantity(productId, +1);
    } else if (button.dataset.action === "decrease") {
        changeCartQuantity(productId, -1);
    }
});

// Функція відкриття
function openCartModal() {
  cartOverlay.classList.remove("hidden");
  renderCartItems(); // Оновлення списку
  restoreOrderFormDraft();
}

// Функція закриття
function closeCartModal() {
  cartOverlay.classList.add("hidden");
}

// Вішання слухачів
cartButton.addEventListener("click", openCartModal);
closeBtn.addEventListener("click", closeCartModal);

// Закриття кліком по темному фону (оверлею) повз вікно
cartOverlay.addEventListener("click", (event) => {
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
    console.log('Виявлено зміну кошика в сусідній вкладці!');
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

document.addEventListener('DOMContentLoaded', () => {
  updateUI();
});

initShop();