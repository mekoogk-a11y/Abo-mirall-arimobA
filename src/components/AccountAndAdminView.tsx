import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Bell, LogIn, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { db, handleFirestoreError, OperationType, signInWithGoogle, signOutAccount } from '../firebase';
import { AdminDashboard } from './AdminDashboard';
import type {
  AppLang,
  AppNotificationRecord,
  CustomerOrderRecord,
  ImportRequestRecord,
  PriceQuoteRecord,
  SiteSettingsRecord,
  SparePart,
  TradeInRequestRecord,
  TucsonModel,
} from '../types';

interface AccountAndAdminViewProps {
  lang: AppLang;
  user: User | null;
  isAdmin: boolean;
  parts: SparePart[];
  models: TucsonModel[];
  orders: CustomerOrderRecord[];
  quotes: PriceQuoteRecord[];
  notifications: AppNotificationRecord[];
  adminImportRequests: ImportRequestRecord[];
  adminTradeInRequests: TradeInRequestRecord[];
  adminCustomers: Array<{ uid: string; displayName: string; email: string; phone?: string; city?: string }>;
  siteSettings: SiteSettingsRecord;
}

export const AccountAndAdminView: React.FC<AccountAndAdminViewProps> = ({
  lang,
  user,
  isAdmin,
  parts,
  models,
  orders,
  quotes,
  notifications,
  adminImportRequests,
  adminTradeInRequests,
  adminCustomers,
  siteSettings,
}) => {
  const [subTab, setSubTab] = useState<'profile' | 'admin'>(isAdmin ? 'admin' : 'profile');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          uid: user.uid,
          displayName: user.displayName || 'Customer',
          email: user.email || '',
          phone: phone.trim(),
          city: city.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSavedMsg(lang === 'ar' ? 'تم حفظ بيانات الحساب' : 'Profile saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const handleAcceptQuote = async (id: string) => {
    try {
      await updateDoc(doc(db, 'quotes', id), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotes/${id}`);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-[#12141B] border border-white/10 rounded-2xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center mx-auto text-red-500">
          <UserIcon className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-white">
            {lang === 'ar' ? 'حساب العميل ولوحة الإدارة' : 'Customer Account & Admin Console'}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'سجّل الدخول بحساب Google لمتابعة طلباتك، عروض الأسعار، الإشعارات، وطلبات الاستيراد والاستبدال. وتُفتح لوحة الإدارة تلقائياً لحساب الإدارة المعتمد.'
              : 'Sign in with Google to track your orders, price quotes, notifications, China imports, and trade-ins. Verified admin accounts unlock the Admin Console automatically.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
        >
          <LogIn className="w-4 h-4" />
          <span>{lang === 'ar' ? 'تسجيل الدخول عبر Google' : 'Sign In with Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top User Strip */}
      <div className="bg-[#12141B] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-red-600/20 border border-red-500/30 flex items-center justify-center text-white font-bold">
            {(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-white">{user.displayName || 'User'}</h1>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إدارة معتمدة' : 'Verified Admin'}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono-tabular">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('profile')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
              subTab === 'profile'
                ? 'bg-red-600 text-white'
                : 'bg-[#181B24] text-slate-300 hover:text-white'
            }`}
          >
            {lang === 'ar' ? 'حسابي وطلباتي' : 'My Account & Orders'}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubTab('admin')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                subTab === 'admin'
                  ? 'bg-red-600 text-white'
                  : 'bg-[#181B24] text-slate-300 hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'لوحة الإدارة' : 'Admin Dashboard'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void signOutAccount()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-xs text-slate-300 hover:text-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {subTab === 'admin' && isAdmin ? (
        <AdminDashboard
          lang={lang}
          parts={parts}
          models={models}
          importRequests={adminImportRequests}
          tradeInRequests={adminTradeInRequests}
          orders={orders}
          quotes={quotes}
          customers={adminCustomers}
          siteSettings={siteSettings}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Customer Profile & Notifications */}
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3"
            >
              <h2 className="text-sm font-bold text-white">
                {lang === 'ar' ? 'بيانات التواصل والتوصيل' : 'Contact & Delivery Info'}
              </h2>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={lang === 'ar' ? 'رقم الهاتف / الواتساب' : 'Phone / WhatsApp'}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={lang === 'ar' ? 'المدينة' : 'City'}
                className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3 py-2 text-xs text-white"
              />
              {savedMsg && <p className="text-xs text-emerald-400">{savedMsg}</p>}
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                {lang === 'ar' ? 'حفظ البيانات' : 'Save Profile'}
              </button>
            </form>

            <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-red-500" />
                <h2 className="text-sm font-bold text-white">
                  {lang === 'ar' ? 'الإشعارات' : 'Notifications'} ({notifications.length})
                </h2>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {lang === 'ar' ? 'لا توجد إشعارات جديدة.' : 'No notifications yet.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        n.isRead
                          ? 'bg-[#0B0C10] border-white/10 text-slate-400'
                          : 'bg-[#171A24] border-red-500/40 text-white'
                      }`}
                    >
                      <div className="flex justify-between gap-2">
                        <p className="font-bold">{lang === 'ar' ? n.titleAr : n.titleEn}</p>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => void handleMarkNotificationRead(n.id)}
                            className="text-[11px] text-red-400 hover:underline"
                          >
                            {lang === 'ar' ? 'تمت القراءة' : 'Mark Read'}
                          </button>
                        )}
                      </div>
                      <p>{lang === 'ar' ? n.bodyAr : n.bodyEn}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Orders & Price Quotes */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-white">
                {lang === 'ar' ? 'طلباتي ومتابعة الشحن' : 'My Orders & Shipping'} ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {lang === 'ar' ? 'لم تقم بإرسال طلبات شراء بعد.' : 'No orders placed yet.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {orders.map((o) => (
                    <div key={o.id} className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/10 text-xs space-y-1">
                      <div className="flex justify-between gap-2">
                        <span className="font-mono-tabular font-bold text-white">{o.id}</span>
                        <span className="text-sky-400 font-semibold">{o.status}</span>
                      </div>
                      <p className="text-slate-300">{o.itemsSummary}</p>
                      <p className="text-slate-400 font-mono-tabular">
                        Total: ${o.totalUsd} · {o.deliveryAddress}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#12141B] border border-white/10 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-white">
                {lang === 'ar' ? 'عروض الأسعار المستلمة' : 'Received Price Quotes'} ({quotes.length})
              </h2>
              {quotes.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {lang === 'ar' ? 'لا توجد عروض أسعار مرسلة حالياً.' : 'No quotes received yet.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {quotes.map((q) => (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/10 text-xs flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-white">{q.title}</p>
                        <p className="text-slate-400">{q.notes || q.status}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-tabular font-bold text-white">${q.amountUsd}</span>
                        {q.status === 'sent' && (
                          <button
                            type="button"
                            onClick={() => void handleAcceptQuote(q.id)}
                            className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                          >
                            {lang === 'ar' ? 'قبول' : 'Accept'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
