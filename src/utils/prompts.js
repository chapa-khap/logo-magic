export function getLogoPrompt(model = 'gemini-nano-banana-3') {
  const supportsNativeAlpha = model === 'gemini-nano-banana-3';

  const bgInstruction = supportsNativeAlpha
    ? `BACKGROUND & ALPHA CHANNEL
Output a clean, native transparent background (PNG alpha = 0) using object segmentation.
Remove all surrounding backdrop rectangles, compression noise, and paper/screen textures.
Zero outer drop shadows, zero white halo, zero semi-transparent background haze.`
    : `BACKGROUND
Replace the entire background with pure flat white #FFFFFF (RGB 255, 255, 255).
Zero gradients, zero vignette, zero drop shadows.`;

  return `Professional brand designer & vector restoration task: clean up and reconstruct this logo or emblem.

${bgInstruction}

FIDELITY & CLARITY
Sharpen edges, curves, and fine geometry — restore crispness and clean visual definition.
Reconstruct blurry, pixelated, or JPEG-compressed areas while remaining faithful to the original design.
Do NOT alter, misspell, remove, or redesign any lettering, monogram, or typography.
Preserve exact brand colors, internal gradients, and proportions.

EDGES & FRAMING
Crisp, clean anti-aliased outer edges without color fringing.
1:1 square format, centered with balanced tight margins.`;
}

const PORTRAIT_FRAMING_RULES = `FRAMING & SPATIAL CONTROL (STRICT)
Output must be a 1:1 square portrait.
HEAD-AND-SHOULDERS FRAMING ONLY: Frame strictly from just above the top of the hair/head (~4% top headroom) down to the collarbone / upper chest line.
The bottom edge of the image MUST cut cleanly across the upper chest and shoulders.
NEVER include the waist, stomach, lower torso, hands, or foreground objects.
Center the head horizontally with balanced, natural shoulder symmetry.

IDENTITY & TEXTURE PRESERVATION
Preserve the exact facial identity, bone structure, eye color, skin tone, natural skin texture, pores, moles, glasses, hairstyle, and facial hair.
Do NOT over-smooth, airbrush, plasticize, or alter facial features.
Maintain a calm, natural, front-facing studio expression looking straight toward the camera.`;

export const LOCAL_PORTRAIT_MODES = {
  local_bg_bust: {
    label: {
      en: 'Remove background + 1:1 chest crop',
      uk: 'Видалити фон + кроп по груди 1:1',
    },
    removeBg: true,
    autoBustCrop: true,
  },
  local_crop_only: {
    label: {
      en: 'Center & 1:1 chest crop only (keep background)',
      uk: 'Тільки центрування та кроп по груди 1:1 (без видалення фону)',
    },
    removeBg: false,
    autoBustCrop: true,
  },
};

export const PORTRAIT_PROMPTS = {
  headshot_clean: {
    label: {
      en: 'Clean 1:1 chest headshot (transparent cutout)',
      uk: 'Портрет по груди 1:1 (прозорий фон)',
    },
    defaultRemoveBg: true,
    prompt: `You are a professional studio portrait retoucher. Transform the provided person's photo into a clean, standardized 1:1 head-and-shoulders cutout portrait.

${PORTRAIT_FRAMING_RULES}

BACKGROUND & ALPHA
If native alpha transparency is supported, output a clean transparent background (alpha = 0) with natural hair-edge segmentation; otherwise place the subject on a pure flat white #FFFFFF background with zero shadows or gradients.

ATTIRE & CLEANUP
Keep the person's original collar, shirt, jacket, or neckline cleanly intact as worn in the source image. Remove any distracting background elements, microphones, or overlapping objects.`,
  },

  portrait_white: {
    label: {
      en: 'Studio portrait on pure white background',
      uk: 'Студійний портрет на чисто білому фоні',
    },
    defaultRemoveBg: false,
    prompt: `You are a professional studio portrait photographer and retoucher. Transform the provided photo into a clean, standardized 1:1 head-and-shoulders portrait on a pure white backdrop.

${PORTRAIT_FRAMING_RULES}

BACKGROUND (STRICT PURE WHITE)
Place the subject against a pure, uniform flat white #FFFFFF background (RGB 255, 255, 255) with clean studio separation and zero harsh backdrop shadows or vignettes.

ATTIRE & LIGHTING
Preserve the person's original upper-chest clothing and neckline while balancing harsh uneven ambient shadows into soft, neutral studio lighting.`,
  },

  group_extract: {
    label: {
      en: 'Group photo → solo 1:1 headshot',
      uk: 'Групове фото → окремий портрет 1:1',
    },
    defaultRemoveBg: true,
    prompt: `You are a professional portrait retoucher. Isolate the primary centered person from this group or candid photo and reconstruct a clean solo 1:1 head-and-shoulders portrait.

${PORTRAIT_FRAMING_RULES}

ISOLATION & RECONSTRUCTION
Completely remove neighboring people, overlapping arms/shoulders in the background, and environmental clutter.
Cleanly reconstruct any slightly occluded shoulder edge so the subject's posture and attire look natural and symmetrical.
Output on a native transparent background (alpha = 0) if supported, or pure flat white #FFFFFF.`,
  },

  restore_lighting: {
    label: {
      en: 'Clarity & studio lighting restoration',
      uk: 'Реконструкція чіткості та студійного світла',
    },
    defaultRemoveBg: true,
    prompt: `You are a professional archival & editorial portrait retoucher. Restore clarity, sharp focus, and balanced lighting to this low-resolution or unevenly lit portrait while framing as a 1:1 head-and-shoulders headshot.

${PORTRAIT_FRAMING_RULES}

CLARITY & LIGHTING
Remove compression artifacts, motion softness, and color cast while preserving authentic skin texture, hair strands, eyewear, and fabric detail.
Output on a native transparent background (alpha = 0) if supported, or pure flat white #FFFFFF.`,
  },
};
