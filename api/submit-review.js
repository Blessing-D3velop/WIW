// POST /api/submit-review — public review form. Reviews are saved as "pending" and only show on the
// website after an admin approves them. Basic spam protection: honeypot, minimum fill time,
// no links, and a per-visitor limit (3 per hour).
const crypto = require('crypto');
const { supabaseAdmin, readJson, str } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const b = readJson(req);

    if (b.website) return res.status(200).json({ ok: true });                       // honeypot: pretend success
    if (Number(b.elapsed) < 3000) return res.status(400).json({ error: 'Please take a moment to write your review, then submit again.' });

    const name = str(b.name, 60), body = str(b.text, 800), service = str(b.service, 80);
    const rating = parseInt(b.rating, 10);
    if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Please choose a star rating.' });
    if (body.length < 10) return res.status(400).json({ error: 'Please write at least a sentence or two.' });
    if (/https?:\/\/|www\./i.test(body + ' ' + name)) return res.status(400).json({ error: 'Links are not allowed in reviews.' });

    const db = supabaseAdmin();
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const ipHash = crypto.createHash('sha256').update(ip + '|' + (process.env.REVIEW_SALT || process.env.SUPABASE_URL || 'wiw')).digest('hex');

    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await db.from('wiw_review_throttle').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', since);
    if ((count || 0) >= 3) return res.status(429).json({ error: 'You have sent a few reviews already. Please try again later.' });

    const { error } = await db.from('wiw_reviews').insert({ name, rating, body, service: service || null });
    if (error) throw error;
    await db.from('wiw_review_throttle').insert({ ip_hash: ipHash });
    await db.from('wiw_review_throttle').delete().lt('created_at', new Date(Date.now() - 2 * 86400000).toISOString());

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('submit-review error:', err);
    return res.status(500).json({ error: 'We could not save your review. Please try again.' });
  }
};
