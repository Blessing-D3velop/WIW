// Dynamic content: treatments, packages and customer reviews, all managed from /admin.html.
// The original text in index.html stays on the page as a fallback and is only replaced
// when the data loads successfully from Supabase.
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = ['massage', 'bloom', 'hand', 'drop', 'curve', 'star'];

  /* ---------- treatments + packages ---------- */
  async function loadMenu() {
    const grid = $('#menuGrid');
    if (grid) {
      try {
        const [cats, svcs] = await Promise.all([
          window.WIW.rest('wiw_service_categories?select=*&active=eq.true&order=sort_order.asc,created_at.asc'),
          window.WIW.rest('wiw_services?select=*&active=eq.true&order=sort_order.asc,created_at.asc')
        ]);
        if (Array.isArray(cats) && cats.length) {
          grid.innerHTML = cats.map(c => {
            const items = svcs.filter(s => s.category_id === c.id);
            if (!items.length) return '';
            const icon = ICONS.includes(c.icon) ? c.icon : 'bloom';
            return `<div class="menu-card">
              <div class="menu-icon"><svg width="26" height="26"><use href="#ic-${icon}"/></svg></div>
              <h3>${esc(c.title)}${c.subtitle ? ` <span class="note">${esc(c.subtitle)}</span>` : ''}</h3>
              <ul class="price-list${c.two_col ? ' two-col' : ''}">
                ${items.map(s => `<li><span>${esc(s.name)}${s.detail ? ` <em>${esc(s.detail)}</em>` : ''}</span><b>${esc(s.price_text)}</b></li>`).join('')}
              </ul>
              ${c.footnote ? `<p class="price-foot">${esc(c.footnote)}</p>` : ''}
            </div>`;
          }).join('');
          fillServiceSelect(cats.map(c => c.title));
        }
      } catch (e) { console.warn('Treatments: showing the built-in menu.', e); }
    }
    const pg = $('#packGrid');
    if (pg) {
      try {
        const packs = await window.WIW.rest('wiw_packages?select=*&active=eq.true&order=sort_order.asc,created_at.asc');
        if (Array.isArray(packs) && packs.length) {
          pg.innerHTML = packs.map(p => `<div class="pack"><h3>${esc(p.name)}</h3><div class="price">${esc(p.price_text)}</div><p>${esc(p.description || '')}</p></div>`).join('');
        }
      } catch (e) { console.warn('Packages: showing the built-in list.', e); }
    }
  }

  /* ---------- reviews ---------- */
  const grid = $('#reviewGrid');
  const summary = $('#reviewSummary');
  const moreBtn = $('#moreReviewsBtn');
  const SHOW = 6;
  let reviews = [], showAll = false;

  const stars = (n) => '<i class="fa-solid fa-star"></i>'.repeat(n) + '<i class="fa-regular fa-star off"></i>'.repeat(5 - n);

  function renderReviews() {
    const list = showAll ? reviews : reviews.slice(0, SHOW);
    grid.innerHTML = list.map(r => `
      <div class="review-card">
        <div class="review-stars" role="img" aria-label="${r.rating} out of 5 stars">${stars(r.rating)}</div>
        <p>&ldquo;${esc(r.body)}&rdquo;</p>
        <div class="review-author">${esc(r.name)}${r.service ? ` <span class="review-svc">· ${esc(r.service)}</span>` : ''}</div>
        ${r.reply ? `<div class="review-reply"><strong>Women in Wellness Spa</strong>${esc(r.reply)}</div>` : ''}
      </div>`).join('');
    moreBtn.hidden = reviews.length <= SHOW;
    moreBtn.textContent = showAll ? 'Show fewer reviews' : `Show all ${reviews.length} reviews`;
  }

  async function loadReviews() {
    if (!grid) return;
    try {
      const rows = await window.WIW.rest('wiw_reviews?select=id,name,rating,body,service,reply,created_at&status=eq.approved&order=created_at.desc&limit=100');
      if (!Array.isArray(rows) || !rows.length) return;      // keep the built-in reviews
      reviews = rows;
      const avg = rows.reduce((s, r) => s + r.rating, 0) / rows.length;
      summary.hidden = false;
      summary.innerHTML = `<span class="avg">${avg.toFixed(1)}</span><span class="review-stars" aria-hidden="true">${stars(Math.round(avg))}</span><span class="count">${rows.length} review${rows.length === 1 ? '' : 's'}</span>`;
      renderReviews();
    } catch (e) { console.warn('Reviews: showing the built-in reviews.', e); }
  }
  moreBtn.addEventListener('click', () => { showAll = !showAll; renderReviews(); });

  /* ---------- write a review ---------- */
  const modal = $('#reviewModal');
  const form = $('#reviewForm');
  const starInput = $('#starInput');
  let rating = 0, openedAt = 0;

  function fillServiceSelect(titles) {
    const sel = $('#rvService');
    if (!sel || sel.options.length > 1) return;
    titles.forEach(t => { const o = document.createElement('option'); o.value = t; o.textContent = t; sel.appendChild(o); });
  }
  function paintStars(n) {
    starInput.querySelectorAll('button').forEach(b => {
      const v = Number(b.dataset.v);
      b.classList.toggle('on', v <= n);
      b.setAttribute('aria-checked', String(v === rating));
    });
  }
  starInput.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) { rating = Number(b.dataset.v); paintStars(rating); } });
  starInput.addEventListener('mouseover', (e) => { const b = e.target.closest('button[data-v]'); if (b) paintStars(Number(b.dataset.v)); });
  starInput.addEventListener('mouseleave', () => paintStars(rating));

  function openReview() {
    form.reset(); rating = 0; paintStars(0);
    $('#reviewError').textContent = '';
    $('#reviewFormWrap').hidden = false; $('#reviewThanks').hidden = true;
    modal.classList.add('open'); lockScroll(); openedAt = Date.now();
  }
  function closeReview() { modal.classList.remove('open'); unlockScroll(); }
  $('#writeReviewBtn').addEventListener('click', openReview);
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) closeReview(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) closeReview(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#reviewError'); err.textContent = '';
    const name = $('#rvName').value.trim(), text = $('#rvText').value.trim();
    if (!rating) { err.textContent = 'Please choose a star rating.'; return; }
    if (name.length < 2) { err.textContent = 'Please enter your name.'; return; }
    if (text.length < 10) { err.textContent = 'Please write at least a sentence or two.'; return; }
    const btn = $('#reviewSubmit'); const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const res = await fetch('/api/submit-review', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, rating, text, service: $('#rvService').value, website: $('#rvWebsite').value, elapsed: Date.now() - openedAt })
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'Something went wrong.');
      $('#reviewFormWrap').hidden = true; $('#reviewThanks').hidden = false;
    } catch (ex) { err.textContent = ex.message || 'Something went wrong. Please try again.'; }
    btn.disabled = false; btn.textContent = label;
  });

  loadMenu();
  loadReviews();
})();
