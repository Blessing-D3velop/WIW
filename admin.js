// Admin dashboard. Talks to Supabase directly with the signed-in admin's session;
// Row Level Security (see supabase/schema.sql) is what actually protects the data.
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => 'R' + (Number(n) || 0).toLocaleString('en-ZA', { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 });
  const fmtDate = (d) => d ? new Date(d).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }) : '';

  let sb;
  let productsCache = [];
  let galleryCache = [];

  function say(el, msg, kind) { el.textContent = msg || ''; el.className = 'msg' + (kind ? ' ' + kind : ''); }
  const globalMsg = $('#globalMsg');

  /* ---------- auth ---------- */
  async function init() {
    try {
      let cfg;
      try { const r = await fetch('/api/config'); if (!r.ok) throw new Error('no api'); cfg = await r.json(); }
      catch (err) { if (window.WIW_CONFIG) cfg = window.WIW_CONFIG; else throw new Error('Could not reach /api/config. When testing locally, fill in config.local.js.'); }
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) throw new Error('Supabase environment variables are not set on Vercel.');
      sb = supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    } catch (e) {
      showLogin('Could not load settings: ' + e.message);
      return;
    }
    const { data } = await sb.auth.getSession();
    if (data.session) await enter(); else showLogin();
  }

  function showLogin(msg) {
    $('#appView').hidden = true; $('#loginView').hidden = false;
    say($('#loginMsg'), msg || '', 'err');
  }

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    say($('#loginMsg'), '');
    const { error } = await sb.auth.signInWithPassword({ email: $('#loginEmail').value.trim(), password: $('#loginPass').value });
    if (error) return say($('#loginMsg'), 'Sign-in failed: ' + error.message, 'err');
    await enter();
  });

  async function enter() {
    const { data: ok } = await sb.rpc('wiw_is_admin');
    if (!ok) { await sb.auth.signOut(); return showLogin('This account is not an admin. Ask the developer to add your email.'); }
    $('#loginView').hidden = true; $('#appView').hidden = false;
    showTab('overview');
  }

  $('#logoutBtn').addEventListener('click', async () => { await sb.auth.signOut(); showLogin(); });

  /* ---------- tabs ---------- */
  function showTab(name) {
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== 'tab-' + name; });
    say(globalMsg, '');
    ({ overview: loadOverview, orders: loadOrders, bookings: loadBookings, products: loadProducts, gallery: loadGallery })[name]();
  }
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });

  const fail = (e) => { console.error(e); say(globalMsg, 'Something went wrong: ' + (e.message || e), 'err'); };

  /* ---------- overview ---------- */
  async function loadOverview() {
    try {
      const [o, b, p, g] = await Promise.all([
        sb.from('wiw_orders').select('total,status,fulfilment'),
        sb.from('wiw_bookings').select('status,handled,fee'),
        sb.from('wiw_products').select('id', { count: 'exact', head: true }).eq('active', true),
        sb.from('wiw_gallery_images').select('id', { count: 'exact', head: true })
      ]);
      if (o.error || b.error) throw (o.error || b.error);
      const paidO = o.data.filter(x => x.status === 'paid');
      const paidB = b.data.filter(x => x.status === 'paid');
      $('#tab-overview').innerHTML = `
        <div class="panel-head"><h2>Overview</h2></div>
        <div class="stats">
          <div class="stat"><b>${paidO.filter(x => x.fulfilment === 'new').length}</b><span>New orders to pack</span></div>
          <div class="stat"><b>${paidB.filter(x => !x.handled).length}</b><span>Bookings to confirm</span></div>
          <div class="stat"><b>${money(paidO.reduce((s, x) => s + Number(x.total), 0))}</b><span>Store sales (paid)</span></div>
          <div class="stat"><b>${paidO.length}</b><span>Paid orders</span></div>
          <div class="stat"><b>${paidB.length}</b><span>Paid bookings</span></div>
          <div class="stat"><b>${p.count ?? 0}</b><span>Products live</span></div>
          <div class="stat"><b>${g.count ?? 0}</b><span>Gallery photos</span></div>
        </div>`;
    } catch (e) { fail(e); }
  }

  /* ---------- orders ---------- */
  async function loadOrders() {
    const box = $('#ordersTable');
    box.innerHTML = '<p class="empty">Loading…</p>';
    try {
      let q = sb.from('wiw_orders').select('*, wiw_order_items(*)').order('created_at', { ascending: false }).limit(200);
      const f = $('#orderFilter').value;
      if (f === 'paid') q = q.eq('status', 'paid'); else if (f === 'open') q = q.neq('status', 'paid');
      const { data, error } = await q;
      if (error) throw error;
      if (!data.length) { box.innerHTML = '<p class="empty">No orders to show.</p>'; return; }
      box.innerHTML = `<table><thead><tr><th>#</th><th>Date</th><th>Customer</th><th>Total</th><th>Payment</th><th>Fulfilment</th><th></th></tr></thead><tbody>
        ${data.map(o => `
        <tr data-id="${o.id}">
          <td>${o.order_no}</td><td>${fmtDate(o.created_at)}</td><td>${esc(o.customer_name)}</td><td>${money(o.total)}</td>
          <td><span class="pill ${o.status}">${o.status}</span></td>
          <td><select data-fulfil>${['new', 'packed', 'shipped', 'collected'].map(s => `<option value="${s}"${o.fulfilment === s ? ' selected' : ''}>${s}</option>`).join('')}</select></td>
          <td><button class="link" data-toggle>Details</button></td>
        </tr>
        <tr class="sub" data-sub="${o.id}" hidden><td colspan="7">
          <strong>${esc(o.customer_name)}</strong> · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · <a href="mailto:${esc(o.email)}">${esc(o.email)}</a><br>
          ${o.delivery_method === 'delivery' ? 'Delivery to: ' + esc(o.address) : 'Collect at the spa'}<br>
          ${(o.wiw_order_items || []).map(i => `${i.qty} × ${esc(i.name)} (${money(i.price)})`).join('<br>')}<br>
          Subtotal ${money(o.subtotal)} · Delivery ${money(o.shipping)} · <strong>Total ${money(o.total)}</strong>
          ${o.paid_at ? `<br>Paid ${fmtDate(o.paid_at)}` : ''}
        </td></tr>`).join('')}
      </tbody></table>`;
    } catch (e) { box.innerHTML = ''; fail(e); }
  }
  $('#orderFilter').addEventListener('change', loadOrders);
  $('#ordersTable').addEventListener('click', (e) => {
    const t = e.target.closest('[data-toggle]');
    if (!t) return;
    const row = t.closest('tr'); const sub = $(`[data-sub="${row.dataset.id}"]`);
    sub.hidden = !sub.hidden;
  });
  $('#ordersTable').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-fulfil]')) return;
    const id = e.target.closest('tr').dataset.id;
    const { error } = await sb.from('wiw_orders').update({ fulfilment: e.target.value }).eq('id', id);
    if (error) fail(error); else say(globalMsg, 'Order updated.', 'ok');
  });

  /* ---------- bookings ---------- */
  async function loadBookings() {
    const box = $('#bookingsTable');
    box.innerHTML = '<p class="empty">Loading…</p>';
    try {
      let q = sb.from('wiw_bookings').select('*').order('created_at', { ascending: false }).limit(200);
      if ($('#bookingFilter').value === 'paid') q = q.eq('status', 'paid');
      const { data, error } = await q;
      if (error) throw error;
      if (!data.length) { box.innerHTML = '<p class="empty">No bookings to show.</p>'; return; }
      box.innerHTML = `<table><thead><tr><th>Requested</th><th>Client</th><th>Treatment</th><th>Preferred slot</th><th>Fee</th><th>Confirmed</th><th></th></tr></thead><tbody>
        ${data.map(b => {
          const wa = 'https://wa.me/' + String(b.phone).replace(/\D/g, '').replace(/^0/, '27') +
            '?text=' + encodeURIComponent(`Hi ${b.name}, this is Women in Wellness Spa. Thank you for your booking request for ${b.service} on ${b.preferred_date} at ${b.preferred_time}.`);
          return `<tr data-id="${b.id}">
            <td>${fmtDate(b.created_at)}</td>
            <td><strong>${esc(b.name)}</strong><br><a href="tel:${esc(b.phone)}">${esc(b.phone)}</a>${b.email ? '<br>' + esc(b.email) : ''}${b.notes ? `<br><em>${esc(b.notes)}</em>` : ''}</td>
            <td>${esc(b.service)}</td>
            <td>${esc(b.preferred_date)}<br>${esc(b.preferred_time)}</td>
            <td><span class="pill ${b.status}">${b.status}</span> ${money(b.fee)}</td>
            <td><input type="checkbox" data-handled ${b.handled ? 'checked' : ''} style="width:auto" aria-label="Confirmed with client"></td>
            <td><a class="link" href="${wa}" target="_blank" rel="noopener">WhatsApp</a></td>
          </tr>`; }).join('')}
      </tbody></table>`;
    } catch (e) { box.innerHTML = ''; fail(e); }
  }
  $('#bookingFilter').addEventListener('change', loadBookings);
  $('#bookingsTable').addEventListener('change', async (e) => {
    if (!e.target.matches('[data-handled]')) return;
    const { error } = await sb.from('wiw_bookings').update({ handled: e.target.checked }).eq('id', e.target.closest('tr').dataset.id);
    if (error) fail(error); else say(globalMsg, 'Booking updated.', 'ok');
  });

  /* ---------- images ---------- */
  async function resizeImage(file, max = 1800, quality = 0.86) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not process image'))), 'image/jpeg', quality));
  }
  async function uploadImage(bucket, file) {
    const blob = await resizeImage(file);
    const path = `${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw error;
    return { path, url: sb.storage.from(bucket).getPublicUrl(path).data.publicUrl };
  }

  /* ---------- products ---------- */
  const pf = {
    form: $('#productForm'), id: $('#pId'), name: $('#pName'), price: $('#pPrice'), stock: $('#pStock'), cat: $('#pCategory'),
    active: $('#pActive'), short: $('#pShort'), desc: $('#pDesc'), details: $('#pDetails'), file: $('#pFile'), preview: $('#pPreview'), msg: $('#productMsg')
  };

  async function loadProducts() {
    const box = $('#productsTable');
    box.innerHTML = '<p class="empty">Loading…</p>';
    try {
      const { data, error } = await sb.from('wiw_products').select('*').order('sort_order').order('created_at');
      if (error) throw error;
      productsCache = data;
      if (!data.length) { box.innerHTML = '<p class="empty">No products yet. Click “Add product”.</p>'; return; }
      box.innerHTML = `<table><thead><tr><th></th><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>
        ${data.map(p => `<tr data-id="${p.id}">
          <td>${p.image_url ? `<img class="thumb" src="${esc(p.image_url)}" alt="">` : '<div class="thumb"></div>'}</td>
          <td><strong>${esc(p.name)}</strong><br><span class="muted">${esc(p.category || '')}</span></td>
          <td>${money(p.price)}</td>
          <td>${p.stock <= 0 ? '<span class="pill failed">Sold out</span>' : p.stock}</td>
          <td><span class="pill ${p.active ? 'paid' : 'off'}">${p.active ? 'Live' : 'Hidden'}</span></td>
          <td><div class="row-actions"><button class="btn ghost sm" data-edit>Edit</button><button class="btn danger sm" data-del>Delete</button></div></td>
        </tr>`).join('')}
      </tbody></table>`;
    } catch (e) { box.innerHTML = ''; fail(e); }
  }

  function openProductForm(p) {
    pf.form.reset();
    pf.id.value = p ? p.id : '';
    $('#productFormTitle').textContent = p ? 'Edit product' : 'New product';
    pf.name.value = p ? p.name : ''; pf.price.value = p ? p.price : ''; pf.stock.value = p ? p.stock : 10;
    pf.cat.value = p ? (p.category || '') : ''; pf.active.checked = p ? p.active : true;
    pf.short.value = p ? (p.short_description || '') : ''; pf.desc.value = p ? (p.description || '') : ''; pf.details.value = p ? (p.details || '') : '';
    pf.preview.hidden = !(p && p.image_url); if (p && p.image_url) pf.preview.src = p.image_url;
    say(pf.msg, '');
    pf.form.hidden = false; pf.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('#newProductBtn').addEventListener('click', () => openProductForm(null));
  $('#productCancel').addEventListener('click', () => { pf.form.hidden = true; });
  pf.file.addEventListener('change', () => {
    const f = pf.file.files[0];
    if (f) { pf.preview.src = URL.createObjectURL(f); pf.preview.hidden = false; }
  });

  pf.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#productSave'); btn.disabled = true; say(pf.msg, 'Saving…');
    try {
      const existing = productsCache.find(p => p.id === pf.id.value);
      const row = {
        name: pf.name.value.trim(), price: Number(pf.price.value), stock: parseInt(pf.stock.value, 10) || 0,
        category: pf.cat.value.trim() || null, active: pf.active.checked,
        short_description: pf.short.value.trim() || null, description: pf.desc.value.trim() || null, details: pf.details.value.trim() || null
      };
      const file = pf.file.files[0];
      if (file) {
        const up = await uploadImage('wiw-products', file);
        row.image_url = up.url; row.image_path = up.path;
        if (existing && existing.image_path) await sb.storage.from('wiw-products').remove([existing.image_path]);
      }
      const res = existing ? await sb.from('wiw_products').update(row).eq('id', existing.id) : await sb.from('wiw_products').insert(row);
      if (res.error) throw res.error;
      pf.form.hidden = true; say(globalMsg, 'Product saved.', 'ok'); loadProducts();
    } catch (err) { say(pf.msg, 'Could not save: ' + (err.message || err), 'err'); }
    btn.disabled = false;
  });

  $('#productsTable').addEventListener('click', async (e) => {
    const row = e.target.closest('tr[data-id]'); if (!row) return;
    const p = productsCache.find(x => x.id === row.dataset.id); if (!p) return;
    if (e.target.closest('[data-edit]')) return openProductForm(p);
    if (e.target.closest('[data-del]')) {
      if (!confirm(`Delete “${p.name}”? Past orders keep their record of it.`)) return;
      const { error } = await sb.from('wiw_products').delete().eq('id', p.id);
      if (error) return fail(error);
      if (p.image_path) await sb.storage.from('wiw-products').remove([p.image_path]);
      say(globalMsg, 'Product deleted.', 'ok'); loadProducts();
    }
  });

  /* ---------- gallery ---------- */
  async function loadGallery() {
    try {
      const { data, error } = await sb.from('wiw_gallery_images').select('*').order('sort_order').order('created_at');
      if (error) throw error;
      galleryCache = data; renderGallery();
    } catch (e) { fail(e); }
  }
  function renderGallery() {
    const g = $('#galleryGrid');
    if (!galleryCache.length) { g.innerHTML = '<p class="empty" style="grid-column:1/-1">No photos yet. Click “Upload photos”.</p>'; return; }
    g.innerHTML = galleryCache.map((im, i) => `
      <div class="gal-item" data-id="${im.id}">
        <img src="${esc(im.url)}" alt="Gallery photo ${i + 1}" loading="lazy">
        <div class="gal-bar">
          <button data-left aria-label="Move earlier"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-left"></i></button>
          <button class="del" data-del aria-label="Delete photo"><i class="fa-solid fa-trash"></i></button>
          <button data-right aria-label="Move later"${i === galleryCache.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-right"></i></button>
        </div>
      </div>`).join('');
  }

  $('#galleryFiles').addEventListener('change', async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    const msg = $('#galleryMsg');
    let order = galleryCache.reduce((m, x) => Math.max(m, x.sort_order), 0);
    let done = 0, failed = 0;
    for (const f of files) {
      say(msg, `Uploading ${done + failed + 1} of ${files.length}…`);
      try {
        const up = await uploadImage('wiw-gallery', f);
        const { error } = await sb.from('wiw_gallery_images').insert({ url: up.url, storage_path: up.path, sort_order: ++order });
        if (error) throw error;
        done++;
      } catch (err) { console.error(err); failed++; }
    }
    say(msg, `${done} photo${done === 1 ? '' : 's'} uploaded${failed ? `, ${failed} failed (unsupported or too large)` : ''}.`, failed ? 'err' : 'ok');
    loadGallery();
  });

  $('#galleryGrid').addEventListener('click', async (e) => {
    const item = e.target.closest('.gal-item'); if (!item) return;
    const i = galleryCache.findIndex(x => x.id === item.dataset.id); if (i < 0) return;
    if (e.target.closest('[data-del]')) {
      if (!confirm('Remove this photo from the website gallery?')) return;
      const im = galleryCache[i];
      const { error } = await sb.from('wiw_gallery_images').delete().eq('id', im.id);
      if (error) return fail(error);
      if (im.storage_path) await sb.storage.from('wiw-gallery').remove([im.storage_path]);
      say($('#galleryMsg'), 'Photo removed.', 'ok'); return loadGallery();
    }
    const dir = e.target.closest('[data-left]') ? -1 : e.target.closest('[data-right]') ? 1 : 0;
    if (!dir) return;
    const j = i + dir; if (j < 0 || j >= galleryCache.length) return;
    const arr = galleryCache.slice(); [arr[i], arr[j]] = [arr[j], arr[i]];
    try {
      await Promise.all(arr.map((im, idx) => im.sort_order === idx + 1 ? null : sb.from('wiw_gallery_images').update({ sort_order: idx + 1 }).eq('id', im.id)));
      loadGallery();
    } catch (err) { fail(err); }
  });

  init();
})();
