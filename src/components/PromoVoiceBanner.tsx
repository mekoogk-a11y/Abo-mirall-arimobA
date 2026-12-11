import React, { useRef, useState } from 'react';
import { Download, Loader2, Pause, Play, RefreshCw, Volume2 } from 'lucide-react';
import type { AppLang } from '../types';

const SUDANESE_SCRIPT_PRESET =
  'يا زول يا أصلي! لو راكب هيونداي توسان وداير قطعة غيار أصلية مية في المية، ما تلف ولا تحتار! أبو ميرال أوتو — عمار عوض — جاب ليك الصين لحدي بابك! من المكنة والجيربوكس للفرامل والأنوار والهيكل، أصلي وتجاري مضمون ومفحوص بالموديل ورقم الشاسيه. عندك قطعة ما لاقيها؟ نجيبا ليك طوالي من الصين! وعندك قطعة قديمة داير تبدلها؟ خدمة الاستبدال جاهزة بعد المعاينة. أبو ميرال أوتو... الثقة والجودة لتوسانك! تواصل طوالي على الواتساب!';

export const PromoVoiceBanner: React.FC<{ lang: AppLang }> = ({ lang }) => {
  const [script, setScript] = useState(SUDANESE_SCRIPT_PRESET);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const generateAndPlay = async (forceRegenerate = false) => {
    setError(null);
    if (audioUrl && !forceRegenerate && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        await audioRef.current.play();
        setIsPlaying(true);
      }
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/ai/promo-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate Sudanese promo voice');
      }
      const nextUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      setAudioUrl(nextUrl);

      // Play immediately once ready
      window.setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.src = nextUrl;
          audioRef.current
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        }
      }, 60);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate audio');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label={lang === 'ar' ? 'الإعلان الصوتي السوداني' : 'Sudanese Promo Voiceover'}
      className="bg-[#12141B] border border-white/10 rounded-2xl p-5 md:p-6 space-y-4"
    >
      <audio
        ref={audioRef}
        src={audioUrl ?? undefined}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        className="hidden"
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-red-400 font-semibold">
            <Volume2 className="w-4 h-4" />
            <span>
              {lang === 'ar'
                ? 'صوت إعلاني حماسي · رجل بالعامية السودانية'
                : 'Energetic Sudanese Arabic Male Promo Voiceover'}
            </span>
          </div>
          <h2 className="text-base md:text-lg font-bold text-white">
            {lang === 'ar'
              ? 'اسمع إعلان أبو ميرال أوتو بالعامية السودانية'
              : 'Listen to the ABU MIRAL AUTO Sudanese Commercial'}
          </h2>
          <p className="text-xs md:text-sm text-slate-300 leading-relaxed max-w-3xl">
            {script}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateAndPlay(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs md:text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>
              {loading
                ? lang === 'ar'
                  ? 'جاري التوليد...'
                  : 'Generating...'
                : isPlaying
                  ? lang === 'ar'
                    ? 'إيقاف الصوت'
                    : 'Pause Audio'
                  : audioUrl
                    ? lang === 'ar'
                      ? 'تشغيل الإعلان'
                      : 'Play Promo'
                    : lang === 'ar'
                      ? 'توليد وتشغيل الإعلان'
                      : 'Generate & Play Voice'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowEditor((v) => !v)}
            className="px-3.5 py-2.5 rounded-lg border border-white/15 bg-[#181B24] hover:border-white/30 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap"
          >
            {lang === 'ar' ? 'تعديل النص الإعلاني' : 'Edit Script'}
          </button>

          {audioUrl && (
            <a
              href={audioUrl}
              download="abu-miral-auto-sudanese-promo.wav"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-white/15 bg-[#181B24] hover:border-white/30 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>WAV</span>
            </a>
          )}
        </div>
      </div>

      {showEditor && (
        <div className="pt-3 border-t border-white/10 space-y-3">
          <label className="block text-xs font-semibold text-slate-300" htmlFor="promo-script-input">
            {lang === 'ar'
              ? 'نص الإعلان بالعامية السودانية (يقرأه صوت رجل حماسي):'
              : 'Sudanese Arabic Promo Script:'}
          </label>
          <textarea
            id="promo-script-input"
            rows={3}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            className="w-full rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void generateAndPlay(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-black hover:bg-slate-200 text-xs font-bold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إعادة توليد الصوت' : 'Regenerate Voice'}</span>
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
    </section>
  );
};
