// POST /api/payfast-booking — stores a pending booking request and returns signed PayFast fields for the R200 fee.
const { supabaseAdmin, buildPayment, readJson, str } = require('./_lib');

const SERVICES = ['Massage & Bodywork', 'Facial / Skin Care', 'Waxing', 'Hand & Foot Care', 'Slimming Solutions', 'Kiddies Treatment', 'A Spa Package', 'Not sure yet'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const b = readJson(req);
    const name = str(b.name, 120), phone = str(b.phone, 30), email = str(b.email, 160);
    const service = str(b.service, 80), date = str(b.date, 10), time = str(b.time, 8), notes = str(b.notes, 800);

    if (!name || !phone) return res.status(400).json({ error: 'Please enter your name and phone number.' });
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (!SERVICES.includes(service)) return res.status(400).json({ error: 'Please choose a treatment.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return res.status(400).json({ error: 'Please choose a date and time.' });
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });
    if (date < today) return res.status(400).json({ error: 'Please choose a date in the future.' });

    const fee = Number(process.env.BOOKING_FEE || 200);
    const db = supabaseAdmin();
    const { data: booking, error } = await db.from('wiw_bookings').insert({
      name, phone, email: email || null, service, preferred_date: date, preferred_time: time, notes: notes || null, fee
    }).select('id').single();
    if (error) throw error;

    const payload = buildPayment(req, {
      id: booking.id, type: 'booking', amount: fee,
      itemName: 'Booking fee - Women in Wellness Spa',
      itemDescription: `${service} on ${date} at ${time}`,
      name, email, phone
    });
    return res.status(200).json(payload);
  } catch (err) {
    console.error('payfast-booking error:', err);
    return res.status(500).json({ error: 'We could not start your payment. Please try again.' });
  }
};
