// ========================================
// API INTEGRATION LAYER
// ========================================
// This file provides a complete API integration for your e-commerce spa website
// It handles both the store frontend and the admin dashboard
// ========================================

// ========================================
// PAYFAST INTEGRATION
// ========================================

/**
 * Generate PayFast payment form for products
 * @param {Object} orderData - Order details
 * @returns {Promise<string>} - HTML form action URL with pre-filled fields
 */
async function generatePayFastProductPayment(orderData) {
  const merchantId = process.env.PAYFAST_MERCHANT_ID;
  const merchantKey = process.env.PAYFAST_MERCHANT_KEY;
  const passphrase = process.env.PAYFAST_PASSPHRASE || '';
  const isSandbox = process.env.PAYFAST_SANDBOX !== 'false';

  const payFastUrl = isSandbox
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';

  // Build payment data
  const paymentData = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    m_payment_id: `ORD-${Date.now()}`,
    version_id: '2',
    item_name: `Women in Wellness Spa Order #${orderData.orderId}`,
    item_description: orderData.items.map(i => `${i.name} x${i.quantity}`).join(', '),
    amount: orderData.total.toFixed(2),
    item_value: orderData.total.toFixed(2),
    currency: 'ZAR',
    email_address: orderData.customer.email,
    first_name: orderData.customer.firstName,
    last_name: orderData.customer.lastName,
    cell_number: orderData.customer.phone,
    link: `${process.env.NODE_ORIGIN || 'https://www.womeninwellspa.co.za'}/success.html`,
    cancel_url: `${process.env.NODE_ORIGIN || 'https://www.womeninwellspa.co.za'}/store.html?cancelled=true`,
    notify_url: `${process.env.NODE_ORIGIN || 'https://www.womeninwellspa.co.za'}/api/payfast/notify`,
    custom_str1: orderData.orderId,
    custom_str2: JSON.stringify(orderData.items),
    custom_str3: JSON.stringify(orderData.customer),
    custom_int1: orderData.total
  };

  // Add passphrase to the query string for signature
  const queryString = Object.entries(paymentData)
    .filter(([_, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&') + (passphrase ? `&passphrase=${encodeURIComponent(passphrase)}` : '');

  // Generate signature
  const crypto = require('crypto');
  const signature = crypto.createHash('md5').update(queryString).digest('hex');

  return {
    url: payFastUrl,
    data: {
      ...paymentData,
      signature
    }
  };
}

/**
 * Generate PayFast payment form for booking deposit (R200)
 * @param {Object} bookingData - Booking details
 * @returns {Promise<Object>} - Payment form data
 */
async function generatePayFastBookingPayment(bookingData) {
  const merchantId = process.env.PAYFAST_MERCHANT_ID;
  const merchantKey = process.env.PAYFAST_MERCHANT_KEY;
  const passphrase = process.env.PAYFAST_PASSPHRASE || '';
  const isSandbox = process.env.PAYFAST_SANDBOX !== 'false';

  const payFastUrl = isSandbox
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';

  const bookingRef = `BKG-${Date.now()}`;

  const paymentData = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    m_payment_id: bookingRef,
    version_id: '2',
    item_name: 'Women in Wellness Spa - Booking Deposit',
    item_description: `R200 booking deposit for ${bookingData.service} on ${bookingData.date} at ${bookingData.time}`,
    amount: '200.00',
    item_value: '200.00',
    currency: 'ZAR',
    email_address: bookingData.email,
    first_name: bookingData.name.split(' ')[0],
    last_name: bookingData.name.split(' ').slice(1).join(' ') || '',
    cell_number: bookingData.phone,
    link: `${process.env.NODE_ORIGIN || 'https://www.womeninwellspa.co.za'}/booking-success.html?booking=${bookingRef}`,
    cancel_url: `${process.env.NODE_ORIGIN || 'https://www.womeninwellspa.co.za'}/index.html#booking?cancelled=true`,
    notify_url: `${process.env.NODE_ORIGIN || 'https://www.womeninwellspa.co.za'}/api/payfast/booking-notify`,
    custom_str1: bookingRef,
    custom_str2: bookingData.email,
    custom_str3: JSON.stringify({
      name: bookingData.name,
      phone: bookingData.phone,
      email: bookingData.email,
      service: bookingData.service,
      date: bookingData.date,
      time: bookingData.time,
      notes: bookingData.notes
    }),
    custom_int1: 200
  };

  const queryString = Object.entries(paymentData)
    .filter(([_, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&') + (passphrase ? `&passphrase=${encodeURIComponent(passphrase)}` : '');

  const crypto = require('crypto');
  const signature = crypto.createHash('md5').update(queryString).digest('hex');

  return {
    url: payFastUrl,
    data: {
      ...paymentData,
      signature
    },
    bookingRef
  };
}

// ========================================
// SUPABASE INTEGRATION
// ========================================

// Initialize Supabase client
let supabase = null;

function initializeSupabase() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
    console.warn('Supabase not configured - using in-memory storage');
    return false;
  }

  const { createClient } = require('@supabase/supabase-js');
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
  return true;
}

// Product management
async function createProduct(product) {
  if (!supabase) {
    // In-memory fallback
    return { data: { ...product, id: `prod-${Date.now()}`, createdAt: new Date().toISOString() }, error: null };
  }

  const { data, error } = await supabase.from('products').insert([product]).select();
  return { data: error ? null : data[0], error };
}

async function getProducts(filters = {}) {
  if (!supabase) {
    // In-memory fallback - return sample data
    return loadSampleProducts();
  }

  let query = supabase.from('products').select('*');

  if (filters.category) query = query.eq('category', filters.category);
  if (filters.featured !== undefined) query = query.eq('featured', filters.featured);
  if (filters.search) query = query.or(`name.ilike.%${filters.search}%,sku.ilike.%${filters.search}%`);

  const { data, error } = await query.order('createdAt', { ascending: false });
  return { data, error };
}

async function updateProduct(productId, updates) {
  const { data, error } = await supabase.from('products').update(updates).eq('id', productId).select();
  return { data: error ? null : data[0], error };
}

async function deleteProduct(productId) {
  const { data, error } = await supabase.from('products').delete().eq('id', productId);
  return { data, error };
}

// Order management
async function createOrder(order) {
  const { data, error } = await supabase.from('orders').insert([{
    ...order,
    id: `ORD-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: 'pending'
  }]).select();
  return { data: error ? null : data[0], error };
}

async function getOrders(filters = {}) {
  let query = supabase.from('orders').select('*');

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.search) query = query.or(`orderId.ilike.%${filters.search}%,customer.email.ilike.%${filters.search}%`);

  const { data, error } = await query.order('createdAt', { ascending: false });
  return { data, error };
}

async function updateOrderStatus(orderId, status, notes = '') {
  const { data, error } = await supabase.from('orders').update({
    status,
    updatedAt: new Date().toISOString(),
    ...(notes ? { notes } : {})
  }).eq('id', orderId).select();
  return { data: error ? null : data[0], error };
}

// Payment tracking
async function recordPayment(payment) {
  const { data, error } = await supabase.from('payments').insert([{
    ...payment,
    id: `pay_${Date.now()}`,
    createdAt: new Date().toISOString()
  }]).select();
  return { data: error ? null : data[0], error };
}

// Booking management
async function createBooking(booking) {
  const { data, error } = await supabase.from('bookings').insert([{
    ...booking,
    id: `BKG-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: 'pending'
  }]).select();
  return { data: error ? null : data[0], error };
}

async function getBookings(filters = {}) {
  let query = supabase.from('bookings').select('*');

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.search) query = query.or(`customerName.ilike.%${filters.search}%`);

  const { data, error } = await query.order('createdAt', { ascending: false });
  return { data, error };
}

// Gallery management
async function uploadGalleryImage(imageData) {
  const { data, error } = await supabase.storage
    .from('gallery')
    .upload(`public/${Date.now()}_${imageData.name}`, imageData.buffer);

  if (error) return { data: null, error };

  return {
    data: {
      id: Date.now().toString(),
      url: `${process.env.SUPABASE_URL}/storage/v1/object/public/gallery/${data.path}`,
      ...imageData.metadata
    },
    error: null
  };
}

// ========================================
// SAMPLE DATA (FALLBACK)
// ========================================

function loadSampleProducts() {
  return {
    data: require('./products.json').products,
    error: null
  };
}

// ========================================
// API HANDLERS (for Express.js)
// ========================================

/**
 * Express.js route handler for product store
 */
function setupStoreRoutes(app) {
  // Get products
  app.get('/api/products', async (req, res) => {
    try {
      const { category, featured, search, page = 1, limit = 12 } = req.query;

      const filters = {
        category: category || undefined,
        featured: featured !== undefined ? featured === 'true' : undefined,
        search: search || undefined
      };

      const { data, error } = await getProducts(filters);

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      // Paginate results
      const start = (page - 1) * limit;
      const paginated = data.slice(start, start + parseInt(limit));

      res.json({
        products: paginated,
        total: data.length,
        page: parseInt(page),
        totalPages: Math.ceil(data.length / limit),
        hasMore: start + parseInt(limit) < data.length
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get single product
  app.get('/api/products/:id', async (req, res) => {
    try {
      const { data, error } = await supabase
        ?.from('products')
        .select('*')
        .eq('id', req.params.id)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'Product not found' });
      }

      res.json({ product: data });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Create product (admin only)
  app.post('/api/products', async (req, res) => {
    try {
      // Verify admin authentication here
      const { data, error } = await createProduct(req.body);

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      res.status(201).json({ product: data });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
}

/**
 * Express.js route handler for checkout
 */
function setupCheckoutRoutes(app) {
  app.post('/api/checkout/product', async (req, res) => {
    try {
      const orderData = req.body;

      // 1. Create order in database
      const { data: order, error: orderError } = await createOrder(orderData);

      if (orderError) {
        return res.status(500).json({ error: 'Failed to create order' });
      }

      // 2. Generate PayFast payment
      const payment = await generatePayFastProductPayment({
        ...orderData,
        orderId: order.id
      });

      res.json({
        success: true,
        paymentUrl: payment.url,
        paymentData: payment.data,
        orderId: order.id
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post('/api/checkout/booking', async (req, res) => {
    try {
      const bookingData = req.body;

      // Create booking
      const { data: booking, error } = await createBooking(bookingData);

      if (error) {
        return res.status(500).json({ error: 'Failed to create booking' });
      }

      // Generate PayFast payment for R200 deposit
      const payment = await generatePayFastBookingPayment(bookingData);

      res.json({
        success: true,
        paymentUrl: payment.url,
        paymentData: payment.data,
        bookingRef: payment.bookingRef
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
}

/**
 * Express.js route handler for PayFast notifications
 */
function setupPayFastRoutes(app) {
  // IPN/ITN handler
  app.post('/api/payfast/notify', handlePayFastNotification);
  app.post('/api/payfast/booking-notify', handlePayFastBookingNotification);

  // Payment verification
  app.get('/api/payfast/verify/:paymentId', async (req, res) => {
    try {
      const payment = await verifyPayFastPayment(req.params.paymentId);
      res.json({ payment });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
}

// ========================================
// PAYFAST NOTIFICATION HANDLERS
// ========================================

async function handlePayFastNotification(req, res) {
  try {
    const pfData = extractPayFastData(req.body);
    const signatureValid = await verifyPayFastSignature(pfData);

    if (!signatureValid) {
      return res.status(400).send('INVALID');
    }

    const valid = await validateTransactionWithPayFast(pfData);

    if (valid) {
      await processSuccessfulPayment(pfData);
      return res.send('SUCCESS');
    } else {
      return res.status(400).send('INVALID');
    }
  } catch (error) {
    console.error('PayFast notification error:', error);
    return res.status(500).send('ERROR');
  }
}

async function handlePayFastBookingNotification(req, res) {
  try {
    const pfData = extractPayFastData(req.body);
    const signatureValid = await verifyPayFastSignature(pfData);

    if (!signatureValid) {
      return res.status(400).send('INVALID');
    }

    const valid = await validateTransactionWithPayFast(pfData);

    if (valid && pfData.payment_status === 'COMPLETED') {
      await processSuccessfulBookingPayment(pfData);
      return res.send('SUCCESS');
    } else {
      return res.send('SUCCESS');
    }
  } catch (error) {
    return res.status(500).send('ERROR');
  }
}

// ========================================
// PAYFAST UTILITIES
// ========================================

function extractPayFastData(body) {
  return {
    m_payment_id: body.m_payment_id,
    pf_payment_id: body.payment_id,
    payment_status: body.payment_status,
    item_name: body.item_name,
    item_description: body.item_description,
    amount_gross: parseFloat(body.amount_gross || body.amount || 0),
    amount_fee: parseFloat(body.amount_fee || 0),
    amount_net: parseFloat(body.amount_net || 0),
    custom_str1: body.custom_str1,
    custom_str2: body.custom_str2,
    custom_str3: body.custom_str3,
    custom_int1: parseInt(body.custom_int1 || 0),
    signature: body.signature
  };
}

async function verifyPayFastSignature(pfData) {
  const passphrase = process.env.PAYFAST_PASSPHRASE || '';

  const fields = Object.keys(pfData)
    .filter(key => key !== 'signature' && pfData[key] !== undefined)
    .sort()
    .map(key => `${key}=${pfData[key]}`);

  const queryString = fields.join('&');
  const queryWithPassphrase = passphrase
    ? `${queryString}&passphrase=${encodeURIComponent(passphrase)}`
    : queryString;

  const crypto = require('crypto');
  const generateSignature = crypto.createHash('md5').update(queryWithPassphrase).digest('hex');

  return generateSignature === pfData.signature;
}

async function validateTransactionWithPayFast(pfData) {
  const params = new URLSearchParams();
  params.append('m_payment_id', pfData.m_payment_id);
  params.append('payment_id', pfData.pf_payment_id);

  const response = await fetch(
    process.env.PAYFAST_SANDBOX !== 'false'
      ? 'https://sandbox.payfast.co.za/eng/query/validate'
      : 'https://www.payfast.co.za/eng/query/validate',
    {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    }
  );

  return response.ok;
}

// ========================================
// PAYMENT PROCESSING
// ========================================

async function processSuccessfulPayment(pfData) {
  // Update order status
  await updateOrderStatus(pfData.custom_str1, 'paid');

  // Record payment
  await recordPayment({
    orderId: pfData.custom_str1,
    paymentId: pfData.pf_payment_id,
    amount: pfData.amount_gross,
    status: pfData.payment_status,
    method: 'payfast'
  });

  console.log(`Payment processed: ${pfData.custom_str1} - R${pfData.amount_gross}`);
}

async function processSuccessfulBookingPayment(pfData) {
  if (supabase) {
    const { error } = await supabase.from('bookings').update({
      payment_id: pfData.pf_payment_id,
      paymentStatus: 'paid',
      paymentMethod: 'payfast',
      paidAt: new Date().toISOString(),
      amount_paid: pfData.amount_gross,
      status: 'confirmed'
    }).eq('id', pfData.custom_str1);

    if (error) console.error('Booking update error:', error);
  }

  console.log(`Booking payment processed: ${pfData.custom_str1} - R${pfData.amount_gross}`);
}

async function verifyPayFastPayment(paymentId) {
  const response = await fetch(
    `https://${process.env.PAYFAST_SANDBOX !== 'false' ? 'sandbox.' : ''}payfast.co.za/eng/query/query_payment?payment_id=${paymentId}`,
    {
      headers: {
        'Authorization': `Basic ${Buffer.from(`${process.env.PAYFAST_MERCHANT_KEY}:${process.env.PAYFAST_MERCHANT_ID}`).toString('base64')}`
      }
    }
  );

  if (!response.ok) return null;
  return response.json();
}

// ========================================
// ENVIRONMENT VARIABLES DOCUMENTATION
// ========================================

const envConfig = {
  /**
   * PayFast Configuration
   * Set these in your hosting environment (Vessel/.env):
   */
  PAYFAST_MERCHANT_ID: "Your PayFast merchant ID",
  PAYFAST_MERCHANT_KEY: "Your PayFast merchant key",
  PAYFAST_PASSPHRASE: "Optional passphrase for extra security",
  PAYFAST_SANDBOX: "true (default) or 'false' for production",

  /**
   * Supabase Configuration
   */
  SUPABASE_URL: "Your Supabase project URL (https://xxx.supabase.co)",
  SUPABASE_ANON_KEY: "Your Supabase anonymous key (for client)",
  SUPABASE_SERVICE_KEY: "Your Supabase service role key (for admin/server)",

  /**
   * Application Configuration
   */
  NODE_ORIGIN: "Your site URL (https://www.womeninwellspa.co.za)",
  NODE_ENV: "development or production"
};

// ========================================
// EXPORT
// ========================================

module.exports = {
  generatePayFastProductPayment,
  generatePayFastBookingPayment,
  initializeSupabase,
  createProduct,
  getProducts,
  updateProduct,
  deleteProduct,
  createOrder,
  getOrders,
  updateOrderStatus,
  createBooking,
  getBookings,
  uploadGalleryImage,
  setupStoreRoutes,
  setupCheckoutRoutes,
  setupPayFastRoutes,
  envConfig
};