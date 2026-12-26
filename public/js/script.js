// Konfigurasi Tailwind CSS
tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      colors: {
        canvas: '#FAFBF6',
        ivory: '#F3F5EC',
        surface: '#FFFFFF',
        sage: '#D5DDC4',
        sagehover: '#C8D2B3',
        creamcard: '#F3F2EA',
        pillbg: '#EFEFE7',
        olive: '#4A553D',
        olivehover: '#3A442F',
        darkblock: '#1A1A1A',
        ink: '#1A1A1A',
        muted: '#5C5852',
        decorative: '#D4D4D8',
        hairline: '#E4E0D8',
        limebrand: '#D5DDC4',
        limehover: '#C8D2B3',
        coralbrand: '#E5989B',
      },
      boxShadow: {
        subtle: '0 2px 10px rgba(26, 26, 26, 0.05)',
        softcard: '0 8px 30px rgba(15, 23, 42, 0.04)',
      },
    },
  },
};

// ==================== CONSTANTS & RUNTIME STATE ====================
const DEFAULT_OFFICER_PHOTOS = {
  headCadre: '/assets/avatar-kader.svg',
  midwife: '/assets/avatar-bidan.svg'
};

// Foto bawaan lama (sebelum avatar vektor) dianggap belum diunggah agar tampil avatar bawaan.
const LEGACY_DEFAULT_OFFICER_PHOTOS = new Set([
  'https://i.pinimg.com/736x/f5/47/d8/f547d800625af9056d62efe8969aeea0.jpg'
]);

function resolveOfficerPhoto(role, photoSrc) {
  const trimmed = String(photoSrc || '').trim();
  if (!trimmed || LEGACY_DEFAULT_OFFICER_PHOTOS.has(trimmed)) {
    return DEFAULT_OFFICER_PHOTOS[role] || DEFAULT_OFFICER_PHOTOS.headCadre;
  }
  return trimmed;
}

let appData = {
  profile: {
    name: 'Posyandu Akasia',
    shortDescription: '',
    vision: '',
    missions: [],
    headCadreName: '',
    headCadrePhoto: DEFAULT_OFFICER_PHOTOS.headCadre,
    midwifeName: '',
    midwifePhoto: DEFAULT_OFFICER_PHOTOS.midwife,
    cadreMembers: [],
    whatsappNumber: '6281234567890',
    serviceHours: '',
    address: '',
    gmapsLink: '#',
    gmapsEmbedUrl: ''
  },
  schedules: [],
  deletedSchedules: [],
  bookings: [],
  deletedBookings: []
};

let currentRoute = 'public-home';
let currentTicketId = null;
let loggedInUser = null;
let confirmCallback = null;
let preselectedSessionId = null;
let preselectedServiceType = null;
let scheduleTabMode = 'active'; // 'active' | 'trash'
let dashboardPeriodFilter = 'all';
let dashboardSelectedSession = null;
let riwayatMenuOpen = true;
let cancelBookingTargetId = null;
let verifyTicketTargetId = null;
let verifyTicketBusy = false;

// ==================== RIWAYAT PEMERIKSAAN STATE ====================
let historyRecords = [];
let historyLoaded = false;
let historyLoadPromise = null;
let historyRequestSeq = 0;
let historyPeriodFilter = 'all';
let historySearchDebounce = null;
let historyOpenInitialized = false;
const historyOpenPeriods = new Set();
let currentChildTrackKey = null;

// ==================== REKAP KEHADIRAN & ARSIP ANTREAN STATE ====================
let recapRecords = [];
let recapLoaded = false;
let recapLoadPromise = null;
let recapRequestSeq = 0;
let recapPeriodFilter = 'all';
let recapScheduleFilter = 'all';
let recapStatusFilter = 'all';

// ==================== MOTION & PREFERENCE STATE ====================
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
let prefersReducedMotion = reducedMotionQuery.matches;
let hasFinePointer = finePointerQuery.matches;
let scrollEffectsTicking = false;
let typewriterTimer = null;
let typewriterPlayed = false;
let weatherRequestId = 0;
let revealObserver = null;
let staggerObserver = null;
let tiltRaf = null;
let pendingTilt = null;
let scheduleCountdownTimer = null;
let scheduleCountdownTarget = null;
let scheduleCountdownLastKey = '';

function getScrollBehavior() {
  return prefersReducedMotion ? 'auto' : 'smooth';
}

function animateCountUp(el, endValue, options = {}) {
  if (!el) return;
  const { suffix = '', prefix = '', decimals = 0, duration = 900 } = options;
  const target = Number(endValue);
  if (!Number.isFinite(target)) {
    el.textContent = `${prefix}${endValue ?? 0}${suffix}`;
    return;
  }
  const format = (value) => {
    const rounded = decimals > 0 ? value.toFixed(decimals) : Math.round(value);
    return `${prefix}${rounded}${suffix}`;
  };
  if (el._countRaf) {
    cancelAnimationFrame(el._countRaf);
    el._countRaf = null;
  }
  if (prefersReducedMotion) {
    el.textContent = format(target);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 4);
    el.textContent = format(target * eased);
    if (progress < 1) {
      el._countRaf = requestAnimationFrame(step);
    } else {
      el._countRaf = null;
      el.textContent = format(target);
    }
  };
  el.textContent = format(0);
  el._countRaf = requestAnimationFrame(step);
}

function showHomeSkeletons() {
  const grid = document.getElementById('home-sessions-grid');
  if (grid) {
    grid.innerHTML = Array.from({ length: 3 })
      .map(
        () => `
        <article class="bg-sage/60 border border-hairline/70 rounded-[6px] p-4 sm:p-5 space-y-4" aria-hidden="true">
          <div class="skeleton w-full aspect-[4/3.2] rounded-[4px]"></div>
          <div class="skeleton h-3 w-1/2 rounded"></div>
          <div class="skeleton h-7 w-3/4 rounded"></div>
          <div class="space-y-2">
            <div class="skeleton h-3 w-full rounded"></div>
            <div class="skeleton h-3 w-5/6 rounded"></div>
          </div>
          <div class="skeleton h-1.5 w-full rounded-full"></div>
          <div class="skeleton h-5 w-2/3 rounded"></div>
        </article>`
      )
      .join('');
  }

  ['hero-stat-remaining', 'hero-stat-sessions', 'hero-stat-free'].forEach((id) => {
    document.getElementById(id)?.classList.add('skeleton');
  });
  ['home-total-remaining', 'home-total-booked'].forEach((id) => {
    document.getElementById(id)?.classList.add('skeleton');
  });

  const widget = document.getElementById('weather-widget');
  const summaryEl = document.getElementById('weather-summary');
  const tempEl = document.getElementById('weather-temp');
  if (widget) widget.classList.add('is-loading');
  if (summaryEl) {
    summaryEl.classList.add('skeleton');
    summaryEl.textContent = 'Memuat prakiraan cuaca...';
  }
  if (tempEl) {
    tempEl.classList.add('skeleton');
    tempEl.textContent = '--°C';
  }
}

function clearHomeSkeletons() {
  document
    .querySelectorAll('#view-public-home .skeleton')
    .forEach((el) => el.classList.remove('skeleton'));
  document.getElementById('weather-widget')?.classList.remove('is-loading');
}

function updateScrollProgress() {
  const bar = document.getElementById('scroll-progress');
  if (!bar) return;
  const doc = document.documentElement;
  const scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
  const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
  bar.style.transform = `scaleX(${progress.toFixed(4)})`;
}

const HERO_PARALLAX_MIN_WIDTH = 481;
const HERO_CONTENT_PARALLAX_FACTOR = 0.18;
const HERO_CONTENT_FADE_START = 0.45;
const SERVICE_LINE_TRIGGER_RATIO = 0.68;
let heroParallaxMode = '';

function updateHeroParallax() {
  const hero = document.getElementById('home');
  const img = hero?.querySelector('.hero-parallax-img');
  const content = hero?.querySelector('.hero-parallax-content');
  if (!hero || !img || !content) return;

  // Parallax dinonaktifkan untuk reduced motion, di luar Beranda,
  // dan pada layar mobile sangat kecil agar tetap ringan dan bebas patah-patah.
  const active =
    !prefersReducedMotion &&
    currentRoute === 'public-home' &&
    window.innerWidth >= HERO_PARALLAX_MIN_WIDTH;

  if (!active) {
    if (heroParallaxMode === 'static') return;
    img.style.transform = 'translate3d(0, 0, 0) scale(1.08)';
    content.style.transform = 'translate3d(0, 0, 0)';
    content.style.opacity = '1';
    heroParallaxMode = 'static';
    return;
  }

  heroParallaxMode = 'active';
  const scrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
  const heroHeight = Math.max(1, hero.offsetHeight || window.innerHeight || 1);

  // Layer gambar bergerak lebih lambat dari scroll normal; scale 1.08 menjaga tepi gambar.
  const imageOffset = scrollY * 0.35;
  img.style.transform = `translate3d(0, ${imageOffset.toFixed(2)}px, 0) scale(1.08)`;

  // Konten teks bergerak lebih pelan dan memudar halus mendekati batas bawah Hero.
  const contentOffset = scrollY * HERO_CONTENT_PARALLAX_FACTOR;
  const progress = Math.min(1, Math.max(0, scrollY / heroHeight));
  const fadeRaw = Math.min(
    1,
    Math.max(0, (progress - HERO_CONTENT_FADE_START) / (1 - HERO_CONTENT_FADE_START))
  );
  const fade = fadeRaw * fadeRaw * (3 - 2 * fadeRaw);
  const opacity = 1 - fade * 0.92;

  content.style.transform = `translate3d(0, ${contentOffset.toFixed(2)}px, 0)`;
  content.style.opacity = opacity.toFixed(3);
}

function updateServiceMarkerAlignment(steps) {
  // Di mobile (<768px) gambar selalu berada di atas teks; pusatkan nomor pada gambar layanan.
  const isMobile = window.innerWidth < 768;
  steps.forEach((step) => {
    if (!isMobile) {
      if (step.style.getPropertyValue('--marker-top')) step.style.removeProperty('--marker-top');
      return;
    }
    const media = step.querySelector('.service-step-media');
    if (!media) {
      if (step.style.getPropertyValue('--marker-top')) step.style.removeProperty('--marker-top');
      return;
    }
    // Gunakan offsetTop/offsetHeight (tidak terpengaruh transform reveal) agar tetap presisi
    // saat konten beranimasi masuk dari translateY(24px).
    let offsetTop = 0;
    let node = media;
    while (node && node !== step) {
      offsetTop += node.offsetTop;
      node = node.offsetParent;
    }
    const centerY = offsetTop + media.offsetHeight / 2;
    if (!Number.isFinite(centerY) || centerY <= 0) return;
    const nextTop = `${centerY.toFixed(2)}px`;
    if (step.style.getPropertyValue('--marker-top') !== nextTop) {
      step.style.setProperty('--marker-top', nextTop);
    }
  });
}

function updateServiceLineDraw() {
  if (currentRoute !== 'public-home') return;
  const timeline = document.getElementById('service-timeline');
  const rail = document.getElementById('service-line-rail');
  const fill = document.getElementById('service-line-fill');
  if (!timeline || !rail || !fill) return;

  const steps = Array.from(timeline.querySelectorAll('.service-step'));
  const markers = steps.map((step) => step.querySelector('.service-step-marker'));
  if (!steps.length || markers.some((marker) => !marker)) return;

  updateServiceMarkerAlignment(steps);
  timeline.classList.add('is-line-draw-ready');

  const timelineRect = timeline.getBoundingClientRect();
  const markerRects = markers.map((marker) => marker.getBoundingClientRect());
  const firstCenter = markerRects[0].top + markerRects[0].height / 2;
  const lastCenter =
    markerRects[markerRects.length - 1].top + markerRects[markerRects.length - 1].height / 2;
  const startY = firstCenter - timelineRect.top;
  const railLength = Math.max(0, lastCenter - firstCenter);
  const markerOffsets = markerRects.map((rect) =>
    Math.max(0, Math.min(railLength, rect.top + rect.height / 2 - firstCenter))
  );

  // Hanya tulis geometri rel saat berubah agar tidak memicu layout berulang tiap frame.
  const currentTop = parseFloat(rail.style.top);
  const currentHeight = parseFloat(rail.style.height);
  if (!Number.isFinite(currentTop) || Math.abs(currentTop - startY) > 0.5) {
    rail.style.top = `${startY.toFixed(2)}px`;
  }
  if (!Number.isFinite(currentHeight) || Math.abs(currentHeight - railLength) > 0.5) {
    rail.style.height = `${railLength.toFixed(2)}px`;
  }

  // Garis tergambar mengikuti posisi scroll; reduced motion langsung menampilkan garis penuh.
  let drawn = railLength;
  if (!prefersReducedMotion) {
    const triggerY =
      (window.innerHeight || document.documentElement.clientHeight || 0) *
      SERVICE_LINE_TRIGGER_RATIO;
    drawn = Math.min(railLength, Math.max(0, triggerY - firstCenter));
  }

  const progress = railLength > 0 ? drawn / railLength : 1;
  fill.style.transform = `translate3d(0, 0, 0) scaleY(${progress.toFixed(4)})`;

  // Titik pertama ikut aktif begitu garis mulai tergambar (bukan sebelum section terlihat).
  const lineStarted = drawn > 0.5;
  steps.forEach((step, index) => {
    const active = lineStarted && drawn >= markerOffsets[index] - 1;
    step.classList.toggle('is-active', active);
    markers[index].classList.toggle('is-active', active);
  });
}

function requestScrollEffectsUpdate() {
  if (scrollEffectsTicking) return;
  scrollEffectsTicking = true;
  requestAnimationFrame(() => {
    scrollEffectsTicking = false;
    updatePublicHeaderContrast();
    updateScrollProgress();
    updateHeroParallax();
    updateServiceLineDraw();
  });
}

function initScrollReveal() {
  const sections = document.querySelectorAll('.reveal-section');
  if (!sections.length) return;
  if (!('IntersectionObserver' in window) || prefersReducedMotion) {
    sections.forEach((el) => {
      el.classList.remove('reveal-pending');
      el.classList.add('is-revealed');
    });
    return;
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.remove('reveal-pending');
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: '0px' }
    );
  }
  sections.forEach((el) => {
    if (el.dataset.revealBound) return;
    el.dataset.revealBound = '1';
    el.classList.add('reveal-pending');
    revealObserver.observe(el);
  });
}

function initStaggerReveal() {
  const items = document.querySelectorAll('.stagger-item');
  if (!items.length) return;
  if (!('IntersectionObserver' in window) || prefersReducedMotion) {
    items.forEach((el) => {
      el.classList.remove('reveal-pending');
      el.classList.add('is-revealed');
    });
    return;
  }
  if (!staggerObserver) {
    staggerObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.remove('reveal-pending');
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: '0px' }
    );
  }
  items.forEach((el) => {
    if (el.dataset.staggerBound) return;
    el.dataset.staggerBound = '1';
    el.classList.add('reveal-pending');
    staggerObserver.observe(el);
  });
}

function runHeroTypewriter() {
  const el = document.getElementById('hero-typewriter-tag');
  if (!el) return;
  const fullText = el.dataset.fullText || el.textContent.trim();
  el.dataset.fullText = fullText;
  el.setAttribute('aria-label', fullText);
  if (prefersReducedMotion) {
    clearTimeout(typewriterTimer);
    el.classList.remove('is-typing');
    el.textContent = fullText;
    typewriterPlayed = true;
    return;
  }
  if (typewriterPlayed) {
    clearTimeout(typewriterTimer);
    el.classList.remove('is-typing');
    el.textContent = fullText;
    return;
  }
  typewriterPlayed = true;
  clearTimeout(typewriterTimer);
  el.textContent = '';
  el.classList.add('is-typing');
  let index = 0;
  const tick = () => {
    if (currentRoute !== 'public-home') {
      el.classList.remove('is-typing');
      el.textContent = fullText;
      return;
    }
    index += 1;
    el.textContent = fullText.slice(0, index);
    if (index < fullText.length) {
      typewriterTimer = setTimeout(tick, 38);
    } else {
      el.classList.remove('is-typing');
    }
  };
  typewriterTimer = setTimeout(tick, 320);
}

function initMagneticButtons() {
  document.querySelectorAll('.magnetic-btn').forEach((btn) => {
    if (btn.dataset.magneticBound) return;
    btn.dataset.magneticBound = '1';
    let raf = null;
    let tx = 0;
    let ty = 0;
    const apply = () => {
      raf = null;
      btn.style.setProperty('--mag-x', `${tx}px`);
      btn.style.setProperty('--mag-y', `${ty}px`);
    };
    btn.addEventListener('pointermove', (event) => {
      if (!hasFinePointer || prefersReducedMotion || event.pointerType === 'touch') return;
      const rect = btn.getBoundingClientRect();
      const relX = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
      const relY = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
      tx = Math.max(-1, Math.min(1, relX)) * 8;
      ty = Math.max(-1, Math.min(1, relY)) * 6;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    const reset = () => {
      tx = 0;
      ty = 0;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    btn.addEventListener('pointerleave', reset);
    btn.addEventListener('pointercancel', reset);
    btn.addEventListener('blur', reset);
  });
}

function resetPointerEffects() {
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.style.setProperty('--tilt-x', '0deg');
    card.style.setProperty('--tilt-y', '0deg');
  });
  document.querySelectorAll('.magnetic-btn').forEach((btn) => {
    btn.style.setProperty('--mag-x', '0px');
    btn.style.setProperty('--mag-y', '0px');
  });
}

function initGlobalMotionInteractions() {
  document.addEventListener('click', (event) => {
    const target = event.target.closest?.('.btn-ripple');
    if (!target || prefersReducedMotion) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.6;
    const x = event.detail === 0 ? rect.width / 2 : event.clientX - rect.left;
    const y = event.detail === 0 ? rect.height / 2 : event.clientY - rect.top;
    const ripple = document.createElement('span');
    ripple.className = 'ripple-ink';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x - size / 2}px`;
    ripple.style.top = `${y - size / 2}px`;
    target.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    setTimeout(() => ripple.remove(), 800);
  });

  document.addEventListener(
    'pointermove',
    (event) => {
      if (!hasFinePointer || prefersReducedMotion || event.pointerType === 'touch') return;
      const card = event.target.closest?.('.tilt-card');
      if (!card) return;
      pendingTilt = { card, x: event.clientX, y: event.clientY };
      if (tiltRaf) return;
      tiltRaf = requestAnimationFrame(() => {
        tiltRaf = null;
        if (!pendingTilt) return;
        const { card: activeCard, x, y } = pendingTilt;
        pendingTilt = null;
        if (!activeCard.isConnected) return;
        const rect = activeCard.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (x - rect.left) / rect.width - 0.5;
        const py = (y - rect.top) / rect.height - 0.5;
        const max = 6;
        const rotateY = Math.max(-max, Math.min(max, px * max * 2));
        const rotateX = Math.max(-max, Math.min(max, -py * max * 2));
        activeCard.style.setProperty('--tilt-x', `${rotateX.toFixed(2)}deg`);
        activeCard.style.setProperty('--tilt-y', `${rotateY.toFixed(2)}deg`);
      });
    },
    { passive: true }
  );

  document.addEventListener('pointerout', (event) => {
    const card = event.target.closest?.('.tilt-card');
    if (!card) return;
    if (event.relatedTarget && card.contains(event.relatedTarget)) return;
    card.style.setProperty('--tilt-x', '0deg');
    card.style.setProperty('--tilt-y', '0deg');
  });

  const handleReducedMotionChange = (event) => {
    prefersReducedMotion = event.matches;
    if (prefersReducedMotion) {
      clearTimeout(typewriterTimer);
      document.querySelectorAll('.reveal-section, .stagger-item').forEach((el) => {
        el.classList.remove('reveal-pending');
        el.classList.add('is-revealed');
      });
      const typewriterEl = document.getElementById('hero-typewriter-tag');
      if (typewriterEl) {
        typewriterEl.classList.remove('is-typing');
        typewriterEl.textContent = typewriterEl.dataset.fullText || typewriterEl.textContent;
      }
      resetPointerEffects();
      updateHeroParallax();
      updateServiceLineDraw();
    } else {
      initScrollReveal();
      initStaggerReveal();
      requestScrollEffectsUpdate();
    }
  };
  reducedMotionQuery.addEventListener?.('change', handleReducedMotionChange);

  const handlePointerChange = (event) => {
    hasFinePointer = event.matches;
    if (!hasFinePointer) resetPointerEffects();
  };
  finePointerQuery.addEventListener?.('change', handlePointerChange);
}

function getRoleLabel(role) {
  if (role === 'admin') return 'Admin';
  if (role === 'kader') return 'Kader';
  return 'Orang Tua';
}

function isStaffUser(user = loggedInUser) {
  return Boolean(user && ['admin', 'kader'].includes(user.role));
}

// ==================== UI STATE & SANITASI HELPERS ====================
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setLoading(show, text = 'Memuat data Posyandu...') {
  const el = document.getElementById('global-loader');
  const textEl = document.getElementById('global-loader-text');
  if (textEl) textEl.textContent = text;
  if (el) el.classList.toggle('hidden', !show);
}

function showGlobalError(message) {
  const banner = document.getElementById('global-error-banner');
  const textEl = document.getElementById('global-error-text');
  if (textEl) textEl.textContent = message;
  if (banner) banner.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function hideGlobalError() {
  document.getElementById('global-error-banner')?.classList.add('hidden');
}

async function refreshAppData(showSpinner = false) {
  try {
    if (showSpinner) {
      setLoading(true, 'Menyinkronkan data server...');
      if (currentRoute === 'public-home') showHomeSkeletons();
    }
    hideGlobalError();
    const res = await PosyanduAPI.getBootstrap(isStaffUser());
    appData = {
      profile: res.profile || appData.profile,
      schedules: res.schedules || [],
      deletedSchedules: res.deletedSchedules || [],
      bookings: res.bookings || [],
      deletedBookings: res.deletedBookings || []
    };
    // Data antrean/jadwal berubah: rekap kehadiran perlu diambil ulang saat dibuka kembali.
    invalidateRecapState();
  } catch (err) {
    showGlobalError(err.message || 'Gagal memuat data dari server.');
    throw err;
  } finally {
    if (showSpinner) setLoading(false);
  }
}

async function retryLoadApp() {
  try {
    await refreshAppData(true);
    navigate(currentRoute);
  } catch (e) {
    if (currentRoute === 'public-home') renderPublicHome();
  }
}

async function loadWeatherInfo(targetDate) {
  const summaryEl = document.getElementById('weather-summary');
  const tempEl = document.getElementById('weather-temp');
  const widget = document.getElementById('weather-widget');
  if (!summaryEl || !tempEl) return;

  const requestId = ++weatherRequestId;
  if (widget) widget.classList.add('is-loading');
  summaryEl.classList.add('skeleton');
  tempEl.classList.add('skeleton');
  summaryEl.textContent = 'Memuat prakiraan cuaca...';
  tempEl.textContent = '--°C';

  try {
    const w = await PosyanduAPI.getWeather(targetDate);
    if (requestId !== weatherRequestId) return;
    if (widget) widget.classList.remove('is-loading');
    summaryEl.classList.remove('skeleton');
    tempEl.classList.remove('skeleton');
    summaryEl.textContent = `${w.condition} · Peluang hujan ${w.rainChance}% (${w.advice})`;
    const tempValue = Number(w.tempMax);
    if (Number.isFinite(tempValue)) {
      animateCountUp(tempEl, tempValue, {
        suffix: '°C',
        decimals: Number.isInteger(tempValue) ? 0 : 1
      });
    } else {
      tempEl.textContent = `${w.tempMax ?? '--'}°C`;
    }
  } catch (err) {
    if (requestId !== weatherRequestId) return;
    if (widget) widget.classList.remove('is-loading');
    summaryEl.classList.remove('skeleton');
    tempEl.classList.remove('skeleton');
    summaryEl.textContent = 'Prakiraan cuaca sementara tidak tersedia.';
    tempEl.textContent = 'N/A';
  }
}

function bookSpecificSession(sessionId) {
  preselectedSessionId = sessionId;
  navigate('public-booking');
}

function bookSpecificService(serviceType) {
  preselectedServiceType = serviceType;
  navigate('public-booking');
}

// ==================== LOCALIZATION & FORMATTERS (INDONESIA) ====================
function formatDateIndo(isoDate) {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function formatShortDateIndo(isoDate) {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${Number(parts[2])} ${months[Number(parts[1]) - 1]} ${parts[0]}`;
}

function parseDateOnlyValue(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(dateStr);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Satu-satunya sumber perhitungan usia (bulan): selalu relatif terhadap tanggal acuan
// (tanggal jadwal posyandu), bukan tanggal hari ini.
function calculateMonthsBetween(birthDateStr, refDateStr) {
  const birth = parseDateOnlyValue(birthDateStr);
  const ref = refDateStr ? parseDateOnlyValue(refDateStr) : parseDateOnlyValue(getTodayIsoDate());
  if (!birth || !ref) return 0;
  let months = (ref.getFullYear() - birth.getFullYear()) * 12 + (ref.getMonth() - birth.getMonth());
  if (ref.getDate() < birth.getDate()) months -= 1;
  return Math.max(0, months);
}

function calculateRoundedAge(birthDateStr, refDateStr) {
  if (!birthDateStr || !parseDateOnlyValue(birthDateStr)) return '-';
  return formatAgeMonths(calculateMonthsBetween(birthDateStr, refDateStr));
}

function getActiveSchedule() {
  return appData.schedules.find((s) => s.isActive) || null;
}

function getAllKnownSchedules() {
  return [...appData.schedules, ...appData.deletedSchedules];
}

function getSessionActiveCount(scheduleId, sessionId) {
  return appData.bookings.filter(
    (b) => b.scheduleId === scheduleId && b.sessionId === sessionId && b.status !== 'Batal'
  ).length;
}

// ==================== LIVE COUNTDOWN JADWAL AKTIF (WIB) ====================
function parseScheduleDateTimeWib(openDate, timeStr) {
  if (!openDate || !timeStr) return null;
  const dateParts = String(openDate).split('-').map(Number);
  const timeParts = String(timeStr).split(':').map(Number);
  if (dateParts.length !== 3 || dateParts.some((n) => !Number.isFinite(n))) return null;
  if (timeParts.length < 2 || timeParts.some((n) => !Number.isFinite(n))) return null;
  const [year, month, day] = dateParts;
  const [hour, minute] = timeParts;
  // WIB = UTC+7: kurangi 7 jam dari waktu WIB untuk mendapatkan timestamp UTC.
  return Date.UTC(year, month - 1, day, hour - 7, minute, 0, 0);
}

function stopScheduleCountdown() {
  if (scheduleCountdownTimer) {
    clearInterval(scheduleCountdownTimer);
    scheduleCountdownTimer = null;
  }
  scheduleCountdownTarget = null;
  scheduleCountdownLastKey = '';
}

function updateScheduleCountdown() {
  const wrap = document.getElementById('home-schedule-countdown');
  if (!wrap) return;
  if (!scheduleCountdownTarget) {
    wrap.classList.add('hidden');
    return;
  }

  const { startMs, endMs } = scheduleCountdownTarget;
  const now = Date.now();
  const labelEl = document.getElementById('home-countdown-label');
  const partsEl = document.getElementById('home-countdown-parts');
  const statusEl = document.getElementById('home-countdown-status');
  const daysEl = document.getElementById('home-countdown-days');
  const hoursEl = document.getElementById('home-countdown-hours');
  const minutesEl = document.getElementById('home-countdown-minutes');
  if (!labelEl || !partsEl || !statusEl || !daysEl || !hoursEl || !minutesEl) return;

  let key = '';
  if (now < startMs) {
    const diff = startMs - now;
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    key = `before:${days}:${hours}:${minutes}`;
    if (key === scheduleCountdownLastKey) return;
    labelEl.textContent = 'Dimulai dalam';
    partsEl.classList.remove('hidden');
    statusEl.classList.add('hidden');
    statusEl.textContent = '';
    daysEl.textContent = String(days);
    hoursEl.textContent = String(hours);
    minutesEl.textContent = String(minutes);
  } else if (now <= endMs) {
    key = 'ongoing';
    if (key === scheduleCountdownLastKey) return;
    labelEl.textContent = 'Sedang berlangsung';
    partsEl.classList.add('hidden');
    statusEl.classList.remove('hidden');
    statusEl.textContent = 'Pelayanan hari ini sedang berjalan';
  } else {
    key = 'ended';
    if (key === scheduleCountdownLastKey) return;
    labelEl.textContent = 'Jadwal telah berlangsung';
    partsEl.classList.add('hidden');
    statusEl.classList.remove('hidden');
    statusEl.textContent = 'Hubungi kader untuk jadwal berikutnya';
  }

  scheduleCountdownLastKey = key;
  wrap.classList.remove('hidden');
}

function startScheduleCountdown(schedule) {
  stopScheduleCountdown();
  const wrap = document.getElementById('home-schedule-countdown');
  if (!wrap || !schedule) {
    if (wrap) wrap.classList.add('hidden');
    return;
  }
  const startMs = parseScheduleDateTimeWib(schedule.openDate, schedule.startTime);
  const endMs = parseScheduleDateTimeWib(schedule.openDate, schedule.endTime);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    wrap.classList.add('hidden');
    return;
  }
  scheduleCountdownTarget = { startMs, endMs: Math.max(startMs, endMs) };
  updateScheduleCountdown();
  scheduleCountdownTimer = setInterval(updateScheduleCountdown, 1000);
}

function buildWhatsAppLink(message) {
  const cleanPhone = (appData.profile?.whatsappNumber || '6281234567890').replace(/[^0-9]/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

function syncBrandInfo() {
  const p = appData?.profile || { name: 'Posyandu Akasia', whatsappNumber: '6281234567890' };
  const headerBrand = document.getElementById('header-brand-name');
  const footerBrand = document.getElementById('footer-brand-name');
  const adminBrand = document.getElementById('admin-sidebar-brand');
  const floatingWa = document.getElementById('floating-wa-btn');

  if (headerBrand) headerBrand.textContent = p.name;
  if (footerBrand) footerBrand.textContent = p.name;
  if (adminBrand) adminBrand.textContent = p.name;
  if (floatingWa) {
    floatingWa.href = buildWhatsAppLink(
      `Halo Kader ${p.name}, saya ingin bertanya mengenai jadwal dan layanan posyandu.`
    );
  }
}
window.syncBrandInfo = syncBrandInfo;

function scrollToHomeSection(sectionId) {
  const behavior = getScrollBehavior();
  if (currentRoute !== 'public-home') {
    navigate('public-home');
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior, block: 'start' });
    }, 120);
  } else {
    document.getElementById(sectionId)?.scrollIntoView({ behavior, block: 'start' });
  }
}

function updatePublicHeaderContrast() {
  const header = document.getElementById('global-public-header');
  const bar = document.getElementById('public-header-bar');
  const mobileMenu = document.getElementById('mobile-menu');
  if (!header || !bar) return;
  const isMenuOpen = mobileMenu && !mobileMenu.classList.contains('hidden');
  const heroThreshold = Math.max(460, window.innerHeight - 120);
  const onHeroTop =
    (currentRoute === 'public-home' || currentRoute === 'public-booking') &&
    window.scrollY < heroThreshold &&
    !isMenuOpen;
  header.classList.toggle('is-menu-open', Boolean(isMenuOpen));
  header.classList.toggle('is-hero-top', onHeroTop);
  header.classList.toggle('is-scrolled', !onHeroTop && !isMenuOpen);
}

let adminSidebarCloseTimer = null;

function toggleAdminSidebar(open) {
  const drawer = document.getElementById('admin-mobile-drawer');
  const backdrop = document.getElementById('admin-sidebar-backdrop');
  const btn = document.getElementById('btn-admin-mobile-menu');
  const iconOpen = document.getElementById('admin-mobile-icon-open');
  const iconClose = document.getElementById('admin-mobile-icon-close');
  if (!drawer) return;

  const shouldOpen = typeof open === 'boolean' ? open : !drawer.classList.contains('is-open');

  if (adminSidebarCloseTimer) {
    clearTimeout(adminSidebarCloseTimer);
    adminSidebarCloseTimer = null;
  }

  if (shouldOpen) {
    drawer.classList.remove('hidden');
    // Force reflow so the max-height transition starts from 0.
    void drawer.offsetHeight;
    drawer.classList.add('is-open');
    if (backdrop) backdrop.classList.remove('hidden');
  } else {
    drawer.classList.remove('is-open');
    adminSidebarCloseTimer = setTimeout(() => {
      drawer.classList.add('hidden');
      adminSidebarCloseTimer = null;
    }, 280);
    if (backdrop) backdrop.classList.add('hidden');
  }

  if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  if (iconOpen && iconClose) {
    iconOpen.classList.toggle('hidden', shouldOpen);
    iconClose.classList.toggle('hidden', !shouldOpen);
  }
}

function syncAdminChrome(route) {
  const activeSch = getActiveSchedule();
  const waitingCount = activeSch
    ? appData.bookings.filter((b) => b.scheduleId === activeSch.id && b.status === 'Terdaftar').length
    : 0;
  const activeScheduleIdSet = new Set(appData.schedules.filter((s) => s.isActive).map((s) => s.id));
  const activeQueueCount = appData.bookings.filter((b) => activeScheduleIdSet.has(b.scheduleId)).length;

  const sideWaiting = document.getElementById('side-badge-waiting');
  const sideSchedules = document.getElementById('side-badge-schedules');
  if (sideWaiting) sideWaiting.textContent = waitingCount;
  if (sideSchedules) sideSchedules.textContent = appData.schedules.length;

  if (isStaffUser() && !historyLoaded) {
    ensureHistoryLoaded().catch(() => {});
  }

  const meta = {
    'admin-dashboard': {
      title: 'Dashboard',
      subtitle: 'Ringkasan operasional antrean dan kehadiran pelayanan hari ini',
      badge: `${waitingCount} Menunggu`
    },
    'admin-queues': {
      title: 'Manajer Antrean',
      subtitle: 'Diurutkan otomatis berdasarkan sesi jam kedatangan dan nomor antrean',
      badge: `${activeQueueCount} Total`
    },
    'admin-schedules': {
      title: 'Jadwal & Sesi',
      subtitle: 'Kelola hari buka posyandu, sesi jam kedatangan, dan batas kuota',
      badge: `${appData.schedules.length} Jadwal`
    },
    'admin-profile': {
      title: 'Profil Posyandu',
      subtitle: 'Pembaruan profil langsung tersinkronisasi ke Portal Warga',
      badge: 'Publik'
    },
    'admin-history': {
      title: 'Riwayat Pemeriksaan',
      subtitle: 'Rekapitulasi bulanan & rekam jejak tumbuh kembang balita',
      badge: `${historyRecords.length} Catatan`
    },
    'admin-recap': {
      title: 'Rekap Kehadiran & Arsip Antrean',
      subtitle: 'Pantau kehadiran, no-show, dan pembatalan di seluruh jadwal termasuk arsip',
      badge: recapLoaded ? `${recapRecords.length} Pendaftar` : 'Memuat...'
    }
  }[route] || { title: 'Panel Internal', subtitle: '', badge: '' };

  const titleEl = document.getElementById('admin-topbar-title');
  const subEl = document.getElementById('admin-topbar-subtitle');
  const badgeEl = document.getElementById('admin-topbar-badge');
  if (titleEl) titleEl.textContent = meta.title;
  if (subEl) subEl.textContent = meta.subtitle;
  if (badgeEl) badgeEl.textContent = meta.badge;

  const periodWrap = document.getElementById('admin-topbar-period');
  if (periodWrap) {
    const showPeriod = route === 'admin-dashboard';
    periodWrap.classList.toggle('hidden', !showPeriod);
    periodWrap.classList.toggle('flex', showPeriod);
  }

  document.querySelectorAll('.admin-side-link').forEach((btn) => {
    if (btn.dataset.adminRoute === route) {
      btn.classList.add('bg-sage', 'text-ink', 'font-semibold');
      btn.classList.remove('text-muted');
    } else {
      btn.classList.remove('bg-sage', 'text-ink', 'font-semibold');
      btn.classList.add('text-muted');
    }
  });

  // Sub-menu Riwayat: pastikan terbuka saat halaman Riwayat/Rekap aktif.
  const riwayatActive = route === 'admin-history' || route === 'admin-recap';
  if (riwayatActive) ensureRiwayatMenuOpen();
  const riwayatParent = document.getElementById('admin-riwayat-toggle');
  if (riwayatParent) {
    riwayatParent.classList.toggle('text-ink', riwayatActive);
    riwayatParent.classList.toggle('font-semibold', riwayatActive);
    riwayatParent.classList.toggle('text-muted', !riwayatActive);
  }
  document.querySelectorAll('.mobile-riwayat-sublink').forEach((btn) => {
    const active = btn.dataset.mobileAdminRoute === route;
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('font-semibold', active);
    btn.classList.toggle('underline', active);
    btn.classList.toggle('underline-offset-4', active);
    btn.classList.toggle('text-white/90', !active);
  });
}

// ==================== SUB-MENU LIPAT RIWAYAT ====================
function syncRiwayatMenuUI() {
  ['admin-riwayat-submenu', 'mobile-riwayat-submenu'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !riwayatMenuOpen);
  });
  ['admin-riwayat-toggle', 'mobile-riwayat-toggle'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.setAttribute('aria-expanded', String(riwayatMenuOpen));
  });
}

function toggleRiwayatMenu(force) {
  riwayatMenuOpen = typeof force === 'boolean' ? force : !riwayatMenuOpen;
  syncRiwayatMenuUI();
}

function ensureRiwayatMenuOpen() {
  if (!riwayatMenuOpen) {
    riwayatMenuOpen = true;
    syncRiwayatMenuUI();
  }
}

// ==================== ROUTING & HEADER SYNC ====================
function navigate(route) {
  const adminRoutes = ['admin-dashboard', 'admin-queues', 'admin-schedules', 'admin-profile', 'admin-history', 'admin-recap'];
  if (adminRoutes.includes(route)) {
    if (!loggedInUser) {
      route = 'admin-login';
      showToast('Silakan masuk terlebih dahulu untuk mengakses Panel Internal.');
    } else if (!isStaffUser()) {
      route = 'public-home';
      showToast('Panel Internal hanya dapat diakses oleh Admin/Kader Posyandu.');
    }
  }

  currentRoute = route;
  if (route !== 'public-home') stopScheduleCountdown();
  document.querySelectorAll('.page-view').forEach((el) => el.classList.add('hidden'));
  const targetEl = document.getElementById(`view-${route}`);
  if (targetEl) targetEl.classList.remove('hidden');

  const isAdminView = adminRoutes.includes(route);

  const pubHeader = document.getElementById('global-public-header');
  const pubMain = document.getElementById('global-public-main');
  const pubFooter = document.getElementById('global-public-footer');
  const adminShell = document.getElementById('admin-shell');

  if (pubHeader) pubHeader.classList.toggle('hidden', isAdminView);
  if (pubMain) pubMain.classList.toggle('hidden', isAdminView);
  if (pubFooter) pubFooter.classList.toggle('hidden', isAdminView);
  if (adminShell) adminShell.classList.toggle('hidden', !isAdminView);

  const navPublic = document.getElementById('nav-public');
  const navAdmin = document.getElementById('nav-admin');
  if (navPublic) {
    navPublic.classList.add('hidden');
    navPublic.classList.toggle('md:flex', !isAdminView);
    navPublic.classList.toggle('md:hidden', isAdminView);
  }
  if (navAdmin) {
    navAdmin.classList.add('hidden');
    navAdmin.classList.toggle('md:flex', isAdminView);
    navAdmin.classList.toggle('md:hidden', !isAdminView);
  }

  document.getElementById('mobile-nav-public').classList.toggle('hidden', isAdminView);
  document.getElementById('mobile-nav-public').classList.toggle('flex', !isAdminView);
  document.getElementById('mobile-nav-admin').classList.toggle('hidden', !isAdminView);
  document.getElementById('mobile-nav-admin').classList.toggle('flex', isAdminView);

  document.getElementById('btn-header-login').classList.toggle('hidden', Boolean(loggedInUser));
  const adminHeaderActions = document.getElementById('admin-header-actions');
  adminHeaderActions.classList.toggle('hidden', !loggedInUser);
  adminHeaderActions.classList.toggle('flex', Boolean(loggedInUser));

  // Petugas yang sedang melihat Portal Warga cukup melihat tombol Panel Internal.
  const simplifyStaffPublicNav = Boolean(loggedInUser) && isStaffUser() && !isAdminView;
  const showHeaderBadge = Boolean(loggedInUser) && !simplifyStaffPublicNav;
  const headerUserBadge = document.getElementById('header-user-badge');
  if (headerUserBadge) {
    headerUserBadge.classList.toggle('hidden', !showHeaderBadge);
    headerUserBadge.classList.toggle('inline-flex', showHeaderBadge);
    headerUserBadge.textContent = loggedInUser
      ? `${loggedInUser.fullName || 'Pengguna'} · ${getRoleLabel(loggedInUser.role)}`
      : '';
  }
  const showHeaderLogout = Boolean(loggedInUser) && !simplifyStaffPublicNav;
  const headerLogoutBtn = document.getElementById('btn-header-logout');
  if (headerLogoutBtn) {
    headerLogoutBtn.classList.toggle('hidden', !showHeaderLogout);
    headerLogoutBtn.classList.toggle('inline-flex', showHeaderLogout);
  }

  const mobileLoginBtn = document.getElementById('mobile-btn-login');
  const mobilePortalBtn = document.getElementById('mobile-btn-portal');
  const mobileLogoutBtn = document.getElementById('mobile-btn-logout');
  const setMobileActionVisible = (el, visible) => {
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    el.classList.toggle('inline-flex', visible);
  };
  setMobileActionVisible(mobileLoginBtn, !loggedInUser);
  setMobileActionVisible(mobilePortalBtn, Boolean(loggedInUser) && isStaffUser());
  setMobileActionVisible(mobileLogoutBtn, Boolean(loggedInUser));

  if (loggedInUser) {
    const toggleBtn = document.getElementById('btn-toggle-portal');
    toggleBtn.classList.toggle('hidden', !isStaffUser());
    if (isStaffUser()) {
      toggleBtn.innerHTML = isAdminView
        ? '<i data-lucide="globe" class="w-3.5 h-3.5"></i><span>Portal Warga</span>'
        : '<i data-lucide="layout-dashboard" class="w-3.5 h-3.5"></i><span>Panel Internal</span>';
    }
  }

  document.getElementById('floating-wa-btn').classList.toggle('hidden', isAdminView || route === 'admin-login');

  document.querySelectorAll('.nav-link').forEach((btn) => {
    if (btn.dataset.route === route) {
      btn.classList.add('text-white', 'underline', 'underline-offset-4');
      btn.classList.remove('text-white/80');
    } else {
      btn.classList.remove('text-white', 'underline', 'underline-offset-4');
      btn.classList.add('text-white/80');
    }
  });

  syncBrandInfo();
  updatePublicHeaderContrast();
  if (isAdminView) syncAdminChrome(route);
  if (route === 'public-home') {
    renderPublicHome();
    runHeroTypewriter();
    initScrollReveal();
    initStaggerReveal();
    updateHeroParallax();
    updateServiceLineDraw();
  }
  if (route === 'public-booking') renderBookingForm();
  if (route === 'public-ticket') renderTicketView(currentTicketId);
  if (route === 'public-check-ticket') renderCheckTicketInitial();
  if (route === 'admin-dashboard') renderAdminDashboard();
  if (route === 'admin-queues') renderAdminQueuesInit();
  if (route === 'admin-schedules') renderAdminSchedules();
  if (route === 'admin-profile') renderAdminProfileForm();
  if (route === 'admin-history') renderAdminHistory();
  if (route === 'admin-recap') renderAdminRecap();

  window.scrollTo({ top: 0, behavior: getScrollBehavior() });
  requestScrollEffectsUpdate();
  if (window.lucide) lucide.createIcons();
}

function togglePortalMode() {
  const isAdminView = currentRoute.startsWith('admin-') && currentRoute !== 'admin-login';
  navigate(isAdminView ? 'public-home' : 'admin-dashboard');
}

function toggleMobileMenu(forceState) {
  const menu = document.getElementById('mobile-menu');
  const backdrop = document.getElementById('mobile-menu-backdrop');
  const btn = document.getElementById('btn-mobile-menu');
  const iconOpen = document.getElementById('mobile-icon-open');
  const iconClose = document.getElementById('mobile-icon-close');
  if (!menu) return;

  const shouldOpen = typeof forceState === 'boolean' ? forceState : menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !shouldOpen);
  if (backdrop) backdrop.classList.toggle('hidden', !shouldOpen);
  if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  if (iconOpen && iconClose) {
    iconOpen.classList.toggle('hidden', shouldOpen);
    iconClose.classList.toggle('hidden', !shouldOpen);
  }
  updatePublicHeaderContrast();
}

// ==================== PUBLIC HOME RENDERING ====================
const sessionCardPhotos = [
  'https://images.unsplash.com/photo-1544126592-807ade215a0b?auto=format&fit=crop&w=700&q=80',
  'https://images.unsplash.com/photo-1510154221590-ff63e90a136f?q=80&w=1470&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
  'https://images.unsplash.com/photo-1476703993599-0035a21b17a9?auto=format&fit=crop&w=700&q=80'
];

function renderPublicHome() {
  const p = appData.profile || {};
  const activeSch = getActiveSchedule();
  clearHomeSkeletons();
  animateCountUp(document.getElementById('hero-stat-free'), 100, { suffix: '%' });

  document.getElementById('home-short-desc').textContent = p.shortDescription || '';
  document.getElementById('home-vision').textContent = p.vision || '';
  document.getElementById('home-missions').innerHTML = (p.missions || [])
    .map((m) => `<li class="flex items-start gap-2.5"><span class="w-1.5 h-1.5 rounded-full bg-olive mt-1.5 shrink-0"></span><span>${escapeHtml(m)}</span></li>`)
    .join('');

  document.getElementById('home-head-cadre').textContent = p.headCadreName || '-';
  document.getElementById('home-midwife').textContent = p.midwifeName || '-';

  const headImg = document.getElementById('home-head-cadre-img');
  const midwifeImg = document.getElementById('home-midwife-img');
  if (headImg) headImg.src = resolveOfficerPhoto('headCadre', p.headCadrePhoto);
  if (midwifeImg) midwifeImg.src = resolveOfficerPhoto('midwife', p.midwifePhoto);

  document.getElementById('home-cadre-list').innerHTML = (p.cadreMembers || [])
    .map(
      (c, i) => `
      <div class="stagger-item h-full min-w-0" style="--stagger-delay: ${i * 90}ms">
        <div class="card-lift p-4 sm:p-5 rounded-[6px] bg-white border border-hairline flex flex-col items-center justify-center text-center gap-1 sm:gap-1.5 h-full min-w-0">
          <p class="font-editorial text-base sm:text-xl text-ink leading-snug break-words w-full">${escapeHtml(c.name)}</p>
          <p class="text-[11px] sm:text-xs text-muted leading-snug break-words w-full">${escapeHtml(c.role)}</p>
        </div>
      </div>`
    )
    .join('');

  document.getElementById('home-address').textContent = p.address || '-';
  document.getElementById('home-service-hours').textContent = p.serviceHours || '-';
  document.getElementById('home-wa-display').textContent = `+${p.whatsappNumber || ''}`;
  document.getElementById('home-gmaps-link').href = p.gmapsLink || '#';
  document.getElementById('home-wa-link').href = buildWhatsAppLink(`Halo Kader ${p.name || 'Posyandu Akasia'}, saya butuh informasi lokasi & jadwal.`);
  document.getElementById('home-gmaps-iframe').src = p.gmapsEmbedUrl || '';

  // Muat prakiraan cuaca dari External API (Open-Meteo)
  loadWeatherInfo(activeSch ? activeSch.openDate : null);

  const sessionsGrid = document.getElementById('home-sessions-grid');
  if (!activeSch) {
    stopScheduleCountdown();
    const countdownWrap = document.getElementById('home-schedule-countdown');
    if (countdownWrap) countdownWrap.classList.add('hidden');
    document.getElementById('hero-schedule-badge').textContent = 'Belum Ada Jadwal Aktif';
    animateCountUp(document.getElementById('hero-stat-remaining'), 0, { suffix: '' });
    animateCountUp(document.getElementById('hero-stat-sessions'), 0, { suffix: ' Sesi' });
    document.getElementById('home-active-date').textContent = 'Jadwal Belum Dibuka';
    document.getElementById('home-active-time').textContent = 'Hubungi Kader untuk Info Terbaru';
    document.getElementById('home-active-notes').textContent = 'Pengelola belum mengaktifkan jadwal buka posyandu terbaru.';
    animateCountUp(document.getElementById('home-total-remaining'), 0);
    animateCountUp(document.getElementById('home-total-booked'), 0);
    sessionsGrid.innerHTML = `
      <div class="md:col-span-3 bg-white border border-hairline rounded-[6px] p-8 text-center space-y-2">
        <p class="font-editorial text-2xl text-ink">Belum Ada Sesi Jadwal Aktif</p>
        <p class="text-xs sm:text-sm text-muted">Sesi jam kedatangan akan tampil di sini setelah kader membuka jadwal pelayanan terbaru.</p>
      </div>`;
    if (window.lucide) lucide.createIcons();
    initStaggerReveal();
    return;
  }

  document.getElementById('hero-schedule-badge').textContent = `Jadwal Aktif · ${formatShortDateIndo(activeSch.openDate)}`;
  document.getElementById('home-active-date').textContent = formatDateIndo(activeSch.openDate);
  document.getElementById('home-active-time').textContent = `${activeSch.startTime} – ${activeSch.endTime} WIB`;
  document.getElementById('home-active-notes').textContent = activeSch.notes || 'Pelayanan rutin posyandu ibu, bayi, dan balita.';
  startScheduleCountdown(activeSch);

  let totalRemaining = 0;
  let totalBooked = 0;

  sessionsGrid.innerHTML = (activeSch.sessions || [])
    .map((ses, idx) => {
      const booked = Math.max(0, Number(getSessionActiveCount(activeSch.id, ses.id)) || 0);
      const rem = Math.max(0, ses.maxQuota - booked);
      totalRemaining += rem;
      totalBooked += booked;
      const isFull = rem === 0;
      const pct = Math.min(100, Math.round((booked / ses.maxQuota) * 100));
      const photoUrl = sessionCardPhotos[idx % sessionCardPhotos.length];

      return `
        <div class="stagger-item h-full" style="--stagger-delay: ${idx * 90}ms">
          <article class="tilt-card h-full bg-sage rounded-[6px] p-4 sm:p-5 flex flex-col justify-between transition-colors hover:bg-sagehover/90">
            <div>
            <div class="relative aspect-[4/3.2] w-full rounded-[4px] overflow-hidden bg-creamcard mb-4">
              <img
                src="${photoUrl}"
                alt="${escapeHtml(ses.name)}"
                onerror="this.onerror=null; this.src='https://placehold.co/600x480/EFEFE7/4A553D?text=Sesi+${encodeURIComponent(String(ses.prefix || idx + 1)).replace(/'/g, '%27')}';"
                class="w-full h-full object-cover"
              />
              <span class="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-[3px] text-[10px] font-semibold tracking-wider uppercase ${isFull ? 'bg-coralbrand text-ink' : 'bg-white/90 text-ink'}">
                ${isFull ? 'Kuota Penuh' : 'Tersedia'}
              </span>
            </div>
            <p class="text-[10px] font-semibold tracking-[0.12em] uppercase text-[#3D4632] mb-1 tabular-nums">
              SESI ${escapeHtml(ses.prefix || idx + 1)} · ${escapeHtml(ses.startTime)} – ${escapeHtml(ses.endTime)} WIB
            </p>
            <h3 class="font-editorial text-2xl sm:text-[28px] font-normal text-ink leading-tight mb-2">
              ${escapeHtml(ses.name)}
            </h3>
            <p class="text-xs text-[#434A39] leading-relaxed mb-3">
              Kedatangan dijadwalkan pukul ${escapeHtml(ses.startTime)} WIB agar alur penimbangan &amp; konsultasi tetap tertib dan nyaman.
            </p>
            <div class="space-y-1.5 mb-5">
              <div class="flex justify-between text-[11px] text-[#3D4632] font-medium tabular-nums">
                <span>Terisi ${booked} dari ${ses.maxQuota} anak</span>
                <span>${pct}%</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-creamcard overflow-hidden">
                <div class="h-full ${isFull ? 'bg-coralbrand' : 'bg-olive'} rounded-full transition-all" style="width: ${pct}%"></div>
              </div>
            </div>
          </div>

          <div class="pt-2 border-t border-[#BFC8AE] space-y-2.5">
            <p class="font-editorial text-xl sm:text-[22px] text-ink tabular-nums leading-none">
              ${isFull ? 'Sesi Penuh' : `Sisa ${rem} slot antrean`}
            </p>
            ${
              isFull
                ? `<span class="inline-flex items-center gap-2 text-xs font-medium text-[#5C5852]">Silakan pilih sesi lain</span>`
                : `<button
                    type="button"
                    onclick="bookSpecificSession('${escapeHtml(ses.id)}')"
                    class="arrow-shift btn-ripple inline-flex items-center gap-2 text-xs font-medium text-[#2A3022] hover:text-ink transition-colors group"
                  >
                    <span>Pilih Sesi Ini</span>
                    <i data-lucide="arrow-right" class="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"></i>
                  </button>`
            }
            </div>
          </article>
        </div>`;
    })
    .join('');

  animateCountUp(document.getElementById('home-total-remaining'), totalRemaining);
  animateCountUp(document.getElementById('home-total-booked'), totalBooked);
  animateCountUp(document.getElementById('hero-stat-remaining'), totalRemaining, { suffix: '+' });
  animateCountUp(document.getElementById('hero-stat-sessions'), (activeSch.sessions || []).length, {
    suffix: ' Sesi'
  });
  if (window.lucide) lucide.createIcons();
  initStaggerReveal();
}

// ==================== BOOKING FORM & SUBMISSION ====================
function renderBookingForm() {
  const activeSch = getActiveSchedule();
  const form = document.getElementById('booking-form');
  const banner = document.getElementById('booking-schedule-banner');
  const noSch = document.getElementById('booking-no-schedule');
  renderBookingErrors([]);

  if (!activeSch) {
    form.classList.add('hidden');
    banner.classList.add('hidden');
    noSch.classList.remove('hidden');
    return;
  }

  form.classList.remove('hidden');
  banner.classList.remove('hidden');
  noSch.classList.add('hidden');

  document.getElementById('booking-schedule-date').textContent = formatDateIndo(activeSch.openDate);
  document.getElementById('booking-schedule-time').textContent = `${activeSch.startTime} – ${activeSch.endTime} WIB`;

  if (preselectedServiceType) {
    const serviceSel = document.getElementById('bkg-service-type');
    if (serviceSel) serviceSel.value = preselectedServiceType;
    preselectedServiceType = null;
  }

  const container = document.getElementById('bkg-session-options');
  let firstAvailableChecked = false;

  container.innerHTML = (activeSch.sessions || [])
    .map((ses) => {
      const booked = getSessionActiveCount(activeSch.id, ses.id);
      const rem = Math.max(0, ses.maxQuota - booked);
      const isFull = rem === 0;
      let checkedAttr = '';

      if (preselectedSessionId && ses.id === preselectedSessionId && !isFull) {
        checkedAttr = 'checked';
        firstAvailableChecked = true;
      } else if (!preselectedSessionId && !isFull && !firstAvailableChecked) {
        checkedAttr = 'checked';
        firstAvailableChecked = true;
      }

      return `
        <label class="${isFull ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}">
          <input type="radio" name="sessionId" value="${escapeHtml(ses.id)}" ${checkedAttr} ${isFull ? 'disabled' : ''} required class="peer sr-only" />
          <div class="p-3 rounded-[4px] border border-hairline bg-white text-ink peer-checked:bg-olive peer-checked:text-white peer-checked:border-olive transition-colors space-y-1">
            <div class="flex items-center justify-between gap-1.5">
              <span class="text-xs font-semibold truncate">${escapeHtml(ses.name)}</span>
              <span class="px-2 py-0.5 rounded-[3px] text-[10px] font-semibold shrink-0 ${isFull ? 'bg-coralbrand text-ink' : 'bg-sage text-ink'}">
                ${isFull ? 'Penuh' : `Sisa ${rem}`}
              </span>
            </div>
            <p class="text-[11px] opacity-80 tabular-nums">${escapeHtml(ses.startTime)} – ${escapeHtml(ses.endTime)} WIB</p>
          </div>
        </label>`;
    })
    .join('');

  preselectedSessionId = null;
  updateCalculatedAge();
}

function updateCalculatedAge() {
  const val = document.getElementById('bkg-birth-date').value;
  const preview = document.getElementById('bkg-age-preview');
  if (!val) {
    preview.classList.add('hidden');
    return;
  }
  // Usia dihitung relatif terhadap tanggal jadwal posyandu yang sedang dibuka.
  const activeSch = getActiveSchedule();
  document.getElementById('bkg-age-text').textContent = calculateRoundedAge(val, activeSch?.openDate);
  preview.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function renderBookingErrors(errors) {
  const errEl = document.getElementById('booking-error');
  if (!errEl) return;
  const list = Array.isArray(errors) ? errors.filter(Boolean) : errors ? [String(errors)] : [];
  if (list.length === 0) {
    errEl.classList.add('hidden');
    errEl.innerHTML = '';
    return;
  }
  errEl.innerHTML = `
    <p class="font-semibold">Periksa kembali data pendaftaran berikut:</p>
    <ul class="list-disc pl-4 mt-1 space-y-0.5">
      ${list.map((msg) => `<li>${escapeHtml(msg)}</li>`).join('')}
    </ul>`;
  errEl.classList.remove('hidden');
  errEl.scrollIntoView({ behavior: getScrollBehavior(), block: 'nearest' });
}

function focusFirstInvalidBookingField(payload) {
  const cleanWa = String(payload.whatsappNumber || '').replace(/[\s-]/g, '');
  let targetId = '';
  if (!payload.motherName || payload.motherName.length < 3) targetId = 'bkg-mother-name';
  else if (!/^(08|628|\+628)[0-9]{7,13}$/.test(cleanWa)) targetId = 'bkg-whatsapp';
  else if (!payload.childName || payload.childName.length < 2) targetId = 'bkg-child-name';
  else if (
    !payload.childBirthDate ||
    Number.isNaN(Date.parse(payload.childBirthDate)) ||
    new Date(`${payload.childBirthDate}T23:59:59`) > new Date()
  ) {
    targetId = 'bkg-birth-date';
  } else if (!payload.serviceType) targetId = 'bkg-service-type';
  else if (!payload.sessionId) {
    document.querySelector('input[name="sessionId"]:not(:disabled)')?.focus();
    return;
  }
  if (targetId) document.getElementById(targetId)?.focus();
}

async function handleBookingSubmit(event) {
  event.preventDefault();
  const activeSch = getActiveSchedule();
  if (!activeSch) return;

  const submitBtn = document.getElementById('btn-booking-submit');
  renderBookingErrors([]);

  const selectedSessionInput = document.querySelector('input[name="sessionId"]:checked');
  const payload = {
    scheduleId: activeSch.id,
    sessionId: selectedSessionInput ? selectedSessionInput.value : '',
    motherName: document.getElementById('bkg-mother-name').value.trim(),
    whatsappNumber: document.getElementById('bkg-whatsapp').value.trim(),
    childName: document.getElementById('bkg-child-name').value.trim(),
    childBirthDate: document.getElementById('bkg-birth-date').value,
    serviceType: document.getElementById('bkg-service-type').value
  };

  // Validasi Client-side (tanpa bubble validasi bawaan browser berbahasa Inggris)
  const clientErrors = PosyanduAPI.validate.booking(payload);
  if (clientErrors.length > 0) {
    renderBookingErrors(clientErrors);
    focusFirstInvalidBookingField(payload);
    return;
  }

  try {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memproses Pendaftaran...';
    const created = await PosyanduAPI.createBooking(payload);
    await refreshAppData(false);

    // Bootstrap publik hanya memuat ringkasan antrean; gabungkan tiket yang baru dibuat
    // (berisi data lengkap dari respons pendaftaran) agar Kartu Tiket Digital dapat ditampilkan.
    if (created && created.id) {
      const idx = appData.bookings.findIndex((b) => b.id === created.id);
      if (idx >= 0) appData.bookings[idx] = { ...appData.bookings[idx], ...created };
      else appData.bookings.push(created);
    }

    document.getElementById('booking-form').reset();
    document.getElementById('bkg-age-preview').classList.add('hidden');
    renderBookingErrors([]);

    currentTicketId = created.id;
    showToast(`Tiket Antrean ${created.queueNumber} berhasil diterbitkan!`);
    navigate('public-ticket');
  } catch (err) {
    renderBookingErrors(err.errors?.length ? err.errors : err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Konfirmasi & Terbitkan Tiket Antrean';
  }
}

// ==================== DIGITAL TICKET & SEARCH ====================
function renderTicketView(bookingId) {
  // Tiket lengkap hanya ditampilkan bila datanya sudah tersedia di memori (hasil pendaftaran
  // baru, verifikasi 4 digit WA, atau pembaruan status); jangan menebak tiket lain.
  const booking = bookingId ? appData.bookings.find((b) => b.id === bookingId) : null;
  const ticketCard = document.getElementById('printable-ticket-card');
  const emptyCard = document.getElementById('ticket-empty-state');

  if (!booking || !booking.childName) {
    ticketCard.classList.add('hidden');
    emptyCard.classList.remove('hidden');
    return;
  }

  ticketCard.classList.remove('hidden');
  emptyCard.classList.add('hidden');
  currentTicketId = booking.id;

  const schedule = getAllKnownSchedules().find((s) => s.id === booking.scheduleId);
  const session = schedule ? (schedule.sessions || []).find((ses) => ses.id === booking.sessionId) : null;
  // Untuk tiket dari jadwal arsip yang dibuka lewat Cek Tiket (publik tidak menerima deletedSchedules),
  // gunakan tanggal jadwal yang disertakan server pada hasil pencarian.
  const scheduleDate = schedule?.openDate || booking.scheduleDate || '';

  document.getElementById('ticket-posyandu-name').textContent = appData.profile.name;
  document.getElementById('ticket-date-display').textContent = scheduleDate ? formatDateIndo(scheduleDate) : '-';
  document.getElementById('ticket-queue-number').textContent = booking.queueNumber;
  document.getElementById('ticket-child-name').textContent = booking.childName;
  document.getElementById('ticket-child-age').textContent = calculateRoundedAge(booking.childBirthDate, scheduleDate);
  document.getElementById('ticket-mother-name').textContent = booking.motherName;
  document.getElementById('ticket-service-type').textContent = booking.serviceType;
  document.getElementById('ticket-session-badge').textContent = session
    ? `${session.name} · ${session.startTime}–${session.endTime} WIB`
    : '-';

  const statusEl = document.getElementById('ticket-status-badge');
  statusEl.textContent = booking.status;
  statusEl.className = `px-3 py-1 rounded-[4px] text-xs font-semibold ${getPublicStatusBadgeClass(booking.status)}`;

  const cancelNoteEl = document.getElementById('ticket-cancellation-note');
  const cancelNoteTextEl = document.getElementById('ticket-cancellation-note-text');
  if (cancelNoteEl && cancelNoteTextEl) {
    const isCancelled = booking.status === 'Batal';
    cancelNoteEl.classList.toggle('hidden', !isCancelled);
    if (isCancelled) {
      cancelNoteTextEl.textContent = booking.cancellationReason
        ? `Alasan: ${booking.cancellationReason}. Kuota sesi telah dikembalikan untuk pendaftar lain.`
        : 'Pendaftaran ini telah dibatalkan dan kuota sesi telah dikembalikan untuk pendaftar lain.';
    } else {
      cancelNoteTextEl.textContent = '';
    }
  }

  const cancelBtn = document.getElementById('ticket-cancel-booking-btn');
  if (cancelBtn) {
    cancelBtn.hidden = !isBookingCancellable(booking);
  }

  const waMsg = `Halo Kader ${appData.profile.name}, saya mengonfirmasi pendaftaran antrean online:\n• No. Antrean: ${booking.queueNumber}\n• Nama Anak: ${booking.childName}\n• Nama Ibu: ${booking.motherName}\n• Sesi: ${session ? `${session.name} (${session.startTime}-${session.endTime} WIB)` : '-'}\n• Layanan: ${booking.serviceType}`;
  document.getElementById('ticket-wa-confirm-btn').href = buildWhatsAppLink(waMsg);
}

function renderCheckTicketInitial() {
  const query = document.getElementById('check-ticket-input').value.trim();
  if (!query) {
    document.getElementById('check-ticket-results').innerHTML = `
      <div class="bg-creamcard border border-hairline rounded-[6px] p-7 text-center text-xs sm:text-sm text-muted">
        Masukkan nomor antrean atau nama anak di kolom atas lalu tekan <strong>Cari Tiket</strong>.
      </div>`;
  } else {
    executeTicketSearch(query);
  }
}

function handleSearchTicket(event) {
  event.preventDefault();
  const query = document.getElementById('check-ticket-input').value.trim();
  if (!query) {
    showToast('Masukkan nomor antrean atau nama anak terlebih dahulu.');
    return;
  }
  executeTicketSearch(query);
}

async function executeTicketSearch(query) {
  const container = document.getElementById('check-ticket-results');
  container.innerHTML = `
    <div class="bg-creamcard border border-hairline rounded-[6px] p-7 text-center text-xs text-muted">
      Mencari tiket di server...
    </div>`;

  try {
    const matches = await PosyanduAPI.searchBookings(query);
    if (matches.length === 0) {
      container.innerHTML = `
        <div class="bg-creamcard border border-hairline rounded-[6px] p-8 text-center space-y-2">
          <p class="font-editorial text-2xl text-ink">Tiket tidak ditemukan</p>
          <p class="text-xs text-muted">Pastikan nomor antrean atau ejaan nama anak sudah sesuai.</p>
        </div>`;
      return;
    }

    // Hasil pencarian dari server hanya berisi ringkasan aman (tanpa nomor WA/nama ibu).
    // Simpan ringkasan di memori agar target tombol verifikasi & pembatalan dikenali.
    matches.forEach((m) => {
      const idx = appData.bookings.findIndex((b) => b.id === m.id);
      if (idx >= 0) {
        appData.bookings[idx] = { ...appData.bookings[idx], ...m };
      } else {
        appData.bookings.push(m);
      }
    });

    container.innerHTML = matches
      .map((b) => {
        const sch = getAllKnownSchedules().find((s) => s.id === b.scheduleId);
        const ses = sch ? (sch.sessions || []).find((s) => s.id === b.sessionId) : null;
        const scheduleDate = sch?.openDate || b.scheduleDate || '';
        const sessionLine = ses
          ? `${escapeHtml(ses.name)} · ${escapeHtml(ses.startTime)}–${escapeHtml(ses.endTime)} WIB`
          : 'Sesi tidak ditemukan';
        return `
          <div class="bg-sage rounded-[6px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              <div class="w-16 h-16 rounded-[4px] bg-olive text-white flex items-center justify-center font-editorial text-2xl tabular-nums shrink-0">
                ${escapeHtml(b.queueNumber)}
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="font-editorial text-2xl text-ink leading-none">${escapeHtml(b.childName)}</h3>
                  <span class="px-2.5 py-0.5 rounded-[3px] text-[11px] font-semibold ${getPublicStatusBadgeClass(b.status)}">${escapeHtml(b.status)}</span>
                </div>
                <p class="text-xs text-[#434A39] mt-1.5">${sessionLine}</p>
                <p class="text-[11px] text-muted mt-0.5 tabular-nums">${scheduleDate ? formatShortDateIndo(scheduleDate) : '-'}</p>
              </div>
            </div>
            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onclick="openTicketVerifyModal('${escapeHtml(b.id)}')"
                class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors min-h-[42px]"
              >
                <span>Buka Tiket Lengkap</span>
                <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>`;
      })
      .join('');
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    container.innerHTML = `
      <div class="bg-red-50 border border-red-200 text-red-700 rounded-[6px] p-6 text-center text-xs">
        ${escapeHtml(err.message || 'Gagal mencari tiket.')}
      </div>`;
  }
}

// ==================== MODAL VERIFIKASI 4 DIGIT NOMOR WHATSAPP ====================
function getVerifyTicketInputs() {
  return Array.from(document.querySelectorAll('.verify-wa-digit'));
}

function getVerifyTicketDigits() {
  return getVerifyTicketInputs()
    .map((input) => String(input.value || '').replace(/\D/g, ''))
    .join('')
    .slice(0, 4);
}

function renderVerifyTicketError(message) {
  const el = document.getElementById('verify-ticket-error');
  if (!el) return;
  const text = String(message || '').trim();
  if (!text) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.textContent = text;
  el.classList.remove('hidden');
  const modal = document.getElementById('modal-verify-ticket');
  if (modal) {
    modal.classList.remove('is-shaking');
    void modal.offsetWidth;
    modal.classList.add('is-shaking');
    setTimeout(() => modal.classList.remove('is-shaking'), 420);
  }
}

function refreshVerifyTicketDigitsUI() {
  const inputs = getVerifyTicketInputs();
  inputs.forEach((input) => input.classList.toggle('is-filled', Boolean(input.value)));
  const complete = /^\d{4}$/.test(getVerifyTicketDigits());
  const btn = document.getElementById('btn-verify-ticket-submit');
  if (btn) {
    btn.disabled = !complete || verifyTicketBusy;
    btn.classList.toggle('opacity-45', !complete || verifyTicketBusy);
    btn.classList.toggle('cursor-not-allowed', !complete || verifyTicketBusy);
  }
}

function setVerifyTicketBusy(busy) {
  verifyTicketBusy = Boolean(busy);
  getVerifyTicketInputs().forEach((input) => {
    input.disabled = verifyTicketBusy;
  });
  const btn = document.getElementById('btn-verify-ticket-submit');
  if (btn) {
    const label = btn.querySelector('span');
    if (label) label.textContent = verifyTicketBusy ? 'Memverifikasi...' : 'Konfirmasi';
  }
  refreshVerifyTicketDigitsUI();
}

function fillVerifyTicketDigits(rawDigits) {
  const digits = String(rawDigits || '').replace(/\D/g, '').slice(0, 4);
  const inputs = getVerifyTicketInputs();
  if (!inputs.length) return;
  inputs.forEach((input) => {
    input.value = '';
  });
  digits.split('').forEach((digit, idx) => {
    if (inputs[idx]) inputs[idx].value = digit;
  });
  const focusIdx = Math.min(digits.length, inputs.length - 1);
  if (digits.length > 0) {
    inputs[focusIdx].focus();
    inputs[focusIdx].select?.();
  }
  refreshVerifyTicketDigitsUI();
}

function initVerifyTicketDigits() {
  const inputs = getVerifyTicketInputs();
  if (!inputs.length) return;

  const handlePaste = (event) => {
    const clipboard = event.clipboardData || window.clipboardData;
    const text = clipboard ? clipboard.getData('text') || '' : '';
    const digits = text.replace(/\D/g, '').slice(0, 4);
    if (!digits) return;
    event.preventDefault();
    renderVerifyTicketError('');
    fillVerifyTicketDigits(digits);
  };

  inputs.forEach((input, idx) => {
    input.addEventListener('focus', () => input.select?.());
    input.addEventListener('input', () => {
      renderVerifyTicketError('');
      const digits = String(input.value || '').replace(/\D/g, '');
      if (!digits) {
        input.value = '';
        refreshVerifyTicketDigitsUI();
        return;
      }
      if (digits.length > 1) {
        fillVerifyTicketDigits(digits);
        return;
      }
      input.value = digits;
      if (idx < inputs.length - 1) {
        inputs[idx + 1].focus();
        inputs[idx + 1].select?.();
      }
      refreshVerifyTicketDigitsUI();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Backspace') {
        event.preventDefault();
        renderVerifyTicketError('');
        if (input.value) {
          input.value = '';
          refreshVerifyTicketDigitsUI();
        } else if (idx > 0) {
          inputs[idx - 1].value = '';
          inputs[idx - 1].focus();
          refreshVerifyTicketDigitsUI();
        }
      } else if (event.key === 'ArrowLeft' && idx > 0) {
        event.preventDefault();
        inputs[idx - 1].focus();
      } else if (event.key === 'ArrowRight' && idx < inputs.length - 1) {
        event.preventDefault();
        inputs[idx + 1].focus();
      }
    });
    input.addEventListener('paste', handlePaste);
  });
}

function openTicketVerifyModal(bookingId) {
  const booking = appData.bookings.find((b) => b.id === bookingId);
  const modal = document.getElementById('modal-verify-ticket');
  const desc = document.getElementById('verify-ticket-desc');
  if (!booking || !modal) {
    showToast('Tiket tidak ditemukan. Silakan cari ulang tiket Anda.');
    return;
  }
  verifyTicketTargetId = booking.id;
  if (desc) {
    desc.textContent = `Demi menjaga privasi data peserta, silakan masukkan 4 digit terakhir nomor WhatsApp yang didaftarkan untuk tiket ${booking.queueNumber || '-'}.`;
  }
  getVerifyTicketInputs().forEach((input) => {
    input.value = '';
    input.classList.remove('is-filled');
  });
  renderVerifyTicketError('');
  setVerifyTicketBusy(false);
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  if (window.lucide) lucide.createIcons();
  setTimeout(() => {
    const first = getVerifyTicketInputs()[0];
    if (first) {
      first.focus();
      first.select?.();
    }
  }, 40);
}

function closeTicketVerifyModal() {
  const modal = document.getElementById('modal-verify-ticket');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  verifyTicketTargetId = null;
  renderVerifyTicketError('');
  setVerifyTicketBusy(false);
  getVerifyTicketInputs().forEach((input) => {
    input.value = '';
    input.classList.remove('is-filled');
  });
}

async function handleVerifyTicketSubmit(event) {
  event.preventDefault();
  const targetId = verifyTicketTargetId;
  if (!targetId || verifyTicketBusy) return;
  const digits = getVerifyTicketDigits();
  if (!/^\d{4}$/.test(digits)) {
    renderVerifyTicketError('Masukkan 4 digit terakhir nomor WhatsApp.');
    const inputs = getVerifyTicketInputs();
    const empty = inputs.find((input) => !input.value);
    (empty || inputs[0])?.focus();
    return;
  }

  try {
    renderVerifyTicketError('');
    setVerifyTicketBusy(true);
    const res = await PosyanduAPI.verifyBookingWa(targetId, { last4Wa: digits });
    const verified = res && res.booking;
    if (!verified || !verified.id) {
      throw new Error('Verifikasi gagal. Silakan coba lagi.');
    }

    // Data lengkap dari server (setelah verifikasi berhasil) digabungkan ke memori
    // agar Kartu Tiket Digital Lengkap, cetak PDF, dan tombol pembatalan berfungsi.
    const idx = appData.bookings.findIndex((b) => b.id === verified.id);
    if (idx >= 0) appData.bookings[idx] = { ...appData.bookings[idx], ...verified };
    else appData.bookings.push(verified);

    closeTicketVerifyModal();
    currentTicketId = verified.id;
    navigate('public-ticket');
    if (window.lucide) lucide.createIcons();
    showToast(`Verifikasi berhasil. Tiket ${verified.queueNumber || ''} ditampilkan lengkap.`);
  } catch (err) {
    setVerifyTicketBusy(false);
    renderVerifyTicketError(err.message || '4 digit terakhir nomor WhatsApp tidak sesuai.');
    const inputs = getVerifyTicketInputs();
    if (inputs[0]) {
      inputs[0].focus();
      inputs[0].select?.();
    }
  }
}

function getPublicStatusBadgeClass(status) {
  if (status === 'Hadir') return 'bg-olive text-white';
  if (status === 'Batal') return 'bg-coralbrand/50 text-ink';
  return 'bg-white text-ink border border-hairline';
}

// ==================== PEMBATALAN PENDAFTARAN MANDIRI (WARGA) ====================
function getScheduleForBooking(booking) {
  if (!booking) return null;
  return getAllKnownSchedules().find((s) => s.id === booking.scheduleId) || null;
}

function isBookingCancellable(booking) {
  if (!booking || booking.status !== 'Terdaftar') return false;
  const schedule = getScheduleForBooking(booking);
  if (!schedule) return false;
  if (schedule.deletedAt || !schedule.isActive) return false;
  const openDate = String(schedule.openDate || '').slice(0, 10);
  if (!openDate || openDate < getTodayIsoDate()) return false;
  return true;
}

function renderCancelBookingErrors(errors) {
  const errEl = document.getElementById('cancel-booking-errors');
  if (!errEl) return;
  const list = Array.isArray(errors) ? errors.filter(Boolean) : errors ? [String(errors)] : [];
  if (list.length === 0) {
    errEl.classList.add('hidden');
    errEl.innerHTML = '';
    return;
  }
  errEl.innerHTML = `
    <p class="font-semibold">Pembatalan belum dapat diproses:</p>
    <ul class="list-disc pl-4 mt-1 space-y-0.5">
      ${list.map((msg) => `<li>${escapeHtml(msg)}</li>`).join('')}
    </ul>`;
  errEl.classList.remove('hidden');
}

function syncCancelReasonOther() {
  const select = document.getElementById('cancel-reason-select');
  const other = document.getElementById('cancel-reason-other');
  if (!select || !other) return;
  const showOther = select.value === 'Lainnya';
  other.classList.toggle('hidden', !showOther);
  if (!showOther) other.value = '';
}

function openCancelBookingModal(bookingId) {
  const booking = appData.bookings.find((b) => b.id === bookingId);
  if (!booking || !isBookingCancellable(booking)) {
    showToast('Pendaftaran ini tidak dapat dibatalkan secara mandiri.');
    return;
  }
  const modal = document.getElementById('modal-cancel-booking');
  const form = document.getElementById('cancel-booking-form');
  const summaryEl = document.getElementById('cancel-booking-summary');
  const input = document.getElementById('cancel-last4-wa');
  if (!modal || !form || !input) return;

  const schedule = getScheduleForBooking(booking);
  const ses = schedule ? (schedule.sessions || []).find((s) => s.id === booking.sessionId) : null;
  const scheduleDate = schedule?.openDate || booking.scheduleDate || '';
  cancelBookingTargetId = booking.id;
  form.reset();
  syncCancelReasonOther();
  renderCancelBookingErrors([]);
  input.value = '';
  if (summaryEl) {
    const motherPart = booking.motherName ? ` · Ibu ${booking.motherName}` : '';
    summaryEl.textContent = `${booking.childName} · No. Antrean ${booking.queueNumber}${motherPart}${ses ? ` · ${ses.name} (${ses.startTime}–${ses.endTime} WIB)` : ''}${scheduleDate ? ` · ${formatShortDateIndo(scheduleDate)}` : ''}`;
  }
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  if (window.lucide) lucide.createIcons();
  setTimeout(() => input.focus(), 40);
}

function closeCancelBookingModal() {
  const modal = document.getElementById('modal-cancel-booking');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  cancelBookingTargetId = null;
  renderCancelBookingErrors([]);
  setCancelBookingSubmitBusy(false);
}

function setCancelBookingSubmitBusy(busy) {
  const btn = document.getElementById('btn-cancel-booking-submit');
  if (!btn) return;
  btn.disabled = Boolean(busy);
  btn.classList.toggle('opacity-60', Boolean(busy));
  btn.classList.toggle('cursor-not-allowed', Boolean(busy));
  const label = btn.querySelector('span');
  if (label) label.textContent = busy ? 'Memproses Pembatalan...' : 'Ya, Batalkan Pendaftaran';
}

async function handleCancelBookingSubmit(event) {
  event.preventDefault();
  const targetId = cancelBookingTargetId;
  if (!targetId) return;
  const input = document.getElementById('cancel-last4-wa');
  const last4 = String(input?.value || '').replace(/\D/g, '');
  if (input && input.value !== last4) input.value = last4;
  const preset = document.getElementById('cancel-reason-select')?.value || '';
  const other = document.getElementById('cancel-reason-other')?.value.trim() || '';

  const errors = [];
  if (!/^[0-9]{4}$/.test(last4)) {
    errors.push('Masukkan 4 digit terakhir nomor WhatsApp pendaftar (angka saja).');
  }
  if (preset === 'Lainnya' && !other) {
    errors.push('Tuliskan alasan pembatalan singkat bila memilih Lainnya.');
  }
  let reason = '';
  if (preset === 'Lainnya') reason = other;
  else if (preset) reason = other ? `${preset} — ${other}` : preset;
  if (reason.length > 200) {
    errors.push('Alasan pembatalan maksimal 200 karakter.');
  }
  if (errors.length > 0) {
    renderCancelBookingErrors(errors);
    input?.focus();
    return;
  }

  const bookingBefore = appData.bookings.find((b) => b.id === targetId);
  try {
    renderCancelBookingErrors([]);
    setCancelBookingSubmitBusy(true);
    const res = await PosyanduAPI.cancelBooking(targetId, { last4Wa: last4, reason });
    closeCancelBookingModal();

    await refreshAppData(false).catch(() => {});
    if (res.booking) {
      const idx = appData.bookings.findIndex((b) => b.id === res.booking.id);
      if (idx >= 0) appData.bookings[idx] = { ...appData.bookings[idx], ...res.booking };
      else appData.bookings.push(res.booking);
    }

    const quota = res.quota;
    const qNumber = res.booking?.queueNumber || bookingBefore?.queueNumber || '';
    showToast(
      `Pendaftaran ${qNumber} berhasil dibatalkan${quota ? ` · sisa kuota sesi ${quota.remaining}/${quota.maxQuota}` : ''}.`
    );

    syncAdminChrome(currentRoute);
    if (currentRoute === 'public-ticket') renderTicketView(targetId);
    if (currentRoute === 'public-check-ticket') {
      const query = document.getElementById('check-ticket-input')?.value.trim();
      if (query) executeTicketSearch(query);
      else renderCheckTicketInitial();
    }
    if (currentRoute === 'public-home') renderPublicHome();
    if (currentRoute === 'public-booking') renderBookingForm();
    if (currentRoute === 'admin-dashboard') renderAdminDashboard();
    if (currentRoute === 'admin-queues') renderAdminQueues();
    if (currentRoute === 'admin-recap') renderAdminRecap();
  } catch (err) {
    const list = err.errors?.length ? err.errors : [err.message || 'Gagal membatalkan pendaftaran.'];
    renderCancelBookingErrors(list);
  } finally {
    setCancelBookingSubmitBusy(false);
  }
}

// ==================== AUTHENTICATION (SUPABASE AUTH) ====================
function togglePasswordVisibility(inputId, button) {
  const input = document.getElementById(inputId);
  if (!input) return;

  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';

  if (button) {
    button.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    button.innerHTML = show
      ? '<i data-lucide="eye-off" class="w-4 h-4"></i>'
      : '<i data-lucide="eye" class="w-4 h-4"></i>';
    if (window.lucide) lucide.createIcons();
  }
}

function resetPasswordVisibility(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;

  input.type = 'password';
  const button = input.parentElement?.querySelector('button[onclick*="togglePasswordVisibility"]');
  if (button) {
    button.setAttribute('aria-label', 'Tampilkan kata sandi');
    button.innerHTML = '<i data-lucide="eye" class="w-4 h-4"></i>';
  }
}

async function applyAuthResult(res, remember = true) {
  if (res.session?.access_token) {
    PosyanduAPI.session.set(res.session, remember);
  } else if (res.access_token) {
    PosyanduAPI.session.set(
      { access_token: res.access_token, refresh_token: res.refresh_token },
      remember
    );
  }
  loggedInUser = res.user;
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const remember = document.getElementById('login-remember').checked;
  const errEl = document.getElementById('login-error');
  const btn = document.getElementById('btn-login-submit');

  errEl.classList.add('hidden');
  try {
    btn.disabled = true;
    btn.textContent = 'Memverifikasi...';
    const res = await PosyanduAPI.login(email, password);
    await applyAuthResult(res, remember);
    document.getElementById('login-form').reset();
    resetPasswordVisibility('login-password');
    await refreshAppData(true);
    resetHistoryState();
    if (isStaffUser()) {
      ensureHistoryLoaded().catch(() => {});
      showToast('Berhasil masuk ke Panel Internal.');
      navigate('admin-dashboard');
    } else {
      showToast('Berhasil masuk sebagai Orang Tua.');
      navigate('public-home');
    }
  } catch (err) {
    errEl.textContent = err.message || 'Email atau kata sandi salah.';
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Login Petugas';
  }
}

async function handleLogout() {
  try {
    await PosyanduAPI.logout();
  } catch (e) {}
  PosyanduAPI.session.clear();
  loggedInUser = null;
  scheduleTabMode = 'active';
  resetHistoryState();
  await refreshAppData(false).catch(() => {});
  showToast('Anda telah keluar dari akun.');
  navigate('public-home');
}

function openStaffLogin() {
  toggleMobileMenu(false);
  navigate('admin-login');
}

// ==================== ADMIN DASHBOARD ====================
function onDashboardPeriodChange(value) {
  dashboardPeriodFilter = value || 'all';
  dashboardSelectedSession = null;
  renderAdminDashboard();
}

function selectDashboardSession(index) {
  dashboardSelectedSession = Number.isInteger(index) ? index : null;
  renderAdminDashboard();
}

function getDashboardScheduleList() {
  const map = new Map();
  const addSchedule = (sch, archived) => {
    if (!sch || !sch.id) return;
    const isArchived = Boolean(archived || sch.deletedAt || sch.isArchived);
    if (map.has(sch.id)) {
      const existing = map.get(sch.id);
      existing.isArchived = existing.isArchived || isArchived;
      return;
    }
    map.set(sch.id, { ...sch, isArchived });
  };
  (appData.schedules || []).forEach((s) => addSchedule(s, false));
  (appData.deletedSchedules || []).forEach((s) => addSchedule(s, true));
  // Fallback: jadwal yang hanya muncul pada data antrean (mis. daftar arsip belum termuat).
  (appData.bookings || []).forEach((b) => {
    if (b.scheduleId && !map.has(b.scheduleId)) {
      map.set(b.scheduleId, {
        id: b.scheduleId,
        openDate: b.scheduleDate || '',
        startTime: '',
        endTime: '',
        sessions: [],
        isActive: false,
        deletedAt: null,
        isArchived: true
      });
    }
  });
  return Array.from(map.values()).sort((a, b) => {
    const dateCmp = String(b.openDate || '').localeCompare(String(a.openDate || ''));
    if (dateCmp !== 0) return dateCmp;
    return String(a.id).localeCompare(String(b.id));
  });
}

function isDashboardScheduleHistorical(schedule) {
  if (!schedule) return false;
  if (schedule.isArchived || schedule.deletedAt) return true;
  const date = String(schedule.openDate || '').slice(0, 10);
  return Boolean(date) && date < getTodayIsoDate();
}

// Status efektif khusus dashboard: pendaftar 'Terdaftar' pada jadwal arsip/terlewat
// dihitung sebagai Tidak Hadir (No-Show) di distribusi tanpa mengubah data di database.
function getDashboardEffectiveStatus(booking, schedule) {
  if (booking.status === 'Terdaftar' && isDashboardScheduleHistorical(schedule)) return 'Tidak Hadir';
  return booking.status;
}

function getDashboardStatusBadgeClass(status) {
  if (status === 'Hadir') return 'bg-olive text-white';
  if (status === 'Batal') return 'bg-coralbrand/40 text-ink';
  if (status === 'Tidak Hadir') return 'bg-[#F7E7D8] text-[#7A4A1D] border border-[#E7C9AE]';
  return 'bg-sage text-[#2A3022]';
}

function renderAdminDashboard() {
  syncAdminChrome('admin-dashboard');

  const allSchedules = getDashboardScheduleList();
  const allScheduleMap = new Map(allSchedules.map((s) => [s.id, s]));
  const allScheduleIds = new Set(allSchedules.map((s) => s.id));
  const periodSelect = document.getElementById('dash-period-filter');
  if (periodSelect) {
    const prevVal = dashboardPeriodFilter || 'all';
    periodSelect.innerHTML = [
      '<option value="all">Semua Periode</option>',
      ...allSchedules.map((s) => {
        const tag = isDashboardScheduleHistorical(s) ? 'Arsip' : s.isActive ? 'Aktif' : 'Nonaktif';
        return `<option value="${escapeHtml(s.id)}">${escapeHtml(formatShortDateIndo(s.openDate))} (${tag})</option>`;
      })
    ].join('');
    if (prevVal !== 'all' && allSchedules.some((s) => s.id === prevVal)) {
      dashboardPeriodFilter = prevVal;
    } else {
      dashboardPeriodFilter = 'all';
    }
    periodSelect.value = dashboardPeriodFilter;
  }

  const isAllPeriods = dashboardPeriodFilter === 'all';
  const sch = isAllPeriods ? null : allScheduleMap.get(dashboardPeriodFilter) || null;
  const historicalSelected = Boolean(sch && isDashboardScheduleHistorical(sch));
  const scopedBookings = appData.bookings.filter((b) => allScheduleIds.has(b.scheduleId));
  const schBookings = (isAllPeriods ? scopedBookings : sch ? scopedBookings.filter((b) => b.scheduleId === sch.id) : []).map(
    (b) => {
      const bookingSchedule = allScheduleMap.get(b.scheduleId) || null;
      return {
        ...b,
        _schedule: bookingSchedule,
        _historical: isDashboardScheduleHistorical(bookingSchedule),
        _effectiveStatus: getDashboardEffectiveStatus(b, bookingSchedule)
      };
    }
  );

  const totalDaftar = schBookings.length;
  const hadir = schBookings.filter((b) => b._effectiveStatus === 'Hadir').length;
  const menunggu = schBookings.filter((b) => b._effectiveStatus === 'Terdaftar').length;
  const tidakHadir = schBookings.filter((b) => b._effectiveStatus === 'Tidak Hadir').length;
  const batal = schBookings.filter((b) => b._effectiveStatus === 'Batal').length;
  const pendingBucket = menunggu + tidakHadir;
  const totalKuota = isAllPeriods
    ? allSchedules.reduce(
        (acc, s) => acc + (s.sessions || []).reduce((sum, ses) => sum + Number(ses.maxQuota || 0), 0),
        0
      )
    : sch
      ? (sch.sessions || []).reduce((acc, s) => acc + Number(s.maxQuota || 0), 0)
      : 0;
  const aktifCount = hadir + menunggu + tidakHadir;
  const sisaSlot = Math.max(0, totalKuota - aktifCount);

  document.getElementById('dash-stat-total').textContent = totalDaftar;
  document.getElementById('dash-stat-hadir').textContent = hadir;
  document.getElementById('dash-stat-menunggu').textContent = historicalSelected ? tidakHadir : menunggu;
  const chipLabelEl = document.getElementById('dash-stat-menunggu-label');
  if (chipLabelEl) chipLabelEl.textContent = historicalSelected ? 'no-show' : 'tunggu';
  document.getElementById('dash-stat-batal').textContent = batal;
  document.getElementById('dash-stat-kuota').textContent = totalKuota;
  document.getElementById('dash-stat-sisa').textContent = sisaSlot;

  const attendanceLabelEl = document.getElementById('dash-attendance-label');
  if (attendanceLabelEl) {
    attendanceLabelEl.textContent = historicalSelected
      ? 'KEHADIRAN JADWAL ARSIP'
      : isAllPeriods
        ? 'KEHADIRAN SEMUA PERIODE'
        : 'KEHADIRAN HARI INI';
  }

  const pct = aktifCount > 0 ? Math.round((hadir / aktifCount) * 100) : 0;
  document.getElementById('dash-attendance-pct').textContent = `${pct}%`;
  document.getElementById('dash-attendance-ratio').textContent = `${hadir} dari ${aktifCount} aktif`;

  document.getElementById('dash-chart-used').textContent = aktifCount;
  document.getElementById('dash-chart-cap').textContent = totalKuota;

  const distDatePill = document.getElementById('dash-dist-date-pill');
  if (distDatePill) {
    distDatePill.textContent = isAllPeriods
      ? 'Semua Periode'
      : sch
        ? `${formatShortDateIndo(sch.openDate)}${historicalSelected ? ' · Arsip' : ''}`
        : 'Belum Ada Jadwal';
  }

  document.getElementById('bubble-hadir-val').textContent = hadir;
  document.getElementById('bubble-menunggu-val').textContent = pendingBucket;
  document.getElementById('bubble-batal-val').textContent = batal;

  const bubblePendingLabel = document.getElementById('bubble-menunggu-label');
  if (bubblePendingLabel) {
    if (historicalSelected) bubblePendingLabel.textContent = 'Tidak Hadir';
    else if (tidakHadir > 0) bubblePendingLabel.textContent = menunggu > 0 ? 'Menunggu / No-Show' : 'Tidak Hadir';
    else bubblePendingLabel.textContent = 'Menunggu';
  }
  const progPendingLabel = document.getElementById('prog-menunggu-label');
  if (progPendingLabel) {
    if (historicalSelected) progPendingLabel.textContent = 'Tidak Hadir (No-Show)';
    else if (tidakHadir > 0) {
      progPendingLabel.textContent = menunggu > 0 ? 'Menunggu / Tidak Hadir (No-Show)' : 'Tidak Hadir (No-Show)';
    } else progPendingLabel.textContent = 'Menunggu Kedatangan';
  }

  const pHadir = totalDaftar > 0 ? Math.round((hadir / totalDaftar) * 100) : 0;
  const pPending = totalDaftar > 0 ? Math.round((pendingBucket / totalDaftar) * 100) : 0;
  const pBatal = totalDaftar > 0 ? Math.round((batal / totalDaftar) * 100) : 0;

  document.getElementById('prog-hadir-pct').textContent = `${pHadir}%`;
  document.getElementById('prog-hadir-bar').style.width = `${pHadir}%`;
  document.getElementById('prog-menunggu-pct').textContent = `${pPending}%`;
  document.getElementById('prog-menunggu-bar').style.width = `${pPending}%`;
  document.getElementById('prog-batal-pct').textContent = `${pBatal}%`;
  document.getElementById('prog-batal-bar').style.width = `${pBatal}%`;

  // Susun statistik sesi (agregat seluruh jadwal aktif + arsip saat "Semua Periode" dipilih).
  let sessionStats = [];
  if (isAllPeriods) {
    const aggregate = new Map();
    allSchedules.forEach((s) => {
      (s.sessions || []).forEach((ses) => {
        // Gabungkan sesi lintas jadwal berdasarkan prefix (A/B/C) + jam agar sesi
        // dengan nama sedikit berbeda pada jadwal arsip tetap tampil pada bar yang sama.
        const key = `${ses.prefix || ses.name || 'Sesi'}|${ses.startTime || ''}|${ses.endTime || ''}`;
        if (!aggregate.has(key)) {
          aggregate.set(key, {
            key,
            name: ses.name || 'Sesi',
            startTime: ses.startTime || '',
            endTime: ses.endTime || '',
            prefix: ses.prefix || '',
            maxQuota: 0,
            used: 0
          });
        }
        const item = aggregate.get(key);
        item.maxQuota += Number(ses.maxQuota || 0);
        item.used += getSessionActiveCount(s.id, ses.id);
      });
    });
    sessionStats = Array.from(aggregate.values()).map((item) => ({
      ...item,
      rem: Math.max(0, item.maxQuota - item.used)
    }));
  } else if (sch) {
    sessionStats = (sch.sessions || []).map((ses) => {
      const used = getSessionActiveCount(sch.id, ses.id);
      const maxQuota = Number(ses.maxQuota || 0);
      return {
        key: ses.id,
        name: ses.name || 'Sesi',
        startTime: ses.startTime || '',
        endTime: ses.endTime || '',
        prefix: ses.prefix || '',
        maxQuota,
        used,
        rem: Math.max(0, maxQuota - used)
      };
    });
  }

  const breakdownEl = document.getElementById('dash-session-breakdown');
  if (sessionStats.length === 0) {
    breakdownEl.innerHTML = `
      <div class="bg-white/75 border border-dashed border-hairline rounded-[4px] py-10 px-4 text-center space-y-3">
        <p class="font-editorial text-2xl text-ink">Belum Ada Data Sesi</p>
        <p class="text-xs text-muted max-w-xs mx-auto">Tambahkan jadwal &amp; sesi jam kedatangan terlebih dahulu untuk memantau kuota di sini.</p>
        <button type="button" onclick="openScheduleModal()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">
          + Buat Jadwal Pertama
        </button>
      </div>`;
  } else {
    const maxVal = Math.max(...sessionStats.map((s) => s.maxQuota), 1);
    const busiestIdx = sessionStats.reduce((bestIdx, s, idx) => {
      return s.used > sessionStats[bestIdx].used ? idx : bestIdx;
    }, 0);
    const selectedIdx =
      Number.isInteger(dashboardSelectedSession) && dashboardSelectedSession >= 0 && dashboardSelectedSession < sessionStats.length
        ? dashboardSelectedSession
        : busiestIdx;
    const gridColsMap = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' };
    const gridColClass = gridColsMap[Math.min(4, sessionStats.length)] || 'grid-cols-2 sm:grid-cols-4';

    breakdownEl.innerHTML = `
      <div class="grid ${gridColClass} gap-3 sm:gap-5 items-end pt-10 pb-2 px-2">
        ${sessionStats
          .map((ses, idx) => {
            const usedH = Math.max(18, Math.round((ses.used / maxVal) * 120));
            const capH = Math.max(28, Math.round((ses.maxQuota / maxVal) * 120));
            const isSelected = idx === selectedIdx;
            const sessionLabel = `${String(ses.name).split(' ')[0]} ${ses.prefix || idx + 1}`;
            return `
              <button
                type="button"
                onclick="selectDashboardSession(${idx})"
                aria-pressed="${isSelected}"
                aria-label="Sesi ${escapeHtml(sessionLabel)}: ${ses.used} dari ${ses.maxQuota} anak, sisa ${ses.rem} slot"
                class="dash-session-col ${isSelected ? 'is-active' : ''} flex flex-col items-center gap-2.5 cursor-pointer"
              >
                <div class="relative flex items-end gap-1.5 sm:gap-2 h-[132px]">
                  ${
                    isSelected
                      ? `<div class="absolute -top-11 left-1/2 -translate-x-1/2 bg-olive text-white px-3 py-1.5 rounded-[4px] text-center whitespace-nowrap shadow-subtle z-10 pointer-events-none">
                          <p class="text-[11px] font-semibold tabular-nums leading-none">${ses.used}/${ses.maxQuota} anak</p>
                          <p class="text-[9px] text-white/80 mt-0.5">Sisa ${ses.rem} slot</p>
                         </div>`
                      : ''
                  }
                  <div class="dash-session-bar dash-session-bar-used w-5 sm:w-7 rounded-[4px] bg-olive transition-all duration-300" style="height: ${usedH}px" title="Terdaftar: ${ses.used}"></div>
                  <div class="dash-session-bar dash-session-bar-cap w-5 sm:w-7 rounded-[4px] bg-sage border border-[#BFC8AE] transition-all duration-300" style="height: ${capH}px" title="Kuota Maksimal: ${ses.maxQuota}"></div>
                </div>
                <div class="text-center">
                  <p class="text-[11px] font-semibold ${isSelected ? 'text-olive' : 'text-ink'} truncate max-w-[96px]">${escapeHtml(sessionLabel)}</p>
                  <p class="text-[10px] text-muted tabular-nums">${escapeHtml(ses.startTime)}</p>
                </div>
              </button>`;
          })
          .join('')}
      </div>`;
  }

  const recentList = document.getElementById('dash-recent-list');
  const recent = [...schBookings].reverse().slice(0, 6);
  if (recent.length === 0) {
    recentList.innerHTML = `
      <div class="py-8 text-center space-y-1.5">
        <p class="font-editorial text-2xl text-ink">Belum Ada Pendaftaran Antrean</p>
        <p class="text-xs text-muted">Data pendaftar warga yang masuk akan tampil di sini secara otomatis.</p>
      </div>`;
  } else {
    recentList.innerHTML = recent
      .map((b) => {
        const bSch = b._schedule || null;
        const ses = bSch ? (bSch.sessions || []).find((s) => s.id === b.sessionId) : null;
        const scheduleDate = bSch?.openDate || b.scheduleDate || '';
        const rowHistorical = Boolean(b._historical);
        const effectiveStatus = b._effectiveStatus;
        const statusLabel = effectiveStatus === 'Tidak Hadir' ? 'Tidak Hadir (No-Show)' : effectiveStatus;
        return `
          <div class="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3.5">
              <span class="px-3 py-1 rounded-[4px] bg-sage border border-[#BFC8AE] font-editorial text-lg tabular-nums text-ink">${escapeHtml(b.queueNumber)}</span>
              <div>
                <p class="text-sm font-semibold text-ink">${escapeHtml(b.childName)} <span class="text-xs font-normal text-muted">(${calculateRoundedAge(b.childBirthDate, scheduleDate)})</span></p>
                <p class="text-xs text-muted">Ibu ${escapeHtml(b.motherName)} · ${escapeHtml(b.serviceType)} · ${ses ? escapeHtml(ses.name) : '-'}${scheduleDate ? ` · ${formatShortDateIndo(scheduleDate)}${rowHistorical ? ' (Arsip)' : ''}` : ''}</p>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-[3px] text-[11px] font-semibold ${getDashboardStatusBadgeClass(effectiveStatus)}">${escapeHtml(statusLabel)}</span>
              ${
                rowHistorical
                  ? ''
                  : `
                    ${
                      b.status !== 'Hadir'
                        ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Hadir')" class="px-3.5 py-1.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">Hadir</button>`
                        : ''
                    }
                    ${
                      b.status !== 'Batal'
                        ? `<button type="button" onclick="openExamModal('${escapeHtml(b.id)}')" class="px-3.5 py-1.5 rounded-[4px] bg-sage hover:bg-sagehover text-ink text-xs font-medium transition-colors">Input Hasil Periksa</button>`
                        : ''
                    }
                    ${
                      b.status !== 'Batal'
                        ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Batal')" class="px-3.5 py-1.5 rounded-[4px] bg-white border border-hairline hover:border-coralbrand text-ink text-xs font-medium transition-colors">Batal</button>`
                        : `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Terdaftar')" class="px-3.5 py-1.5 rounded-[4px] bg-white border border-hairline text-ink text-xs font-medium">Pulihkan</button>`
                    }
                  `
              }
            </div>
          </div>`;
      })
      .join('');
  }
  if (window.lucide) lucide.createIcons();
}

// ==================== ADMIN QUEUE MANAGER (CRUD + SOFT DELETE) ====================
function getActiveSchedulesForQueue() {
  return appData.schedules.filter((s) => s.isActive);
}

function buildQueueScheduleOptions(activeSchedules) {
  const schSelect = document.getElementById('ant-filter-schedule');
  if (!schSelect) return;
  if (activeSchedules.length === 0) {
    schSelect.innerHTML = '<option value="">Belum ada jadwal aktif</option>';
  } else {
    schSelect.innerHTML = activeSchedules
      .map((s) => `<option value="${escapeHtml(s.id)}">${formatShortDateIndo(s.openDate)} (Aktif)</option>`)
      .join('');
  }
}

function renderAdminQueuesInit() {
  const schSelect = document.getElementById('ant-filter-schedule');
  const prevSch = schSelect.value;
  const activeSchedules = getActiveSchedulesForQueue();
  buildQueueScheduleOptions(activeSchedules);

  if (prevSch && activeSchedules.some((s) => s.id === prevSch)) {
    schSelect.value = prevSch;
  } else {
    const active = getActiveSchedule();
    if (active) schSelect.value = active.id;
  }
  const statusSelect = document.getElementById('ant-filter-status');
  if (statusSelect) statusSelect.value = 'all';
  populateQueueSessionFilter();
  renderAdminQueues();
}

function onQueueScheduleFilterChange() {
  populateQueueSessionFilter();
  renderAdminQueues();
}

function populateQueueSessionFilter() {
  const schId = document.getElementById('ant-filter-schedule').value;
  const sch = appData.schedules.find((s) => s.id === schId && s.isActive);
  const sesSelect = document.getElementById('ant-filter-session');
  sesSelect.innerHTML =
    '<option value="all">Semua Sesi Jam</option>' +
    (sch
      ? (sch.sessions || [])
          .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.startTime)}–${escapeHtml(s.endTime)})</option>`)
          .join('')
      : '');
}

function renderQueueRowMarkup(b, rowSch, ses) {
  return `
    <tr class="hover:bg-sage/20 transition-colors">
      <td class="py-4 px-5 align-top">
        <span class="inline-block px-2.5 py-1 rounded-[4px] bg-olive text-white font-editorial text-lg leading-none tabular-nums">${escapeHtml(b.queueNumber)}</span>
        <p class="text-[11px] text-muted mt-1.5 tabular-nums">${ses ? `${escapeHtml(ses.name)} (${escapeHtml(ses.startTime)})` : '-'}</p>
      </td>
      <td class="py-4 px-4 align-top">
        <p class="font-semibold text-ink">${escapeHtml(b.childName)}</p>
        <p class="text-xs text-muted mt-0.5 tabular-nums">${calculateRoundedAge(b.childBirthDate, rowSch?.openDate)} · Lahir ${formatShortDateIndo(b.childBirthDate)}</p>
      </td>
      <td class="py-4 px-4 align-top">
        <p class="text-xs font-medium text-ink">Ibu ${escapeHtml(b.motherName)}</p>
        <p class="text-[11px] text-muted tabular-nums">${escapeHtml(b.whatsappNumber)}</p>
        <span class="inline-block mt-1 px-2.5 py-0.5 rounded-[3px] bg-pillbg border border-hairline text-[11px] font-medium text-ink">${escapeHtml(b.serviceType)}</span>
      </td>
      <td class="py-4 px-4 align-top">
        <span class="px-2.5 py-1 rounded-[3px] text-[11px] font-semibold ${getStatusBadgeClass(b.status)}">${escapeHtml(b.status)}</span>
      </td>
      <td class="py-4 px-4 align-top max-w-[220px]">
        <p class="text-xs text-muted leading-relaxed">${b.examinationNotes ? escapeHtml(b.examinationNotes) : '<span class="italic opacity-60">Belum ada catatan</span>'}</p>
        <button
          type="button"
          onclick="openExamModal('${escapeHtml(b.id)}')"
          class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-olive underline underline-offset-2 hover:text-ink"
        >
          + Input / Edit Hasil
        </button>
      </td>
      <td class="py-4 px-5 align-top text-right whitespace-nowrap">
        <div class="inline-flex items-center gap-1.5">
          ${
            b.status !== 'Hadir'
              ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Hadir')" class="px-3 py-1.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">Hadir</button>`
              : ''
          }
          <button type="button" onclick="openExamModal('${escapeHtml(b.id)}')" class="px-3 py-1.5 rounded-[4px] bg-sage hover:bg-sagehover text-ink text-xs font-medium transition-colors" title="Input hasil pemeriksaan balita">Input Hasil</button>
          ${
            b.status !== 'Batal'
              ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Batal')" class="px-3 py-1.5 rounded-[4px] bg-white border border-hairline hover:border-coralbrand text-ink text-xs font-medium">Batal</button>`
              : `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Terdaftar')" class="px-3 py-1.5 rounded-[4px] bg-white border border-hairline text-ink text-xs font-medium">Aktifkan</button>`
          }
        </div>
      </td>
    </tr>`;
}

function renderAdminQueues() {
  const container = document.getElementById('ant-groups-container');
  if (!container) return;

  const activeSchedules = getActiveSchedulesForQueue();
  const activeScheduleIds = new Set(activeSchedules.map((s) => s.id));
  const schSelect = document.getElementById('ant-filter-schedule');
  let schId = schSelect.value;

  // Pulihkan otomatis bila jadwal terpilih sudah dinonaktifkan / kedaluwarsa.
  if (!activeScheduleIds.has(schId)) {
    const active = getActiveSchedule();
    schId = active?.id || '';
    buildQueueScheduleOptions(activeSchedules);
    schSelect.value = schId;
    populateQueueSessionFilter();
  }

  const sesId = document.getElementById('ant-filter-session').value;
  const statusFilter = document.getElementById('ant-filter-status').value;
  const query = (document.getElementById('ant-search-input').value || '').trim().toLowerCase();

  const sch = activeSchedules.find((s) => s.id === schId) || null;
  const sessionOrderMap = {};
  if (sch) {
    (sch.sessions || []).forEach((s, idx) => {
      sessionOrderMap[s.id] = idx;
    });
  }

  let rows = appData.bookings.filter((b) => {
    // Antrean aktif hanya boleh berasal dari jadwal yang sedang berstatus aktif.
    if (!activeScheduleIds.has(b.scheduleId)) return false;
    if (!schId || b.scheduleId !== schId) return false;
    if (sesId !== 'all' && b.sessionId !== sesId) return false;
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (
      query &&
      !b.childName.toLowerCase().includes(query) &&
      !b.motherName.toLowerCase().includes(query) &&
      !b.queueNumber.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  rows.sort((a, b) => {
    const ordA = sessionOrderMap[a.sessionId] ?? 99;
    const ordB = sessionOrderMap[b.sessionId] ?? 99;
    if (ordA !== ordB) return ordA - ordB;
    return a.queueNumber.localeCompare(b.queueNumber);
  });

  if (rows.length === 0) {
    const emptyTitle = activeSchedules.length === 0 ? 'Belum Ada Jadwal Aktif' : 'Belum Ada Data Antrean';
    const emptyDesc = activeSchedules.length === 0
      ? 'Antrean hanya ditampilkan untuk jadwal berstatus aktif. Jadwal yang dinonaktifkan atau sudah melewati tanggal pelaksanaan otomatis dipindahkan ke Arsip Jadwal Kosong.'
      : 'Belum ada pendaftar atau tidak ditemukan data yang sesuai filter saat ini.';
    container.innerHTML = `
      <div class="queue-empty-card bg-creamcard border border-hairline rounded-[6px] px-6 py-12 text-center">
        <p class="font-editorial text-2xl sm:text-3xl text-ink">${emptyTitle}</p>
        <p class="text-xs sm:text-sm text-muted max-w-md mx-auto mt-1.5">${emptyDesc}</p>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  // Kelompokkan baris berdasarkan sesi jam kedatangan.
  let groups = [];
  if (sch) {
    const sessions = sch.sessions || [];
    sessions.forEach((ses) => {
      const sesRows = rows.filter((b) => b.sessionId === ses.id);
      if (sesRows.length > 0) {
        groups.push({
          title: ses.name,
          subtitle: `${ses.startTime} – ${ses.endTime} WIB`,
          rows: sesRows
        });
      }
    });
    const knownSessionIds = new Set(sessions.map((s) => s.id));
    const orphanRows = rows.filter((b) => !knownSessionIds.has(b.sessionId));
    if (orphanRows.length > 0) {
      groups.push({
        title: 'Sesi Tanpa Keterangan',
        subtitle: 'Sesi tidak ditemukan pada jadwal',
        rows: orphanRows
      });
    }
  }

  container.innerHTML = groups
    .map((group) => {
      const groupRows = group.rows
        .map((b) => {
          const ses = sch ? (sch.sessions || []).find((s) => s.id === b.sessionId) : null;
          return renderQueueRowMarkup(b, sch, ses);
        })
        .join('');

      return `
        <section class="bg-creamcard border border-hairline rounded-[6px] overflow-hidden">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-4 bg-sage/40 border-b border-hairline">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-[4px] bg-white border border-[#BFC8AE] text-olive flex items-center justify-center shrink-0">
                <i data-lucide="clock" class="w-4 h-4"></i>
              </span>
              <div class="min-w-0">
                <h3 class="font-editorial text-2xl leading-tight text-ink">${escapeHtml(group.title)}</h3>
                <p class="text-[11px] text-muted tabular-nums mt-0.5">${escapeHtml(group.subtitle)}</p>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-[3px] bg-white border border-hairline text-[10px] font-semibold uppercase tracking-wider text-muted self-start sm:self-auto shrink-0">${group.rows.length} Antrean</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr class="border-b border-hairline bg-pillbg text-[10px] uppercase tracking-[0.12em] text-muted">
                  <th class="py-4 px-5 font-semibold">No. Antrean &amp; Sesi</th>
                  <th class="py-4 px-4 font-semibold">Anak / Balita &amp; Usia</th>
                  <th class="py-4 px-4 font-semibold">Ibu / Wali &amp; Layanan</th>
                  <th class="py-4 px-4 font-semibold">Status</th>
                  <th class="py-4 px-4 font-semibold">Catatan Pemeriksaan</th>
                  <th class="py-4 px-5 font-semibold text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-hairline text-sm bg-white/75">${groupRows}</tbody>
            </table>
          </div>
        </section>`;
    })
    .join('');

  if (window.lucide) lucide.createIcons();
}

async function updateBookingStatus(bookingId, newStatus) {
  let openExamAfter = false;
  try {
    setLoading(true, 'Memperbarui status antrean...');
    await PosyanduAPI.updateBookingStatus(bookingId, newStatus);
    await refreshAppData(false);
    showToast(`Status antrean berhasil diubah menjadi ${newStatus}.`);
    syncAdminChrome(currentRoute);
    if (currentRoute === 'admin-dashboard') renderAdminDashboard();
    if (currentRoute === 'admin-queues') renderAdminQueues();
    if (newStatus === 'Hadir') openExamAfter = true;
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
  if (openExamAfter) openExamModal(bookingId);
}

function getStatusBadgeClass(status) {
  if (status === 'Hadir') return 'bg-olive text-white';
  if (status === 'Batal') return 'bg-coralbrand/40 text-ink';
  return 'bg-sage text-[#2A3022]';
}

// ==================== EXAM RESULT MODAL & RIWAYAT PEMERIKSAAN ====================
function getTodayIsoDate() {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

function formatAgeMonths(months) {
  const total = Math.max(0, Math.round(Number(months) || 0));
  if (total < 24) return `${total} Bulan`;
  const years = Math.floor(total / 12);
  const rem = total % 12;
  return rem > 0 ? `${years} Thn ${rem} Bln` : `${years} Tahun`;
}

function formatMeasurement(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

const HISTORY_MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function formatPeriodLabel(period) {
  const parts = String(period || '').split('-');
  if (parts.length !== 2) return period || '-';
  const monthIdx = Number(parts[1]) - 1;
  return `${HISTORY_MONTH_NAMES[monthIdx] || parts[1]} ${parts[0]}`;
}

function normalizeWaNumber(number) {
  let digits = String(number || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  else if (!digits.startsWith('62')) digits = `62${digits}`;
  return digits;
}

function getHistoryRecord(id) {
  return historyRecords.find((r) => r.id === id) || null;
}

function getChildHistoryKey(rec) {
  return `${String(rec.childName || '').trim().toLowerCase()}|${String(rec.parentName || '').trim().toLowerCase()}`;
}

function invalidateRecapState() {
  recapRecords = [];
  recapLoaded = false;
  recapLoadPromise = null;
  recapRequestSeq += 1;
  recapPeriodFilter = 'all';
  recapScheduleFilter = 'all';
  recapStatusFilter = 'all';
}

function resetHistoryState() {
  historyRecords = [];
  historyLoaded = false;
  historyLoadPromise = null;
  historyRequestSeq += 1;
  historyPeriodFilter = 'all';
  historyOpenInitialized = false;
  historyOpenPeriods.clear();
  currentChildTrackKey = null;
  invalidateRecapState();
}

function ensureHistoryLoaded() {
  if (historyLoaded) {
    return Promise.resolve(historyRecords);
  }
  if (historyLoadPromise) return historyLoadPromise;
  return loadHistoryRecords(false);
}

async function loadHistoryRecords(force = false) {
  if (!force && historyLoaded) {
    return historyRecords;
  }
  if (!force && historyLoadPromise) return historyLoadPromise;

  if (force) historyLoaded = false;
  const seq = ++historyRequestSeq;

  const request = (async () => {
    try {
      const res = await PosyanduAPI.getHistory();
      if (seq !== historyRequestSeq) return historyRecords;
      historyRecords = Array.isArray(res) ? res : res?.records || [];
      historyLoaded = true;
      if (currentRoute === 'admin-history') renderAdminHistory();
      return historyRecords;
    } catch (err) {
      if (seq === historyRequestSeq && currentRoute === 'admin-history') {
        const content = document.getElementById('history-content');
        if (content) {
          content.innerHTML = `
            <div class="bg-red-50 border border-red-200 text-red-700 rounded-[6px] p-6 text-center space-y-1.5">
              <p class="font-editorial text-2xl">Gagal Memuat Riwayat</p>
              <p class="text-xs">${escapeHtml(err.message || 'Terjadi kesalahan saat memuat riwayat pemeriksaan.')}</p>
            </div>`;
        }
      }
      throw err;
    } finally {
      if (seq === historyRequestSeq) historyLoadPromise = null;
    }
  })();

  historyLoadPromise = request;
  return request;
}

function buildHistoryWaMessage(rec) {
  const posyanduName = appData.profile?.name || 'Posyandu Akasia';
  const lines = [];
  lines.push(`Halo Ibu/Orang Tua ${rec.parentName || ''},`.trim());
  lines.push('');
  lines.push(
    `Terima kasih telah membawa ${rec.childName} (${formatAgeMonths(rec.childAgeMonths)}) ke ${posyanduName} pada ${formatDateIndo(rec.scheduleDate)}.`
  );
  lines.push('');
  lines.push('Berikut hasil pemeriksaan ananda:');
  if (rec.weightKg !== null && rec.weightKg !== undefined) {
    lines.push(`- Berat Badan: ${formatMeasurement(rec.weightKg)} kg`);
  }
  if (rec.heightCm !== null && rec.heightCm !== undefined) {
    lines.push(`- Tinggi Badan: ${formatMeasurement(rec.heightCm)} cm`);
  }
  if (rec.headCircumferenceCm !== null && rec.headCircumferenceCm !== undefined) {
    lines.push(`- Lingkar Kepala: ${formatMeasurement(rec.headCircumferenceCm)} cm`);
  }
  if (rec.serviceType) lines.push(`- Layanan: ${rec.serviceType}`);
  if (rec.immunizationGiven) lines.push(`- Imunisasi / Vitamin: ${rec.immunizationGiven}`);
  if (rec.healthNotes) lines.push(`- Catatan Kesehatan: ${rec.healthNotes}`);
  lines.push('');
  lines.push(
    'Mohon tetap memantau tumbuh kembang ananda dan jangan lupa datang kembali ke Posyandu bulan depan untuk pemeriksaan lanjutan.'
  );
  lines.push('');
  lines.push('Salam sehat,');
  lines.push(posyanduName);
  return lines.join('\n');
}

async function sendHistoryWa(historyId) {
  const rec = getHistoryRecord(historyId);
  if (!rec) return;
  const phone = normalizeWaNumber(rec.whatsappNumber);
  if (!phone) {
    showToast('Nomor WhatsApp pada catatan ini tidak valid.');
    return;
  }
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(buildHistoryWaMessage(rec))}`;
  window.open(url, '_blank', 'noopener,noreferrer');

  try {
    setLoading(true, 'Memperbarui status pengiriman WhatsApp...');
    const updated = await PosyanduAPI.markHistoryWaSent(rec.id);
    rec.waSentStatus = true;
    if (updated && typeof updated === 'object') Object.assign(rec, updated);
    showToast('Pesan WhatsApp dibuka. Status riwayat diperbarui menjadi Terkirim WA.');
    renderAdminHistory();
  } catch (err) {
    showToast(err.errors?.length ? err.errors[0] : err.message);
  } finally {
    setLoading(false);
  }
}

function setHistoryPeriod(period) {
  historyPeriodFilter = period || 'all';
  if (historyPeriodFilter !== 'all') historyOpenPeriods.add(historyPeriodFilter);
  const select = document.getElementById('history-period-filter');
  if (select && select.value !== historyPeriodFilter) select.value = historyPeriodFilter;
  renderAdminHistory();
}

function toggleHistoryPeriod(period) {
  if (historyOpenPeriods.has(period)) historyOpenPeriods.delete(period);
  else historyOpenPeriods.add(period);
  renderAdminHistory();
}

function onHistoryFilterInput() {
  clearTimeout(historySearchDebounce);
  historySearchDebounce = setTimeout(() => {
    renderAdminHistory();
  }, 180);
}

function renderHistoryPeriodOptions(periods) {
  const select = document.getElementById('history-period-filter');
  if (!select) return;
  const active = historyPeriodFilter || 'all';
  const totalAll = historyRecords.length;
  const options = [
    `<option value="all">Semua Periode (${totalAll})</option>`
  ];
  periods.forEach((period) => {
    const count = historyRecords.filter((r) => String(r.scheduleDate || '').slice(0, 7) === period).length;
    options.push(
      `<option value="${escapeHtml(period)}">${escapeHtml(formatPeriodLabel(period))} (${count})</option>`
    );
  });
  select.innerHTML = options.join('');
  select.value = periods.includes(active) ? active : 'all';
}

function updateHistoryStats(records) {
  const totalEl = document.getElementById('history-stat-total');
  const sentEl = document.getElementById('history-stat-sent');
  const pendingEl = document.getElementById('history-stat-pending');
  const sent = records.filter((r) => r.waSentStatus).length;
  if (totalEl) totalEl.textContent = records.length;
  if (sentEl) sentEl.textContent = sent;
  if (pendingEl) pendingEl.textContent = Math.max(0, records.length - sent);
}

function renderHistoryMetric(label, value, unit) {
  const hasValue = value !== null && value !== undefined && value !== '';
  return `
    <div class="bg-white border border-hairline rounded-[4px] px-3 py-2.5">
      <p class="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">${label}</p>
      <p class="font-editorial text-xl text-ink leading-none mt-1.5 tabular-nums">
        ${hasValue ? `${escapeHtml(formatMeasurement(value))} <span class="text-[10px] font-sans text-muted">${unit}</span>` : '<span class="text-muted/60">—</span>'}
      </p>
    </div>`;
}

function renderHistoryCard(rec) {
  const sent = Boolean(rec.waSentStatus);
  const waBadgeClass = sent
    ? 'bg-sage text-[#2A3022] border border-[#BFC8AE]'
    : 'bg-[#F7E7D8] text-[#7A4A1D] border border-[#E7C9AE]';

  return `
    <article class="history-card bg-white border border-hairline rounded-[6px] p-4 sm:p-5 space-y-4 transition-colors hover:border-olive/40">
      <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div class="space-y-1.5 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-0.5 rounded-[3px] bg-pillbg border border-hairline text-[10px] font-semibold uppercase tracking-wider text-muted tabular-nums">${escapeHtml(formatShortDateIndo(rec.scheduleDate))}</span>
            <span class="px-2.5 py-0.5 rounded-[3px] bg-sage/60 text-[#2A3022] text-[11px] font-medium">${escapeHtml(rec.serviceType || 'Layanan Posyandu')}</span>
            <span class="px-2.5 py-0.5 rounded-[3px] text-[10px] font-semibold uppercase tracking-wider ${waBadgeClass}">${sent ? 'Terkirim WA' : 'Belum Dikirim'}</span>
          </div>
          <h4 class="font-editorial text-2xl text-ink leading-tight">${escapeHtml(rec.childName)} <span class="text-sm font-sans text-muted">(${escapeHtml(formatAgeMonths(rec.childAgeMonths))})</span></h4>
          <p class="text-xs text-muted">Ibu/Orang Tua: <span class="font-medium text-ink">${escapeHtml(rec.parentName || '-')}</span> · WA <span class="tabular-nums">${escapeHtml(rec.whatsappNumber || '-')}</span></p>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onclick="sendHistoryWa('${escapeHtml(rec.id)}')" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">
            <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
            <span>Kirim Hasil ke WA</span>
          </button>
          <button type="button" onclick="openHistoryEditModal('${escapeHtml(rec.id)}')" class="px-3.5 py-2 rounded-[4px] bg-white border border-hairline hover:border-olive text-ink text-xs font-medium transition-colors">
            Edit
          </button>
          <button type="button" onclick="openChildTrackModal('${escapeHtml(rec.id)}')" class="px-3.5 py-2 rounded-[4px] bg-sage hover:bg-sagehover text-ink text-xs font-medium transition-colors">
            Rekam Jejak
          </button>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2 sm:gap-3">
        ${renderHistoryMetric('BERAT BADAN', rec.weightKg, 'kg')}
        ${renderHistoryMetric('TINGGI BADAN', rec.heightCm, 'cm')}
        ${renderHistoryMetric('LINGKAR KEPALA', rec.headCircumferenceCm, 'cm')}
      </div>
    </article>`;
}

function renderHistoryMonthlyMode(records) {
  const container = document.getElementById('history-content');
  if (!container) return;
  const groupsMap = new Map();
  records.forEach((rec) => {
    const period = String(rec.scheduleDate || '').slice(0, 7) || 'unknown';
    if (!groupsMap.has(period)) groupsMap.set(period, []);
    groupsMap.get(period).push(rec);
  });
  const groups = Array.from(groupsMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));

  if (groups.length === 0) {
    container.innerHTML = '';
    return;
  }

  if (!historyOpenInitialized) {
    historyOpenPeriods.add(groups[0][0]);
    historyOpenInitialized = true;
  }

  container.innerHTML = groups
    .map(([period, recs]) => {
      const sorted = [...recs].sort(
        (a, b) =>
          String(b.scheduleDate || '').localeCompare(String(a.scheduleDate || '')) ||
          String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
      const isOpen = historyOpenPeriods.has(period);
      const sentCount = sorted.filter((r) => r.waSentStatus).length;
      const latestDate = sorted[0]?.scheduleDate;
      const headerLabel = `Periode ${formatPeriodLabel(period)} — ${formatShortDateIndo(latestDate)}`;

      return `
        <section class="bg-creamcard border border-hairline rounded-[6px] overflow-hidden">
          <button
            type="button"
            onclick="toggleHistoryPeriod('${escapeHtml(period)}')"
            aria-expanded="${isOpen}"
            class="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-4 text-left hover:bg-sage/25 transition-colors"
          >
            <span class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-[4px] bg-sage border border-[#BFC8AE] text-olive flex items-center justify-center shrink-0">
                <i data-lucide="${isOpen ? 'chevron-down' : 'chevron-right'}" class="w-4 h-4"></i>
              </span>
              <span class="min-w-0">
                <span class="block font-editorial text-2xl leading-tight text-ink">${escapeHtml(headerLabel)}</span>
                <span class="block text-[11px] text-muted mt-0.5 tabular-nums">${sorted.length} catatan pemeriksaan · ${sentCount} terkirim WA · ${sorted.length - sentCount} belum dikirim</span>
              </span>
            </span>
            <span class="px-2.5 py-1 rounded-[3px] bg-white border border-hairline text-[10px] font-semibold uppercase tracking-wider text-muted self-start sm:self-auto shrink-0">${sorted.length} Catatan</span>
          </button>
          <div class="${isOpen ? '' : 'hidden'} px-4 sm:px-5 pb-4 sm:pb-5 space-y-3">
            ${sorted.map(renderHistoryCard).join('')}
          </div>
        </section>`;
    })
    .join('');
}

function renderHistoryChildMode(records) {
  const container = document.getElementById('history-content');
  if (!container) return;

  const childMap = new Map();
  records.forEach((rec) => {
    const key = getChildHistoryKey(rec);
    if (!childMap.has(key)) {
      childMap.set(key, {
        key,
        childName: rec.childName,
        parentName: rec.parentName,
        whatsappNumber: rec.whatsappNumber,
        visits: []
      });
    }
    childMap.get(key).visits.push(rec);
  });

  const children = Array.from(childMap.values())
    .map((child) => {
      child.visits.sort(
        (a, b) =>
          String(a.scheduleDate || '').localeCompare(String(b.scheduleDate || '')) ||
          String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
      );
      child.latest = child.visits[child.visits.length - 1];
      child.first = child.visits[0];
      return child;
    })
    .sort((a, b) => String(b.latest.scheduleDate || '').localeCompare(String(a.latest.scheduleDate || '')));

  container.innerHTML = `
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">REKAM JEJAK BALITA · ${children.length} ANAK</p>
      <p class="text-[11px] text-muted">Klik kartu untuk melihat riwayat kunjungan &amp; perbandingan BB/TB secara kronologis.</p>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${children
        .map((child) => {
          const latest = child.latest;
          const weightDelta =
            child.visits.length > 1 && latest.weightKg != null && child.first.weightKg != null
              ? Number(latest.weightKg) - Number(child.first.weightKg)
              : null;
          return `
            <article class="bg-creamcard border border-hairline rounded-[6px] p-5 space-y-4 flex flex-col justify-between">
              <div class="space-y-1.5">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <h4 class="font-editorial text-2xl text-ink leading-tight">${escapeHtml(child.childName)}</h4>
                    <p class="text-xs text-muted mt-0.5">Ibu/Orang Tua: <span class="font-medium text-ink">${escapeHtml(child.parentName || '-')}</span></p>
                  </div>
                  <span class="px-2.5 py-1 rounded-[3px] bg-sage border border-[#BFC8AE] text-[10px] font-semibold uppercase tracking-wider text-[#2A3022] shrink-0">${child.visits.length} Kunjungan</span>
                </div>
                <p class="text-[11px] text-muted tabular-nums">Kunjungan terakhir ${formatShortDateIndo(latest.scheduleDate)} · ${escapeHtml(formatAgeMonths(latest.childAgeMonths))}</p>
              </div>
              <div class="grid grid-cols-3 gap-2">
                ${renderHistoryMetric('BB TERAKHIR', latest.weightKg, 'kg')}
                ${renderHistoryMetric('TB TERAKHIR', latest.heightCm, 'cm')}
                ${renderHistoryMetric('LK TERAKHIR', latest.headCircumferenceCm, 'cm')}
              </div>
              ${
                weightDelta !== null
                  ? `<p class="text-[11px] text-muted">Perubahan berat badan sejak kunjungan pertama: <span class="font-semibold text-ink tabular-nums">${weightDelta >= 0 ? '+' : ''}${formatMeasurement(weightDelta)} kg</span></p>`
                  : ''
              }
              <div class="flex items-center justify-between gap-2 pt-1">
                <button type="button" onclick="openChildTrackModal('${escapeHtml(latest.id)}')" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">
                  <i data-lucide="line-chart" class="w-3.5 h-3.5"></i>
                  <span>Lihat Rekam Jejak</span>
                </button>
                <span class="text-[11px] text-muted">${latest.waSentStatus ? 'WA terakhir terkirim' : 'WA terakhir belum dikirim'}</span>
              </div>
            </article>`;
        })
        .join('')}
    </div>`;
}

// ==================== REKAP KEHADIRAN & ARSIP ANTREAN (HALAMAN TERPISAH) ====================
function ensureRecapLoaded() {
  if (recapLoaded) return Promise.resolve(recapRecords);
  if (recapLoadPromise) return recapLoadPromise;
  return loadRecapRecords(false);
}

async function loadRecapRecords(force = false) {
  if (!force && recapLoaded) return recapRecords;
  if (!force && recapLoadPromise) return recapLoadPromise;
  if (force) recapLoaded = false;
  const seq = ++recapRequestSeq;

  const request = (async () => {
    try {
      const res = await PosyanduAPI.getAttendanceRecap();
      if (seq !== recapRequestSeq) return recapRecords;
      recapRecords = Array.isArray(res) ? res : res?.records || [];
      recapLoaded = true;
      if (currentRoute === 'admin-recap') renderAdminRecap();
      return recapRecords;
    } catch (err) {
      if (seq === recapRequestSeq && currentRoute === 'admin-recap') {
        const content = document.getElementById('recap-content');
        if (content) {
          content.innerHTML = `
            <div class="bg-red-50 border border-red-200 text-red-700 rounded-[6px] p-6 text-center space-y-1.5">
              <p class="font-editorial text-2xl">Gagal Memuat Rekap Kehadiran</p>
              <p class="text-xs">${escapeHtml(err.message || 'Terjadi kesalahan saat memuat rekap kehadiran.')}</p>
            </div>`;
        }
      }
      throw err;
    } finally {
      if (seq === recapRequestSeq) recapLoadPromise = null;
    }
  })();

  recapLoadPromise = request;
  return request;
}

function renderRecapFilterOptions() {
  const periodSelect = document.getElementById('recap-period-filter');
  const scheduleSelect = document.getElementById('recap-schedule-filter');
  if (!periodSelect || !scheduleSelect) return;

  const periodOf = (rec) => rec.schedulePeriod || String(rec.scheduleDate || '').slice(0, 7);
  const periods = Array.from(new Set(recapRecords.map(periodOf).filter(Boolean))).sort((a, b) =>
    b.localeCompare(a)
  );
  if (recapPeriodFilter !== 'all' && !periods.includes(recapPeriodFilter)) recapPeriodFilter = 'all';

  periodSelect.innerHTML = [
    `<option value="all">Semua Periode (${recapRecords.length})</option>`,
    ...periods.map((period) => {
      const count = recapRecords.filter((rec) => periodOf(rec) === period).length;
      return `<option value="${escapeHtml(period)}">${escapeHtml(formatPeriodLabel(period))} (${count})</option>`;
    })
  ].join('');
  periodSelect.value = recapPeriodFilter;

  const schedules = getAllKnownSchedules().map((sch) => ({
    id: sch.id,
    openDate: sch.openDate,
    isActive: Boolean(sch.isActive)
  }));
  const seenScheduleIds = new Set(schedules.map((sch) => sch.id));
  recapRecords.forEach((rec) => {
    if (rec.scheduleId && !seenScheduleIds.has(rec.scheduleId)) {
      seenScheduleIds.add(rec.scheduleId);
      schedules.push({ id: rec.scheduleId, openDate: rec.scheduleDate, isActive: false });
    }
  });
  const archivedIds = new Set([
    ...(appData.deletedSchedules || []).map((sch) => sch.id),
    ...recapRecords.filter((rec) => rec.scheduleArchived).map((rec) => rec.scheduleId)
  ]);
  const countBySchedule = new Map();
  recapRecords.forEach((rec) => {
    countBySchedule.set(rec.scheduleId, (countBySchedule.get(rec.scheduleId) || 0) + 1);
  });
  schedules.sort(
    (a, b) =>
      String(b.openDate || '').localeCompare(String(a.openDate || '')) ||
      String(a.id).localeCompare(String(b.id))
  );
  if (recapScheduleFilter !== 'all' && !schedules.some((sch) => sch.id === recapScheduleFilter)) {
    recapScheduleFilter = 'all';
  }
  scheduleSelect.innerHTML = [
    '<option value="all">Semua Tanggal Jadwal (Termasuk Arsip)</option>',
    ...schedules.map((sch) => {
      const isArchived = archivedIds.has(sch.id);
      const tag = isArchived ? 'Arsip' : sch.isActive ? 'Aktif' : 'Nonaktif';
      const count = countBySchedule.get(sch.id) || 0;
      return `<option value="${escapeHtml(sch.id)}">${escapeHtml(formatDateIndo(sch.openDate))} — ${tag} (${count})</option>`;
    })
  ].join('');
  scheduleSelect.value = recapScheduleFilter;
}

function setRecapPeriod(value) {
  recapPeriodFilter = value || 'all';
  renderRecapView();
}

function setRecapSchedule(value) {
  recapScheduleFilter = value || 'all';
  renderRecapView();
}

function setRecapStatus(value) {
  recapStatusFilter = value || 'all';
  renderRecapView();
}

function resetRecapFilters() {
  recapPeriodFilter = 'all';
  recapScheduleFilter = 'all';
  recapStatusFilter = 'all';
  renderRecapView();
}

function getRecapBaseRecords() {
  return recapRecords.filter((rec) => {
    const period = rec.schedulePeriod || String(rec.scheduleDate || '').slice(0, 7);
    if (recapPeriodFilter !== 'all' && period !== recapPeriodFilter) return false;
    if (recapScheduleFilter !== 'all' && rec.scheduleId !== recapScheduleFilter) return false;
    return true;
  });
}

function calculateRecapStats(records) {
  return {
    total: records.length,
    hadir: records.filter((rec) => rec.attendanceStatus === 'Hadir').length,
    tidakHadir: records.filter((rec) => rec.attendanceStatus === 'Tidak Hadir').length,
    batal: records.filter((rec) => rec.attendanceStatus === 'Batal').length,
    terdaftar: records.filter((rec) => rec.attendanceStatus === 'Terdaftar').length
  };
}

function updateRecapStats(stats = {}) {
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value ?? 0);
  };
  setText('recap-stat-total', stats.total || 0);
  setText('recap-stat-hadir', stats.hadir || 0);
  setText('recap-stat-noshow', stats.tidakHadir || 0);
  setText('recap-stat-batal', stats.batal || 0);
  const noteEl = document.getElementById('recap-stat-total-note');
  if (noteEl) {
    if (!stats.total) noteEl.textContent = 'Belum ada pendaftar';
    else if (stats.terdaftar) noteEl.textContent = `${stats.terdaftar} masih Terdaftar (belum final)`;
    else noteEl.textContent = 'Seluruh status kehadiran sudah final';
  }
}

function getRecapStatusBadgeClass(status) {
  if (status === 'Hadir') return 'bg-olive text-white';
  if (status === 'Batal') return 'bg-coralbrand/40 text-ink';
  if (status === 'Tidak Hadir') return 'bg-[#F7E7D8] text-[#7A4A1D] border border-[#E7C9AE]';
  return 'bg-sage text-[#2A3022] border border-[#BFC8AE]';
}

function getRecapStatusLabel(status) {
  if (status === 'Tidak Hadir') return 'Tidak Hadir (No-Show)';
  return status || '-';
}

function renderRecapSkeleton() {
  renderRecapFilterOptions();
  updateRecapStats({ total: 0, hadir: 0, tidakHadir: 0, batal: 0, terdaftar: 0 });
  const content = document.getElementById('recap-content');
  if (!content) return;
  content.innerHTML = `
    <div class="bg-creamcard border border-hairline rounded-[6px] p-5 space-y-4" aria-hidden="true">
      <div class="flex items-center gap-3">
        <div class="skeleton w-9 h-9 rounded-[4px]"></div>
        <div class="space-y-2 flex-1">
          <div class="skeleton h-4 w-1/3 rounded"></div>
          <div class="skeleton h-3 w-1/2 rounded"></div>
        </div>
      </div>
      <div class="space-y-2.5">
        <div class="skeleton h-10 rounded-[4px]"></div>
        <div class="skeleton h-10 rounded-[4px]"></div>
        <div class="skeleton h-10 rounded-[4px]"></div>
      </div>
    </div>`;
}

function renderRecapView() {
  renderRecapFilterOptions();
  if (!recapLoaded) {
    renderRecapSkeleton();
    return;
  }

  const baseRecords = getRecapBaseRecords();
  const stats = calculateRecapStats(baseRecords);
  updateRecapStats(stats);
  const setRecapBadge = (count) => {
    const badgeEl = document.getElementById('admin-topbar-badge');
    if (badgeEl && currentRoute === 'admin-recap') {
      badgeEl.textContent = `${count} Pendaftar`;
    }
  };

  const content = document.getElementById('recap-content');
  if (!content) return;

  if (recapRecords.length === 0) {
    setRecapBadge(0);
    content.innerHTML = `
      <div class="bg-creamcard border border-dashed border-hairline rounded-[6px] p-10 text-center space-y-3">
        <span class="inline-flex items-center px-3.5 py-1 rounded-[4px] bg-pillbg text-[10px] font-semibold tracking-[0.14em] uppercase text-muted">BELUM ADA DATA</span>
        <h3 class="font-editorial text-3xl text-ink">Belum Ada Data Kehadiran</h3>
        <p class="text-xs sm:text-sm text-muted max-w-md mx-auto">Rekap akan terisi otomatis setelah warga mendaftar antrean pada jadwal posyandu, termasuk jadwal yang kemudian diarsipkan.</p>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button type="button" onclick="navigate('admin-queues')" class="px-5 py-2.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">
            Buka Manajer Antrean
          </button>
        </div>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  const rows = baseRecords.filter((rec) => {
    if (recapStatusFilter !== 'all' && rec.attendanceStatus !== recapStatusFilter) return false;
    return true;
  });
  setRecapBadge(rows.length);

  if (rows.length === 0) {
    content.innerHTML = `
      <div class="bg-creamcard border border-dashed border-hairline rounded-[6px] p-10 text-center space-y-3">
        <h3 class="font-editorial text-2xl text-ink">Tidak Ada Pendaftar yang Sesuai</h3>
        <p class="text-xs text-muted">Coba ubah filter periode, tanggal jadwal (termasuk arsip), atau status kehadiran.</p>
        <button type="button" onclick="resetRecapFilters()" class="px-4 py-2 rounded-[4px] bg-white border border-hairline hover:border-olive text-ink text-xs font-medium transition-colors">
          Tampilkan Semua Data
        </button>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  const groupsMap = new Map();
  rows.forEach((rec) => {
    const key = rec.scheduleId || rec.scheduleDate || 'unknown';
    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        scheduleId: rec.scheduleId,
        scheduleDate: rec.scheduleDate,
        records: []
      });
    }
    groupsMap.get(key).records.push(rec);
  });
  const groups = Array.from(groupsMap.values()).sort((a, b) =>
    String(b.scheduleDate || '').localeCompare(String(a.scheduleDate || ''))
  );

  content.innerHTML = groups
    .map((group) => {
      const groupRecords = [...group.records].sort((a, b) =>
        String(a.queueNumber || '').localeCompare(String(b.queueNumber || ''))
      );
      const sample = groupRecords[0] || {};
      const isArchived = groupRecords.some((rec) => rec.scheduleArchived);
      const isActiveSchedule = groupRecords.some((rec) => rec.scheduleActive);
      const scheduleTag = isArchived ? 'Arsip' : isActiveSchedule ? 'Aktif' : 'Nonaktif';
      const groupHadir = groupRecords.filter((rec) => rec.attendanceStatus === 'Hadir').length;
      const groupNoShow = groupRecords.filter((rec) => rec.attendanceStatus === 'Tidak Hadir').length;
      const groupBatal = groupRecords.filter((rec) => rec.attendanceStatus === 'Batal').length;
      const groupPending = groupRecords.filter((rec) => rec.attendanceStatus === 'Terdaftar').length;
      const note = isArchived
        ? 'Jadwal diarsipkan · pendaftar yang masih Terdaftar otomatis ditandai Tidak Hadir (No-Show)'
        : 'Jadwal belum diarsipkan · pendaftar berstatus Terdaftar belum dihitung no-show';
      return `
        <section class="bg-creamcard border border-hairline rounded-[6px] overflow-hidden">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-4 bg-sage/40 border-b border-hairline">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-[4px] bg-white border border-[#BFC8AE] text-olive flex items-center justify-center shrink-0">
                <i data-lucide="${isArchived ? 'archive' : 'calendar'}" class="w-4 h-4"></i>
              </span>
              <div class="min-w-0">
                <h3 class="font-editorial text-2xl leading-tight text-ink">${escapeHtml(formatDateIndo(group.scheduleDate))}</h3>
                <p class="text-[11px] text-muted mt-0.5">${escapeHtml(note)}</p>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <span class="px-2.5 py-1 rounded-[3px] text-[10px] font-semibold uppercase tracking-wider ${isArchived ? 'bg-coralbrand/40 text-ink' : 'bg-sage border border-[#BFC8AE] text-[#2A3022]'}">${escapeHtml(scheduleTag)}</span>
              <span class="px-2.5 py-1 rounded-[3px] bg-white border border-hairline text-[10px] font-semibold uppercase tracking-wider text-muted tabular-nums">${groupRecords.length} Pendaftar</span>
            </div>
          </div>
          <div class="px-5 py-2.5 border-b border-hairline bg-white/60 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted tabular-nums">
            <span><strong class="text-ink">${groupHadir}</strong> Hadir</span>
            <span><strong class="text-ink">${groupNoShow}</strong> Tidak Hadir (No-Show)</span>
            <span><strong class="text-ink">${groupBatal}</strong> Dibatalkan</span>
            ${groupPending ? `<span><strong class="text-ink">${groupPending}</strong> masih Terdaftar</span>` : ''}
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr class="border-b border-hairline bg-pillbg text-[10px] uppercase tracking-[0.12em] text-muted">
                  <th class="py-3.5 px-5 font-semibold">Kode Tiket</th>
                  <th class="py-3.5 px-4 font-semibold">Nama Balita</th>
                  <th class="py-3.5 px-4 font-semibold">Nama Ibu</th>
                  <th class="py-3.5 px-4 font-semibold">Sesi</th>
                  <th class="py-3.5 px-4 font-semibold">No. WA</th>
                  <th class="py-3.5 px-5 font-semibold">Status Kehadiran</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-hairline bg-white">
                ${groupRecords
                  .map((rec) => {
                    const status = rec.attendanceStatus;
                    const sessionTime =
                      rec.sessionStartTime && rec.sessionEndTime
                        ? `${rec.sessionStartTime}–${rec.sessionEndTime} WIB`
                        : '';
                    return `
                      <tr class="hover:bg-sage/20 transition-colors">
                        <td class="py-4 px-5 align-top">
                          <span class="inline-block px-2.5 py-1 rounded-[4px] bg-olive text-white font-editorial text-lg leading-none tabular-nums">${escapeHtml(rec.queueNumber || '-')}</span>
                        </td>
                        <td class="py-4 px-4 align-top">
                          <p class="font-semibold text-ink">${escapeHtml(rec.childName || '-')}</p>
                        </td>
                        <td class="py-4 px-4 align-top">
                          <p class="text-xs font-medium text-ink">${escapeHtml(rec.motherName || '-')}</p>
                        </td>
                        <td class="py-4 px-4 align-top">
                          <p class="text-xs font-medium text-ink">${escapeHtml(rec.sessionName || '-')}</p>
                          ${sessionTime ? `<p class="text-[11px] text-muted tabular-nums mt-0.5">${escapeHtml(sessionTime)}</p>` : ''}
                        </td>
                        <td class="py-4 px-4 align-top">
                          <p class="text-xs tabular-nums text-ink">${escapeHtml(rec.whatsappNumber || '-')}</p>
                        </td>
                        <td class="py-4 px-5 align-top">
                          <span class="inline-block px-2.5 py-1 rounded-[3px] text-[11px] font-semibold ${getRecapStatusBadgeClass(status)}">${escapeHtml(getRecapStatusLabel(status))}</span>
                          ${
                            status === 'Batal' && rec.cancellationReason
                              ? `<p class="text-[10px] text-muted mt-1">Alasan: ${escapeHtml(rec.cancellationReason)}</p>`
                              : ''
                          }
                        </td>
                      </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>`;
    })
    .join('');

  if (window.lucide) lucide.createIcons();
}

function renderAdminHistory() {
  syncAdminChrome('admin-history');
  renderHistoryExamsTab();
  if (window.lucide) lucide.createIcons();
}

function renderAdminRecap() {
  syncAdminChrome('admin-recap');
  if (!recapLoaded) {
    renderRecapSkeleton();
    if (!recapLoadPromise) ensureRecapLoaded().catch(() => {});
  } else {
    renderRecapView();
  }
  if (window.lucide) lucide.createIcons();
}

function renderHistoryExamsTab() {
  const content = document.getElementById('history-content');
  if (!content) return;

  if (!historyLoaded) {
    renderHistoryPeriodOptions([]);
    updateHistoryStats([]);
    content.innerHTML = Array.from({ length: 3 })
      .map(
        () => `
        <div class="bg-creamcard border border-hairline rounded-[6px] p-5 space-y-4" aria-hidden="true">
          <div class="flex items-center gap-3">
            <div class="skeleton w-9 h-9 rounded-[4px]"></div>
            <div class="space-y-2 flex-1">
              <div class="skeleton h-4 w-1/2 rounded"></div>
              <div class="skeleton h-3 w-2/3 rounded"></div>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div class="skeleton h-16 rounded-[4px]"></div>
            <div class="skeleton h-16 rounded-[4px]"></div>
            <div class="skeleton h-16 rounded-[4px]"></div>
          </div>
        </div>`
      )
      .join('');
    if (!historyLoadPromise) ensureHistoryLoaded().catch(() => {});
    if (window.lucide) lucide.createIcons();
    return;
  }

  const query = (document.getElementById('history-search-input')?.value || '').trim().toLowerCase();
  const serviceFilter = document.getElementById('history-service-filter')?.value || 'all';
  const waFilter = document.getElementById('history-wa-filter')?.value || 'all';

  const periods = Array.from(
    new Set(
      historyRecords
        .map((r) => String(r.scheduleDate || '').slice(0, 7))
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  if (historyPeriodFilter !== 'all' && !periods.includes(historyPeriodFilter)) {
    historyPeriodFilter = 'all';
  }

  const filtered = historyRecords.filter((rec) => {
    const period = String(rec.scheduleDate || '').slice(0, 7);
    if (historyPeriodFilter !== 'all' && period !== historyPeriodFilter) return false;
    if (serviceFilter !== 'all' && rec.serviceType !== serviceFilter) return false;
    if (waFilter === 'sent' && !rec.waSentStatus) return false;
    if (waFilter === 'pending' && rec.waSentStatus) return false;
    if (query) {
      const haystack = `${rec.childName || ''} ${rec.parentName || ''}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  renderHistoryPeriodOptions(periods);
  updateHistoryStats(filtered);

  if (historyRecords.length === 0) {
    content.innerHTML = `
      <div class="bg-creamcard border border-dashed border-hairline rounded-[6px] p-10 text-center space-y-3">
        <span class="inline-flex items-center px-3.5 py-1 rounded-[4px] bg-pillbg text-[10px] font-semibold tracking-[0.14em] uppercase text-muted">BELUM ADA RIWAYAT</span>
        <h3 class="font-editorial text-3xl text-ink">Belum Ada Catatan Pemeriksaan</h3>
        <p class="text-xs sm:text-sm text-muted max-w-md mx-auto">Catat hasil pemeriksaan balita langsung dari Manajer Antrean saat pasien hadir untuk mulai membangun riwayat bulanan Posyandu.</p>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button type="button" onclick="navigate('admin-queues')" class="px-5 py-2.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">
            Buka Manajer Antrean
          </button>
        </div>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  if (filtered.length === 0) {
    content.innerHTML = `
      <div class="bg-creamcard border border-dashed border-hairline rounded-[6px] p-10 text-center space-y-2">
        <h3 class="font-editorial text-2xl text-ink">Tidak Ada Catatan yang Sesuai</h3>
        <p class="text-xs text-muted">Coba ubah kata kunci pencarian, jenis layanan, status WA, atau filter periode posyandu.</p>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  renderHistoryMonthlyMode(filtered);

  if (window.lucide) lucide.createIcons();
}

function openChildTrackModal(historyId) {
  const rec = getHistoryRecord(historyId);
  if (!rec) return;
  const key = getChildHistoryKey(rec);
  currentChildTrackKey = key;

  const visits = historyRecords
    .filter((item) => getChildHistoryKey(item) === key)
    .sort(
      (a, b) =>
        String(a.scheduleDate || '').localeCompare(String(b.scheduleDate || '')) ||
        String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
    );
  if (visits.length === 0) return;

  document.getElementById('child-track-title').textContent = rec.childName;
  document.getElementById('child-track-meta').textContent = `Ibu/Orang Tua: ${rec.parentName || '-'} · WA ${rec.whatsappNumber || '-'} · ${visits.length} kunjungan · ${formatShortDateIndo(visits[0].scheduleDate)} s.d. ${formatShortDateIndo(visits[visits.length - 1].scheduleDate)}`;

  const deltaBadge = (curr, prev, unit) => {
    if (curr === null || curr === undefined || prev === null || prev === undefined) return '';
    const diff = Number(curr) - Number(prev);
    if (!Number.isFinite(diff)) return '';
    const sign = diff > 0 ? '+' : '';
    const color = diff > 0 ? 'text-olive' : diff < 0 ? 'text-[#8A5A2B]' : 'text-muted';
    return `<span class="text-[10px] font-semibold tabular-nums ${color}">${diff === 0 ? 'tetap' : `${sign}${formatMeasurement(diff)} ${unit}`}</span>`;
  };

  const content = document.getElementById('child-track-content');
  content.innerHTML = visits
    .map((v, idx) => {
      const prev = idx > 0 ? visits[idx - 1] : null;
      const sent = Boolean(v.waSentStatus);
      const waBadgeClass = sent
        ? 'bg-sage text-[#2A3022] border border-[#BFC8AE]'
        : 'bg-[#F7E7D8] text-[#7A4A1D] border border-[#E7C9AE]';
      return `
        <div class="bg-white border border-hairline rounded-[6px] p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">KUNJUNGAN ${idx + 1}${idx === 0 ? ' · PERTAMA' : ''}</p>
              <h4 class="font-editorial text-2xl text-ink leading-tight mt-0.5">${escapeHtml(formatDateIndo(v.scheduleDate))}</h4>
              <p class="text-xs text-muted mt-0.5">Usia ${escapeHtml(formatAgeMonths(v.childAgeMonths))} · ${escapeHtml(v.serviceType || 'Layanan Posyandu')}</p>
            </div>
            <span class="px-2.5 py-0.5 rounded-[3px] text-[10px] font-semibold uppercase tracking-wider self-start ${waBadgeClass}">${sent ? 'Terkirim WA' : 'Belum Dikirim'}</span>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div class="bg-creamcard border border-hairline rounded-[4px] px-3 py-2.5">
              <p class="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">BERAT BADAN</p>
              <p class="font-editorial text-xl text-ink leading-none mt-1.5 tabular-nums">${v.weightKg != null ? `${escapeHtml(formatMeasurement(v.weightKg))} <span class="text-[10px] font-sans text-muted">kg</span>` : '<span class="text-muted/60">—</span>'}</p>
              <div class="mt-1.5 min-h-[14px]">${prev ? deltaBadge(v.weightKg, prev.weightKg, 'kg') : ''}</div>
            </div>
            <div class="bg-creamcard border border-hairline rounded-[4px] px-3 py-2.5">
              <p class="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">TINGGI BADAN</p>
              <p class="font-editorial text-xl text-ink leading-none mt-1.5 tabular-nums">${v.heightCm != null ? `${escapeHtml(formatMeasurement(v.heightCm))} <span class="text-[10px] font-sans text-muted">cm</span>` : '<span class="text-muted/60">—</span>'}</p>
              <div class="mt-1.5 min-h-[14px]">${prev ? deltaBadge(v.heightCm, prev.heightCm, 'cm') : ''}</div>
            </div>
            <div class="bg-creamcard border border-hairline rounded-[4px] px-3 py-2.5">
              <p class="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">LINGKAR KEPALA</p>
              <p class="font-editorial text-xl text-ink leading-none mt-1.5 tabular-nums">${v.headCircumferenceCm != null ? `${escapeHtml(formatMeasurement(v.headCircumferenceCm))} <span class="text-[10px] font-sans text-muted">cm</span>` : '<span class="text-muted/60">—</span>'}</p>
              <div class="mt-1.5 min-h-[14px]">${prev ? deltaBadge(v.headCircumferenceCm, prev.headCircumferenceCm, 'cm') : ''}</div>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div class="bg-creamcard border border-hairline rounded-[4px] px-3.5 py-2.5">
              <p class="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">IMUNISASI / VITAMIN</p>
              <p class="text-xs text-ink mt-1 leading-relaxed">${escapeHtml(v.immunizationGiven || '—')}</p>
            </div>
            <div class="bg-creamcard border border-hairline rounded-[4px] px-3.5 py-2.5">
              <p class="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">CATATAN KESEHATAN</p>
              <p class="text-xs text-ink mt-1 leading-relaxed">${escapeHtml(v.healthNotes || '—')}</p>
            </div>
          </div>
        </div>`;
    })
    .join('');

  document.getElementById('modal-child-track').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function closeChildTrackModal() {
  document.getElementById('modal-child-track').classList.add('hidden');
  currentChildTrackKey = null;
}

function fillExamForm(data) {
  const setVal = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.value = value ?? '';
  };
  setVal('exam-booking-id', data.bookingId || '');
  setVal('exam-history-id', data.historyId || '');
  setVal('exam-schedule-id', data.scheduleId || '');
  setVal('exam-queue-id', data.queueId || '');
  setVal('exam-date', data.scheduleDate || getTodayIsoDate());
  setVal('exam-child-name', data.childName || '');
  setVal('exam-age-months', data.childAgeMonths ?? '');
  setVal('exam-parent-name', data.parentName || '');
  setVal('exam-wa-number', data.whatsappNumber || '');
  setVal('exam-service-type', data.serviceType || 'Penimbangan & Gizi');
  setVal('exam-weight', data.weightKg ?? '');
  setVal('exam-height', data.heightCm ?? '');
  setVal('exam-head', data.headCircumferenceCm ?? '');
  setVal('exam-immunization', data.immunizationGiven || '');
  setVal('exam-notes', data.healthNotes || '');
}

function openExamModal(bookingId) {
  const b = appData.bookings.find((item) => item.id === bookingId);
  if (!b) {
    showToast('Data antrean tidak ditemukan.');
    return;
  }
  const schedule = getAllKnownSchedules().find((s) => s.id === b.scheduleId);
  const existing = historyRecords.find((h) => h.queueId === bookingId) || null;
  const scheduleDate = existing?.scheduleDate || schedule?.openDate || getTodayIsoDate();
  const ageMonths =
    existing?.childAgeMonths ?? calculateMonthsBetween(b.childBirthDate, scheduleDate);

  fillExamForm({
    bookingId: b.id,
    historyId: existing?.id || '',
    scheduleId: b.scheduleId || '',
    queueId: b.id,
    scheduleDate,
    childName: existing?.childName || b.childName,
    childAgeMonths: ageMonths,
    parentName: existing?.parentName || b.motherName,
    whatsappNumber: existing?.whatsappNumber || b.whatsappNumber,
    serviceType: existing?.serviceType || b.serviceType || 'Penimbangan & Gizi',
    weightKg: existing?.weightKg,
    heightCm: existing?.heightCm,
    headCircumferenceCm: existing?.headCircumferenceCm,
    immunizationGiven: existing?.immunizationGiven || '',
    healthNotes: existing?.healthNotes || b.examinationNotes || ''
  });

  document.getElementById('exam-modal-kicker').textContent = existing
    ? 'Edit Hasil Pemeriksaan'
    : 'Input Hasil Pemeriksaan';
  document.getElementById('exam-modal-child').textContent = `${b.queueNumber} · ${b.childName}`;
  document.getElementById('exam-modal-subtitle').textContent = `Antrean ${b.queueNumber} · ${b.serviceType}${b.status === 'Hadir' ? ' · Hadir' : ` · ${b.status}`}`;
  document.getElementById('modal-exam-note').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function openHistoryEditModal(historyId) {
  const rec = getHistoryRecord(historyId);
  if (!rec) return;
  fillExamForm({
    bookingId: '',
    historyId: rec.id,
    scheduleId: rec.scheduleId || '',
    queueId: rec.queueId || '',
    scheduleDate: rec.scheduleDate,
    childName: rec.childName,
    childAgeMonths: rec.childAgeMonths,
    parentName: rec.parentName,
    whatsappNumber: rec.whatsappNumber,
    serviceType: rec.serviceType || 'Penimbangan & Gizi',
    weightKg: rec.weightKg,
    heightCm: rec.heightCm,
    headCircumferenceCm: rec.headCircumferenceCm,
    immunizationGiven: rec.immunizationGiven || '',
    healthNotes: rec.healthNotes || ''
  });
  document.getElementById('exam-modal-kicker').textContent = 'Edit Hasil Pemeriksaan';
  document.getElementById('exam-modal-child').textContent = rec.childName;
  document.getElementById('exam-modal-subtitle').textContent = `Catatan posyandu ${formatShortDateIndo(rec.scheduleDate)}`;
  document.getElementById('modal-exam-note').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function openManualExamModal() {
  fillExamForm({
    bookingId: '',
    historyId: '',
    scheduleId: '',
    queueId: '',
    scheduleDate: getTodayIsoDate(),
    childName: '',
    childAgeMonths: '',
    parentName: '',
    whatsappNumber: '',
    serviceType: 'Penimbangan & Gizi',
    weightKg: '',
    heightCm: '',
    headCircumferenceCm: '',
    immunizationGiven: '',
    healthNotes: ''
  });
  document.getElementById('exam-modal-kicker').textContent = 'Catat Hasil Pemeriksaan';
  document.getElementById('exam-modal-child').textContent = 'Hasil Pemeriksaan Baru';
  document.getElementById('exam-modal-subtitle').textContent = 'Lengkapi data balita dan hasil pemeriksaan posyandu.';
  document.getElementById('modal-exam-note').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
  setTimeout(() => document.getElementById('exam-child-name')?.focus(), 80);
}

function closeExamModal() {
  document.getElementById('modal-exam-note')?.classList.add('hidden');
}

async function handleSaveExamNote(event) {
  event.preventDefault();
  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const numOrNull = (id) => {
    const raw = val(id);
    return raw === '' ? null : Number(raw);
  };

  const historyId = val('exam-history-id');
  const bookingId = val('exam-booking-id');
  const queueId = bookingId || val('exam-queue-id');
  const scheduleId = val('exam-schedule-id');
  const scheduleDate = val('exam-date');
  const childName = val('exam-child-name');
  const parentName = val('exam-parent-name');
  const whatsappNumber = val('exam-wa-number');
  const serviceType = val('exam-service-type');
  const ageRaw = val('exam-age-months');

  if (!scheduleDate) return showToast('Tanggal posyandu wajib diisi.');
  if (childName.length < 2) return showToast('Nama anak minimal 2 karakter.');
  if (parentName.length < 2) return showToast('Nama orang tua/wali minimal 2 karakter.');
  if (!/^(08|628|\+628)[0-9]{7,13}$/.test(whatsappNumber.replace(/[\s-]/g, ''))) {
    return showToast('Format nomor WhatsApp tidak valid (gunakan 08... atau 628...).');
  }

  const payload = {
    queueId: queueId || null,
    scheduleId: scheduleId || null,
    scheduleDate,
    childName,
    childAgeMonths: ageRaw === '' ? 0 : Math.max(0, Math.round(Number(ageRaw) || 0)),
    parentName,
    whatsappNumber,
    serviceType,
    weightKg: numOrNull('exam-weight'),
    heightCm: numOrNull('exam-height'),
    headCircumferenceCm: numOrNull('exam-head'),
    immunizationGiven: val('exam-immunization'),
    healthNotes: val('exam-notes')
  };

  try {
    setLoading(true, historyId ? 'Memperbarui hasil pemeriksaan...' : 'Menyimpan hasil pemeriksaan...');
    if (historyId) {
      await PosyanduAPI.updateHistory(historyId, payload);
    } else {
      await PosyanduAPI.createHistory(payload);
    }

    if (bookingId) {
      const booking = appData.bookings.find((b) => b.id === bookingId);
      if (booking && booking.status === 'Terdaftar') {
        await PosyanduAPI.updateBookingStatus(bookingId, 'Hadir');
      }
    }

    await refreshAppData(false);
    await loadHistoryRecords(true);
    closeExamModal();
    showToast('Hasil pemeriksaan berhasil disimpan ke Riwayat.');
    if (currentRoute === 'admin-dashboard') renderAdminDashboard();
    if (currentRoute === 'admin-queues') renderAdminQueues();
    if (currentRoute === 'admin-history') renderAdminHistory();
  } catch (err) {
    showToast(err.errors?.length ? err.errors[0] : err.message);
  } finally {
    setLoading(false);
  }
}

// ==================== ADMIN SCHEDULES & SESSIONS (CRUD + SOFT DELETE) ====================
function setScheduleTab(mode) {
  scheduleTabMode = mode;
  const tabActive = document.getElementById('tab-sch-active');
  const tabTrash = document.getElementById('tab-sch-trash');
  if (tabActive && tabTrash) {
    tabActive.className = mode === 'active'
      ? 'px-4 py-2 rounded-[3px] bg-olive text-white font-medium transition-colors'
      : 'px-4 py-2 rounded-[3px] text-muted hover:text-ink font-medium transition-colors';
    tabTrash.className = mode === 'trash'
      ? 'px-4 py-2 rounded-[3px] bg-olive text-white font-medium transition-colors'
      : 'px-4 py-2 rounded-[3px] text-muted hover:text-ink font-medium transition-colors';
  }
  renderAdminSchedules();
}

function renderAdminSchedules() {
  syncAdminChrome('admin-schedules');
  const container = document.getElementById('schedules-list-container');

  if (scheduleTabMode === 'trash') {
    if (appData.deletedSchedules.length === 0) {
      container.innerHTML = `
        <div class="bg-creamcard border border-hairline rounded-[6px] p-10 text-center space-y-2">
          <p class="font-editorial text-2xl text-ink">Arsip Jadwal Kosong</p>
          <p class="text-xs text-muted">Belum ada jadwal yang diarsipkan atau melewati tanggal pelaksanaan.</p>
        </div>`;
      return;
    }

    container.innerHTML = appData.deletedSchedules
      .map(
        (sch) => `
        <div class="bg-creamcard border border-dashed border-hairline rounded-[6px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1">
            <span class="px-2.5 py-0.5 rounded-[3px] bg-coralbrand/40 text-ink text-[10px] font-semibold uppercase tracking-wider">ARSIP JADWAL KOSONG</span>
            <h2 class="font-editorial text-2xl text-ink">${formatDateIndo(sch.openDate)}</h2>
            <p class="text-xs text-muted tabular-nums">${escapeHtml(sch.startTime)} – ${escapeHtml(sch.endTime)} WIB · Diarsipkan ${sch.deletedAt ? new Date(sch.deletedAt).toLocaleString('id-ID') : '-'}</p>
          </div>
          <button type="button" onclick="restoreSchedule('${escapeHtml(sch.id)}')" class="px-4 py-2.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors shrink-0">
            Pulihkan Jadwal
          </button>
        </div>`
      )
      .join('');
    return;
  }

  if (appData.schedules.length === 0) {
    container.innerHTML = `
      <div class="bg-creamcard border border-hairline rounded-[6px] p-10 text-center space-y-4">
        <span class="inline-flex items-center px-3.5 py-1 rounded-[4px] bg-pillbg text-[10px] font-semibold tracking-[0.14em] uppercase text-muted">KOSONG</span>
        <h2 class="font-editorial text-3xl text-ink">Belum Ada Jadwal Buka Posyandu</h2>
        <p class="text-xs sm:text-sm text-muted max-w-md mx-auto">Mulai dengan menambahkan jadwal buka beserta sesi jam kedatangan agar warga dapat mendaftar antrean online.</p>
        <button type="button" onclick="openScheduleModal()" class="inline-flex items-center gap-2 px-6 py-2.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">
          + Buat Jadwal Pertama
        </button>
      </div>`;
    return;
  }

  container.innerHTML = appData.schedules
    .map((sch) => {
      return `
        <div class="${sch.isActive ? 'bg-sage border border-[#BFC8AE]' : 'bg-creamcard border border-hairline'} rounded-[6px] p-6 space-y-5">
          <div class="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div class="space-y-1.5">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-3 py-1 rounded-[3px] text-[10px] font-semibold tracking-[0.12em] uppercase ${sch.isActive ? 'bg-olive text-white' : 'bg-white border border-hairline text-muted'}">
                  ${sch.isActive ? 'SEDANG AKTIF' : 'NONAKTIF'}
                </span>
                <span class="text-xs text-[#434A39] tabular-nums">${escapeHtml(sch.startTime)} – ${escapeHtml(sch.endTime)} WIB</span>
              </div>
              <h2 class="font-editorial text-3xl font-normal text-ink">${formatDateIndo(sch.openDate)}</h2>
              <p class="text-xs sm:text-sm text-[#434A39]">${escapeHtml(sch.notes || 'Tidak ada keterangan tambahan.')}</p>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onclick="toggleScheduleActive('${escapeHtml(sch.id)}')" class="px-3.5 py-2 rounded-[4px] bg-white border border-hairline hover:border-olive text-xs font-medium text-ink transition-colors">
                ${sch.isActive ? 'Nonaktifkan' : 'Jadikan Aktif'}
              </button>
              <button type="button" onclick="openScheduleModal('${escapeHtml(sch.id)}')" class="px-3.5 py-2 rounded-[4px] bg-white border border-hairline hover:border-olive text-xs font-medium text-ink transition-colors">
                Edit Sesi
              </button>
              <button type="button" onclick="confirmDeleteSchedule('${escapeHtml(sch.id)}')" class="px-3.5 py-2 rounded-[4px] bg-coralbrand/40 hover:bg-coralbrand/60 text-xs font-semibold text-ink transition-colors">
                Arsipkan
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-4 border-t ${sch.isActive ? 'border-[#BFC8AE]' : 'border-hairline'}">
            ${(sch.sessions || [])
              .map((ses) => {
                const booked = getSessionActiveCount(sch.id, ses.id);
                return `
                  <div class="p-3.5 rounded-[4px] bg-white/90 border border-hairline flex items-center justify-between">
                    <div>
                      <p class="text-xs font-semibold text-ink">${escapeHtml(ses.name)}</p>
                      <p class="text-[11px] text-muted tabular-nums">${escapeHtml(ses.startTime)} – ${escapeHtml(ses.endTime)} WIB</p>
                    </div>
                    <span class="px-2.5 py-1 rounded-[3px] bg-pillbg border border-hairline text-olive text-xs font-semibold tabular-nums">${booked}/${ses.maxQuota}</span>
                  </div>`;
              })
              .join('')}
          </div>
        </div>`;
    })
    .join('');
}

function openScheduleModal(editId = null) {
  const sch = editId ? appData.schedules.find((s) => s.id === editId) : null;
  document.getElementById('schedule-modal-title').textContent = sch ? 'Edit Jadwal & Sesi' : 'Tambah Jadwal & Sesi Baru';
  document.getElementById('sch-edit-id').value = sch ? sch.id : '';
  document.getElementById('sch-date').value = sch ? sch.openDate : '';
  document.getElementById('sch-start').value = sch ? sch.startTime : '08:00';
  document.getElementById('sch-end').value = sch ? sch.endTime : '11:30';
  document.getElementById('sch-notes').value = sch ? sch.notes : '';
  document.getElementById('sch-active').checked = sch ? sch.isActive : true;

  const rowsEl = document.getElementById('sch-sessions-rows');
  rowsEl.innerHTML = '';
  const sessionsToRender = sch
    ? sch.sessions
    : [
        { name: 'Sesi 1 (Pagi)', startTime: '08:00', endTime: '09:00', maxQuota: 15 },
        { name: 'Sesi 2 (Siang)', startTime: '09:00', endTime: '10:30', maxQuota: 15 }
      ];
  sessionsToRender.forEach((s) => addSessionFormRow(s));

  document.getElementById('modal-schedule').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function addSessionFormRow(data = {}) {
  const rowsEl = document.getElementById('sch-sessions-rows');
  const idx = rowsEl.children.length + 1;
  const div = document.createElement('div');
  div.className = 'session-form-row grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-[4px] border border-hairline';
  div.innerHTML = `
    <input type="hidden" class="ses-id" value="${escapeHtml(data.id || '')}" />
    <input type="text" required placeholder="Nama Sesi" value="${escapeHtml(data.name || `Sesi ${idx}`)}" class="ses-name col-span-12 sm:col-span-4 px-3 py-2 rounded-[4px] bg-canvas border border-hairline text-xs text-ink focus:border-olive" />
    <input type="time" required value="${escapeHtml(data.startTime || '08:00')}" class="ses-start col-span-4 sm:col-span-3 px-2.5 py-2 rounded-[4px] bg-canvas border border-hairline text-xs tabular-nums text-ink focus:border-olive" />
    <input type="time" required value="${escapeHtml(data.endTime || '09:00')}" class="ses-end col-span-4 sm:col-span-3 px-2.5 py-2 rounded-[4px] bg-canvas border border-hairline text-xs tabular-nums text-ink focus:border-olive" />
    <input type="number" required min="1" max="100" value="${Number(data.maxQuota) || 15}" title="Kuota Maksimal" class="ses-quota col-span-3 sm:col-span-1 px-2 py-2 rounded-[4px] bg-canvas border border-hairline text-xs text-center tabular-nums text-ink focus:border-olive" />
    <button type="button" onclick="this.closest('.session-form-row').remove()" class="col-span-1 w-8 h-8 rounded-[4px] hover:bg-coralbrand/30 flex items-center justify-center text-ink" title="Hapus sesi">
      <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
    </button>`;
  rowsEl.appendChild(div);
  if (window.lucide) lucide.createIcons();
}

function closeScheduleModal() {
  document.getElementById('modal-schedule').classList.add('hidden');
}

async function handleSaveSchedule(event) {
  event.preventDefault();
  const editId = document.getElementById('sch-edit-id').value;
  const prefixes = ['A', 'B', 'C', 'D', 'E', 'F'];
  const sessionRows = Array.from(document.querySelectorAll('.session-form-row'));

  const payload = {
    openDate: document.getElementById('sch-date').value,
    startTime: document.getElementById('sch-start').value,
    endTime: document.getElementById('sch-end').value,
    notes: document.getElementById('sch-notes').value.trim(),
    isActive: document.getElementById('sch-active').checked,
    sessions: sessionRows.map((row, idx) => ({
      id: row.querySelector('.ses-id').value || `ses-${Date.now()}-${idx}`,
      prefix: prefixes[idx] || `S${idx + 1}`,
      name: row.querySelector('.ses-name').value.trim(),
      startTime: row.querySelector('.ses-start').value,
      endTime: row.querySelector('.ses-end').value,
      maxQuota: Math.max(1, parseInt(row.querySelector('.ses-quota').value, 10) || 10)
    }))
  };

  const clientErrors = PosyanduAPI.validate.schedule(payload);
  if (clientErrors.length > 0) {
    showToast(clientErrors[0]);
    return;
  }

  try {
    setLoading(true, 'Menyimpan jadwal & sesi...');
    if (editId) {
      await PosyanduAPI.updateSchedule(editId, payload);
    } else {
      await PosyanduAPI.createSchedule(payload);
    }
    await refreshAppData(false);
    closeScheduleModal();
    showToast('Jadwal & kuota sesi berhasil disimpan.');
    renderAdminSchedules();
    if (currentRoute === 'admin-dashboard') renderAdminDashboard();
  } catch (err) {
    showToast(err.errors?.length ? err.errors[0] : err.message);
  } finally {
    setLoading(false);
  }
}

async function toggleScheduleActive(scheduleId) {
  try {
    setLoading(true, 'Mengubah status jadwal...');
    const res = await PosyanduAPI.toggleScheduleActive(scheduleId);
    await refreshAppData(false);
    showToast(res.isActive ? 'Jadwal diaktifkan dan langsung tampil di Portal Warga.' : 'Jadwal dinonaktifkan.');
    renderAdminSchedules();
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
}

function confirmDeleteSchedule(scheduleId) {
  openConfirmModal(
    'Arsipkan Jadwal ke Arsip Jadwal Kosong?',
    'Jadwal akan dipindahkan ke Arsip Jadwal Kosong dan antreannya tidak lagi tampil di Manajer Antrean. Catatan Riwayat Pemeriksaan tetap aman tersimpan.',
    async () => {
      try {
        setLoading(true, 'Mengarsipkan jadwal...');
        await PosyanduAPI.softDeleteSchedule(scheduleId);
        await refreshAppData(false);
        showToast('Jadwal berhasil dipindahkan ke Arsip Jadwal Kosong.');
        renderAdminSchedules();
      } catch (err) {
        showToast(err.message);
      } finally {
        setLoading(false);
      }
    }
  );
}

async function restoreSchedule(scheduleId) {
  try {
    setLoading(true, 'Memulihkan jadwal...');
    await PosyanduAPI.restoreSchedule(scheduleId);
    await refreshAppData(false);
    showToast('Jadwal berhasil dipulihkan dari Arsip.');
    renderAdminSchedules();
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
}

// ==================== ADMIN PROFILE MANAGEMENT (GALERI / FILE UPLOAD) ====================
function setOfficerPhotoUI(role, photoSrc, statusText = null) {
  const isHead = role === 'headCadre';
  const hiddenEl = document.getElementById(isHead ? 'prf-head-cadre-photo' : 'prf-midwife-photo');
  const previewEl = document.getElementById(isHead ? 'prf-head-cadre-preview' : 'prf-midwife-preview');
  const statusEl = document.getElementById(isHead ? 'prf-head-cadre-photo-status' : 'prf-midwife-photo-status');

  const finalSrc = resolveOfficerPhoto(role, photoSrc);
  if (hiddenEl) hiddenEl.value = finalSrc;
  if (previewEl) previewEl.src = finalSrc;

  if (statusEl) {
    if (statusText) {
      statusEl.textContent = statusText;
    } else if (finalSrc.startsWith('data:image/')) {
      statusEl.textContent = 'Menggunakan foto dari galeri / perangkat';
    } else {
      statusEl.textContent = 'JPG/PNG/WebP dari HP atau laptop (maks. 10 MB)';
    }
  }
}

function compressImageToDataUrl(file, maxWidth = 900, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar dari perangkat.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File yang dipilih bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleOfficerPhotoUpload(event, role) {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('File harus berupa gambar (JPG, PNG, atau WebP).');
    event.target.value = '';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showToast('Ukuran gambar terlalu besar (maksimal 10 MB).');
    event.target.value = '';
    return;
  }

  try {
    const compressedDataUrl = await compressImageToDataUrl(file);
    const kb = Math.round((compressedDataUrl.length * 3) / 4 / 1024);
    setOfficerPhotoUI(role, compressedDataUrl, `Siap disimpan: ${file.name} (${kb} KB)`);
    showToast('Foto dimuat! Klik "Simpan Perubahan Profil" untuk menerapkan.');
  } catch (err) {
    showToast(err.message || 'Gagal memproses gambar.');
  } finally {
    event.target.value = '';
  }
}

function resetOfficerPhoto(role) {
  setOfficerPhotoUI(role, DEFAULT_OFFICER_PHOTOS[role], 'Dikembalikan ke foto default');
  showToast('Foto di-reset. Klik "Simpan Perubahan Profil" untuk menyimpan.');
}

function renderAdminProfileForm() {
  const p = appData.profile || {};
  document.getElementById('prf-name').value = p.name || '';
  document.getElementById('prf-desc').value = p.shortDescription || '';
  document.getElementById('prf-vision').value = p.vision || '';
  document.getElementById('prf-missions').value = (p.missions || []).join('\n');
  document.getElementById('prf-head-cadre').value = p.headCadreName || '';
  document.getElementById('prf-midwife').value = p.midwifeName || '';
  setOfficerPhotoUI('headCadre', p.headCadrePhoto || DEFAULT_OFFICER_PHOTOS.headCadre);
  setOfficerPhotoUI('midwife', p.midwifePhoto || DEFAULT_OFFICER_PHOTOS.midwife);
  document.getElementById('prf-wa').value = p.whatsappNumber || '';
  document.getElementById('prf-hours').value = p.serviceHours || '';
  document.getElementById('prf-address').value = p.address || '';
  document.getElementById('prf-gmaps-link').value = p.gmapsLink || '';
  document.getElementById('prf-gmaps-embed').value = p.gmapsEmbedUrl || '';

  const rows = document.getElementById('prf-cadre-rows');
  rows.innerHTML = '';
  (p.cadreMembers || []).forEach((c) => addCadreRow(c));
  if (window.lucide) lucide.createIcons();
}

function addCadreRow(member = {}) {
  const rows = document.getElementById('prf-cadre-rows');
  const div = document.createElement('div');
  div.className = 'cadre-form-row grid grid-cols-12 gap-2 items-center';
  div.innerHTML = `
    <input type="text" required placeholder="Nama Kader" value="${escapeHtml(member.name || '')}" class="cadre-name col-span-5 px-3.5 py-2 rounded-[4px] bg-white border border-hairline text-xs sm:text-sm text-ink focus:border-olive" />
    <input type="text" required placeholder="Peran / Meja Tugas" value="${escapeHtml(member.role || '')}" class="cadre-role col-span-6 px-3.5 py-2 rounded-[4px] bg-white border border-hairline text-xs sm:text-sm text-ink focus:border-olive" />
    <button type="button" onclick="this.closest('.cadre-form-row').remove()" class="col-span-1 w-9 h-9 rounded-[4px] hover:bg-coralbrand/30 flex items-center justify-center text-ink" title="Hapus kader">
      <i data-lucide="trash-2" class="w-4 h-4"></i>
    </button>`;
  rows.appendChild(div);
  if (window.lucide) lucide.createIcons();
}

async function handleSaveProfile(event) {
  event.preventDefault();
  const payload = {
    name: document.getElementById('prf-name').value.trim(),
    shortDescription: document.getElementById('prf-desc').value.trim(),
    vision: document.getElementById('prf-vision').value.trim(),
    missions: document
      .getElementById('prf-missions')
      .value.split('\n')
      .map((m) => m.trim())
      .filter(Boolean),
    headCadreName: document.getElementById('prf-head-cadre').value.trim(),
    headCadrePhoto: document.getElementById('prf-head-cadre-photo').value.trim() || DEFAULT_OFFICER_PHOTOS.headCadre,
    midwifeName: document.getElementById('prf-midwife').value.trim(),
    midwifePhoto: document.getElementById('prf-midwife-photo').value.trim() || DEFAULT_OFFICER_PHOTOS.midwife,
    cadreMembers: Array.from(document.querySelectorAll('.cadre-form-row')).map((row) => ({
      name: row.querySelector('.cadre-name').value.trim(),
      role: row.querySelector('.cadre-role').value.trim()
    })),
    whatsappNumber: document.getElementById('prf-wa').value.trim(),
    serviceHours: document.getElementById('prf-hours').value.trim(),
    address: document.getElementById('prf-address').value.trim(),
    gmapsLink: document.getElementById('prf-gmaps-link').value.trim(),
    gmapsEmbedUrl: document.getElementById('prf-gmaps-embed').value.trim()
  };

  try {
    setLoading(true, 'Menyimpan profil Posyandu...');
    await PosyanduAPI.updateProfile(payload);
    await refreshAppData(false);
    syncBrandInfo();
    showToast('Profil & foto pengurus berhasil diperbarui di Portal Warga.');
  } catch (err) {
    showToast(err.errors?.length ? err.errors[0] : err.message);
  } finally {
    setLoading(false);
  }
}

// ==================== CONFIRM MODAL & TOAST UTILITIES ====================
function openConfirmModal(title, message, onConfirm) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  confirmCallback = onConfirm;
  document.getElementById('modal-confirm').classList.remove('hidden');
}

function closeConfirmModal() {
  document.getElementById('modal-confirm').classList.add('hidden');
  confirmCallback = null;
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  document.getElementById('toast-message').textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

// ==================== INITIALIZATION ====================
function ensurePublicInitialView() {
  currentRoute = 'public-home';

  // Tampilan awal selalu Portal Publik: seluruh view internal/login disembunyikan.
  document.querySelectorAll('.page-view').forEach((el) => {
    el.classList.toggle('hidden', el.id !== 'view-public-home');
  });
  document.getElementById('admin-shell')?.classList.add('hidden');
  ['global-public-header', 'global-public-main', 'global-public-footer'].forEach((id) => {
    document.getElementById(id)?.classList.remove('hidden');
  });

  // Navbar awal menampilkan tombol Login Petugas, bukan aksi Panel Internal.
  const adminHeaderActions = document.getElementById('admin-header-actions');
  if (adminHeaderActions) {
    adminHeaderActions.classList.add('hidden');
    adminHeaderActions.classList.remove('flex');
  }
  document.getElementById('btn-header-login')?.classList.remove('hidden');

  // Tidak ada modal/menu yang boleh terbuka otomatis saat halaman pertama dimuat.
  [
    'view-admin-login',
    'modal-exam-note',
    'modal-child-track',
    'modal-schedule',
    'modal-verify-ticket',
    'modal-cancel-booking',
    'modal-confirm',
    'mobile-menu',
    'mobile-menu-backdrop'
  ].forEach((id) => {
    document.getElementById(id)?.classList.add('hidden');
  });

  const loginError = document.getElementById('login-error');
  if (loginError) {
    loginError.classList.add('hidden');
    loginError.textContent = '';
  }
  resetPasswordVisibility('login-password');
}

function looksLikeSupabaseJwt(token) {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => !part)) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded));
    return Boolean(payload && typeof payload === 'object');
  } catch {
    return false;
  }
}

async function restoreInitialSession() {
  loggedInUser = null;
  const storedSession = PosyanduAPI.session.getSession?.();

  // Tanpa access_token Supabase Auth yang berbentuk valid, bersihkan sisa state/flag login lama.
  if (!storedSession?.access_token || !looksLikeSupabaseJwt(storedSession.access_token)) {
    PosyanduAPI.session.clear();
    return null;
  }

  try {
    // Validasi token ke server/Supabase Auth; token kedaluwarsa akan di-refresh
    // atau dibersihkan oleh api.js. Jangan pernah membuka Panel Internal di sini.
    const me = await PosyanduAPI.me();
    if (!me?.user) {
      PosyanduAPI.session.clear();
      return null;
    }
    loggedInUser = me.user;
    return loggedInUser;
  } catch {
    PosyanduAPI.session.clear();
    loggedInUser = null;
    return null;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  ensurePublicInitialView();
  showHomeSkeletons();
  initGlobalMotionInteractions();
  initMagneticButtons();
  syncRiwayatMenuUI();
  initVerifyTicketDigits();

  const cancelBookingModal = document.getElementById('modal-cancel-booking');
  if (cancelBookingModal) {
    cancelBookingModal.addEventListener('click', (e) => {
      if (e.target === cancelBookingModal) closeCancelBookingModal();
    });
  }

  const verifyTicketModal = document.getElementById('modal-verify-ticket');
  if (verifyTicketModal) {
    verifyTicketModal.addEventListener('click', (e) => {
      if (e.target === verifyTicketModal) closeTicketVerifyModal();
    });
  }

  document.getElementById('confirm-ok-btn').addEventListener('click', async () => {
    const cb = confirmCallback;
    closeConfirmModal();
    if (typeof cb === 'function') await cb();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeExamModal();
      closeChildTrackModal();
      closeScheduleModal();
      closeConfirmModal();
      closeCancelBookingModal();
      closeTicketVerifyModal();
      toggleMobileMenu(false);
      toggleAdminSidebar(false);
    }
  });

  window.addEventListener('scroll', requestScrollEffectsUpdate, { passive: true });
  window.addEventListener('resize', requestScrollEffectsUpdate, { passive: true });

  window.addEventListener('posyandu:session-expired', async () => {
    if (!loggedInUser) return;
    const wasInAdmin = currentRoute.startsWith('admin-');
    loggedInUser = null;
    PosyanduAPI.session.clear();
    scheduleTabMode = 'active';
    resetHistoryState();
    await refreshAppData(false).catch(() => {});
    showToast('Sesi login telah berakhir. Silakan masuk kembali.');
    navigate(wasInAdmin ? 'admin-login' : 'public-home');
  });

  await restoreInitialSession();

  await refreshAppData(true).catch(() => {});
  // URL utama selalu mendarat di Beranda publik, termasuk saat sesi petugas masih aktif.
  navigate('public-home');
  if (isStaffUser()) ensureHistoryLoaded().catch(() => {});
  requestScrollEffectsUpdate();
});