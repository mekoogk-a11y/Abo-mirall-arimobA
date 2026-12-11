import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { MessageCircle, ShoppingBag, Trash2, X } from 'lucide-react';
import { BUSINESS_INFO } from '../data/tucsonCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AppLang, CartItem, PaymentMethod } from '../types';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: AppLang;
  user: User | null;
  items: CartItem[];
  onUpdateQty: (partId: string, qty: number) => void;
  onRemoveItem: (partId: string) => void;
  onClearCart: () => void;
  onSignInRequired: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  lang,
  user,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onSignInRequired,
}) => {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('whatsapp_confirm');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalUsd = items.reduce((sum, i) => sum + (i.part.priceUsd || 0) * i.quantity, 0);

  const itemsSummary = items
    .map((i) => `${i.part.partNumber} x${i.quantity} (${i.part.nameAr})`)
    .join(' | ');

  const whatsappUrl = `https://wa.me/${BUSINESS_INFO.whatsappRaw}?text=${encodeURIComponent(
    `مرحباً أبو ميرال، طلب جديد من ABU MIRAL AUTO:\n${itemsSummary}\nالعميل: ${customerName || user?.displayName || 'عميل'}\nالهاتف: ${customerPhone || '-'}\nالعنوان: ${deliveryAddress || '-'}`
  )}`;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      onSignInRequired();
      return;
    }
    if (items.length === 0) return;

    const cleanName = (customerName || user.displayName || '').trim();
    if (!cleanName || customerPhone.trim().length < 4 || deliveryAddress.trim().length < 3) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال الاسم ورقم الهاتف وعنوان التوصيل بشكل صحيح.'
          : 'Please enter valid Name, Phone, and Delivery Address.'
      );
      return;
    }

    setSubmitting(true);
    const orderId = `ord_${Date.now()}`;
    try {
      await setDoc(doc(db, 'orders', orderId), {
        id: orderId,
        userId: user.uid,
        customerName: cleanName,
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        itemsCount: totalCount,
        itemsSummary: itemsSummary.slice(0, 990),
        totalUsd,
        paymentMethod,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setConfirmedOrderId(orderId);
      onClearCart();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75">
      <div
        role="dialog"
        aria-label={lang === 'ar' ? 'سلة الطلبات' : 'Order Cart'}
        className="w-full max-w-md bg-[#12141B] border-s border-white/15 h-full flex flex-col"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-red-500" />
            <h2 className="text-base font-bold text-white">
              {lang === 'ar' ? 'سلة القطع وعروض الأسعار' : 'Parts Cart & Quote Bag'} ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق السلة' : 'Close Cart'}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {confirmedOrderId && (
            <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/40 space-y-2">
              <p className="text-sm font-bold text-emerald-300">
                {lang === 'ar' ? 'تم تسجيل الطلب بنجاح!' : 'Order Submitted Successfully!'}
              </p>
              <p className="font-mono-tabular text-xs text-slate-200">ID: {confirmedOrderId}</p>
              <p className="text-xs text-slate-300">
                {lang === 'ar'
                  ? 'يمكنك متابعة حالة الطلب من صفحة حسابك أو التواصل فوراً عبر الواتساب.'
                  : 'Track status in your Account tab or confirm directly via WhatsApp.'}
              </p>
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-slate-400 text-sm">
              <p>{lang === 'ar' ? 'سلة القطع فارغة حالياً.' : 'Your cart is currently empty.'}</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.part.id}
                    className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-white truncate">
                        {lang === 'ar' ? item.part.nameAr : item.part.nameEn}
                      </h3>
                      <p className="font-mono-tabular text-[11px] text-slate-400">
                        {item.part.partNumber} ·{' '}
                        {item.part.priceUsd > 0 ? `$${item.part.priceUsd}` : lang === 'ar' ? 'عند الطلب' : 'On Quote'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.part.id, Math.max(1, item.quantity - 1))}
                        className="w-7 h-7 rounded bg-[#181B24] text-white text-xs"
                      >
                        -
                      </button>
                      <span className="font-mono-tabular text-xs text-white w-5 text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.part.id, item.quantity + 1)}
                        className="w-7 h-7 rounded bg-[#181B24] text-white text-xs"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.part.id)}
                        aria-label={`Remove ${item.part.partNumber}`}
                        className="p-1.5 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void handleCheckout(e)} className="space-y-3 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-300">{lang === 'ar' ? 'الإجمالي المبدئي:' : 'Subtotal:'}</span>
                  <span className="font-mono-tabular font-bold text-white">
                    {totalUsd > 0
                      ? `$${totalUsd.toLocaleString()}`
                      : lang === 'ar'
                        ? 'يتحدد بعرض السعر'
                        : 'Pending Quote'}
                  </span>
                </div>

                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                  className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
                />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={lang === 'ar' ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}
                  className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
                />
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder={lang === 'ar' ? 'المدينة وعنوان التسليم *' : 'City & Delivery Address *'}
                  className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
                />

                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
                >
                  <option value="whatsapp_confirm">
                    {lang === 'ar' ? 'تأكيد السعر والتوصيل عبر واتساب' : 'Confirm Quote via WhatsApp'}
                  </option>
                  <option value="cod">
                    {lang === 'ar' ? 'الدفع عند الاستلام (COD)' : 'Cash on Delivery (COD)'}
                  </option>
                  <option value="bank_transfer">
                    {lang === 'ar' ? 'تحويل بنكي (بنكك / حساب)' : 'Bank Transfer'}
                  </option>
                </select>

                {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {user
                    ? submitting
                      ? lang === 'ar'
                        ? 'جاري تسجيل الطلب...'
                        : 'Submitting...'
                      : lang === 'ar'
                        ? 'تأكيد وإرسال الطلب'
                        : 'Submit Order'
                    : lang === 'ar'
                      ? 'تسجيل الدخول لإتمام الطلب'
                      : 'Sign In to Checkout'}
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white/15 bg-[#181B24] hover:border-emerald-500/60 text-xs font-semibold text-white"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>{lang === 'ar' ? 'إرسال السلة عبر واتساب مباشرة' : 'Send Cart via WhatsApp'}</span>
                </a>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
