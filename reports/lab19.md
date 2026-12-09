``` js
function initPromoSlider() {
  const sliderEl = document.getElementById('promoSwiper');
  if (!sliderEl || typeof window.Swiper === 'undefined') {
    console.warn('ЛР №19: Swiper не завантажено або елемент #promoSwiper відсутній.');
    return null;
  }

  return new window.Swiper('#promoSwiper', {
    slidesPerView: 1,
    spaceBetween: 16,
    loop: true,
    autoplay: {
      delay: 4000,
      disableOnInteraction: false,
      pauseOnMouseEnter: true
    },
    pagination: {
      el: '.swiper-pagination',
      clickable: true
    },
    navigation: {
      nextEl: '.swiper-button-next',
      prevEl: '.swiper-button-prev'
    },
    breakpoints: {
      640: {
        slidesPerView: 2,
        spaceBetween: 20
      },
      1024: {
        slidesPerView: 3,
        spaceBetween: 24
      }
    }
  });
}
```

Пояснення: initPromoSlider() спочатку перевіряє, чи підключився Swiper і чи є на сторінці сам блок слайдера. Якщо все ок — запускає слайдер з автопрокруткою, стрілками, точками знизу та різною кількістю карток під мобільний, планшет і комп’ютер.

Інтерфейс у світлій темі
[./screenshots/Light_theme_icons.png]

Інтерфейс у темній темі
[./screenshots/Dark_theme_icons.png]

``` js
function refreshIcons() {
  if (typeof window.lucide !== 'undefined' && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}
```

Пояснення: refreshIcons() перевіряє, чи завантажилась бібліотека Lucide, і перемальовує всі іконки на сторінці. Її треба викликати щоразу, коли в DOM додаються нові товари або оновлюється кошик.

Toast-сповіщення Toastify після оформлення замовлення
[./screenshots/Toaster_notification.png]

``` js
function showToast(message, type = 'info') {
  if (typeof window.Toastify !== 'function') {
    // Fallback на випадок, якщо CDN Toastify недоступний
    console.log(`[Toast ${type}]:`, message);
    return;
  }

  const backgroundByType = {
    success: 'linear-gradient(135deg, #16a34a, #15803d)',
    error: 'linear-gradient(135deg, #dc2626, #b91c1c)',
    info: 'linear-gradient(135deg, #2563eb, #1d4ed8)'
  };

  window.Toastify({
    text: message,
    duration: 3200,
    close: true,
    gravity: 'top',
    position: 'right',
    stopOnFocus: true,
    style: {
      background: backgroundByType[type] || backgroundByType.info,
      borderRadius: '8px',
      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.18)',
      fontSize: '14px'
    }
  }).showToast();
}
```
Вкладка Network у DevTools1
[./screenshots/CND_connectsk.png]

Вкладка Network у DevTools2
[./screenshots/CND_connects_2_0.png]

Пояснення: showToast(message, type) показує повідомлення через Toastify у правому верхньому куті замість звичайного alert(). Залежно від type змінює колір фону (зелений для успіху, червоний для помилки, синій для інфо), а якщо CDN недоступний — просто пише текст у консоль.

# Контрольні запитання
1) Що таке CDN (Content Delivery Network) і які переваги та ризики має підключення UI-бібліотек через публічні CDN порівняно з локальним зберіганням файлів?

CDN (Content Delivery Network) — це мережа географічно розподілених серверів, яка віддає файли користувачу з найближчого до нього вузла.

Переваги: швидке завантаження завдяки близькості сервера та кешуванню в браузері (якщо бібліотека вже завантажувалася на іншому сайті), а також менше навантаження на власний сервер.

Ризики: залежність від стороннього сервісу (якщо CDN тимчасово недоступний або заблокований, ресурси не завантажаться) та ризик безпеки у разі компрометації CDN, якщо не використано SRI-перевірку.

2) Чому в URL CDN-посилань рекомендується явно фіксувати версію бібліотеки (наприклад, @11 або @2.3.4), а не використовувати тег @latest?

Бо @latest автоматично підтягує найновіше оновлення, у якому можуть змінитися назви класів, параметри налаштувань або поведінка API (breaking changes). Фіксація конкретної версії гарантує, що інтерфейс працюватиме стабільно й не зламається раптово без вашого відома.

3) Для чого призначені атрибути integrity (Subresource Integrity, SRI) та crossorigin="anonymous" у тегах <link> та <script>?

integrity (Subresource Integrity) містить криптографічний хеш файлу: браузер обчислює хеш завантаженого скрипту або стилю й блокує його виконання, якщо файл був підмінений або пошкоджений на сторонньому сервері.

crossorigin="anonymous" потрібен для коректної CORS-перевірки при завантаженні файлу з іншого домену без передачі cookie чи облікових даних — без нього браузер не зможе перевірити integrity.

4) Чому CSS-файли сторонніх бібліотек потрібно підключати у <head> перед власним style.css, а JS-файли бібліотек — перед локальними скриптами uiPlugins.js і main.js?

Для CSS: діє каскадність — правила, підключені пізніше, мають вищий пріоритет за однакової специфічності. Тому наш style.css має йти після стилів бібліотек, щоб ми могли перевизначати їхнє оформлення під свою світлу й темну теми.

Для JS: скрипти виконуються послідовно. Сторонні бібліотеки мають завантажитися першими, щоб глобальні об’єкти (Swiper, lucide, AOS, Toastify) уже існували в window на момент запуску uiPlugins.js та main.js.

5) Чому після динамічного оновлення списку товарів або кошика через innerHTML необхідно повторно викликати lucide.createIcons() та AOS.refresh()?

Бо lucide.createIcons() і AOS.init() сканують лише ті елементи, які вже були в DOM на момент завантаження сторінки. Коли ми через innerHTML додаємо нові картки товарів, це свіжі HTML-вузли: без lucide.createIcons() іконки <i data-lucide="..."> залишаться порожніми тегами, а без AOS.refresh() бібліотека не знатиме позицій нових елементів і анімація при скролі не спрацює.

6) Навіщо обгортати ініціалізацію зовнішніх плагінів у перевірки на кшталт typeof window.Swiper !== 'undefined' (принцип graceful degradation)?

Це захист від падіння всього сайту у разі збою або блокування CDN. Якщо зовнішній скрипт не завантажився, без перевірки виникне помилка ReferenceError, яка зупинить виконання main.js. Із перевіркою плагін просто тихо пропуститься (або виведе попередження в консоль), а базовий функціонал магазину — каталог, кошик і замовлення — залишиться працездатним.

7) У яких випадках доцільно використовувати готові рішення через CDN, а коли краще перейти на локальне встановлення пакетів через npm та збирач модулів?

CDN підходить для невеликих проєктів, прототипів, лендінгів або навчальних робіт без складної збірки, коли потрібно швидко підключити готові віджети.

npm і збирач (наприклад, Vite або Webpack) краще обирати для великих комерційних проєктів: вони дозволяють використовувати tree-shaking (видалення невикористаного коду), контролювати залежності офлайн, об’єднувати й мініфікувати файли та гарантувати стабільну роботу без залежності від зовнішніх CDN.

# Додаткові завдання

1. Захист CDN-ресурсів через Subresource Integrity (`integrity` та `crossorigin="anonymous"`).

Для перевірки цілісності сторонніх скриптів і стилів у `index.html` зафіксовано точні версії бібліотек (`swiper@11.1.14`, `aos@2.3.4`, `toastify-js@1.12.0`, `lucide@0.460.0`) та додано атрибути `crossorigin="anonymous"` і криптографічний хеш `integrity` (для AOS):

```html
<link rel="stylesheet"
      href="[https://cdnjs.cloudflare.com/ajax/libs/aos/2.3.4/aos.css](https://cdnjs.cloudflare.com/ajax/libs/aos/2.3.4/aos.css)"
      integrity="sha512-1cK78a1o+ht2JcaW6g8OXYwqpev9+6GqOkz9xmBN9iUUhIndKtxwILGWYOSibOKjLsEdjyjZvYDq/cZwNeak0w=="
      crossorigin="anonymous"
      referrerpolicy="no-referrer">

<script src="[https://cdnjs.cloudflare.com/ajax/libs/aos/2.3.4/aos.js](https://cdnjs.cloudflare.com/ajax/libs/aos/2.3.4/aos.js)"
        integrity="sha512-A7AYk1fGKX6S2SsHywmPkrnzTZHrgiVT7GcQkLGDe2ev0aWb8zejytzS8wjo7PGEXKqJOrjQ4oORtnimIRZBtw=="
        crossorigin="anonymous"
        referrerpolicy="no-referrer"></script>
```

Результат перевірки: у DevTools (вкладка Network та Console) бібліотеки завантажуються зі статусом 200, помилки невідповідності SRI-хешів або CORS відсутні.

2. Інтерактивна кнопка «Додати в кошик» у слайдері Swiper (data-product-id).

Кожен слайд .promo-card в index.html додано кнопку з атрибутом data-product-id, а в main.js налаштовано делегування кліків на контейнері #promoSwiper, що прив’язує слайдер до масиву завантажених товарів globalStoreProducts:

``` js
const promoSwiperEl = document.getElementById('promoSwiper');
if (promoSwiperEl) {
  promoSwiperEl.addEventListener('click', (event) => {
    const buyBtn = event.target.closest('.promo-buy-btn');
    if (!buyBtn) return;

    const productId = Number(buyBtn.dataset.productId);
    const product = globalStoreProducts.find(item => item.id === productId);

    if (!product) {
      showToast('Товар ще завантажується, спробуйте за секунду', 'info');
      return;
    }

    addToCart(productId);
  });
}
```

Результат перевірки: при натисканні кнопки на будь-якому слайді відповідний товар додається до кошика, оновлюється лічильник у шапці та з’являється зелене toast-сповіщення Toastify.

3. Підтримка налаштування користувача prefers-reduced-motion: reduce в AOS.

У файлі assets/scripts/uiPlugins.js у функції initScrollAnimations() додано перевірку системного медіазапиту prefers-reduced-motion: reduce:

``` js
function initScrollAnimations() {
  if (typeof window.AOS === 'undefined') {
    console.warn('ЛР №19: бібліотеку AOS не завантажено.');
    return;
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.AOS.init({
    duration: prefersReducedMotion ? 0 : 550,
    easing: 'ease-out-cubic',
    once: true,
    offset: 40,
    disable: prefersReducedMotion
  });
}
```

Результат перевірки: під час емуляції prefers-reduced-motion: reduce у Chrome DevTools (Rendering → Emulate CSS media feature prefers-reduced-motion) анімації появи секцій і карток вимикаються, а елементи відображаються миттєво.

4. Копіювання JSON DTO з виведенням Toastify-сповіщення.

У файлі assets/scripts/main.js оновлено обробник кнопки #copyDtoBtn: після копіювання сформованого JSON DTO до буфера обміну виводиться інформаційне сповіщення showToast('DTO скопійовано в буфер обміну', 'info'):

```js
const copyDtoBtn = document.getElementById('copyDtoBtn');

if (copyDtoBtn) {
  copyDtoBtn.addEventListener('click', async () => {
    const text = dtoPreviewOutput?.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      showToast('DTO скопійовано в буфер обміну', 'info');
    } catch (error) {
      console.error('Не вдалося скопіювати:', error);
      showToast('Не вдалося скопіювати DTO', 'error');
      window.prompt('Скопіюйте вручну:', text);
    }
  });
}
```

Результат перевірки: після оформлення замовлення та натискання кнопки Copy JSON DTO у правому верхньому куті з’являється синій toast-банер «DTO скопійовано в буфер обміну», а сам JSON успішно вставляється з буфера обміну.