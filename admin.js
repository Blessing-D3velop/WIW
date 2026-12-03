// ========================================
// ADMIN.JS - Admin Dashboard functionality
// ========================================

// Supabase initialization
let supabase = null;

// Global state
const AdminState = {
  products: [],
  orders: [],
  bookings: [],
  gallery: [],
  settings: {},
  filters: {
    search: '',
    category: '',
    status: '',
    date: ''
  }
};

// DOM Elements
const DOM = {
  // Sidebar & navigation
  sidebar: null,
  navLinks: null,

  // Tables
  productsTable: null,
  productsBody: null,
  ordersTable: null,
  ordersBody: null,
  bookingsTable: null,
  bookingsBody: null,
  lowStockTable: null,
  lowStockBody: null,
  recentOrdersTable: null,
  recentOrdersBody: null,
  recentBookingsTable: null,
  recentBookingsBody: null,

  // Filters
  productSearch: null,
  productCategoryFilter: null,
  productStatusFilter: null,
  orderSearch: null,
  orderStatusFilter: null,
  orderDateFilter: null,
  bookingSearch: null,
  bookingStatusFilter: null,
  bookingDateFilter: null,

  // Add/Edit forms
  addProductBtn: null,

  // Gallery
  uploadGalleryBtn: null,
  galleryModal: null,
  galleryModalOverlay: null,
  galleryModalClose: null,
  galleryDropzone: null,
  galleryMultiFileInput: null,
  galleryUploadPreview: null,
  galleryUploadConfirm: null,
  galleryUploadCancel: null,
  uploadCount: null,

  // Counts
  productsCount: null,
  ordersCount: null,
  bookingsCount: null,
  galleryCount: null,

  // Stats
  statProducts: null,
  statOrders: null,
  statRevenue: null,
  statBookings: null,

  // Toast
  toastContainer: null
};

// Selected files for gallery upload
let selectedGalleryFiles = [];

// ========================================
// INITIALIZATION
// ========================================

document.addEventListener('DOMContentLoaded', async () => {
  initializeDOM();
  initializeSupabase();
  initializeEventListeners();

  // Load initial data
  await loadInitialData();

  // Set up tab switching
  setupTabNavigation();
});

// ========================================
// DOM INITIALIZATION
// ========================================

function initializeDOM() {
  // Sidebar
  DOM.sidebar = document.getElementById('adminSidebar');
  DOM.navLinks = document.querySelectorAll('.admin-nav-link');

  // Tables
  DOM.productsTable = document.getElementById('productsTable');
  DOM.productsBody = document.getElementById('productsBody');
  DOM.ordersTable = document.getElementById('ordersTable');
  DOM.ordersBody = document.getElementById('ordersBody');
  DOM.bookingsTable = document.getElementById('bookingsTable');
  DOM.bookingsBody = document.getElementById('bookingsBody');
  DOM.lowStockTable = document.getElementById('lowStockTable');
  DOM.lowStockBody = document.getElementById('lowStockBody');
  DOM.recentOrdersTable = document.getElementById('recentOrdersTable');
  DOM.recentOrdersBody = document.getElementById('recentOrdersBody');
  DOM.recentBookingsTable = document.getElementById('recentBookingsTable');
  DOM.recentBookingsBody = document.getElementById('recentBookingsBody');

  // Filters
  DOM.productSearch = document.getElementById('productSearch');
  DOM.productCategoryFilter = document.getElementById('productCategoryFilter');
  DOM.productStatusFilter = document.getElementById('productStatusFilter');
  DOM.orderSearch = document.getElementById('orderSearch');
  DOM.orderStatusFilter = document.getElementById('orderStatusFilter');
  DOM.orderDateFilter = document.getElementById('orderDateFilter');
  DOM.bookingSearch = document.getElementById('bookingSearch');
  DOM.bookingStatusFilter = document.getElementById('bookingStatusFilter');
  DOM.bookingDateFilter = document.getElementById('bookingDateFilter');

  // Buttons
  DOM.addProductBtn = document.getElementById('addProductBtn');
  DOM.uploadGalleryBtn = document.getElementById('uploadGalleryBtn');

  // Gallery Modal Elements
  DOM.galleryModal = document.getElementById('galleryModal');
  DOM.galleryModalOverlay = document.getElementById('galleryModalOverlay');
  DOM.galleryModalClose = document.getElementById('galleryModalClose');
  DOM.galleryDropzone = document.getElementById('galleryUploadArea');
  DOM.galleryMultiFileInput = document.getElementById('galleryMultiFileInput');
  DOM.galleryUploadPreview = document.getElementById('galleryUploadPreview');
  DOM.galleryUploadConfirm = document.getElementById('galleryUploadConfirm');
  DOM.galleryUploadCancel = document.getElementById('galleryUploadCancel');
  DOM.uploadCount = document.getElementById('uploadCount');

  // Counts
  DOM.productsCount = document.getElementById('productsCount');
  DOM.ordersCount = document.getElementById('ordersCount');
  DOM.bookingsCount = document.getElementById('bookingsCount');
  DOM.galleryCount = document.getElementById('galleryCount');

  // Stats
  DOM.statProducts = document.getElementById('statProducts');
  DOM.statOrders = document.getElementById('statOrders');
  DOM.statRevenue = document.getElementById('statRevenue');
  DOM.statBookings = document.getElementById('statBookings');

  // Toast
  DOM.toastContainer = document.getElementById('toastContainer');
}

function initializeSupabase() {
  const supabaseUrl = getEnvVar('SUPABASE_URL');
  const supabaseKey = getEnvVar('SUPABASE_ANON_KEY');

  if (supabaseUrl && supabaseKey && typeof window.supabase !== 'undefined') {
    supabase = window.supabase.createClient(supabaseUrl, supabaseKey);
  }
}

function initializeEventListeners() {
  // Tab navigation
  DOM.navLinks?.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      switchTab(e.currentTarget.dataset.tab);
    });
  });

  // Sidebar toggle for mobile
  document.getElementById('hamburger')?.addEventListener('click', toggleSidebar);
  document.getElementById('mobileMenuClose')?.addEventListener('click', closeMobileMenu);
  document.getElementById('mobileMenu')?.querySelectorAll('a')?.forEach(a => {
    a.addEventListener('click', closeMobileMenu);
  });

  // Product filters
  DOM.productSearch?.addEventListener('input', debounce(loadProducts, 300));
  DOM.productCategoryFilter?.addEventListener('change', loadProducts);
  DOM.productStatusFilter?.addEventListener('change', loadProducts);

  // Order filters
  DOM.orderSearch?.addEventListener('input', debounce(loadOrders, 300));
  DOM.orderStatusFilter?.addEventListener('change', loadOrders);
  DOM.orderDateFilter?.addEventListener('change', loadOrders);

  // Booking filters
  DOM.bookingSearch?.addEventListener('input', debounce(loadBookings, 300));
  DOM.bookingStatusFilter?.addEventListener('change', loadBookings);
  DOM.bookingDateFilter?.addEventListener('change', loadBookings);

  // Buttons
  DOM.addProductBtn?.addEventListener('click', openAddProductModal);
  DOM.uploadGalleryBtn?.addEventListener('click', openGalleryUploadModal);

  // Logout button
  document.getElementById('logoutBtn')?.addEventListener('click', logout);

  // Gallery Upload Handlers
  setupGalleryUploadEvents();
}

// ========================================
// GALLERY UPLOAD FUNCTIONALITY
// ========================================

function setupGalleryUploadEvents() {
  // Open modal button
  DOM.uploadGalleryBtn?.addEventListener('click', openGalleryUploadModal);

  // Close modal
  DOM.galleryModalClose?.addEventListener('click', closeGalleryUploadModal);
  DOM.galleryModalOverlay?.addEventListener('click', closeGalleryUploadModal);
  DOM.galleryUploadCancel?.addEventListener('click', closeGalleryUploadModal);

  // Dropzone click -> trigger file input
  DOM.galleryDropzone?.addEventListener('click', () => {
    DOM.galleryMultiFileInput?.click();
  });

  // File input change
  DOM.galleryMultiFileInput?.addEventListener('change', handleFileSelect);

  // Drag and drop
  if (DOM.galleryDropzone) {
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      DOM.galleryDropzone.addEventListener(eventName, preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      DOM.galleryDropzone.addEventListener(eventName, highlightDropzone, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      DOM.galleryDropzone.addEventListener(eventName, unhighlightDropzone, false);
    });

    DOM.galleryDropzone.addEventListener('drop', handleFileDrop, false);
  }

  // Confirm upload button
  DOM.galleryUploadConfirm?.addEventListener('click', handleGalleryUploadSubmit);
}

function preventDefaults(e) {
  e.preventDefault();
  e.stopPropagation();
}

function highlightDropzone() {
  DOM.galleryDropzone?.classList.add('drag-over');
}

function unhighlightDropzone() {
  DOM.galleryDropzone?.classList.remove('drag-over');
}

function handleFileDrop(e) {
  const dt = e.dataTransfer;
  const files = dt.files;
  handleFiles(files);
}

function handleFileSelect(e) {
  const files = e.target.files;
  handleFiles(files);
}

function handleFiles(files) {
  const validFiles = Array.from(files).filter(file => {
    if (!file.type.startsWith('image/')) {
      showToast(`${file.name} is not an image file`, 'error');
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast(`${file.name} exceeds 5MB size limit`, 'error');
      return false;
    }
    return true;
  });

  selectedGalleryFiles = [...selectedGalleryFiles, ...validFiles];
  renderGalleryUploadPreview();
}

function renderGalleryUploadPreview() {
  if (!DOM.galleryUploadPreview) return;

  DOM.galleryUploadPreview.innerHTML = selectedGalleryFiles.map((file, index) => {
    const url = URL.createObjectURL(file);
    return `
      <div class="upload-preview-item" data-index="${index}">
        <img src="${url}" alt="${file.name}">
        <button class="remove-preview" data-index="${index}" aria-label="Remove image">&times;</button>
      </div>
    `;
  }).join('');

  // Add remove event listeners
  DOM.galleryUploadPreview.querySelectorAll('.remove-preview').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const index = parseInt(btn.dataset.index);
      selectedGalleryFiles.splice(index, 1);
      renderGalleryUploadPreview();
    });
  });

  // Update count and confirm button state
  if (DOM.uploadCount) DOM.uploadCount.textContent = selectedGalleryFiles.length;
  if (DOM.galleryUploadConfirm) DOM.galleryUploadConfirm.disabled = selectedGalleryFiles.length === 0;
}

function openGalleryUploadModal() {
  selectedGalleryFiles = [];
  renderGalleryUploadPreview();
  DOM.galleryModal?.classList.add('open');
  document.body.classList.add('no-scroll');
}

function closeGalleryUploadModal() {
  DOM.galleryModal?.classList.remove('open');
  document.body.classList.remove('no-scroll');
  selectedGalleryFiles = [];
}

async function handleGalleryUploadSubmit() {
  if (selectedGalleryFiles.length === 0) return;

  showToast(`Uploading ${selectedGalleryFiles.length} image(s)...`, 'info');

  try {
    for (const file of selectedGalleryFiles) {
      if (supabase) {
        // Upload to Supabase Storage
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
        const filePath = `gallery/${fileName}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('spa-assets')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('spa-assets')
          .getPublicUrl(filePath);

        // Insert record in gallery table
        const { error: dbError } = await supabase
          .from('gallery')
          .insert([{
            url: publicUrl,
            title: file.name,
            createdAt: new Date().toISOString()
          }]);

        if (dbError) throw dbError;

        AdminState.gallery.unshift({
          id: Date.now().toString(),
          url: publicUrl,
          title: file.name
        });
      } else {
        // Fallback: Read file as Data URL (for local demo)
        const dataUrl = await readFileAsDataURL(file);
        const newImage = {
          id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          url: dataUrl,
          title: file.name,
          createdAt: new Date().toISOString()
        };
        AdminState.gallery.unshift(newImage);
      }
    }

    renderGallery();
    updateGalleryCount();
    closeGalleryUploadModal();
    showToast('Gallery images uploaded successfully!', 'success');

  } catch (error) {
    console.error('Gallery upload error:', error);
    showToast('Failed to upload images. Check Supabase credentials.', 'error');
  }
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ==========================================
// NAVIGATION & TABS
// ==========================================

function toggleSidebar() {
  if (DOM.sidebar) {
    if (DOM.sidebar.classList.contains('open')) {
      closeSidebar();
    } else {
      openSidebar();
    }
  }
}

function openSidebar() {
  DOM.sidebar?.classList.add('open');
  document.body.classList.add('no-scroll');
}

function closeSidebar() {
  DOM.sidebar?.classList.remove('open');
  document.body.classList.remove('no-scroll');
}

function closeMobileMenu() {
  document.getElementById('mobileMenu')?.classList.remove('open');
  document.body.classList.remove('no-scroll');
}

function setupTabNavigation() {
  const hash = window.location.hash.replace('#', '');
  if (hash) {
    const link = document.querySelector(`.admin-nav-link[data-tab="${hash}"]`);
    if (link) switchTab(hash);
  }
}

function switchTab(tabName) {
  document.querySelectorAll('.admin-nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.tab === tabName);
  });

  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.classList.toggle('active', tab.id === `tab${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`);
  });

  closeSidebar();
  window.history.pushState(null, '', `#${tabName}`);

  if (tabName === 'products') loadProducts();
  else if (tabName === 'orders') loadOrders();
  else if (tabName === 'bookings') loadBookings();
  else if (tabName === 'gallery') loadGallery();
}

function debounce(fn, delay) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn.apply(this, args), delay);
  };
}

// ==========================================
// DATA LOADING & RENDERING
// ==========================================

async function loadInitialData() {
  await Promise.all([
    loadProducts(),
    loadOrders(),
    loadBookings(),
    loadGallery()
  ]);
  updateDashboardStats();
}

async function loadProducts() {
  try {
    if (supabase) {
      const { data, error } = await supabase.from('products').select('*');
      if (error) throw error;
      AdminState.products = data || [];
    } else {
      AdminState.products = await loadLocalProducts();
    }

    renderProducts();
    updateProductsCount();
    updateLowStock();
  } catch (error) {
    console.error('Failed to load products:', error);
    showToast('Failed to load products', 'error');
  }
}

async function loadOrders() {
  try {
    if (supabase) {
      const { data, error } = await supabase.from('orders').select('*').order('createdAt', { ascending: false });
      if (error) throw error;
      AdminState.orders = data || [];
    } else {
      AdminState.orders = [];
    }

    renderOrders();
    updateOrdersCount();
    renderRecentOrders();
  } catch (error) {
    console.error('Failed to load orders:', error);
  }
}

async function loadBookings() {
  try {
    if (supabase) {
      const { data, error } = await supabase.from('bookings').select('*').order('createdAt', { ascending: false });
      if (error) throw error;
      AdminState.bookings = data || [];
    } else {
      AdminState.bookings = [];
    }

    renderBookings();
    updateBookingsCount();
    renderRecentBookings();
  } catch (error) {
    console.error('Failed to load bookings:', error);
  }
}

async function loadGallery() {
  try {
    if (supabase) {
      const { data, error } = await supabase.from('gallery').select('*').order('createdAt', { ascending: false });
      if (error) throw error;
      AdminState.gallery = data || [];
    } else if (AdminState.gallery.length === 0) {
      // Default gallery images from images/ directory
      AdminState.gallery = Array.from({ length: 12 }, (_, i) => ({
        id: `img-${i + 1}`,
        url: `images/image${i + 1}.jpeg`,
        title: `Spa Image ${i + 1}`
      }));
    }

    renderGallery();
    updateGalleryCount();
  } catch (error) {
    console.error('Failed to load gallery:', error);
  }
}

async function loadLocalProducts() {
  try {
    const response = await fetch('products.json');
    const data = await response.json();
    return data.products.map((p, i) => ({
      ...p,
      id: p.id || `prod-${i}`,
      stock: p.stock || 10,
      featured: p.featured || false
    }));
  } catch (e) {
    return [];
  }
}

// ==========================================
// RENDER METHODS
// ==========================================

function renderProducts() {
  if (!DOM.productsBody) return;

  let products = [...AdminState.products];

  if (AdminState.filters.search) {
    products = products.filter(p =>
      p.name.toLowerCase().includes(AdminState.filters.search.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(AdminState.filters.search.toLowerCase()))
    );
  }

  if (products.length === 0) {
    DOM.productsBody.innerHTML = '<tr class="empty-row"><td colspan="8">No products found</td></tr>';
    return;
  }

  DOM.productsBody.innerHTML = products.map(p => `
    <tr data-id="${p.id}">
      <td>
        ${p.images && p.images[0] ? `<img src="${p.images[0]}" alt="${p.name}" class="product-thumb">` : '<span class="product-thumb">-</span>'}
      </td>
      <td>
        <div class="product-name-cell">
          <strong>${p.name}</strong>
          <small class="sku">${p.sku || p.id}</small>
        </div>
      </td>
      <td>${p.category || 'General'}</td>
      <td>R${p.price?.toFixed(0) || 0}</td>
      <td class="stock-cell ${p.stock <= 0 ? 'out' : p.stock < 10 ? 'low' : ''}">
        ${p.stock <= 0 ? 'Out of Stock' : p.stock}
      </td>
      <td><span class="status-badge ${p.stock > 0 ? 'active' : 'inactive'}">${p.stock > 0 ? 'Active' : 'Inactive'}</span></td>
      <td>${p.featured ? '<i class="fa-solid fa-star featured-star"></i>' : ''}</td>
      <td class="action-btns">
        <button class="action-btn" title="Edit" data-action="edit" data-id="${p.id}"><i class="fa-solid fa-pen"></i></button>
        <button class="action-btn delete" title="Delete" data-action="delete" data-id="${p.id}"><i class="fa-solid fa-trash-can"></i></button>
      </td>
    </tr>
  `).join('');

  DOM.productsBody.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', (e) => deleteProduct(e.target.closest('tr').dataset.id));
  });
}

function renderGallery() {
  const grid = document.getElementById('galleryAdminGrid');
  if (!grid) return;

  const dropzoneHtml = `
    <div class="gallery-upload-dropzone" id="galleryDropzone">
      <i class="fa-solid fa-cloud-arrow-up"></i>
      <p>Click here or drag images to upload to Gallery</p>
      <span class="upload-hint">Supports JPG, PNG, WebP • Max 5MB</span>
    </div>
  `;

  if (AdminState.gallery.length === 0) {
    grid.innerHTML = dropzoneHtml;
  } else {
    grid.innerHTML = dropzoneHtml + AdminState.gallery.map(item => `
      <div class="gallery-item" data-id="${item.id}">
        <img src="${item.url}" alt="${item.title || 'Spa gallery image'}">
        <div class="gallery-item-actions">
          <button class="action-btn delete" title="Delete" data-id="${item.id}"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </div>
    `).join('');
  }

  // Re-bind dropzone click
  grid.querySelector('#galleryDropzone')?.addEventListener('click', openGalleryUploadModal);

  // Delete handlers
  grid.querySelectorAll('.gallery-item-actions .delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      deleteGalleryImage(id);
    });
  });
}

async function deleteGalleryImage(id) {
  if (!confirm('Are you sure you want to delete this gallery image?')) return;

  try {
    if (supabase) {
      await supabase.from('gallery').delete().eq('id', id);
    }
    AdminState.gallery = AdminState.gallery.filter(item => item.id !== id);
    renderGallery();
    updateGalleryCount();
    showToast('Gallery image deleted', 'info');
  } catch (error) {
    showToast('Failed to delete image', 'error');
  }
}

function renderOrders() {
  if (!DOM.ordersBody) return;
  if (AdminState.orders.length === 0) {
    DOM.ordersBody.innerHTML = '<tr class="empty-row"><td colspan="8">No orders found</td></tr>';
    return;
  }

  DOM.ordersBody.innerHTML = AdminState.orders.map(o => `
    <tr>
      <td><strong>${o.orderId || o.id}</strong></td>
      <td>${o.customer?.firstName || ''} ${o.customer?.lastName || ''}</td>
      <td>${o.items?.length || 0} items</td>
      <td>R${o.total?.toFixed(0) || 0}</td>
      <td><span class="status-badge ${o.status}">${o.status}</span></td>
      <td>${o.paymentStatus || 'Pending'}</td>
      <td>${formatDate(o.createdAt)}</td>
      <td class="action-btns">
        <button class="action-btn view"><i class="fa-solid fa-eye"></i></button>
      </td>
    </tr>
  `).join('');
}

function renderBookings() {
  if (!DOM.bookingsBody) return;
  if (AdminState.bookings.length === 0) {
    DOM.bookingsBody.innerHTML = '<tr class="empty-row"><td colspan="9">No bookings found</td></tr>';
    return;
  }

  DOM.bookingsBody.innerHTML = AdminState.bookings.map(b => `
    <tr>
      <td><strong>${b.bookingId || b.id}</strong></td>
      <td>${b.customer?.name || ''}</td>
      <td>${b.service || 'Treatment'}</td>
      <td>${formatDate(b.preferredDate)}</td>
      <td>${b.preferredTime || '-'}</td>
      <td><span class="status-badge ${b.paymentStatus}">${b.paymentStatus === 'paid' ? 'Paid R200' : 'Pending'}</span></td>
      <td><span class="status-badge ${b.status}">${b.status}</span></td>
      <td>${formatDate(b.createdAt)}</td>
      <td class="action-btns">
        <button class="action-btn view"><i class="fa-solid fa-eye"></i></button>
      </td>
    </tr>
  `).join('');
}

function renderRecentOrders() {
  if (!DOM.recentOrdersBody) return;
  const recent = AdminState.orders.slice(0, 5);
  if (recent.length === 0) {
    DOM.recentOrdersBody.innerHTML = '<tr class="empty-row"><td colspan="6">No orders yet</td></tr>';
    return;
  }
}

function renderRecentBookings() {
  if (!DOM.recentBookingsBody) return;
  const recent = AdminState.bookings.slice(0, 5);
  if (recent.length === 0) {
    DOM.recentBookingsBody.innerHTML = '<tr class="empty-row"><td colspan="6">No bookings yet</td></tr>';
    return;
  }
}

function updateLowStock() {
  if (!DOM.lowStockBody) return;
  const low = AdminState.products.filter(p => p.stock <= 5);
  if (low.length === 0) {
    DOM.lowStockBody.innerHTML = '<tr class="empty-row"><td colspan="5">All products well stocked</td></tr>';
    return;
  }

  DOM.lowStockBody.innerHTML = low.map(p => `
    <tr>
      <td>${p.name}</td>
      <td><small>${p.sku || p.id}</small></td>
      <td class="low">${p.stock}</td>
      <td><span class="status-badge low-stock">Low Stock</span></td>
      <td class="action-btns">
        <button class="action-btn"><i class="fa-solid fa-plus"></i></button>
      </td>
    </tr>
  `).join('');
}

// ==========================================
// COUNTS & STATS
// ==========================================

function updateProductsCount() {
  if (DOM.productsCount) DOM.productsCount.textContent = AdminState.products.length;
}

function updateOrdersCount() {
  if (DOM.ordersCount) DOM.ordersCount.textContent = AdminState.orders.length;
}

function updateBookingsCount() {
  if (DOM.bookingsCount) DOM.bookingsCount.textContent = AdminState.bookings.length;
}

function updateGalleryCount() {
  if (DOM.galleryCount) DOM.galleryCount.textContent = AdminState.gallery.length;
}

function updateDashboardStats() {
  if (DOM.statProducts) DOM.statProducts.textContent = AdminState.products.length;
  if (DOM.statOrders) DOM.statOrders.textContent = AdminState.orders.length;

  const rev = AdminState.orders.reduce((sum, o) => sum + (o.total || 0), 0);
  if (DOM.statRevenue) DOM.statRevenue.textContent = `R${rev}`;

  const pending = AdminState.bookings.filter(b => b.status === 'pending').length;
  if (DOM.statBookings) DOM.statBookings.textContent = pending;
}

// ==========================================
// ACTIONS
// ==========================================

async function deleteProduct(id) {
  if (!confirm('Are you sure you want to delete this product?')) return;

  try {
    if (supabase) {
      await supabase.from('products').delete().eq('id', id);
    }
    AdminState.products = AdminState.products.filter(p => p.id !== id);
    renderProducts();
    updateProductsCount();
    showToast('Product deleted', 'info');
  } catch (error) {
    showToast('Failed to delete product', 'error');
  }
}

function openAddProductModal() {
  showToast('Add product form available in admin settings', 'info');
}

function logout() {
  if (supabase) supabase.auth.signOut();
  showToast('Logged out', 'info');
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

function showToast(message, type = 'info') {
  if (!DOM.toastContainer) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
  `;

  DOM.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

function getEnvVar(key) {
  const env = {
    'SUPABASE_URL': 'YOUR_SUPABASE_URL',
    'SUPABASE_ANON_KEY': 'YOUR_SUPABASE_ANON_KEY'
  };
  return env[key];
}