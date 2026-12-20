import { loadImage } from './imageProcessing';

export const DEFAULT_GEMINI_MODEL = 'gemini-nano-banana-3';

export const GEMINI_MODELS = [
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    priceOut: '$0.0336 / img',
    textPricing: 'Text $1.50 / $7.50',
    release: 'Dec 8, 2026',
    recommended: true,
    nativeAlpha: true,
    desc: {
      en: 'Optimal default: native alpha transparency, layer decomposition, object segmentation & enhanced spatial control.',
      uk: 'Оптимальна за замовчуванням: нативна прозорість альфа-каналу, сегментація об’єктів і точний просторовий контроль.',
    },
  },
  {
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    priceOut: '$0.0336 / img',
    textPricing: 'Text $1.50 / $7.50',
    release: 'Oct 6, 2026',
    recommended: false,
    nativeAlpha: false,
    desc: {
      en: 'High-quality fallback with enhanced factuality, visual fidelity, and multi-turn consistency at Flash scale.',
      uk: 'Надійна резервна модель із високою візуальною точністю та стабільністю рис обличчя.',
    },
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana 2 Lite',
    priceOut: '$0.0336 / img',
    textPricing: 'Text $0.25 / $1.50',
    release: 'Jun 30, 2026',
    recommended: false,
    nativeAlpha: false,
    desc: {
      en: 'Smallest and lowest-input-cost model built for high-volume batch processing.',
      uk: 'Найкомпактніша модель із мінімальною ціною вхідних токенів для масової пакетної обробки.',
    },
  },
  {
    id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    priceOut: '$0.134 / img',
    textPricing: 'Text $2.00 / $12.00',
    release: 'May 28, 2026',
    recommended: false,
    nativeAlpha: false,
    desc: {
      en: 'Heavy-duty Pro reconstruction for complex group photos, occlusions, or difficult lighting.',
      uk: 'Потужна Pro-модель для складних групових фото, перекриттів і проблемного освітлення.',
    },
  },
  {
    id: 'gemini-3.1-flash-image',
    name: 'Nano Banana 2',
    priceOut: '$0.0672 / img',
    textPricing: 'Text $0.50 / $3.00',
    release: 'May 28, 2026',
    recommended: false,
    nativeAlpha: false,
    desc: {
      en: 'Previous-generation Flash image generation and editing model.',
      uk: 'Модель попереднього покоління Flash для генерації та редагування.',
    },
  },
];

const LOCAL_KEY = 'cutout_studio_api_key';
const SESSION_KEY = 'cutout_studio_api_key_session';
const STORAGE_MODE_KEY = 'cutout_studio_key_mode';
const MODEL_STORAGE_KEY = 'cutout_studio_model';

export function getStoredModel() {
  try {
    const saved = localStorage.getItem(MODEL_STORAGE_KEY);
    if (saved && GEMINI_MODELS.some((m) => m.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return DEFAULT_GEMINI_MODEL;
}

export function saveStoredModel(modelId) {
  try {
    localStorage.setItem(MODEL_STORAGE_KEY, modelId);
  } catch {
    // ignore
  }
}

export function getKeyStorageMode() {
  try {
    const mode = localStorage.getItem(STORAGE_MODE_KEY);
    return mode === 'session' ? 'session' : 'local';
  } catch {
    return 'local';
  }
}

export function getStoredApiKey() {
  try {
    const sessionVal = sessionStorage.getItem(SESSION_KEY);
    if (sessionVal) return sessionVal;

    const localVal = localStorage.getItem(LOCAL_KEY);
    if (localVal) return localVal;

    // Migrate legacy key if present and clean up old key name
    const legacy = localStorage.getItem('gemini_api_key');
    if (legacy) {
      localStorage.setItem(LOCAL_KEY, legacy);
      localStorage.removeItem('gemini_api_key');
      return legacy;
    }
  } catch {
    // ignore
  }
  return '';
}

export function saveStoredApiKey(rawKey, mode = 'local') {
  const clean = (rawKey || '').trim();
  try {
    localStorage.setItem(STORAGE_MODE_KEY, mode);
    localStorage.removeItem('gemini_api_key');
    if (!clean) {
      localStorage.removeItem(LOCAL_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      return '';
    }
    if (mode === 'session') {
      sessionStorage.setItem(SESSION_KEY, clean);
      localStorage.removeItem(LOCAL_KEY);
    } else {
      localStorage.setItem(LOCAL_KEY, clean);
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
  return clean;
}

export function clearStoredApiKey() {
  try {
    localStorage.removeItem(LOCAL_KEY);
    localStorage.removeItem('gemini_api_key');
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export const fileToDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

export async function fileToGeminiPayload(file) {
  const isSvg =
    (file.type && file.type.includes('svg')) || file.name.toLowerCase().endsWith('.svg');

  if (isSvg) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const side = 1024;
      const c = document.createElement('canvas');
      const natW = img.naturalWidth || img.width || 512;
      const natH = img.naturalHeight || img.height || 512;
      const scale = Math.min(side / natW, side / natH);
      c.width = Math.max(64, Math.round(natW * scale));
      c.height = Math.max(64, Math.round(natH * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const pngUrl = c.toDataURL('image/png');
      return {
        b64: pngUrl.split(',')[1],
        mimeType: 'image/png',
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const dataUrl = await fileToDataURL(file);
  return {
    b64: dataUrl.split(',')[1],
    mimeType: file.type || 'image/png',
  };
}

export class GeminiApiError extends Error {
  constructor(code, rawMessage = '') {
    super(rawMessage || code);
    this.name = 'GeminiApiError';
    this.code = code;
    this.rawMessage = rawMessage;
  }
}

export function formatGeminiError(err, t) {
  if (err instanceof GeminiApiError) {
    switch (err.code) {
      case 'NO_KEY':
        return t.errNoKey;
      case 'INVALID_KEY':
        return t.errInvalidKey;
      case 'QUOTA_EXCEEDED':
        return t.errQuota;
      case 'MODEL_NOT_FOUND':
        return t.errModelNotFound;
      case 'SAFETY_BLOCKED':
        return t.errSafety;
      case 'NETWORK_ERROR':
        return t.errNetwork;
      case 'NO_IMAGE':
        return t.errNoImage;
      default:
        return t.errGeneric(err.rawMessage || err.code);
    }
  }
  return err?.message || 'Unexpected error';
}

export async function callGeminiImage({
  apiKey,
  b64,
  mimeType,
  prompt,
  model = DEFAULT_GEMINI_MODEL,
}) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new GeminiApiError('NO_KEY');
  }

  // Key is NEVER placed in the URL query string — sent strictly via x-goog-api-key header
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const body = {
    contents: [
      {
        parts: [
          { inline_data: { mime_type: mimeType || 'image/png', data: b64 } },
          { text: prompt },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['IMAGE', 'TEXT'],
      imageConfig: { aspectRatio: '1:1' },
    },
  };

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    throw new GeminiApiError('NETWORK_ERROR', networkErr?.message);
  }

  if (!res.ok) {
    const errObj = await res.json().catch(() => ({}));
    const msg = errObj?.error?.message || `HTTP ${res.status}`;
    if (res.status === 429) {
      throw new GeminiApiError('QUOTA_EXCEEDED', msg);
    }
    if (res.status === 401 || res.status === 403 || /api key/i.test(msg)) {
      throw new GeminiApiError('INVALID_KEY', msg);
    }
    if (res.status === 404 || /not found|not supported/i.test(msg)) {
      throw new GeminiApiError('MODEL_NOT_FOUND', msg);
    }
    throw new GeminiApiError('API_ERROR', msg);
  }

  const data = await res.json();

  if (data?.promptFeedback?.blockReason) {
    throw new GeminiApiError('SAFETY_BLOCKED', data.promptFeedback.blockReason);
  }

  for (const cand of data.candidates || []) {
    if (cand.finishReason === 'SAFETY' || cand.finishReason === 'IMAGE_SAFETY') {
      throw new GeminiApiError('SAFETY_BLOCKED', cand.finishReason);
    }
    for (const part of cand.content?.parts || []) {
      if (part.inlineData?.mimeType?.startsWith('image')) return part.inlineData.data;
      if (part.inline_data?.mime_type?.startsWith('image')) return part.inline_data.data;
    }
  }

  throw new GeminiApiError('NO_IMAGE');
}
