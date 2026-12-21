export const LOGO_PROMPT = `Professional brand & vector restoration task: clean and sharpen this logo or wordmark.

BACKGROUND
Output on a completely transparent alpha background (RGBA alpha = 0) if supported; otherwise use a pure flat uniform white #FFFFFF background with zero gradients, zero shadows, and zero vignette.
Ensure all enclosed counters inside letters (A, P, D, O, B, R, Q, 0, 4, 6, 8, 9, А, Р, Д, О, В) are cleanly cut out to background, never filled in.

QUALITY & CLARITY
Increase edge crispness, clarity, and micro-definition.
Reconstruct compression artifacts, pixelation, or blur while strictly preserving original typography, kerning, geometry, colors, and internal gradients.
Do NOT invent, delete, or re-spell any text or emblem details.

OUTPUT
1:1 square high-definition PNG, razor-sharp anti-aliased edges, zero halo.`;

const BASE_HEADSHOT_RULES = `CROP & FRAMING (STRICT)
Output must be a 1:1 square image.
HEAD-AND-SHOULDERS PORTRAIT ONLY: frame strictly from just above the top of the head down to the collarbone / upper chest line.
The bottom edge of the frame MUST cut cleanly across the upper chest and shoulders.
NEVER generate waist, stomach, lower torso, hands, arms, or held equipment.
Leave ~4% clean margin above the hair/head. Center both shoulders horizontally.

BACKGROUND (STRICT)
Use a pure transparent alpha background (alpha = 0) if natively supported, otherwise flat pure #FFFFFF with zero studio shadows, zero gradients, and zero background objects.

IDENTITY & TEXTURE
Preserve 100% authentic facial identity, bone structure, eye color, natural skin texture, pores, tattoos, scars, hairstyle, and facial hair.
Do NOT plastic-smooth or over-beautify skin. Keep a natural, sharp, front-facing studio look.`;

export const PORTRAIT_PRESETS = {
  sport_general: {
    group: 'sports',
    label: {
      en: 'General Sports Portrait (1:1)',
      uk: 'Загальний спортивний портрет (1:1)',
    },
    prompt: `You are a professional sports portrait retoucher. Transform the athlete photo into a standardized 1:1 head-and-shoulders roster portrait.

${BASE_HEADSHOT_RULES}

ATHLETIC APPAREL & CLEANUP
Preserve the exact athletic jersey, polo, training top, collar, team colors, and chest/shoulder emblems worn in the source photo.
Remove any raised arms, hands, balls, rackets, helmets obstructing the face, or nearby players. Reconstruct angled shoulders cleanly into a balanced front-facing posture.`,
  },

  sport_combat: {
    group: 'sports',
    label: {
      en: 'Boxing / MMA Portrait (1:1)',
      uk: 'Бокс / MMA (1:1)',
    },
    prompt: `You are a professional combat sports photographer and retoucher. Transform the fighter photo into a standardized 1:1 head-and-shoulders roster portrait.

${BASE_HEADSHOT_RULES}

COMBAT SPORTS RULES (BOXING / MMA)
Male fighters: bare shoulders and collarbone (remove t-shirts, hoodies, rash guards, walkout robes).
Female fighters: preserve athletic top / sports bra straps exactly as worn.
Remove ALL fight gear: boxing gloves, MMA gloves, hand wraps, raised fists, headgear, mouthguards, towels, or championship belts on shoulders. Remove acute fresh match cuts or blood while preserving permanent scars and tattoos.`,
  },

  clarity_hd: {
    group: 'clarity',
    label: {
      en: 'HD Clarity & Sharpness + 1:1 Cutout',
      uk: 'Підвищення чіткості HD + портрет 1:1',
    },
    prompt: `You are a high-end photo restoration and clarity specialist. Upscale, de-blur, and restore crisp studio definition to this portrait while framing a standardized 1:1 head-and-shoulders cutout.

${BASE_HEADSHOT_RULES}

CLARITY & DETAIL RECONSTRUCTION
Eliminate motion blur, JPEG compression blocks, sensor noise, and harsh uneven shadows.
Restore crisp natural focus on eyes, eyelashes, eyebrows, individual hair strands, skin micro-texture, and clothing weave. Balance exposure with clean, neutral studio key lighting.`,
  },

  clarity_lighting: {
    group: 'clarity',
    label: {
      en: 'Restore Photo Clarity & Light (Keep Original Framing)',
      uk: 'Чіткість, світло та різкість (без зміни кадру)',
    },
    keepOriginalFraming: true,
    prompt: `Professional photo clarity and lighting restoration task. Enhance this photograph's sharpness, resolution, and lighting WITHOUT altering the person's pose, framing, or clothing.

CLARITY & LIGHTING
Remove blur, digital noise, compression artifacts, and muddy shadows.
Recover crisp facial details, natural skin texture, sharp eyes, clean hair edges, and fabric micro-detail.
Balance dynamic range and color temperature naturally without artificial skin smoothing.

BACKGROUND
If background removal is active, isolate the subject cleanly against a transparent alpha background (or pure flat #FFFFFF); otherwise keep composition intact with clean edges.`,
  },

  studio_neutral: {
    group: 'studio',
    label: {
      en: 'Universal Studio Headshot (1:1)',
      uk: 'Універсальний студійний портрет (1:1)',
    },
    prompt: `You are a commercial portrait retoucher. Transform the provided photo into a clean, standardized 1:1 head-and-shoulders portrait.

${BASE_HEADSHOT_RULES}

CLOTHING
Preserve the exact collar, neckline, jacket, shirt, or top worn in the source image without inventing new garments.`,
  },

  group_isolate: {
    group: 'studio',
    label: {
      en: 'Isolate Person from Group Photo (1:1)',
      uk: 'Виділити людину з групового фото (1:1)',
    },
    prompt: `Isolate the main foreground person from this group or crowd photo and produce a clean 1:1 head-and-shoulders portrait.

${BASE_HEADSHOT_RULES}

OCCLUSION CLEANUP
Completely remove all other people, overlapping hands on shoulders, microphones, and background distractions, naturally reconstructing any partially occluded shoulder edge.`,
  },
};

export const LOCAL_PORTRAIT_MODES = {
  local_bg_bust: {
    label: {
      en: 'No AI — Smart Remove BG + 1:1 Bust Align',
      uk: 'Без ШІ — Розумне видалення фону + по груди 1:1',
    },
    removeBg: true,
    autoBustCrop: true,
  },
  local_crop_only: {
    label: {
      en: 'No AI — 1:1 Bust Align & Trim Only',
      uk: 'Без ШІ — Тільки вирівнювання по груди та підрізка',
    },
    removeBg: false,
    autoBustCrop: true,
  },
};
