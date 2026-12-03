// Public settings for the browser. Only values that are safe to expose (the Supabase anon key is public by design).
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
  res.status(200).json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
    shippingFee: Number(process.env.SHIPPING_FEE || 80),
    bookingFee: Number(process.env.BOOKING_FEE || 200)
  });
};
