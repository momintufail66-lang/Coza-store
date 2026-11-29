

(function () {
  'use strict';

  const CART_KEY = 'cozastore_cart_v2';
  const WISHLIST_KEY = 'cozastore_wishlist_v2';
  const COUPON_KEY = 'cozastore_coupon_v2';
  const ACCOUNTS_KEY = 'cozastore_accounts_v1';
  const SESSION_KEY = 'cozastore_session_v1';
  const SHIPPING = 5;

  const read = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value == null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const money = value => '$' + Number(value || 0).toFixed(2);
  const text = value => String(value == null ? '' : value).trim();
  const safe = value => text(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const parsePrice = value => {
    const match = text(value).replace(/,/g, '').match(/\d+(?:\.\d{1,2})?/);
    return match ? Number(match[0]) : 0;
  };
  const getCart = () => read(CART_KEY, []);
  const setCart = cart => { write(CART_KEY, cart); refreshCartUI(); };
  const getWishlist = () => read(WISHLIST_KEY, []);

  function getProductFromCard(card) {
    if (!card) return null;
    const name = text(card.querySelector('.js-name-b2')?.textContent);
    const price = parsePrice(card.querySelector('.stext-105')?.textContent);
    const image = card.querySelector('.block2-pic img')?.getAttribute('src') || 'images/product-01.jpg';
    if (!name) return null;
    return { id: slug(name), name, price, image, qty: 1, size: '', color: '' };
  }

  function getProductFromDetail(button) {
    const modal = button.closest('.js-modal1');
    const detailColumn = button.closest('.p-r-50') || button.closest('.col-md-6.col-lg-5') || button.parentElement;
    const scope = modal || detailColumn || document;
    const name = text(scope.querySelector('.js-name-detail')?.textContent) || 'CozaStore product';
    const priceNode = scope.querySelector('.mtext-106');
    const price = parsePrice(priceNode?.textContent || '$0.00');
    const galleryImage = '.slick3 .slick-current .wrap-pic-w img, .slick3 .wrap-pic-w img, .wrap-slick3 .item-slick3 .wrap-pic-w img';
    const imageNode = scope.querySelector(galleryImage)
      || button.closest('.row')?.querySelector(galleryImage)
      || document.querySelector(galleryImage);
    const image = imageNode?.getAttribute('src') || 'images/product-01.jpg';
    const qtyNode = scope.querySelector('.num-product');
    const qty = Math.max(1, Number(qtyNode?.value || 1));
    const selects = Array.from(scope.querySelectorAll('select'));
    const size = selects.map(item => text(item.value)).find(value => /^Size\s/i.test(value)) || '';
    const color = selects.map(item => text(item.value)).find(value => /^(Red|Blue|White|Grey|Black|Green)$/i.test(value)) || '';
    return { id: slug(name), name, price, image, qty, size, color };
  }

  function slug(value) {
    return text(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'product';
  }

  function addToCart(product) {
    const cart = getCart();
    const key = [product.id, product.size, product.color].join('|');
    const existing = cart.find(item => [item.id, item.size || '', item.color || ''].join('|') === key);
    if (existing) existing.qty += product.qty || 1;
    else cart.push({ ...product, qty: product.qty || 1 });
    setCart(cart);
    notify(product.name + ' added to cart');
  }

  function notify(message) {
    let toast = document.querySelector('.coza-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'coza-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }

  function refreshCartUI() {
    const cart = getCart();
    const count = cart.reduce((sum, item) => sum + Number(item.qty || 0), 0);
    const total = cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);

    document.querySelectorAll('.js-show-cart').forEach(node => node.setAttribute('data-notify', String(count)));
    document.querySelectorAll('.icon-header-noti').forEach(node => {
      if (node.querySelector('.zmdi-shopping-cart, .fa-shopping-cart')) node.setAttribute('data-notify', String(count));
    });

    document.querySelectorAll('.header-cart-wrapitem').forEach(list => {
      list.innerHTML = cart.length ? cart.map(item => `
        <li class="header-cart-item flex-w flex-t m-b-12">
          <div class="header-cart-item-img"><img src="${safe(item.image)}" alt="${safe(item.name)}"></div>
          <div class="header-cart-item-txt p-t-8">
            <a href="product-detail.html" class="header-cart-item-name m-b-18 hov-cl1 trans-04">${safe(item.name)}</a>
            <span class="header-cart-item-info">${Number(item.qty)} x ${money(item.price)}</span>
          </div>
        </li>`).join('') : '<li class="coza-mini-empty">Your cart is currently empty.</li>';
    });
    document.querySelectorAll('.header-cart-total').forEach(node => { node.textContent = 'Total: ' + money(total); });
    document.querySelectorAll('.js-wishlist-link').forEach(node => node.setAttribute('data-notify', String(getWishlist().length)));

    if (document.querySelector('.table-shopping-cart')) renderCartPage();
    if (document.querySelector('#coza-wishlist-grid')) renderWishlistPage();
  }

  function renderCartPage() {
    const table = document.querySelector('.table-shopping-cart');
    if (!table) return;
    const cart = getCart();
    const header = table.querySelector('.table_head');
    table.innerHTML = '';
    if (header) table.appendChild(header);

    if (!cart.length) {
      const row = document.createElement('tr');
      row.className = 'table_row coza-empty-row';
      row.innerHTML = '<td colspan="5" class="column-2">Your shopping cart is empty. <a href="product.html" class="cl1">Continue shopping</a></td>';
      table.appendChild(row);
    } else {
      cart.forEach((item, index) => {
        const row = document.createElement('tr');
        row.className = 'table_row';
        row.dataset.cartIndex = String(index);
        row.innerHTML = `
          <td class="column-1"><div class="how-itemcart1"><img src="${safe(item.image)}" alt="${safe(item.name)}"></div></td>
          <td class="column-2">${safe(item.name)}${item.size || item.color ? `<small class="coza-variant">${safe([item.size, item.color].filter(Boolean).join(' / '))}</small>` : ''}<button type="button" class="coza-remove" data-remove="${index}">Remove</button></td>
          <td class="column-3">${money(item.price)}</td>
          <td class="column-4"><div class="wrap-num-product flex-w m-l-auto m-r-0"><button type="button" class="btn-num-product-down cl8 hov-btn3 trans-04 flex-c-m" data-qty="-1" data-index="${index}" aria-label="Decrease quantity"><i class="fs-16 zmdi zmdi-minus"></i></button><input class="mtext-104 cl3 txt-center num-product" type="number" min="1" max="99" value="${Number(item.qty)}" data-qty-input="${index}"><button type="button" class="btn-num-product-up cl8 hov-btn3 trans-04 flex-c-m" data-qty="1" data-index="${index}" aria-label="Increase quantity"><i class="fs-16 zmdi zmdi-plus"></i></button></div></td>
          <td class="column-5">${money(item.price * item.qty)}</td>`;
        table.appendChild(row);
      });
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const coupon = read(COUPON_KEY, '');
    const discount = coupon === 'WELCOME10' ? subtotal * 0.10 : 0;
    const shipping = subtotal === 0 || subtotal >= 100 ? 0 : SHIPPING;
    const total = Math.max(0, subtotal - discount + shipping);
    const totals = document.querySelectorAll('.col-xl-5 .size-209 .mtext-110');
    if (totals[0]) totals[0].textContent = money(subtotal - discount);
    if (totals[1]) totals[1].textContent = money(total);
    const shippingText = document.querySelector('.col-xl-5 .size-209 .stext-111');
    if (shippingText) shippingText.textContent = subtotal >= 100 ? 'Free shipping applied to your order.' : (subtotal ? `Standard shipping: ${money(SHIPPING)}. Free shipping on orders over $100.` : 'Add products to your cart to calculate shipping.');

    const couponInput = document.querySelector('input[name="coupon"]');
    if (couponInput && coupon) couponInput.value = coupon;
    const updateButton = document.querySelector('.size-119');
    if (updateButton) updateButton.setAttribute('role', 'button');
    const checkoutButton = document.querySelector('.col-xl-5 button');
    if (checkoutButton) {
      checkoutButton.type = 'button';
      checkoutButton.disabled = !cart.length;
      checkoutButton.style.opacity = cart.length ? '1' : '.55';
    }
  }

  function toggleWishlist(product) {
    const list = getWishlist();
    const exists = list.some(item => item.id === product.id);
    const updated = exists ? list.filter(item => item.id !== product.id) : [...list, { id: product.id, name: product.name, image: product.image, price: product.price }];
    write(WISHLIST_KEY, updated);
    refreshCartUI();
    notify(exists ? 'Removed from wishlist' : product.name + ' added to wishlist');
  }

  function updateModalFromCard(trigger) {
    const card = trigger.closest('.block2');
    const product = getProductFromCard(card);
    const modal = document.querySelector('.js-modal1');
    if (!product || !modal) return;
    const name = modal.querySelector('.js-name-detail');
    const price = modal.querySelector('.mtext-106');
    if (name) name.textContent = product.name;
    if (price) price.textContent = money(product.price);
    modal.querySelectorAll('.wrap-slick3 .item-slick3 img, .wrap-slick3 .item-slick3 a').forEach(node => {
      if (node.tagName === 'IMG') { node.src = product.image; node.alt = product.name; }
      else node.href = product.image;
    });
    modal.querySelectorAll('.num-product').forEach(input => { input.value = 1; });
  }

  function initSearch() {
    const forms = new Set(
      Array.from(document.querySelectorAll('.wrap-search-header'))
        .map(wrapper => wrapper.closest('form'))
        .filter(Boolean)
    );

    forms.forEach(form => {
      form.addEventListener('submit', event => {
        event.preventDefault();
        const input = form.querySelector('input[name="search"], input[type="search"], input');
        const query = text(input?.value);
        if (query) location.href = 'product.html?q=' + encodeURIComponent(query);
      });
    });

    const params = new URLSearchParams(location.search);
    const query = text(params.get('q')).toLowerCase();
    if (query) {
      const cards = Array.from(document.querySelectorAll('.isotope-grid .isotope-item'));
      cards.forEach(card => {
        const name = text(card.querySelector('.js-name-b2')?.textContent).toLowerCase();
        card.hidden = !name.includes(query);
      });
      const heading = document.querySelector('.p-b-50 .mtext-105, .p-b-50 .mtext-101');
      if (heading) heading.textContent = 'Search results for “' + params.get('q') + '”';
    }
  }

  function initProductLinks() {
    document.querySelectorAll('.block2 a.js-name-b2').forEach(link => {
      const product = getProductFromCard(link.closest('.block2'));
      if (!product) return;
      const params = new URLSearchParams({
        name: product.name,
        price: String(product.price),
        image: product.image
      });
      link.href = 'product-detail.html?' + params.toString();
    });
  }

  function initProductDetail() {
    const section = document.querySelector('.sec-product-detail');
    if (!section) return;

    const params = new URLSearchParams(location.search);
    const name = text(params.get('name'));
    if (!name) return;

    const price = parsePrice(params.get('price'));
    const requestedImage = text(params.get('image'));
    const image = /^images\/product-\d+\.jpg$/.test(requestedImage)
      ? requestedImage
      : 'images/product-01.jpg';
    const description = `Meet the ${name}, a versatile addition to your everyday wardrobe. Explore the details, choose your preferred options, and add it to your cart when you are ready.`;
    const nameNode = section.querySelector('.js-name-detail');
    const priceNode = section.querySelector('.mtext-106');
    if (nameNode) nameNode.textContent = name;
    if (priceNode) priceNode.textContent = money(price);

    section.querySelectorAll('.wrap-slick3 .item-slick3').forEach(slide => {
      slide.dataset.thumb = image;
      const imageNode = slide.querySelector('img');
      const imageLink = slide.querySelector('a');
      if (imageNode) {
        imageNode.src = image;
        imageNode.alt = name;
      }
      if (imageLink) imageLink.href = image;
    });
    section.querySelectorAll('.wrap-slick3-dots img').forEach(thumbnail => {
      thumbnail.src = image;
      thumbnail.alt = name;
    });

    const summary = section.querySelector('.p-r-50 > p.stext-102');
    const descriptionTab = document.querySelector('#description .stext-102');
    if (summary) summary.textContent = description;
    if (descriptionTab) descriptionTab.textContent = description;
    const breadcrumb = document.querySelector('.bread-crumb > span:last-child');
    if (breadcrumb) breadcrumb.textContent = name;
    document.title = name + ' | CozaStore';
  }

  function initCartActions() {
    document.addEventListener('click', event => {
      const wishlistAdd = event.target.closest('[data-wishlist-add]');
      if (wishlistAdd) {
        const item = getWishlist()[Number(wishlistAdd.dataset.wishlistAdd)];
        if (item) {
          addToCart({ ...item, qty: 1, size: '', color: '' });
          location.href = 'shoping-cart.html';
        }
        return;
      }
      const wishlistRemove = event.target.closest('[data-wishlist-remove]');
      if (wishlistRemove) {
        const list = getWishlist();
        list.splice(Number(wishlistRemove.dataset.wishlistRemove), 1);
        write(WISHLIST_KEY, list);
        refreshCartUI();
        notify('Removed from wishlist');
        return;
      }
      const qtyButton = event.target.closest('[data-qty]');
      if (qtyButton) {
        event.preventDefault();
        const index = Number(qtyButton.dataset.index);
        const cart = getCart();
        if (!cart[index]) return;
        cart[index].qty = Math.max(1, Math.min(99, Number(cart[index].qty) + Number(qtyButton.dataset.qty)));
        setCart(cart);
        return;
      }

      const removeButton = event.target.closest('[data-remove]');
      if (removeButton) {
        const cart = getCart();
        cart.splice(Number(removeButton.dataset.remove), 1);
        setCart(cart);
        notify('Product removed from cart');
        return;
      }

      const applyCoupon = event.target.closest('.size-118');
      if (applyCoupon) {
        const input = document.querySelector('input[name="coupon"]');
        const code = text(input?.value).toUpperCase();
        if (code === 'WELCOME10') { write(COUPON_KEY, code); notify('WELCOME10 applied — 10% discount'); }
        else { write(COUPON_KEY, ''); notify(code ? 'Invalid coupon code' : 'Enter a coupon code'); }
        renderCartPage();
        return;
      }

      const updateCart = event.target.closest('.size-119');
      if (updateCart) {
        const cart = getCart();
        document.querySelectorAll('[data-qty-input]').forEach(input => {
          const i = Number(input.dataset.qtyInput);
          if (cart[i]) cart[i].qty = Math.max(1, Math.min(99, Number(input.value) || 1));
        });
        setCart(cart);
        notify('Cart updated');
        return;
      }

      const checkoutButton = event.target.closest('.col-xl-5 button');
      if (checkoutButton && document.querySelector('.table-shopping-cart')) {
        if (getCart().length) location.href = 'checkout.html';
      }
    });

    document.addEventListener('change', event => {
      const input = event.target.closest('[data-qty-input]');
      if (!input) return;
      const cart = getCart();
      const index = Number(input.dataset.qtyInput);
      if (!cart[index]) return;
      cart[index].qty = Math.max(1, Math.min(99, Number(input.value) || 1));
      setCart(cart);
    });

    const cartForm = document.querySelector('.table-shopping-cart')?.closest('form');
    if (cartForm) cartForm.addEventListener('submit', event => event.preventDefault());
  }

  function initProductActions() {
    document.addEventListener('click', event => {
      const quickView = event.target.closest('.js-show-modal1');
      if (quickView) updateModalFromCard(quickView);
    }, true);

    document.addEventListener('click', event => {
      const buyNow = event.target.closest('.js-buy-now');
      if (buyNow) {
        event.preventDefault();
        addToCart(getProductFromDetail(buyNow));
        location.href = 'checkout.html';
        return;
      }

      const addButton = event.target.closest('.js-addcart-detail');
      if (addButton) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        addToCart(getProductFromDetail(addButton));
        location.href = 'shoping-cart.html';
        return;
      }

      const wishButton = event.target.closest('.js-addwish-b2, .js-addwish-detail');
      if (wishButton) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        const card = wishButton.closest('.block2');
        if (card) toggleWishlist(getProductFromCard(card));
        else {
          const detailButton = wishButton.closest('.p-r-50, .col-md-6.col-lg-5, .js-modal1') || document;
          const fake = detailButton.querySelector('.js-addcart-detail') || wishButton;
          toggleWishlist(getProductFromDetail(fake));
        }
      }
    }, true);
  }


  function renderWishlistPage() {
    const grid = document.querySelector('#coza-wishlist-grid');
    if (!grid) return;
    const list = getWishlist();
    if (!list.length) {
      grid.innerHTML = '<div class="col-12"><p class="stext-102 cl6 p-t-20">Your wishlist is empty. Explore the shop and save your favourite pieces.</p><a href="product.html" class="flex-c-m stext-101 cl0 size-103 bg1 bor1 hov-btn1 p-lr-15 trans-04 m-t-20">Explore Shop</a></div>';
      return;
    }
    grid.innerHTML = list.map((item, index) => `
      <div class="col-sm-6 col-md-4 col-lg-3 p-b-35">
        <div class="block2">
          <div class="block2-pic hov-img0"><img src="${safe(item.image)}" alt="${safe(item.name)}"><button type="button" class="block2-btn flex-c-m stext-103 cl2 size-102 bg0 bor2 hov-btn1 p-lr-15 trans-04" data-wishlist-add="${index}">Add to Cart</button></div>
          <div class="block2-txt flex-w flex-t p-t-14"><div class="block2-txt-child1 flex-col-l"><a href="product-detail.html" class="stext-104 cl4 hov-cl1 trans-04 p-b-6">${safe(item.name)}</a><span class="stext-105 cl3">${money(item.price)}</span><button type="button" class="coza-remove" data-wishlist-remove="${index}">Remove from Wishlist</button></div></div>
        </div>
      </div>`).join('');
  }

  function initCheckout() {
    const form = document.querySelector('#coza-checkout-form');
    if (!form) return;
    const cart = getCart();
    const summary = document.querySelector('#coza-checkout-summary');
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const coupon = read(COUPON_KEY, '');
    const discount = coupon === 'WELCOME10' ? subtotal * .1 : 0;
    const shipping = subtotal === 0 || subtotal >= 100 ? 0 : SHIPPING;
    const total = subtotal - discount + shipping;
    if (summary) {
      summary.innerHTML = cart.length ? cart.map(item => `<div class="coza-checkout-item"><span>${safe(item.name)} × ${Number(item.qty)}</span><strong>${money(item.price * item.qty)}</strong></div>`).join('') : '<p>Your cart is empty. <a href="product.html" class="cl1">Browse products</a>.</p>';
      summary.insertAdjacentHTML('beforeend', `<div class="coza-checkout-item"><span>Subtotal</span><strong>${money(subtotal)}</strong></div><div class="coza-checkout-item"><span>Shipping</span><strong>${money(shipping)}</strong></div>${discount ? `<div class="coza-checkout-item"><span>WELCOME10 discount</span><strong>−${money(discount)}</strong></div>` : ''}<div class="coza-checkout-total"><span>Total</span><strong>${money(total)}</strong></div>`);
    }
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = !cart.length;
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!cart.length) { notify('Your cart is empty'); return; }
      if (!form.reportValidity()) return;
      const order = {
        id: 'COZA-' + Date.now().toString().slice(-8),
        createdAt: new Date().toISOString(),
        customer: Object.fromEntries(new FormData(form).entries()),
        items: cart,
        total,
        payment: new FormData(form).get('payment') || 'Cash on delivery'
      };
      const orders = read('cozastore_orders_v1', []);
      orders.unshift(order);
      write('cozastore_orders_v1', orders);
      write(CART_KEY, []);
      write(COUPON_KEY, '');
      const content = document.querySelector('#coza-checkout-content');
      if (content) content.innerHTML = `<div class="coza-order-success"><div class="coza-success-mark">✓</div><h2>Thank you for your order!</h2><p>Your demo order has been placed successfully.</p><h4>${safe(order.id)}</h4><p>Order total: <strong>${money(total)}</strong></p><a class="flex-c-m stext-101 cl0 size-101 bg1 bor1 hov-btn1 p-lr-15 trans-04" href="product.html">Continue Shopping</a></div>`;
    });
  }

  function initAccountNavigation() {
    const session = read(SESSION_KEY, null);
    document.querySelectorAll('.main-menu, .main-menu-m').forEach(menu => {
      if (menu.querySelector('[data-coza-account-link]')) return;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = session ? '#logout' : 'login.html';
      link.textContent = session ? 'Log out' : 'Account';
      link.dataset.cozaAccountLink = '';
      item.appendChild(link);
      menu.appendChild(item);
    });

    document.querySelectorAll('a').forEach(link => {
      if (text(link.textContent).toLowerCase() === 'my account') {
        link.href = session ? '#logout' : 'login.html';
        if (session) link.textContent = 'Log out';
      }
      if (session && link.getAttribute('href') === '#logout') {
        link.addEventListener('click', event => {
          event.preventDefault();
          localStorage.removeItem(SESSION_KEY);
          window.location.href = 'index.html';
        });
      }
    });
  }

  async function hashPassword(password, salt) {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits({
      name: 'PBKDF2',
      salt: new TextEncoder().encode(salt),
      iterations: 120000,
      hash: 'SHA-256'
    }, key, 256);
    return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function createSalt() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function initAuthForms() {
    document.querySelectorAll('[data-auth-form]').forEach(form => {
      form.reset();
      form.querySelectorAll('input').forEach(input => {
        input.value = '';
      });
      window.setTimeout(() => {
        form.querySelectorAll('input').forEach(input => {
          input.value = '';
        });
      }, 100);

      const message = form.querySelector('[data-auth-message]');
      const password = form.elements.namedItem('password');
      const confirmation = form.elements.namedItem('confirmPassword');
      const submit = form.querySelector('button[type="submit"]');

      const validatePassword = () => {
        if (password && confirmation) {
          confirmation.setCustomValidity(confirmation.value && confirmation.value !== password.value ? 'Passwords do not match.' : '');
        }
      };

      form.addEventListener('input', () => {
        validatePassword();
        if (message) message.textContent = '';
      });

      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        if (submit) submit.disabled = true;
        if (message) message.textContent = '';

        try {
          if (!crypto.subtle || !crypto.getRandomValues) {
            throw new Error('Secure browser cryptography is unavailable. Open the site on localhost to use accounts.');
          }

          const email = text(form.elements.namedItem('email').value).toLowerCase();
          const accounts = read(ACCOUNTS_KEY, []);
          if (!Array.isArray(accounts)) {
            throw new Error('Saved account data is invalid. Clear this site’s browser data and try again.');
          }

          if (form.dataset.authForm === 'signup') {
            const name = text(form.elements.namedItem('name').value);
            if (accounts.some(account => account.email === email)) {
              throw new Error('An account with this email already exists. Please log in instead.');
            }
            const salt = createSalt();
            accounts.push({ name, email, salt, passwordHash: await hashPassword(password.value, salt) });
            write(ACCOUNTS_KEY, accounts);
            write(SESSION_KEY, { name, email });
          } else {
            const account = accounts.find(item => item.email === email);
            if (!account || await hashPassword(password.value, account.salt) !== account.passwordHash) {
              throw new Error('Email or password is incorrect.');
            }
            write(SESSION_KEY, { name: account.name, email: account.email });
          }

          window.location.href = 'index.html';
        } catch (error) {
          if (message) message.textContent = error.message || 'Could not complete the account request. Please try again.';
        } finally {
          if (submit) submit.disabled = false;
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    refreshCartUI();
    initSearch();
    initProductLinks();
    initProductDetail();
    initCartActions();
    initProductActions();
    initCheckout();
    initAccountNavigation();
    initAuthForms();

    document.querySelectorAll('.zmdi-favorite-outline').forEach(icon => {
      const link = icon.closest('a');
      if (link) { link.href = 'wishlist.html'; link.classList.add('js-wishlist-link'); }
    });
    document.querySelectorAll('a[href="#"]').forEach(link => {
      if (!link.classList.contains('js-addwish-b2') && !link.classList.contains('js-addwish-detail') && !link.classList.contains('js-show-modal1') && !link.classList.contains('js-hide-cart') && !link.classList.contains('js-hide-modal1')) {
        const label = text(link.textContent).toLowerCase();
        if (['women', 'men', 'bag', 'shoes', 'watches', 'fashion', 'lifestyle', 'denim'].includes(label)) {
          link.href = 'product.html';
        }
      }
    });
  });
})();
