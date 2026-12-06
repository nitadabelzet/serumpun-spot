import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Polygon, Popup, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowDownUp, ArrowRight, BadgeCheck, BarChart3, Bell, BookOpen, Briefcase,
  Building, Building2, CalendarCheck, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDot,
  CircleHelp, Clock3, Compass, Copy, Dumbbell, Filter, Gem, GitCompare,
  ExternalLink, GraduationCap, Handshake, Home, LayoutDashboard, LocateFixed, LockKeyhole, Map,
  MapPin, Menu, Mic, Pencil, Plus, QrCode, Landmark, Wallet, Banknote, MessageCircle, CircleDollarSign, Share2,
  RotateCw, Search, Shield, ShieldCheck, Sparkles, Star, Store, Tags, Ticket, Trophy,
  Utensils, UserRound, Users, Volume2, Wifi, X
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const FALLBACK_CENTER = [-2.095, 106.11];
const categories = [
  { id: 1, title: 'Futsal', Icon: Dumbbell, full: 'Lapangan Futsal' },
  { id: 2, title: 'Bola voli', Icon: CircleDot, full: 'Lapangan Bola Voli' },
  { id: 3, title: 'Badminton', Icon: Trophy, full: 'Lapangan Badminton' },
  { id: 4, title: 'Kerja kelompok', Icon: BookOpen, full: 'Tempat Kerja Kelompok' },
  { id: 5, title: 'Ruang rapat', Icon: Briefcase, full: 'Ruangan Rapat' },
  { id: 6, title: 'Event kampus', Icon: Mic, full: 'Gedung Event Kampus' },
  { id: 7, title: 'Hidden gem', Icon: Gem, full: 'Hidden Gem' }
];
const promoCards = [
  { title: 'Diskon 25% khusus KTM', subtitle: 'Waktunya produktif bareng teman', code: 'KTMHEMAT', badge: 'KHUSUS MAHASISWA', highlight: 'DISKON 25%', image: '/photos/spot-14.jpg', tone: 'sky', discountLabel: 'Diskon 25% khusus KTM', targetCategory: ['coworking', 'hidden-gem'], categoryIds: [4, 7], banner: 'Promo aktif: KTMHEMAT — Diskon 25% khusus KTM siap digunakan agar lebih hemat!' },
  { title: 'Patungan, makin hemat', subtitle: 'Bagi biaya lapangan tanpa ribet', code: 'MAINBARENG', badge: 'PATUNGAN SEWA', highlight: 'HEMAT BARENG TIM', image: '/photos/spot-01.jpg', tone: 'indigo', discountLabel: 'Patungan sewa mahasiswa', targetCategory: ['futsal', 'badminton', 'volleyball'], categoryIds: [1, 3, 2], banner: 'Promo aktif: MAINBARENG — Bagi biaya lapangan bareng tim jadi lebih hemat!' },
  { title: 'Event makin berkesan', subtitle: 'Paket katering & sound system', code: 'EVENTBABEL', badge: 'PAKET ACARA', highlight: 'GEO-CATERING & AUDIO', image: '/photos/spot-20.jpg', tone: 'amber', discountLabel: 'Paket ruang + Geo-Catering & Sound System', targetCategory: ['meeting-room', 'event-hall'], categoryIds: [5, 6], banner: 'Promo aktif: EVENTBABEL — Paket ruang rapat/acara + Geo-Catering & Sound System lebih hemat!' }
];
function localDateString(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

async function request(path, options = {}) {
  let token = '';
  try { token = JSON.parse(localStorage.getItem('serumpunspot-user') || 'null')?.token || ''; } catch { token = ''; }
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Permintaan gagal (${response.status})`);
  return payload;
}

function money(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function campusShortName(cluster) {
  return Number(cluster?.id) === 6 ? 'Poltekkes Kemenkes Pangkalpinang' : cluster?.singkatan;
}

function pricePerHour(value) {
  return Number(value) === 0 ? 'Gratis' : `${money(value)}<small> / jam</small>`;
}

function pinIcon(price) {
  return L.divIcon({
    className: 'price-marker-wrap',
    html: `<div class="price-marker">${Number(price) ? `${Math.round(Number(price) / 1000)}k` : 'Gratis'}</div>`,
    iconSize: [68, 34],
    iconAnchor: [34, 17]
  });
}

function MapPicker({ onPick }) {
  useMapEvents({ click(event) { onPick(event.latlng); } });
  return null;
}

function googleMapsUrl(spot) {
  const latitude = Number(spot?.latitude);
  const longitude = Number(spot?.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

function PageBreadcrumb({ page, spot, navigate }) {
  const trails = {
    search: [{ label: 'Eksplorasi', page: 'search' }],
    detail: [{ label: 'Eksplorasi', page: 'search' }, { label: 'Detail tempat', page: 'detail' }],
    selection: [{ label: 'Eksplorasi', page: 'search' }, { label: spot?.name || 'Tempat', page: 'detail' }, { label: 'Pilih jadwal', page: 'selection' }],
    checkout: [{ label: 'Eksplorasi', page: 'search' }, { label: spot?.name || 'Tempat', page: 'detail' }, { label: 'Konfirmasi pesanan', page: 'checkout' }],
    bookings: [{ label: 'Pesanan & jadwal', page: 'bookings' }],
    promos: [{ label: 'Promo KTM', page: 'promos' }],
    splits: [{ label: 'Patungan sewa', page: 'splits' }],
    partner: [{ label: 'Jadi mitra', page: 'partner' }],
    admin: [{ label: 'Dashboard pengelola', page: 'admin' }]
  };
  const trail = trails[page] || [];
  return <nav className="app-breadcrumb" aria-label="Breadcrumb">
    <button onClick={() => navigate('home')}>Beranda</button>
    {trail.map((item, index) => <span className="breadcrumb-segment" key={`${item.label}-${index}`}>
      <ChevronRight size={14} />
      {item.page && <button onClick={() => navigate(item.page)} aria-current={index === trail.length - 1 ? 'page' : undefined}>{item.label}</button>}
    </span>)}
  </nav>;
}

function PromoCampaignCards({ copyPromo, applyPromo }) {
  return <div className="promo-campaign-grid grid grid-cols-1 md:grid-cols-3 gap-5">
    {promoCards.map((promo) => <PromoCampaignCard key={promo.code} promo={promo} copyPromo={copyPromo} applyPromo={applyPromo} />)}
  </div>;
}

function PromoCampaignCard({ promo, copyPromo, applyPromo }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await copyPromo(promo.code);
    setCopied(true);
  }

  return <article className={`promo-voucher-card promo-voucher-${promo.tone} hover:-translate-y-1 hover:shadow-lg transition-all`}>
    <div className="promo-voucher-cover">
      <img src={promo.image} alt="" aria-hidden="true" />
      <div className="promo-voucher-overlay" />
      <span className="promo-voucher-badge">{promo.badge}</span>
      <strong>{promo.highlight}</strong>
    </div>
    <div className="promo-voucher-body">
      <h3>{promo.title}</h3>
      <p>{promo.subtitle}</p>
      <div className="promo-voucher-actions">
        <div className="promo-code-row">
          <span>{promo.code}</span>
          <button type="button" onClick={handleCopy}><Copy size={14} /> {copied ? 'Tersalin' : 'Salin Kode'}</button>
        </div>
        <button type="button" className="promo-use-button" onClick={() => applyPromo(promo)}>Pakai Promo <ArrowRight size={15} /></button>
      </div>
    </div>
  </article>;
}

function ActiveOfferBanner({ promo, addon, voucher, showPriceNote = false }) {
  const message = promo?.banner || addon?.banner || (voucher
    ? `Voucher aktif: ${voucher.merchant} — ${voucher.discountLabel} terpasang, siap digunakan!`
    : '');
  if (!message) return null;
  const type = addon ? 'addon' : voucher ? 'merchant' : 'campaign';
  return <div className={`active-offer-banner ${type}`} role="status" aria-live="polite">
    <Sparkles size={18} /><span>{message}{showPriceNote && !addon && <small className="active-offer-price-note">Status promo tersimpan; total tagihan tetap mengikuti perhitungan booking saat ini.</small>}</span>
  </div>;
}

function App() {
  const [page, setPage] = useState('home');
  const [spots, setSpots] = useState([]);
  const [categoriesData, setCategoriesData] = useState(categories);
  const [clusters, setClusters] = useState([]);
  const [regions, setRegions] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [ads, setAds] = useState([]);
  const [health, setHealth] = useState('checking');
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [campus, setCampus] = useState('all');
  const [radius, setRadius] = useState(0);
  const [bookingDate, setBookingDate] = useState(localDateString());
  const [bookingTime, setBookingTime] = useState('18:00');
  const [duration, setDuration] = useState(1);
  const [priceRange, setPriceRange] = useState('');
  const [capacityFilter, setCapacityFilter] = useState('');
  const [facilityFilters, setFacilityFilters] = useState([]);
  const [sortOrder, setSortOrder] = useState('recommended');
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [splitRows, setSplitRows] = useState([]);
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('serumpunspot-user') || 'null'); } catch { return null; }
  });
  const [loginOpen, setLoginOpen] = useState(false);
  const [bookingSpot, setBookingSpot] = useState(null);
  const [paymentBooking, setPaymentBooking] = useState(null);
  const [pendingSpot, setPendingSpot] = useState(null);
  const [detailSpot, setDetailSpot] = useState(null);
  const [bookingType, setBookingType] = useState('reguler');
  const [bookingAddonIds, setBookingAddonIds] = useState([]);
  const [bookingMessage, setBookingMessage] = useState('');
  const [activeSpot, setActiveSpot] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [adminSummary, setAdminSummary] = useState(null);
  const [bookingRows, setBookingRows] = useState([]);
  const [detailReturnPage, setDetailReturnPage] = useState('search');
  const [qrBooking, setQrBooking] = useState(null);
  const [mapPoint, setMapPoint] = useState(null);
  const [notice, setNotice] = useState('');
  const [activeAppliedPromo, setActiveAppliedPromo] = useState(null);
  const [activeGeoAddon, setActiveGeoAddon] = useState(null);
  const [activeMerchantVoucher, setActiveMerchantVoucher] = useState(null);

  async function loadCore() {
    try {
      const [healthData, categoryData, spotData, clusterData, regionData, voucherData, adData] = await Promise.all([
        request('/health'), request('/categories'), request('/spots'), request('/clusters'), request('/regions'), request('/vouchers'), request('/ads')
      ]);
      setHealth(healthData.database);
      setCategoriesData(categoryData);
      setSpots(spotData);
      setClusters(clusterData);
      setRegions(regionData);
      setVouchers(voucherData);
      setAds(adData);
      setError('');
    } catch (loadError) {
      setHealth('disconnected');
      setError(loadError.message);
    }
  }

  useEffect(() => { loadCore(); }, []);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [page]);

  const filteredSpots = useMemo(() => spots.filter((spot) => {
    const categoryMatches = !selectedCategory || Number(spot.categoryId) === Number(selectedCategory);
    const targetCategoryIds = activeGeoAddon?.categoryIds || activeAppliedPromo?.categoryIds || [];
    const promoCategoryMatches = Boolean(searchText) || Boolean(selectedCategory) || !targetCategoryIds.length || targetCategoryIds.includes(Number(spot.categoryId));
    const words = `${spot.name} ${spot.category} ${spot.address} ${spot.city}`.toLowerCase();
    return categoryMatches && promoCategoryMatches && words.includes(searchText.toLowerCase());
  }), [spots, selectedCategory, searchText, activeGeoAddon, activeAppliedPromo]);

  function navigate(nextPage) {
    setPage(nextPage);
    setMobileMenu(false);
    setActiveSpot(null);
    if (nextPage !== 'detail') setDetailSpot(null);
    if (!['selection', 'checkout'].includes(nextPage)) setBookingSpot(null);
    if (nextPage === 'admin') loadAdmin();
    if (nextPage === 'bookings' && user) loadBookings();
    if (nextPage === 'splits') loadSplits();
  }

  async function loadAdmin() {
    try {
      const [summary, rows] = await Promise.all([request('/admin/summary'), request('/admin/bookings')]);
      setAdminSummary(summary);
      setBookingRows(rows);
    } catch (loadError) { setError(loadError.message); }
  }

  async function loadBookings() {
    try { setBookingRows(await request('/bookings')); }
    catch (loadError) { setError(loadError.message); }
  }

  async function confirmPayment(bookingId, paymentMethod, details = {}) {
    const result = await request(`/bookings/${bookingId}/confirm-payment`, {
      method: 'PATCH',
      body: JSON.stringify({ paymentMethod, ...details })
    });
    await loadBookings();
    setNotice('Konfirmasi pembayaran tersimpan. WhatsApp admin siap dibuka.');
    return result;
  }

  useEffect(() => {
    if (!user || !['admin', 'mitra'].includes(user.role) || page !== 'admin') return undefined;
    const intervalId = window.setInterval(() => {
      Promise.all([request('/admin/summary'), request('/admin/bookings')])
        .then(([summary, rows]) => { setAdminSummary(summary); setBookingRows(rows); })
        .catch((refreshError) => setError(refreshError.message));
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, [page, user?.id, user?.role]);

  useEffect(() => {
    if (!user || page !== 'bookings') return undefined;
    const intervalId = window.setInterval(() => request('/bookings').then(setBookingRows).catch((refreshError) => setError(refreshError.message)), 15000);
    return () => window.clearInterval(intervalId);
  }, [page, user?.id]);

  async function loadSplits() {
    try { setSplitRows(await request('/splits')); }
    catch (loadError) { setError(loadError.message); }
  }

  function acceptLogin(logged) {
    setUser(logged);
    localStorage.setItem('serumpunspot-user', JSON.stringify(logged));
    setLoginOpen(false);
    setNotice(`Berhasil masuk sebagai ${logged.name}.`);
    setBookingType(activeAppliedPromo?.code === 'MAINBARENG'
      && [1, 2, 3].includes(Number(pendingSpot?.categoryId))
      && logged.role === 'mahasiswa' ? 'patungan_mahasiswa' : 'reguler');
    if (pendingSpot) {
      setBookingSpot(pendingSpot);
      setPendingSpot(null);
      setPage('selection');
    }
  }

  async function credentialLogin(credentials) {
    try {
      const logged = await request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
      acceptLogin(logged);
      if (page === 'bookings') await loadBookings();
      if (page === 'splits') await loadSplits();
      return logged;
    } catch (loginError) { setError(loginError.message); throw loginError; }
  }

  async function registerCustomer(details) {
    try {
      const logged = await request('/auth/register', { method: 'POST', body: JSON.stringify(details) });
      acceptLogin(logged);
      return logged;
    } catch (registerError) { setError(registerError.message); throw registerError; }
  }

  async function demoLogin(role) {
    try {
      const logged = await request('/demo-login', { method: 'POST', body: JSON.stringify({ role }) });
      acceptLogin(logged);
      if (page === 'bookings') await loadBookings();
      if (page === 'splits') await loadSplits();
    } catch (loginError) { setError(loginError.message); }
  }

  async function findSpots(overrides = {}) {
    setPage('search');
    const activeCategory = overrides.category === undefined ? selectedCategory : overrides.category;
    const activeCampus = overrides.clusterId === undefined ? campus : String(overrides.clusterId);
    const activeSearchText = overrides.q === undefined ? searchText : overrides.q;
    const params = new URLSearchParams();
    if (activeCategory) params.set('category', String(activeCategory));
    if (activeSearchText) params.set('q', activeSearchText);
    if (activeCampus !== 'all') params.set('clusterId', activeCampus);
    params.set('date', bookingDate);
    const cluster = clusters.find((item) => Number(item.id) === Number(activeCampus)) || clusters[0];
    const activeRadius = overrides.radius === undefined ? radius : overrides.radius;
    const activeSortOrder = overrides.sortOrder === undefined ? sortOrder : overrides.sortOrder;
    if ((activeRadius > 0 || activeSortOrder === 'distance') && cluster) {
      params.set('lat', String(cluster.latitude));
      params.set('lng', String(cluster.longitude));
      if (activeRadius > 0) params.set('radius', String(activeRadius));
    }
    const activePriceRange = overrides.priceRange === undefined ? priceRange : overrides.priceRange;
    const activeCapacity = overrides.capacity === undefined ? capacityFilter : overrides.capacity;
    if (activePriceRange) params.set('priceRange', activePriceRange);
    if (activeCapacity) params.set('capacity', activeCapacity);
    const activeFacilities = overrides.facilities === undefined ? facilityFilters : overrides.facilities;
    if (activeFacilities.length) params.set('facilities', activeFacilities.join(','));
    if (activeSortOrder !== 'recommended') params.set('sort', activeSortOrder);
    try {
      const result = await request(`/spots?${params.toString()}`);
      setSpots(result);
      setError('');
    } catch (loadError) { setError(loadError.message); }
  }

  async function updateAdminBooking(bookingId, status) {
    let adminNote = '';
    if (status === 'dibatalkan') {
      if (!window.confirm('Batalkan booking pelanggan ini? Jadwalnya akan kembali tersedia.')) return;
      adminNote = window.prompt('Masukkan alasan pembatalan untuk pelanggan:')?.trim() || '';
      if (!adminNote) {
        setNotice('Pembatalan dibatalkan karena alasan wajib diisi.');
        return;
      }
    }
    try {
      await request(`/admin/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, admin_note: adminNote })
      });
      setNotice(status === 'terkonfirmasi' ? 'Booking berhasil dikonfirmasi.' : 'Booking dibatalkan dan jadwal dibuka kembali.');
      await Promise.all([loadAdmin(), loadCore(), loadSplits()]);
    } catch (statusError) { setError(statusError.message); }
  }

  function toggleCompare(spotId) {
    setCompareIds((current) => {
      if (current.includes(Number(spotId))) return current.filter((id) => id !== Number(spotId));
      if (current.length >= 3) {
        setNotice('Bandingkan maksimal 3 tempat sekaligus.');
        return current;
      }
      return [...current, Number(spotId)];
    });
  }

  async function joinSplit(bookingId) {
    if (!user) {
      setLoginOpen(true);
      return;
    }
    if (user.role !== 'mahasiswa') {
      setNotice('Patungan terbuka hanya dapat diikuti oleh akun mahasiswa.');
      return;
    }
    try {
      await request(`/splits/${bookingId}/join`, { method: 'POST' });
      setNotice('Berhasil bergabung patungan. Rincian tagihan tersedia di Pesanan Saya.');
      await Promise.all([loadSplits(), loadBookings()]);
    } catch (joinError) { setError(joinError.message); }
  }

  async function cancelBooking(bookingId) {
    try {
      await request(`/bookings/${bookingId}/cancel`, { method: 'PATCH' });
      setNotice('Pesanan berhasil dibatalkan.');
      await loadBookings();
    } catch (cancelError) { setError(cancelError.message); }
  }

  async function submitReview(spotId) {
    const draft = reviewDrafts[spotId] || { rating: 5, wifiScore: 5, comment: '' };
    try {
      await request(`/spots/${spotId}/reviews`, {
        method: 'POST',
        body: JSON.stringify(draft)
      });
      setNotice('Ulasan berhasil dikirim. Terima kasih!');
      await Promise.all([loadBookings(), loadCore()]);
    } catch (reviewError) { setError(reviewError.message); }
  }

  function reserve(spot) {
    const nearbyAddonIds = activeGeoAddon && nearbyAds(spot, ads).some((ad) => Number(ad.id) === Number(activeGeoAddon.id))
      ? [Number(activeGeoAddon.id)]
      : [];
    setBookingAddonIds(nearbyAddonIds);
    const canSplit = activeAppliedPromo?.code === 'MAINBARENG'
      && [1, 2, 3].includes(Number(spot.categoryId))
      && user?.role === 'mahasiswa';
    setBookingType(canSplit ? 'patungan_mahasiswa' : 'reguler');
    if (!user) {
      setPendingSpot(spot);
      setLoginOpen(true);
      return;
    }
    setBookingSpot(spot);
    setBookingMessage('');
    setPage('selection');
  }

  function resetExplorationFilters(query = '') {
    setSelectedCategory(0);
    setSearchText(query);
    setCampus('all');
    setRadius(0);
    setPriceRange('');
    setCapacityFilter('');
    setFacilityFilters([]);
    setSortOrder('recommended');
    return findSpots({
      category: 0, q: query, clusterId: 'all', radius: 0, priceRange: '',
      capacity: '', facilities: [], sortOrder: 'recommended'
    });
  }

  function applyCampaignPromo(promo) {
    setActiveAppliedPromo(promo);
    setActiveGeoAddon(null);
    setActiveMerchantVoucher(null);
    setNotice(`${promo.code} aktif. Pilihan spot terkait sudah disiapkan.`);
    resetExplorationFilters();
  }

  function applyMerchantVoucher(voucher) {
    const merchant = String(voucher.merchant || '');
    const normalizedMerchant = merchant.toLowerCase();
    const isKopiPaman = normalizedMerchant.includes('kopi paman balunijuk');
    const isBalunijukSportsGround = normalizedMerchant.includes('lapangan olahraga desa balunijuk');
    const targetName = isKopiPaman ? 'Kopi Paman Balunijuk' :
      isBalunijukSportsGround ? 'Lapangan Olahraga Desa Balunijuk' : merchant;
    const discountLabel = isKopiPaman ? 'Diskon 25%' :
      isBalunijukSportsGround ? 'Potongan Rp20.000' : voucher.title || 'Voucher merchant lokal';
    setActiveAppliedPromo(null);
    setActiveGeoAddon(null);
    setActiveMerchantVoucher({ merchant: targetName, discountLabel, title: voucher.title });
    setNotice(`${targetName}: ${discountLabel} terpasang.`);
    resetExplorationFilters(targetName);
  }

  function applyGeoAddon(ad) {
    const packageName = ad.item || ad.business || 'Layanan lokal';
    setActiveAppliedPromo(null);
    setActiveMerchantVoucher(null);
    setActiveGeoAddon({
      ...ad,
      packageName,
      categoryIds: [5, 6],
      targetCategory: ['meeting-room', 'event-hall'],
      banner: `Layanan Geo-Addons aktif: ${packageName} — Pilih ruangan rapat atau gedung acara di bawah ini untuk bundel pemesanan lebih hemat!`
    });
    setNotice(`${packageName} aktif. Pilih ruangan rapat atau gedung acara.`);
    resetExplorationFilters();
  }

  async function openDetails(spot) {
    try {
      setDetailReturnPage(page === 'home' ? 'home' : 'search');
      setDetailSpot(await request(`/spots/${spot.id}`));
      setPage('detail');
    } catch (detailError) { setError(detailError.message); }
  }

  async function checkInBooking(value) {
    const trimmed = value.trim();
    const result = await request('/admin/bookings/check-in', {
      method: 'POST',
      body: JSON.stringify(trimmed.startsWith('SRMPQR1.')
        ? { token: trimmed }
        : { voucherCode: trimmed })
    });
    await Promise.all([loadAdmin(), loadCore()]);
    setNotice(`Check-in berhasil untuk ${result.customerName} · ${result.spot}.`);
    return result;
  }

  async function confirmBooking(event) {
    event.preventDefault();
    if (!user) { setLoginOpen(true); return; }
    if (Number(bookingTime.slice(0, 2)) + duration > 22) {
      setBookingMessage('Pilih durasi yang selesai sebelum pukul 22.00.');
      return;
    }
    try {
      const endTime = `${String((Number(bookingTime.slice(0, 2)) + duration) % 24).padStart(2, '0')}:${bookingTime.slice(3)}`;
      const result = await request('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          userId: user.id, spotId: bookingSpot.id, date: bookingDate, startTime: bookingTime,
          endTime,
          type: bookingType, addonIds: bookingAddonIds
        })
      });
      setPaymentBooking({
        id: result.id, spot: bookingSpot.name, date: bookingDate, startTime: bookingTime,
        endTime, total: result.total, type: bookingType, splitCode: result.splitCode,
        status: result.status, paymentStatus: 'waiting'
      });
      setBookingSpot(null);
      setBookingMessage('');
      setNotice('Jadwal berhasil dipesan. Lanjutkan ke instruksi pembayaran.');
      setPage('bookings');
      await Promise.all([loadCore(), loadBookings(), loadSplits()]);
    } catch (bookingError) { setBookingMessage(bookingError.message); }
  }

  async function createSpot(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const point = mapPoint || { lat: -2.0785, lng: 106.0858 };
    try {
      await request('/admin/spots', {
        method: 'POST',
        body: JSON.stringify({
          name: data.get('name'), address: data.get('address'), description: data.get('description'),
          categoryId: Number(data.get('categoryId')), longitude: point.lng, latitude: point.lat,
          price: Number(data.get('price')), capacity: Number(data.get('capacity'))
        })
      });
      setNotice('Spot baru ditambahkan dan wilayah terdeteksi otomatis.');
      event.currentTarget.reset();
      loadCore();
      loadAdmin();
    } catch (createError) { setError(createError.message); }
  }

  async function updateSpot(event, spotId, point) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await request(`/admin/spots/${spotId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.get('name'), address: form.get('address'), description: form.get('description'),
          categoryId: Number(form.get('categoryId')), longitude: point.lng, latitude: point.lat,
          price: Number(form.get('price')), capacity: Number(form.get('capacity'))
        })
      });
      setNotice('Perubahan spot berhasil disimpan.');
      await loadCore();
    } catch (updateError) { setError(updateError.message); }
  }

  async function updateCategory(categoryId, values) {
    try {
      await request(`/admin/categories/${categoryId}`, { method: 'PATCH', body: JSON.stringify(values) });
      setNotice('Kategori berhasil diperbarui.');
      await loadCore();
    } catch (updateError) { setError(updateError.message); }
  }

  async function verifyPartner(id, verified) {
    try {
      await request(`/admin/partners/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ verified }) });
      loadAdmin();
    } catch (verifyError) { setError(verifyError.message); }
  }

  async function verifyStudent(id, verified) {
    try {
      await request(`/admin/users/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ verified }) });
      setNotice('Status verifikasi KTM diperbarui.');
    } catch (verifyError) { setError(verifyError.message); }
  }

  async function createVoucher(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await request('/admin/vouchers', {
        method: 'POST',
        body: JSON.stringify({
          merchant: form.get('merchant'), title: form.get('title'), points: Number(form.get('points')),
          quota: Number(form.get('quota')), ktmOnly: form.get('ktmOnly') === 'on'
        })
      });
      setNotice('Voucher berhasil ditambahkan.');
      event.currentTarget.reset();
      await loadCore();
    } catch (voucherError) { setError(voucherError.message); }
  }

  async function createWalkin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await request('/admin/walkins', {
        method: 'POST',
        body: JSON.stringify({
          spotId: Number(form.get('spotId')), date: form.get('date'),
          startTime: form.get('startTime'), endTime: form.get('endTime')
        })
      });
      setNotice('Jadwal walk-in berhasil dikunci.');
      event.currentTarget.reset();
      await loadAdmin();
    } catch (walkinError) { setError(walkinError.message); }
  }

  async function createAd(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const point = mapPoint || { lat: -2.0785, lng: 106.0858 };
    try {
      await request('/admin/ads', {
        method: 'POST',
        body: JSON.stringify({
          item: form.get('item'), serviceType: form.get('serviceType'),
          description: form.get('description'), price: Number(form.get('price')),
          longitude: point.lng, latitude: point.lat
        })
      });
      setNotice('Layanan lokal berhasil ditambahkan.');
      event.currentTarget.reset();
      await loadCore();
    } catch (adError) { setError(adError.message); }
  }

  async function copyPromo(code) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`Kode ${code} disalin.`);
    } catch {
      setNotice(`Kode promo: ${code}`);
    }
  }

  const dbDisconnected = health === 'disconnected';
  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('home')} aria-label="SerumpunSpot beranda">
          <span className="brand-symbol"><MapPin size={22} fill="white" /></span>
          <span><b>serumpun<span>spot</span></b><small>Satu peta, semua ruang</small></span>
        </button>
        <button className="mobile-toggle icon-button" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={21} /></button>
        <nav className={mobileMenu ? 'nav-links nav-open' : 'nav-links'}>
          <button className={page === 'search' ? 'active' : ''} onClick={() => navigate('search')}><MapPin size={16} /> Eksplorasi peta</button>
          <button className={page === 'promos' ? 'active' : ''} onClick={() => navigate('promos')}><Sparkles size={16} /> Promo KTM</button>
          <button className={page === 'splits' ? 'active' : ''} onClick={() => navigate('splits')}><Users size={16} /> Patungan sewa</button>
          <button className={page === 'partner' ? 'active' : ''} onClick={() => navigate('partner')}><Plus size={16} /> Jadi mitra</button>
          {user && !['admin', 'mitra'].includes(user.role) && <button className={page === 'bookings' ? 'active' : ''} onClick={() => navigate('bookings')}><CalendarCheck size={16} /> Pesanan & jadwal</button>}
        </nav>
        <div className="nav-actions">
          {user?.role === 'mahasiswa' && <span className="points-pill"><GraduationCap size={15} /> {user.points} poin</span>}
          {user && <button className="avatar-button" onClick={() => navigate(user.role === 'admin' || user.role === 'mitra' ? 'admin' : 'bookings')}>{user.name.split(' ')[0]}</button>}
          <button className="login-button" onClick={() => user ? (localStorage.removeItem('serumpunspot-user'), setUser(null), setNotice('Anda telah keluar.')) : setLoginOpen(true)}>{user ? 'Keluar' : 'Masuk / Daftar'}</button>
        </div>
      </header>

      {dbDisconnected && <div className="connection-alert"><CircleHelp size={17} /> API/database belum terhubung: {error || 'pastikan MySQL aktif, database sudah diimpor, dan API berjalan di port 4000.'}</div>}
      {!dbDisconnected && error && <div className="connection-alert"><CircleHelp size={17} /> {error}</div>}
      {notice && <button className="notice-toast" onClick={() => setNotice('')}><Check size={16} /> {notice} <X size={15} /></button>}
      {page !== 'home' && <PageBreadcrumb page={page} spot={bookingSpot || detailSpot} navigate={navigate} />}

      {page === 'home' && <HomePage
        selectedHomeCategory={selectedCategory} setSelectedHomeCategory={setSelectedCategory}
        searchText={searchText} setSearchText={setSearchText} campus={campus} setCampus={setCampus}
        clusters={clusters}
        bookingDate={bookingDate} setBookingDate={setBookingDate} bookingTime={bookingTime} setBookingTime={setBookingTime}
        duration={duration} setDuration={setDuration} spots={spots} vouchers={vouchers} ads={ads}
        categoriesData={categoriesData} findSpots={findSpots} navigate={navigate} copyPromo={copyPromo} applyPromo={applyCampaignPromo}
        applyVoucher={applyMerchantVoucher} applyGeoAddon={applyGeoAddon}
        reserve={reserve} openDetails={openDetails} selectTime={setBookingTime} date={bookingDate} activeSpot={activeSpot} setActiveSpot={setActiveSpot}
        compareIds={compareIds} toggleCompare={toggleCompare} joinSplit={joinSplit}
        activeAppliedPromo={activeAppliedPromo} activeGeoAddon={activeGeoAddon} activeMerchantVoucher={activeMerchantVoucher}
      />}
      {page === 'search' && <SearchPage
        spots={filteredSpots} categoriesData={categoriesData} selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory} searchText={searchText} setSearchText={setSearchText}
        campus={campus} setCampus={setCampus} clusters={clusters} radius={radius} setRadius={setRadius}
        priceRange={priceRange} setPriceRange={setPriceRange} capacityFilter={capacityFilter} setCapacityFilter={setCapacityFilter}
        facilityFilters={facilityFilters} setFacilityFilters={setFacilityFilters} sortOrder={sortOrder} setSortOrder={setSortOrder}
        regions={regions} reserve={reserve} openDetails={openDetails} selectTime={setBookingTime}
        date={bookingDate} setDate={setBookingDate} activeSpot={activeSpot}
        setActiveSpot={setActiveSpot} reload={findSpots} compareIds={compareIds} toggleCompare={toggleCompare} joinSplit={joinSplit}
        activeAppliedPromo={activeAppliedPromo} activeGeoAddon={activeGeoAddon} activeMerchantVoucher={activeMerchantVoucher}
      />}
      {page === 'promos' && <PromosPage vouchers={vouchers} ads={ads} copyPromo={copyPromo} applyPromo={applyCampaignPromo} applyVoucher={applyMerchantVoucher} applyGeoAddon={applyGeoAddon} />}
      {page === 'splits' && <SplitBoard rows={splitRows} user={user} onJoin={joinSplit} onLogin={() => setLoginOpen(true)} />}
      {page === 'detail' && detailSpot && <DetailPage
        spot={detailSpot} ads={ads} date={bookingDate} onBack={() => setPage(detailReturnPage)}
        onBook={() => reserve(detailSpot)} onJoinSplit={joinSplit} onSelectTime={setBookingTime}
      />}
      {page === 'selection' && bookingSpot && <PackageSelectionPage
        spot={bookingSpot} ads={ads} date={bookingDate} setDate={setBookingDate} time={bookingTime}
        setTime={setBookingTime} duration={duration} setDuration={setDuration} type={bookingType}
        setType={setBookingType} addonIds={bookingAddonIds} setAddonIds={setBookingAddonIds}
        user={user} onJoinSplit={joinSplit} onBack={() => setPage(detailSpot ? 'detail' : 'search')}
        onContinue={() => setPage('checkout')}
      />}
      {page === 'checkout' && bookingSpot && <BookingConfirmationPage
        spot={bookingSpot} date={bookingDate} time={bookingTime} duration={duration} type={bookingType}
        addonIds={bookingAddonIds} ads={ads} message={bookingMessage}
        activeAppliedPromo={activeAppliedPromo} activeGeoAddon={activeGeoAddon} activeMerchantVoucher={activeMerchantVoucher}
        onBack={() => setPage('selection')} onSubmit={confirmBooking}
      />}
      {page === 'bookings' && <BookingsPage
        rows={bookingRows} user={user} onLogin={() => setLoginOpen(true)} onCancel={cancelBooking}
        reviewDrafts={reviewDrafts} setReviewDrafts={setReviewDrafts} onReview={submitReview}
        onOpenPayment={setPaymentBooking} onOpenQr={setQrBooking}
        onRebook={async (row) => {
          try { reserve(await request(`/spots/${row.spotId}`)); }
          catch (rebookError) { setError(rebookError.message); }
        }}
      />}
      {page === 'admin' && <AdminPage
        summary={adminSummary} bookings={bookingRows} categoriesData={categoriesData}
        clusters={clusters} spots={spots} ads={ads} vouchers={vouchers} currentRole={user?.role}
        onCreate={createSpot} onUpdateSpot={updateSpot} onUpdateCategory={updateCategory}
        onCreateAd={createAd} onCreateVoucher={createVoucher} onCreateWalkin={createWalkin}
        mapPoint={mapPoint} setMapPoint={setMapPoint} reload={loadAdmin}
        verifyPartner={verifyPartner} verifyStudent={verifyStudent} onUpdateBooking={updateAdminBooking}
        onCheckIn={checkInBooking}
      />}
      {page === 'partner' && <PartnerPage onLogin={() => setLoginOpen(true)} navigate={navigate} />}
      {page !== 'splits' && compareIds.length > 0 && <div className="compare-tray">
        <span><GitCompare size={17} /> {compareIds.length}/3 tempat dipilih</span>
        <button className="primary-button" onClick={() => setCompareOpen(true)}>Bandingkan</button>
        <button className="compare-clear" onClick={() => setCompareIds([])}>Hapus pilihan</button>
      </div>}
      <footer className="footer"><div className="footer-brand"><span className="brand-symbol small"><MapPin size={17} fill="white" /></span><b>serumpun<span>spot</span></b></div><span>Ruang terbaik untuk tumbuh bersama di Bangka Belitung.</span><span>© 2025 SerumpunSpot · Dibuat untuk ruang komunitas</span></footer>

      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onDemoLogin={demoLogin} onLogin={credentialLogin} onRegister={registerCustomer} clusters={clusters} />}
      {paymentBooking && <PaymentModal
        booking={paymentBooking} user={user} onClose={() => setPaymentBooking(null)}
        onConfirm={confirmPayment} onViewBookings={() => { setPaymentBooking(null); navigate('bookings'); }}
      />}
      {qrBooking && <BookingQRCodeModal booking={qrBooking} onClose={() => setQrBooking(null)} />}
      {compareOpen && <CompareModal
        spots={spots.filter((spot) => compareIds.includes(Number(spot.id)))}
        cluster={clusters.find((item) => Number(item.id) === Number(campus)) || clusters[0]}
        onClose={() => setCompareOpen(false)} onRemove={toggleCompare}
      />}
    </div>
  );
}

function HomePage(props) {
  const { selectedHomeCategory, setSelectedHomeCategory, searchText, setSearchText, campus, setCampus, clusters, bookingDate, setBookingDate, bookingTime, setBookingTime, duration, setDuration, spots, vouchers, ads, categoriesData, findSpots, navigate, copyPromo, applyPromo, applyVoucher, applyGeoAddon, reserve, openDetails, selectTime, compareIds, toggleCompare, joinSplit, activeAppliedPromo, activeGeoAddon, activeMerchantVoucher } = props;
  const campusCarouselRef = useRef(null);
  const homeSpotsRef = useRef(null);
  const datePopoverRef = useRef(null);
  const timePopoverRef = useRef(null);
  const [openSearchPopover, setOpenSearchPopover] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const [year, month] = (bookingDate || localDateString()).split('-').map(Number);
    return new Date(year, month - 1, 1);
  });
  const campusIcons = [GraduationCap, Building2, BookOpen, Building, Home, Map];
  const selectedHomeCategoryData = categoriesData.find((item) => Number(item.id) === Number(selectedHomeCategory));
  const selectedHomeCategoryKnown = categories.find((item) => item.id === Number(selectedHomeCategory));
  const activeHomeCategoryIds = activeGeoAddon?.categoryIds || activeAppliedPromo?.categoryIds || [];
  const homeSpots = selectedHomeCategory
    ? spots.filter((spot) => Number(spot.categoryId) === Number(selectedHomeCategory))
    : activeHomeCategoryIds.length
      ? spots.filter((spot) => activeHomeCategoryIds.includes(Number(spot.categoryId)))
      : activeMerchantVoucher
        ? spots.filter((spot) => spot.name.toLowerCase().includes(activeMerchantVoucher.merchant.toLowerCase()))
        : spots;
  const homeHeading = selectedHomeCategory
    ? selectedHomeCategoryKnown?.full || selectedHomeCategoryData?.name || 'Pilihan spot'
    : 'Ruang yang lagi populer';
  const homeSubtitle = selectedHomeCategory
    ? `Pilihan ${homeHeading.toLowerCase()} yang siap kamu pesan.`
    : 'Tempat favorit komunitas, dekat dan siap jadi bagian ceritamu.';
  function selectHomeCategory(categoryId) {
    setSelectedHomeCategory(categoryId);
    window.requestAnimationFrame(() => homeSpotsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  useEffect(() => {
    if (!openSearchPopover) return undefined;
    function closeOnOutsideClick(event) {
      if (!datePopoverRef.current?.contains(event.target) && !timePopoverRef.current?.contains(event.target)) {
        setOpenSearchPopover(null);
      }
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpenSearchPopover(null);
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [openSearchPopover]);
  const today = localDateString();
  const bookingDateLabel = bookingDate
    ? new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${bookingDate}T00:00:00`)).replace(/\./g, '')
    : 'Pilih tanggal';
  const calendarMonthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(calendarMonth);
  const calendarStartOffset = (new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay() + 6) % 7;
  const calendarDayCount = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const calendarCells = [
    ...Array.from({ length: calendarStartOffset }, (_, index) => ({ key: `blank-${index}`, day: null })),
    ...Array.from({ length: calendarDayCount }, (_, index) => ({ key: `day-${index + 1}`, day: index + 1 }))
  ];
  const startTimes = Array.from({ length: 33 }, (_, index) => {
    const totalMinutes = 6 * 60 + index * 30;
    return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
  });
  return <>
    <section className={`hero bg-[url('/photos/background-kepulauan.jpg')] bg-cover bg-center bg-no-repeat relative${openSearchPopover ? ' search-popover-open' : ''}`}>
      <div className="hero-overlay absolute inset-0 bg-gradient-to-b from-blue-900/60 to-black/50 pointer-events-none" aria-hidden="true" />
      <div className="hero-decor decor-one" /><div className="hero-decor decor-two" />
      <div className="hero-inner">
        <div className="hero-copy">
          <h1>Your Spot, Your Activity</h1>
          <p>Whatever your plan, we've got the spot!</p>
        </div>
        <div className="search-widget">
          <div className="search-tabs" role="tablist" aria-label="Pilih kategori spot">
            <button className={!selectedHomeCategory ? 'search-tab selected' : 'search-tab'} onClick={() => selectHomeCategory(0)} role="tab" aria-selected={!selectedHomeCategory}>
              Semua
            </button>
            {categoriesData.map((item) => {
              const known = categories.find((category) => category.id === Number(item.id));
              const Icon = known?.Icon || MapPin;
              return <button key={item.id} className={Number(selectedHomeCategory) === Number(item.id) ? 'search-tab selected' : 'search-tab'} onClick={() => selectHomeCategory(Number(item.id))} role="tab" aria-selected={Number(selectedHomeCategory) === Number(item.id)}>
                <span className="feature-icon-badge sky"><Icon size={18} /></span>{Number(item.id) === 7 ? 'Hidden gem' : known?.title || item.name.replace('Lapangan ', '')}
              </button>;
            })}
          </div>
          <div className="search-fields">
            <label className="field-box location-field cursor-pointer"><span className="field-icon"><MapPin size={19} /></span><span className="field-content"><small className="search-field-label text-[11px] font-semibold uppercase tracking-wider text-slate-500">KLASTER KAMPUS</small><select className="appearance-none bg-transparent focus:outline-none" value={campus} onChange={(event) => setCampus(event.target.value)}><option value="all">Semua Klaster Kampus &amp; Wilayah</option>{clusters.map((cluster) => <option key={cluster.id} value={cluster.id}>{cluster.singkatan} · {cluster.name}</option>)}</select></span><ChevronDown className="field-chevron pointer-events-none" size={16} /></label>
            <div className="field-box date-field-wrap" ref={datePopoverRef} onClick={() => setOpenSearchPopover(openSearchPopover === 'date' ? null : 'date')}>
              <span className="field-icon"><CalendarDays size={19} /></span>
              <button type="button" className="date-field-trigger field-content" aria-haspopup="dialog" aria-expanded={openSearchPopover === 'date'}>
                <small className="search-field-label text-[11px] font-semibold uppercase tracking-wider text-slate-500">TANGGAL</small>
                <span className="date-field-value">{bookingDateLabel}</span>
              </button>
              <ChevronDown className={`field-chevron date-field-chevron transition-transform duration-200 ${openSearchPopover === 'date' ? 'rotate-180' : ''}`} size={16} />
              {openSearchPopover === 'date' && <div className="calendar-popover" role="dialog" aria-label="Pilih tanggal" onClick={(event) => event.stopPropagation()}>
                <div className="calendar-header">
                  <button type="button" aria-label="Bulan sebelumnya" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}><ChevronLeft size={18} /></button>
                  <strong>{calendarMonthLabel}</strong>
                  <button type="button" aria-label="Bulan berikutnya" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}><ChevronRight size={18} /></button>
                </div>
                <div className="calendar-grid calendar-weekdays" aria-hidden="true">
                  {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => <span key={day}>{day}</span>)}
                </div>
                <div className="calendar-grid calendar-days">
                  {calendarCells.map(({ key, day }) => {
                    if (!day) return <span className="calendar-empty" key={key} aria-hidden="true" />;
                    const dateValue = localDateString(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
                    const selected = dateValue === bookingDate;
                    return <button type="button" key={key} className={selected ? 'calendar-day selected' : 'calendar-day'} disabled={dateValue < today} aria-pressed={selected} onClick={() => { setBookingDate(dateValue); setOpenSearchPopover(null); }}>{day}</button>;
                  })}
                </div>
              </div>}
            </div>
            <div className="field-box time-field time-field-wrap" ref={timePopoverRef} onClick={() => setOpenSearchPopover(openSearchPopover === 'time' ? null : 'time')}>
              <span className="field-icon"><Clock3 size={19} /></span>
              <button type="button" className="time-field-trigger time-field-content" aria-haspopup="dialog" aria-expanded={openSearchPopover === 'time'}>
                <small className="search-field-label text-[11px] font-semibold uppercase tracking-wider text-slate-500">JAM &amp; DURASI</small>
                <span className="time-field-value">{bookingTime.replace(':', '.')} · {duration} jam</span>
              </button>
              <ChevronDown className={`field-chevron time-field-chevron transition-transform duration-200 ${openSearchPopover === 'time' ? 'rotate-180' : ''}`} size={15} />
              {openSearchPopover === 'time' && <div className="time-popover max-h-64 overflow-y-auto shadow-xl rounded-xl border border-slate-200 bg-white" role="dialog" aria-label="Pilih jam mulai dan durasi" onClick={(event) => event.stopPropagation()}>
                <section className="time-option-section">
                  <h3>Jam mulai</h3>
                  <div className="time-option-list" role="listbox" aria-label="Jam mulai">
                    {startTimes.map((time) => <button type="button" role="option" aria-selected={bookingTime === time} key={time} className={bookingTime === time ? 'time-option selected' : 'time-option'} onClick={() => setBookingTime(time)}>{time.replace(':', '.')}</button>)}
                  </div>
                </section>
                <section className="time-option-section">
                  <h3>Durasi sewa</h3>
                  <div className="time-option-list" role="listbox" aria-label="Durasi sewa">
                    {Array.from({ length: 8 }, (_, index) => index + 1).map((hours) => <button type="button" role="option" aria-selected={duration === hours} key={hours} className={duration === hours ? 'time-option selected' : 'time-option'} onClick={() => setDuration(hours)}>{hours} jam</button>)}
                  </div>
                </section>
              </div>}
            </div>
            <button className="search-cta bg-[#FF5B00] text-white font-semibold rounded-xl px-6 min-h-[64px] inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap" onClick={findSpots}><Search size={20} /> Cari spot</button>
          </div>
        </div>
        <div className="hero-trust">
          <span><ShieldCheck size={14} /> Mitra terverifikasi</span>
          <span className="hero-trust-separator" aria-hidden="true" />
          <span><BadgeCheck size={14} /> Jadwal transparan</span>
          <span className="hero-trust-separator" aria-hidden="true" />
          <span><LocateFixed size={14} /> Jelajah dekat kampus</span>
        </div>
      </div>
    </section>

    <main className="content-wrap">
      <section className="campus-strip">
        <div><small>LOKASI FAVORIT</small><h2>Mulai dari klaster kampusmu</h2></div>
        <div className="campus-carousel">
          <div className="campus-chips" ref={campusCarouselRef}>{clusters.map((item, index) => {
            const CampusIcon = campusIcons[index % campusIcons.length];
            return <button key={item.id} onClick={() => { setCampus(String(item.id)); findSpots({ clusterId: item.id }); }} className={Number(campus) === Number(item.id) ? 'campus-chip active' : 'campus-chip'}><span className="feature-icon-badge aqua"><CampusIcon size={17} /></span>{campusShortName(item)} <ArrowRight size={14} /></button>;
          })}</div>
          <div className="campus-carousel-controls">
            <button type="button" aria-label="Geser daftar kampus ke kiri" onClick={() => campusCarouselRef.current?.scrollBy({ left: -300, behavior: 'smooth' })}><ChevronLeft size={17} /></button>
            <button type="button" aria-label="Geser daftar kampus ke kanan" onClick={() => campusCarouselRef.current?.scrollBy({ left: 300, behavior: 'smooth' })}><ChevronRight size={17} /></button>
          </div>
        </div>
      </section>

      <section className="section-block promo-section">
        <div className="section-heading"><div><span className="section-kicker">LEBIH UNTUNG BARENG</span><h2>Promo pilihan buat kamu</h2></div><button className="text-link" onClick={() => navigate('promos')}>Lihat semua <ArrowRight size={16} /></button></div>
        <PromoCampaignCards copyPromo={copyPromo} applyPromo={applyPromo} />
      </section>

      <section className="section-block" ref={homeSpotsRef}>
        <ActiveOfferBanner promo={activeAppliedPromo} addon={activeGeoAddon} voucher={activeMerchantVoucher} />
        <div className="section-heading"><div><span className="section-kicker">{selectedHomeCategory ? 'KATEGORI PILIHANMU' : 'DIPILIH UNTUKMU'}</span><h2>{homeHeading}</h2><p className="section-subtitle">{homeSubtitle}</p></div><button className="text-link" onClick={() => navigate('search')}>Jelajahi semua <ArrowRight size={16} /></button></div>
        {homeSpots.length ? <div className="spot-grid">{homeSpots.slice(0, 4).map((spot, index) => <SpotCard key={spot.id} spot={spot} index={index} reserve={reserve} openDetails={openDetails} selectTime={selectTime} date={bookingDate} compareIds={compareIds} toggleCompare={toggleCompare} joinSplit={joinSplit} />)}</div> : <EmptyState title="Belum ada spot di kategori ini" detail="Pilih kategori lain atau jelajahi semua spot di halaman Eksplorasi." />}
      </section>

      <section className="hidden-gem-band"><div className="gem-icon"><Gem size={22} /></div><div><span className="section-kicker">SEDIKIT DI LUAR PETA BIASA</span><h2>Temukan hidden gem lokal.</h2><p>Kedai tersembunyi, ruang kreatif, dan cerita menarik di sekitar kampus.</p></div><button className="white-cta" onClick={() => { setSelectedCategory(7); navigate('search'); }}>Jelajahi hidden gem <ArrowRight size={17} /></button><div className="gem-graphic"><Sparkles size={19} /></div></section>
      {!!vouchers.length && <section className="voucher-footnote"><Sparkles size={17} /><span><b>{vouchers.length} promo merchant lokal</b> menanti untuk kamu tukarkan.</span><button className="text-link" onClick={() => navigate('promos')}>Cek promonya <ArrowRight size={14} /></button></section>}
      {!!vouchers.length && <section className="section-block local-offers-section"><div className="section-heading"><div><span className="section-kicker">VOUCHER PARTNER PILIHAN</span><h2>Voucher merchant lokal</h2></div><button className="text-link" onClick={() => navigate('promos')}>Lihat semua <ArrowRight size={15} /></button></div><MerchantVoucherCards vouchers={vouchers} copyPromo={copyPromo} applyVoucher={applyVoucher} /></section>}
      {!!ads.length && <section className="section-block local-offers-section"><div className="section-heading"><div><span className="section-kicker">LAYANAN LOKAL DI SEKITARMU</span><h2>Lengkapi agendamu</h2></div><button className="text-link" onClick={() => navigate('promos')}>Lihat semua <ArrowRight size={15} /></button></div><GeoAddonCards ads={ads} applyGeoAddon={applyGeoAddon} /></section>}
    </main>
  </>;
}

function photoFor(spot) {
  const spotId = Number(spot.id);
  if (spot.imagePath?.startsWith('/photos/')) return spot.imagePath;
  if (Number.isInteger(spotId) && spotId > 0 && spotId <= 25) return `/photos/spot-${String(spotId).padStart(2, '0')}.jpg`;
  return fallbackPhotoFor(spot);
}

function fallbackPhotoFor(spot) {
  const fallbackIds = { 1: 5, 2: 8, 3: 12, 4: 15, 5: 18, 6: 20, 7: 23 };
  const photoId = fallbackIds[Number(spot.categoryId)] || 1;
  return `/photos/spot-${String(photoId).padStart(2, '0')}.jpg`;
}

function VenueImage({ spot, alt, className = '' }) {
  const fallback = fallbackPhotoFor(spot);
  return <img
    className={className}
    src={photoFor(spot)}
    alt={alt || spot.name || spot.category || 'Foto tempat SerumpunSpot'}
    loading="lazy"
    onError={(event) => {
      if (event.currentTarget.dataset.fallbackApplied !== 'true') {
        event.currentTarget.dataset.fallbackApplied = 'true';
        event.currentTarget.src = fallback;
      } else {
        event.currentTarget.onerror = null;
        event.currentTarget.src = '/photos/spot-01.jpg';
      }
    }}
  />;
}

function SpotCard({ spot, index = 0, reserve, openDetails, selectTime, date, compareIds = [], toggleCompare, joinSplit }) {
  const [availability, setAvailability] = useState(null);
  const [availabilityError, setAvailabilityError] = useState('');
  useEffect(() => {
    let active = true;
    setAvailability(null);
    setAvailabilityError('');
    const refreshSlots = () => request(`/spots/${spot.id}/slots?date=${date}`).then((result) => {
      if (active) setAvailability(result.slots);
    }).catch((error) => {
      if (active) setAvailabilityError(error.message);
    });
    refreshSlots();
    const intervalId = window.setInterval(refreshSlots, 15000);
    return () => { active = false; window.clearInterval(intervalId); };
  }, [spot.id, date]);
  const hasOpenSlot = availability?.some((slot) => ['available', 'open_split'].includes(slot.status));
  const freeSlotCount = availability?.filter((slot) => slot.status === 'available').length || 0;
  return <article className="spot-card">
    <div className={`spot-image spot-art-${index % 4}`}>
      <VenueImage spot={spot} className="spot-illustration" alt={`Foto ${spot.name}`} />
      <span className={hasOpenSlot ? 'available-pill' : 'available-pill unavailable'}><i /> {availability ? (hasOpenSlot ? `${freeSlotCount} slot tersedia` : 'Jadwal penuh') : 'Memeriksa slot'}</span>
      <button className={compareIds.includes(Number(spot.id)) ? 'compare-select selected' : 'compare-select'} aria-label="Bandingkan tempat" title="Bandingkan tempat" onClick={() => toggleCompare?.(spot.id)}><GitCompare size={15} /></button>
      <span className="image-label">{spot.category}</span>
    </div>
    <div className="spot-info"><div className="spot-title-line"><h3>{spot.name}</h3><div className="rating"><Star size={14} fill="currentColor" /> {Number(spot.rating || 4.8).toFixed(1)}</div></div>
      <p className="spot-address"><MapPin size={14} />{spot.address}</p>
      <div className="spot-meta"><span><Wifi size={14} /> Wi-Fi {Number(spot.wifi || 4.5).toFixed(1)}</span><span>·</span><span>{spot.city || 'Bangka Belitung'}</span></div>
      <div className="slot-row"><span>{availabilityError ? 'Jadwal tidak dapat dimuat' : availability ? '08:00–22:00' : 'Memuat jadwal...'}</span>
        <div className="slot-grid">{availability?.map((slot) => <button key={slot.time} disabled={!['available', 'open_split'].includes(slot.status)} onClick={() => slot.status === 'open_split' ? joinSplit?.(slot.bookingId) : selectTime?.(slot.time)} className={`slot-chip ${slot.status}`} title={['booked', 'occupied'].includes(slot.status) ? 'Slot sudah terisi' : slot.label} aria-label={`${slot.time} ${['booked', 'occupied'].includes(slot.status) ? 'Slot sudah terisi' : slot.label}`}>
          <span className={`slot-indicator ${slot.status === 'open_split' ? 'available' : slot.status}`} aria-hidden="true" /><b>{slot.time}</b>
        </button>)}</div>
      </div>
      <div className="spot-card-bottom"><div className="spot-price-group"><div className="spot-price" dangerouslySetInnerHTML={{ __html: pricePerHour(spot.price) }} />{googleMapsUrl(spot) && <a className="spot-map-link" href={googleMapsUrl(spot)} target="_blank" rel="noopener noreferrer"><MapPin size={14} /> Buka di Google Maps</a>}</div><span className="spot-actions"><button className="detail-button" onClick={() => openDetails(spot)}>Detail</button><button className="small-book-button" onClick={() => reserve(spot)}>Pesan <ArrowRight size={15} /></button></span></div>
    </div>
  </article>;
}

function SearchPage({ spots, categoriesData, selectedCategory, setSelectedCategory, searchText, setSearchText, campus, setCampus, clusters, radius, setRadius, priceRange, setPriceRange, capacityFilter, setCapacityFilter, facilityFilters, setFacilityFilters, sortOrder, setSortOrder, regions, reserve, openDetails, selectTime, date, setDate, activeSpot, setActiveSpot, reload, compareIds, toggleCompare, joinSplit, activeAppliedPromo, activeGeoAddon, activeMerchantVoucher }) {
  const [mapVisible, setMapVisible] = useState(true);
  const features = [
    ['wifi_fast', 'Wi-Fi kencang'], ['plugs', 'Banyak colokan'], ['ac', 'Full AC'],
    ['projector', 'Proyektor'], ['night', 'Buka malam'], ['ktm', 'Promo KTM']
  ];
  function toggleFeature(value) {
    const next = facilityFilters.includes(value)
      ? facilityFilters.filter((item) => item !== value)
      : [...facilityFilters, value];
    setFacilityFilters(next);
    reload({ facilities: next });
  }
  return <main className="search-page">
    <div className="search-page-header"><div><h1>Temukan ruang terbaikmu</h1><p>Lokasi, kegiatan, dan ruang komunitas di Bangka Belitung.</p></div><button className="outline-button" onClick={() => setMapVisible(!mapVisible)}><MapPin size={16} /> {mapVisible ? 'Sembunyikan peta' : 'Tampilkan peta'}</button></div>
    <div className="result-controls"><div className="inline-search"><Search size={17} /><input placeholder="Cari tempat atau aktivitas" value={searchText} onChange={(event) => setSearchText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && reload()} /><button onClick={reload}>Cari</button></div><select value={campus} onChange={(event) => setCampus(event.target.value)}><option value="all">Semua klaster kampus</option>{clusters.map((cluster) => <option key={cluster.id} value={cluster.id}>{cluster.singkatan} · {cluster.name}</option>)}</select><input className="date-filter" type="date" value={date} onChange={(event) => setDate(event.target.value)} /><select className="radius-filter" value={radius} onChange={(event) => setRadius(Number(event.target.value))}><option value="0">Semua jarak</option><option value="3000">Radius 3 km</option><option value="5000">Radius 5 km</option><option value="10000">Radius 10 km</option><option value="20000">Radius 20 km</option></select><button className="outline-button" onClick={reload}><Filter size={16} /> Terapkan</button></div>
    <div className="advanced-filters">
      <select aria-label="Rentang harga" value={priceRange} onChange={(event) => setPriceRange(event.target.value)}><option value="">Semua harga</option><option value="free">Gratis / hidden gem</option><option value="under50">Di bawah Rp50.000/jam</option><option value="50to100">Rp50.000–Rp100.000/jam</option><option value="over100">Di atas Rp100.000/jam</option></select>
      <select aria-label="Kapasitas" value={capacityFilter} onChange={(event) => setCapacityFilter(event.target.value)}><option value="">Semua kapasitas</option><option value="2to5">2–5 orang</option><option value="6to15">6–15 orang</option><option value="over20">Lebih dari 20 orang</option></select>
      <select aria-label="Urutkan tempat" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="recommended">Rekomendasi</option><option value="distance">Jarak terdekat</option><option value="price_asc">Harga termurah</option><option value="rating_desc">Rating tertinggi</option><option value="availability_desc">Slot tersedia terbanyak</option></select>
    </div>
    <div className="feature-filter-row">{features.map(([value, label]) => <label key={value} className={facilityFilters.includes(value) ? 'feature-filter active' : 'feature-filter'}><input type="checkbox" checked={facilityFilters.includes(value)} onChange={() => toggleFeature(value)} />{label}</label>)}</div>
    <div className="category-pills"><button className={!selectedCategory ? 'category-pill active' : 'category-pill'} onClick={() => { setSelectedCategory(0); reload({ category: 0 }); }}>Semua kategori</button>{categoriesData.map((item) => {
      const known = categories.find((category) => category.id === Number(item.id));
      const CategoryIcon = known?.Icon || MapPin;
      return <button key={item.id} className={Number(selectedCategory) === Number(item.id) ? 'category-pill active' : 'category-pill'} onClick={() => { const next = Number(selectedCategory) === Number(item.id) ? 0 : Number(item.id); setSelectedCategory(next); reload({ category: next }); }}><CategoryIcon size={18} /> {known?.title || item.name}</button>;
    })}</div>
    <div className={`results-layout ${mapVisible ? '' : 'list-only'}`}><section className="results-list"><ActiveOfferBanner promo={activeAppliedPromo} addon={activeGeoAddon} voucher={activeMerchantVoucher} /><div className="results-count"><b>{spots.length} tempat ditemukan</b><span><ArrowDownUp size={14} /> {sortOrder === 'recommended' ? 'Rekomendasi' : 'Urutan diperbarui'}</span></div>{spots.length ? spots.map((spot, index) => <SpotCard key={spot.id} spot={spot} index={index} reserve={reserve} openDetails={openDetails} selectTime={selectTime} date={date} compareIds={compareIds} toggleCompare={toggleCompare} joinSplit={joinSplit} />) : <EmptyState title="Tidak ada tempat yang cocok" detail="Ubah kata kunci atau pilih kategori lain." />}</section>
      {mapVisible && <div className="map-panel"><MapContainer center={FALLBACK_CENTER} zoom={12} scrollWheelZoom className="leaflet-map"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />{regions.map((region) => <Polygon key={region.id} positions={region.geometry.coordinates[0].map(([longitude, latitude]) => [latitude, longitude])} pathOptions={{ color: '#0194F3', weight: 1, fillColor: '#0194F3', fillOpacity: 0.045, dashArray: '5 5' }}><Popup>{region.district}, {region.city}</Popup></Polygon>)}{spots.filter((spot) => Number.isFinite(spot.latitude) && Number.isFinite(spot.longitude)).map((spot) => {
        const mapUrl = googleMapsUrl(spot);
        return <Marker key={spot.id} position={[spot.latitude, spot.longitude]} icon={pinIcon(spot.price)} eventHandlers={{ click: () => setActiveSpot(spot) }}><Popup><b>{spot.name}</b><br />{money(spot.price)} / jam<br />{mapUrl && <a className="map-popup-link" href={mapUrl} target="_blank" rel="noopener noreferrer">Buka di Google Maps <ExternalLink size={13} /></a>}</Popup></Marker>;
      })}</MapContainer><div className="map-caption"><span className="map-legend" /> {spots.length} spot ditampilkan · {regions.length} batas wilayah</div>{activeSpot && <div className="map-selection"><button onClick={() => setActiveSpot(null)}><X size={15} /></button><b>{activeSpot.name}</b><span>{activeSpot.category} · {money(activeSpot.price)}/jam</span></div>}</div>}
    </div>
  </main>;
}

function PromosPage({ vouchers, ads, copyPromo, applyPromo, applyVoucher, applyGeoAddon }) {
  return <main className="content-wrap interior-page">
    <div className="page-intro"><span className="section-kicker">PROMO LOKAL BANGKA BELITUNG</span><h1>Hemat lebih banyak, <span>jelajah lebih jauh.</span></h1><p>Penawaran istimewa dari ruang dan merchant lokal pilihan.</p></div>
    <h2 className="subheading">Promo spesial SerumpunSpot</h2><PromoCampaignCards copyPromo={copyPromo} applyPromo={applyPromo} />
    <h2 className="subheading">Voucher merchant lokal</h2>
    <MerchantVoucherCards vouchers={vouchers} copyPromo={copyPromo} applyVoucher={applyVoucher} />
    <h2 className="subheading">Layanan lokal di sekitarmu</h2>
    <GeoAddonCards ads={ads} applyGeoAddon={applyGeoAddon} />
  </main>;
}

function MerchantVoucherCards({ vouchers, copyPromo, applyVoucher }) {
  return <div className="voucher-grid">{vouchers.length ? vouchers.map((voucher) => <article className="voucher-card" key={voucher.id}>
    <div className="voucher-ticket"><Ticket size={21} /><small>SPOT DEAL</small></div>
    <div className="voucher-detail"><span>{voucher.merchant}</span><h3>{voucher.title}</h3><p>{voucher.points} poin · {voucher.quota} kuota {voucher.ktmOnly ? '· Khusus KTM' : ''}</p>
      <div className="voucher-actions"><button type="button" onClick={() => copyPromo(`SPOT${voucher.id}HEMAT`)}>Salin kode promo <Copy size={15} /></button><button type="button" className="voucher-use-button" onClick={() => applyVoucher(voucher)}>Gunakan di Spot <ArrowRight size={15} /></button></div>
    </div>
  </article>) : <EmptyState title="Belum ada voucher tersedia" detail="Impor data voucher seed untuk memunculkan promo." />}</div>;
}

function GeoAddonCards({ ads, applyGeoAddon }) {
  return <div className="ads-grid">{ads.map((ad) => {
    const isCatering = ad.type === 'geo_catering';
    const isEquipment = ad.type === 'sewa_perlengkapan';
    const AdIcon = isCatering ? Utensils : isEquipment ? Volume2 : Gem;
    const image = isCatering ? '/photos/spot-18.jpg' : isEquipment ? '/photos/spot-22.jpg' : '/photos/spot-14.jpg';
    const categoryLabel = isCatering ? 'Geo Catering' : isEquipment ? 'Sewa Perlengkapan' : ad.type.replaceAll('_', ' ');
    return <article className="ad-card geo-addon-card" key={ad.id}>
      <div className="geo-addon-cover"><img src={image} alt={categoryLabel} /><span className="ad-type"><AdIcon size={13} /> {categoryLabel}</span></div>
      <div className="geo-addon-content"><h3>{ad.item}</h3><p>{ad.business}</p><div className="geo-addon-price"><small>Harga layanan</small><b>{money(ad.price)}{isCatering ? ' / box' : ''}</b></div>
        <div className="geo-addon-perforation" aria-hidden="true" />
        <button type="button" className="geo-addon-action" onClick={() => applyGeoAddon(ad)}>Pesan Ruang + Layanan <ArrowRight size={15} /></button>
      </div>
    </article>;
  })}</div>;
}

function PaymentStatusBadge({ row }) {
  const paymentStatus = row.paymentStatus || (
    ['terkonfirmasi', 'selesai'].includes(row.status) ? 'paid' :
      row.status === 'dibatalkan' ? 'cancelled' :
        row.status === 'patungan_berjalan' ? 'split_open' : 'waiting'
  );
  const labels = {
    paid: 'Sudah Dibayar / Terkonfirmasi',
    awaiting_verification: `Menunggu Verifikasi Bayar${row.paymentMethod ? ` · ${row.paymentMethod}` : ''}`,
    split_open: 'Patungan Berjalan',
    cancelled: 'Dibatalkan',
    waiting: 'Menunggu Pembayaran'
  };
  return <span className={`payment-status-badge ${paymentStatus}`}>{labels[paymentStatus] || labels.waiting}</span>;
}

function BookingsPage({ rows, user, onLogin, onCancel, reviewDrafts, setReviewDrafts, onReview, onOpenPayment, onOpenQr, onRebook }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const [reviewOpenId, setReviewOpenId] = useState(null);
  const tabs = [
    ['all', 'Semua'],
    ['waiting', 'Menunggu Bayar'],
    ['ready', 'Siap Digunakan (QR)'],
    ['done', 'Selesai / Ulasan'],
    ['cancelled', 'Dibatalkan']
  ];
  if (!user) return <main className="content-wrap interior-page"><EmptyState title="Masuk untuk melihat pesananmu" detail="Semua jadwal dan kode patunganmu ada di sini." action={<button className="primary-button" onClick={onLogin}>Masuk sekarang</button>} /></main>;
  const normalizedQuery = query.trim().toLowerCase();
  const visibleRows = rows.filter((row) => {
    const matchesTab = tab === 'all' ||
      (tab === 'waiting' && ['menunggu_pembayaran', 'patungan_berjalan'].includes(row.status)) ||
      (tab === 'ready' && row.status === 'terkonfirmasi') ||
      (tab === 'done' && row.status === 'selesai') ||
      (tab === 'cancelled' && row.status === 'dibatalkan');
    const matchesQuery = !normalizedQuery ||
      `${row.spot} SRMP-${String(row.id).padStart(6, '0')} ${row.category || ''}`.toLowerCase().includes(normalizedQuery);
    return matchesTab && matchesQuery;
  });
  return <main className="content-wrap interior-page bookings-page"><div className="page-intro"><span className="section-kicker">AKTIVITASMU</span><h1>Pesanan & jadwal</h1><p>Tiket digital, status pembayaran, anggota patungan, dan riwayat booking.</p></div>
    <label className="booking-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama tempat atau kode E-Voucher..." /></label>
    <div className="booking-tabs" role="tablist">{tabs.map(([value, label]) => <button key={value} role="tab" aria-selected={tab === value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}>{label}</button>)}</div>
    <div className="booking-cards">{visibleRows.map((row) => {
    const draft = reviewDrafts[row.spotId] || { rating: 5, wifiScore: 5, comment: '' };
    const code = `SRMP-${String(row.id).padStart(6, '0')}`;
    return <article className="booking-card" key={row.id}>
      <div className="booking-card-heading"><div><span className="booking-category">{row.category || 'Tempat pilihan'}</span><h2>{row.spot}</h2></div><PaymentStatusBadge row={row} /></div>
      <div className="booking-card-content">
        <VenueImage spot={{ id: row.spotId, categoryId: row.categoryId, imagePath: row.imagePath }} alt={`Foto ${row.spot}`} />
        <div className="booking-card-details"><span><CalendarDays size={15} /> {String(row.date).slice(0, 10)}</span><span><Clock3 size={15} /> {String(row.startTime).slice(0, 5)}–{String(row.endTime).slice(0, 5)}</span><span><Ticket size={15} /> {row.type === 'patungan_mahasiswa' ? `Patungan · ${row.splitCode || code}` : `Reguler · ${code}`}</span>{row.paymentMethod && <small>Metode bayar: {row.paymentMethod}</small>}</div>
        <div className="booking-card-total"><small>Total pembayaran</small><b>{money(row.total)}</b></div>
      </div>
      {row.participants?.length > 0 && <div className="booking-extras"><b>Kode patungan: {row.splitCode}</b><span>{row.participants.length} anggota · pembayaran per peserta tercatat terpisah</span>{row.participants.map((participant, index) => <small key={`${row.id}-${index}`}>{participant.name} · {money(participant.amount)} + {money(participant.platformFee)} layanan · {participant.paymentStatus}</small>)}</div>}
      <div className="booking-card-actions">
        <button className="outline-button" onClick={() => onRebook(row)}><RotateCw size={14} /> Pesan Lagi</button>
        {row.status === 'terkonfirmasi' && row.checkInToken && <button className="primary-button" onClick={() => onOpenQr(row)}><QrCode size={15} /> Tampilkan QR Code</button>}
        {['menunggu_pembayaran', 'patungan_berjalan'].includes(row.status) && <button className="primary-button" onClick={() => onOpenPayment(row)}><CircleDollarSign size={15} /> Lanjut Bayar</button>}
        {row.status === 'menunggu_pembayaran' && <button className="cancel-booking" onClick={() => onCancel(row.id)}>Batalkan</button>}
        {row.status === 'selesai' && !row.reviewed && <button className="outline-button" onClick={() => setReviewOpenId(reviewOpenId === row.id ? null : row.id)}><Star size={14} /> Tulis Ulasan</button>}
        {row.status === 'selesai' && row.reviewed && <span className="review-sent"><Check size={14} /> Ulasan terkirim</span>}
      </div>
      {row.status === 'selesai' && !row.reviewed && <div className="quick-review">
        <b>Ulasan cepat</b><div className="quick-review-stars" aria-label="Pilih rating dari 1 sampai 5">{[1, 2, 3, 4, 5].map((value) => <button type="button" key={value} aria-label={`${value} bintang`} className={value <= draft.rating ? 'selected' : ''} onClick={() => setReviewDrafts({ ...reviewDrafts, [row.spotId]: { ...draft, rating: value, wifiScore: draft.wifiScore || value } })}><Star size={19} fill="currentColor" /></button>)}</div>
        {reviewOpenId === row.id && <form className="quick-review-form" onSubmit={(event) => { event.preventDefault(); onReview(row.spotId); }}>
          <label>Skor Wi-Fi<select value={draft.wifiScore} onChange={(event) => setReviewDrafts({ ...reviewDrafts, [row.spotId]: { ...draft, wifiScore: Number(event.target.value) } })}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}</select></label>
          <textarea maxLength="500" placeholder="Ceritakan pengalamanmu..." value={draft.comment} onChange={(event) => setReviewDrafts({ ...reviewDrafts, [row.spotId]: { ...draft, comment: event.target.value } })} />
          <button className="outline-button" type="submit">Kirim ulasan</button>
        </form>}
      </div>}
    </article>;
  })}{!visibleRows.length && <EmptyState title={rows.length ? 'Tidak ada pesanan yang cocok' : 'Belum ada pesanan'} detail={rows.length ? 'Coba kata kunci atau tab status lain.' : 'Yuk temukan ruang untuk kegiatanmu berikutnya.'} />}</div></main>;
}

function BookingQRCodeModal({ booking, onClose }) {
  const code = `SRMP-${String(booking.id).padStart(6, '0')}`;
  if (!booking.checkInToken) return null;
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="qr-ticket-modal">
    <button className="modal-close" onClick={onClose} aria-label="Tutup QR"><X size={19} /></button>
    <span className="section-kicker">E-VOUCHER SERUMPUNSPOT</span><h2>QR Code Check-In</h2>
    <p>Tunjukkan kode ini kepada pengelola saat tiba di tempat.</p>
    <div className="booking-qr"><QRCodeSVG value={booking.checkInToken} size={224} level="H" includeMargin /></div>
    <strong>{code}</strong><b>{booking.spot}</b>
    <span>{String(booking.date).slice(0, 10)} · {String(booking.startTime).slice(0, 5)}–{String(booking.endTime).slice(0, 5)}</span>
    <small>QR unik dan terenkripsi. Kode hanya berlaku untuk booking yang sudah terkonfirmasi.</small>
  </section></div>;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  input.remove();
  if (!copied) throw new Error('Clipboard tidak tersedia di browser ini.');
}

function PaymentModal({ booking, user, onClose, onConfirm, onViewBookings }) {
  const [methods, setMethods] = useState([]);
  const [adminWhatsappNumber, setAdminWhatsappNumber] = useState('6281367285893');
  const [selectedId, setSelectedId] = useState('bank_bca');
  const [step, setStep] = useState('method');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(booking.paymentStatus === 'awaiting_verification');
  const [payerName, setPayerName] = useState('');
  const [reference, setReference] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const alreadyPaid = ['terkonfirmasi', 'selesai'].includes(booking.status);
  const selectedMethod = methods.find((method) => method.id === selectedId);
  const displayWhatsappNumber = adminWhatsappNumber.startsWith('62') ? `0${adminWhatsappNumber.slice(2)}` : adminWhatsappNumber;
  const groups = [
    { title: 'QRIS All Payment', ids: ['qris'], Icon: QrCode },
    { title: 'Transfer Bank', ids: ['bank_bca', 'bank_bri', 'bank_bni', 'bank_mandiri', 'bank_sumselbabel'], Icon: Landmark },
    { title: 'E-Wallet', ids: ['wallet_dana', 'wallet_ovo', 'wallet_gopay', 'wallet_shopeepay'], Icon: Wallet },
    { title: 'Bayar di Tempat', ids: ['cash'], Icon: Banknote }
  ];
  useEffect(() => {
    request('/payment-methods').then((result) => {
      setMethods(result.methods);
      setAdminWhatsappNumber(result.adminWhatsappNumber || '6281367285893');
      const previousMethod = result.methods.find((method) => method.label === booking.paymentMethod);
      if (previousMethod) setSelectedId(previousMethod.id);
      else setSelectedId(result.methods.find((method) => method.configured)?.id || '');
    }).catch((loadError) => setError(loadError.message));
  }, [booking.id, booking.paymentMethod]);
  function paymentMessage(method) {
    return [
      'Halo Admin SerumpunSpot, saya ingin konfirmasi pembayaran booking:',
      `- Kode Booking: #${booking.id}`,
      `- Nama Pemesan: ${user?.name || 'Pelanggan SerumpunSpot'}`,
      `- Tempat: ${booking.spot}`,
      `- Jadwal: ${String(booking.date).slice(0, 10)}, ${String(booking.startTime).slice(0, 5)} - ${String(booking.endTime).slice(0, 5)}`,
      `- Total Bayar: ${money(booking.total)}`,
      `- Metode Bayar: ${method.label}`,
      payerName.trim() && `- Nama Pengirim: ${payerName.trim()}`,
      reference.trim() && `- Referensi: ${reference.trim()}`,
      paymentNote.trim() && `- Catatan: ${paymentNote.trim()}`,
      'Mohon segera diverifikasi ya, terima kasih.'
    ].filter(Boolean).join('\n');
  }
  async function copyValue(value, label) {
    try {
      await copyText(value);
      setMessage(`${label} berhasil disalin.`);
      setError('');
    } catch (copyError) { setError(copyError.message); }
  }
  async function submitPayment(openWhatsApp = false) {
    if (!selectedMethod?.configured) return;
    const pendingWindow = openWhatsApp ? window.open('about:blank', '_blank') : null;
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(booking.id, selectedMethod.id, { payerName, reference, note: paymentNote });
      setConfirmed(true);
      const url = `https://wa.me/${adminWhatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(paymentMessage(selectedMethod))}`;
      if (pendingWindow && !pendingWindow.closed) {
        pendingWindow.opener = null;
        pendingWindow.location.href = url;
      }
      setStep('success');
      setMessage('Konfirmasi pembayaran berhasil dicatat dan menunggu verifikasi admin.');
    } catch (confirmError) {
      if (pendingWindow && !pendingWindow.closed) pendingWindow.close();
      setError(confirmError.message);
    } finally { setSubmitting(false); }
  }
  const whatsappAskLink = selectedMethod
    ? `https://wa.me/${adminWhatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(paymentMessage(selectedMethod))}`
    : '';
  const statusRow = { ...booking, paymentStatus: confirmed ? 'awaiting_verification' : booking.paymentStatus };
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    {step === 'success'
      ? <section className="payment-success-modal" role="dialog" aria-modal="true" aria-labelledby="payment-success-title">
        <button className="modal-close" onClick={onClose} aria-label="Tutup"><X size={19} /></button>
        <span className="payment-success-icon"><Check size={38} strokeWidth={3} /></span>
        <span className="section-kicker">KONFIRMASI TERCATAT</span>
        <h2 id="payment-success-title">Transaksi Berhasil!</h2>
        <p>Konfirmasi pembayaran sudah tersimpan dan sedang menunggu verifikasi admin. QR check-in tersedia setelah booking dikonfirmasi.</p>
        <div className="payment-success-summary"><span>Kode booking <b>SRMP-{String(booking.id).padStart(6, '0')}</b></span><span>Nominal <b>{money(booking.total)}</b></span><span>Metode <b>{selectedMethod?.label}</b></span></div>
        {whatsappAskLink && <a className="whatsapp-send-button" href={whatsappAskLink} target="_blank" rel="noopener noreferrer">Kirim konfirmasi ke WhatsApp Admin ({displayWhatsappNumber}) <MessageCircle size={16} /></a>}
        <button className="primary-button" onClick={onViewBookings}>Lihat E-Voucher & QR Code <ArrowRight size={17} /></button>
      </section>
      : <section className="payment-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title">
      <button className="modal-close" onClick={onClose}><X size={19} /></button>
      <div className="payment-stepper"><span><Check size={13} /> 1 Pesan</span><i className={step === 'payment' ? 'step-done' : ''} /><b className={step === 'payment' ? 'step-current' : ''}><span>2</span> Bayar</b></div>
      <span className="section-kicker">INSTRUKSI PEMBAYARAN</span><h2 id="payment-title">Selesaikan pesananmu</h2>
      <div className="payment-receipt">
        <div><small>KODE BOOKING / E-VOUCHER</small><b>SRMP-{String(booking.id).padStart(6, '0')}</b></div>
        <div><small>TEMPAT & JADWAL</small><b>{booking.spot}</b><span>{String(booking.date).slice(0, 10)} · {String(booking.startTime).slice(0, 5)}–{String(booking.endTime).slice(0, 5)}</span></div>
        <div><small>METODE BOOKING</small><b>{booking.type === 'patungan_mahasiswa' ? 'Patungan Mahasiswa' : 'Reguler'}</b></div>
        <div className="payment-total"><small>TOTAL TAGIHAN</small><b>{money(booking.total)}</b></div>
      </div>
      <PaymentStatusBadge row={statusRow} />
      {(confirmed ? selectedMethod?.label : booking.paymentMethod) && <span className="payment-method-tag">Metode dipilih: {confirmed ? selectedMethod?.label : booking.paymentMethod}</span>}
      {error && <p className="error-message" role="alert">{error}</p>}
      {alreadyPaid
        ? <div className="payment-already-paid"><BadgeCheck size={22} /><div><b>Pembayaran telah dikonfirmasi pengelola.</b><span>E-Voucher dan QR check-in tersedia di Pesanan & Jadwal.</span></div></div>
        : step === 'method'
          ? <>
            <h3>Pilih metode pembayaran</h3>
            <div className="payment-method-groups">
              {groups.map((group) => {
                const Icon = group.Icon;
                const groupMethods = group.ids.map((id) => methods.find((method) => method.id === id)).filter(Boolean);
                if (!groupMethods.length) return null;
                return <section className="payment-method-group" key={group.title}>
                  <h4><span><Icon size={18} /></span>{group.title}</h4>
                  {groupMethods.map((method) => {
                    const destination = [method.destination, method.accountName && `a.n. ${method.accountName}`].filter(Boolean).join(' · ');
                    const details = method.configured
                      ? [method.description, destination].filter(Boolean).join(' · ')
                      : `${method.description} QR asli belum tersedia.`;
                    return <div className={`payment-method-option ${selectedId === method.id ? 'selected' : ''} ${method.configured ? '' : 'unavailable'}`} key={method.id}>
                      <label><input type="radio" name="payment-method" value={method.id} disabled={!method.configured} checked={selectedId === method.id} onChange={() => { setSelectedId(method.id); setMessage(''); }} /><span><b>{method.label}</b><small>{details}</small></span></label>
                      <button className="copy-destination" disabled={!method.configured || !method.destination} onClick={() => copyValue(method.destination, 'Nomor tujuan')}><Copy size={15} /> Salin</button>
                    </div>;
                  })}
                </section>;
              })}
            </div>
            <div className="payment-modal-actions">
              <button className="primary-button traveloka-primary-button payment-next-button" disabled={alreadyPaid || !selectedMethod?.configured} onClick={() => { setStep('payment'); setError(''); }}>{alreadyPaid ? 'Pembayaran sudah terkonfirmasi' : 'Lanjut ke Pembayaran (Next)'} <ArrowRight size={17} /></button>
            </div>
          </>
          : <>
            <div className="payment-details-step">
              <div className="payment-step-heading"><button className="outline-button" onClick={() => setStep('method')}><ChevronLeft size={17} /> Ganti metode</button><b>{selectedMethod?.label}</b></div>
              <div className="payment-copy-row"><div><small>TOTAL TAGIHAN (TANPA BIAYA TAMBAHAN)</small><b>{money(booking.total)}</b></div><button className="outline-button" onClick={() => copyValue(String(Math.round(Number(booking.total))), 'Nominal pembayaran')}><Copy size={16} /> Salin Nominal</button></div>
              <div className="payment-copy-row"><div><small>{selectedMethod?.id === 'qris' ? 'NMID / TUJUAN QRIS' : 'NOMOR TUJUAN PEMBAYARAN'}</small><b>{selectedMethod?.destination}</b><span>{selectedMethod?.accountName ? `a.n. ${selectedMethod.accountName}` : selectedMethod?.description}</span></div><button className="outline-button" onClick={() => copyValue(selectedMethod?.destination || '', 'Nomor tujuan')}><Copy size={16} /> Salin Nomor Tujuan</button></div>
              {selectedMethod?.id === 'qris'
                ? selectedMethod.imageUrl
                  ? <img className="qris-image payment-qris-image" src={selectedMethod.imageUrl} alt="QRIS pembayaran SerumpunSpot" />
                  : <p className="payment-qris-note">NMID saja tidak dapat dipakai untuk membuat QR pembayaran. QRIS dinonaktifkan sampai gambar/payload QR asli tersedia; silakan gunakan transfer bank atau e-wallet.</p>
                : <p className="payment-no-fee-note">Jumlah di atas sama dengan total pesanan. Tidak ada biaya tersembunyi atau kode unik tambahan.</p>}
              <div className="payment-detail-fields">
                <label>Nama pengirim (opsional)<input maxLength="160" value={payerName} onChange={(event) => setPayerName(event.target.value)} placeholder="Nama sesuai rekening / e-wallet" /></label>
                <label>Nomor referensi (opsional)<input maxLength="160" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Nomor referensi transfer" /></label>
                <label>Catatan transfer (opsional)<textarea maxLength="160" value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} placeholder="Catatan tambahan untuk admin" rows="2" /></label>
              </div>
              {message && <p className="success-message">{message}</p>}
            </div>
            <div className="payment-modal-actions">
              <button className="primary-button traveloka-primary-button payment-confirm-button" disabled={submitting || !selectedMethod?.configured} onClick={() => submitPayment(false)}>{submitting ? 'Menyimpan konfirmasi...' : 'Konfirmasi Pembayaran Sekarang'} <Check size={17} /></button>
              <button className="whatsapp-send-button" disabled={submitting || !selectedMethod?.configured} onClick={() => submitPayment(true)}>{submitting ? 'Menyimpan konfirmasi...' : `Minta Detail Pembayaran via WhatsApp (${displayWhatsappNumber})`} <MessageCircle size={17} /></button>
              <button className="outline-button" disabled={!selectedMethod} onClick={() => selectedMethod && copyValue(paymentMessage(selectedMethod), 'Pesan konfirmasi')}><Copy size={16} /> Salin Pesan Konfirmasi</button>
            </div>
          </>}
      <div className="payment-help-card">
        <a className="payment-help-method" href={`https://wa.me/${adminWhatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(`Halo Admin SerumpunSpot, mohon informasi metode pembayaran untuk booking #${booking.id} (${booking.spot}).`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Tanya admin metode pembayaran</a>
        <a className="payment-help-contact" href={`https://wa.me/${adminWhatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(`Halo Admin SerumpunSpot, mohon bantuan untuk booking #${booking.id}.`)}`} target="_blank" rel="noopener noreferrer">Butuh bantuan? Hubungi Admin SerumpunSpot (<strong>{displayWhatsappNumber}</strong>)</a>
      </div>
    </section>}
  </div>;
}

function SplitBoard({ rows, user, onJoin, onLogin }) {
  return <main className="content-wrap interior-page"><div className="page-intro"><span className="section-kicker">MAIN BARENG, BAYAR BARENG</span><h1>Papan patungan terbuka</h1><p>Gabung jadwal olahraga atau ruang rapat yang masih mencari anggota.</p></div>
    <div className="split-board">{rows.map((row) => <article className="split-card" key={row.id}>
      <div className="split-card-art"><VenueImage spot={{ id: row.spotId, categoryId: row.categoryId }} alt={`Foto ${row.spot}`} /><span>{row.category}</span></div>
      <div className="split-card-content"><div className="split-card-title"><h2>{row.spot}</h2><span className="open-split-tag"><CircleDot size={12} /> Slot patungan terbuka</span></div>
        <p>{String(row.date).slice(0, 10)} · {String(row.startTime).slice(0, 5)}–{String(row.endTime).slice(0, 5)}</p>
        <div className="split-progress"><span>{row.participants} dari {row.maxParticipants} orang</span><b>{row.remaining} kuota tersisa</b><div><i style={{ width: `${Math.min(100, row.participants / row.maxParticipants * 100)}%` }} /></div></div>
        <div className="split-card-bottom flex flex-wrap items-end justify-between gap-4 pt-2"><span>Estimasi per orang <b>{money(row.perPerson)}</b> <small>(termasuk layanan Rp1.000)</small></span><button className="primary-button split-join-button" disabled={Boolean(user) && user.role !== 'mahasiswa'} onClick={() => user ? onJoin(row.id) : onLogin()}>{!user ? 'Masuk untuk gabung' : user.role === 'mahasiswa' ? 'Gabung patungan' : 'Khusus mahasiswa'}</button></div>
      </div>
    </article>)}
    {!rows.length && <EmptyState title="Belum ada patungan terbuka" detail="Cek kembali nanti atau mulai patungan saat memesan lapangan." />}
    </div>
  </main>;
}

function CompareModal({ spots, cluster, onClose, onRemove }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="compare-modal">
    <button className="modal-close" onClick={onClose}><X size={19} /></button><span className="section-kicker">BANDINGKAN PILIHANMU</span><h2>Mana yang paling cocok?</h2>
    {!spots.length ? <EmptyState title="Tempat pembanding tidak ditemukan" detail="Pilih kembali spot dari hasil pencarian." /> : <div className="compare-table-wrap"><table className="compare-table"><thead><tr><th>Perbandingan</th>{spots.map((spot) => <th key={spot.id}><VenueImage spot={spot} alt={`Foto ${spot.name}`} /><b>{spot.name}</b><button onClick={() => onRemove(spot.id)}>Hapus</button></th>)}</tr></thead><tbody>
      <tr><th>Harga / jam</th>{spots.map((spot) => <td key={spot.id}>{money(spot.price)}</td>)}</tr>
      <tr><th>Jarak dari {cluster?.singkatan || 'kampus'}</th>{spots.map((spot) => <td key={spot.id}>{cluster ? `${distanceKm(cluster, spot).toFixed(1)} km` : '—'}</td>)}</tr>
      <tr><th>Kapasitas</th>{spots.map((spot) => <td key={spot.id}>{spot.capacity} orang</td>)}</tr>
      <tr><th>Rating / Wi-Fi</th>{spots.map((spot) => <td key={spot.id}><Star size={12} fill="currentColor" /> {Number(spot.rating).toFixed(1)} · Wi-Fi {Number(spot.wifi).toFixed(1)}</td>)}</tr>
      <tr><th>Fasilitas utama</th>{spots.map((spot) => <td key={spot.id}>{Object.entries(spot.facilities || {}).filter(([, value]) => value === true).map(([name]) => name.replaceAll('_', ' ')).slice(0, 5).join(', ') || '—'}</td>)}</tr>
    </tbody></table></div>}
    <button className="outline-button compare-done" onClick={onClose}>Selesai membandingkan</button>
  </section></div>;
}

function BookingActivityList({ bookings, onUpdateBooking, limit }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const statusOptions = [
    ['all', 'Semua'], ['menunggu_pembayaran', 'Menunggu Pembayaran'], ['patungan_berjalan', 'Patungan Berjalan'],
    ['terkonfirmasi', 'Terkonfirmasi'], ['dibatalkan', 'Dibatalkan']
  ];
  const visibleRows = (bookings || []).filter((row) => statusFilter === 'all' || row.status === statusFilter).slice(0, limit || undefined);
  return <div className="booking-activity-list">
    {limit !== 5 && <label className="booking-status-filter">Filter status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{statusOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>}
    {visibleRows.map((row) => <article key={row.id} className="booking-activity-row">
      <div className="booking-activity-main"><b>{row.customerName || 'Pelanggan'}</b><span>{row.customerEmail}{row.customerPhone ? ` · ${row.customerPhone}` : ''}</span><small>{row.spot} · {row.partner}</small></div>
      <div className="booking-activity-time"><b>{String(row.date).slice(0, 10)}</b><span>{String(row.startTime).slice(0, 5)}–{String(row.endTime).slice(0, 5)} · {row.type === 'patungan_mahasiswa' ? 'Patungan' : 'Reguler'}</span><strong>{money(row.total)}</strong></div>
      <span className={`status-tag ${row.status}`}>{row.status?.replaceAll('_', ' ')}</span>
      <div className="booking-payment-info"><PaymentStatusBadge row={row} />{row.paymentMethod && <small>Metode: {row.paymentMethod}</small>}</div>
      <div className="booking-activity-actions">
        {['menunggu_pembayaran', 'patungan_berjalan'].includes(row.status) && <button className="booking-accept" onClick={() => onUpdateBooking(row.id, 'terkonfirmasi')}><Check size={14} /> Terima / Konfirmasi Lunas</button>}
        {['menunggu_pembayaran', 'patungan_berjalan', 'terkonfirmasi'].includes(row.status) ?
          <button className="booking-reject" onClick={() => onUpdateBooking(row.id, 'dibatalkan')}><X size={14} /> Cancel / Batalkan</button>
          : <small>{row.adminNote || 'Tidak ada catatan admin.'}</small>}
      </div>
    </article>)}
    {!visibleRows.length && <EmptyState title="Tidak ada booking untuk status ini" detail="Pilih filter status lain untuk melihat aktivitas." />}
  </div>;
}

function CheckInPanel({ onCheckIn }) {
  const [scanValue, setScanValue] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const videoRef = useRef(null);
  const imageInputRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const scanBusyRef = useRef(false);
  function stopCamera() {
    if (intervalRef.current) window.clearInterval(intervalRef.current);
    intervalRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }
  useEffect(() => () => stopCamera(), []);
  async function verify(value = scanValue) {
    if (!value.trim()) {
      setCameraError('Masukkan kode E-Voucher atau payload QR terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setCameraError('');
    setResult(null);
    try {
      setResult(await onCheckIn(value.trim()));
      setScanValue('');
    } catch (error) {
      setCameraError(error.message);
    } finally {
      setSubmitting(false);
    }
  }
  async function startCamera() {
    setCameraError('');
    setResult(null);
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Akses kamera tidak tersedia di browser ini. Gunakan input kode E-Voucher di bawah.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (!videoRef.current) {
        stopCamera();
        return;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      if (typeof window.BarcodeDetector !== 'function') {
        setCameraError('Kamera aktif. Pemindaian otomatis tidak tersedia; masukkan kode E-Voucher atau payload QR secara manual.');
        return;
      }
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      intervalRef.current = window.setInterval(async () => {
        if (scanBusyRef.current || !videoRef.current || !streamRef.current) return;
        scanBusyRef.current = true;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            const value = codes[0].rawValue;
            setScanValue(value);
            stopCamera();
            await verify(value);
          }
        } catch (error) {
          setCameraError(`Kamera tidak dapat membaca QR: ${error.message}`);
          stopCamera();
        } finally {
          scanBusyRef.current = false;
        }
      }, 450);
    } catch (error) {
      stopCamera();
      setCameraError(`Akses kamera gagal: ${error.message}`);
    }
  }
  async function uploadQrImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setCameraError('');
    setResult(null);
    if (typeof window.BarcodeDetector !== 'function') {
      setCameraError('Pembacaan QR dari gambar tidak didukung browser ini. Masukkan kode E-Voucher atau payload QR secara manual.');
      return;
    }
    let image;
    try {
      image = await createImageBitmap(file);
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const codes = await detector.detect(image);
      if (!codes[0]?.rawValue) {
        setCameraError('QR tidak ditemukan pada gambar yang dipilih.');
        return;
      }
      await verify(codes[0].rawValue);
    } catch (error) {
      setCameraError(`Gambar QR tidak dapat dibaca: ${error.message}`);
    } finally {
      image?.close();
    }
  }
  return <div className="admin-panel checkin-panel">
    <div className="panel-title"><div><h3>Verifikasi & Scan QR Check-In Tamu</h3><p>Validasi QR terenkripsi atau masukkan kode E-Voucher sebelum tamu menggunakan spot.</p></div><span className="checkin-shield"><ShieldCheck size={18} /></span></div>
    <div className="checkin-layout">
      <div className="checkin-camera"><video ref={videoRef} className="rounded-xl overflow-hidden w-full h-full object-cover" playsInline muted /><div><QrCode size={24} /><span>Kamera QR</span></div></div>
      <div className="checkin-input"><div className="flex flex-wrap gap-2"><button className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0088FF] hover:bg-[#0070D6] text-white font-semibold text-sm" onClick={startCamera}><QrCode size={16} /> Mulai Scan Kamera</button><button className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm" onClick={() => imageInputRef.current?.click()}>Upload Gambar QR</button><input ref={imageInputRef} className="hidden" type="file" accept="image/*" onChange={uploadQrImage} /></div><label>Kode E-Voucher atau payload QR<input value={scanValue} onChange={(event) => setScanValue(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && verify()} placeholder="SRMP-000123" /></label><div className="checkin-actions"><button className="outline-button" disabled={submitting} onClick={() => verify()}><Check size={15} /> {submitting ? 'Memverifikasi...' : 'Verifikasi / Simulasi Scan'}</button><button className="text-link" onClick={stopCamera}>Matikan kamera</button></div>{cameraError && <p className="error-message">{cameraError}</p>}{result && <div className="checkin-result"><Check size={17} /><div><b>Check-in berhasil · {result.voucherCode}</b><span>{result.customerName} · {result.spot}</span><small>{result.date} · {result.startTime}–{result.endTime}</small></div></div>}</div>
    </div>
  </div>;
}

function AdminPage({ summary, bookings, categoriesData, clusters, spots, ads, vouchers, currentRole, onCreate, onUpdateSpot, onUpdateCategory, onCreateAd, onCreateVoucher, onCreateWalkin, mapPoint, setMapPoint, reload, verifyPartner, verifyStudent, onUpdateBooking, onCheckIn }) {
  const [partners, setPartners] = useState([]);
  const [students, setStudents] = useState([]);
  const [panel, setPanel] = useState('overview');
  useEffect(() => {
    request('/admin/partners').then(setPartners).catch(() => {});
    request('/admin/students').then(setStudents).catch(() => {});
  }, []);
  const stats = [
    { title: 'Total spot', value: summary?.spots ?? '—', color: 'blue', Icon: MapPin },
    { title: 'Total booking', value: summary?.bookings ?? '—', color: 'orange', Icon: CalendarDays },
    { title: 'Mahasiswa KTM', value: summary?.students ?? '—', color: 'purple', Icon: GraduationCap },
    { title: 'Mitra aktif', value: summary?.partners ?? '—', color: 'green', Icon: Handshake }
  ];
  const links = [
    ['overview', LayoutDashboard, 'Ringkasan'], ['spots', Map, 'Kelola spot'], ['spot-edit', Pencil, 'Edit spot'],
    ['ads', Store, 'Layanan geo']
  ];
  if (currentRole === 'admin') links.push(['categories', Tags, 'Kategori'], ['partners', Building2, 'Verifikasi mitra'], ['students', GraduationCap, 'Verifikasi KTM'], ['vouchers', Ticket, 'Voucher promo']);
  links.push(['bookings', CalendarCheck, 'Pemesanan'], ['checkin', QrCode, 'Check-In QR']);
  return <main className="admin-page"><aside className="admin-sidebar"><div className="admin-side-brand"><span className="brand-symbol small"><MapPin size={16} fill="white" /></span> Serumpun<span>Spot</span></div><small>WORKSPACE</small>{links.map(([key, Icon, title]) => <button key={key} className={panel === key ? 'admin-nav active' : 'admin-nav'} onClick={() => setPanel(key)}><span><Icon size={16} /></span>{title}</button>)}<div className="sidebar-bottom"><span className="online-dot" /> Sistem terhubung</div></aside><section className="admin-main"><div className="admin-top"><div><span className="section-kicker">SERUMPUNSPOT ADMIN</span><h1>Dashboard pengelola</h1></div><button className="outline-button" onClick={reload}><RotateCw size={15} /> Perbarui data</button></div>
    {panel === 'overview' && <><div className="admin-welcome"><div><span>SELAMAT DATANG KEMBALI</span><h2>Ruang lokal berkembang bersama.</h2><p>Berikut gambaran aktivitas SerumpunSpot hari ini.</p></div><div className="welcome-ill"><BarChart3 size={28} /></div></div><div className="stat-grid">{stats.map((stat) => {
      const StatIcon = stat.Icon;
      return <article className="stat-card" key={stat.title}><span className={`stat-icon ${stat.color}`}><StatIcon size={18} /></span><small>{stat.title}</small><b>{stat.value}</b><span className="stat-note">Data database aktif</span></article>;
    })}</div><div className="admin-panel"><div className="panel-title"><div><h3>Booking terbaru</h3><p>Aktivitas pemesanan pelanggan. Kelola status langsung dari daftar ini.</p></div><button className="text-link" onClick={() => setPanel('bookings')}>Lihat semua <ArrowRight size={15} /></button></div><BookingActivityList bookings={bookings} onUpdateBooking={onUpdateBooking} limit={5} /></div></>}
    {panel === 'spots' && <div className="admin-panel"><div className="panel-title"><div><h3>Tambah spot baru</h3><p>Klik peta untuk memilih titik; kecamatan akan dideteksi otomatis.</p></div></div><form className="spot-form" onSubmit={onCreate}><div className="form-grid"><label>Nama tempat<input name="name" required placeholder="Contoh: Lapangan Serumpun" /></label><label>Kategori<select name="categoryId">{categoriesData.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="wide">Alamat<input name="address" required placeholder="Alamat lengkap lokasi" /></label><label className="wide">Deskripsi<textarea name="description" rows="2" placeholder="Jelaskan fasilitas dan suasana tempat" /></label><label>Harga / jam<input name="price" type="number" min="0" defaultValue="50000" /></label><label>Kapasitas<input name="capacity" type="number" min="1" defaultValue="10" /></label></div><div className="picker-map"><MapContainer center={FALLBACK_CENTER} zoom={11} className="picker-leaflet"><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MapPicker onPick={setMapPoint} />{mapPoint && <Marker position={[mapPoint.lat, mapPoint.lng]} />}</MapContainer></div><p className="coordinate-note"><MapPin size={15} /> {mapPoint ? `${mapPoint.lat.toFixed(5)}, ${mapPoint.lng.toFixed(5)}` : 'Belum ada titik dipilih — gunakan titik UBB sebagai default.'}</p><button className="primary-button" type="submit">Simpan spot <ArrowRight size={16} /></button></form></div>}
    {panel === 'spot-edit' && <SpotEditPanel spots={spots} categories={categoriesData} onSave={onUpdateSpot} />}
    {panel === 'categories' && <CategoryManagement categories={categoriesData} onSave={onUpdateCategory} />}
    {panel === 'ads' && <div className="admin-panel"><div className="panel-title"><div><h3>Kelola layanan geo</h3><p>Tambahkan rental perlengkapan, geo-catering, atau promosi hidden gem.</p></div></div><form className="spot-form" onSubmit={onCreateAd}><div className="form-grid"><label>Jenis layanan<select name="serviceType"><option value="sewa_perlengkapan">Sewa perlengkapan</option><option value="geo_catering">Geo-catering</option><option value="hidden_gem_promo">Promosi hidden gem</option></select></label><label>Nama layanan<input name="item" required placeholder="Paket sound system / nasi kotak" /></label><label>Harga<input name="price" type="number" min="0" defaultValue="0" /></label><label className="wide">Deskripsi<textarea name="description" rows="2" placeholder="Keterangan layanan dan cakupan pengantaran" /></label></div><div className="picker-map"><MapContainer center={FALLBACK_CENTER} zoom={11} className="picker-leaflet"><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MapPicker onPick={setMapPoint} />{mapPoint && <Marker position={[mapPoint.lat, mapPoint.lng]} />}</MapContainer></div><p className="coordinate-note"><MapPin size={15} /> {mapPoint ? `${mapPoint.lat.toFixed(5)}, ${mapPoint.lng.toFixed(5)}` : 'Pilih titik layanan di peta; default memakai lokasi UBB.'}</p><button className="primary-button" type="submit">Tambah layanan <Plus size={15} /></button></form><div className="admin-voucher-list">{ads.map((ad) => <div key={ad.id}><b>{ad.item}</b><span>{ad.business} · {ad.type.replaceAll('_', ' ')} · {money(ad.price)}</span></div>)}</div></div>}
    {panel === 'partners' && <div className="admin-panel"><div className="panel-title"><div><h3>Verifikasi mitra</h3><p>Periksa status pengelola tempat yang terdaftar.</p></div></div>{partners.map((partner) => <div className="partner-row" key={partner.id}><div className="partner-avatar"><Store size={17} /></div><div><b>{partner.business}</b><span>{partner.email}</span></div><span className={partner.verified ? 'verified-tag' : 'pending-tag'}>{partner.verified ? 'Terverifikasi' : 'Menunggu verifikasi'}</span><button className="outline-button" onClick={() => verifyPartner(partner.id, !partner.verified)}>{partner.verified ? 'Batalkan' : 'Verifikasi'}</button></div>)}</div>}
    {panel === 'students' && <div className="admin-panel"><div className="panel-title"><div><h3>Verifikasi KTM mahasiswa</h3><p>Kelola akses promo khusus KTM dan poin mahasiswa.</p></div></div>{students.map((student) => <div className="partner-row" key={student.id}><div className="partner-avatar"><GraduationCap size={17} /></div><div><b>{student.name}</b><span>{student.email} · {student.points} poin</span></div><span className={student.verified ? 'verified-tag' : 'pending-tag'}>{student.verified ? 'Terverifikasi' : 'Belum diverifikasi'}</span><button className="outline-button" onClick={() => verifyStudent(student.id, !student.verified)}>{student.verified ? 'Batalkan' : 'Verifikasi'}</button></div>)}</div>}
    {panel === 'vouchers' && <div className="admin-panel"><div className="panel-title"><div><h3>Manajemen voucher</h3><p>Atur penawaran promo merchant dan kuota penukaran.</p></div></div><form className="spot-form" onSubmit={onCreateVoucher}><div className="form-grid"><label>Merchant<input name="merchant" required placeholder="Nama merchant" /></label><label>Judul voucher<input name="title" required placeholder="Judul promo" /></label><label>Poin diperlukan<input name="points" type="number" min="0" defaultValue="0" /></label><label>Kuota<input name="quota" type="number" min="0" defaultValue="50" /></label><label className="checkbox-label"><input name="ktmOnly" type="checkbox" defaultChecked /> Khusus KTM</label></div><button className="primary-button" type="submit">Tambah voucher <Plus size={15} /></button></form><div className="admin-voucher-list">{vouchers.map((voucher) => <div key={voucher.id}><b>{voucher.title}</b><span>{voucher.merchant} · {voucher.quota} kuota · {voucher.points} poin</span></div>)}</div></div>}
    {panel === 'bookings' && <><div className="payment-revenue-summary"><article><span><CircleDollarSign size={17} /></span><small>Pemasukan terkonfirmasi</small><b>{money(summary?.paidTotal || 0)}</b></article><article><span><BadgeCheck size={17} /></span><small>Booking sudah dibayar</small><b>{summary?.paidBookings ?? 0}</b></article></div><div className="admin-panel"><div className="panel-title"><div><h3>Kunci jadwal walk-in</h3><p>Jadwal yang sudah diambil langsung di lokasi tidak akan menerima booking online.</p></div></div><form className="spot-form" onSubmit={onCreateWalkin}><div className="form-grid"><label>Tempat<select name="spotId" required>{spots.map((spot) => <option key={spot.id} value={spot.id}>{spot.name}</option>)}</select></label><label>Tanggal<input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label><label>Mulai<input name="startTime" type="time" defaultValue="18:00" required /></label><label>Selesai<input name="endTime" type="time" defaultValue="19:00" required /></label></div><button className="primary-button" type="submit">Kunci jadwal <ShieldCheck size={15} /></button></form></div><div className="admin-panel"><div className="panel-title"><div><h3>Semua pemesanan</h3><p>Riwayat lengkap pelanggan, kontak, jadwal, harga, status pembayaran, dan catatan admin.</p></div></div><BookingActivityList bookings={bookings} onUpdateBooking={onUpdateBooking} /></div></>}
    {panel === 'checkin' && <CheckInPanel onCheckIn={onCheckIn} />}
  </section></main>;
}

function SpotEditPanel({ spots, categories, onSave }) {
  const [selected, setSelected] = useState(null);
  const [point, setPoint] = useState(null);
  function chooseSpot(spot) {
    setSelected(spot);
    setPoint({ lat: Number(spot.latitude), lng: Number(spot.longitude) });
  }
  if (!selected) {
    return <div className="admin-panel"><div className="panel-title"><div><h3>Edit data spot</h3><p>Pilih tempat untuk memperbarui deskripsi, harga, fasilitas dasar, atau koordinat.</p></div></div><div className="edit-spot-list">{spots.map((spot) => <div key={spot.id}><span><b>{spot.name}</b><small>{spot.category} · {spot.address}</small></span><button className="outline-button" onClick={() => chooseSpot(spot)}>Edit <ArrowRight size={14} /></button></div>)}</div></div>;
  }
  return <div className="admin-panel"><div className="panel-title"><div><h3>Mengubah {selected.name}</h3><p>Klik peta untuk memperbarui titik koordinat.</p></div><button className="outline-button" onClick={() => setSelected(null)}>Kembali</button></div><form className="spot-form" key={selected.id} onSubmit={(event) => onSave(event, selected.id, point || { lat: selected.latitude, lng: selected.longitude })}><div className="form-grid"><label>Nama tempat<input name="name" required defaultValue={selected.name} /></label><label>Kategori<select name="categoryId" defaultValue={selected.categoryId}>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="wide">Alamat<input name="address" required defaultValue={selected.address} /></label><label className="wide">Deskripsi<textarea name="description" rows="2" defaultValue={selected.description || ''} /></label><label>Harga / jam<input name="price" type="number" min="0" defaultValue={selected.price} /></label><label>Kapasitas<input name="capacity" type="number" min="1" defaultValue={selected.capacity} /></label></div><div className="picker-map"><MapContainer key={selected.id} center={[Number(selected.latitude), Number(selected.longitude)]} zoom={12} className="picker-leaflet"><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MapPicker onPick={setPoint} />{point && <Marker position={[point.lat, point.lng]} />}</MapContainer></div><p className="coordinate-note"><MapPin size={15} /> {point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : 'Koordinat saat ini dipertahankan.'}</p><button className="primary-button" type="submit">Simpan perubahan <Check size={15} /></button></form></div>;
}

function CategoryManagement({ categories, onSave }) {
  const [selectedId, setSelectedId] = useState(Number(categories[0]?.id || 0));
  const selected = categories.find((category) => Number(category.id) === selectedId);
  const [draft, setDraft] = useState(selected ? { ...selected } : null);
  useEffect(() => { setDraft(selected ? { ...selected } : null); }, [selectedId, categories]);
  if (!selected || !draft) return <div className="admin-panel"><EmptyState title="Kategori belum tersedia" detail="Impor data kategori untuk mulai mengelolanya." /></div>;
  return <div className="admin-panel"><div className="panel-title"><div><h3>Kelola kategori</h3><p>Perbarui nama, ikon, dan deskripsi kategori tempat.</p></div></div><form className="spot-form" onSubmit={(event) => { event.preventDefault(); onSave(selected.id, { name: draft.name, icon: draft.icon, description: draft.description || '' }); }}><label>Pilih kategori<select value={selectedId} onChange={(event) => setSelectedId(Number(event.target.value))}>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><div className="form-grid"><label>Nama kategori<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required /></label><label>Icon slug<input value={draft.icon} onChange={(event) => setDraft({ ...draft, icon: event.target.value })} required /></label><label className="wide">Deskripsi<textarea rows="3" value={draft.description || ''} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label></div><button className="primary-button" type="submit">Simpan kategori <Check size={15} /></button></form></div>;
}

function PartnerPage({ onLogin, navigate }) {
  return <main className="content-wrap partner-page"><div className="partner-hero bg-[url('/photos/background-kepulauan.jpg')] bg-cover bg-center bg-no-repeat relative overflow-hidden"><div className="partner-hero-overlay absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-900/55 to-slate-900/35 pointer-events-none" aria-hidden="true" /><div className="partner-hero-content relative z-10 text-white drop-shadow-sm"><span className="section-kicker">TUMBUH BARENG SERUMPUNSPOT</span><h1>Tempatmu layak<br />ditemukan lebih banyak orang.</h1><p>Kelola jadwal, jangkau komunitas kampus, dan buat ruang lokalmu makin ramai.</p><button className="partner-hero-cta" onClick={() => onLogin()}>Masuk sebagai mitra</button></div></div><div className="partner-benefits"><article><span className="feature-icon-badge sky"><CalendarDays size={18} /></span><h3>Jadwal lebih rapi</h3><p>Kelola booking dan walk-in dalam satu tampilan.</p></article><article><span className="feature-icon-badge pink"><MapPin size={18} /></span><h3>Ditemukan di peta</h3><p>Jangkau mahasiswa dan komunitas di sekitarmu.</p></article><article><span className="feature-icon-badge aqua"><BarChart3 size={18} /></span><h3>Bisnis bertumbuh</h3><p>Promosikan tempat dan layanan lokal dengan mudah.</p></article></div><button className="partner-dash-link partner-dashboard-cta" onClick={() => navigate('admin')}>Lihat dashboard mitra</button></main>;
}

function LoginModal({ onClose, onDemoLogin, onLogin, onRegister, clusters }) {
  const [tab, setTab] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const roles = [
    { id: 'mahasiswa', title: 'Mahasiswa', info: 'Akun KTM terverifikasi', Icon: GraduationCap },
    { id: 'umum', title: 'Masyarakat umum', info: 'Pengguna komunitas', Icon: UserRound },
    { id: 'mitra', title: 'Admin mitra', info: 'Pengelola tempat', Icon: Store },
    { id: 'admin', title: 'Admin super', info: 'Pengelola platform', Icon: Shield }
  ];
  async function submit(event, action, payload) {
    event.preventDefault();
    setSubmitting(true);
    setFormError('');
    try { await action(payload); }
    catch (error) { setFormError(error.message); }
    finally { setSubmitting(false); }
  }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="login-modal auth-modal">
    <button className="modal-close" onClick={onClose}><X size={19} /></button>
    <div className="modal-emblem"><MapPin size={23} fill="white" /></div>
    <span className="section-kicker">SELAMAT DATANG DI SERUMPUNSPOT</span><h2>Satu peta, semua ruang.</h2>
    <div className="auth-tabs" role="tablist">
      {[['login', 'Masuk'], ['register', 'Daftar Akun Baru'], ['demo', 'Akses Cepat Demo']].map(([value, label]) =>
        <button key={value} role="tab" aria-selected={tab === value} className={tab === value ? 'active' : ''} onClick={() => { setTab(value); setFormError(''); }}>{label}</button>
      )}
    </div>
    {tab === 'login' && <form className="auth-form" onSubmit={(event) => {
      const data = new FormData(event.currentTarget);
      submit(event, onLogin, { email: data.get('email'), password: data.get('password') });
    }}>
      <label>Email<input name="email" type="email" autoComplete="email" required placeholder="nama@email.com" /></label>
      <label>Kata sandi<input name="password" type="password" autoComplete="current-password" required placeholder="Masukkan kata sandi" /></label>
      {formError && <p className="error-message">{formError}</p>}
      <button className="auth-submit w-full py-3 px-6 min-h-[46px] rounded-xl bg-[#0088FF] hover:bg-[#0070D6] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-[#0088FF]/20 transition-all cursor-pointer mt-2" type="submit" disabled={submitting}><span>{submitting ? 'Memeriksa...' : 'Masuk'}</span></button>
    </form>}
    {tab === 'register' && <form className="auth-form" onSubmit={(event) => {
      const data = new FormData(event.currentTarget);
      submit(event, onRegister, {
        full_name: data.get('full_name'), email: data.get('email'), password: data.get('password'),
        phone_number: data.get('phone_number'), role: data.get('role'),
        cluster_id: data.get('cluster_id') || null
      });
    }}>
      <label>Nama lengkap<input name="full_name" autoComplete="name" minLength="2" maxLength="100" required placeholder="Nama sesuai identitas" /></label>
      <label>Email<input name="email" type="email" autoComplete="email" required placeholder="nama@email.com" /></label>
      <label>Nomor telepon<input name="phone_number" type="tel" autoComplete="tel" minLength="6" maxLength="20" required placeholder="08xxxxxxxxxx" /></label>
      <label>Kata sandi<input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="72" required placeholder="Minimal 8 karakter" /></label>
      <div className="auth-form-row"><label>Jenis akun<select name="role"><option value="umum">Masyarakat umum</option><option value="mahasiswa">Mahasiswa</option></select></label>
        <label>Kampus (opsional)<select name="cluster_id"><option value="">Pilih kampus</option>{clusters.map((cluster) => <option value={cluster.id} key={cluster.id}>{cluster.singkatan}</option>)}</select></label></div>
      {formError && <p className="error-message">{formError}</p>}
      <button className="auth-submit w-full py-3 px-6 min-h-[46px] rounded-xl bg-[#0088FF] hover:bg-[#0070D6] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-[#0088FF]/20 transition-all cursor-pointer mt-2" type="submit" disabled={submitting}><span>{submitting ? 'Mendaftarkan...' : 'Daftar & masuk'}</span></button>
    </form>}
    {tab === 'demo' && <><p className="auth-description">Pilih peran demo untuk langsung mencoba fitur sesuai akses akun.</p><div className="demo-role-list">{roles.map((role) => {
      const RoleIcon = role.Icon;
      return <button key={role.id} className="demo-role" onClick={() => onDemoLogin(role.id)}><span className="role-icon"><RoleIcon size={17} /></span><span><b>{role.title}</b><small>{role.info}</small></span><ArrowRight size={16} /></button>;
    })}</div><small className="demo-notice">Akses demo memerlukan API aktif dan database sudah diimpor.</small></>}
  </section></div>;
}

function distanceKm(first, second) {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(Number(second.latitude) - Number(first.latitude));
  const dLon = radians(Number(second.longitude) - Number(first.longitude));
  const lat1 = radians(Number(first.latitude));
  const lat2 = radians(Number(second.latitude));
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearbyAds(spot, ads) {
  return ads.filter((ad) => distanceKm(spot, ad) <= 3);
}

function prettyFacilityName(name) {
  const labels = {
    wifi: 'Wi-Fi kencang',
    wifi_speed_mbps: 'Kecepatan Wi-Fi',
    ac: 'Full AC',
    proyektor: 'Proyektor',
    projector: 'Proyektor',
    colokan_banyak: 'Banyak colokan',
    parkir_luas: 'Parkir luas',
    kantin: 'Kantin',
    mushola: 'Mushola',
    buka_malam: 'Buka malam',
    harga_mahasiswa: 'Promo KTM'
  };
  return labels[name] || name.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function DetailPage({ spot, ads, date, onBack, onBook, onJoinSplit, onSelectTime }) {
  const [slots, setSlots] = useState([]);
  const [selectedSlotTime, setSelectedSlotTime] = useState('');
  const [slotsError, setSlotsError] = useState('');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const facilities = Object.entries(spot.facilities || {}).filter(([, value]) => Boolean(value));
  const localAds = nearbyAds(spot, ads);
  const gallery = spot.images?.length ? spot.images : [{ path: spot.imagePath }];
  const openCount = slots.filter((slot) => slot.status === 'available').length;
  const mapUrl = googleMapsUrl(spot);
  useEffect(() => {
    let active = true;
    setSlots([]);
    setSlotsError('');
    const refreshSlots = () => request(`/spots/${spot.id}/slots?date=${date}`).then((result) => {
      if (active) setSlots(result.slots);
    }).catch((error) => {
      if (active) setSlotsError(error.message);
    });
    refreshSlots();
    const intervalId = window.setInterval(refreshSlots, 15000);
    return () => { active = false; window.clearInterval(intervalId); };
  }, [spot.id, date]);
  return <main className="content-wrap detail-page">
    <button className="detail-back-button" onClick={onBack}><ArrowRight size={15} /> Kembali ke tempat</button>
    <section className="detail-gallery">
      <VenueImage spot={{ ...spot, imagePath: gallery[galleryIndex]?.path }} alt={`Foto ${spot.name}`} />
      <span className="detail-category">{spot.category}</span><span className="gallery-count">{galleryIndex + 1}/{gallery.length || 1}</span>
      <div className="detail-gallery-actions"><button aria-label="Simpan favorit" className={favorite ? 'favorited' : ''} onClick={() => setFavorite(!favorite)}><Star size={17} fill={favorite ? 'currentColor' : 'none'} /></button><button aria-label="Bagikan tempat" onClick={() => navigator.clipboard?.writeText(window.location.href)}><Share2 size={17} /></button></div>
      {gallery.length > 1 && <div className="gallery-controls"><button onClick={() => setGalleryIndex((galleryIndex + gallery.length - 1) % gallery.length)} aria-label="Foto sebelumnya"><ChevronLeft size={18} /></button><button onClick={() => setGalleryIndex((galleryIndex + 1) % gallery.length)} aria-label="Foto berikutnya"><ChevronRight size={18} /></button></div>}
    </section>
    <div className="detail-title-row"><div><span className="section-kicker">TEMPAT PILIHAN DI BANGKA BELITUNG</span><h1>{spot.name}</h1><p><MapPin size={15} /> {spot.address}</p></div><div className="detail-title-price"><b dangerouslySetInnerHTML={{ __html: pricePerHour(spot.price) }} /><span>Kapasitas {spot.capacity} orang</span></div></div>
    <nav className="detail-anchor-tabs"><a href="#detail-summary">Ringkasan</a><a href="#detail-reviews">Ulasan</a><a href="#detail-facilities">Fasilitas</a><a href="#detail-slots">Slot & Paket</a><a href="#detail-location">Lokasi</a><a href="#detail-policy">Kebijakan</a></nav>
    <div className="detail-layout">
      <div className="detail-main-column">
        <section id="detail-summary" className="detail-info-card detail-rating-card"><div><span><Star size={18} fill="currentColor" /> {Number(spot.rating || 4.8).toFixed(1)} / 5</span><small>Sangat baik · {spot.reviewCount || spot.reviews?.length || 0} ulasan pengunjung</small></div><div><span><Wifi size={18} /> {Number(spot.wifi || 4.5).toFixed(1)} / 5</span><small>Skor Wi-Fi pengunjung</small></div><div><span><MapPin size={18} /> {spot.district}, {spot.city}</span>{mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer">Buka di Google Maps <ExternalLink size={14} /></a>}</div></section>
        <section className="detail-info-card"><div className="section-heading detail-section-heading"><div><span className="section-kicker">KENALI TEMPATNYA</span><h2>Tentang tempat & fasilitas</h2></div><button className="text-link" onClick={() => setDescriptionExpanded(!descriptionExpanded)}>{descriptionExpanded ? 'Ringkas' : 'Selengkapnya'} <ChevronDown size={15} /></button></div><p className={descriptionExpanded ? 'detail-long-description expanded' : 'detail-long-description'}>{spot.description || 'Tempat nyaman untuk kegiatan dan berkumpul bersama komunitas.'}</p><div id="detail-facilities" className="detail-facilities">{facilities.map(([name]) => <span key={name}><i><Check size={13} /></i>{prettyFacilityName(name)}</span>)}</div></section>
        <section id="detail-reviews" className="detail-info-card"><div className="section-heading detail-section-heading"><div><span className="section-kicker">CERITA PENGUNJUNG</span><h2>Ulasan dari pengunjung</h2></div><button className="text-link" onClick={() => setShowAllReviews(!showAllReviews)}>{showAllReviews ? 'Tampilkan sedikit' : 'Lihat Semua'} <ArrowRight size={15} /></button></div>{spot.reviews?.length ? <div className="detail-review-grid">{spot.reviews.slice(0, showAllReviews ? undefined : 3).map((review, index) => <article key={`${review.name}-${index}`}><div><b>{review.name}</b><span><Star size={13} fill="currentColor" /> {review.rating}/5</span></div><small>Wi-Fi {review.wifi || '—'}/5</small><p>{review.comment || 'Pengalaman menyenangkan.'}</p></article>)}</div> : <p className="detail-long-description">Belum ada ulasan. Jadilah pengunjung pertama yang berbagi cerita.</p>}</section>
        <section id="detail-location" className="detail-info-card"><div className="section-heading detail-section-heading"><div><span className="section-kicker">TEMUKAN LOKASINYA</span><h2>{spot.district}, {spot.city}</h2></div><a className="outline-button" href={mapUrl} target="_blank" rel="noreferrer"><Map size={15} /> Peta</a></div><div className="detail-map"><MapContainer center={[Number(spot.latitude), Number(spot.longitude)]} zoom={15} className="picker-leaflet" scrollWheelZoom={false}><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><Marker position={[Number(spot.latitude), Number(spot.longitude)]} /></MapContainer></div></section>
        <section id="detail-policy" className="detail-info-card detail-policy"><ShieldCheck size={18} /><div><b>Kebijakan jadwal</b><span>Bisa reschedule maksimal H-1. Perubahan jadwal mengikuti ketersediaan slot dan persetujuan pengelola.</span></div></section>
      </div>
      <aside id="detail-slots" className="detail-side-column"><section className="detail-info-card detail-availability"><div className="section-heading detail-section-heading"><div><span className="section-kicker">JADWAL HARI INI</span><h2>Slot yang tersedia</h2></div><b>{openCount} slot</b></div><p>{date} · 08.00–22.00</p><div className="slot-status-legend" aria-label="Keterangan status slot"><span><i className="slot-indicator available" />Tersedia</span><span><i className="slot-indicator selected" />Dipilih</span><span><i className="slot-indicator booked" />Terisi</span><span><i className="slot-indicator passed" />Terlewat</span></div>{slotsError && <p className="error-message">{slotsError}</p>}<div className="detail-slot-grid">{slots.map((slot) => <button key={slot.time} disabled={!['available', 'open_split'].includes(slot.status)} className={`detail-slot ${slot.status} ${selectedSlotTime === slot.time && slot.status === 'available' ? 'selected' : ''}`} title={['booked', 'occupied'].includes(slot.status) ? 'Slot sudah terisi' : slot.label} aria-label={`${slot.time} ${['booked', 'occupied'].includes(slot.status) ? 'Slot sudah terisi' : slot.label}`} onClick={() => slot.status === 'open_split' ? onJoinSplit(slot.bookingId) : (setSelectedSlotTime(slot.time), onSelectTime(slot.time))}><b>{slot.time}</b><span className={`slot-indicator ${selectedSlotTime === slot.time && slot.status === 'available' ? 'selected' : slot.status === 'open_split' ? 'available' : slot.status}`} aria-hidden="true" /></button>)}</div><div className="detail-availability-notice"><Bell size={16} /> Jangan lewatkan! Tersisa {openCount} slot jam kosong hari ini.</div></section>
        <section className="detail-info-card"><div className="section-heading detail-section-heading"><div><span className="section-kicker">DI SEKITAR TEMPAT</span><h2>Add-on lokal</h2></div></div>{localAds.length ? <div className="detail-addon-list">{localAds.map((ad) => {
          const AddonIcon = ad.type === 'geo_catering' ? Utensils : ad.type === 'sewa_perlengkapan' ? Volume2 : Gem;
          return <span key={ad.id}><i className="feature-icon-badge amber"><AddonIcon size={15} /></i>{ad.item} · {money(ad.price)}</span>;
        })}</div> : <p className="detail-long-description">Belum ada mitra add-on di sekitar tempat ini.</p>}</section>
      </aside>
    </div>
    <div className="detail-sticky-bar"><div><small>Harga mulai dari</small><b dangerouslySetInnerHTML={{ __html: pricePerHour(spot.price) }} /></div><button className="primary-button" onClick={onBook}>Pilih Tempat <ArrowRight size={16} /></button></div>
  </main>;
}

function PackageSelectionPage({ spot, ads, date, setDate, time, setTime, duration, setDuration, type, setType, addonIds, setAddonIds, onJoinSplit, user, onBack, onContinue }) {
  const [slots, setSlots] = useState([]);
  const [slotsError, setSlotsError] = useState('');
  const [selectionError, setSelectionError] = useState('');
  const [spotReviews, setSpotReviews] = useState(spot.reviews || []);
  const localAds = nearbyAds(spot, ads);
  const addonTotal = localAds.filter((ad) => addonIds.includes(Number(ad.id))).reduce((sum, ad) => sum + Number(ad.price), 0);
  const total = Number(spot.price) * duration + addonTotal;
  const selectedCapacity = Math.max(2, Number(spot.capacity) || 2);
  const slotMap = new globalThis.Map(slots.map((slot) => [slot.time, slot]));
  const slotIsAvailable = (slotTime) => {
    const startHour = Number(slotTime.slice(0, 2));
    if (startHour + duration > 22) return false;
    return Array.from({ length: duration }, (_, index) => {
      const currentTime = `${String(startHour + index).padStart(2, '0')}:00`;
      return slotMap.get(currentTime)?.status === 'available';
    }).every(Boolean);
  };
  useEffect(() => {
    let active = true;
    setSlots([]);
    setSlotsError('');
    const refreshSlots = () => request(`/spots/${spot.id}/slots?date=${date}`).then((result) => {
      if (!active) return;
      setSlots(result.slots);
    }).catch((error) => {
      if (active) {
        setSlots([]);
        setSlotsError(error.message);
      }
    });
    refreshSlots();
    const intervalId = window.setInterval(refreshSlots, 15000);
    return () => { active = false; window.clearInterval(intervalId); };
  }, [spot.id, date]);
  useEffect(() => {
    let active = true;
    request(`/spots/${spot.id}`).then((details) => {
      if (active) setSpotReviews(details.reviews || []);
    }).catch((error) => {
      if (active) setSelectionError(error.message);
    });
    return () => { active = false; };
  }, [spot.id]);
  function toggleAddon(id) {
    const numericId = Number(id);
    setAddonIds(addonIds.includes(numericId) ? addonIds.filter((selected) => selected !== numericId) : [...addonIds, numericId]);
  }
  return <main className="content-wrap selection-page">
    <div className="selection-page-heading"><button className="detail-back-button" onClick={onBack}><ArrowRight size={15} /> Kembali</button><span className="section-kicker">PILIH PAKET & SLOT</span><h1>Paket sewa ruang / lapangan</h1><p>Pilih jadwal yang paling pas untuk aktivitasmu.</p></div>
    <nav className="detail-anchor-tabs"><a href="#selection-summary">Ringkasan</a><a href="#selection-reviews">Ulasan</a><a href="#selection-facilities">Fasilitas</a><a href="#selection-slots">Slot & Paket</a><a href="#selection-location">Lokasi</a><a href="#selection-policy">Kebijakan</a></nav>
    <section id="selection-summary" className="package-card"><VenueImage spot={spot} alt={`Foto ${spot.name}`} /><div className="package-card-info"><span className="booking-category">{spot.category}</span><h2>{spot.name}</h2><p><MapPin size={14} /> {spot.address}</p><div className="package-facts"><span><Users size={15} /> Kapasitas {spot.capacity} orang</span><span><Home size={15} /> {spot.facilities?.indoor ? 'Indoor' : 'Indoor / outdoor'}</span><span><ShieldCheck size={15} /> Area terkelola mitra</span></div><div id="selection-facilities" className="package-badges">{Object.entries(spot.facilities || {}).filter(([, value]) => Boolean(value)).slice(0, 7).map(([name]) => <span key={name}><Check size={12} /> {prettyFacilityName(name)}</span>)}</div></div></section>
    <div className="selection-grid">
      <section id="selection-slots" className="detail-info-card selection-slot-card"><div className="section-heading detail-section-heading"><div><span className="section-kicker">JADWAL REAL-TIME</span><h2>Pilih slot jam kosong</h2></div><span>{slots.filter((slot) => slot.status === 'available').length} slot tersedia</span></div>
        <div className="slot-status-legend" aria-label="Keterangan status slot"><span><i className="slot-indicator available" />Tersedia</span><span><i className="slot-indicator selected" />Dipilih</span><span><i className="slot-indicator booked" />Terisi</span><span><i className="slot-indicator passed" />Terlewat</span></div>
        <div className="selection-controls"><label>Tanggal booking<input type="date" value={date} min={localDateString()} onChange={(event) => setDate(event.target.value)} /></label><label>Durasi<select value={duration} onChange={(event) => setDuration(Number(event.target.value))}><option value="1">1 jam</option><option value="2">2 jam</option><option value="3">3 jam</option><option value="4">4 jam</option></select></label></div>
        {slotsError && <p className="error-message">{slotsError}</p>}<div className="booking-slot-grid">{slots.map((slot) => {
          const canUse = slotIsAvailable(slot.time);
          return <button key={slot.time} type="button" disabled={!canUse && slot.status !== 'open_split'} className={`booking-slot ${slot.status} ${time === slot.time && canUse ? 'selected' : ''}`} onClick={() => slot.status === 'open_split' ? onJoinSplit(slot.bookingId) : (setTime(slot.time), setSelectionError(''))} title={['booked', 'occupied'].includes(slot.status) ? 'Slot sudah terisi' : slot.label} aria-label={`${slot.time} ${['booked', 'occupied'].includes(slot.status) ? 'Slot sudah terisi' : slot.label}`}><b>{slot.time}</b><span className={`slot-indicator ${time === slot.time && canUse ? 'selected' : slot.status === 'open_split' ? 'available' : slot.status}`} aria-hidden="true" /></button>;
        })}</div>
        {user?.role === 'mahasiswa' && [1, 2, 3, 5].includes(Number(spot.categoryId)) && Number(spot.capacity) > 1 && <div className="booking-type-toggle"><button type="button" className={type === 'reguler' ? 'active' : ''} onClick={() => setType('reguler')}>Reguler</button><button type="button" className={type === 'patungan_mahasiswa' ? 'active' : ''} onClick={() => setType('patungan_mahasiswa')}>Patungan Mahasiswa · Split-Bill</button></div>}
      </section>
      <aside className="selection-side"><section className="detail-info-card"><span className="section-kicker">RINGKASAN HARGA</span><h3>{money(spot.price)} / jam</h3><p>{money(spot.price)} × {duration} jam{addonTotal ? ` + ${money(addonTotal)} add-on` : ''}</p><div className="selection-total"><span>Total sementara</span><b>{money(total)}</b></div>{type === 'patungan_mahasiswa' && <small>Estimasi per orang {money(Math.ceil(total / selectedCapacity))} + biaya layanan Rp1.000.</small>}</section>
        {localAds.length > 0 && <section className="detail-info-card checkout-addons"><b>Add-on lokal terdekat</b>{localAds.map((ad) => <label key={ad.id}><input type="checkbox" checked={addonIds.includes(Number(ad.id))} onChange={() => toggleAddon(ad.id)} /><span>{ad.item}<small>{ad.business}</small></span><strong>{money(ad.price)}</strong></label>)}</section>}
        <section id="selection-policy" className="detail-info-card selection-policy"><ShieldCheck size={17} /><span>Bisa reschedule maksimal H-1 sesuai ketersediaan jadwal.</span><a href="#selection-facilities">Lihat detail fasilitas & ulasan <ArrowRight size={13} /></a></section>
        {selectionError && <p className="error-message">{selectionError}</p>}
        <button className="primary-button selection-continue traveloka-primary-button" onClick={() => {
          if (!slotIsAvailable(time)) { setSelectionError('Slot yang dipilih tidak lagi kosong untuk durasi tersebut. Pilih slot lain.'); return; }
          onContinue();
        }}>PILIH JADWAL <ArrowRight size={16} /></button>
      </aside>
    </div>
    <section id="selection-reviews" className="detail-info-card selection-reviews"><div className="section-heading detail-section-heading"><div><span className="section-kicker">CERITA PENGUNJUNG</span><h2>Ulasan tempat ini</h2></div><span>{spotReviews.length} ulasan</span></div>{spotReviews.length ? <div className="detail-review-grid">{spotReviews.slice(0, 3).map((review, index) => <article key={`${review.name}-${index}`}><div><b>{review.name}</b><span><Star size={13} fill="currentColor" /> {review.rating}/5</span></div><small>Wi-Fi {review.wifi || '—'}/5</small><p>{review.comment || 'Pengalaman menyenangkan.'}</p></article>)}</div> : <p className="detail-long-description">Belum ada ulasan untuk tempat ini.</p>}</section>
    <span id="selection-location" className="selection-location-note"><MapPin size={14} /> {spot.district}, {spot.city}</span>
  </main>;
}

function BookingConfirmationPage({ spot, date, time, duration, type, addonIds, ads, message, activeAppliedPromo, activeGeoAddon, activeMerchantVoucher, onBack, onSubmit }) {
  const addonTotal = nearbyAds(spot, ads).filter((ad) => addonIds.includes(Number(ad.id))).reduce((sum, ad) => sum + Number(ad.price), 0);
  const total = Number(spot.price) * duration + addonTotal;
  const endTime = `${String(Number(time.slice(0, 2)) + duration).padStart(2, '0')}:${time.slice(3)}`;
  const facilities = Object.entries(spot.facilities || {}).filter(([, value]) => Boolean(value)).slice(0, 6);
  return <main className="checkout-page">
    <section className="checkout-stepper" aria-label="Tahapan pemesanan"><div className="step-active"><span>1</span><span>Pesan</span></div><i /><div><span>2</span><span>Bayar</span></div></section>
    <div className="checkout-content"><span className="section-kicker">KONFIRMASI PESANAN</span><h1>Periksa kembali ringkasan jadwal & ruang pilihan Anda</h1>
      <ActiveOfferBanner promo={activeAppliedPromo} addon={activeGeoAddon} voucher={activeMerchantVoucher} showPriceNote />
      <article className="checkout-confirm-card"><div className="checkout-confirm-title"><VenueImage spot={spot} alt={`Foto ${spot.name}`} /><div><span>{spot.category}</span><h2>{spot.name}</h2><small><MapPin size={14} /> {spot.address}</small></div></div>
        <div className="checkout-timeline"><div><small>MULAI AKTIVITAS</small><b>{date}</b><strong>{time}</strong></div><span>{duration} jam</span><div><small>SELESAI AKTIVITAS</small><b>{date}</b><strong>{endTime}</strong></div></div>
        <div className="checkout-detail-grid"><div><small>Jenis booking</small><b>{type === 'patungan_mahasiswa' ? 'Patungan Mahasiswa' : 'Reguler'}</b></div><div><small>Durasi</small><b>{duration} jam</b></div><div><small>Kapasitas</small><b>{spot.capacity} orang</b></div><div><small>Kebijakan</small><b>Bisa reschedule maksimal H-1</b></div></div>
        <div className="checkout-included"><b>Fasilitas termasuk</b><div>{facilities.map(([name]) => <span key={name}><Check size={12} /> {prettyFacilityName(name)}</span>)}</div></div>
        <div className="checkout-confirm-total"><div><small>Total pembayaran</small><b>{money(total)}</b></div><span>{money(spot.price)} × {duration} jam{addonTotal ? ` + add-on ${money(addonTotal)}` : ''}</span></div>
      </article>
      {message && <p className="error-message">{message}</p>}
      <div className="checkout-actions"><button className="outline-button" onClick={onBack}>Ubah pilihan</button><form onSubmit={onSubmit}><button className="primary-button traveloka-primary-button" type="submit">Lanjut ke Pembayaran <ArrowRight size={16} /></button></form></div>
    </div>
  </main>;
}

function EmptyState({ title, detail, action }) {
  return <div className="empty-state"><div><Compass size={27} /></div><h3>{title}</h3><p>{detail}</p>{action}</div>;
}

export default App;
