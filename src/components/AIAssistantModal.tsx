import React, { useEffect, useState } from 'react';
import { Bot, ImagePlus, Loader2, Send, Ship, X } from 'lucide-react';
import type { AppLang, SparePart } from '../types';

interface AssistantMessage {
  role: 'user' | 'assistant';
  text: string;
  detectedPartName?: string;
  suggestedPartNumbers?: string[];
  compatibilityStatus?: string;
  recommendChinaImport?: boolean;
}

interface AIAssistantModalProps {
  open: boolean;
  onClose: () => void;
  lang: AppLang;
  selectedModel?: string;
  selectedYear?: number | null;
  vin?: string;
  parts: SparePart[];
  onGoToImport: (suggestedPart?: string) => void;
}

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  open,
  onClose,
  lang,
  selectedModel,
  selectedYear,
  vin,
  parts,
  onGoToImport,
}) => {
  const [input, setInput] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageMime, setImageMime] = useState('image/jpeg');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      role: 'assistant',
      text:
        lang === 'ar'
          ? 'أهلاً بك في ABU MIRAL AI ASSISTANT! اكتب اسم القطعة بالعربية أو الإنجليزية، أو أرسل رقم القطعة أو صورتها، وسأساعدك في تحديد موديل التوسان والتحقق الاسترشادي من التوافق.'
          : 'Welcome to ABU MIRAL AI ASSISTANT! Ask in Arabic or English, enter a Part Number, or upload a part photo for indicative Tucson compatibility guidance.',
    },
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !imageBase64) || loading) return;

    const userText = input.trim() || (lang === 'ar' ? 'تحليل صورة القطعة' : 'Analyze part photo');
    setMessages((prev) => [...prev, { role: 'user', text: userText }]);
    setInput('');
    setLoading(true);

    try {
      const catalogSummary = parts.slice(0, 20).map((p) => ({
        partNumber: p.partNumber,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        conditionType: p.conditionType,
        generations: p.compatibleGenerations,
        years: `${p.yearFrom}-${p.yearTo}`,
        priceUsd: p.priceUsd,
      }));

      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          lang,
          selectedModel,
          selectedYear: selectedYear ? String(selectedYear) : '',
          vin,
          imageBase64,
          imageMimeType: imageMime,
          catalogSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI Assistant error');
      }

      setImageBase64('');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: String(data.reply || ''),
          detectedPartName: data.detectedPartName ? String(data.detectedPartName) : undefined,
          suggestedPartNumbers: Array.isArray(data.suggestedPartNumbers)
            ? data.suggestedPartNumbers.map(String)
            : undefined,
          compatibilityStatus: data.compatibilityStatus ? String(data.compatibilityStatus) : undefined,
          recommendChinaImport: Boolean(data.recommendChinaImport),
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : lang === 'ar'
                ? 'تعذر الاتصال بالمساعد الذكي حالياً.'
                : 'Unable to reach AI assistant right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div
        role="dialog"
        aria-label="ABU MIRAL AI ASSISTANT"
        className="w-full sm:max-w-xl h-[88vh] sm:h-[640px] bg-[#12141B] border border-white/15 rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#0E1016]">
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-red-500" />
            <div>
              <h2 className="font-display text-sm font-bold text-white tracking-wide">
                ABU MIRAL AI ASSISTANT
              </h2>
              <p className="text-[11px] text-slate-400">
                {lang === 'ar'
                  ? 'مساعد قطع غيار هيونداي توسان الذكي (استرشادي)'
                  : 'Hyundai Tucson Parts & Compatibility Guide'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق المساعد' : 'Close Assistant'}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                  m.role === 'user'
                    ? 'bg-red-600 text-white'
                    : 'bg-[#191C26] border border-white/10 text-slate-200'
                }`}
              >
                <p className="whitespace-pre-line">{m.text}</p>

                {m.detectedPartName && (
                  <p className="text-xs text-slate-300 pt-1 border-t border-white/10">
                    {lang === 'ar' ? 'القطعة المتوقعة: ' : 'Detected Part: '}
                    <strong className="text-white">{m.detectedPartName}</strong>
                  </p>
                )}

                {m.suggestedPartNumbers && m.suggestedPartNumbers.length > 0 && (
                  <p className="text-xs font-mono-tabular text-sky-300">
                    PN: {m.suggestedPartNumbers.join(' · ')}
                  </p>
                )}

                {m.recommendChinaImport && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToImport(m.detectedPartName);
                    }}
                    className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                  >
                    <Ship className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'ar' ? 'اطلب استيرادها من الصين' : 'Request China Import'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
              <Loader2 className="w-4 h-4 animate-spin text-red-500" />
              <span>{lang === 'ar' ? 'جاري تحليل الاستفسار...' : 'Analyzing request...'}</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form onSubmit={(e) => void sendMessage(e)} className="p-3 border-t border-white/10 bg-[#0E1016] space-y-2">
          {imageBase64 && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#181B24] text-xs text-slate-300">
              <span>{lang === 'ar' ? 'تم إرفاق صورة للتحليل الاسترشادي' : 'Image attached for analysis'}</span>
              <button
                type="button"
                onClick={() => setImageBase64('')}
                className="text-red-400 hover:text-red-300"
              >
                {lang === 'ar' ? 'إزالة' : 'Remove'}
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label
              htmlFor="ai-part-photo"
              title={lang === 'ar' ? 'رفع صورة قطعة' : 'Upload part photo'}
              className="p-2.5 rounded-lg bg-[#181B24] border border-white/15 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
            </label>
            <input
              id="ai-part-photo"
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="sr-only"
            />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'اسأل عن قطعة توسان أو أدخل رقمها...'
                  : 'Ask about a Tucson part or enter Part Number...'
              }
              className="flex-1 rounded-lg bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
              className="p-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
