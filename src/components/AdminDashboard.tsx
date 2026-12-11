import React, { useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  Car,
  FileText,
  Package,
  Plus,
  Settings,
  Ship,
  Trash2,
  Users,
  ArrowLeftRight,
} from 'lucide-react';
import { DEMO_SPARE_PARTS, PART_CATEGORIES } from '../data/tucsonCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { calculateAdminProfitMetrics } from '../utils/catalogLogic';
import type {
  AppLang,
  CustomerOrderRecord,
  ImportRequestRecord,
  ImportStatus,
  OrderStatus,
  PartConditionType,
  PriceQuoteRecord,
  SiteSettingsRecord,
  SparePart,
  TradeInRequestRecord,
  TradeInStatus,
  TucsonModel,
} from '../types';

interface AdminDashboardProps {
  lang: AppLang;
  parts: SparePart[];
  models: TucsonModel[];
  importRequests: ImportRequestRecord[];
  tradeInRequests: TradeInRequestRecord[];
  orders: CustomerOrderRecord[];
  quotes: PriceQuoteRecord[];
  customers: Array<{ uid: string; displayName: string; email: string; phone?: string; city?: string }>;
  siteSettings: SiteSettingsRecord;
}

type AdminSection =
  | 'parts'
  | 'models'
  | 'imports'
  | 'tradeins'
  | 'orders'
  | 'quotes'
  | 'customers'
  | 'reports'
  | 'notifications'
  | 'content';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  lang,
  parts,
  models,
  importRequests,
  tradeInRequests,
  orders,
  quotes,
  customers,
  siteSettings,
}) => {
  const [section, setSection] = useState<AdminSection>('parts');
  const [toast, setToast] = useState<string | null>(null);

  // Add Part State
  const [partNameAr, setPartNameAr] = useState('');
  const [partNameEn, setPartNameEn] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [partCat, setPartCat] = useState(PART_CATEGORIES[0].id);
  const [partCond, setPartCond] = useState<PartConditionType>('oem');
  const [partBrand, setPartBrand] = useState('Hyundai Mobis OEM');
  const [partGens, setPartGens] = useState('NX4,TL');
  const [partYearFrom, setPartYearFrom] = useState(2016);
  const [partYearTo, setPartYearTo] = useState(2026);
  const [partPrice, setPartPrice] = useState(0);
  const [partCost, setPartCost] = useState(0);
  const [partStock, setPartStock] = useState(1);
  const [partImg, setPartImg] = useState('');
  const [partChinaOffer, setPartChinaOffer] = useState(false);

  // Add Model State
  const [mNameAr, setMNameAr] = useState('');
  const [mNameEn, setMNameEn] = useState('');
  const [mGen, setMGen] = useState('');
  const [mChassis, setMChassis] = useState('');
  const [mYearFrom, setMYearFrom] = useState(2024);
  const [mYearTo, setMYearTo] = useState(2026);

  // Quote Form State
  const [qUserId, setQUserId] = useState('');
  const [qCustomerName, setQCustomerName] = useState('');
  const [qTitle, setQTitle] = useState('');
  const [qAmount, setQAmount] = useState(0);
  const [qNotes, setQNotes] = useState('');

  // Notification State
  const [nUserId, setNUserId] = useState('');
  const [nTitleAr, setNTitleAr] = useState('');
  const [nBodyAr, setNBodyAr] = useState('');

  // Home Content State
  const [heroAr, setHeroAr] = useState(siteSettings.heroTitleAr);
  const [heroEn, setHeroEn] = useState(siteSettings.heroTitleEn);
  const [subAr, setSubAr] = useState(siteSettings.heroSubtitleAr);
  const [annAr, setAnnAr] = useState(siteSettings.announcementAr || '');
  const [waNum, setWaNum] = useState(siteSettings.whatsappNumber);

  const metrics = calculateAdminProfitMetrics(orders);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const handleAddPart = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `part_${Date.now()}`;
    try {
      await setDoc(doc(db, 'parts', id), {
        id,
        nameAr: partNameAr.trim(),
        nameEn: (partNameEn || partNameAr).trim(),
        partNumber: partNumber.trim().toUpperCase(),
        categoryId: partCat,
        conditionType: partCond,
        brand: partBrand.trim(),
        compatibleGenerations: partGens.trim(),
        yearFrom: Number(partYearFrom),
        yearTo: Number(partYearTo),
        priceUsd: Number(partPrice),
        costUsd: Number(partCost),
        stockQty: Number(partStock),
        imageUrl: partImg.trim(),
        isFeatured: true,
        isMostRequested: false,
        isChinaOffer: partChinaOffer,
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPartNameAr('');
      setPartNameEn('');
      setPartNumber('');
      setPartPrice(0);
      setPartCost(0);
      flash(lang === 'ar' ? 'تمت إضافة القطعة للمخزون الفعلي' : 'Real part added to catalog');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `parts/${id}`);
    }
  };

  const handleDeletePart = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'parts', id));
      flash(lang === 'ar' ? 'تم حذف القطعة' : 'Part deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `parts/${id}`);
    }
  };

  const handleSeedDemoCatalog = async () => {
    try {
      for (const p of DEMO_SPARE_PARTS.slice(0, 6)) {
        await setDoc(doc(db, 'parts', p.id), {
          ...p,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      flash(lang === 'ar' ? 'تم حفظ العينات التجريبية في Firestore' : 'Demo items saved to Firestore');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'parts/demo');
    }
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `model_${Date.now()}`;
    try {
      await setDoc(doc(db, 'tucsonModels', id), {
        id,
        nameAr: mNameAr.trim(),
        nameEn: (mNameEn || mNameAr).trim(),
        generation: mGen.trim().toUpperCase(),
        chassisCode: mChassis.trim().toUpperCase(),
        yearFrom: Number(mYearFrom),
        yearTo: Number(mYearTo),
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMNameAr('');
      setMNameEn('');
      setMGen('');
      setMChassis('');
      flash(lang === 'ar' ? 'تمت إضافة الموديل بنجاح' : 'Model added');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tucsonModels/${id}`);
    }
  };

  const handleUpdateImport = async (
    req: ImportRequestRecord,
    status: ImportStatus,
    quoteUsd?: number,
    tracking?: string
  ) => {
    try {
      const updatePayload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (typeof quoteUsd === 'number' && !Number.isNaN(quoteUsd)) {
        updatePayload.quoteAmountUsd = quoteUsd;
      }
      if (tracking) {
        updatePayload.shippingTrackingCode = tracking;
      }
      await updateDoc(doc(db, 'importRequests', req.id), updatePayload);
      flash(lang === 'ar' ? 'تم تحديث طلب الاستيراد' : 'Import request updated');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `importRequests/${req.id}`);
    }
  };

  const handleUpdateTradeIn = async (
    req: TradeInRequestRecord,
    status: TradeInStatus,
    creditUsd?: number,
    notes?: string
  ) => {
    try {
      const updatePayload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (typeof creditUsd === 'number' && !Number.isNaN(creditUsd)) {
        updatePayload.offeredCreditUsd = creditUsd;
      }
      if (notes) {
        updatePayload.adminNotes = notes;
      }
      await updateDoc(doc(db, 'tradeInRequests', req.id), updatePayload);
      flash(lang === 'ar' ? 'تم تحديث حالة طلب الاستبدال' : 'Trade-in updated');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tradeInRequests/${req.id}`);
    }
  };

  const handleUpdateOrder = async (order: CustomerOrderRecord, status: OrderStatus, profitUsd?: number) => {
    try {
      const payload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (typeof profitUsd === 'number' && !Number.isNaN(profitUsd)) {
        payload.estimatedProfitUsd = profitUsd;
      }
      await updateDoc(doc(db, 'orders', order.id), payload);
      flash(lang === 'ar' ? 'تم تحديث حالة الطلب' : 'Order updated');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qUserId.trim()) return;
    const id = `qt_${Date.now()}`;
    try {
      await setDoc(doc(db, 'quotes', id), {
        id,
        userId: qUserId.trim(),
        customerName: qCustomerName.trim() || 'Customer',
        referenceType: 'catalog',
        referenceId: id,
        title: qTitle.trim(),
        amountUsd: Number(qAmount),
        notes: qNotes.trim(),
        status: 'sent',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setQTitle('');
      setQNotes('');
      flash(lang === 'ar' ? 'تم إرسال عرض السعر للعميل' : 'Quote sent');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `quotes/${id}`);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nUserId.trim()) return;
    const id = `nt_${Date.now()}`;
    try {
      await setDoc(doc(db, 'notifications', id), {
        id,
        userId: nUserId.trim(),
        titleAr: nTitleAr.trim(),
        titleEn: nTitleAr.trim(),
        bodyAr: nBodyAr.trim(),
        bodyEn: nBodyAr.trim(),
        type: 'order',
        isRead: false,
        createdAt: serverTimestamp(),
      });
      setNTitleAr('');
      setNBodyAr('');
      flash(lang === 'ar' ? 'تم إرسال الإشعار للعميل' : 'Notification sent');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
    }
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'siteSettings', 'main'), {
        id: 'main',
        heroTitleAr: heroAr.trim(),
        heroTitleEn: heroEn.trim(),
        heroSubtitleAr: subAr.trim(),
        heroSubtitleEn: siteSettings.heroSubtitleEn,
        announcementAr: annAr.trim(),
        announcementEn: siteSettings.announcementEn || '',
        whatsappNumber: waNum.trim(),
        chinaImportLeadDays: siteSettings.chinaImportLeadDays || '10–18',
        updatedAt: serverTimestamp(),
      });
      flash(lang === 'ar' ? 'تم حفظ محتوى الصفحة الرئيسية' : 'Homepage content saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteSettings/main');
    }
  };

  const navItems: Array<{ id: AdminSection; ar: string; en: string; icon: React.ReactNode }> = [
    { id: 'parts', ar: 'قطع الغيار والمخزون', en: 'Parts & Inventory', icon: <Package className="w-4 h-4" /> },
    { id: 'models', ar: 'موديلات توسان', en: 'Tucson Models', icon: <Car className="w-4 h-4" /> },
    { id: 'imports', ar: 'طلبات الصين', en: 'China Imports', icon: <Ship className="w-4 h-4" /> },
    { id: 'tradeins', ar: 'طلبات الاستبدال', en: 'Trade-Ins', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { id: 'orders', ar: 'الطلبات والشحن', en: 'Orders & Shipping', icon: <FileText className="w-4 h-4" /> },
    { id: 'quotes', ar: 'عروض الأسعار', en: 'Price Quotes', icon: <FileText className="w-4 h-4" /> },
    { id: 'customers', ar: 'العملاء', en: 'Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'reports', ar: 'تقارير المبيعات والأرباح', en: 'Sales & Profit', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'notifications', ar: 'الإشعارات', en: 'Notifications', icon: <Bell className="w-4 h-4" /> },
    { id: 'content', ar: 'محتوى الرئيسية', en: 'Home Content', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="p-3 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs font-semibold">
          {toast}
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              section === item.id
                ? 'bg-red-600 text-white'
                : 'bg-[#12141B] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            {item.icon}
            <span>{lang === 'ar' ? item.ar : item.en}</span>
          </button>
        ))}
      </div>

      {/* 1. Parts & Inventory */}
      {section === 'parts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => void handleAddPart(e)}
            className="lg:col-span-5 bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-white">
              {lang === 'ar' ? 'إضافة قطعة غيار حقيقية' : 'Add Real Spare Part'}
            </h3>
            <input
              type="text"
              required
              value={partNameAr}
              onChange={(e) => setPartNameAr(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم القطعة بالعربية *' : 'Arabic Part Name *'}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={partNameEn}
              onChange={(e) => setPartNameEn(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Part Name'}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
                placeholder="Part Number *"
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
              <select
                value={partCat}
                onChange={(e) => setPartCat(e.target.value)}
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
              >
                {PART_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={partCond}
                onChange={(e) => setPartCond(e.target.value as PartConditionType)}
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="oem">{lang === 'ar' ? 'أصلي OEM' : 'OEM'}</option>
                <option value="aftermarket">{lang === 'ar' ? 'بديل تجاري' : 'Aftermarket'}</option>
              </select>
              <input
                type="text"
                required
                value={partBrand}
                onChange={(e) => setPartBrand(e.target.value)}
                placeholder="Brand *"
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={partGens}
                onChange={(e) => setPartGens(e.target.value)}
                placeholder="NX4,TL"
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
              <input
                type="number"
                value={partYearFrom}
                onChange={(e) => setPartYearFrom(Number(e.target.value))}
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
              <input
                type="number"
                value={partYearTo}
                onChange={(e) => setPartYearTo(Number(e.target.value))}
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-slate-400">{lang === 'ar' ? 'السعر $' : 'Price $'}</label>
                <input
                  type="number"
                  min={0}
                  value={partPrice}
                  onChange={(e) => setPartPrice(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">{lang === 'ar' ? 'التكلفة $' : 'Cost $'}</label>
                <input
                  type="number"
                  min={0}
                  value={partCost}
                  onChange={(e) => setPartCost(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">{lang === 'ar' ? 'المخزون' : 'Stock'}</label>
                <input
                  type="number"
                  min={0}
                  value={partStock}
                  onChange={(e) => setPartStock(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
                />
              </div>
            </div>
            <input
              type="text"
              value={partImg}
              onChange={(e) => setPartImg(e.target.value)}
              placeholder={lang === 'ar' ? 'رابط الصورة (اختياري)' : 'Image URL (Optional)'}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={partChinaOffer}
                onChange={(e) => setPartChinaOffer(e.target.checked)}
              />
              <span>{lang === 'ar' ? 'إدراج ضمن عروض الاستيراد من الصين' : 'Show in China Offers'}</span>
            </label>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'حفظ القطعة في الكتالوج' : 'Save Part'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white">
                {lang === 'ar' ? 'الكتالوج الحالي' : 'Catalog Inventory'} ({parts.length})
              </h3>
              <button
                type="button"
                onClick={() => void handleSeedDemoCatalog()}
                className="px-3 py-1.5 rounded-md border border-white/15 bg-[#181B24] text-[11px] font-semibold text-slate-200 hover:text-white"
              >
                {lang === 'ar' ? 'حفظ العينات التجريبية في القاعدة' : 'Seed Demo Items to DB'}
              </button>
            </div>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {parts.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-lg bg-[#0B0C10] border border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{lang === 'ar' ? p.nameAr : p.nameEn}</p>
                    <p className="text-slate-400 font-mono-tabular">
                      {p.partNumber} · ${p.priceUsd} · Qty: {p.stockQty} ·{' '}
                      {p.isDemo ? 'Demo' : 'Live'}
                    </p>
                  </div>
                  {!p.id.startsWith('demo-part-') && (
                    <button
                      type="button"
                      onClick={() => void handleDeletePart(p.id)}
                      aria-label={`Delete ${p.partNumber}`}
                      className="p-1.5 text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. Tucson Models */}
      {section === 'models' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => void handleAddModel(e)}
            className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-white">
              {lang === 'ar' ? 'إضافة موديل توسان جديد' : 'Add Tucson Model'}
            </h3>
            <input
              type="text"
              required
              value={mNameAr}
              onChange={(e) => setMNameAr(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم الموديل بالعربية *' : 'Model Arabic Name *'}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={mNameEn}
              onChange={(e) => setMNameEn(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم بالإنجليزية' : 'Model English Name'}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={mGen}
                onChange={(e) => setMGen(e.target.value)}
                placeholder="Generation (e.g. NX4)"
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
              <input
                type="text"
                required
                value={mChassis}
                onChange={(e) => setMChassis(e.target.value)}
                placeholder="Chassis Code"
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={mYearFrom}
                onChange={(e) => setMYearFrom(Number(e.target.value))}
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
              <input
                type="number"
                value={mYearTo}
                onChange={(e) => setMYearTo(Number(e.target.value))}
                className="rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              {lang === 'ar' ? 'إضافة الموديل' : 'Add Model'}
            </button>
          </form>

          <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-white">
              {lang === 'ar' ? 'الموديلات المدعومة' : 'Supported Models'} ({models.length})
            </h3>
            {models.map((m) => (
              <div key={m.id} className="p-3 rounded-lg bg-[#0B0C10] border border-white/10 text-xs">
                <p className="font-bold text-white">{lang === 'ar' ? m.nameAr : m.nameEn}</p>
                <p className="text-slate-400 font-mono-tabular">
                  {m.generation} · {m.yearFrom}–{m.yearTo} · {m.chassisCode}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. China Imports */}
      {section === 'imports' && (
        <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            {lang === 'ar' ? 'إدارة طلبات الاستيراد من الصين' : 'Manage China Import Requests'} ({importRequests.length})
          </h3>
          {importRequests.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {lang === 'ar' ? 'لا توجد طلبات استيراد واردة بعد.' : 'No import requests yet.'}
            </p>
          ) : (
            importRequests.map((req) => (
              <ImportAdminRow key={req.id} req={req} lang={lang} onSave={handleUpdateImport} />
            ))
          )}
        </div>
      )}

      {/* 4. Trade-Ins */}
      {section === 'tradeins' && (
        <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            {lang === 'ar' ? 'إدارة ومراجعة طلبات الاستبدال' : 'Manage Trade-In Approvals'} ({tradeInRequests.length})
          </h3>
          {tradeInRequests.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {lang === 'ar' ? 'لا توجد طلبات استبدال واردة بعد.' : 'No trade-in requests yet.'}
            </p>
          ) : (
            tradeInRequests.map((req) => (
              <TradeInAdminRow key={req.id} req={req} lang={lang} onSave={handleUpdateTradeIn} />
            ))
          )}
        </div>
      )}

      {/* 5. Orders & Shipping */}
      {section === 'orders' && (
        <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            {lang === 'ar' ? 'متابعة الطلبات والشحن' : 'Orders & Shipping'} ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {lang === 'ar' ? 'لا توجد طلبات مسجلة بعد.' : 'No orders recorded yet.'}
            </p>
          ) : (
            orders.map((ord) => (
              <OrderAdminRow key={ord.id} order={ord} lang={lang} onSave={handleUpdateOrder} />
            ))
          )}
        </div>
      )}

      {/* 6. Price Quotes */}
      {section === 'quotes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => void handleCreateQuote(e)}
            className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-white">
              {lang === 'ar' ? 'إصدار عرض سعر رسمي' : 'Issue Price Quote'}
            </h3>
            <select
              required
              value={qUserId}
              onChange={(e) => {
                const uid = e.target.value;
                setQUserId(uid);
                const c = customers.find((u) => u.uid === uid);
                if (c) setQCustomerName(c.displayName);
              }}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="">{lang === 'ar' ? 'اختر العميل *' : 'Select Customer *'}</option>
              {customers.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.displayName} ({c.email})
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={qTitle}
              onChange={(e) => setQTitle(e.target.value)}
              placeholder={lang === 'ar' ? 'عنوان عرض السعر *' : 'Quote Title *'}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min={0}
              required
              value={qAmount}
              onChange={(e) => setQAmount(Number(e.target.value))}
              placeholder="Amount USD"
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
            />
            <textarea
              rows={2}
              value={qNotes}
              onChange={(e) => setQNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'تفاصيل العرض...' : 'Quote details...'}
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              {lang === 'ar' ? 'إرسال عرض السعر' : 'Send Quote'}
            </button>
          </form>

          <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-white">
              {lang === 'ar' ? 'عروض الأسعار المرسلة' : 'Sent Quotes'} ({quotes.length})
            </h3>
            {quotes.map((q) => (
              <div key={q.id} className="p-3 rounded-lg bg-[#0B0C10] border border-white/10 text-xs flex justify-between">
                <div>
                  <p className="font-bold text-white">{q.title}</p>
                  <p className="text-slate-400">{q.customerName} · {q.status}</p>
                </div>
                <span className="font-mono-tabular font-bold text-white">${q.amountUsd}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. Customers */}
      {section === 'customers' && (
        <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            {lang === 'ar' ? 'سجل العملاء المسجلين' : 'Registered Customers'} ({customers.length})
          </h3>
          {customers.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {lang === 'ar' ? 'لا يوجد عملاء مسجلون بعد.' : 'No registered customers yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customers.map((c) => (
                <div key={c.uid} className="p-3 rounded-lg bg-[#0B0C10] border border-white/10 text-xs space-y-1">
                  <p className="font-bold text-white">{c.displayName}</p>
                  <p className="text-slate-400 font-mono-tabular">{c.email}</p>
                  <p className="text-slate-400">{c.phone || '-'} · {c.city || '-'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 8. Real Sales & Profit Reports */}
      {section === 'reports' && (
        <div className="bg-[#12141B] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">
              {lang === 'ar' ? 'تقارير المبيعات والأرباح الفعلية' : 'Real Sales & Profit Reports'}
            </h3>
            <p className="text-xs text-slate-400">
              {lang === 'ar'
                ? 'تُحتسب هذه الأرقام حصراً من الطلبات المسجلة فعلياً في قاعدة البيانات دون أي أرقام وهمية.'
                : 'Calculated strictly from recorded Firestore orders — zero fabricated figures.'}
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-slate-400">{lang === 'ar' ? 'إجمالي الطلبات' : 'Total Orders'}</p>
              <p className="font-mono-tabular text-2xl font-bold text-white mt-1">{metrics.totalOrders}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-slate-400">{lang === 'ar' ? 'الطلبات المسلمة' : 'Delivered'}</p>
              <p className="font-mono-tabular text-2xl font-bold text-emerald-400 mt-1">
                {metrics.deliveredCount}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-slate-400">{lang === 'ar' ? 'إجمالي المبيعات $' : 'Total Revenue'}</p>
              <p className="font-mono-tabular text-2xl font-bold text-white mt-1">
                ${metrics.totalRevenueUsd.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10">
              <p className="text-xs text-slate-400">{lang === 'ar' ? 'صافي الربح المسجل $' : 'Recorded Profit'}</p>
              <p className="font-mono-tabular text-2xl font-bold text-red-400 mt-1">
                ${metrics.totalProfitUsd.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 9. Notifications */}
      {section === 'notifications' && (
        <form
          onSubmit={(e) => void handleSendNotification(e)}
          className="max-w-lg bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-white">
            {lang === 'ar' ? 'إرسال إشعار لعميل' : 'Send Customer Notification'}
          </h3>
          <select
            required
            value={nUserId}
            onChange={(e) => setNUserId(e.target.value)}
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
          >
            <option value="">{lang === 'ar' ? 'اختر العميل *' : 'Select Customer *'}</option>
            {customers.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.displayName} ({c.email})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={nTitleAr}
            onChange={(e) => setNTitleAr(e.target.value)}
            placeholder={lang === 'ar' ? 'عنوان الإشعار *' : 'Notification Title *'}
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={3}
            required
            value={nBodyAr}
            onChange={(e) => setNBodyAr(e.target.value)}
            placeholder={lang === 'ar' ? 'نص الإشعار *' : 'Message Body *'}
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
          >
            {lang === 'ar' ? 'إرسال الإشعار' : 'Send Notification'}
          </button>
        </form>
      )}

      {/* 10. Homepage Content */}
      {section === 'content' && (
        <form
          onSubmit={(e) => void handleSaveContent(e)}
          className="max-w-2xl bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-white">
            {lang === 'ar' ? 'إدارة محتوى الصفحة الرئيسية' : 'Manage Homepage Content'}
          </h3>
          <input
            type="text"
            required
            value={heroAr}
            onChange={(e) => setHeroAr(e.target.value)}
            placeholder="Hero Title AR"
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            required
            value={heroEn}
            onChange={(e) => setHeroEn(e.target.value)}
            placeholder="Hero Title EN"
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={2}
            required
            value={subAr}
            onChange={(e) => setSubAr(e.target.value)}
            placeholder="Subtitle AR"
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={annAr}
            onChange={(e) => setAnnAr(e.target.value)}
            placeholder="Announcement Bar AR"
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            required
            value={waNum}
            onChange={(e) => setWaNum(e.target.value)}
            placeholder="WhatsApp Number"
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
          >
            {lang === 'ar' ? 'حفظ التعديلات' : 'Save Homepage Settings'}
          </button>
        </form>
      )}
    </div>
  );
};

const ImportAdminRow: React.FC<{
  req: ImportRequestRecord;
  lang: AppLang;
  onSave: (req: ImportRequestRecord, status: ImportStatus, quoteUsd?: number, tracking?: string) => Promise<void>;
}> = ({ req, lang, onSave }) => {
  const [status, setStatus] = useState<ImportStatus>(req.status);
  const [quote, setQuote] = useState<string>(req.quoteAmountUsd ? String(req.quoteAmountUsd) : '');
  const [tracking, setTracking] = useState<string>(req.shippingTrackingCode || '');

  return (
    <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-2.5 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <p className="font-bold text-white">{req.partName}</p>
          <p className="text-slate-400">
            {req.customerName} · {req.customerPhone} · {req.modelName} {req.year}
          </p>
        </div>
        <span className="font-mono-tabular text-slate-400">{req.id}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ImportStatus)}
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white"
        >
          <option value="pending">pending</option>
          <option value="quoted">quoted</option>
          <option value="approved">approved</option>
          <option value="shipped_china">shipped_china</option>
          <option value="arrived">arrived</option>
          <option value="delivered">delivered</option>
          <option value="cancelled">cancelled</option>
        </select>
        <input
          type="number"
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
          placeholder="Quote USD"
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white font-mono-tabular"
        />
        <input
          type="text"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          placeholder="Tracking Code"
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white font-mono-tabular"
        />
        <button
          type="button"
          onClick={() =>
            void onSave(req, status, quote ? Number(quote) : undefined, tracking.trim() || undefined)
          }
          className="rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold py-1.5"
        >
          {lang === 'ar' ? 'تحديث' : 'Update'}
        </button>
      </div>
    </div>
  );
};

const TradeInAdminRow: React.FC<{
  req: TradeInRequestRecord;
  lang: AppLang;
  onSave: (req: TradeInRequestRecord, status: TradeInStatus, creditUsd?: number, notes?: string) => Promise<void>;
}> = ({ req, lang, onSave }) => {
  const [status, setStatus] = useState<TradeInStatus>(req.status);
  const [credit, setCredit] = useState<string>(req.offeredCreditUsd ? String(req.offeredCreditUsd) : '');
  const [notes, setNotes] = useState<string>(req.adminNotes || '');

  return (
    <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-2.5 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <p className="font-bold text-white">
            {req.oldPartName} → {req.desiredPartName}
          </p>
          <p className="text-slate-400">
            {req.customerName} · {req.customerPhone} · {req.modelName} {req.year} · Grade: {req.conditionGrade}
          </p>
          <p className="text-slate-300 mt-1">{req.conditionDescription}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as TradeInStatus)}
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white"
        >
          <option value="pending_review">pending_review</option>
          <option value="offer_sent">offer_sent</option>
          <option value="accepted">accepted</option>
          <option value="rejected">rejected</option>
          <option value="completed">completed</option>
        </select>
        <input
          type="number"
          value={credit}
          onChange={(e) => setCredit(e.target.value)}
          placeholder="Offered Credit $"
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white font-mono-tabular"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Admin Notes"
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white"
        />
        <button
          type="button"
          onClick={() =>
            void onSave(req, status, credit ? Number(credit) : undefined, notes.trim() || undefined)
          }
          className="rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold py-1.5"
        >
          {lang === 'ar' ? 'حفظ القرار' : 'Save Decision'}
        </button>
      </div>
    </div>
  );
};

const OrderAdminRow: React.FC<{
  order: CustomerOrderRecord;
  lang: AppLang;
  onSave: (order: CustomerOrderRecord, status: OrderStatus, profitUsd?: number) => Promise<void>;
}> = ({ order, lang, onSave }) => {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [profit, setProfit] = useState<string>(
    typeof order.estimatedProfitUsd === 'number' ? String(order.estimatedProfitUsd) : ''
  );

  return (
    <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-2 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <p className="font-bold text-white">{order.customerName} · {order.customerPhone}</p>
          <p className="text-slate-300">{order.itemsSummary}</p>
          <p className="text-slate-400">{order.deliveryAddress} · ${order.totalUsd}</p>
        </div>
        <span className="font-mono-tabular text-slate-400">{order.id}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as OrderStatus)}
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white"
        >
          <option value="pending">pending</option>
          <option value="confirmed">confirmed</option>
          <option value="shipping">shipping</option>
          <option value="delivered">delivered</option>
          <option value="cancelled">cancelled</option>
        </select>
        <input
          type="number"
          value={profit}
          onChange={(e) => setProfit(e.target.value)}
          placeholder="Recorded Profit $"
          className="rounded-md bg-[#13161E] border border-white/15 px-2.5 py-1.5 text-white font-mono-tabular"
        />
        <button
          type="button"
          onClick={() => void onSave(order, status, profit ? Number(profit) : undefined)}
          className="rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold py-1.5"
        >
          {lang === 'ar' ? 'حفظ' : 'Update'}
        </button>
      </div>
    </div>
  );
};
