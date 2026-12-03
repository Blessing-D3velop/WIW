// ========================================
// PAYFAST NOTIFICATION HANDLER (IPN/ITN)
// ========================================
// This file handles PayFast's Instant Payment Notification (IPN)
// Also known as Instant Transaction Notification (ITN)
// ========================================

// PayFast configuration - should be set in your hosting environment
const config = {
  merchantId: process.env.PAYFAST_MERCHANT_ID || process.env.VITE_PAYFAST_MERCHANT_ID || 'YOUR_MERCHANT_ID',
  merchantKey: process.env.PAYFAST_MERCHANT_KEY || process.env.VITE_PAYFAST_MERCHANT_KEY || 'YOUR_MERCHANT_KEY',
  passphrase: process.env.PAYFAST_PASSPHRASE || process.env.VITE_PAYFAST_PASSPHRASE || '',
  sandbox: (process.env.PAYFAST_SANDBOX || process.env.VITE_PAYFAST_SANDBOX || 'true').toLowerCase() === 'true',
  supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_SERVICE_KEY || ''
};

// HTTP headers for PayFast validation
const VALIDATION_URL = config.sandbox
  ? 'https://sandbox.payfast.co.za/eng/query/validate'
  : 'https://www.payfast.co.za/eng/query/validate';

const NOTIFICATION_URL = config.sandbox
  ? 'https://sandbox.payfast.co.za/eng/query/notify'
  : 'https://www.payfast.co.za/eng/query/notify';

// ========================================
// MAIN HANDLER FUNCTION
// ========================================

/**
 * Main handler for PayFast notifications
 * This should be called by your backend (Vessel/Next.js API route)
 * when PayFast sends a POST request to your notify_url
 */
async function handlePayFastNotification(req, res) {
  try {
    // 1. Verify it's a POST request
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    // 2. Extract PayFast parameters from request body
    const pfData = extractPayFastData(req.body);
    if (!pfData) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    // 3. Verify signature
    const signatureValid = await verifySignature(pfData);
    if (!signatureValid) {
      console.error('PayFast signature verification failed');
      return res.status(400).json({ error: 'Invalid signature' });
    }

    // 4. Verify with PayFast
    const payFastValid = await verifyWithPayFast(pfData);
    if (!payFastValid) {
      console.error('PayFast validation failed');
      return res.status(400).json({ error: 'Invalid transaction' });
    }

    // 5. Process the payment notification
    await processPaymentNotification(pfData);

    // 6. Return success response to PayFast
    return res.status(200).json({ status: 'success' });

  } catch (error) {
    console.error('PayFast notification handler error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// ========================================
// DATA EXTRACTION
// ========================================

function extractPayFastData(body) {
  // Required parameters for basic verification
  const required = ['m_payment_id', 'payment_id', 'pf_purchased', 'amount', 'item_name'];

  const hasRequired = required.every(field => body[field]);
  if (!hasRequired) {
    console.error('Missing required PayFast fields');
    return null;
  }

  // Extract all relevant fields
  return {
    // Core transaction fields
    m_payment_id: body.m_payment_id, // Our internal reference (order/booking ID)
    payment_id: body.payment_id,
    pf_purchased: body.pf_purchased,
    amount: parseFloat(body.amount),
    items: body.items || body.item_name,
    item_name: body.item_name,

    // Customer info
    name_first: body.name_first || body.name || '',
    name_last: body.name_last || '',
    email_address: body.email_address || body.email || '',
    cell_number: body.cell_number || body.cell || body.phone || '',

    // Financial fields
    payment_status: body.payment_status || 'COMPLETED',
    gross_amount: parseFloat(body.gross_amount || body.amount),
    debit_gross_amount: parseFloat(body.debit_gross_amount || body.gross_amount),

    // Custom fields (for mapping to our data)
    custom_str1: body.custom_str1, // Order ID or Booking ID
    custom_str2: body.custom_str2, // Customer email or reference
    custom_str3: body.custom_str3, // Additional data (JSON stringified)

    // Status
    signature: body.signature
  };
}

// ========================================
// SIGNATURE VERIFICATION
// ========================================

async function verifySignature(pfData) {
  // Sort fields alphabetically (required by PayFast)
  const fields = Object.keys(pfData)
    .filter(key => key !== 'signature' && pfData[key] !== undefined && pfData[key] !== null)
    .sort()
    .map(key => `${key}=${pfData[key]}`);

  // Build the string to encrypt
  const queryString = fields.join('&');

  // Add passphrase if configured
  const queryWithPassphrase = config.passphrase
    ? `${queryString}&passphrase=${encodeURIComponent(config.passphrase)}`
    : queryString;

  // Generate MD5 hash (in production, use crypto module)
  const crypto = require('crypto');
  const generatedSignature = crypto.createHash('md5').update(queryWithPassphrase).digest('hex');

  return generatedSignature === pfData.signature;
}

// ========================================
// PAYFAST VALIDATION
// ========================================

async function verifyWithPayFast(pfData) {
  try {
    // Build validation query string
    const params = new URLSearchParams();
    params.append('m_payment_id', pfData.m_payment_id);
    params.append('payment_id', pfData.payment_id);
    params.append('pf_purchased', pfData.pf_purchased);

    const response = await fetch(VALIDATION_URL, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    });

    return response.ok;
  } catch (error) {
    console.error('PayFast validation error:', error);
    return false;
  }
}

// ========================================
// PROCESS PAYMENT NOTIFICATION
// ========================================

async function processPaymentNotification(pfData) {
  const { m_payment_id, payment_id, amount, payment_status, custom_str1, custom_str2, custom_str3 } = pfData;

  // Determine if this is a booking or order
  const isBooking = m_payment_id?.startsWith('BKG-');
  const isOrder = m_payment_id?.startsWith('ORD-');

  console.log(`Processing payment: ${payment_id}`, {
    type: isBooking ? 'booking' : isOrder ? 'order' : 'other',
    id: m_payment_id,
    amount: amount,
    status: payment_status
  });

  try {
    // Update Supabase database
    if (config.supabaseUrl && config.supabaseServiceKey) {
      await updateSupabasePayment(m_payment_id, payment_id, amount, payment_status, pfData);
    }

    // If it's a booking, send confirmation
    if (isBooking) {
      await handleBookingPaymentSuccess(pfData);
    }

    // If it's an order, send confirmation
    if (isOrder) {
      await handleOrderPaymentSuccess(pfData);
    }

    // Send success response
    console.log(`Payment processed successfully: ${payment_id}`);

  } catch (error) {
    console.error('Error processing payment notification:', error);
    throw error;
  }
}

// ========================================
// SUPABASE INTEGRATION
// ========================================

async function updateSupabasePayment(referenceId, paymentId, amount, status, payFastData) {
  if (!config.supabaseUrl || !config.supabaseServiceKey) {
    console.warn('Supabase not configured - skipping database update');
    return;
  }

  const supabase = require('@supabase/supabase-js').createClient(
    config.supabaseUrl,
    config.supabaseServiceKey
  );

  // Parse custom data
  let customData = {};
  if (payFastData.custom_str3) {
    try {
      customData = JSON.parse(payFastData.custom_str3);
    } catch (e) {
      // Custom data might not be JSON
    }
  }

  // Update order
  const { error: orderError } = await supabase
    .from('orders')
    .update({
      payment_id: paymentId,
      paymentStatus: 'paid',
      paymentMethod: 'payfast',
      paidAt: new Date().toISOString(),
      amount_paid: amount
    })
    .eq('id', referenceId);

  // Update booking
  const { error: bookingError } = await supabase
    .from('bookings')
    .update({
      payment_id: paymentId,
      paymentStatus: 'paid',
      paymentMethod: 'payfast',
      paidAt: new Date().toISOString(),
      amount_paid: amount,
      status: 'confirmed'
    })
    .eq('id', referenceId);

  if (orderError) console.error('Order update error:', orderError);
  if (bookingError) console.error('Booking update error:', bookingError);

  // Create payment record
  await supabase.from('payments').insert({
    reference_id: referenceId,
    payment_id: paymentId,
    amount: amount,
    status: status,
    method: 'payfast',
    customer_email: payFastData.email_address,
    created_at: new Date().toISOString()
  });
}

// ========================================
// BOOKING HANDLING
// ========================================

async function handleBookingPaymentSuccess(pfData) {
  const bookingData = {
    id: pfData.custom_str1,
    bookingId: pfData.m_payment_id,
    paymentId: pfData.payment_id,
    amount: pfData.amount,
    customer: {
      name: pfData.custom_str2,
      email: pfData.email_address,
      phone: pfData.cell_number
    },
    treatment: pfData.custom_str3 ? JSON.parse(pfData.custom_str3).treatment : 'Unknown',
    preferredDate: pfData.custom_str3 ? JSON.parse(pfData.custom_str3).date : null,
    preferredTime: pfData.custom_str3 ? JSON.parse(pfData.custom_str3).time : null
  };

  // Update booking status
  // In production: await updateBookingStatus(bookingData.id, 'confirmed');

  // Send confirmation email (if using email service)
  // await sendBookingConfirmation(bookingData);

  // Send WhatsApp notification
  // await sendWhatsAppNotification(bookingData);

  console.log('Booking payment success:', bookingData);
}

async function handleOrderPaymentSuccess(pfData) {
  const orderData = {
    id: pfData.custom_str1,
    orderId: pfData.m_payment_id,
    paymentId: pfData.payment_id,
    amount: pfData.amount,
    customer: {
      email: pfData.email_address,
      name: `${pfData.name_first} ${pfData.name_last}`
    },
    items: pfData.custom_str3 ? JSON.parse(pfData.custom_str3) : []
  };

  // Update order status
  // In production: await updateOrderStatus(orderData.id, 'paid');

  // Send order confirmation email
  // await sendOrderConfirmation(orderData);

  console.log('Order payment success:', orderData);
}

// ========================================
// WEB VERIFICATION ENDPOINT
// ========================================

// For verification purposes, you can also check a specific payment
async function verifyPayment(paymentId) {
  try {
    const response = await fetch(
      `https://${config.sandbox ? 'sandbox.' : ''}payfast.co.za/eng/query/query_payment?payment_id=${paymentId}`,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${config.merchantKey}:${config.merchantId}`).toString('base64')}`
        }
      }
    );

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Payment verification error:', error);
    return null;
  }
}

// ========================================
// EXPORT
// ========================================

module.exports = {
  handlePayFastNotification,
  verifySignature,
  verifyWithPayFast,
  processPaymentNotification,
  updateSupabasePayment,
  verifyPayment
};