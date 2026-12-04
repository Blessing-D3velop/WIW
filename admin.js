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
    const { data: ok, error: rpcErr } = await sb.rpc('wiw_is_admin');
    if (rpcErr) { await sb.auth.signOut(); return showLogin('Admin check failed: ' + rpcErr.message + ' (has 1-tables.sql been run?)'); }
    if (!ok) {
      const { data: u } = await sb.auth.getUser();
      const who = u && u.user ? u.user.email : 'this account';
      await sb.auth.signOut();
      return showLogin('Signed in as ' + who + ', but that email is not in the wiw_admins table yet. Add it in the Supabase SQL Editor (see README).');
    }
    $('#loginView').hidden = true; $('#appView').hidden = false;
    showTab('overview');
  }

  $('#logoutBtn').addEventListener('click', async () => { await sb.auth.signOut(); showLogin(); });

  /* ---------- tabs ---------- */
  function showTab(name) {
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== 'tab-' + name; });
    say(globalMsg, '');
    ({ overview: loadOverview, orders: loadOrders, bookings: loadBookings, reviews: loadReviews, services: loadServices, packages: loadPackages, products: loadProducts, gallery: loadGallery })[name]();
  }
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });

  const fail = (e) => { console.error(e); say(globalMsg, 'Something went wrong: ' + (e.message || e), 'err'); };

  /* ---------- overview ---------- */
  async function loadOverview() {
    try {
      const [o, b, p, g, rv] = await Promise.all([
        sb.from('wiw_orders').select('total,status,fulfilment'),
        sb.from('wiw_bookings').select('status,handled,fee'),
        sb.from('wiw_products').select('id', { count: 'exact', head: true }).eq('active', true),
        sb.from('wiw_gallery_images').select('id', { count: 'exact', head: true }),
        sb.from('wiw_reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      ]);
      if (o.error || b.error) throw (o.error || b.error);
      const paidO = o.data.filter(x => x.status === 'paid');
      const paidB = b.data.filter(x => x.status === 'paid');
      $('#tab-overview').innerHTML = `
        <div class="panel-head"><h2>Overview</h2></div>
        <div class="stats">
          <div class="stat"><b>${paidO.filter(x => x.fulfilment === 'new').length}</b><span>New orders to pack</span></div>
          <div class="stat"><b>${paidB.filter(x => !x.handled).length}</b><span>Bookings to confirm</span></div>
          <div class="stat"><b>${rv.count ?? 0}</b><span>Reviews to approve</span></div>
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
    let blob, contentType = 'image/jpeg', ext = 'jpg';
    try {
      blob = await resizeImage(file);
    } catch (e) {
      // Browser could not decode it for resizing: upload the original if it is a normal web image.
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
        throw new Error('"' + file.name + '" is not a supported image (' + (file.type || 'unknown type') + '). Use JPG, PNG or WebP under 10 MB. iPhone HEIC photos are not supported.');
      }
      blob = file; contentType = file.type; ext = file.type.split('/')[1].replace('jpeg', 'jpg');
    }
    const path = crypto.randomUUID() + '.' + ext;
    const { error } = await sb.storage.from(bucket).upload(path, blob, { contentType, cacheControl: '31536000' });
    if (error) throw new Error('Storage upload failed: ' + error.message);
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
    let done = 0, failed = 0, firstError = '';
    for (const f of files) {
      say(msg, `Uploading ${done + failed + 1} of ${files.length}…`);
      try {
        const up = await uploadImage('wiw-gallery', f);
        const { error } = await sb.from('wiw_gallery_images').insert({ url: up.url, storage_path: up.path, sort_order: ++order });
        if (error) throw new Error('Saving to the gallery table failed: ' + error.message);
        done++;
      } catch (err) { console.error(err); failed++; if (!firstError) firstError = err.message || String(err); }
    }
    say(msg, `${done} photo${done === 1 ? '' : 's'} uploaded${failed ? `, ${failed} failed. Reason: ${firstError}` : ''}.`, failed ? 'err' : 'ok');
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

  /* ---------- generic editor pop-up ---------- */
  const overlay = $('#editOverlay');
  function openEditor(title, fields, values, onSave) {
    $('#editTitle').textContent = title;
    say($('#editMsg'), '');
    $('#editFields').innerHTML = fields.map(f => {
      const v = values[f.key] != null ? values[f.key] : (f.default != null ? f.default : '');
      const lab = esc(f.label);
      if (f.type === 'select') return `<label>${lab}<select name="${f.key}" style="width:100%">${f.options.map(o => `<option value="${esc(o.value)}"${String(v) === String(o.value) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
      if (f.type === 'textarea') return `<label>${lab}<textarea name="${f.key}" rows="${f.rows || 3}" maxlength="${f.max || 800}">${esc(v)}</textarea></label>`;
      if (f.type === 'checkbox') return `<label class="check" style="padding-top:0"><input type="checkbox" name="${f.key}"${v ? ' checked' : ''}> ${lab}</label>`;
      return `<label>${lab}<input name="${f.key}" type="${f.type || 'text'}" maxlength="${f.max || 160}" value="${esc(v)}"${f.required ? ' required' : ''}${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}></label>`;
    }).join('');
    overlay.hidden = false;
    $('#editForm').onsubmit = async (e) => {
      e.preventDefault();
      const out = {};
      fields.forEach(f => {
        const el = $('#editForm').elements[f.key];
        out[f.key] = f.type === 'checkbox' ? el.checked : (f.type === 'number' ? Number(el.value) : el.value.trim());
      });
      const btn = $('#editSave'); btn.disabled = true;
      try { await onSave(out); overlay.hidden = true; }
      catch (err) { say($('#editMsg'), 'Could not save: ' + (err.message || err), 'err'); }
      btn.disabled = false;
    };
  }
  $('#editCancel').addEventListener('click', () => { overlay.hidden = true; });

  async function renumber(table, ordered) {
    await Promise.all(ordered.map((r, i) => r.sort_order === i + 1 ? null : sb.from(table).update({ sort_order: i + 1 }).eq('id', r.id)));
  }
  async function move(table, rows, id, dir) {
    const i = rows.findIndex(r => r.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= rows.length) return;
    const arr = rows.slice(); [arr[i], arr[j]] = [arr[j], arr[i]];
    await renumber(table, arr);
  }
  const must = (res) => { if (res.error) throw res.error; return res; };

  /* ---------- reviews ---------- */
  let reviewsCache = [];
  const starsHtml = (n) => '<span class="stars">' + '★'.repeat(n) + '<span class="off">' + '★'.repeat(5 - n) + '</span></span>';
  const REVIEW_FIELDS = [
    { key: 'name', label: 'Name', required: true, max: 60 },
    { key: 'rating', label: 'Stars', type: 'select', default: 5, options: [5, 4, 3, 2, 1].map(n => ({ value: n, label: n + ' star' + (n > 1 ? 's' : '') })) },
    { key: 'service', label: 'Treatment (optional)', max: 80 },
    { key: 'body', label: 'Review', type: 'textarea', rows: 5 }
  ];

  async function loadReviews() {
    const box = $('#reviewsList');
    box.innerHTML = '<p class="empty">Loading…</p>';
    try {
      let q = sb.from('wiw_reviews').select('*').order('created_at', { ascending: false }).limit(300);
      const f = $('#reviewFilter').value;
      if (f !== 'all') q = q.eq('status', f);
      const { data, error } = await q;
      if (error) throw error;
      reviewsCache = data;
      if (!data.length) { box.innerHTML = '<p class="empty">No reviews here.</p>'; return; }
      box.innerHTML = data.map(r => `
        <div class="rev-card" data-id="${r.id}">
          <div class="rev-top">
            <div>${starsHtml(r.rating)} <strong>${esc(r.name)}</strong> <span class="pill ${r.status === 'approved' ? 'paid' : r.status === 'declined' ? 'failed' : ''}">${r.status}</span></div>
            <div class="rev-meta">${fmtDate(r.created_at)}${r.service ? ' · ' + esc(r.service) : ''}</div>
          </div>
          <div class="rev-body">${esc(r.body)}</div>
          <div class="rev-reply"><textarea rows="2" maxlength="500" placeholder="Reply publicly as the spa (optional)" data-reply>${esc(r.reply || '')}</textarea><button class="btn ghost sm" data-savereply>Save reply</button></div>
          <div class="row-actions" style="justify-content:flex-start">
            ${r.status !== 'approved' ? '<button class="btn primary sm" data-approve>Approve</button>' : ''}
            ${r.status !== 'declined' ? '<button class="btn ghost sm" data-decline>Decline</button>' : ''}
            <button class="btn ghost sm" data-editrev>Edit</button>
            <button class="btn danger sm" data-delrev>Delete</button>
          </div>
        </div>`).join('');
    } catch (e) { box.innerHTML = ''; fail(e); }
  }
  $('#reviewFilter').addEventListener('change', loadReviews);
  $('#addReviewBtn').addEventListener('click', () => openEditor('Add a review', REVIEW_FIELDS, { rating: 5 }, async (v) => {
    must(await sb.from('wiw_reviews').insert({ name: v.name, rating: Number(v.rating), service: v.service || null, body: v.body, status: 'approved', reviewed_at: new Date().toISOString() }));
    say(globalMsg, 'Review added.', 'ok'); loadReviews();
  }));
  $('#reviewsList').addEventListener('click', async (e) => {
    const card = e.target.closest('.rev-card'); if (!card) return;
    const id = card.dataset.id, r = reviewsCache.find(x => x.id === id); if (!r) return;
    const setStatus = async (status) => {
      const { error } = await sb.from('wiw_reviews').update({ status, reviewed_at: new Date().toISOString() }).eq('id', id);
      if (error) return fail(error);
      say(globalMsg, status === 'approved' ? 'Review approved. It is now on the website.' : 'Review declined.', 'ok'); loadReviews();
    };
    if (e.target.closest('[data-approve]')) return setStatus('approved');
    if (e.target.closest('[data-decline]')) return setStatus('declined');
    if (e.target.closest('[data-savereply]')) {
      const reply = card.querySelector('[data-reply]').value.trim() || null;
      const { error } = await sb.from('wiw_reviews').update({ reply }).eq('id', id);
      return error ? fail(error) : say(globalMsg, 'Reply saved.', 'ok');
    }
    if (e.target.closest('[data-editrev]')) return openEditor('Edit review', REVIEW_FIELDS, r, async (v) => {
      must(await sb.from('wiw_reviews').update({ name: v.name, rating: Number(v.rating), service: v.service || null, body: v.body }).eq('id', id));
      loadReviews();
    });
    if (e.target.closest('[data-delrev]') && confirm('Delete this review permanently?')) {
      const { error } = await sb.from('wiw_reviews').delete().eq('id', id);
      if (error) return fail(error); loadReviews();
    }
  });

  /* ---------- services & categories ---------- */
  let catCache = [], svcCache = [];
  const ICONS = [['massage', 'Massage'], ['bloom', 'Flower'], ['hand', 'Hand'], ['drop', 'Drop'], ['curve', 'Curve'], ['star', 'Star']];
  const CAT_FIELDS = [
    { key: 'title', label: 'Category name', required: true, placeholder: 'e.g. Massages & Body Treatments' },
    { key: 'icon', label: 'Icon', type: 'select', default: 'bloom', options: ICONS.map(([v, l]) => ({ value: v, label: l })) },
    { key: 'subtitle', label: 'Small note beside the name (optional)', placeholder: 'e.g. children aged 12 & below' },
    { key: 'footnote', label: 'Note under the list (optional)', max: 240 },
    { key: 'two_col', label: 'Show the list in two columns', type: 'checkbox' },
    { key: 'active', label: 'Show on website', type: 'checkbox', default: true }
  ];
  const SVC_FIELDS = [
    { key: 'name', label: 'Treatment name', required: true },
    { key: 'detail', label: 'Duration / sessions (optional)', placeholder: 'e.g. 60 / 90 min' },
    { key: 'price_text', label: 'Price', required: true, placeholder: 'e.g. R680 / R830' },
    { key: 'active', label: 'Show on website', type: 'checkbox', default: true }
  ];

  async function loadServices() {
    const box = $('#servicesList');
    box.innerHTML = '<p class="empty">Loading…</p>';
    try {
      const [c, s] = await Promise.all([
        sb.from('wiw_service_categories').select('*').order('sort_order').order('created_at'),
        sb.from('wiw_services').select('*').order('sort_order').order('created_at')
      ]);
      if (c.error || s.error) throw (c.error || s.error);
      catCache = c.data; svcCache = s.data;
      if (!catCache.length) { box.innerHTML = '<p class="empty">No categories yet. Click “Add category”.</p>'; return; }
      box.innerHTML = catCache.map((cat, ci) => {
        const items = svcCache.filter(x => x.category_id === cat.id);
        return `<div class="cat-card ${cat.active ? '' : 'dim'}" data-cat="${cat.id}">
          <div class="cat-head">
            <h3>${esc(cat.title)}<small>${cat.active ? '' : 'hidden · '}${items.length} item${items.length === 1 ? '' : 's'}</small></h3>
            <div class="cat-actions">
              <button class="mini" data-catup${ci === 0 ? ' disabled' : ''} aria-label="Move category up">↑</button>
              <button class="mini" data-catdown${ci === catCache.length - 1 ? ' disabled' : ''} aria-label="Move category down">↓</button>
              <button class="mini" data-catedit>Edit category</button>
              <button class="mini" data-svcadd>+ Add treatment</button>
              <button class="mini danger" data-catdel>Delete</button>
            </div>
          </div>
          ${items.length ? `<table><thead><tr><th>Treatment</th><th>Duration</th><th>Price</th><th></th></tr></thead><tbody>
            ${items.map((s, si) => `<tr data-svc="${s.id}" class="${s.active ? '' : 'dim'}">
              <td>${esc(s.name)}</td><td>${esc(s.detail || '')}</td><td>${esc(s.price_text)}</td>
              <td><div class="row-actions">
                <button class="mini" data-svcup${si === 0 ? ' disabled' : ''} aria-label="Move up">↑</button>
                <button class="mini" data-svcdown${si === items.length - 1 ? ' disabled' : ''} aria-label="Move down">↓</button>
                <button class="mini" data-svctoggle>${s.active ? 'Hide' : 'Show'}</button>
                <button class="mini" data-svcedit>Edit</button>
                <button class="mini danger" data-svcdel>Delete</button>
              </div></td></tr>`).join('')}
          </tbody></table>` : '<p class="empty">No treatments in this category yet.</p>'}
        </div>`;
      }).join('');
    } catch (e) { box.innerHTML = ''; fail(e); }
  }

  $('#addCategoryBtn').addEventListener('click', () => openEditor('New category', CAT_FIELDS, {}, async (v) => {
    must(await sb.from('wiw_service_categories').insert({ title: v.title, icon: v.icon, subtitle: v.subtitle || null, footnote: v.footnote || null, two_col: v.two_col, active: v.active, sort_order: catCache.length + 1 }));
    loadServices();
  }));

  $('#servicesList').addEventListener('click', async (e) => {
    const catEl = e.target.closest('.cat-card'); if (!catEl) return;
    const cat = catCache.find(c => c.id === catEl.dataset.cat); if (!cat) return;
    const run = async (fn) => { try { await fn(); loadServices(); } catch (err) { fail(err); } };

    if (e.target.closest('[data-catup]')) return run(() => move('wiw_service_categories', catCache, cat.id, -1));
    if (e.target.closest('[data-catdown]')) return run(() => move('wiw_service_categories', catCache, cat.id, 1));
    if (e.target.closest('[data-catedit]')) return openEditor('Edit category', CAT_FIELDS, cat, async (v) => {
      must(await sb.from('wiw_service_categories').update({ title: v.title, icon: v.icon, subtitle: v.subtitle || null, footnote: v.footnote || null, two_col: v.two_col, active: v.active }).eq('id', cat.id));
      loadServices();
    });
    if (e.target.closest('[data-catdel]')) {
      if (!confirm(`Delete the category “${cat.title}” and ALL treatments inside it?`)) return;
      return run(async () => must(await sb.from('wiw_service_categories').delete().eq('id', cat.id)));
    }
    if (e.target.closest('[data-svcadd]')) {
      const count = svcCache.filter(x => x.category_id === cat.id).length;
      return openEditor('New treatment in ' + cat.title, SVC_FIELDS, {}, async (v) => {
        must(await sb.from('wiw_services').insert({ category_id: cat.id, name: v.name, detail: v.detail || null, price_text: v.price_text, active: v.active, sort_order: count + 1 }));
        loadServices();
      });
    }
    const row = e.target.closest('tr[data-svc]'); if (!row) return;
    const svc = svcCache.find(x => x.id === row.dataset.svc); if (!svc) return;
    const siblings = svcCache.filter(x => x.category_id === cat.id);
    if (e.target.closest('[data-svcup]')) return run(() => move('wiw_services', siblings, svc.id, -1));
    if (e.target.closest('[data-svcdown]')) return run(() => move('wiw_services', siblings, svc.id, 1));
    if (e.target.closest('[data-svctoggle]')) return run(async () => must(await sb.from('wiw_services').update({ active: !svc.active }).eq('id', svc.id)));
    if (e.target.closest('[data-svcedit]')) return openEditor('Edit treatment', SVC_FIELDS, svc, async (v) => {
      must(await sb.from('wiw_services').update({ name: v.name, detail: v.detail || null, price_text: v.price_text, active: v.active }).eq('id', svc.id));
      loadServices();
    });
    if (e.target.closest('[data-svcdel]')) {
      if (!confirm(`Delete “${svc.name}”?`)) return;
      return run(async () => must(await sb.from('wiw_services').delete().eq('id', svc.id)));
    }
  });

  /* ---------- packages ---------- */
  let pkgCache = [];
  const PKG_FIELDS = [
    { key: 'name', label: 'Package name', required: true },
    { key: 'price_text', label: 'Price', required: true, placeholder: 'e.g. R1060' },
    { key: 'description', label: 'What is included', type: 'textarea', rows: 4, max: 400 },
    { key: 'active', label: 'Show on website', type: 'checkbox', default: true }
  ];
  async function loadPackages() {
    const box = $('#packagesTable');
    box.innerHTML = '<p class="empty">Loading…</p>';
    try {
      const { data, error } = await sb.from('wiw_packages').select('*').order('sort_order').order('created_at');
      if (error) throw error;
      pkgCache = data;
      if (!data.length) { box.innerHTML = '<p class="empty">No packages yet.</p>'; return; }
      box.innerHTML = `<table><thead><tr><th>Package</th><th>Price</th><th>Includes</th><th></th></tr></thead><tbody>
        ${data.map((p, i) => `<tr data-id="${p.id}" class="${p.active ? '' : 'dim'}">
          <td><strong>${esc(p.name)}</strong>${p.active ? '' : '<br><span class="pill off">Hidden</span>'}</td><td>${esc(p.price_text)}</td><td>${esc(p.description || '')}</td>
          <td><div class="row-actions">
            <button class="mini" data-up${i === 0 ? ' disabled' : ''} aria-label="Move up">↑</button>
            <button class="mini" data-down${i === data.length - 1 ? ' disabled' : ''} aria-label="Move down">↓</button>
            <button class="mini" data-toggle>${p.active ? 'Hide' : 'Show'}</button>
            <button class="mini" data-edit>Edit</button>
            <button class="mini danger" data-del>Delete</button>
          </div></td></tr>`).join('')}
      </tbody></table>`;
    } catch (e) { box.innerHTML = ''; fail(e); }
  }
  $('#addPackageBtn').addEventListener('click', () => openEditor('New package', PKG_FIELDS, {}, async (v) => {
    must(await sb.from('wiw_packages').insert({ name: v.name, price_text: v.price_text, description: v.description || null, active: v.active, sort_order: pkgCache.length + 1 }));
    loadPackages();
  }));
  $('#packagesTable').addEventListener('click', async (e) => {
    const row = e.target.closest('tr[data-id]'); if (!row) return;
    const p = pkgCache.find(x => x.id === row.dataset.id); if (!p) return;
    const run = async (fn) => { try { await fn(); loadPackages(); } catch (err) { fail(err); } };
    if (e.target.closest('[data-up]')) return run(() => move('wiw_packages', pkgCache, p.id, -1));
    if (e.target.closest('[data-down]')) return run(() => move('wiw_packages', pkgCache, p.id, 1));
    if (e.target.closest('[data-toggle]')) return run(async () => must(await sb.from('wiw_packages').update({ active: !p.active }).eq('id', p.id)));
    if (e.target.closest('[data-edit]')) return openEditor('Edit package', PKG_FIELDS, p, async (v) => {
      must(await sb.from('wiw_packages').update({ name: v.name, price_text: v.price_text, description: v.description || null, active: v.active }).eq('id', p.id));
      loadPackages();
    });
    if (e.target.closest('[data-del]') && confirm(`Delete “${p.name}”?`)) return run(async () => must(await sb.from('wiw_packages').delete().eq('id', p.id)));
  });

  init();
})();
