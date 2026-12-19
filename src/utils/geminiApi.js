export const getStoredApiKey = () => localStorage.getItem('gemini_api_key') || '';
export const saveStoredApiKey = (k) => localStorage.setItem('gemini_api_key', k.trim());

export const fileToB64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result.split(',')[1]);
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл'));
    reader.readAsDataURL(file);
  });

export const fileToDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл'));
    reader.readAsDataURL(file);
  });

export async function callGeminiImage({ apiKey, b64, mimeType, prompt, model = 'gemini-2.5-flash-image' }) {
  if (!apiKey) throw new Error('Встановіть Gemini API ключ у шапці сайту');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const cleanMime = mimeType && mimeType.includes('svg') ? 'image/png' : (mimeType || 'image/png');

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

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errObj = await res.json().catch(() => ({}));
    throw new Error(errObj.error?.message || `HTTP помилка ${res.status}`);
  }

  const data = await res.json();
  for (const cand of data.candidates || []) {
    for (const part of cand.content?.parts || []) {
      if (part.inlineData?.mimeType?.startsWith('image')) return part.inlineData.data;
      if (part.inline_data?.mime_type?.startsWith('image')) return part.inline_data.data;
    }
  }
  throw new Error('Модель не повернула зображення. Спробуйте іншу модель або перевірте промпт.');
}
