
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