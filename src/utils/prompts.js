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

const BASE_PHOTO_PRESERVATION_RULES = `CORE MODE: STRICT PHOTOGRAPHIC CUTOUT & RETOUCH (NOT AI RE-GENERATION)
Treat this strictly as a real raw sports photograph being isolated and framed — NOT a CGI render, illustration, or synthetic portrait.
The final image must look 100% like an authentic, unretouched DSLR telephoto sports photograph cut out onto a pure white background.

FACE, EXPRESSION & POSE — DO NOT REDRAW OR SYNTHESIZE
Keep the athlete's exact photographed face, bone structure, eye shape, gaze, natural facial expression, and natural head angle from the source photo.
Do NOT force a fake passport stare and do NOT rotate or re-sculpt an angled head into a synthetic front-facing CGI face. Only level an extreme camera tilt if necessary while keeping the real facial features untouched.

MICRO-DETAILS & OPTICAL REALISM — PRESERVE MAXIMUM DETAIL
Preserve every real photographic micro-detail: visible skin pores, fine lines, under-eye texture, moles, freckles, scars, subtle facial asymmetry, natural sweat sheen, individual beard/stubble/eyebrow hairs, hairline, and flyaway hair strands.
Preserve original directional lighting, natural shadow depth on the face and neck, real eye catchlights, and natural camera sensor grain.
STRICT ANTI-AI / ANTI-PLASTIC GUARDRAILS: Zero skin smoothing, zero airbrushing, zero beauty filter, zero waxy or plastic skin, zero 3D/video-game look, zero artificial studio rim-lights or HDR glow.
If the source photo is slightly soft or low-resolution, restore crisp optical focus with subtle natural photographic grain rather than smooth synthetic redrawing. Remove only acute fresh match blood if present.

FULL-WIDTH 1:1 BUST FRAMING (NO EMPTY SHOULDER MARGINS)
Output a 1:1 square close-up head-and-shoulders bust portrait.
Leave minimal ~2% white headroom above the top of the hair.
Crop tightly across the upper chest / deltoids so the athlete's shoulders span wide across the FULL horizontal width of the lower frame (touching or bleeding cleanly through the left and right edges near the bottom), with the chest flush against the bottom edge.
Do NOT zoom out and do NOT leave wide empty white margins to the left and right of the shoulders. Never show the waist, lower torso, or hands.

BACKGROUND (STRICT)
Replace the entire background behind the athlete with pure flat white #FFFFFF (RGB 255, 255, 255) — zero gradients, zero drop shadows, zero vignette, zero stadium elements.`;

export const SPORT_PROMPTS = {
  football: {
    label: 'Футбол (Gemini AI)',
    prompt: `Professional sports photo retoucher task: isolate and frame this real football (soccer) player photograph into a full-width 1:1 head-and-shoulders bust on pure white #FFFFFF while preserving 100% authentic photographic realism.

${BASE_PHOTO_PRESERVATION_RULES}

KIT & DETAILS (FOOTBALL)
Preserve the exact original football jersey or training top, collar stitching, fabric weave/mesh texture, authentic cloth folds, team colors, embroidered crest, and printed sponsor details exactly as photographed. Only remove intrusive foreground obstructions (a raised hand, ball, microphone, or another player's arm/shoulder).`
  },
  tennis: {
    label: 'Теніс (Gemini AI)',
    prompt: `Professional sports photo retoucher task: isolate and frame this real tennis player photograph into a full-width 1:1 head-and-shoulders bust on pure white #FFFFFF while preserving 100% authentic photographic realism.

${BASE_PHOTO_PRESERVATION_RULES}

KIT & DETAILS (TENNIS)
Preserve the exact tennis polo, athletic shirt, cap, visor, or headband, fabric texture, logos, and real hair/sweat details exactly as photographed. Only remove any tennis racket, ball, towel, or raised arm crossing in front of the chest or face.`
  },
  basketball: {
    label: 'Баскетбол (Gemini AI)',
    prompt: `Professional sports photo retoucher task: isolate and frame this real basketball player photograph into a full-width 1:1 head-and-shoulders bust on pure white #FFFFFF while preserving 100% authentic photographic realism.

${BASE_PHOTO_PRESERVATION_RULES}

KIT & DETAILS (BASKETBALL)
Preserve the exact basketball jersey straps, ribbed neckline, mesh perforations, undershirt, headband, tattoos, and skin/fabric micro-texture exactly as photographed. Only remove any basketball, raised shooting arm blocking the frame, or nearby players.`
  },
  amfoot: {
    label: 'Американський футбол (Gemini AI)',
    prompt: `Professional sports photo retoucher task: isolate and frame this real American football player photograph into a full-width 1:1 head-and-shoulders bust on pure white #FFFFFF while preserving 100% authentic photographic realism.

${BASE_PHOTO_PRESERVATION_RULES}

KIT & DETAILS (AMERICAN FOOTBALL)
Preserve the exact jersey collar, shoulder section, fabric stitching, team numbers/patches, and real facial details verbatim. If the player is photographed without a helmet, keep their exact real face and hair. If wearing a helmet, preserve the authentic photographed helmet/face details without inventing a synthetic face, framing tightly so the wide shoulder pads fill the full lower width edge to edge.`
  },
  combat: {
    label: 'Бокс / MMA (Gemini AI)',
    prompt: `Professional sports photo retoucher task: isolate and frame this real combat athlete photograph into a full-width 1:1 head-and-shoulders bust on pure white #FFFFFF while preserving 100% authentic photographic realism.

${BASE_PHOTO_PRESERVATION_RULES}

APPEARANCE & EQUIPMENT (BOXING / MMA)
Preserve 100% of the fighter's real rugged skin texture, pores, scars, brow ridges, cauliflower ears, tattoos, beard/stubble, and real lighting.
Remove raised gloves, hand wraps, fists blocking the chest/chin, headgear, mouthguard, or championship belts.
Male fighters: bare shoulders/collarbone matching their exact real skin tone, tattoos, and photographic grain (if wearing a hoodie/robe/t-shirt, cleanly reveal natural bare upper shoulders). Female fighters: keep athletic top / sports bra straps exactly as photographed.`
  },
  general: {
    label: 'Загальний спорт (Gemini AI)',
    prompt: `Professional sports photo retoucher task: isolate and frame this real athlete photograph into a full-width 1:1 head-and-shoulders bust on pure white #FFFFFF while preserving 100% authentic photographic realism.

${BASE_PHOTO_PRESERVATION_RULES}

CLOTHING & DETAILS
Preserve all upper-shoulder clothing, jersey collar, fabric micro-texture, team colors, and logos exactly as worn in the original photograph, removing only distracting foreground obstructions.`
  }
};

export const LOCAL_PLAYER_MODES = {
  local_bg_bust: {
    label: 'Без ШІ — Видалити фон + центрувати по груди',
    removeBg: true,
    autoBustCrop: true,
  },
  local_crop_only: {
    label: 'Без ШІ — Тільки центрування та підрізка країв',
    removeBg: false,
    autoBustCrop: true,
  },
};
