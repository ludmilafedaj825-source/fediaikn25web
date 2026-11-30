```js /*функція readStateURL()*/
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
```

Параметри з адресного рядка може змінити будь-хто, тому жоден із них не використовується напряму. Пошуковий запит обрізається за довжиною, сортування перевіряється за білим списком, номер сторінки проходить через parseInt із перевіркою на ціле додатне число. Категорія перевіряється окремою функцією validateCategory() після завантаження товарів, бо до цього список реальних категорій невідомий. Некоректні значення замінюються значеннями за замовчуванням

```js /*Функція syncURL*/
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
```

У URL потрапляють лише параметри, що відрізняються від значень за замовчуванням, тому адреса лишається короткою. URLSearchParams сам кодує пробіли, апострофи та кирилицю. Режим push створює новий запис в історії (категорія, сортування, сторінка, скидання), режим replace змінює поточний (живий пошук, нормалізація некоректного URL при старті). Перевірка newURL.href === window.location.href не допускає дублікатів в історії.

```js /*Пагінація*/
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
```

Кількість сторінок обчислюється як Math.ceil(totalItems / perPage), але не менше 1. Номер сторінки обмежується діапазоном [1; totalPages], тому адреси на кшталт ?page=999 не ламають каталог. Для 20 товарів і 6 на сторінці: сторінка 1 — slice(0, 6), сторінка 4 — slice(18, 24), що повертає лише 2 останні товари.

```js
// Перенесення значень стану в елементи керування (потрібно при старті та popstate)
function applyStateToControls() {
  if (searchInput) searchInput.value = catalogState.q;
  if (categorySelect) categorySelect.value = catalogState.category;
  if (minPriceInput) minPriceInput.value = catalogState.minPrice ?? '';
  if (maxPriceInput) maxPriceInput.value = catalogState.maxPrice ?? '';
  if (sortSelect) sortSelect.value = catalogState.sort;
  if (perPageSelect) perPageSelect.value = String(catalogState.perPage);
}
```
Подія виникає, коли користувач переміщується по вже існуючій історії кнопками «Назад / Вперед». Сторінка при цьому не перезавантажується, тому стан перечитується з URL, значення переноситься в елементи керування й перемальовується вітрина. updateCatalog() викликається без режиму історії: pushState() у цьому обробнику зламав би кнопку «Вперед».

# Контрольні запитання
1) Чому стан фільтрів, сортування та номер сторінки каталогу зберігається в URL, а вміст кошика і тема оформлення — у localStorage?

Фільтри, сортування й номер сторінки визначають, яку саме вибірку бачить користувач, тому це навігаційний, тобто публічний стан. Якщо він в URL, то зберігається після F5, працює з кнопкою "Назад" та копнокою "Вперед", зберігається в закладках і відтворюється в іншого користувача за посиланням. Кошик, тема та чернетки — це приватні дані конкретного пристрою. Їх не потрібно передавати через посилання: колега, відкривши адресу, не повинен отримати чужий кошик чи тему. Тому вони зберігаються в localStorage, який прив'язаний до браузера й не передається разом з адресою.

2) У чому різниця між методами URLSearchParams.get(), set(), append() і delete(), та чому для формування адреси зручніше використовувати URLSearchParams, ніж склеювати рядок вручну?

get(name) повертає значення першого параметра з таким ключем або null, якщо його немає;
set(name, value) встановлює значення, перезаписуючи всі наявні параметри з таким ключем єдиним новим;
append(name, value) додає нову пару в кінець, не видаляючи попередні з тим самим ключем;
delete(name) видаляє всі параметри з таким ім'ям.

URLSearchParams автоматично виконує процентне кодування й декодування (пробіли, кирилиця, &, =, %, апострофи), тому значення не ламає структуру запиту. При ручному склеюванні символ & у значенні розірвав би параметр, а % спричинив би помилку декодування. Також інтерфейс дає зручні методи читання, зміни, видалення та серіалізації через toString().

3) Чому зміна window.location.search призводить до перезавантаження сторінки, а виклик history.pushState() — ні?

Присвоєння location.search ініціює повноцінну навігацію: браузер надсилає HTTP-запит, знищує поточний DOM і скидає всі змінні JavaScript. Метод history.pushState() лише додає запис у стек історії та змінює адресу в рядку в межах того самого origin. Запит на сервер не надсилається, документ і його стан лишаються без змін, а вміст оновлює сам скрипт.

4) За яким принципом у роботі обрано pushState() для зміни категорії та сторінки і replaceState() для живого пошуку?

pushState() використовується для усвідомлених дій, до яких користувач може захотіти повернутися кнопкою "Назад": вибір категорії, сортування, перехід на іншу сторінку, скидання фільтрів. replaceState() призначений для потокових змін, що відбуваються на кожне натискання клавіші. Якби живий пошук використовував pushState(), введення слова laptop створило б шість записів в історії, і користувачеві довелося б натискати "Назад" шість разів. replaceState() також використовується для «тихої» нормалізації некоректної адреси при першому завантаженні.

5) У який момент генерується подія popstate, чому вона не спрацьовує під час виклику pushState() і чому в її обробнику не можна записувати нові стани в історію?

Подія popstate генерується, коли активний запис історії змінюється переміщенням по вже існуючому стеку: натискання "Назад" або "Вперед", виклики history.back(), history.forward(), history.go(). До моменту спрацювання window.location уже містить URL відновленого кроку. Під час pushState() і replaceState() подія не виникає, бо ці зміни ініціює сам код, і він уже знає про нову адресу та сам оновлює інтерфейс. Записувати нові стани в обробнику popstate не можна: pushState() додав би новий запис і відсік гілку "майбутніх" записів, тому кнопка "Вперед" перестала б працювати, а користувач потрапив би в "петлю" між двома станами.

6) Чому в конвеєрі обробки нарізка сторінки slice() виконується після фільтрації та сортування, а не до них?

Кожен етап конвеєра отримує на вхід результат попереднього. Якби нарізка виконувалась першою, фільтрація й сортування застосовувалися б лише до 6 товарів поточної сторінки, а не до всього каталогу: користувач бачив би неповні та неправильно впорядковані результати. Загальна кількість сторінок також має обчислюватися від довжини відфільтрованого масиву, а не від усього allProducts.

7) Як обчислюються startIndex, endIndex і загальна кількість сторінок, і що поверне slice(), якщо endIndex перевищує довжину масиву?

startIndex = (page − 1) × perPage;
endIndex = startIndex + perPage;
totalPages = Math.ceil(totalItems / perPage) (мінімум 1).

Наприклад, для 20 товарів і 6 на сторінці: Math.ceil(20 / 6) = 4, сторінка 4 має startIndex = 18, endIndex = 24. Якщо endIndex перевищує довжину масиву, slice() не викидає помилку, а повертає елементи до кінця масиву (тут — 2 останні товари). Якщо вже startIndex виходить за межі, повертається порожній масив.

8) Навіщо в функції sortProducts() створюється копія масиву [...products] перед викликом sort()?

Метод sort() змінює масив на місці (мутує його). Без копії сортування змінювало б вихідні дані, і повернутися до порядку «за замовчуванням» (порядок, у якому товари прийшли з сервера) було б неможливо. Копія гарантує, що allProducts і результат фільтрації лишаються незмінними, а функція є «чистою» і щоразу повертає новий масив.

9) Які загрози виникають при використанні параметрів URL без валідації і які прийоми захисту застосовано в роботі (білий список, parseInt з перевіркою, textContent)?

URL є зовнішнім потоком даних, який може контролювати зловмисник. Основні загрози:
DOM-based XSS: шкідливий код у ?q= виконається, якщо вивести його через innerHTML;
некоректні значення (page=-5, page=abc, sort=hack, неіснуюча категорія), які ламають логіку, дають NaN або порожню вітрину;
надто довгі значення, що роздувають URL.

Застосовані прийоми:
білий список (Allowlist) для sort (ALLOWED_SORTS.includes(...)) та перевірка категорії за реальним списком (validateCategory());
parseInt з перевіркою Number.isInteger() і > 0, плюс обмеження номера сторінки діапазоном [1; totalPages];
обмеження довжини запиту через slice(0, MAX_QUERY_LENGTH);
виведення даних із URL та зовнішнього API через textContent, а не innerHTML;
заміна некоректних значень на значення за замовчуванням та автоматичне виправлення адреси через replaceState().

10) Чому при зміні пошукового запиту, категорії або сортування номер сторінки обов’язково скидається на 1?

Нова вибірка може мати значно менше товарів, ніж попередня. Якщо користувач був на 4-й сторінці повного каталогу й вибрав категорію з 5 товарами (одна сторінка), то без скидання він потрапив би на неіснуючу сторінку й побачив би порожню вітрину або нерелевантний зріз. Скидання на першу сторінку гарантує, що користувач завжди бачить початок нової вибірки.

11) Як працює прийом debounce і яку проблему він вирішує під час живого пошуку?

Debounce — це відкладене виконання функції. Обгортка зберігає ідентифікатор таймера: при кожному новому виклику попередній таймер скасовується через clearTimeout(), а новий запускається через setTimeout() на 300 мс. Реальний виклик відбувається лише тоді, коли користувач зробив паузу у введенні. Це вирішує проблему надмірних обчислень: без debounce на кожне натискання клавіші запускався б повний конвеєр фільтрації, перемальовувалась вітрина та оновлювався URL. З debounce каталог оновлюється один раз після завершення введення, що зменшує навантаження й прибирає «мерехтіння» результатів.


# Додаткові завдання
## 1. Фільтр за діапазоном ціни (`minPrice`, `maxPrice`)
Адреса:
```
index.html?sort=rating_desc&minPrice=30&maxPrice=100&perPage=8
```
```js
function readPriceParam(params, name) {
  const rawValue = params.get(name);
  if (rawValue === null || rawValue.trim() === '') return null;

  const value = Number(rawValue);
  return Number.isNaN(value) || !Number.isFinite(value) || value < 0
    ? null
    : value;
}
```
```js
const matchesMinPrice = minPrice === null || product.price >= minPrice;
const matchesMaxPrice = maxPrice === null || product.price <= maxPrice;
return matchesQuery && matchesCategory && matchesMinPrice && matchesMaxPrice;
```

`URLSearchParams` повертає лише рядки, тому значення приводиться через `Number()` і перевіряється на `NaN`, нескінченність та від'ємність. Некоректне значення (наприклад, `?minPrice=abc`) ігнорується, тобто фільтр не застосовується. У URL ціна записується лише якщо вона задана. Зміна ціни — дискретна дія, тому використовується `pushState()` зі скиданням сторінки на 1.

![Фільтр за ціною](reports/price-filter.png)

## 2. Кількість товарів на сторінці (`perPage`)
Адреса:
```
index.html?sort=rating_desc&minPrice=0&maxPrice=100&perPage=8
```

```js
const ALLOWED_PAGE_SIZES = [4, 6, 8, 12];

const rawPerPage = Number(params.get('perPage'));
const perPage = ALLOWED_PAGE_SIZES.includes(rawPerPage)
  ? rawPerPage
  : CATALOG_DEFAULTS.perPage;
```

Допустимі значення задані білим списком, будь-яке інше (`?perPage=1000`) замінюється на значення за замовчуванням. Значення передається в `paginateProducts()`. При зміні списку сторінка скидається на 1 і виконується `pushState()`. Якщо `perPage` дорівнює значенню за замовчуванням, у URL він не записується.

![perPage](reports/filter-per-page.png)

## 3. Сортування за рейтингом (`rating_desc`)

Адреса:

```
index.html?sort=rating_desc&minPrice=0&maxPrice=100&perPage=8
```
```js
case 'rating_desc':
  return sorted.sort((a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0));
```
Виведення рейтингу на картці товару:
```js
<p class="rating">${Number.isFinite(product.rating?.rate)
  ? `★ ${product.rating.rate.toFixed(1)} (${product.rating.count ?? 0} reviews)`
  : 'No customer rating'}</p>
```

Опціональний ланцюжок `?.` та оператор `??` захищають від товарів без рейтингу. Значення `rating_desc` входить до білого списку `ALLOWED_SORTS`, тому `?sort=rating_desc` відновлюється після F5.

![Сортування за рейтингом](reports/filter-thebest-first.png.png)

## 4. Перемикання сторінок стрілками клавіатури

```js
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
```

Стрілки `←` / `→` перемикають сторінки, лише якщо фокус не в полі введення чи списку й не натиснуто клавіші-модифікатори. Номер сторінки не виходить за межі `[1; totalPages]`. Перехід виконується через `navigateToPage()` з `pushState()`, тому кнопки «Назад / Вперед» працюють.

