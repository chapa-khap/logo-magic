export const GEMINI_MODELS = [
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    priceOut: '$0.0336',
    release: 'Dec 8, 2026',
    recommended: true,
    desc: {
      en: 'Default. Native alpha transparency, sharp edges, and accurate 1:1 bust framing.',
      uk: 'За замовчуванням. Нативний альфа-канал (alpha = 0), чіткі краї та точний кроп 1:1.',
    },
  },
  {
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    priceOut: '$0.0336',
    release: 'Oct 6, 2026',
    recommended: false,
    desc: {
      en: 'Primary fallback. High facial identity stability and detail fidelity at Flash speed.',
      uk: 'Основний фолбек. Висока стабільність рис обличчя та дрібних деталей на швидкості Flash.',
    },
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana 2 Lite',
    priceOut: '$0.0336',
    release: 'Jun 30, 2026',
    recommended: false,
    desc: {
      en: 'Lowest input token cost ($0.25 / 1M) for large batch queues.',
      uk: 'Мінімальна вартість вхідних токенів ($0.25 / 1M) для великих черг.',
    },
  },
  {
    id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    priceOut: '$0.134',
    release: 'May 28, 2026',
    recommended: false,
    desc: {
      en: 'Heavy scenes: complex group photos, shoulder occlusions, and harsh backlighting.',
      uk: 'Складні фото: групові знімки з перекриттям плечей та важке контрове світло.',
    },
  },
  {
    id: 'gemini-3.1-flash-image',
    name: 'Nano Banana 2',
    priceOut: '$0.0672',
    release: 'May 28, 2026',
    recommended: false,
    desc: {
      en: 'Previous 3.1 Flash generation.',
      uk: 'Попереднє покоління лінійки 3.1 Flash.',
    },
  },
];

const KEY_NAME = 'gemini_api_key';
const MODE_NAME = 'cutout_storage_mode';
const MODEL_NAME = 'cutout_model';

export function getStorageMode() {
  return localStorage.getItem(MODE_NAME) === 'session' ? 'session' : 'local';
}

export function getStoredApiKey() {
  return sessionStorage.getItem(KEY_NAME) || localStorage.getItem(KEY_NAME) || '';
}

export function getStoredModel() {
  const saved = localStorage.getItem(MODEL_NAME);
  return GEMINI_MODELS.some((m) => m.id === saved) ? saved : 'gemini-nano-banana-3';
}

export function saveApiSettings({ model, apiKey, storageMode = 'local' }) {
  const cleanKey = (apiKey || '').trim();
  localStorage.setItem(MODE_NAME, storageMode);
  if (model && GEMINI_MODELS.some((m) => m.id === model)) {
    localStorage.setItem(MODEL_NAME, model);
  }
  if (!cleanKey) {
    localStorage.removeItem(KEY_NAME);
    sessionStorage.removeItem(KEY_NAME);
    return;
  }
  if (storageMode === 'session') {
    sessionStorage.setItem(KEY_NAME, cleanKey);
    localStorage.removeItem(KEY_NAME);
  } else {
    localStorage.setItem(KEY_NAME, cleanKey);
    sessionStorage.removeItem(KEY_NAME);
  }
}

export function clearStoredApiKey() {
  localStorage.removeItem(KEY_NAME);
  sessionStorage.removeItem(KEY_NAME);
}

export const fileToDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

// Converts raster or SVG file cleanly into PNG/JPEG base64 for Gemini API
export async function fileToB64(file) {
  const isSvg =
    (file.type && file.type.includes('svg')) || file.name?.toLowerCase().endsWith('.svg');
  if (!isSvg) {
    const dataUrl = await fileToDataURL(file);
    return dataUrl.split(',')[1];
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to rasterize SVG'));
      el.src = url;
    });
    const c = document.createElement('canvas');
    const side = Math.max(1024, img.naturalWidth || 1024, img.naturalHeight || 1024);
    const scale = Math.min(2048 / side, 1);
    c.width = Math.max(64, Math.round((img.naturalWidth || 1024) * scale));
    c.height = Math.max(64, Math.round((img.naturalHeight || 1024) * scale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png').split(',')[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}

function formatGeminiError(status, rawMessage) {
  if (status === 401 || status === 403) {
    return 'Invalid or restricted Gemini API key (401/403). Check key & HTTP referrer restrictions.';
  }
  if (status === 429) {
    return 'Gemini API quota or rate limit reached (429). Wait a moment or check billing tier.';
  }
  if (status === 404) {
    return `Selected model is unavailable on this key (404). Switch to Nano Banana 2.1 or 2 Lite in Settings.`;
  }
  return rawMessage || `Gemini API HTTP error ${status}`;
}

export async function callGeminiImage({
  apiKey,
  b64,
  mimeType,
  prompt,
  model = 'gemini-nano-banana-3',
}) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Set your Gemini API key in top-right Settings');
  }

  const activeModel = GEMINI_MODELS.some((m) => m.id === model)
    ? model
    : 'gemini-nano-banana-3';

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent`;
  const cleanMime =
    mimeType && mimeType.includes('svg') ? 'image/png' : mimeType || 'image/png';

  const body = {
    contents: [
      {
        parts: [
          { inline_data: { mime_type: cleanMime, data: b64 } },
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
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Network error reaching Gemini API. Check internet connection or ad-blocker.');
  }

  if (!res.ok) {
    const errObj = await res.json().catch(() => ({}));
    throw new Error(formatGeminiError(res.status, errObj.error?.message));
  }

  const data = await res.json();
  for (const cand of data.candidates || []) {
    for (const part of cand.content?.parts || []) {
      if (part.inlineData?.mimeType?.startsWith('image')) return part.inlineData.data;
      if (part.inline_data?.mime_type?.startsWith('image')) return part.inline_data.data;
    }
  }
  throw new Error('Model returned no image output. Try another model or adjust the prompt.');
}
