import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ArrowLeftRight, CheckCircle2, ShieldAlert, Upload, XCircle } from 'lucide-react';
import { PART_CATEGORIES } from '../data/tucsonCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { validateTradeInPayload } from '../utils/catalogLogic';
import type {
  AppLang,
  TradeInConditionGrade,
  TradeInRequestRecord,
  TucsonModel,
} from '../types';

interface TradeInViewProps {
  lang: AppLang;
  user: User | null;
  models: TucsonModel[];
  requests: TradeInRequestRecord[];
  onSignInRequired: () => void;
}

const TRADE_STATUS: Record<string, { ar: string; en: string; cls: string }> = {
  pending_review: { ar: 'بانتظار مراجعة الإدارة', en: 'Pending Admin Review', cls: 'text-amber-400' },
  offer_sent: { ar: 'تم إرسال عرض الاستبدال', en: 'Exchange Offer Sent', cls: 'text-sky-400' },
  accepted: { ar: 'مقبول من العميل', en: 'Accepted', cls: 'text-emerald-400' },
  rejected: { ar: 'مرفوض', en: 'Rejected', cls: 'text-red-400' },
  completed: { ar: 'تم الاستبدال', en: 'Exchange Completed', cls: 'text-emerald-400' },
};

export const TradeInView: React.FC<TradeInViewProps> = ({
  lang,
  user,
  models,
  requests,
  onSignInRequired,
}) => {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [oldPartName, setOldPartName] = useState('');
  const [partCategory, setPartCategory] = useState(PART_CATEGORIES[0].id);
  const [desiredPartName, setDesiredPartName] = useState('');
  const [modelName, setModelName] = useState(models[0]?.generation || 'NX4');
  const [year, setYear] = useState(2021);
  const [conditionGrade, setConditionGrade] = useState<TradeInConditionGrade>('fair');
  const [conditionDescription, setConditionDescription] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImagePreview(`attached:${file.name}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user) {
      onSignInRequired();
      return;
    }

    const errCode = validateTradeInPayload({
      customerName: customerName || user.displayName || 'Customer',
      customerPhone,
      oldPartName,
      partCategory,
      desiredPartName,
      modelName,
      year: Number(year),
      conditionGrade,
      conditionDescription,
    });

    if (errCode) {
      setFeedback({
        type: 'err',
        msg:
          lang === 'ar'
            ? 'يرجى إكمال جميع الحقول المطلوبة ووصف حالة القطعة القديمة بدقة.'
            : 'Please fill all required fields and describe the old part condition.',
      });
      return;
    }

    setSubmitting(true);
    const id = `tr_${Date.now()}`;
    try {
      const payload: Record<string, unknown> = {
        id,
        userId: user.uid,
        customerName: (customerName || user.displayName || 'Customer').trim(),
        customerPhone: customerPhone.trim(),
        oldPartName: oldPartName.trim(),
        partCategory,
        desiredPartName: desiredPartName.trim(),
        modelName,
        year: Number(year),
        conditionGrade,
        conditionDescription: conditionDescription.trim(),
        status: 'pending_review',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (imagePreview) payload.imageUrl = imagePreview;

      await setDoc(doc(db, 'tradeInRequests', id), payload);
      setOldPartName('');
      setDesiredPartName('');
      setConditionDescription('');
      setImagePreview('');
      setFeedback({
        type: 'ok',
        msg:
          lang === 'ar'
            ? 'تم إرسال طلب الاستبدال للمراجعة! لن يتم اعتماد الاستبدال إلا بعد فحص الإدارة وتقديم عرض التقييم.'
            : 'Trade-in request submitted for admin review. Approval occurs only after inspection.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tradeInRequests/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferDecision = async (reqId: string, status: 'accepted' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'tradeInRequests', reqId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tradeInRequests/${reqId}`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-white/10 bg-[#12141B] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="font-display text-xs tracking-[0.2em] text-red-500 font-bold">
            TRADE-IN / PART EXCHANGE
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            {lang === 'ar'
              ? 'نظام استبدال قطع غيار هيونداي توسان'
              : 'Hyundai Tucson Spare Part Exchange Service'}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'استبدل قطعتك القديمة أو المستعملة بقطعة جديدة أو بديلة معتمدة. صوّر القطعة وحدد حالتها لتقوم إدارة أبو ميرال بتقييمها وتقديم عرض الاستبدال.'
              : 'Trade in your used Tucson component toward a new OEM or aftermarket replacement after manager evaluation.'}
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl bg-[#0B0C10] border border-amber-500/30 px-4 py-3 text-xs text-amber-300 shrink-0">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
          <span>
            {lang === 'ar'
              ? 'لا يتم اعتماد أي استبدال تلقائياً دون موافقة الإدارة'
              : 'No exchange is auto-approved without Admin inspection'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-6 bg-[#12141B] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-red-500" />
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'نموذج طلب الاستبدال' : 'Trade-In Application Form'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-name">
                {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
              </label>
              <input
                id="tr-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-phone">
                {lang === 'ar' ? 'رقم الهاتف / الواتساب *' : 'Phone / WhatsApp *'}
              </label>
              <input
                id="tr-phone"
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
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-old">
                {lang === 'ar' ? 'القطعة القديمة المراد استبدالها *' : 'Old Part to Trade In *'}
              </label>
              <input
                id="tr-old"
                type="text"
                required
                value={oldPartName}
                onChange={(e) => setOldPartName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: شمعة أمامية أصلية مستعملة' : 'e.g. Used OEM Headlight'}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-desired">
                {lang === 'ar' ? 'القطعة المطلوبة بدلاً عنها *' : 'Desired Replacement Part *'}
              </label>
              <input
                id="tr-desired"
                type="text"
                required
                value={desiredPartName}
                onChange={(e) => setDesiredPartName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: شمعة LED جديدة' : 'e.g. New LED Headlight'}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-cat">
                {lang === 'ar' ? 'التصنيف *' : 'Category *'}
              </label>
              <select
                id="tr-cat"
                value={partCategory}
                onChange={(e) => setPartCategory(e.target.value)}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              >
                {PART_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-model">
                {lang === 'ar' ? 'الموديل *' : 'Model *'}
              </label>
              <select
                id="tr-model"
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
              <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-year">
                {lang === 'ar' ? 'السنة *' : 'Year *'}
              </label>
              <input
                id="tr-year"
                type="number"
                min={2004}
                max={2035}
                required
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-tabular focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-1.5">
              {lang === 'ar' ? 'تقييم حالة القطعة *' : 'Condition Grade *'}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'good', ar: 'جيدة جداً', en: 'Good' },
                { id: 'fair', ar: 'متوسطة', en: 'Fair' },
                { id: 'needs_repair', ar: 'تحتاج صيانة', en: 'Needs Repair' },
              ] as const).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setConditionGrade(g.id)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    conditionGrade === g.id
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-[#090A0D] border-white/15 text-slate-300 hover:border-white/30'
                  }`}
                >
                  {lang === 'ar' ? g.ar : g.en}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-photo">
              {lang === 'ar' ? 'تصوير / إرفاق صورة القطعة القديمة' : 'Photo of Old Part'}
            </label>
            <label
              htmlFor="tr-photo"
              className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#090A0D] px-4 py-3 text-xs text-slate-300 hover:border-red-500 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-red-500" />
              <span>
                {imagePreview
                  ? lang === 'ar'
                    ? 'تم إرفاق صورة القطعة'
                    : 'Photo attached'
                  : lang === 'ar'
                    ? 'التقط أو اختر صورة للقطعة القديمة'
                    : 'Upload or capture photo'}
              </span>
            </label>
            <input id="tr-photo" type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5" htmlFor="tr-desc">
              {lang === 'ar' ? 'وصف الحالة والعيوب إن وجدت *' : 'Condition Description *'}
            </label>
            <textarea
              id="tr-desc"
              rows={3}
              required
              value={conditionDescription}
              onChange={(e) => setConditionDescription(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'اشرح حالة القطعة بالتفصيل، مدة الاستخدام، وهل هي أصلية...'
                  : 'Describe wear, original OEM status, and any defects...'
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {user
              ? submitting
                ? lang === 'ar'
                  ? 'جاري الإرسال...'
                  : 'Submitting...'
                : lang === 'ar'
                  ? 'إرسال طلب الاستبدال لمراجعة الإدارة'
                  : 'Submit for Admin Review'
              : lang === 'ar'
                ? 'تسجيل الدخول لإرسال الطلب'
                : 'Sign In to Submit'}
          </button>
        </form>

        {/* Customer Trade-In Requests */}
        <div className="lg:col-span-6 bg-[#12141B] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'طلبات الاستبدال الخاصة بك' : 'Your Trade-In Requests'}
            </h2>
            <span className="font-mono-tabular text-xs text-slate-400">{requests.length}</span>
          </div>

          {!user ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-400">
                {lang === 'ar'
                  ? 'سجّل الدخول لعرض حالة طلبات الاستبدال وعروض التقييم من الإدارة.'
                  : 'Sign in to view trade-in evaluations and approval offers.'}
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
              {lang === 'ar' ? 'لا توجد طلبات استبدال حالياً.' : 'No trade-in requests yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => {
                const st = TRADE_STATUS[req.status] || TRADE_STATUS.pending_review;
                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {req.oldPartName} → {req.desiredPartName}
                        </h3>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {req.modelName} · {req.year}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold whitespace-nowrap ${st.cls}`}>
                        {lang === 'ar' ? st.ar : st.en}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300">{req.conditionDescription}</p>

                    {typeof req.offeredCreditUsd === 'number' && (
                      <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                        <span className="text-slate-300">
                          {lang === 'ar' ? 'قيمة التقييم المعتمدة للاستبدال:' : 'Admin Offered Credit:'}
                        </span>
                        <span className="font-mono-tabular font-bold text-white">
                          ${req.offeredCreditUsd.toLocaleString()}
                        </span>
                      </div>
                    )}

                    {req.adminNotes && (
                      <p className="text-xs text-slate-400">{req.adminNotes}</p>
                    )}

                    {req.status === 'offer_sent' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleOfferDecision(req.id, 'accepted')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'قبول عرض الاستبدال' : 'Accept Offer'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOfferDecision(req.id, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/15 text-xs text-slate-300 hover:text-white"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'رفض' : 'Decline'}</span>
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
