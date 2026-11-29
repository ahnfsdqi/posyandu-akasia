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
  headCadre: 'https://i.pinimg.com/736x/f5/47/d8/f547d800625af9056d62efe8969aeea0.jpg',
  midwife: 'https://i.pinimg.com/736x/f5/47/d8/f547d800625af9056d62efe8969aeea0.jpg'
};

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
let queueShowTrash = false;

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
    if (showSpinner) setLoading(true, 'Menyinkronkan data server...');
    hideGlobalError();
    const res = await PosyanduAPI.getBootstrap(Boolean(loggedInUser));
    appData = {
      profile: res.profile || appData.profile,
      schedules: res.schedules || [],
      deletedSchedules: res.deletedSchedules || [],
      bookings: res.bookings || [],
      deletedBookings: res.deletedBookings || []
    };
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
  } catch (e) {}
}

async function loadWeatherInfo(targetDate) {
  const summaryEl = document.getElementById('weather-summary');
  const tempEl = document.getElementById('weather-temp');
  if (!summaryEl || !tempEl) return;

  summaryEl.textContent = 'Memuat prakiraan cuaca...';
  tempEl.textContent = '--°C';
  try {
    const w = await PosyanduAPI.getWeather(targetDate);
    summaryEl.textContent = `${w.condition} · Peluang hujan ${w.rainChance}% (${w.advice})`;
    tempEl.textContent = `${w.tempMax}°C`;
  } catch (err) {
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

function calculateRoundedAge(birthDateStr) {
  if (!birthDateStr) return '-';
  const parts = String(birthDateStr).split('-');
  if (parts.length !== 3) return '-';
  const birth = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const now = new Date();
  let totalMonths = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) totalMonths -= 1;
  totalMonths = Math.max(0, Math.round(totalMonths));
  if (totalMonths < 24) return `${totalMonths} Bulan`;
  const years = Math.floor(totalMonths / 12);
  const remMonths = totalMonths % 12;
  return remMonths > 0 ? `${years} Thn ${remMonths} Bln` : `${years} Tahun`;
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
  if (currentRoute !== 'public-home') {
    navigate('public-home');
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  } else {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function updatePublicHeaderContrast() {
  const bar = document.getElementById('public-header-bar');
  const mobileMenu = document.getElementById('mobile-menu');
  if (!bar) return;
  const isMenuOpen = mobileMenu && !mobileMenu.classList.contains('hidden');
  const heroThreshold = Math.max(460, window.innerHeight - 120);
  const onHeroTop = (currentRoute === 'public-home' || currentRoute === 'public-booking') && window.scrollY < heroThreshold && !isMenuOpen;
  if (onHeroTop) {
    bar.classList.add('bg-black/35', 'border-white/20');
    bar.classList.remove('bg-[#595B55]/85', 'border-white/15', 'shadow-lg');
  } else {
    bar.classList.remove('bg-black/35', 'border-white/20');
    bar.classList.add('bg-[#595B55]/85', 'border-white/15', 'shadow-lg');
  }
}

function toggleAdminSidebar(open) {
  const drawer = document.getElementById('admin-mobile-drawer');
  const backdrop = document.getElementById('admin-sidebar-backdrop');
  const btn = document.getElementById('btn-admin-mobile-menu');
  const iconOpen = document.getElementById('admin-mobile-icon-open');
  const iconClose = document.getElementById('admin-mobile-icon-close');
  if (!drawer) return;

  const shouldOpen = typeof open === 'boolean' ? open : drawer.classList.contains('hidden');
  drawer.classList.toggle('hidden', !shouldOpen);
  if (backdrop) backdrop.classList.toggle('hidden', !shouldOpen);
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

  const sideWaiting = document.getElementById('side-badge-waiting');
  const sideSchedules = document.getElementById('side-badge-schedules');
  const notifDot = document.getElementById('admin-notif-dot');
  if (sideWaiting) sideWaiting.textContent = waitingCount;
  if (sideSchedules) sideSchedules.textContent = appData.schedules.length;
  if (notifDot) notifDot.classList.toggle('hidden', waitingCount === 0);

  const meta = {
    'admin-dashboard': {
      title: 'Dashboard',
      subtitle: 'Ringkasan operasional antrean dan kehadiran pelayanan hari ini',
      badge: `${waitingCount} Menunggu`
    },
    'admin-queues': {
      title: 'Manajer Antrean',
      subtitle: 'Diurutkan otomatis berdasarkan sesi jam kedatangan dan nomor antrean',
      badge: `${appData.bookings.length} Total`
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
    }
  }[route] || { title: 'Panel Internal', subtitle: '', badge: '' };

  const titleEl = document.getElementById('admin-topbar-title');
  const subEl = document.getElementById('admin-topbar-subtitle');
  const badgeEl = document.getElementById('admin-topbar-badge');
  if (titleEl) titleEl.textContent = meta.title;
  if (subEl) subEl.textContent = meta.subtitle;
  if (badgeEl) badgeEl.textContent = meta.badge;

  if (loggedInUser) {
    const displayName = loggedInUser.fullName || 'Kader Posyandu';
    const welcomeEl = document.getElementById('admin-welcome-user');
    const initialsEl = document.getElementById('admin-user-initials');
    if (welcomeEl) welcomeEl.textContent = displayName;
    if (initialsEl) {
      const parts = displayName.trim().split(/\s+/);
      initialsEl.textContent = ((parts[0]?.[0] || 'K') + (parts[1]?.[0] || 'P')).toUpperCase();
    }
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
}

// ==================== ROUTING & HEADER SYNC ====================
function navigate(route) {
  const adminRoutes = ['admin-dashboard', 'admin-queues', 'admin-schedules', 'admin-profile'];
  if (adminRoutes.includes(route) && !loggedInUser) {
    route = 'admin-login';
    showToast('Silakan masuk terlebih dahulu untuk mengakses Panel Internal.');
  }

  currentRoute = route;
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
  document.getElementById('admin-header-actions').classList.toggle('hidden', !loggedInUser);
  document.getElementById('admin-header-actions').classList.toggle('flex', Boolean(loggedInUser));

  const mobileLoginBtn = document.getElementById('mobile-btn-login');
  const mobileAuthActions = document.getElementById('mobile-auth-actions');
  if (mobileLoginBtn) mobileLoginBtn.classList.toggle('hidden', Boolean(loggedInUser));
  if (mobileAuthActions) {
    mobileAuthActions.classList.toggle('hidden', !loggedInUser);
    mobileAuthActions.classList.toggle('flex', Boolean(loggedInUser));
  }

  if (loggedInUser) {
    const toggleBtn = document.getElementById('btn-toggle-portal');
    toggleBtn.innerHTML = isAdminView
      ? '<i data-lucide="globe" class="w-3.5 h-3.5"></i><span>Portal Warga</span>'
      : '<i data-lucide="layout-dashboard" class="w-3.5 h-3.5"></i><span>Panel Internal</span>';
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
  if (route === 'public-home') renderPublicHome();
  if (route === 'public-booking') renderBookingForm();
  if (route === 'public-ticket') renderTicketView(currentTicketId);
  if (route === 'public-check-ticket') renderCheckTicketInitial();
  if (route === 'admin-dashboard') renderAdminDashboard();
  if (route === 'admin-queues') renderAdminQueuesInit();
  if (route === 'admin-schedules') renderAdminSchedules();
  if (route === 'admin-profile') renderAdminProfileForm();

  window.scrollTo({ top: 0, behavior: 'smooth' });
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

  document.getElementById('home-short-desc').textContent = p.shortDescription || '';
  document.getElementById('home-vision').textContent = p.vision || '';
  document.getElementById('home-missions').innerHTML = (p.missions || [])
    .map((m) => `<li class="flex items-start gap-2.5"><span class="w-1.5 h-1.5 rounded-full bg-olive mt-1.5 shrink-0"></span><span>${escapeHtml(m)}</span></li>`)
    .join('');

  document.getElementById('home-head-cadre').textContent = p.headCadreName || '-';
  document.getElementById('home-midwife').textContent = p.midwifeName || '-';

  const headImg = document.getElementById('home-head-cadre-img');
  const midwifeImg = document.getElementById('home-midwife-img');
  if (headImg) headImg.src = p.headCadrePhoto || DEFAULT_OFFICER_PHOTOS.headCadre;
  if (midwifeImg) midwifeImg.src = p.midwifePhoto || DEFAULT_OFFICER_PHOTOS.midwife;

  document.getElementById('home-cadre-list').innerHTML = (p.cadreMembers || [])
    .map(
      (c, i) => `
      <div class="p-4 rounded-[6px] bg-white border border-hairline flex flex-col justify-between gap-2">
        <p class="text-[10px] font-semibold tracking-[0.12em] uppercase text-olive">KADER 0${i + 1}</p>
        <div>
          <p class="font-editorial text-xl text-ink leading-snug">${escapeHtml(c.name)}</p>
          <p class="text-xs text-muted mt-0.5">${escapeHtml(c.role)}</p>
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
    document.getElementById('hero-schedule-badge').textContent = 'Belum Ada Jadwal Aktif';
    document.getElementById('hero-stat-remaining').textContent = '0';
    document.getElementById('hero-stat-sessions').textContent = '0 Sesi';
    document.getElementById('home-active-date').textContent = 'Jadwal Belum Dibuka';
    document.getElementById('home-active-time').textContent = 'Hubungi Kader untuk Info Terbaru';
    document.getElementById('home-active-notes').textContent = 'Pengelola belum mengaktifkan jadwal buka posyandu terbaru.';
    document.getElementById('home-total-remaining').textContent = '0';
    document.getElementById('home-total-booked').textContent = '0';
    sessionsGrid.innerHTML = `
      <div class="md:col-span-3 bg-white border border-hairline rounded-[6px] p-8 text-center space-y-2">
        <p class="font-editorial text-2xl text-ink">Belum Ada Sesi Jadwal Aktif</p>
        <p class="text-xs sm:text-sm text-muted">Sesi jam kedatangan akan tampil di sini setelah kader membuka jadwal pelayanan terbaru.</p>
      </div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }

  document.getElementById('hero-schedule-badge').textContent = `Jadwal Aktif · ${formatShortDateIndo(activeSch.openDate)}`;
  document.getElementById('home-active-date').textContent = formatDateIndo(activeSch.openDate);
  document.getElementById('home-active-time').textContent = `${activeSch.startTime} – ${activeSch.endTime} WIB`;
  document.getElementById('home-active-notes').textContent = activeSch.notes || 'Pelayanan rutin posyandu ibu, bayi, dan balita.';

  let totalRemaining = 0;
  let totalBooked = 0;

  sessionsGrid.innerHTML = (activeSch.sessions || [])
    .map((ses, idx) => {
      const booked = getSessionActiveCount(activeSch.id, ses.id);
      const rem = Math.max(0, ses.maxQuota - booked);
      totalRemaining += rem;
      totalBooked += booked;
      const isFull = rem === 0;
      const pct = Math.min(100, Math.round((booked / ses.maxQuota) * 100));
      const photoUrl = sessionCardPhotos[idx % sessionCardPhotos.length];

      return `
        <article class="bg-sage rounded-[6px] p-4 sm:p-5 flex flex-col justify-between transition-colors hover:bg-sagehover/90">
          <div>
            <div class="relative aspect-[4/3.2] w-full rounded-[4px] overflow-hidden bg-creamcard mb-4">
              <img
                src="${photoUrl}"
                alt="${escapeHtml(ses.name)}"
                onerror="this.onerror=null; this.src='https://placehold.co/600x480/EFEFE7/4A553D?text=Sesi+${encodeURIComponent(ses.prefix || idx + 1)}';"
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
                    class="inline-flex items-center gap-2 text-xs font-medium text-[#2A3022] hover:text-ink transition-colors group"
                  >
                    <span>Pilih Sesi Ini</span>
                    <i data-lucide="arrow-right" class="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"></i>
                  </button>`
            }
          </div>
        </article>`;
    })
    .join('');

  document.getElementById('home-total-remaining').textContent = totalRemaining;
  document.getElementById('home-total-booked').textContent = totalBooked;
  document.getElementById('hero-stat-remaining').textContent = `${totalRemaining}+`;
  document.getElementById('hero-stat-sessions').textContent = `${activeSch.sessions.length} Sesi`;
  if (window.lucide) lucide.createIcons();
}

// ==================== BOOKING FORM & SUBMISSION ====================
function renderBookingForm() {
  const activeSch = getActiveSchedule();
  const form = document.getElementById('booking-form');
  const banner = document.getElementById('booking-schedule-banner');
  const noSch = document.getElementById('booking-no-schedule');
  const errEl = document.getElementById('booking-error');
  if (errEl) errEl.classList.add('hidden');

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
}

function updateCalculatedAge() {
  const val = document.getElementById('bkg-birth-date').value;
  const preview = document.getElementById('bkg-age-preview');
  if (!val) {
    preview.classList.add('hidden');
    return;
  }
  document.getElementById('bkg-age-text').textContent = calculateRoundedAge(val);
  preview.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

async function handleBookingSubmit(event) {
  event.preventDefault();
  const activeSch = getActiveSchedule();
  if (!activeSch) return;

  const errEl = document.getElementById('booking-error');
  const submitBtn = document.getElementById('btn-booking-submit');
  errEl.classList.add('hidden');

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

  // Validasi Client-side
  const clientErrors = PosyanduAPI.validate.booking(payload);
  if (clientErrors.length > 0) {
    errEl.textContent = clientErrors.join(' ');
    errEl.classList.remove('hidden');
    return;
  }

  try {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memproses Pendaftaran...';
    const created = await PosyanduAPI.createBooking(payload);
    await refreshAppData(false);

    document.getElementById('booking-form').reset();
    document.getElementById('bkg-age-preview').classList.add('hidden');

    currentTicketId = created.id;
    showToast(`Tiket Antrean ${created.queueNumber} berhasil diterbitkan!`);
    navigate('public-ticket');
  } catch (err) {
    errEl.textContent = err.errors?.length ? err.errors.join(' ') : err.message;
    errEl.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Konfirmasi & Terbitkan Tiket Antrean';
  }
}

// ==================== DIGITAL TICKET & SEARCH ====================
function renderTicketView(bookingId) {
  const booking = appData.bookings.find((b) => b.id === bookingId) || appData.bookings[appData.bookings.length - 1];
  const ticketCard = document.getElementById('printable-ticket-card');
  const emptyCard = document.getElementById('ticket-empty-state');

  if (!booking) {
    ticketCard.classList.add('hidden');
    emptyCard.classList.remove('hidden');
    return;
  }

  ticketCard.classList.remove('hidden');
  emptyCard.classList.add('hidden');

  const schedule = getAllKnownSchedules().find((s) => s.id === booking.scheduleId);
  const session = schedule ? (schedule.sessions || []).find((ses) => ses.id === booking.sessionId) : null;

  document.getElementById('ticket-posyandu-name').textContent = appData.profile.name;
  document.getElementById('ticket-date-display').textContent = schedule ? formatDateIndo(schedule.openDate) : '-';
  document.getElementById('ticket-queue-number').textContent = booking.queueNumber;
  document.getElementById('ticket-child-name').textContent = booking.childName;
  document.getElementById('ticket-child-age').textContent = calculateRoundedAge(booking.childBirthDate);
  document.getElementById('ticket-mother-name').textContent = booking.motherName;
  document.getElementById('ticket-service-type').textContent = booking.serviceType;
  document.getElementById('ticket-session-badge').textContent = session
    ? `${session.name} · ${session.startTime}–${session.endTime} WIB`
    : '-';

  const statusEl = document.getElementById('ticket-status-badge');
  statusEl.textContent = booking.status;
  statusEl.className = `px-3 py-1 rounded-[4px] text-xs font-semibold ${getPublicStatusBadgeClass(booking.status)}`;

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

    matches.forEach((m) => {
      if (!appData.bookings.some((b) => b.id === m.id)) {
        appData.bookings.push(m);
      }
    });

    container.innerHTML = matches
      .map((b) => {
        const sch = getAllKnownSchedules().find((s) => s.id === b.scheduleId);
        const ses = sch ? (sch.sessions || []).find((s) => s.id === b.sessionId) : null;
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
                <p class="text-xs text-[#434A39] mt-1">Ibu ${escapeHtml(b.motherName)} · ${escapeHtml(b.serviceType)}</p>
                <p class="text-xs text-ink font-medium mt-0.5 tabular-nums">${sch ? formatShortDateIndo(sch.openDate) : '-'} · ${ses ? `${escapeHtml(ses.startTime)}–${escapeHtml(ses.endTime)} WIB` : '-'}</p>
              </div>
            </div>
            <button
              type="button"
              onclick="openFullTicket('${escapeHtml(b.id)}')"
              class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors min-h-[42px]"
            >
              <span>Buka Tiket Lengkap</span>
              <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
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

function openFullTicket(bookingId) {
  currentTicketId = bookingId;
  navigate('public-ticket');
}

function getPublicStatusBadgeClass(status) {
  if (status === 'Hadir') return 'bg-olive text-white';
  if (status === 'Batal') return 'bg-coralbrand/50 text-ink';
  return 'bg-white text-ink border border-hairline';
}

// ==================== AUTHENTICATION (JWT LOGIN & LOGOUT) ====================
async function handleLoginSubmit(event) {
  event.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const remember = document.getElementById('login-remember').checked;
  const errEl = document.getElementById('login-error');
  const btn = document.getElementById('btn-login-submit');

  errEl.classList.add('hidden');
  try {
    btn.disabled = true;
    btn.textContent = 'Memverifikasi...';
    const res = await PosyanduAPI.login(username, password);
    PosyanduAPI.token.set(res.token, remember);
    loggedInUser = res.user;
    document.getElementById('login-form').reset();
    await refreshAppData(true);
    showToast('Berhasil masuk ke Panel Internal.');
    navigate('admin-dashboard');
  } catch (err) {
    errEl.textContent = err.message || 'Email/username atau kata sandi salah.';
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Masuk ke Panel Internal';
  }
}

async function handleLogout() {
  try {
    await PosyanduAPI.logout();
  } catch (e) {}
  PosyanduAPI.token.clear();
  loggedInUser = null;
  queueShowTrash = false;
  scheduleTabMode = 'active';
  await refreshAppData(false).catch(() => {});
  showToast('Anda telah keluar dari Panel Internal.');
  navigate('public-home');
}

// ==================== ADMIN DASHBOARD ====================
function renderAdminDashboard() {
  syncAdminChrome('admin-dashboard');

  const select = document.getElementById('dash-schedule-select');
  const prevVal = select.value;
  if (appData.schedules.length === 0) {
    select.innerHTML = '<option value="">Belum ada jadwal</option>';
  } else {
    select.innerHTML = appData.schedules
      .map(
        (s) =>
          `<option value="${escapeHtml(s.id)}">${formatShortDateIndo(s.openDate)} ${s.isActive ? '(Aktif)' : ''}</option>`
      )
      .join('');
  }

  if (prevVal && appData.schedules.some((s) => s.id === prevVal)) {
    select.value = prevVal;
  } else {
    const active = getActiveSchedule();
    if (active) select.value = active.id;
  }

  const schId = select.value;
  const sch = appData.schedules.find((s) => s.id === schId) || null;
  const schBookings = schId ? appData.bookings.filter((b) => b.scheduleId === schId) : [];

  const totalDaftar = schBookings.length;
  const hadir = schBookings.filter((b) => b.status === 'Hadir').length;
  const menunggu = schBookings.filter((b) => b.status === 'Terdaftar').length;
  const batal = schBookings.filter((b) => b.status === 'Batal').length;
  const totalKuota = sch ? (sch.sessions || []).reduce((acc, s) => acc + Number(s.maxQuota), 0) : 0;
  const aktifCount = hadir + menunggu;
  const sisaSlot = Math.max(0, totalKuota - aktifCount);

  document.getElementById('dash-stat-total').textContent = totalDaftar;
  document.getElementById('dash-stat-hadir').textContent = hadir;
  document.getElementById('dash-stat-menunggu').textContent = menunggu;
  document.getElementById('dash-stat-batal').textContent = batal;
  document.getElementById('dash-stat-kuota').textContent = totalKuota;
  document.getElementById('dash-stat-sisa').textContent = sisaSlot;

  const pct = aktifCount > 0 ? Math.round((hadir / aktifCount) * 100) : 0;
  document.getElementById('dash-attendance-pct').textContent = `${pct}%`;
  document.getElementById('dash-attendance-ratio').textContent = `${hadir} dari ${aktifCount} aktif`;

  document.getElementById('dash-chart-used').textContent = aktifCount;
  document.getElementById('dash-chart-cap').textContent = totalKuota;

  const distDatePill = document.getElementById('dash-dist-date-pill');
  if (distDatePill) distDatePill.textContent = sch ? formatShortDateIndo(sch.openDate) : 'Belum Ada Jadwal';

  document.getElementById('bubble-hadir-val').textContent = hadir;
  document.getElementById('bubble-menunggu-val').textContent = menunggu;
  document.getElementById('bubble-batal-val').textContent = batal;

  const pHadir = totalDaftar > 0 ? Math.round((hadir / totalDaftar) * 100) : 0;
  const pMenunggu = totalDaftar > 0 ? Math.round((menunggu / totalDaftar) * 100) : 0;
  const pBatal = totalDaftar > 0 ? Math.round((batal / totalDaftar) * 100) : 0;

  document.getElementById('prog-hadir-pct').textContent = `${pHadir}%`;
  document.getElementById('prog-hadir-bar').style.width = `${pHadir}%`;
  document.getElementById('prog-menunggu-pct').textContent = `${pMenunggu}%`;
  document.getElementById('prog-menunggu-bar').style.width = `${pMenunggu}%`;
  document.getElementById('prog-batal-pct').textContent = `${pBatal}%`;
  document.getElementById('prog-batal-bar').style.width = `${pBatal}%`;

  const breakdownEl = document.getElementById('dash-session-breakdown');
  if (!sch || (sch.sessions || []).length === 0) {
    breakdownEl.innerHTML = `
      <div class="bg-white/75 border border-dashed border-hairline rounded-[4px] py-10 px-4 text-center space-y-3">
        <p class="font-editorial text-2xl text-ink">Belum Ada Data Sesi</p>
        <p class="text-xs text-muted max-w-xs mx-auto">Tambahkan jadwal &amp; sesi jam kedatangan terlebih dahulu untuk memantau kuota di sini.</p>
        <button type="button" onclick="openScheduleModal()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">
          + Buat Jadwal Pertama
        </button>
      </div>`;
  } else {
    const maxVal = Math.max(...sch.sessions.map((s) => Number(s.maxQuota)), 1);
    const busiestIdx = sch.sessions.reduce((bestIdx, s, idx, arr) => {
      const curUsed = getSessionActiveCount(sch.id, s.id);
      const bestUsed = getSessionActiveCount(sch.id, arr[bestIdx].id);
      return curUsed > bestUsed ? idx : bestIdx;
    }, 0);
    const gridColsMap = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' };
    const gridColClass = gridColsMap[Math.min(4, sch.sessions.length)] || 'grid-cols-3';

    breakdownEl.innerHTML = `
      <div class="grid ${gridColClass} gap-3 sm:gap-5 items-end pt-10 pb-2 px-2">
        ${sch.sessions
          .map((ses, idx) => {
            const used = getSessionActiveCount(sch.id, ses.id);
            const rem = Math.max(0, ses.maxQuota - used);
            const usedH = Math.max(18, Math.round((used / maxVal) * 120));
            const capH = Math.max(28, Math.round((ses.maxQuota / maxVal) * 120));
            const showTooltip = idx === busiestIdx;
            return `
              <div class="flex flex-col items-center gap-2.5">
                <div class="relative flex items-end gap-1.5 sm:gap-2 h-[132px]">
                  ${
                    showTooltip
                      ? `<div class="absolute -top-11 left-1/2 -translate-x-1/2 bg-olive text-white px-3 py-1.5 rounded-[4px] text-center whitespace-nowrap shadow-subtle z-10">
                          <p class="text-[11px] font-semibold tabular-nums leading-none">${used}/${ses.maxQuota} anak</p>
                          <p class="text-[9px] text-white/80 mt-0.5">Sisa ${rem} slot</p>
                         </div>`
                      : ''
                  }
                  <div class="w-5 sm:w-7 rounded-[4px] bg-olive transition-all duration-300" style="height: ${usedH}px" title="Terdaftar: ${used}"></div>
                  <div class="w-5 sm:w-7 rounded-[4px] bg-sage border border-[#BFC8AE] transition-all duration-300" style="height: ${capH}px" title="Kuota Maksimal: ${ses.maxQuota}"></div>
                </div>
                <div class="text-center">
                  <p class="text-[11px] font-semibold text-ink truncate max-w-[96px]">${escapeHtml(ses.name.split(' ')[0])} ${escapeHtml(ses.prefix || idx + 1)}</p>
                  <p class="text-[10px] text-muted tabular-nums">${escapeHtml(ses.startTime)}</p>
                </div>
              </div>`;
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
        const ses = sch ? (sch.sessions || []).find((s) => s.id === b.sessionId) : null;
        return `
          <div class="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3.5">
              <span class="px-3 py-1 rounded-[4px] bg-sage border border-[#BFC8AE] font-editorial text-lg tabular-nums text-ink">${escapeHtml(b.queueNumber)}</span>
              <div>
                <p class="text-sm font-semibold text-ink">${escapeHtml(b.childName)} <span class="text-xs font-normal text-muted">(${calculateRoundedAge(b.childBirthDate)})</span></p>
                <p class="text-xs text-muted">Ibu ${escapeHtml(b.motherName)} · ${escapeHtml(b.serviceType)} · ${ses ? escapeHtml(ses.name) : '-'}</p>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-[3px] text-[11px] font-semibold ${getStatusBadgeClass(b.status)}">${escapeHtml(b.status)}</span>
              ${
                b.status !== 'Hadir'
                  ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Hadir')" class="px-3.5 py-1.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">Hadir</button>`
                  : ''
              }
              ${
                b.status !== 'Batal'
                  ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Batal')" class="px-3.5 py-1.5 rounded-[4px] bg-white border border-hairline hover:border-coralbrand text-ink text-xs font-medium transition-colors">Batal</button>`
                  : `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Terdaftar')" class="px-3.5 py-1.5 rounded-[4px] bg-white border border-hairline text-ink text-xs font-medium">Pulihkan</button>`
              }
            </div>
          </div>`;
      })
      .join('');
  }
  if (window.lucide) lucide.createIcons();
}

// ==================== ADMIN QUEUE MANAGER (CRUD + SOFT DELETE) ====================
function renderAdminQueuesInit() {
  const schSelect = document.getElementById('ant-filter-schedule');
  const prevSch = schSelect.value;
  if (appData.schedules.length === 0) {
    schSelect.innerHTML = '<option value="">Belum ada jadwal</option>';
  } else {
    schSelect.innerHTML = appData.schedules
      .map((s) => `<option value="${escapeHtml(s.id)}">${formatShortDateIndo(s.openDate)} ${s.isActive ? '(Aktif)' : ''}</option>`)
      .join('');
  }

  if (prevSch && appData.schedules.some((s) => s.id === prevSch)) {
    schSelect.value = prevSch;
  } else {
    const active = getActiveSchedule();
    if (active) schSelect.value = active.id;
  }
  populateQueueSessionFilter();
  renderAdminQueues();
}

function onQueueScheduleFilterChange() {
  populateQueueSessionFilter();
  renderAdminQueues();
}

function populateQueueSessionFilter() {
  const schId = document.getElementById('ant-filter-schedule').value;
  const sch = appData.schedules.find((s) => s.id === schId);
  const sesSelect = document.getElementById('ant-filter-session');
  sesSelect.innerHTML =
    '<option value="all">Semua Sesi Jam</option>' +
    (sch
      ? (sch.sessions || [])
          .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.startTime)}–${escapeHtml(s.endTime)})</option>`)
          .join('')
      : '');
}

function toggleQueueTrashView() {
  queueShowTrash = !queueShowTrash;
  const btn = document.getElementById('btn-queue-trash-toggle');
  if (btn) {
    btn.classList.toggle('bg-sage', queueShowTrash);
    btn.innerHTML = queueShowTrash
      ? '<i data-lucide="list" class="w-3.5 h-3.5"></i><span>Antrean Aktif</span>'
      : '<i data-lucide="archive" class="w-3.5 h-3.5"></i><span>Arsip Terhapus</span>';
  }
  renderAdminQueues();
  if (window.lucide) lucide.createIcons();
}

function renderAdminQueues() {
  const schId = document.getElementById('ant-filter-schedule').value;
  const sesId = document.getElementById('ant-filter-session').value;
  const statusFilter = document.getElementById('ant-filter-status').value;
  const query = (document.getElementById('ant-search-input').value || '').trim().toLowerCase();

  const allSchedules = getAllKnownSchedules();
  const sch = allSchedules.find((s) => s.id === schId);
  const sessionOrderMap = {};
  if (sch) {
    (sch.sessions || []).forEach((s, idx) => {
      sessionOrderMap[s.id] = idx;
    });
  }

  const sourceBookings = queueShowTrash ? appData.deletedBookings : appData.bookings;

  let rows = sourceBookings.filter((b) => {
    if (!queueShowTrash) {
      if (!schId || b.scheduleId !== schId) return false;
      if (sesId !== 'all' && b.sessionId !== sesId) return false;
    }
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

  const tbody = document.getElementById('ant-table-body');
  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="py-12 px-6 text-center space-y-1">
          <p class="font-editorial text-2xl text-ink">${queueShowTrash ? 'Arsip Antrean Kosong' : 'Belum Ada Data Antrean'}</p>
          <p class="text-xs text-muted">${queueShowTrash ? 'Belum ada data antrean yang dihapus (soft delete).' : 'Belum ada pendaftar atau tidak ditemukan data yang sesuai filter saat ini.'}</p>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map((b) => {
      const rowSch = allSchedules.find((s) => s.id === b.scheduleId);
      const ses = rowSch ? (rowSch.sessions || []).find((s) => s.id === b.sessionId) : null;
      const safeNameArg = b.childName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

      return `
        <tr class="hover:bg-sage/20 transition-colors">
          <td class="py-4 px-5 align-top">
            <span class="inline-block px-2.5 py-1 rounded-[4px] bg-olive text-white font-editorial text-lg leading-none tabular-nums">${escapeHtml(b.queueNumber)}</span>
            <p class="text-[11px] text-muted mt-1.5 tabular-nums">${ses ? `${escapeHtml(ses.name)} (${escapeHtml(ses.startTime)})` : '-'}</p>
            ${queueShowTrash && rowSch ? `<p class="text-[10px] text-muted mt-0.5">${formatShortDateIndo(rowSch.openDate)}</p>` : ''}
          </td>
          <td class="py-4 px-4 align-top">
            <p class="font-semibold text-ink">${escapeHtml(b.childName)}</p>
            <p class="text-xs text-muted mt-0.5 tabular-nums">${calculateRoundedAge(b.childBirthDate)} · Lahir ${formatShortDateIndo(b.childBirthDate)}</p>
          </td>
          <td class="py-4 px-4 align-top">
            <p class="text-xs font-medium text-ink">Ibu ${escapeHtml(b.motherName)}</p>
            <p class="text-[11px] text-muted tabular-nums">${escapeHtml(b.whatsappNumber)}</p>
            <span class="inline-block mt-1 px-2.5 py-0.5 rounded-[3px] bg-pillbg border border-hairline text-[11px] font-medium text-ink">${escapeHtml(b.serviceType)}</span>
          </td>
          <td class="py-4 px-4 align-top">
            <span class="px-2.5 py-1 rounded-[3px] text-[11px] font-semibold ${getStatusBadgeClass(b.status)}">${escapeHtml(b.status)}</span>
            ${queueShowTrash ? '<p class="text-[10px] text-red-700 mt-1 font-medium">Soft Deleted</p>' : ''}
          </td>
          <td class="py-4 px-4 align-top max-w-[220px]">
            <p class="text-xs text-muted leading-relaxed">${b.examinationNotes ? escapeHtml(b.examinationNotes) : '<span class="italic opacity-60">Belum ada catatan</span>'}</p>
            ${
              !queueShowTrash
                ? `<button
                    type="button"
                    onclick="openExamModal('${escapeHtml(b.id)}')"
                    class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-olive underline underline-offset-2 hover:text-ink"
                  >
                    + Edit Catatan
                  </button>`
                : ''
            }
          </td>
          <td class="py-4 px-5 align-top text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              ${
                queueShowTrash
                  ? `<button type="button" onclick="restoreBooking('${escapeHtml(b.id)}')" class="px-3 py-1.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">Pulihkan</button>`
                  : `
                    ${
                      b.status !== 'Hadir'
                        ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Hadir')" class="px-3 py-1.5 rounded-[4px] bg-olive hover:bg-olivehover text-white text-xs font-medium transition-colors">Hadir</button>`
                        : ''
                    }
                    ${
                      b.status !== 'Batal'
                        ? `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Batal')" class="px-3 py-1.5 rounded-[4px] bg-white border border-hairline hover:border-coralbrand text-ink text-xs font-medium">Batal</button>`
                        : `<button type="button" onclick="updateBookingStatus('${escapeHtml(b.id)}', 'Terdaftar')" class="px-3 py-1.5 rounded-[4px] bg-white border border-hairline text-ink text-xs font-medium">Aktifkan</button>`
                    }
                    <button type="button" onclick="confirmSoftDeleteBooking('${escapeHtml(b.id)}', '${safeNameArg}')" class="px-2.5 py-1.5 rounded-[4px] bg-coralbrand/40 hover:bg-coralbrand/70 text-ink text-xs font-medium" title="Arsipkan (Soft Delete)">Arsip</button>
                  `
              }
            </div>
          </td>
        </tr>`;
    })
    .join('');
}

async function updateBookingStatus(bookingId, newStatus) {
  try {
    setLoading(true, 'Memperbarui status antrean...');
    await PosyanduAPI.updateBookingStatus(bookingId, newStatus);
    await refreshAppData(false);
    showToast(`Status antrean berhasil diubah menjadi ${newStatus}.`);
    syncAdminChrome(currentRoute);
    if (currentRoute === 'admin-dashboard') renderAdminDashboard();
    if (currentRoute === 'admin-queues') renderAdminQueues();
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
}

function confirmSoftDeleteBooking(bookingId, childName) {
  openConfirmModal(
    'Arsipkan Antrean (Soft Delete)?',
    `Data antrean "${childName}" akan dipindahkan ke Arsip Terhapus dan dapat dipulihkan kembali kapan saja.`,
    async () => {
      try {
        setLoading(true, 'Mengarsipkan antrean...');
        await PosyanduAPI.softDeleteBooking(bookingId);
        await refreshAppData(false);
        showToast('Antrean dipindahkan ke Arsip Terhapus.');
        syncAdminChrome(currentRoute);
        renderAdminQueues();
      } catch (err) {
        showToast(err.message);
      } finally {
        setLoading(false);
      }
    }
  );
}

async function restoreBooking(bookingId) {
  try {
    setLoading(true, 'Memulihkan antrean...');
    await PosyanduAPI.restoreBooking(bookingId);
    await refreshAppData(false);
    showToast('Antrean berhasil dipulihkan dari arsip.');
    syncAdminChrome(currentRoute);
    renderAdminQueues();
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
}

function getStatusBadgeClass(status) {
  if (status === 'Hadir') return 'bg-olive text-white';
  if (status === 'Batal') return 'bg-coralbrand/40 text-ink';
  return 'bg-sage text-[#2A3022]';
}

// Exam Notes Modal
function openExamModal(bookingId) {
  const b = appData.bookings.find((item) => item.id === bookingId);
  if (!b) return;
  document.getElementById('exam-booking-id').value = b.id;
  document.getElementById('exam-modal-child').textContent = `${b.queueNumber} · ${b.childName}`;
  document.getElementById('exam-note-input').value = b.examinationNotes || '';
  document.getElementById('modal-exam-note').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function closeExamModal() {
  document.getElementById('modal-exam-note').classList.add('hidden');
}

async function handleSaveExamNote(event) {
  event.preventDefault();
  const id = document.getElementById('exam-booking-id').value;
  const note = document.getElementById('exam-note-input').value.trim();
  try {
    setLoading(true, 'Menyimpan catatan pemeriksaan...');
    await PosyanduAPI.updateBookingNote(id, note);
    await refreshAppData(false);
    closeExamModal();
    showToast('Catatan pemeriksaan berhasil disimpan.');
    renderAdminQueues();
  } catch (err) {
    showToast(err.message);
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
          <p class="text-xs text-muted">Belum ada jadwal yang dihapus (Soft Delete).</p>
        </div>`;
      return;
    }

    container.innerHTML = appData.deletedSchedules
      .map(
        (sch) => `
        <div class="bg-creamcard border border-dashed border-hairline rounded-[6px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1">
            <span class="px-2.5 py-0.5 rounded-[3px] bg-coralbrand/40 text-ink text-[10px] font-semibold uppercase tracking-wider">TERHAPUS (SOFT DELETE)</span>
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
    'Arsipkan Jadwal (Soft Delete)?',
    'Jadwal akan dipindahkan ke Arsip Terhapus (Soft Delete) dan dapat dipulihkan kembali kapan saja.',
    async () => {
      try {
        setLoading(true, 'Mengarsipkan jadwal...');
        await PosyanduAPI.softDeleteSchedule(scheduleId);
        await refreshAppData(false);
        showToast('Jadwal berhasil diarsipkan (Soft Delete).');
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

  const finalSrc = (photoSrc || '').trim() || DEFAULT_OFFICER_PHOTOS[role];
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
document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('confirm-ok-btn').addEventListener('click', async () => {
    const cb = confirmCallback;
    closeConfirmModal();
    if (typeof cb === 'function') await cb();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeExamModal();
      closeScheduleModal();
      closeConfirmModal();
      toggleMobileMenu(false);
      toggleAdminSidebar(false);
    }
  });

  window.addEventListener('scroll', updatePublicHeaderContrast, { passive: true });

  if (PosyanduAPI.token.get()) {
    try {
      const me = await PosyanduAPI.me();
      loggedInUser = me.user;
    } catch {
      PosyanduAPI.token.clear();
      loggedInUser = null;
    }
  }

  await refreshAppData(true).catch(() => {});
  navigate('public-home');
});