import React, { useState } from 'react';
import { MessageCircle, ShoppingBag, Wrench } from 'lucide-react';
import { BUSINESS_INFO, PART_CATEGORIES } from '../data/tucsonCatalog';
import { checkPartCompatibility } from '../utils/catalogLogic';
import type { AppLang, SparePart } from '../types';

interface PartCardProps {
  part: SparePart;
  lang: AppLang;
  selectedGeneration?: string;
  selectedYear?: number | null;
  vin?: string;
  onSelectPart: (part: SparePart) => void;
  onAddToCart: (part: SparePart) => void;
}

export const PartCard: React.FC<PartCardProps> = ({
  part,
  lang,
  selectedGeneration,
  selectedYear,
  vin,
  onSelectPart,
  onAddToCart,
}) => {
  const [imgError, setImgError] = useState(false);
  const category = PART_CATEGORIES.find((c) => c.id === part.categoryId);
  const compat = checkPartCompatibility(part, {
    generation: selectedGeneration,
    year: selectedYear,
    vin,
  });

  const compatText =
    compat.level === 'verified'
      ? lang === 'ar'
        ? 'متوافق مؤكد'
        : 'Verified Fit'
      : compat.level === 'partial'
        ? lang === 'ar'
          ? 'تطابق جزئي · أضف VIN'
          : 'Partial · Verify VIN'
        : lang === 'ar'
          ? 'تحقق من التوافق'
          : 'Check Fitment';

  const compatColor =
    compat.level === 'verified'
      ? 'text-emerald-400'
      : compat.level === 'partial'
        ? 'text-amber-400'
        : 'text-slate-400';

  const whatsappUrl = `https://wa.me/${BUSINESS_INFO.whatsappRaw}?text=${encodeURIComponent(
    `مرحباً أبو ميرال، أستفسر عن القطعة: ${part.nameAr} (${part.partNumber})`
  )}`;

  return (
    <article className="group bg-[#12141B] border border-white/10 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25">
      {/* Product Imagery (65% focal) */}
      <button
        type="button"
        onClick={() => onSelectPart(part)}
        className="relative w-full aspect-[4/3] bg-[#0B0C10] overflow-hidden text-start focus-visible:outline-2 focus-visible:outline-red-500"
        aria-label={lang === 'ar' ? `عرض ${part.nameAr}` : `View ${part.nameEn}`}
      >
        {part.imageUrl && !imgError ? (
          <img
            src={part.imageUrl}
            alt={lang === 'ar' ? part.nameAr : part.nameEn}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#161922] to-[#0B0C10] text-slate-400">
            <Wrench className="w-10 h-10 mb-2 text-slate-500" />
            <span className="font-mono-tabular text-xs text-slate-400">{part.partNumber}</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#12141B] via-[#12141B]/40 to-transparent pointer-events-none" />
      </button>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          {/* Unboxed Clean Metadata (Zero-Pill Rule) */}
          <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-400">
            <span className={part.conditionType === 'oem' ? 'text-white font-semibold' : 'text-slate-300'}>
              {part.conditionType === 'oem'
                ? lang === 'ar'
                  ? 'أصلي OEM'
                  : 'OEM Original'
                : lang === 'ar'
                  ? 'بديل تجاري'
                  : 'Aftermarket'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{category ? (lang === 'ar' ? category.nameAr : category.nameEn) : part.categoryId}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">
              {part.isDemo
                ? lang === 'ar'
                  ? 'عينة تجريبية'
                  : 'Demo Sample'
                : lang === 'ar'
                  ? 'مخزون فعلي'
                  : 'Live Stock'}
            </span>
          </div>

          <h3 className="text-sm md:text-base font-semibold text-white leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => onSelectPart(part)}
              className="text-start hover:text-red-400 transition-colors"
            >
              {lang === 'ar' ? part.nameAr : part.nameEn}
            </button>
          </h3>

          <div className="flex items-center justify-between text-xs pt-0.5">
            <span className="font-mono-tabular text-slate-400">PN: {part.partNumber}</span>
            <span className={`font-medium ${compatColor}`}>{compatText}</span>
          </div>
        </div>

        {/* Price & Actions Baseline */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
          <div>
            {part.priceUsd > 0 ? (
              <p className="font-mono-tabular text-base font-bold text-white">
                ${part.priceUsd.toLocaleString()}
              </p>
            ) : (
              <p className="text-xs font-semibold text-slate-300">
                {lang === 'ar' ? 'السعر عند الطلب' : 'Quote Required'}
              </p>
            )}
            <p className="text-[11px] text-slate-400 tabular-nums">
              {part.yearFrom}–{part.yearTo} · {part.compatibleGenerations}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={lang === 'ar' ? `واتساب عن ${part.nameAr}` : `WhatsApp about ${part.nameEn}`}
              className="p-2 rounded-lg border border-white/15 bg-[#181B24] text-slate-200 hover:border-emerald-500/60 hover:text-emerald-400 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={() => onAddToCart(part)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إضافة' : 'Add'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
