import express from 'express';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const DEFAULT_SUDANESE_PROMO_SCRIPT =
  'يا زول يا أصلي! لو راكب هيونداي توسان وداير قطعة غيار أصلية مية في المية، ما تلف ولا تحتار! أبو ميرال أوتو — عمار عوض — جاب ليك الصين لحدي بابك! من المكنة والجيربوكس للفرامل والأنوار والهيكل، أصلي وتجاري مضمون ومفحوص بالموديل ورقم الشاسيه. عندك قطعة ما لاقيها؟ نجيبا ليك طوالي من الصين! وعندك قطعة قديمة داير تبدلها؟ خدمة الاستبدال جاهزة بعد المعاينة. أبو ميرال أوتو... الثقة والجودة لتوسانك! تواصل طوالي على الواتساب!';

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'abu-miral-auto' });
  });

  app.post('/api/ai/assistant', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }

      const {
        message = '',
        lang = 'ar',
        selectedModel = '',
        selectedYear = '',
        vin = '',
        imageBase64 = '',
        imageMimeType = 'image/jpeg',
        catalogSummary = [],
      } = req.body ?? {};

      if (!message && !imageBase64) {
        return res.status(400).json({ error: 'Please provide a question or part image.' });
      }

      const systemInstruction = `You are ABU MIRAL AI ASSISTANT, the specialized Hyundai Tucson spare parts & China import expert for ABU MIRAL AUTO (أبو ميرال للسيارات وقطع الغيار), owned by Ammar Awad (عمار عوض – أبو ميرال, WhatsApp +249 91 818 8716).
Your strict rules:
1. Understand both Arabic (including Sudanese dialect & Modern Standard Arabic) and English automotive part names.
2. Help identify Hyundai Tucson generations (JM 2004-2009, LM 2010-2015, TL 2015-2020, NX4 2021-2026) and explain OEM vs Aftermarket options honestly.
3. If an image of a spare part is provided, describe what part it appears to be as guidance ("تحليل استرشادي للصورة / Indicative visual analysis"), never claiming 100% physical fitment without verifying Part Number, model year, and VIN.
4. Never invent prices or stock availability that are not in the provided catalogSummary. If a part is missing from catalogSummary, clearly recommend submitting an "IMPORT FROM CHINA" request or contacting WhatsApp +249 91 818 8716.
5. Keep responses concise, structured, helpful, and reply primarily in ${lang === 'en' ? 'English' : 'Arabic'}.`;

      const contextText = [
        selectedModel ? `Selected Tucson Model: ${selectedModel}` : '',
        selectedYear ? `Selected Year: ${selectedYear}` : '',
        vin ? `Customer VIN: ${vin}` : '',
        Array.isArray(catalogSummary) && catalogSummary.length > 0
          ? `Available Catalog Reference (do not invent other prices): ${JSON.stringify(catalogSummary.slice(0, 20))}`
          : '',
        `Customer Query: ${message || 'Identify this spare part photo and suggest compatible Tucson parts.'}`,
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (imageBase64) {
        const cleaned = String(imageBase64).replace(/^data:[^;]+;base64,/, '');
        parts.push({
          inlineData: {
            mimeType: imageMimeType || 'image/jpeg',
            data: cleaned,
          },
        });
      }
      parts.push({ text: contextText });

      const assistantConfig = {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Helpful response to the customer in their requested language.',
            },
            detectedPartName: {
              type: Type.STRING,
              description: 'Identified spare part name in Arabic and English if applicable.',
            },
            suggestedPartNumbers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Matching part numbers from catalogSummary if verified, otherwise empty.',
            },
            compatibilityStatus: {
              type: Type.STRING,
              description: 'verified, needs_vin_check, or indicative_only',
            },
            recommendChinaImport: {
              type: Type.BOOLEAN,
              description: 'True if the customer should submit a China import request.',
            },
          },
        },
      };

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: assistantConfig,
        });
      } catch (primaryErr: unknown) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (/503|UNAVAILABLE|overloaded|high demand/i.test(primaryMsg)) {
          response = await ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: { parts },
            config: assistantConfig,
          });
        } else {
          throw primaryErr;
        }
      }

      const rawText = (response.text ?? '{}').trim();
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        parsed = {
          reply: rawText,
          detectedPartName: '',
          suggestedPartNumbers: [],
          compatibilityStatus: 'indicative_only',
          recommendChinaImport: false,
        };
      }

      return res.json(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI assistant request failed';
      console.error('AI Assistant error:', msg);
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/promo-voice', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in environment secrets.',
        });
      }

      const customScript =
        typeof req.body?.script === 'string' && req.body.script.trim().length > 10
          ? req.body.script.trim().slice(0, 700)
          : DEFAULT_SUDANESE_PROMO_SCRIPT;

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: customScript,
                speechMetadata: {
                  style:
                    'Energetic, enthusiastic, bold Sudanese Arabic male commercial announcer voiceover with warm Khartoum charisma, confident automotive promo pacing',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Fenrir' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'No audio returned from TTS service.' });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        script: customScript,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Promo voice generation failed';
      console.error('Promo Voice TTS error:', msg);
      return res.status(500).json({ error: msg });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`ABU MIRAL AUTO server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
