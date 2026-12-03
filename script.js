// Shared helpers used by the gallery, store and booking form.
// Config (Supabase URL + public anon key, fees) comes from /api/config, which reads the
// Vercel environment variables, so nothing secret or hard-coded lives in the front end.
window.WIW = (function () {
  let cfgPromise;
  function config() {
    if (!cfgPromise) {
      cfgPromise = fetch('/api/config').then(r => {
        if (!r.ok) throw new Error('config ' + r.status);
        return r.json();
      }).catch(err => {
        // Local testing (Live Server): fall back to config.local.js
        if (window.WIW_CONFIG && window.WIW_CONFIG.supabaseUrl) return window.WIW_CONFIG;
        throw err;
      });
    }
    return cfgPromise;
  }
  async function rest(path) {
    const c = await config();
    if (!c.supabaseUrl || !c.supabaseAnonKey) throw new Error('Supabase is not configured');
    const headers = { apikey: c.supabaseAnonKey };
    if (c.supabaseAnonKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + c.supabaseAnonKey;
    const r = await fetch(c.supabaseUrl + '/rest/v1/' + path, { headers });
    if (!r.ok) throw new Error('rest ' + r.status);
    return r.json();
  }
  // Takes the signed PayFast fields from our API and posts them to PayFast.
  function payfastRedirect(payload) {
    const f = document.createElement('form');
    f.method = 'POST';
    f.action = payload.action;
    Object.entries(payload.fields).forEach(([k, v]) => {
      const i = document.createElement('input');
      i.type = 'hidden'; i.name = k; i.value = v;
      f.appendChild(i);
    });
    document.body.appendChild(f);
    f.submit();
  }
  return { config, rest, payfastRedirect };
})();

// Reveal-on-scroll runs first and stands alone, so a problem anywhere else on the
// page (gallery, booking form, etc.) can never stop sections from becoming visible.
try {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('show'); });
  }, { threshold: 0.15 });
  document.querySelectorAll('.fade').forEach(el => io.observe(el));
} catch (err) {
  // Fallback: if IntersectionObserver isn't available or something goes wrong,
  // just show everything immediately rather than leaving the page blank.
  document.querySelectorAll('.fade').forEach(el => el.classList.add('show'));
  console.error('Reveal-on-scroll failed, showing all sections instead:', err);
}

// Header solid state on scroll
try {
  const header = document.getElementById('siteHeader');
  if (header) {
    function updateHeader(){
      if (window.scrollY > 60) header.classList.add('solid');
      else header.classList.remove('solid');
    }
    window.addEventListener('scroll', updateHeader);
    updateHeader();
  }
} catch (err) {
  console.error('Header scroll effect failed:', err);
}

// Mobile menu - full-screen overlay, with body scroll lock
function lockScroll(){
  document.documentElement.classList.add('no-scroll');
  document.body.classList.add('no-scroll');
}
function unlockScroll(){
  document.documentElement.classList.remove('no-scroll');
  document.body.classList.remove('no-scroll');
}
try {
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');
  const mobileMenuClose = document.getElementById('mobileMenuClose');

  function openMenu(){
    mobileMenu.classList.add('open');
    lockScroll();
  }
  function closeMenu(){
    mobileMenu.classList.remove('open');
    unlockScroll();
  }
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      if (mobileMenu.classList.contains('open')) closeMenu();
      else openMenu();
    });
    if (mobileMenuClose) mobileMenuClose.addEventListener('click', closeMenu);
    mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileMenu.classList.contains('open')) closeMenu();
    });
  }
} catch (err) {
  console.error('Mobile menu failed:', err);
}

// Gallery + lightbox. Photos come from the Supabase gallery_images table (managed from
// /admin.html). If Supabase can't be reached, the original local images are shown instead.
try {
  const galleryGrid = document.getElementById('galleryGrid');
  if (galleryGrid) {
    const TOTAL_IMAGES = 25;
    const fallbackImages = [];
    for (let i = 1; i <= TOTAL_IMAGES; i++) fallbackImages.push(`images/image${i}.jpeg`);
    let images = [];

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxClose = document.getElementById('lightboxClose');
    const lightboxPrev = document.getElementById('lightboxPrev');
    const lightboxNext = document.getElementById('lightboxNext');

    let currentIndex = 0;

    function renderImage(index){
      if (!lightboxImg || !images.length) return;
      currentIndex = (index + images.length) % images.length;
      lightboxImg.classList.add('fading');
      window.setTimeout(() => {
        lightboxImg.src = images[currentIndex];
        lightboxImg.alt = `Women in Wellness Spa Rustenburg – spa treatment gallery photo ${currentIndex + 1}`;
        lightboxImg.classList.remove('fading');
      }, 150);
    }

    function openLightbox(index){
      renderImage(index);
      if (lightbox) lightbox.classList.add('open');
      lockScroll();
    }
    function closeLightbox(){
      if (lightbox) lightbox.classList.remove('open');
      unlockScroll();
    }
    function showPrev(e){ if (e) e.stopPropagation(); renderImage(currentIndex - 1); }
    function showNext(e){ if (e) e.stopPropagation(); renderImage(currentIndex + 1); }

    if (lightboxClose) lightboxClose.addEventListener('click', (e) => { e.stopPropagation(); closeLightbox(); });
    if (lightboxPrev) lightboxPrev.addEventListener('click', showPrev);
    if (lightboxNext) lightboxNext.addEventListener('click', showNext);

    if (lightbox) {
      // Click outside the image/buttons (on the dark backdrop) closes the lightbox
      lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeLightbox();
      });
    }

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
      if (!lightbox || !lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') showPrev();
      else if (e.key === 'ArrowRight') showNext();
    });

    function renderGallery(list){
      images = list;
      galleryGrid.innerHTML = '';
      images.forEach((src, i) => {
        const item = document.createElement('div');
        item.className = 'g-item';
        const img = document.createElement('img');
        img.src = src;
        img.alt = `Women in Wellness Spa Rustenburg – spa treatment gallery photo ${i + 1}`;
        img.loading = 'lazy';
        img.decoding = 'async';
        item.appendChild(img);
        item.addEventListener('click', () => openLightbox(i));
        galleryGrid.appendChild(item);
      });
    }

    (async () => {
      let list = null;
      try {
        const rows = await window.WIW.rest('wiw_gallery_images?select=url&order=sort_order.asc,created_at.asc');
        if (Array.isArray(rows)) list = rows.map(r => r.url);
      } catch (err) {
        console.warn('Gallery: using local images because Supabase was unavailable.', err);
      }
      renderGallery(list || fallbackImages);
    })();
  }
} catch (err) {
  console.error('Gallery failed to load:', err);
}

// Scroll-spy: highlight the current section's nav link
try {
  const navLinks = document.querySelectorAll('.nav-link[data-section]');
  if (navLinks.length) {
    const sections = Array.from(navLinks)
      .map(link => document.getElementById(link.dataset.section))
      .filter(Boolean);
    const spy = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          navLinks.forEach(link => link.classList.toggle('active', link.dataset.section === id));
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(section => spy.observe(section));
  }
} catch (err) {
  console.error('Nav scroll-spy failed:', err);
}

// FAQ accordion
try {
  document.querySelectorAll('.faq-item').forEach(item => {
    const question = item.querySelector('.faq-question');
    const answer = item.querySelector('.faq-answer');
    if (!question || !answer) return;
    question.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(openItem => {
        if (openItem !== item) {
          openItem.classList.remove('open');
          const openAnswer = openItem.querySelector('.faq-answer');
          if (openAnswer) openAnswer.style.maxHeight = null;
        }
      });
      item.classList.toggle('open', !isOpen);
      answer.style.maxHeight = !isOpen ? `${answer.scrollHeight}px` : null;
    });
  });
} catch (err) {
  console.error('FAQ accordion failed:', err);
}

// Booking form -> R200 booking fee via PayFast (guarded — only runs if #bookingForm exists)
try {
  const bookingForm = document.getElementById('bookingForm');
  const formNote = document.getElementById('formNote');
  const submitBtn = document.getElementById('bookingSubmit');
  if (bookingForm) {
    const dateInput = document.getElementById('fDate');
    if (dateInput) dateInput.min = new Date().toLocaleDateString('en-CA');

    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = new FormData(bookingForm);
      const payload = {
        name: data.get('name'),
        phone: data.get('phone'),
        email: data.get('email') || '',
        service: data.get('service'),
        date: data.get('date'),
        time: data.get('time'),
        notes: data.get('notes') || ''
      };
      const original = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Taking you to PayFast…'; }
      try {
        const res = await fetch('/api/payfast-booking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(out.error || 'Could not start the payment.');
        window.WIW.payfastRedirect(out);
      } catch (err) {
        console.error('Booking payment failed:', err);
        if (formNote) formNote.textContent = (err.message || 'Something went wrong.') + ' Please try again, or message us on WhatsApp to book.';
        if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = original; }
      }
    });
  }
} catch (err) {
  console.error('Booking form failed:', err);
}
