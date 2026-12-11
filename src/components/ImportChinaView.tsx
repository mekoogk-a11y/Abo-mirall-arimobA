import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { CheckCircle2, MessageCircle, PackageCheck, Plane, Ship, Upload } from 'lucide-react';
import { BUSINESS_INFO, GENERATED_IMAGES } from '../data/tucsonCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { validateImportPayload } from '../utils/catalogLogic';
import type { AppLang, ImportRequestRecord, TucsonModel } from '../types';

interface ImportChinaViewProps {
  lang: AppLang;
  user: User | null;
  models: TucsonModel[];
  requests: ImportRequestRecord[];
  onSignInRequired: () => void;
}

const STATUS_LABELS: Record<string, { ar: string; en: string; cls: string }> = {
  pending: { ar: 'قيد المراجعة والتسعير', en: 'Pending Review', cls: 'text-amber-400' },
  quoted: { ar: 'تم إرسال عرض السعر', en: 'Quote Received', cls: 'text-sky-400' },
  approved: { ar: 'تم الاعتماد وجاري التجهيز', en: 'Approved', cls: 'text-emerald-400' },
  shipped_china: { ar: 'تم الشحن من الصين', en: 'Shipped from China', cls: 'text-indigo-400' },
  arrived: { ar: 'وصلت الشحنة', en: 'Arrived', cls: 'text-emerald-400' },
  delivered: { ar: 'تم التسليم', en: 'Delivered', cls: 'text-emerald-400' },
  cancelled: { ar: 'ملغي', en: 'Cancelled', cls: 'text-slate-400' },
};

export const ImportChinaView: React.FC<ImportChinaViewProps> = ({
  lang,
  user,
  models,
  requests,
  onSignInRequired,
}) => {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [partName, setPartName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [modelName, setModelName] = useState(models[0]?.generation || 'NX4');
  const [year, setYear] = useState<number>(2022);
  const [vin, setVin] = useState('');
  const [notes, setNotes] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400000) {
      // Compress/keep under Firestore field limit by storing concise indicator or resizing on canvas
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 320 / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.65);
          if (compressed.length <= 490) {
            setImagePreview(compressed);
          } else {
            setImagePreview(`attached:${file.name}`);
          }
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    } else {
      setImagePreview(`attached:${file.name}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user) {
      onSignInRequired();
      return;
    }

    const validationErr = validateImportPayload({
      customerName: customerName || user.displayName || 'Customer',
      customerPhone,
      partName,
      modelName,
      year: Number(year),
      partNumber,
      vin,
      notes,
    });

    if (validationErr) {
      setFeedback({
        type: 'err',
        msg:
          lang === 'ar'
            ? 'يرجى تعبئة الاسم، رقم الهاتف، اسم القطعة، وسنة الصنع (2004–2035) بشكل صحيح.'
            : 'Please complete Name, Phone, Part Name, and valid Tucson Year (2004–2035).',
      });
      return;
    }

    setSubmitting(true);
    const id = `imp_${Date.now()}`;
    try {
      const payload: Record<string, unknown> = {
        id,
        userId: user.uid,
        customerName: (customerName || user.displayName || 'Customer').trim(),
        customerPhone: customerPhone.trim(),
        partName: partName.trim(),
        modelName: modelName.trim(),
        year: Number(year),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (partNumber.trim()) payload.partNumber = partNumber.trim();
      if (vin.trim()) payload.vin = vin.trim().toUpperCase();
      if (notes.trim()) payload.notes = notes.trim();
      if (imagePreview && imagePreview.length <= 500) payload.imageUrl = imagePreview;

      await setDoc(doc(db, 'importRequests', id), payload);
      setPartName('');
      setPartNumber('');
      setVin('');
      setNotes('');
      setImagePreview('');
      setFeedback({
        type: 'ok',
        msg:
          lang === 'ar'
            ? 'تم استلام طلب الاستيراد من الصين بنجاح! سيقوم أبو ميرال بمراجعته وإرسال عرض السعر قريباً.'
            : 'China import request submitted! Admin will review and send a quote shortly.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `importRequests/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomerDecision = async (reqId: string, nextStatus: 'approved' | 'cancelled') => {
    try {
      await updateDoc(doc(db, 'importRequests', reqId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `importRequests/${reqId}`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#12141B]">
        <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch">
          <div className="p-6 md:p-8 flex flex-col justify-center space-y-4">
            <p className="font-display text-xs tracking-[0.2em] text-red-500 font-bold">
              IMPORT FROM CHINA
            </p>
            <h1 className="text-2xl md:text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
              {lang === 'ar'
                ? 'استيراد قطع غيار توسان مباشرة من الصين إلى بابك'
                : 'Direct China Sourcing for Any Hyundai Tucson Part'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? 'اطلب أي قطعة غير متوفرة في السوق المحلي سواء كانت أصلية OEM أو بديلاً معتمداً، مع فحص رقم الهيكل VIN وتتبع الشحن من قوانغتشو.'
                : 'Request any unavailable OEM or verified aftermarket Tucson part with VIN verification and shipment tracking from Guangzhou.'}
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Plane className="w-4 h-4 text-red-500" />
                {lang === 'ar' ? 'شحن جوي سريع' : 'Express Air Freight'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Ship className="w-4 h-4 text-slate-300" />
                {lang === 'ar' ? 'شحن بحري اقتصادي' : 'Sea Cargo Consolidation'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <PackageCheck className="w-4 h-4 text-emerald-400" />
                {lang === 'ar' ? 'مطابقة قبل الشحن' : 'Pre-Dispatch Verification'}
              </span>
            </div>
          </div>
          <div className="relative min-h-[220px] lg:h-full">
            <img
              src={GENERATED_IMAGES.chinaLogistics}
              alt={lang === 'ar' ? 'مركز الشحن والتصدير من الصين' : 'Guangzhou China Auto Parts Hub'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Form + Customer Tracked Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Request Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-6 bg-[#12141B] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-white">
            {lang === 'ar' ? 'إرسال طلب استيراد قطعة من الصين' : 'Submit China Import Request'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-name">
                {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
              </label>
              <input
                id="imp-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: أحمد محمد' : 'Your name'}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-phone">
                {lang === 'ar' ? 'رقم الهاتف / الواتساب *' : 'Phone / WhatsApp *'}
              </label>
              <input
                id="imp-phone"
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+249 9X XXX XXXX"
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-part">
                {lang === 'ar' ? 'اسم القطعة المطلوبة *' : 'Part Name *'}
              </label>
              <input
                id="imp-part"
                type="text"
                required
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: صدام أمامي توسان 2023' : 'e.g. Front Bumper Assembly'}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-pn">
                {lang === 'ar' ? 'رقم القطعة (اختياري)' : 'Part Number (Optional)'}
              </label>
              <input
                id="imp-pn"
                type="text"
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
                placeholder="86511-N9000"
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-model">
                {lang === 'ar' ? 'موديل التوسان *' : 'Tucson Model *'}
              </label>
              <select
                id="imp-model"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.generation}>
                    {m.generation} ({m.yearFrom}–{m.yearTo})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-year">
                {lang === 'ar' ? 'سنة الصنع *' : 'Year *'}
              </label>
              <input
                id="imp-year"
                type="number"
                min={2004}
                max={2035}
                required
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-vin">
                {lang === 'ar' ? 'رقم الهيكل VIN' : 'VIN (Optional)'}
              </label>
              <input
                id="imp-vin"
                type="text"
                value={vin}
                onChange={(e) => setVin(e.target.value)}
                placeholder="KM8J..."
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-photo">
              {lang === 'ar' ? 'إرفاق صورة القطعة (اختياري)' : 'Attach Part Photo (Optional)'}
            </label>
            <label
              htmlFor="imp-photo"
              className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#090A0D] px-4 py-3 text-xs text-slate-300 hover:border-red-500 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-red-500" />
              <span>
                {imagePreview
                  ? lang === 'ar'
                    ? 'تم إرفاق ملف الصورة بنجاح'
                    : 'Image attached'
                  : lang === 'ar'
                    ? 'اختر صورة القطعة من جهازك'
                    : 'Choose part photo'}
              </span>
            </label>
            <input
              id="imp-photo"
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="sr-only"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="imp-notes">
              {lang === 'ar' ? 'ملاحظات إضافية (أصلي أم بديل / تفاصيل الشحن)' : 'Additional Notes'}
            </label>
            <textarea
              id="imp-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'حدد تفضيلك للأصلي أو البديل، وموقع التوصيل...'
                  : 'Specify OEM vs Aftermarket preference and delivery city...'
              }
              className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                  : 'bg-red-950/50 border-red-500/40 text-red-300'
              }`}
            >
              {feedback.msg}
            </div>
          )}

          <div className="flex items-center gap-3 flex-wrap pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {user
                ? submitting
                  ? lang === 'ar'
                    ? 'جاري الإرسال...'
                    : 'Submitting...'
                  : lang === 'ar'
                    ? 'إرسال طلب الاستيراد'
                    : 'Submit Import Request'
                : lang === 'ar'
                  ? 'تسجيل الدخول لإرسال الطلب'
                  : 'Sign In to Submit'}
            </button>

            <a
              href={`https://wa.me/${BUSINESS_INFO.whatsappRaw}?text=${encodeURIComponent(
                `مرحباً أبو ميرال، أرغب في استيراد قطعة توسان من الصين: ${partName || 'غير محدد'} (${modelName} ${year})`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/15 bg-[#181B24] hover:border-emerald-500/50 text-xs font-semibold text-slate-200 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>{lang === 'ar' ? 'تواصل مباشر واتساب' : 'Direct WhatsApp'}</span>
            </a>
          </div>
        </form>

        {/* Tracked Requests List */}
        <div className="lg:col-span-6 bg-[#12141B] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'طلبات الاستيراد الخاصة بك' : 'Your China Import Requests'}
            </h2>
            <span className="font-mono-tabular text-xs text-slate-400">{requests.length}</span>
          </div>

          {!user ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-400">
                {lang === 'ar'
                  ? 'سجّل الدخول بحساب Google لمتابعة طلبات الاستيراد، عروض الأسعار، وحالة الشحن من الصين.'
                  : 'Sign in with Google to track your China import requests, quotes, and shipment status.'}
              </p>
              <button
                type="button"
                onClick={onSignInRequired}
                className="px-4 py-2 rounded-lg bg-white text-black text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          ) : requests.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              {lang === 'ar'
                ? 'لا توجد طلبات استيراد مسجلة حالياً.'
                : 'No China import requests submitted yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => {
                const st = STATUS_LABELS[req.status] || STATUS_LABELS.pending;
                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-white">{req.partName}</h3>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {req.modelName} · {req.year}
                          {req.partNumber ? ` · PN: ${req.partNumber}` : ''}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold whitespace-nowrap ${st.cls}`}>
                        {lang === 'ar' ? st.ar : st.en}
                      </span>
                    </div>

                    {typeof req.quoteAmountUsd === 'number' && (
                      <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                        <span className="text-slate-300">
                          {lang === 'ar' ? 'عرض السعر المقدم:' : 'Admin Quote:'}
                        </span>
                        <span className="font-mono-tabular font-bold text-white">
                          ${req.quoteAmountUsd.toLocaleString()}
                        </span>
                      </div>
                    )}

                    {req.shippingTrackingCode && (
                      <p className="text-xs text-sky-400 font-mono-tabular">
                        {lang === 'ar' ? 'رمز التتبع: ' : 'Tracking: '}
                        {req.shippingTrackingCode}
                      </p>
                    )}

                    {req.status === 'quoted' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleCustomerDecision(req.id, 'approved')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'الموافقة على العرض' : 'Approve Quote'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCustomerDecision(req.id, 'cancelled')}
                          className="px-3 py-1.5 rounded-md border border-white/15 text-xs text-slate-300 hover:text-white"
                        >
                          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
