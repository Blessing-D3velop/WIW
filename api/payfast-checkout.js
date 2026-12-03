// POST /api/payfast-checkout — validates the bag against the database, stores a pending order,
// and returns the signed PayFast fields. Prices ALWAYS come from the database, never the browser.
const { supabaseAdmin, buildPayment, readJson, str } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const body = readJson(req);
    const items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
    const c = body.customer || {};
    const d = body.delivery || {};
    const name = str(c.name, 120), email = str(c.email, 160), phone = str(c.phone, 30);
    const method = d.method === 'delivery' ? 'delivery' : 'collect';
    const address = str(d.address, 400);

    if (!items.length) return res.status(400).json({ error: 'Your bag is empty.' });
    if (!name || !phone || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Please enter your name, phone number and a valid email.' });
    if (method === 'delivery' && address.length < 8) return res.status(400).json({ error: 'Please enter your delivery address.' });

    const wanted = new Map();
    for (const i of items) {
      const qty = parseInt(i.qty, 10);
      if (!i.id || !(qty >= 1 && qty <= 20)) return res.status(400).json({ error: 'Invalid item in your bag.' });
      wanted.set(String(i.id), (wanted.get(String(i.id)) || 0) + qty);
    }

    const db = supabaseAdmin();
    const { data: products, error: pErr } = await db.from('wiw_products').select('id,name,price,stock,active').in('id', [...wanted.keys()]);
    if (pErr) throw pErr;

    const lines = [];
    for (const [id, qty] of wanted) {
      const p = (products || []).find((x) => x.id === id);
      if (!p || !p.active) return res.status(400).json({ error: 'One of the products is no longer available. Please refresh the page.' });
      if (p.stock < qty) return res.status(400).json({ error: `Sorry, only ${p.stock} of "${p.name}" left in stock.` });
      lines.push({ product_id: p.id, name: p.name, price: Number(p.price), qty });
    }

    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const shipping = method === 'delivery' ? Number(process.env.SHIPPING_FEE || 80) : 0;
    const total = Math.round((subtotal + shipping) * 100) / 100;
    if (total <= 0) return res.status(400).json({ error: 'Invalid order total.' });

    const { data: order, error: oErr } = await db.from('wiw_orders').insert({
      customer_name: name, email, phone, delivery_method: method, address: method === 'delivery' ? address : null,
      subtotal, shipping, total
    }).select('id, order_no').single();
    if (oErr) throw oErr;

    const { error: iErr } = await db.from('wiw_order_items').insert(lines.map((l) => ({ ...l, order_id: order.id })));
    if (iErr) throw iErr;

    const payload = buildPayment(req, {
      id: order.id, type: 'order', amount: total,
      itemName: `Women in Wellness order #${order.order_no}`,
      itemDescription: `${lines.reduce((s, l) => s + l.qty, 0)} item(s)`,
      name, email, phone
    });
    return res.status(200).json(payload);
  } catch (err) {
    console.error('payfast-checkout error:', err);
    return res.status(500).json({ error: 'We could not start your payment. Please try again.' });
  }
};
