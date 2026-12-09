``` js convertKeysToSnakeCase()
function toSnakeCase(str) {
  return str.replace(/([A-Z])/g, '_$1').toLowerCase();
}

function convertKeysToSnakeCase(data) {
  if (Array.isArray(data)) {
    return data.map(item => convertKeysToSnakeCase(item));
  }

  if (data !== null && typeof data === 'object' && !(data instanceof Date)) {
    return Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        toSnakeCase(key),
        convertKeysToSnakeCase(value)
      ])
    );
  }

  return data;
}
```

Пояснення. Функція рекурсивно обходить об'єкт або масив. Для об'єкта вона перетворює його на масив пар через Object.entries(), змінює кожен ключ з camelCase на snake_case (clientUnitCost → client_unit_cost), рекурсивно обробляє значення й збирає об'єкт назад через Object.fromEntries(). Примітиви та Date повертаються без змін.

![Результат виконання runCopyExperiment()](screenshots/run_copy_experiment.png)

``` js deepFreeze()
function deepFreeze(targetObject) {
  if (targetObject === null || typeof targetObject !== 'object') {
    return targetObject;
  }

  const propNames = Object.getOwnPropertyNames(targetObject);

  for (const name of propNames) {
    const value = targetObject[name];
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }

  return Object.freeze(targetObject);
}
```

Пояснення. Object.freeze() захищає лише перший рівень властивостей. deepFreeze() спершу рекурсивно заморожує всі вкладені об'єкти та масиви, а потім сам об'єкт. Тому після створення DTO не можна змінити ні dto.customer.phone, ні dto.items[0].quantity.

![Перевірка глибокого заморожування DTO](screenshots/deep_freeze_check.png)

``` js buildOrderDTO()
buildOrderDTO(rawFormData, rawCartItems) {
  // 1. Ізоляція кошика від оригіналу
  const safeCart = structuredClone(rawCartItems);

  if (!Array.isArray(safeCart) || safeCart.length === 0) {
    throw new Error('Неможливо оформити порожнє замовлення!');
  }

  // 2. Деструктуризація з аліасами та значеннями за замовчуванням
  const {
    client_name: rawName = '',
    client_phone: rawPhone = '',
    client_email: rawEmail = '',
    delivery_city: rawCity = '',
    delivery_branch: rawBranch = '',
    payment_type: rawPayment = 'card_online',
    order_comment: rawComment = '',
    promo_code: rawPromo = ''
  } = rawFormData || {};

  // 3. Санітизація даних покупця
  const cleanCustomer = {
    fullName: rawName.trim(),
    phone: rawPhone.replace(/[^\d+]/g, '').trim(),
    email: rawEmail.trim().toLowerCase()
  };

  if (!cleanCustomer.fullName || cleanCustomer.phone.length < 10) {
    throw new Error('Перевірте коректність імені та номера телефону!');
  }

  // 4. Білий список методів оплати
  const paymentMethod = this.allowedPaymentMethods.includes(rawPayment)
    ? rawPayment
    : 'card_online';

  // 5. Нормалізація товарів (деструктуризація в параметрах map)
  const cleanItems = safeCart.map(({ id, quantity = 1, price }) => {
    const parsedQty = Number.parseInt(quantity, 10);
    const parsedPrice = Number.parseFloat(price);

    if (Number.isNaN(parsedQty) || parsedQty <= 0) {
      throw new Error(`Некоректна кількість товару з ID ${id}`);
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      throw new Error(`Некоректна ціна товару з ID ${id}`);
    }

    return {
      productId: id,
      quantity: parsedQty,
      clientUnitCost: Number(parsedPrice.toFixed(2))
    };
  });

  // 6. Проміжний клієнтський об'єкт (camelCase)
  const parsedBranch = Number.parseInt(rawBranch, 10);
  const clientOrderObject = {
    customer: cleanCustomer,
    delivery: {
      city: rawCity.trim(),
      branchId: Number.isInteger(parsedBranch) && parsedBranch > 0 ? parsedBranch : null
    },
    paymentMethod,
    comment: rawComment.trim() || null,
    promoCode: rawPromo.trim() ? rawPromo.trim().toUpperCase() : null,
    items: cleanItems,
    currency: this.currency,
    clientTimestamp: new Date().toISOString()
  };

  // 7. Видалення null-полів верхнього рівня
  const sanitizedOrder = Object.fromEntries(
    Object.entries(clientOrderObject).filter(([_, value]) => value !== null)
  );

  // 8. Конвертація ключів у snake_case
  const serverPayloadDTO = convertKeysToSnakeCase(sanitizedOrder);

  // 9. Глибоке заморожування
  return deepFreeze(serverPayloadDTO);
}
```

Пояснення: structuredClone(rawCartItems) створює незалежну копію кошика, тому cart і localStorage не мутуються.
Деструктуризація з аліасами (client_name: rawName) та дефолтами захищає від undefined.
Санітизація: .trim(), .toLowerCase(), видалення з телефону всього, крім цифр і +.
Метод оплати перевіряється за замороженим білим списком.
Числа приводяться суворо через parseInt та parseFloat, некоректні значення викликають помилку.
Порожні поля (коментар, промокод, відділення) стають null, а на кроці 7 вилучаються через Object.entries() + .filter() + Object.fromEntries().
Ключі переводяться в snake_case, і готовий DTO глибоко заморожується.

![Панель попереднього перегляду DTO](screenshots/dto_preview.png)

``` js Обробник відправки форми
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

      console.log('ЛР №18 — Заморожений DTO:', orderDTO);
      console.log('ЛР №18 — Payload для fetch():', requestConfig);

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
        alert(result.confirmationMessage);
        sessionStorage.removeItem(DRAFT_ORDER_KEY);
        clearCart();
        orderForm.reset();
      } else {
        alert(result.error);
      }
    } catch (error) {
      console.error('Помилка підготовки замовлення:', error.message);
      alert(error.message);
    }
  });
}
```

Пояснення. Поля форми збираються через FormData у звичайний об'єкт (ключі беруться з атрибутів name). Сервіс будує заморожений DTO, обробник виводить його в блок попереднього перегляду та в консоль. Відповідь сервера поки що імітується, а розбирає її parseServerResponse() із використанням ?., ?? та Object.hasOwn(). Після успіху кошик очищається через clearCart(), а чернетка видаляється з sessionStorage. Помилки валідації перехоплюються в catch і не ламають скрипт.

``` js Імутабельне оновлення кошика (Spread та Rest)
function updateCartQuantityImmutable(currentCart, productId, delta) {
  return currentCart
    .map((item) => item.id !== productId ? item : { ...item, quantity: item.quantity + delta })
    .filter((item) => item.quantity > 0);
}

function addToCart(productId) {
  const product = globalStoreProducts.find(item => item.id === Number(productId));
  if (!product) return;

  const exists = cart.some(item => item.id === product.id);
  cart = exists
    ? updateCartQuantityImmutable(cart, product.id, 1)
    : [...cart, sanitizeProductForCart(product)];

  saveCartToStorage();
  updateUI();
}
```

Кожна операція створює новий масив і нові об'єкти замість мутації існуючих.

# Відповіді на контрольні запитання

1) У чому полягає різниця між стеком (Stack) і купою (Heap) у JavaScript та чому === для двох однакових за вмістом об’єктів повертає false?

У стеку (Stack) зберігаються примітивні значення (числа, рядки, булеві) та посилання (адреси в пам’яті) на складні структури, оскільки стек працює швидко й має фіксований розмір. У купі (Heap) зберігаються самі об’єкти, масиви та функції, бо їхній розмір може динамічно змінюватися. Оператор === порівнює те, що лежить у стеку: для примітивів — самі значення, а для об’єктів — їхні посилання (адреси в купі). Два різні об’єкти з однаковим вмістом знаходяться в різних комірках пам’яті, тому їхні посилання не збігаються, і порівняння дає false

2) Чому const obj = { ... } дозволяє змінювати властивості об’єкта obj, і чим Object.freeze() відрізняється від deepFreeze()?

const блокує тільки саму змінну в стеку — тобто я не можу записати в неї інший об'єкт через =. Але вміст того об'єкта в купі змінювати можна. Стандартний Object.freeze() заморожує тільки перший рівень ключів: якщо всередині є ще один об'єкт або масив, його все одно можна змінити. А deepFreeze() проходить рекурсією по всіх вкладених об'єктах і заморожує кожен, тому змінити вже нічого не вийде взагалі.

3) У яких випадках достатньо поверхневого копіювання ({ ...obj }, Object.assign()), а коли обов’язково використовувати глибоке копіювання?

Поверхневе копіювання через spread (...) або Object.assign() підходить, коли об'єкт простий і всередині лише примітиви — наприклад, один товар у кошику, де треба просто збільшити quantity. Якщо ж усередині є вкладені об'єкти чи масиви — як наше замовлення з даними клієнта і списком товарів — поверхнева копія скопіює їх за посиланням. Зміниш щось у копії — зіпсується оригінал у кошику чи localStorage. Тому для таких структур обов'язково робимо глибоке копіювання через structuredClone()

4) Які обмеження має клонування через JSON.parse(JSON.stringify()) і які переваги надає нативна функція structuredClone()?

Клонування через JSON ламає складні типи: об'єкти Date перетворюються на звичайні рядки, поля з undefined та функції взагалі зникають, а Map чи Set стають порожніми об'єктами. Нативний structuredClone() цих проблем не має: він нормально копіює дати, зберігає ключі з undefined, працює з циклічними посиланнями і не потребує переганяти дані в текст і назад.

5) Навіщо при роботі з об’єктом Object.entries() та Object.fromEntries() поєднують із методами масивів .map() і .filter()?

В об'єктів немає власних методів .map() чи .filter(), які є в масивів. Тому ми спочатку розбираємо об'єкт через Object.entries() на масив пар [ключ, значення], потім фільтруємо непотрібне через .filter() (у нас так прибираються поля зі значенням null) або змінюємо ключі через .map() (переводимо в snake_case), а в кінці через Object.fromEntries() збираємо все назад у новий об'єкт.

6) Як працює патерн Options Object у конструкторі або параметрах функції та яку роль у ньому відіграє значення за замовчуванням = {}?

Замість того щоб передавати в конструктор купу параметрів по черзі й запам'ятовувати їхній порядок, ми передаємо один об'єкт із налаштуваннями й одразу деструктуризуємо його в параметрах. Так можна передати тільки потрібні поля, а решта візьмуться за замовчуванням. А = {} у кінці параметрів страхує від помилки: якщо викликати new OrderProcessingService() взагалі без аргументів, JS візьме порожній об'єкт і не впаде при спробі його розібрати.

7) Що таке DTO (Data Transfer Object), навіщо перед відправкою на бекенд видаляти візуальні поля інтерфейсу, санітизувати типи та транслювати ключі з camelCase у snake_case?

DTO — це об'єкт, підготовлений чисто для передачі даних на бекенд, без зайвого. Візуальні поля на кшталт картинки чи опису ми вирізаємо, бо серверу для замовлення потрібні тільки ID товару і кількість, а решта в нього і так є в базі. Типи чистимо, бо з HTML-форми все приходить рядками з пробілами — треба зробити trim() і перевести числа з рядків у нормальний number. А ключі переводимо в snake_case, бо на фронті стандарт camelCase, а на бекенді й у базах даних зазвичай використовують snake_case.

8) Чому для перевірки наявності ключа у відповіді сервера варто використовувати Object.hasOwn(obj, key), а для читання вкладених полів — оператори ?. та ???

Object.hasOwn() безпечніше за старий obj.hasOwnProperty(), бо не впаде, якщо з сервера прийде об'єкт без стандартного прототипу або з полем, яке називається так само, як метод. Оператор ?. рятує від помилки, якщо вкладеного об'єкта у відповіді немає — він просто поверне undefined замість того, щоб покласти весь скрипт. А ?? підставляє запасне значення тільки тоді, коли зліва реально null або undefined, і не чіпає нормальні значення типу 0 чи порожнього рядка.

# Додаткові завдання

``` js toCamelCase() та convertKeysToCamelCase()
function toCamelCase(str) {
  return str.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

function convertKeysToCamelCase(data) {
  if (Array.isArray(data)) return data.map(convertKeysToCamelCase);
  if (data !== null && typeof data === 'object' && !(data instanceof Date)) {
    return Object.fromEntries(
      Object.entries(data).map(([k, v]) => [toCamelCase(k), convertKeysToCamelCase(v)])
    );
  }
  return data;
}
```

``` js sanitizeProductForCart() (Rest-оператор)
function sanitizeProductForCart(product) {
  const { description, rating, ...cartSnapshot } = product;
  return { ...cartSnapshot, quantity: 1 };
}
```
``` js diffObjects()
function diffObjects(prevObj, nextObj) {
  return Object.fromEntries(
    Object.entries(nextObj).filter(
      ([key, value]) => !Object.hasOwn(prevObj, key) || !Object.is(prevObj[key], value)
    )
  );
}
```
![Перевірка додаткових завдань у DevTools](screenshots/extra_tasks.png)

Функція повертає лише змінені та нові поля. Порівняння виконується на верхньому рівні, для вкладених об'єктів потрібна рекурсія.

```html HTML (усередині <details class="dto-preview-box">):
<button type="button" id="copyDtoBtn" class="btn btn-secondary">Copy JSON DTO</button>
```

``` js Кнопка «Copy JSON DTO»
const copyDtoBtn = document.getElementById('copyDtoBtn');
if (copyDtoBtn) {
  copyDtoBtn.addEventListener('click', async () => {
    const text = dtoPreviewOutput.textContent;
    const original = copyDtoBtn.textContent;
    try {
      await navigator.clipboard.writeText(text);
      copyDtoBtn.textContent = '✅ Скопійовано';
    } catch (error) {
      console.error('Не вдалося скопіювати:', error);
      window.prompt('Скопіюйте вручну:', text);
    }
    setTimeout(() => { copyDtoBtn.textContent = original; }, 2000);
  });
}
```