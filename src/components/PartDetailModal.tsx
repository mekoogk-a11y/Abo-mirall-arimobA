import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, ShieldCheck, ShoppingBag, Wrench, X } from 'lucide-react';
import { BUSINESS_INFO, PART_CATEGORIES } from '../data/tucsonCatalog';
import { checkPartCompatibility } from '../utils/catalogLogic';
import type { AppLang, SparePart } from '../types';

interface PartDetailModalProps {
  part: SparePart | null;
  onClose: () => void;
  lang: AppLang;
  selectedGeneration?: string;
  selectedYear?: number | null;
  vin?: string;
  onAddToCart: (part: SparePart, qty: number) => void;
}

export const PartDetailModal: React.FC<PartDetailModalProps> = ({
  part,
  onClose,
  lang,
  selectedGeneration,
  selectedYear,
  vin,
  onAddToCart,
}) => {
  const [qty, setQty] = useState(1);
  if (!part) return null;

  const category = PART_CATEGORIES.find((c) => c.id === part.categoryId);
  const compat = checkPartCompatibility(part, {
    generation: selectedGeneration,
    year: selectedYear,
    vin,
  });

  const whatsappUrl = `https://wa.me/${BUSINESS_INFO.whatsappRaw}?text=${encodeURIComponent(
    `مرحباً أبو ميرال، أطلب تسعير وتأكيد توافق:\nالقطعة: ${part.nameAr}\nرقم القطعة: ${part.partNumber}\nالموديل: ${selectedGeneration || part.compatibleGenerations}\nالكمية: ${qty}`
  )}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-label={lang === 'ar' ? part.nameAr : part.nameEn}
        className="w-full max-w-3xl bg-[#12141B] border border-white/15 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
      >
        {/* Left: Product Visual */}
        <div className="bg-[#0B0C10] flex flex-col justify-between p-6 border-b md:border-b-0 md:border-e border-white/10">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#13161E] flex items-center justify-center">
            {part.imageUrl ? (
              <img
                src={part.imageUrl}
                alt={lang === 'ar' ? part.nameAr : part.nameEn}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center text-slate-400">
                <Wrench className="w-12 h-12 mb-2" />
                <span className="font-mono-tabular text-xs">{part.partNumber}</span>
              </div>
            )}
          </div>

          <div className="pt-4 space-y-2 text-xs text-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">{lang === 'ar' ? 'المصدر:' : 'Origin:'}</span>
              <span>{part.origin || 'China Authorized Supplier'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">{lang === 'ar' ? 'الضمان:' : 'Warranty:'}</span>
              <span className="tabular-nums">
                {part.warrantyMonths ?? 6} {lang === 'ar' ? 'أشهر' : 'Months'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">{lang === 'ar' ? 'الأجيال المتوافقة:' : 'Generations:'}</span>
              <span className="font-mono-tabular">{part.compatibleGenerations}</span>
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs text-slate-400">
                {part.conditionType === 'oem'
                  ? lang === 'ar'
                    ? 'أصلي OEM'
                    : 'OEM Genuine'
                  : lang === 'ar'
                    ? 'بديل تجاري معتمد'
                    : 'Certified Aftermarket'}{' '}
                · {category ? (lang === 'ar' ? category.nameAr : category.nameEn) : part.categoryId}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h2 className="text-lg md:text-xl font-bold text-white leading-snug">
              {lang === 'ar' ? part.nameAr : part.nameEn}
            </h2>

            <p className="font-mono-tabular text-xs text-slate-300">
              Part Number: <strong className="text-white">{part.partNumber}</strong> · {part.brand}
            </p>

            {/* Compatibility Status */}
            <div className="p-3 rounded-lg bg-[#0B0C10] border border-white/10 flex items-center gap-2.5 text-xs">
              {compat.level === 'verified' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span className="text-slate-200">
                {compat.level === 'verified'
                  ? lang === 'ar'
                    ? `متوافق مؤكد مع موديل ${selectedGeneration || ''} (${selectedYear || ''})`
                    : `Verified compatibility with ${selectedGeneration || ''} (${selectedYear || ''})`
                  : lang === 'ar'
                    ? 'لا نؤكد التوافق النهائي بدون مطابقة الموديل وسنة الصنع أو رقم الهيكل VIN.'
                    : 'Exact fitment is confirmed upon verifying Tucson model, year, or 17-digit VIN.'}
              </span>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {lang === 'ar' ? part.descriptionAr : part.descriptionEn}
            </p>
          </div>

          <div className="space-y-4 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">
                  {part.isDemo
                    ? lang === 'ar'
                      ? 'عينة تجريبية (السعر الفعلي عبر العرض)'
                      : 'Demo Sample (Price via Quote)'
                    : lang === 'ar'
                      ? 'السعر'
                      : 'Price'}
                </p>
                <p className="font-mono-tabular text-xl font-bold text-white">
                  {part.priceUsd > 0
                    ? `$${part.priceUsd.toLocaleString()}`
                    : lang === 'ar'
                      ? 'حسب العرض'
                      : 'On Quote'}
                </p>
              </div>

              <div className="flex items-center gap-2 bg-[#0B0C10] border border-white/15 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-md text-white hover:bg-white/10 font-bold"
                  aria-label="Decrease quantity"
                >
                  -
                </button>
                <span className="w-8 text-center font-mono-tabular text-sm text-white">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="w-8 h-8 rounded-md text-white hover:bg-white/10 font-bold"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onAddToCart(part, qty);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إضافة للسلة' : 'Add to Cart'}</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-white/15 bg-[#181B24] hover:border-emerald-500/60 text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span>{lang === 'ar' ? 'طلب عبر واتساب' : 'WhatsApp Quote'}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
