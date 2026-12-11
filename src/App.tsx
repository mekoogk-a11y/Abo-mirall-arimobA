import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  Bot,
  Camera,
  CheckCircle2,
  Globe,
  Menu,
  MessageCircle,
  Search,
  Ship,
  ShoppingBag,
  Wrench,
  X,
} from 'lucide-react';
import { AccountAndAdminView } from './components/AccountAndAdminView';
import { AIAssistantModal } from './components/AIAssistantModal';
import { CartDrawer } from './components/CartDrawer';
import { PartCard } from './components/PartCard';
import { PartDetailModal } from './components/PartDetailModal';
import { PromoVoiceBanner } from './components/PromoVoiceBanner';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import { TradeInView } from './components/TradeInView';
import { Tucson3DViewport } from './components/Tucson3DViewport';
import { ImportChinaView } from './components/ImportChinaView';
import {
  BUSINESS_INFO,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TUCSON_MODELS,
  DEMO_SPARE_PARTS,
  PART_CATEGORIES,
} from './data/tucsonCatalog';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
  signInWithGoogle,
} from './firebase';
import type {
  ActiveTab,
  AppLang,
  AppNotificationRecord,
  CartItem,
  CustomerOrderRecord,
  ImportRequestRecord,
  PartConditionType,
  PriceQuoteRecord,
  SiteSettingsRecord,
  SparePart,
  TradeInRequestRecord,
  TucsonModel,
} from './types';
import { inspectTucsonVin, searchAndFilterParts } from './utils/catalogLogic';

export default function App() {
  const [lang, setLang] = useState<AppLang>('ar');
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') !== '1';
    }
    return true;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth & Role State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Catalog & Settings State
  const [parts, setParts] = useState<SparePart[]>(DEMO_SPARE_PARTS);
  const [models, setModels] = useState<TucsonModel[]>(DEFAULT_TUCSON_MODELS);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsRecord>(DEFAULT_SITE_SETTINGS);

  // Smart Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedCondition, setSelectedCondition] = useState<PartConditionType | 'all'>('all');
  const [selectedGen, setSelectedGen] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [vinInput, setVinInput] = useState('');

  // Customer & Admin Live Data
  const [importRequests, setImportRequests] = useState<ImportRequestRecord[]>([]);
  const [tradeInRequests, setTradeInRequests] = useState<TradeInRequestRecord[]>([]);
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [quotes, setQuotes] = useState<PriceQuoteRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotificationRecord[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<
    Array<{ uid: string; displayName: string; email: string; phone?: string; city?: string }>
  >([]);

  // Modals & Cart
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  // Sync HTML dir/lang with language state
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }
      let adminFlag = isBootstrappedAdminEmail(nextUser.email) && nextUser.emailVerified;
      if (!adminFlag) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          adminFlag = adminSnap.exists();
        } catch {
          adminFlag = false;
        }
      }
      setIsAdmin(adminFlag);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load Public Catalog & SiteSettings once
  useEffect(() => {
    let active = true;
    async function loadPublicCatalog() {
      try {
        const [partsSnap, modelsSnap, settingsSnap] = await Promise.all([
          getDocs(query(collection(db, 'parts'), limit(50))),
          getDocs(query(collection(db, 'tucsonModels'), limit(25))),
          getDoc(doc(db, 'siteSettings', 'main')),
        ]);
        if (!active) return;

        if (!partsSnap.empty) {
          const fetchedParts = partsSnap.docs.map((d) => d.data() as SparePart);
          setParts(fetchedParts);
        }
        if (!modelsSnap.empty) {
          const fetchedModels = modelsSnap.docs.map((d) => d.data() as TucsonModel);
          setModels(fetchedModels);
        }
        if (settingsSnap.exists()) {
          setSiteSettings(settingsSnap.data() as SiteSettingsRecord);
        }
      } catch (err) {
        // Public read should succeed; log cleanly if offline
        console.warn('Catalog initial fetch fallback active:', err);
      }
    }
    void loadPublicCatalog();
    return () => {
      active = false;
    };
  }, []);

  // Authenticated User-Scoped Live Listeners (bounded with limit)
  useEffect(() => {
    if (!authReady || !user?.uid) {
      setImportRequests([]);
      setTradeInRequests([]);
      setOrders([]);
      setQuotes([]);
      setNotifications([]);
      setAdminCustomers([]);
      return;
    }

    const uid = user.uid;
    const unsubs: Array<() => void> = [];

    const impQ = isAdmin
      ? query(collection(db, 'importRequests'), limit(50))
      : query(collection(db, 'importRequests'), where('userId', '==', uid), limit(50));
    unsubs.push(
      onSnapshot(
        impQ,
        (snap) => setImportRequests(snap.docs.map((d) => d.data() as ImportRequestRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'importRequests')
      )
    );

    const trQ = isAdmin
      ? query(collection(db, 'tradeInRequests'), limit(50))
      : query(collection(db, 'tradeInRequests'), where('userId', '==', uid), limit(50));
    unsubs.push(
      onSnapshot(
        trQ,
        (snap) => setTradeInRequests(snap.docs.map((d) => d.data() as TradeInRequestRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'tradeInRequests')
      )
    );

    const ordQ = isAdmin
      ? query(collection(db, 'orders'), limit(50))
      : query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    unsubs.push(
      onSnapshot(
        ordQ,
        (snap) => setOrders(snap.docs.map((d) => d.data() as CustomerOrderRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      )
    );

    const qtQ = isAdmin
      ? query(collection(db, 'quotes'), limit(50))
      : query(collection(db, 'quotes'), where('userId', '==', uid), limit(50));
    unsubs.push(
      onSnapshot(
        qtQ,
        (snap) => setQuotes(snap.docs.map((d) => d.data() as PriceQuoteRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'quotes')
      )
    );

    const notifQ = query(collection(db, 'notifications'), where('userId', '==', uid), limit(50));
    unsubs.push(
      onSnapshot(
        notifQ,
        (snap) => setNotifications(snap.docs.map((d) => d.data() as AppNotificationRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    if (isAdmin) {
      const custQ = query(collection(db, 'users'), limit(50));
      unsubs.push(
        onSnapshot(
          custQ,
          (snap) =>
            setAdminCustomers(
              snap.docs.map(
                (d) =>
                  d.data() as {
                    uid: string;
                    displayName: string;
                    email: string;
                    phone?: string;
                    city?: string;
                  }
              )
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user?.uid, isAdmin]);

  const vinCheck = useMemo(() => inspectTucsonVin(vinInput), [vinInput]);

  const filteredParts = useMemo(
    () =>
      searchAndFilterParts(parts, {
        query: searchQuery,
        categoryId: selectedCategory,
        conditionType: selectedCondition,
        generation: selectedGen,
        year: selectedYear,
        vin: vinInput,
      }),
    [parts, searchQuery, selectedCategory, selectedCondition, selectedGen, selectedYear, vinInput]
  );

  const addToCart = (part: SparePart, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.part.id === part.id);
      if (existing) {
        return prev.map((i) => (i.part.id === part.id ? { ...i, quantity: i.quantity + qty } : i));
      }
      return [...prev, { part, quantity: qty }];
    });
    setCartOpen(true);
  };

  const totalCartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const navLinks: Array<{ id: ActiveTab; ar: string; en: string }> = [
    { id: 'home', ar: 'الرئيسية', en: 'Home' },
    { id: 'catalog', ar: 'الكتالوج', en: 'Catalog' },
    { id: 'import', ar: 'الاستيراد', en: 'Import' },
    { id: 'tradein', ar: 'الاستبدال', en: 'Trade-In' },
    { id: 'account', ar: isAdmin ? 'الإدارة' : 'الحساب', en: isAdmin ? 'Admin' : 'Account' },
  ];

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#090A0D] text-white flex flex-col">
      {showSplash && <SplashScreen lang={lang} onEnterApp={() => setShowSplash(false)} />}

      {/* Top Navigation Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-[#090A0D]/95 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="font-display text-base md:text-lg font-extrabold tracking-[0.14em] text-white whitespace-nowrap shrink-0"
          >
            {BUSINESS_INFO.brandEn}
          </button>

          {/* Zone 2: 5 Single-line Nav Links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const active = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNavigate(link.id)}
                  className={`text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-white border-red-600'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-white/30'
                  }`}
                >
                  {lang === 'ar' ? link.ar : link.en}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA Action (+ Mobile Menu button on <md) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {lang === 'ar' ? 'السلة' : 'Cart'} ({totalCartCount})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={lang === 'ar' ? 'القائمة' : 'Menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg border border-white/15 bg-[#12141B] text-white"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Nav */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-white/10 bg-[#0D0F14] px-4 py-3 space-y-1"
          >
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNavigate(link.id)}
                className={`block w-full text-start px-3 py-2.5 rounded-lg text-sm font-semibold ${
                  activeTab === link.id ? 'bg-red-600 text-white' : 'text-slate-200 hover:bg-white/5'
                }`}
              >
                {lang === 'ar' ? link.ar : link.en}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Full-Width Advertising Marquee Bar */}
      <div
        role="region"
        aria-label={lang === 'ar' ? 'شريط إعلاني — أبو ميرال' : 'Promotional Announcement Bar'}
        className="promo-ticker-wrapper w-full overflow-hidden border-b border-red-600/40 bg-gradient-to-r from-[#0F1117] via-[#191116] to-[#0F1117]"
      >
        <div className="max-w-full flex items-center h-9">
          <div className="shrink-0 h-full px-3 md:px-4 bg-red-600 text-white flex items-center gap-2 text-[11px] md:text-xs font-bold tracking-wide z-10 shadow-md">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
            <span>{lang === 'ar' ? 'إعلان أبو ميرال' : 'ABU MIRAL'}</span>
          </div>

          <div className="flex-1 min-w-0 overflow-hidden">
            <div className={lang === 'ar' ? 'promo-ticker-track-rtl' : 'promo-ticker-track-ltr'}>
              {[0, 1].map((dupIdx) => (
                <div
                  key={dupIdx}
                  aria-hidden={dupIdx === 1}
                  className="flex items-center gap-8 px-6 text-xs md:text-[13px] font-semibold text-slate-100 whitespace-nowrap"
                >
                  <span className="text-white font-bold">
                    {lang === 'ar'
                      ? 'أبو ميرال بيع وشراء السيارات واستيراد قطع غيار السيارات من الصين'
                      : 'ABU MIRAL — Car Buying & Selling & Direct Auto Spare Parts Import from China'}
                  </span>
                  <span className="text-red-500" aria-hidden="true">◆</span>
                  <span>
                    {lang === 'ar'
                      ? 'جميع قطع غيار هيونداي توسان (2004 – 2026) أصلي OEM وبدائل تجارية مضمونة'
                      : 'All Hyundai Tucson Parts (2004–2026) — Genuine OEM & Verified Aftermarket'}
                  </span>
                  <span className="text-red-500" aria-hidden="true">◆</span>
                  <span>
                    {lang === 'ar'
                      ? 'استيراد مباشر من الصين · خدمة استبدال القطع · توصيل وتتبع'
                      : 'Direct China Sourcing · Managed Part Trade-In · Door-to-Door Tracking'}
                  </span>
                  <span className="text-red-500" aria-hidden="true">◆</span>
                  <a
                    href={`https://wa.me/${BUSINESS_INFO.whatsappRaw}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-300 hover:text-emerald-200 underline-offset-2 hover:underline inline-flex items-center gap-1"
                  >
                    <span>{lang === 'ar' ? 'واتساب مباشر:' : 'WhatsApp:'}</span>
                    <span dir="ltr" className="font-mono-tabular">
                      {BUSINESS_INFO.whatsappDisplay}
                    </span>
                  </a>
                  <span className="text-red-500" aria-hidden="true">◆</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 md:py-10 space-y-10">
        {activeTab === 'home' && (
          <>
            {/* Secondary Utility Toolbar (Lives cleanly in Hero workspace, NOT Header) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10 text-xs">
              <p className="text-slate-300">
                {lang === 'ar' ? siteSettings.announcementAr : siteSettings.announcementEn}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#12141B] px-3 py-1.5 font-semibold text-slate-200 hover:border-white/30 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAiOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-[#171319] px-3 py-1.5 font-semibold text-white hover:bg-red-600 transition-colors whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-red-400" />
                  <span>ABU MIRAL AI ASSISTANT</span>
                </button>
                <PWAInstallButton lang={lang} />
              </div>
            </div>

            {/* Hero Split: Brand Identity + 3D Hyundai Tucson Studio */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-center space-y-5">
                <div className="space-y-2">
                  <p className="font-display text-xs font-bold tracking-[0.22em] text-red-500">
                    {BUSINESS_INFO.taglineEn}
                  </p>
                  <h1
                    className="text-3xl md:text-4xl font-extrabold text-white leading-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    {lang === 'ar' ? siteSettings.heroTitleAr : siteSettings.heroTitleEn}
                  </h1>
                  <p className="text-sm md:text-base text-slate-300 leading-relaxed">
                    {lang === 'ar' ? siteSettings.heroSubtitleAr : siteSettings.heroSubtitleEn}
                  </p>
                </div>

                {/* Primary Hero CTAs */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleNavigate('catalog')}
                    className="px-5 py-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {lang === 'ar' ? 'تصفح كتالوج القطع' : 'Browse Parts Catalog'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('import')}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-white/20 bg-[#12141B] hover:border-white/40 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <Ship className="w-4 h-4 text-red-500" />
                    <span>{lang === 'ar' ? 'طلب قطعة غير متوفرة' : 'Import from China'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('tradein')}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-white/20 bg-[#12141B] hover:border-white/40 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-4 h-4 text-slate-300" />
                    <span>{lang === 'ar' ? 'خدمة الاستبدال' : 'Part Trade-In'}</span>
                  </button>
                  <a
                    href={`https://wa.me/${BUSINESS_INFO.whatsappRaw}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-emerald-500/40 bg-[#0F1B17] hover:bg-emerald-950 text-emerald-300 text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'واتساب مباشر' : 'WhatsApp'}</span>
                  </a>
                </div>

                <p className="text-xs text-slate-400">
                  {BUSINESS_INFO.brandAr} · {BUSINESS_INFO.ownerAr} ·{' '}
                  <span dir="ltr" className="font-mono-tabular inline-block">
                    {BUSINESS_INFO.whatsappDisplay}
                  </span>
                </p>
              </div>

              <div className="lg:col-span-7 h-[320px] sm:h-[380px] lg:h-full lg:min-h-[430px] rounded-2xl overflow-hidden border border-white/10 bg-[#090A0D]">
                <Tucson3DViewport mode="showcase" lang={lang} />
              </div>
            </section>

            {/* Energetic Sudanese Male Commercial Voiceover */}
            <PromoVoiceBanner lang={lang} />

            {/* Smart Search Bar */}
            <section
              aria-label={lang === 'ar' ? 'البحث الذكي عن قطع التوسان' : 'Smart Tucson Parts Search'}
              className="bg-[#12141B] border border-white/10 rounded-2xl p-5 md:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base md:text-lg font-bold text-white">
                  {lang === 'ar'
                    ? 'البحث الذكي بالموديل أو رقم القطعة أو الهيكل VIN'
                    : 'Smart Search by Part, Part Number, Model, or VIN'}
                </h2>
                <button
                  type="button"
                  onClick={() => setAiOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    {lang === 'ar' ? 'بحث بصورة القطعة (AI)' : 'Search by Part Photo (AI)'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-4 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === 'ar'
                        ? 'اسم القطعة أو رقمها (مثال: 58101-N9A00)'
                        : 'Part name or Part Number...'
                    }
                    className="w-full rounded-lg bg-[#090A0D] border border-white/15 ps-10 pe-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <select
                    aria-label={lang === 'ar' ? 'اختيار موديل التوسان' : 'Select Tucson Model'}
                    value={selectedGen}
                    onChange={(e) => setSelectedGen(e.target.value)}
                    className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  >
                    <option value="">{lang === 'ar' ? 'كل أجيال توسان' : 'All Tucson Generations'}</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.generation}>
                        {m.generation} ({m.yearFrom}–{m.yearTo})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    aria-label={lang === 'ar' ? 'سنة الصنع' : 'Manufacturing Year'}
                    value={selectedYear ?? ''}
                    onChange={(e) => setSelectedYear(e.target.value ? Number(e.target.value) : null)}
                    className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2.5 text-sm text-white font-mono-tabular focus:border-red-500 focus:outline-none"
                  >
                    <option value="">{lang === 'ar' ? 'كل السنوات' : 'All Years'}</option>
                    {Array.from({ length: 23 }, (_, i) => 2026 - i).map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <input
                    type="text"
                    aria-label="VIN Number"
                    value={vinInput}
                    onChange={(e) => setVinInput(e.target.value)}
                    placeholder={lang === 'ar' ? 'رقم الهيكل VIN (17 خانة)' : '17-char VIN'}
                    className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2.5 text-sm text-white font-mono-tabular focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              {vinInput.trim() && (
                <div className="text-xs flex items-center gap-2 text-slate-300">
                  <CheckCircle2
                    className={`w-4 h-4 ${
                      vinCheck.isValidFormat && vinCheck.isHyundaiTucsonLikely
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }`}
                  />
                  <span>
                    {vinCheck.isValidFormat && vinCheck.isHyundaiTucsonLikely
                      ? lang === 'ar'
                        ? `رقم هيكل هيونداي صحيح · الجيل المقترح: ${vinCheck.suggestedGeneration || '-'} · السنة: ${vinCheck.decodedYear || '-'}`
                        : `Valid Hyundai VIN · Suggested Gen: ${vinCheck.suggestedGeneration || '-'} · Year: ${vinCheck.decodedYear || '-'}`
                      : lang === 'ar'
                        ? 'لم يتم التحقق من تطابق رقم الهيكل بالكامل — يرجى التأكد من 17 خانة أو التواصل معنا.'
                        : 'VIN not verified as a 17-character Hyundai chassis code — contact us to verify fitment.'}
                  </span>
                </div>
              )}
            </section>

            {/* Featured Parts & OEM / Aftermarket Showcase */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {lang === 'ar'
                      ? 'أحدث القطع والأكثر طلباً وعروض الاستيراد من الصين'
                      : 'Featured, Most Requested & China Import Parts'}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {lang === 'ar'
                      ? 'عرض واضح للقطع الأصلية OEM والبدائل التجارية المعتمدة · العينات الأولية موسومة بوضوح حتى إدخال مخزون الإدارة الفعلي.'
                      : 'Clear distinction between OEM Original and Certified Aftermarket parts.'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-[#12141B] p-1 rounded-lg border border-white/10">
                  {(
                    [
                      { id: 'all', ar: 'الكل', en: 'All' },
                      { id: 'oem', ar: 'أصلي OEM', en: 'OEM' },
                      { id: 'aftermarket', ar: 'بديل تجاري', en: 'Aftermarket' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedCondition(f.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        selectedCondition === f.id
                          ? 'bg-red-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {lang === 'ar' ? f.ar : f.en}
                    </button>
                  ))}
                </div>
              </div>

              {filteredParts.length === 0 ? (
                <div className="bg-[#12141B] border border-white/10 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-slate-300">
                    {lang === 'ar'
                      ? 'لم نجد هذه القطعة في الكتالوج الحالي — يمكنك طلب استيرادها مباشرة من الصين!'
                      : 'No matching part found in current stock — request a direct China import!'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavigate('import')}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                  >
                    {lang === 'ar' ? 'طلب استيراد من الصين' : 'Request China Import'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredParts.slice(0, 6).map((part) => (
                    <PartCard
                      key={part.id}
                      part={part}
                      lang={lang}
                      selectedGeneration={selectedGen}
                      selectedYear={selectedYear}
                      vin={vinInput}
                      onSelectPart={setSelectedPart}
                      onAddToCart={(p) => addToCart(p, 1)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'catalog' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  {lang === 'ar' ? 'كتالوج قطع غيار هيونداي توسان (16 قسم)' : 'Hyundai Tucson 16-Category Catalog'}
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  {lang === 'ar'
                    ? 'اختر التصنيف أو الموديل أو ابحث برقم القطعة OEM للتحقق من التوافق.'
                    : 'Filter by any of the 16 Tucson systems, generation, year, or OEM Part Number.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'ar' ? 'بحث في الكتالوج...' : 'Search catalog...'}
                  className="rounded-lg bg-[#12141B] border border-white/15 px-3.5 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                />
                <select
                  value={selectedCondition}
                  onChange={(e) => setSelectedCondition(e.target.value as PartConditionType | 'all')}
                  className="rounded-lg bg-[#12141B] border border-white/15 px-3 py-2 text-xs text-white"
                >
                  <option value="all">{lang === 'ar' ? 'أصلي + بديل' : 'OEM + Aftermarket'}</option>
                  <option value="oem">{lang === 'ar' ? 'أصلي OEM فقط' : 'OEM Only'}</option>
                  <option value="aftermarket">{lang === 'ar' ? 'بديل تجاري فقط' : 'Aftermarket Only'}</option>
                </select>
              </div>
            </div>

            {/* 16 Categories Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`p-2.5 rounded-lg text-xs font-semibold text-start border transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-[#12141B] border-white/10 text-slate-300 hover:border-white/30'
                }`}
              >
                <span className="block font-mono-tabular text-[10px] opacity-75">ALL</span>
                <span className="block truncate">{lang === 'ar' ? 'جميع الأقسام' : 'All 16 Systems'}</span>
              </button>
              {PART_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`p-2.5 rounded-lg text-xs font-semibold text-start border transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-[#12141B] border-white/10 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <span className="block font-mono-tabular text-[10px] opacity-75">
                    {String(cat.order).padStart(2, '0')} · {cat.code}
                  </span>
                  <span className="block truncate">{lang === 'ar' ? cat.nameAr : cat.nameEn}</span>
                </button>
              ))}
            </div>

            {filteredParts.length === 0 ? (
              <div className="bg-[#12141B] border border-white/10 rounded-xl p-10 text-center space-y-3">
                <Wrench className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm text-slate-300">
                  {lang === 'ar'
                    ? 'لا توجد قطع مضافة في هذا القسم حالياً. اطلب توفيرها مباشرة من الصين!'
                    : 'No parts currently listed under this filter. Request direct sourcing from China!'}
                </p>
                <button
                  type="button"
                  onClick={() => handleNavigate('import')}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                >
                  {lang === 'ar' ? 'الذهاب إلى الاستيراد من الصين' : 'Open IMPORT FROM CHINA'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredParts.map((part) => (
                  <PartCard
                    key={part.id}
                    part={part}
                    lang={lang}
                    selectedGeneration={selectedGen}
                    selectedYear={selectedYear}
                    vin={vinInput}
                    onSelectPart={setSelectedPart}
                    onAddToCart={(p) => addToCart(p, 1)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'import' && (
          <ImportChinaView
            lang={lang}
            user={user}
            models={models}
            requests={importRequests}
            onSignInRequired={() => void signInWithGoogle()}
          />
        )}

        {activeTab === 'tradein' && (
          <TradeInView
            lang={lang}
            user={user}
            models={models}
            requests={tradeInRequests}
            onSignInRequired={() => void signInWithGoogle()}
          />
        )}

        {activeTab === 'account' && (
          <AccountAndAdminView
            lang={lang}
            user={user}
            isAdmin={isAdmin}
            parts={parts}
            models={models}
            orders={orders}
            quotes={quotes}
            notifications={notifications}
            adminImportRequests={importRequests}
            adminTradeInRequests={tradeInRequests}
            adminCustomers={adminCustomers}
            siteSettings={siteSettings}
          />
        )}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-white/10 bg-[#0B0C10] py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="text-center md:text-start space-y-1">
            <p className="font-display font-bold text-white tracking-wider">
              {BUSINESS_INFO.brandEn} — {BUSINESS_INFO.brandAr}
            </p>
            <p>
              {BUSINESS_INFO.ownerAr} · {BUSINESS_INFO.email} ·{' '}
              <span className="font-mono-tabular">{BUSINESS_INFO.whatsappDisplay}</span>
            </p>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={`https://wa.me/${BUSINESS_INFO.whatsappRaw}`}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 hover:underline"
            >
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="text-slate-300 hover:text-white"
            >
              ABU MIRAL AI
            </button>
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="text-slate-300 hover:text-white"
            >
              {lang === 'ar' ? 'عرض الافتتاح 3D' : '3D Intro'}
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <PartDetailModal
        part={selectedPart}
        onClose={() => setSelectedPart(null)}
        lang={lang}
        selectedGeneration={selectedGen}
        selectedYear={selectedYear}
        vin={vinInput}
        onAddToCart={addToCart}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lang={lang}
        user={user}
        items={cart}
        onUpdateQty={(id, qty) =>
          setCart((prev) => prev.map((i) => (i.part.id === id ? { ...i, quantity: qty } : i)))
        }
        onRemoveItem={(id) => setCart((prev) => prev.filter((i) => i.part.id !== id))}
        onClearCart={() => setCart([])}
        onSignInRequired={() => void signInWithGoogle()}
      />

      <AIAssistantModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        lang={lang}
        selectedModel={selectedGen}
        selectedYear={selectedYear}
        vin={vinInput}
        parts={parts}
        onGoToImport={() => handleNavigate('import')}
      />

      <OfflineIndicator lang={lang} />
    </div>
  );
}
