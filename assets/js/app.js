const searchInput = document.getElementById('searchInput');
const searchResultCount = document.getElementById('searchResultCount');

searchInput.addEventListener('input', (event) => {
    const searchQuery = event.target.value.trim().toLowerCase();

    const matchedProducts = globalStoreProducts.filter((product) =>
        product.title.toLowerCase().includes(searchQuery)
    );

    if (searchQuery.length > 0){
        searchResultCount.textContent = `Products found: ${matchedProducts.length}`
    } else {
        searchResultCount.textContent = '';
    }
    renderProducts(matchedProducts);
});

function updateCartSummary(){
    const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
    
  const subtotalSum = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const cartBadge = document.getElementById('cartCountBadge');
  const headerBadge = document.getElementById('headerCartBadge');
  const cartPriceElement = document.getElementById('cartTotalPrice');
  const modalTotalElement = document.getElementById('cartTotalSum');

  if (cartBadge) cartBadge.textContent = totalItems;
  if (headerBadge) headerBadge.textContent = totalItems;
  if (cartPriceElement) cartPriceElement.textContent = `${subtotalSum.toFixed(2)} $`;
  if(modalTotalElement) modalTotalElement.textContent = subtotalSum.toFixed(2);

  return subtotalSum;
}

const orderForm = document.getElementById('checkoutOrderForm');

orderForm.addEventListener('submit', (event) => {
  // 1. Зупиняємо дефолтне перезавантаження браузера
  event.preventDefault();

  // 2. Збираємо значення форми за допомогою FormData
  const formData = new FormData(orderForm);

  const rawName = formData.get('clientName') || '';
  const rawPhone = formData.get('clientPhone') || '';
  const rawEmail = formData.get('clientEmail') || '';
  const rawPromo = formData.get('orderPromo') || '';

  // 3. Санітизація та очищення введених даних методами рядків:
  // - видаляємо пробіли з країв та прибираємо дублюючі пробіли всередині:
  const cleanName = rawName.trim().replace(/\s+/g, ' ');

  // - очищаємо номер телефону від дефісів, пробілів та дужок за допомогою RegExp:
  const cleanPhone = rawPhone.replaceAll(/[\s\(\)\-]/g, '');

  const cleanEmail = rawEmail.trim().toLowerCase();

  const cleanPromo = rawPromo.trim().toUpperCase();

  const isFormValid = validateCheckoutForm(cleanName, cleanPhone, cleanEmail);
  if (!isFormValid) {
    return; 
  }

  completeCheckoutProcess(cleanName, cleanPhone, cleanEmail, cleanPromo);
});

function validateCheckoutForm(name, phone, email) {
  let isValid = true;

  // Очищаємо попередні повідомлення про помилки
  document.getElementById('nameError').textContent = '';
  document.getElementById('phoneError').textContent = '';
  document.getElementById('emailError').textContent = '';

  // 1. Валідація імені: щонайменше два слова (ім'я та прізвище) довжиною від 2 символів
  const words = name.split(' ').filter(Boolean);
  if (words.length < 2 || name.length < 5) {
    document.getElementById('nameError').textContent = "Enter your full name (at least 2 words).";
    isValid = false;
  }

  // 2. Валідація українського мобільного номера через регулярний вираз
  const phonePattern = /^\+?380\d{9}$/;
  if (!phonePattern.test(phone)) {
    document.getElementById('phoneError').textContent = "Enter a valid number in the format +380XXXXXXXXX.";
    isValid = false;
  }

  // 3. Валідація електронної пошти
  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailPattern.test(email)) {
    document.getElementById('emailError').textContent = "Please enter a valid mailing address (e.g. user@mail.com).";
    isValid = false;
  }

  return isValid;
}

function completeCheckoutProcess(name, phone, email, promo) {
  if (cart.length === 0) {
    alert("Your cart is empty! Add items to your cart first.");
    return;
  }

  // Базова вартість товарів через метод reduce()
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  let discountPercent = 0;
  if (promo === 'SALE10') {
    discountPercent = 10;
  }

   const discountAmount = +(subtotal * discountPercent / 100).toFixed(2);
   const finalAmount = +(subtotal - discountAmount).toFixed(2);

  const orderData = {
    customer: {
      name: name,
      phone: phone,
      email: email
    },
    // Трансформуємо елементи кошика в оптимізований масив рядків чека за допомогою map():
    items: cart.map(item => ({
      id: item.id,
      title: item.title,
      quantity: item.quantity,
      price: item.price,
      cost: +(item.price * item.quantity).toFixed(2)
    })),
    promoCode: promo || null,
    discountAmount: discountAmount,
    totalToPay: finalAmount,
    createdAt: new Date().toISOString()
  };

  console.log("Order created (JSON Payload):", orderData);
  alert(`Thank you, ${name}! Order amount ${finalAmount} $ successfully accepted.`);

  // Очищаємо кошик та скидаємо поля форми
  cart = [];
  updateCartSummary();
  updateUI();  
  orderForm.reset();
  closeCartModal();
}