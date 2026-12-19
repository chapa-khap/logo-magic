export const LOGO_PROMPT = `Professional image editor task: process this sports team logo.

BACKGROUND
Replace the background with pure white #FFFFFF — flat and uniform. No gradients, no vignette, no shadows.

QUALITY ENHANCEMENT
Sharpen the logo — increase clarity, crispness, and visual definition.
Do NOT change textures, materials, patterns, or structural details.
Do NOT alter, remove, or modify any text, lettering, or typography in the logo.
Preserve all colors, gradients, shadows, and glows exactly as they are.
Reconstruct any blurry or degraded areas while maintaining the original style.

EDGES
Sharp, pixel-perfect edges. No white fringe, no aliasing artifacts.

OUTPUT
1:1 square PNG, white background, tight crop — logo fills canvas edge to edge.`;

const BASE_APPEARANCE_RULES = `CROP & FRAMING (STRICT)
Output must be a perfect 1:1 square format.
HEAD-AND-SHOULDERS PORTRAIT ONLY: Frame strictly from just above the top of the head down to the upper chest / collarbone (clavicle) line.
The bottom edge of the image MUST cut across the upper chest / shoulders.
NEVER generate the waist, stomach, hips, lower torso, arms, hands, or sports equipment (balls, rackets, clubs).
Leave ~4% clean white space above the top of the hair/head. Both shoulders must be visible and centered horizontally.

BACKGROUND (STRICT)
Replace the entire background with pure flat white #FFFFFF (RGB 255, 255, 255).
Zero gradients, zero studio shadows, zero vignette, zero stadium/arena elements.

APPEARANCE — PRESERVE EXACTLY
Preserve exact facial identity, skin tone, natural skin texture, pores, scars, tattoos, hairstyle, beard, facial hair, and eyebrows.
Do NOT smooth, airbrush, or beautify healthy skin. Remove only acute fresh match injuries (blood, fresh cuts, swelling).
Calm, neutral, front-facing (en face) expression looking straight into the camera. If the source photo is angled or in motion, reconstruct the head and shoulders facing straight forward.`;

export const SPORT_PROMPTS = {
  football: {
    label: 'Футбол (Gemini AI)',
    prompt: `You are a professional sports photographer and image retoucher. Transform the provided football (soccer) player photo into a standardized 1:1 head-and-shoulders profile portrait for a betting platform.

${BASE_APPEARANCE_RULES}

SPORT-SPECIFIC CLOTHING (FOOTBALL)
Keep the exact team football jersey / training top, collar, team colors, crest, and sponsor logos on the upper chest/shoulders as worn in the source photo. Remove any raised hands, footballs, or nearby players.`
  },
  tennis: {
    label: 'Теніс (Gemini AI)',
    prompt: `You are a professional sports photographer and image retoucher. Transform the provided tennis player photo into a standardized 1:1 head-and-shoulders profile portrait for a betting platform.

${BASE_APPEARANCE_RULES}

SPORT-SPECIFIC CLOTHING (TENNIS)
Keep the exact tennis polo, shirt, athletic top, cap, visor, or headband as worn in the source photo. Completely remove any tennis racket, ball, towel, or raised arm swinging across the frame.`
  },
  basketball: {
    label: 'Баскетбол (Gemini AI)',
    prompt: `You are a professional sports photographer and image retoucher. Transform the provided basketball player photo into a standardized 1:1 head-and-shoulders profile portrait for a betting platform.

${BASE_APPEARANCE_RULES}

SPORT-SPECIFIC CLOTHING (BASKETBALL)
Keep the exact basketball jersey straps, neckline, undershirt, team colors, and headband as worn in the source photo. Completely remove any basketball, raised shooting arms, or other players.`
  },
  amfoot: {
    label: 'Американський футбол (Gemini AI)',
    prompt: `You are a professional sports photographer and image retoucher. Transform the provided American football player photo into a standardized 1:1 head-and-shoulders profile portrait for a betting platform.

${BASE_APPEARANCE_RULES}

SPORT-SPECIFIC CLOTHING (AMERICAN FOOTBALL)
If the player is wearing a jersey/pads without a helmet, keep the jersey collar and shoulder section intact. If wearing a helmet in the photo, remove the helmet/facemask ONLY if the full face is clearly visible; otherwise preserve their authentic official roster look without facemask obstruction. Frame strictly at collarbone/upper-shoulder-pad level.`
  },
  combat: {
    label: 'Бокс / MMA (Gemini AI)',
    prompt: `You are a professional sports photographer and image retoucher. Transform the provided combat athlete photo into a standardized 1:1 head-and-shoulders profile portrait for a combat sports betting platform.

${BASE_APPEARANCE_RULES}

CLOTHING & EQUIPMENT (BOXING / MMA)
Male athletes: shirtless bare shoulders/collarbone (remove t-shirts, hoodies, rash guards, robes).
Female athletes: keep athletic top / sports bra straps exactly as worn.
Remove ALL fight gear: boxing gloves, MMA gloves, hand wraps, raised fists, mouthguards, headgear, championship belts on shoulders.`
  },
  general: {
    label: 'Загальний спорт (Gemini AI)',
    prompt: `You are a professional sports photographer and image retoucher. Transform the provided athlete photo into a standardized 1:1 head-and-shoulders profile portrait for a sports betting platform.

${BASE_APPEARANCE_RULES}

CLOTHING
Keep all upper-shoulder clothing, jersey collar, team colors, and logos exactly as worn in the original photo.`
  }
};

export const LOCAL_PLAYER_MODES = {
  local_bg_bust: {
    label: '⚡ Без ШІ — Видалити фон + центрувати по груди',
    removeBg: true,
    autoBustCrop: true,
  },
  local_crop_only: {
    label: '⚡ Без ШІ — Тільки центрування та підрізка країв',
    removeBg: false,
    autoBustCrop: true,
  },
};
