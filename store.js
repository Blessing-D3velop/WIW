// ========================================
// STORE.JS - E-commerce functionality for Women in Wellness Spa
// ========================================

// Global state
const StoreState = {
  products: [],
  categories: [],
  filteredProducts: [],
  cart: [],
  wishlist: [],
  currentProduct: null,
  currentModalImageIndex: 0,
  productsPerPage: 12,
  currentPage: 1,
  isLoading: false
};

// DOM Elements
const DOM = {
  productGrid: null,
  categoryFilter: null,
  sortFilter: null,
  loadMoreBtn: null,
  loadMoreWrap: null,
  cartToggle: null,
  cartSidebar: null,
  cartOverlay: null,
  cartClose: null,
  cartItems: null,
  cartCount: null,
  cartSubtotal: null,
  cartTotal: null,
  checkoutBtn: null,
  productModal: null,
  modalOverlay: null,
  modalClose: null,
  modalContent: null,
  checkoutModal: null,
  checkoutOverlay: null,
  checkoutClose: null,
  checkoutContent: null,
  bookingPaymentModal: null,
  bookingPaymentOverlay: null,
  bookingPaymentClose: null,
  bookingPaymentContent: null,
  toastContainer: null
};

// ========================================
// INITIALIZATION
// ========================================

document.addEventListener('DOMContentLoaded', async () => {
  initializeDOM();
  await loadProducts();
  initializeEventListeners();
  loadCartFromStorage();
  loadWishlistFromStorage();
  updateCartUI();
  populateCategoryFilter();
  renderProducts();
});

// ========================================
// DOM INITIALIZATION
// ========================================

function initializeDOM() {
  DOM.productGrid = document.getElementById('productGrid');
  DOM.categoryFilter = document.getElementById('categoryFilter');
  DOM.sortFilter = document.getElementById('sortFilter');
  DOM.loadMoreBtn = document.getElementById('loadMoreBtn');
  DOM.loadMoreWrap = document.getElementById('loadMoreWrap');
  DOM.cartToggle = document.getElementById('cartToggle');
  DOM.cartSidebar = document.getElementById('cartSidebar');
  DOM.cartOverlay = document.getElementById('cartOverlay');
  DOM.cartClose = document.getElementById('cartClose');
  DOM.cartItems = document.getElementById('cartItems');
  DOM.cartCount = document.getElementById('cartCount');
  DOM.cartSubtotal = document.getElementById('cartSubtotal');
  DOM.cartTotal = document.getElementById('cartTotal');
  DOM.checkoutBtn = document.getElementById('checkoutBtn');
  DOM.productModal = document.getElementById('productModal');
  DOM.modalOverlay = document.getElementById('modalOverlay');
  DOM.modalClose = document.getElementById('modalClose');
  DOM.modalContent = document.getElementById('modalContent');
  DOM.checkoutModal = document.getElementById('checkoutModal');
  DOM.checkoutOverlay = document.getElementById('checkoutOverlay');
  DOM.checkoutClose = document.getElementById('checkoutClose');
  DOM.checkoutContent = document.getElementById('checkoutContent');
  DOM.bookingPaymentModal = document.getElementById('bookingPaymentModal');
  DOM.bookingPaymentOverlay = document.getElementById('bookingPaymentOverlay');
  DOM.bookingPaymentClose = document.getElementById('bookingPaymentClose');
  DOM.bookingPaymentContent = document.getElementById('bookingPaymentContent');
  DOM.toastContainer = document.getElementById('toastContainer');
}

// ========================================
// PRODUCT LOADING
// ========================================

async function loadProducts() {
  try {
    // In production, fetch from Supabase/API
    // const response = await fetch('/api/products');
    // const data = await response.json();

    // For now, load from local JSON
    const response = await fetch('products.json');
    const data = await response.json();

    StoreState.products = data.products;
    StoreState.categories = data.categories;
    StoreState.filteredProducts = [...StoreState.products];
  } catch (error) {
    console.error('Failed to load products:', error);
    showToast('Failed to load products. Please refresh the page.', 'error');
  }
}

function populateCategoryFilter() {
  if (!DOM.categoryFilter) return;

  StoreState.categories.forEach(cat => {
    const option = document.createElement('option');
    option.value = cat.id;
    option.textContent = cat.name;
    DOM.categoryFilter.appendChild(option);
  });
}

// ========================================
// PRODUCT RENDERING
// ========================================

function renderProducts() {
  if (!DOM.productGrid) return;

  const start = 0;
  const end = StoreState.currentPage * StoreState.productsPerPage;
  const productsToShow = StoreState.filteredProducts.slice(start, end);

  if (StoreState.currentPage === 1) {
    DOM.productGrid.innerHTML = '';
  }

  productsToShow.forEach(product => {
    const card = createProductCard(product);
    DOM.productGrid.appendChild(card);
  });

  // Show/hide load more button
  if (end < StoreState.filteredProducts.length) {
    DOM.loadMoreWrap.style.display = 'block';
  } else {
    DOM.loadMoreWrap.style.display = 'none';
  }

  // Trigger fade-in animation
  requestAnimationFrame(() => {
    DOM.productGrid.querySelectorAll('.product-card:not(.show)').forEach((card, i) => {
      setTimeout(() => card.classList.add('show'), i * 50);
    });
  });
}

function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'product-card fade';
  card.dataset.productId = product.id;
  card.setAttribute('role', 'listitem');

  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const discountPercent = hasDiscount ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;

  card.innerHTML = `
    ${product.featured ? '<span class="product-badge featured">Featured</span>' : ''}
    ${hasDiscount ? `<span class="product-badge sale">-${discountPercent}%</span>` : ''}
    <div class="product-image">
      <img src="${product.images[0]}" alt="${product.name}" loading="lazy" decoding="async">
      <span class="product-quick-view">Quick View</span>
    </div>
    <div class="product-info">
      <p class="product-category">${getCategoryName(product.category)}</p>
      <h3 class="product-name">${product.name}</h3>
      <div class="product-rating">
        <div class="stars">${renderStars(product.rating)}</div>
        <span class="count">(${product.reviewCount})</span>
      </div>
      <div class="product-price">
        <span class="current">R${product.price.toFixed(0)}</span>
        ${hasDiscount ? `<span class="original">R${product.originalPrice.toFixed(0)}</span>` : ''}
      </div>
      <div class="product-actions">
        <button class="btn-add-cart" ${product.stock <= 0 ? 'disabled' : ''} data-id="${product.id}">
          ${product.stock <= 0 ? 'Out of Stock' : 'Add to Cart'}
        </button>
        <button class="btn-wishlist ${StoreState.wishlist.includes(product.id) ? 'active' : ''}" data-id="${product.id}" aria-label="${StoreState.wishlist.includes(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}">
          <i class="fa${StoreState.wishlist.includes(product.id) ? '-solid' : '-regular'} fa-heart"></i>
        </button>
      </div>
    </div>
  `;

  // Quick view click
  card.querySelector('.product-image').addEventListener('click', () => openProductModal(product.id));
  card.querySelector('.product-quick-view').addEventListener('click', (e) => {
    e.stopPropagation();
    openProductModal(product.id);
  });

  // Add to cart
  card.querySelector('.btn-add-cart').addEventListener('click', (e) => {
    e.stopPropagation();
    addToCart(product.id);
  });

  // Wishlist
  card.querySelector('.btn-wishlist').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleWishlist(product.id, e.currentTarget);
  });

  return card;
}

function getCategoryName(categoryId) {
  const cat = StoreState.categories.find(c => c.id === categoryId);
  return cat ? cat.name : categoryId;
}

function renderStars(rating) {
  const fullStars = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  let html = '';
  for (let i = 0; i < 5; i++) {
    if (i < fullStars) {
      html += '<i class="fa-solid fa-star"></i>';
    } else if (i === fullStars && hasHalf) {
      html += '<i class="fa-solid fa-star-half-stroke"></i>';
    } else {
      html += '<i class="fa-regular fa-star"></i>';
    }
  }
  return html;
}

// ========================================
// FILTERING & SORTING
// ========================================

function initializeEventListeners() {
  // Category filter
  if (DOM.categoryFilter) {
    DOM.categoryFilter.addEventListener('change', handleFilterChange);
  }

  // Sort filter
  if (DOM.sortFilter) {
    DOM.sortFilter.addEventListener('change', handleFilterChange);
  }

  // Load more
  if (DOM.loadMoreBtn) {
    DOM.loadMoreBtn.addEventListener('click', () => {
      StoreState.currentPage++;
      renderProducts();
    });
  }

  // Cart toggle
  if (DOM.cartToggle) {
    DOM.cartToggle.addEventListener('click', (e) => {
      e.preventDefault();
      toggleCart();
    });
  }

  // Cart close
  if (DOM.cartClose) {
    DOM.cartClose.addEventListener('click', closeCart);
  }
  if (DOM.cartOverlay) {
    DOM.cartOverlay.addEventListener('click', closeCart);
  }

  // Product modal
  if (DOM.modalClose) {
    DOM.modalClose.addEventListener('click', closeProductModal);
  }
  if (DOM.modalOverlay) {
    DOM.modalOverlay.addEventListener('click', closeProductModal);
  }

  // Checkout modal
  if (DOM.checkoutClose) {
    DOM.checkoutClose.addEventListener('click', closeCheckoutModal);
  }
  if (DOM.checkoutOverlay) {
    DOM.checkoutOverlay.addEventListener('click', closeCheckoutModal);
  }

  // Booking payment modal
  if (DOM.bookingPaymentClose) {
    DOM.bookingPaymentClose.addEventListener('click', closeBookingPaymentModal);
  }
  if (DOM.bookingPaymentOverlay) {
    DOM.bookingPaymentOverlay.addEventListener('click', closeBookingPaymentModal);
  }

  // Checkout button
  if (DOM.checkoutBtn) {
    DOM.checkoutBtn.addEventListener('click', openCheckoutModal);
  }

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (DOM.cartSidebar?.classList.contains('open')) closeCart();
      if (DOM.productModal?.classList.contains('open')) closeProductModal();
      if (DOM.checkoutModal?.classList.contains('open')) closeCheckoutModal();
      if (DOM.bookingPaymentModal?.classList.contains('open')) closeBookingPaymentModal();
    }
  });
}

function handleFilterChange() {
  StoreState.currentPage = 1;
  applyFilters();
  renderProducts();
}

function applyFilters() {
  let filtered = [...StoreState.products];

  // Category filter
  const category = DOM.categoryFilter?.value;
  if (category && category !== 'all') {
    filtered = filtered.filter(p => p.category === category);
  }

  // Sort
  const sort = DOM.sortFilter?.value;
  switch (sort) {
    case 'price-asc':
      filtered.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      filtered.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      filtered.sort((a, b) => b.rating - a.rating);
      break;
    case 'newest':
      filtered.sort((a, b) => b.id.localeCompare(a.id));
      break;
    case 'featured':
    default:
      filtered.sort((a, b) => (b.featured === a.featured) ? 0 : b.featured ? 1 : -1);
      break;
  }

  StoreState.filteredProducts = filtered;
}

// ========================================
// CART MANAGEMENT
// ========================================

function addToCart(productId, quantity = 1) {
  const product = StoreState.products.find(p => p.id === productId);
  if (!product) return;

  if (product.stock <= 0) {
    showToast('This product is out of stock', 'error');
    return;
  }

  const existingItem = StoreState.cart.find(item => item.id === productId);

  if (existingItem) {
    if (existingItem.quantity + quantity > product.stock) {
      showToast(`Only ${product.stock} items available`, 'error');
      return;
    }
    existingItem.quantity += quantity;
  } else {
    if (quantity > product.stock) {
      showToast(`Only ${product.stock} items available`, 'error');
      return;
    }
    StoreState.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.images[0],
      quantity: quantity,
      maxStock: product.stock
    });
  }

  saveCartToStorage();
  updateCartUI();
  showToast(`${product.name} added to cart`, 'success');

  // Open cart sidebar on mobile
  if (window.innerWidth < 768) {
    openCart();
  }
}

function removeFromCart(productId) {
  StoreState.cart = StoreState.cart.filter(item => item.id !== productId);
  saveCartToStorage();
  updateCartUI();
}

function updateCartQuantity(productId, quantity) {
  const item = StoreState.cart.find(item => item.id === productId);
  const product = StoreState.products.find(p => p.id === productId);

  if (!item || !product) return;

  if (quantity <= 0) {
    removeFromCart(productId);
    return;
  }

  if (quantity > product.stock) {
    showToast(`Only ${product.stock} items available`, 'error');
    updateCartUI(); // Reset to current quantity
    return;
  }

  item.quantity = quantity;
  saveCartToStorage();
  updateCartUI();
}

function getCartSubtotal() {
  return StoreState.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function getCartItemCount() {
  return StoreState.cart.reduce((sum, item) => sum + item.quantity, 0);
}

function updateCartUI() {
  // Update cart count
  if (DOM.cartCount) {
    DOM.cartCount.textContent = getCartItemCount();
    DOM.cartCount.style.display = getCartItemCount() > 0 ? 'flex' : 'none';
  }

  // Update cart items
  if (DOM.cartItems) {
    if (StoreState.cart.length === 0) {
      DOM.cartItems.innerHTML = `
        <div class="cart-empty">
          <i class="fa-regular fa-bag-shopping"></i>
          <p>Your cart is empty</p>
          <a href="#store" class="btn btn-outline" onclick="closeCart()">Continue Shopping</a>
        </div>
      `;
    } else {
      DOM.cartItems.innerHTML = StoreState.cart.map(item => `
        <div class="cart-item" data-id="${item.id}">
          <img src="${item.image}" alt="${item.name}" class="cart-item-img" loading="lazy">
          <div class="cart-item-details">
            <h4 class="cart-item-name">${item.name}</h4>
            <div class="cart-item-price">R${item.price.toFixed(0)}</div>
            <div class="cart-item-qty">
              <button class="cart-qty-btn" data-action="decrease" ${item.quantity <= 1 ? 'disabled' : ''} aria-label="Decrease quantity">−</button>
              <input type="number" class="cart-qty-input" value="${item.quantity}" min="1" max="${item.maxStock}" readonly>
              <button class="cart-qty-btn" data-action="increase" ${item.quantity >= item.maxStock ? 'disabled' : ''} aria-label="Increase quantity">+</button>
            </div>
          </div>
          <button class="cart-item-remove" aria-label="Remove ${item.name} from cart">
            <i class="fa-regular fa-trash-can"></i> Remove
          </button>
        </div>
      `).join('');

      // Add event listeners to cart items
      DOM.cartItems.querySelectorAll('.cart-qty-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const itemEl = e.target.closest('.cart-item');
          const productId = itemEl.dataset.id;
          const action = e.target.dataset.action;
          const item = StoreState.cart.find(i => i.id === productId);
          if (item) {
            updateCartQuantity(productId, action === 'increase' ? item.quantity + 1 : item.quantity - 1);
          }
        });
      });

      DOM.cartItems.querySelectorAll('.cart-item-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const itemEl = e.target.closest('.cart-item');
          const productId = itemEl.dataset.id;
          removeFromCart(productId);
          showToast('Item removed from cart', 'info');
        });
      });
    }
  }

  // Update totals
  const subtotal = getCartSubtotal();
  if (DOM.cartSubtotal) DOM.cartSubtotal.textContent = `R${subtotal.toFixed(2)}`;
  if (DOM.cartTotal) DOM.cartTotal.textContent = `R${subtotal.toFixed(2)}`;

  // Enable/disable checkout button
  if (DOM.checkoutBtn) {
    DOM.checkoutBtn.disabled = StoreState.cart.length === 0;
  }
}

function openCart() {
  DOM.cartSidebar?.classList.add('open');
  lockScroll();
}

function closeCart() {
  DOM.cartSidebar?.classList.remove('open');
  unlockScroll();
}

function toggleCart() {
  if (DOM.cartSidebar?.classList.contains('open')) {
    closeCart();
  } else {
    openCart();
  }
}

function saveCartToStorage() {
  localStorage.setItem('wws_cart', JSON.stringify(StoreState.cart));
}

function loadCartFromStorage() {
  const saved = localStorage.getItem('wws_cart');
  if (saved) {
    try {
      StoreState.cart = JSON.parse(saved);
    } catch (e) {
      StoreState.cart = [];
    }
  }
}

// ========================================
// WISHLIST MANAGEMENT
// ========================================

function toggleWishlist(productId, btn) {
  const index = StoreState.wishlist.indexOf(productId);
  const product = StoreState.products.find(p => p.id === productId);

  if (index > -1) {
    StoreState.wishlist.splice(index, 1);
    btn.classList.remove('active');
    btn.innerHTML = '<i class="fa-regular fa-heart"></i>';
    btn.setAttribute('aria-label', 'Add to wishlist');
    if (product) showToast(`${product.name} removed from wishlist`, 'info');
  } else {
    StoreState.wishlist.push(productId);
    btn.classList.add('active');
    btn.innerHTML = '<i class="fa-solid fa-heart"></i>';
    btn.setAttribute('aria-label', 'Remove from wishlist');
    if (product) showToast(`${product.name} added to wishlist`, 'success');
  }

  saveWishlistToStorage();
}

function saveWishlistToStorage() {
  localStorage.setItem('wws_wishlist', JSON.stringify(StoreState.wishlist));
}

function loadWishlistFromStorage() {
  const saved = localStorage.getItem('wws_wishlist');
  if (saved) {
    try {
      StoreState.wishlist = JSON.parse(saved);
    } catch (e) {
      StoreState.wishlist = [];
    }
  }
}

// ========================================
// PRODUCT MODAL
// ========================================

function openProductModal(productId) {
  const product = StoreState.products.find(p => p.id === productId);
  if (!product) return;

  StoreState.currentProduct = product;
  StoreState.currentModalImageIndex = 0;

  renderProductModal(product);
  DOM.productModal?.classList.add('open');
  lockScroll();
}

function closeProductModal() {
  DOM.productModal?.classList.remove('open');
  unlockScroll();
  StoreState.currentProduct = null;
}

function renderProductModal(product) {
  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const inWishlist = StoreState.wishlist.includes(product.id);

  DOM.modalContent.innerHTML = `
    <div class="product-modal">
      <div class="product-modal-gallery">
        <img src="${product.images[0]}" alt="${product.name}" class="product-modal-main-img" id="modalMainImg">
        ${product.images.length > 1 ? `
          <div class="product-modal-thumbs">
            ${product.images.map((img, i) => `
              <img src="${img}" alt="${product.name} - view ${i + 1}" class="product-modal-thumb ${i === 0 ? 'active' : ''}" data-index="${i}">
            `).join('')}
          </div>
        ` : ''}
      </div>
      <div class="product-modal-details">
        <p class="product-modal-category">${getCategoryName(product.category)}</p>
        <h2 class="product-modal-name">${product.name}</h2>
        <div class="product-modal-rating">
          <div class="stars">${renderStars(product.rating)}</div>
          <span class="count">${product.reviewCount} reviews</span>
        </div>
        <div class="product-modal-price">
          <span class="current">R${product.price.toFixed(0)}</span>
          ${hasDiscount ? `<span class="original">R${product.originalPrice.toFixed(0)}</span>` : ''}
        </div>
        <p class="product-modal-desc">${product.description}</p>

        <div class="product-modal-meta">
          <div class="meta-item">
            <span class="meta-label">SKU</span>
            <span class="meta-value">${product.sku}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Stock</span>
            <span class="meta-value">${product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</span>
          </div>
          ${product.ingredients ? `
            <div class="meta-item">
              <span class="meta-label">Key Ingredients</span>
              <span class="meta-value">${product.ingredients.split(',').slice(0, 3).join(', ')}...</span>
            </div>
          ` : ''}
        </div>

        <div class="quantity-selector">
          <label for="modalQty">Quantity</label>
          <div class="quantity-input">
            <button class="quantity-btn" id="modalQtyDecrease" ${product.stock <= 0 ? 'disabled' : ''} aria-label="Decrease quantity">−</button>
            <input type="number" id="modalQty" value="1" min="1" max="${product.stock}" readonly>
            <button class="quantity-btn" id="modalQtyIncrease" ${product.stock <= 1 ? 'disabled' : ''} aria-label="Increase quantity">+</button>
          </div>
        </div>

        <div class="product-modal-actions">
          <button class="btn-modal-add" id="modalAddToCart" ${product.stock <= 0 ? 'disabled' : ''}>
            ${product.stock <= 0 ? 'Out of Stock' : 'Add to Cart'}
          </button>
          <button class="btn-modal-wishlist ${inWishlist ? 'active' : ''}" id="modalWishlist" aria-label="${inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}">
            <i class="fa${inWishlist ? '-solid' : '-regular'} fa-heart"></i>
          </button>
        </div>

        <div class="product-modal-tabs">
          <div class="tab-buttons">
            <button class="tab-btn active" data-tab="description">Description</button>
            <button class="tab-btn" data-tab="ingredients">Ingredients</button>
            <button class="tab-btn" data-tab="usage">How to Use</button>
          </div>
          <div class="tab-panel active" id="tabDescription">
            <h4>Product Description</h4>
            <p>${product.description}</p>
          </div>
          <div class="tab-panel" id="tabIngredients">
            <h4>Full Ingredients List</h4>
            <p>${product.ingredients || 'Ingredients information not available for this product.'}</p>
          </div>
          <div class="tab-panel" id="tabUsage">
            <h4>Directions for Use</h4>
            <p>${product.usage || 'Usage instructions not available for this product.'}</p>
          </div>
        </div>
      </div>
    </div>
  `;

  // Thumbnail clicks
  DOM.modalContent.querySelectorAll('.product-modal-thumb').forEach(thumb => {
    thumb.addEventListener('click', () => {
      const index = parseInt(thumb.dataset.index);
      switchModalImage(index);
    });
  });

  // Quantity buttons
  const qtyInput = DOM.modalContent.querySelector('#modalQty');
  DOM.modalContent.querySelector('#modalQtyDecrease')?.addEventListener('click', () => {
    if (qtyInput.value > 1) qtyInput.value = parseInt(qtyInput.value) - 1;
  });
  DOM.modalContent.querySelector('#modalQtyIncrease')?.addEventListener('click', () => {
    if (qtyInput.value < product.stock) qtyInput.value = parseInt(qtyInput.value) + 1;
  });

  // Add to cart
  DOM.modalContent.querySelector('#modalAddToCart')?.addEventListener('click', () => {
    const qty = parseInt(qtyInput.value);
    addToCart(product.id, qty);
    closeProductModal();
  });

  // Wishlist
  DOM.modalContent.querySelector('#modalWishlist')?.addEventListener('click', (e) => {
    toggleWishlist(product.id, e.currentTarget);
  });

  // Tab switching
  DOM.modalContent.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      DOM.modalContent.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      DOM.modalContent.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      DOM.modalContent.querySelector(`#tab${tab.charAt(0).toUpperCase() + tab.slice(1)}`)?.classList.add('active');
    });
  });
}

function switchModalImage(index) {
  const product = StoreState.currentProduct;
  if (!product || index < 0 || index >= product.images.length) return;

  StoreState.currentModalImageIndex = index;
  const mainImg = DOM.modalContent.querySelector('#modalMainImg');
  const thumbs = DOM.modalContent.querySelectorAll('.product-modal-thumb');

  if (mainImg) {
    mainImg.classList.add('fading');
    setTimeout(() => {
      mainImg.src = product.images[index];
      mainImg.alt = `${product.name} - view ${index + 1}`;
      mainImg.classList.remove('fading');
    }, 150);
  }

  thumbs.forEach((thumb, i) => {
    thumb.classList.toggle('active', i === index);
  });
}

// ========================================
// CHECKOUT MODAL
// ========================================

function openCheckoutModal() {
  if (StoreState.cart.length === 0) return;

  renderCheckoutModal();
  DOM.checkoutModal?.classList.add('open');
  lockScroll();
  closeCart();
}

function closeCheckoutModal() {
  DOM.checkoutModal?.classList.remove('open');
  unlockScroll();
}

function renderCheckoutModal() {
  const subtotal = getCartSubtotal();
  const shipping = subtotal >= 1000 ? 0 : 99; // Free shipping over R1000
  const total = subtotal + shipping;

  DOM.checkoutContent.innerHTML = `
    <div class="checkout-container">
      <div class="checkout-steps">
        <div class="step active">Details</div>
        <div class="step">Payment</div>
        <div class="step">Confirm</div>
      </div>

      <form class="checkout-form" id="checkoutForm">
        <div class="form-section">
          <h3>Contact Information</h3>
          <div class="form-row">
            <div class="field">
              <label for="checkoutEmail">Email Address</label>
              <input type="email" id="checkoutEmail" name="email" required placeholder="you@example.com">
            </div>
            <div class="field">
              <label for="checkoutPhone">Phone Number</label>
              <input type="tel" id="checkoutPhone" name="phone" required placeholder="0XX XXX XXXX">
            </div>
          </div>
        </div>

        <div class="form-section">
          <h3>Shipping Address</h3>
          <div class="form-row">
            <div class="field">
              <label for="checkoutFirstName">First Name</label>
              <input type="text" id="checkoutFirstName" name="firstName" required placeholder="John">
            </div>
            <div class="field">
              <label for="checkoutLastName">Last Name</label>
              <input type="text" id="checkoutLastName" name="lastName" required placeholder="Doe">
            </div>
          </div>
          <div class="field full-width">
            <label for="checkoutAddress">Address Line 1</label>
            <input type="text" id="checkoutAddress" name="address" required placeholder="123 Main Street">
          </div>
          <div class="field full-width">
            <label for="checkoutAddress2">Address Line 2 (Optional)</label>
            <input type="text" id="checkoutAddress2" name="address2" placeholder="Apartment, suite, etc.">
          </div>
          <div class="form-row">
            <div class="field">
              <label for="checkoutCity">City</label>
              <input type="text" id="checkoutCity" name="city" required placeholder="Rustenburg">
            </div>
            <div class="field">
              <label for="checkoutProvince">Province</label>
              <select id="checkoutProvince" name="province" required>
                <option value="" disabled selected>Select Province</option>
                <option value="GP">Gauteng</option>
                <option value="NW">North West</option>
                <option value="WC">Western Cape</option>
                <option value="EC">Eastern Cape</option>
                <option value="KZN">KwaZulu-Natal</option>
                <option value="FS">Free State</option>
                <option value="LP">Limpopo</option>
                <option value="MP">Mpumalanga</option>
                <option value="NC">Northern Cape</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="checkoutPostal">Postal Code</label>
              <input type="text" id="checkoutPostal" name="postalCode" required placeholder="2999" maxlength="4">
            </div>
            <div class="field">
              <label for="checkoutCountry">Country</label>
              <input type="text" id="checkoutCountry" name="country" value="South Africa" readonly>
            </div>
          </div>
        </div>

        <div class="form-section">
          <h3>Order Summary</h3>
          <div class="order-summary">
            <div class="order-items" id="checkoutOrderItems">
              ${StoreState.cart.map(item => `
                <div class="order-item">
                  <span>${item.name} × ${item.quantity}</span>
                  <span>R${(item.price * item.quantity).toFixed(2)}</span>
                </div>
              `).join('')}
            </div>
            <div class="order-totals">
              <div class="summary-row"><span>Subtotal</span><span>R${subtotal.toFixed(2)}</span></div>
              <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? 'Free' : 'R' + shipping.toFixed(2)}</span></div>
              <div class="summary-row total"><span>Total</span><span>R${total.toFixed(2)}</span></div>
            </div>
            <div class="payfast-notice">
              <i class="fa-solid fa-shield-halved"></i> Secure payment via PayFast — you'll be redirected to complete payment
            </div>
            <button type="submit" class="btn btn-primary btn-block" style="margin-top: 20px;">Pay R${total.toFixed(2)} with PayFast</button>
          </div>
        </div>
      </form>
    </div>
  `;

  // Form submission
  DOM.checkoutContent.querySelector('#checkoutForm')?.addEventListener('submit', handleCheckoutSubmit);
}

async function handleCheckoutSubmit(e) {
  e.preventDefault();

  const form = e.target;
  const formData = new FormData(form);
  const orderData = {
    items: StoreState.cart.map(item => ({
      productId: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity
    })),
    customer: {
      email: formData.get('email'),
      phone: formData.get('phone'),
      firstName: formData.get('firstName'),
      lastName: formData.get('lastName'),
      address: formData.get('address'),
      address2: formData.get('address2'),
      city: formData.get('city'),
      province: formData.get('province'),
      postalCode: formData.get('postalCode'),
      country: formData.get('country')
    },
    subtotal: getCartSubtotal(),
    shipping: getCartSubtotal() >= 1000 ? 0 : 99,
    total: getCartSubtotal() + (getCartSubtotal() >= 1000 ? 0 : 99),
    currency: 'ZAR',
    status: 'pending_payment',
    createdAt: new Date().toISOString()
  };

  // In production, create order in Supabase and get order ID
  // const order = await createOrder(orderData);
  const orderId = 'ORD-' + Date.now().toString(36).toUpperCase();

  // Initiate PayFast payment
  await initiatePayFastPayment(orderId, orderData);
}

async function initiatePayFastPayment(orderId, orderData) {
  // In production, this would call your backend API to generate PayFast signature
  // For now, simulate the PayFast form submission

  const merchantId = getEnvVar('PAYFAST_MERCHANT_ID') || 'YOUR_MERCHANT_ID';
  const merchantKey = getEnvVar('PAYFAST_MERCHANT_KEY') || 'YOUR_MERCHANT_KEY';
  const passphrase = getEnvVar('PAYFAST_PASSPHRASE') || '';
  const isSandbox = getEnvVar('PAYFAST_SANDBOX') === 'true';

  const payFastUrl = isSandbox
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';

  const returnUrl = `${window.location.origin}/payment-success.html?order=${orderId}`;
  const cancelUrl = `${window.location.origin}/store.html?cancelled=true`;
  const notifyUrl = `${window.location.origin}/api/payfast/notify`; // Your backend endpoint

  // Build PayFast form data
  const pfData = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    return_url: returnUrl,
    cancel_url: cancelUrl,
    notify_url: notifyUrl,
    m_payment_id: orderId,
    amount: orderData.total.toFixed(2),
    item_name: `Women in Wellness Spa Order #${orderId}`,
    item_description: orderData.items.map(i => `${i.name} x${i.quantity}`).join(', '),
    email_address: orderData.customer.email,
    cell_number: orderData.customer.phone,
    name_first: orderData.customer.firstName,
    name_last: orderData.customer.lastName,
    // Custom fields for your reference
    custom_str1: orderId,
    custom_str2: orderData.customer.email,
    custom_str3: JSON.stringify(orderData.items.map(i => ({ id: i.productId, qty: i.quantity })))
  };

  // Generate signature (in production, do this server-side!)
  // For client-side demo, we'll skip signature - but NEVER do this in production
  // const signature = generateSignature(pfData, passphrase);
  // pfData.signature = signature;

  // Create and submit form
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = payFastUrl;
  form.style.display = 'none';

  Object.entries(pfData).forEach(([key, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = value;
    form.appendChild(input);
  });

  document.body.appendChild(form);

  showToast('Redirecting to PayFast...', 'info');

  // Small delay to show toast
  setTimeout(() => {
    form.submit();
  }, 1000);
}

// ========================================
// BOOKING PAYMENT (R200 FEE)
// ========================================

// Call this function from the booking form when user submits
window.openBookingPayment = function(bookingData) {
  renderBookingPaymentModal(bookingData);
  DOM.bookingPaymentModal?.classList.add('open');
  lockScroll();
};

function renderBookingPaymentModal(bookingData) {
  DOM.bookingPaymentContent.innerHTML = `
    <div class="booking-payment-content">
      <div class="booking-payment-icon">
        <i class="fa-solid fa-calendar-check"></i>
      </div>
      <h2>Confirm Your Booking</h2>
      <div class="booking-amount">R200</div>
      <p class="booking-desc">Booking deposit to secure your appointment</p>

      <div class="booking-details">
        <div class="booking-detail"><span class="label">Treatment</span><span class="value">${bookingData.service || 'Selected Treatment'}</span></div>
        <div class="booking-detail"><span class="label">Preferred Date</span><span class="value">${bookingData.date || 'Not specified'}</span></div>
        <div class="booking-detail"><span class="label">Preferred Time</span><span class="value">${bookingData.time || 'Not specified'}</span></div>
        <div class="booking-detail"><span class="label">Name</span><span class="value">${bookingData.name || 'Not provided'}</span></div>
        <div class="booking-detail"><span class="label">Phone</span><span class="value">${bookingData.phone || 'Not provided'}</span></div>
      </div>

      <button class="btn btn-payfast" id="btnPayBookingFee">
        <i class="fa-solid fa-lock"></i> Pay R200 Deposit via PayFast
      </button>

      <div class="secure-badge">
        <i class="fa-solid fa-shield-halved"></i> Secure payment powered by PayFast
      </div>
    </div>
  `;

  DOM.bookingPaymentContent.querySelector('#btnPayBookingFee')?.addEventListener('click', () => {
    initiateBookingPayment(bookingData);
  });
}

function closeBookingPaymentModal() {
  DOM.bookingPaymentModal?.classList.remove('open');
  unlockScroll();
}

async function initiateBookingPayment(bookingData) {
  const bookingId = 'BKG-' + Date.now().toString(36).toUpperCase();

  const merchantId = getEnvVar('PAYFAST_MERCHANT_ID') || 'YOUR_MERCHANT_ID';
  const merchantKey = getEnvVar('PAYFAST_MERCHANT_KEY') || 'YOUR_MERCHANT_KEY';
  const isSandbox = getEnvVar('PAYFAST_SANDBOX') === 'true';

  const payFastUrl = isSandbox
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';

  const returnUrl = `${window.location.origin}/booking-success.html?booking=${bookingId}`;
  const cancelUrl = `${window.location.origin}/index.html#booking?cancelled=true`;
  const notifyUrl = `${window.location.origin}/api/payfast/booking-notify`;

  const pfData = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    return_url: returnUrl,
    cancel_url: cancelUrl,
    notify_url: notifyUrl,
    m_payment_id: bookingId,
    amount: '200.00',
    item_name: 'Women in Wellness Spa - Booking Deposit',
    item_description: `Booking deposit for ${bookingData.service || 'treatment'} on ${bookingData.date || 'selected date'}`,
    email_address: bookingData.email || 'customer@example.com',
    cell_number: bookingData.phone || '0000000000',
    name_first: bookingData.name?.split(' ')[0] || 'Customer',
    name_last: bookingData.name?.split(' ').slice(1).join(' ') || '',
    custom_str1: bookingId,
    custom_str2: bookingData.service || '',
    custom_str3: bookingData.date || ''
  };

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = payFastUrl;
  form.style.display = 'none';

  Object.entries(pfData).forEach(([key, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = value;
    form.appendChild(input);
  });

  document.body.appendChild(form);

  showToast('Redirecting to PayFast for booking deposit...', 'info');

  setTimeout(() => {
    form.submit();
  }, 1000);
}

// ========================================
// UTILITY FUNCTIONS
// ========================================

function getEnvVar(key) {
  // In production, these would come from your backend or build-time injection
  // For now, return placeholder - you'll configure these in your Vessel/hosting env
  const envMap = {
    'PAYFAST_MERCHANT_ID': 'YOUR_MERCHANT_ID',
    'PAYFAST_MERCHANT_KEY': 'YOUR_MERCHANT_KEY',
    'PAYFAST_PASSPHRASE': '',
    'PAYFAST_SANDBOX': 'true',
    'SUPABASE_URL': 'YOUR_SUPABASE_URL',
    'SUPABASE_ANON_KEY': 'YOUR_SUPABASE_ANON_KEY'
  };
  return envMap[key];
}

function lockScroll() {
  document.documentElement.classList.add('no-scroll');
  document.body.classList.add('no-scroll');
}

function unlockScroll() {
  document.documentElement.classList.remove('no-scroll');
  document.body.classList.remove('no-scroll');
}

function showToast(message, type = 'info') {
  if (!DOM.toastContainer) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icons = {
    success: 'fa-solid fa-circle-check',
    error: 'fa-solid fa-circle-xmark',
    info: 'fa-solid fa-circle-info'
  };

  toast.innerHTML = `
    <i class="toast-icon ${icons[type] || icons.info}"></i>
    <span class="toast-message">${message}</span>
    <button class="toast-close" aria-label="Dismiss">&times;</button>
  `;

  DOM.toastContainer.appendChild(toast);

  toast.querySelector('.toast-close').addEventListener('click', () => {
    toast.style.animation = 'slideIn .3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  });

  // Auto remove after 5 seconds
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.animation = 'slideIn .3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    }
  }, 5000);
}

// ========================================
// SUPABASE INTEGRATION (for admin dashboard)
// ========================================

// Initialize Supabase client (call this in admin dashboard)
window.initSupabase = function() {
  const supabaseUrl = getEnvVar('SUPABASE_URL');
  const supabaseKey = getEnvVar('SUPABASE_ANON_KEY');

  if (typeof supabase !== 'undefined' && supabaseUrl && supabaseKey) {
    return supabase.createClient(supabaseUrl, supabaseKey);
  }
  return null;
};

// Export functions for use in other files
window.StoreState = StoreState;
window.addToCart = addToCart;
window.openProductModal = openProductModal;
window.openBookingPayment = openBookingPayment;
window.showToast = showToast;