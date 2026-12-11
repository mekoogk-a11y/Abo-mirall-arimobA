import React, { useEffect } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Tucson3DViewport } from './Tucson3DViewport';
import { BUSINESS_INFO } from '../data/tucsonCatalog';
import type { AppLang } from '../types';

interface SplashScreenProps {
  lang: AppLang;
  onEnterApp: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ lang, onEnterApp }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onEnterApp();
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [onEnterApp]);

  return (
    <div
      data-testid="splash-screen"
      className="fixed inset-0 z-50 bg-[#090A0D] flex flex-col justify-between overflow-hidden"
    >
      {/* Top Studio Header */}
      <div className="relative z-10 flex items-center justify-between px-6 md:px-10 pt-6">
        <div className="space-y-0.5">
          <p className="font-display text-lg md:text-xl font-extrabold tracking-[0.2em] text-white">
            {BUSINESS_INFO.brandEn}
          </p>
          <p className="text-xs text-slate-400">{BUSINESS_INFO.brandAr}</p>
        </div>

        <button
          type="button"
          onClick={onEnterApp}
          className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#13161E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-600 hover:border-red-600 transition-colors whitespace-nowrap shrink-0"
        >
          <span>{lang === 'ar' ? 'دخول المتجر' : 'Enter Store'}</span>
          {lang === 'ar' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered 3D Hyundai Tucson Studio Canvas */}
      <div className="relative flex-1 min-h-0 w-full">
        <Tucson3DViewport mode="splash" lang={lang} />
      </div>

      {/* Bottom Cinematic Brand Identity */}
      <div className="relative z-10 px-6 md:px-10 pb-8 pt-4 text-center space-y-2 bg-gradient-to-t from-[#090A0D] via-[#090A0D]/90 to-transparent">
        <p className="font-display text-xs md:text-sm font-semibold tracking-[0.22em] text-slate-300">
          {BUSINESS_INFO.taglineEn}
        </p>
        <h1 className="text-xl md:text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
          {BUSINESS_INFO.taglineAr}
        </h1>
        <p className="text-xs text-slate-400">
          {BUSINESS_INFO.ownerAr} ·{' '}
          <span dir="ltr" className="font-mono-tabular inline-block">
            {BUSINESS_INFO.whatsappDisplay}
          </span>
        </p>
      </div>
    </div>
  );
};
