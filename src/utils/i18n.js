export const STORAGE_LANG_KEY = 'cutout_studio_lang';

export function getInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'en' || saved === 'uk') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveLang(lang) {
  try {
    localStorage.setItem(STORAGE_LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const DICT = {
  en: {
    brandName: 'Cutout Studio',
    brandTag: 'Local-first',
    tabLogo: 'Logo Cleanup',
    tabPortrait: 'Portraits / Headshots',
    beforeAfterBtn: 'Before / After',
    settingsBtn: 'Settings',
    keyActive: 'API key set',
    keyMissing: 'No API key',
    switchLangLabel: 'Switch language',
    switchThemeDark: 'Switch to light theme',
    switchThemeLight: 'Switch to dark theme',

    // Dropzone & Left Panel
    uploadLogoTitle: 'Drop logos here or click to browse',
    uploadPortraitTitle: 'Drop portrait photos here or click to browse',
    uploadHint: 'PNG, JPG, WebP, SVG · Paste from clipboard with Ctrl + V',
    processPending: 'Process pending',
    loadDemoSample: 'Load demo sample',
    methodSectionTitle: 'Cleanup method',
    methodLogoTooltip:
      'Local Browser mode removes solid/uniform edge backgrounds immediately for free. Gemini AI reconstructs degraded edges, sharpens details, and outputs native transparency with Nano Banana 3.',
    methodBrowserTitle: 'Local Browser (Instant)',
    methodBrowserDesc: 'Free · Edge flood-fill cutout & tight 1:1 trim',
    methodGeminiTitle: 'Gemini AI Reconstruction',
    methodGeminiDesc: 'Sharpens details + native alpha cutout',

    // Portrait controls
    portraitPresetTitle: 'Processing preset',
    portraitPresetTooltip:
      'Choose instant local browser processing (no API key required) or neutral Gemini AI portrait reconstruction presets.',
    groupLocalNoAi: 'Local Browser — No AI (Free)',
    groupGeminiAi: 'Gemini AI — Portrait Reconstruction',
    bgToleranceLabel: 'Background tolerance',
    bgToleranceTooltip:
      'Higher values remove wider background color variations from canvas edges, while lower values protect subtle light clothing.',
    aiPostOptionsTitle: 'Post-processing',
    ensureTransparentLabel: 'Ensure transparent background',
    autoChestCropLabel: 'Auto-crop 1:1 chest headshot (1024×1024)',
    promptLabel: 'Gemini prompt',
    resetPromptBtn: 'Reset default',

    // Queue workspace
    queueTitle: 'Queue',
    filesCount: (n) => `${n} ${n === 1 ? 'file' : 'files'}`,
    doneCount: (n) => `${n} ready`,
    downloadZipBtn: 'Download all (.ZIP)',
    clearDoneBtn: 'Clear done',
    clearAllBtn: 'Clear queue',
    emptyQueueTitle: 'Your processing queue is empty',
    emptyQueueDesc:
      'Drop images on the left, paste screenshots with Ctrl + V, or load a neutral demo sample to test background removal, 1:1 framing, and the manual Canvas editor.',
    emptyStep1: '1. Add PNG, JPG, WebP, or SVG files',
    emptyStep2: '2. Run instant local cutout or Gemini Nano Banana 3',
    emptyStep3: '3. Refine edges with Magic Wand & export PNG / ZIP',
    tryDemoLogoBtn: 'Try demo logo',
    tryDemoPortraitBtn: 'Try demo portrait',
    openShowcaseBtn: 'View Before / After showcase',

    // Queue Card
    statusPending: 'Pending',
    statusProcessing: 'Processing…',
    statusDone: 'Ready',
    statusError: 'Error',
    renameTitle: 'Click to rename output file',
    renameAria: 'Output file name',
    downloadPngBtn: 'Download PNG',
    processItemAria: 'Process image',
    reprocessItemAria: 'Process again',
    editItemAria: 'Open in Canvas editor',
    removeItemAria: 'Remove from queue',

    // Settings Modal
    settingsTitle: 'Model & API Settings',
    settingsSubtitle:
      'Configure the Gemini image model and your personal Google AI Studio key. Local browser modes work without an API key.',
    modelLabel: 'Gemini image model',
    recommendedBadge: 'Recommended',
    apiKeyLabel: 'Gemini API key',
    apiKeyPlaceholder: 'AIzaSy...',
    showKey: 'Show key',
    hideKey: 'Hide key',
    storageModeLabel: 'Key storage on this device',
    storagePersistent: 'Remember in browser (localStorage)',
    storageSession: 'Current tab session only (sessionStorage)',
    securityNoticeTitle: 'Browser-only key security',
    securityNoticeBody:
      'Your key stays locally in your browser and is transmitted solely via the x-goog-api-key HTTP header directly to generativelanguage.googleapis.com (never in URLs). Best practice: restrict your key by HTTP referrer and set a monthly spend cap in Google AI Studio.',
    clearKeyBtn: 'Remove key',
    cancelBtn: 'Cancel',
    saveSettingsBtn: 'Save settings',

    // Before / After Modal
    showcaseTitle: 'Before / After Interactive Demo',
    showcaseSubtitle:
      'Drag the comparison slider to inspect how Cutout Studio removes backgrounds, cleans edges, and standardizes 1:1 framing on neutral synthetic samples.',
    showcaseCaseLogo: 'Logo Cleanup',
    showcaseCasePortrait: '1:1 Chest Portrait',
    showcaseBeforeTag: 'Before · Source',
    showcaseAfterTag: 'After · Transparent PNG',
    showcaseLoadInQueue: 'Load this sample into queue',
    showcaseSliderAria: 'Before and after comparison slider',
    closeBtn: 'Close',

    // Editor Modal
    editorTitle: 'Canvas Editor',
    editorShortcutsTooltip:
      'Mouse wheel — zoom to cursor · Space + drag — pan · Ctrl+Z / Ctrl+Y — undo / redo · [ and ] — brush size · Alt + click in Eraser — sample color for Smart Eraser · Alt in Crop — resize symmetrically · Enter — apply crop.',
    fileNamePlaceholder: 'File name',
    historyStep: (cur, max) => `Step ${cur} / ${max}`,
    undoBtn: 'Undo',
    redoBtn: 'Redo',
    autoAlignSection: 'Quick Standardization',
    autoAlignTooltip:
      'One-click 1:1 chest portrait framing (1024×1024), tight transparent margin trim, or outer edge flood-fill background removal.',
    alignChestBtn: 'Align 1:1 chest portrait',
    trimEdgesBtn: 'Trim margins',
    removeEdgeBgBtn: 'Remove edge BG',
    toolsSection: 'Manual Tools',
    toolsTooltip:
      'Magic Wand · Crop · Standard Eraser · Smart Color Eraser. Click an active tool again to switch back to Pan mode.',
    toolWand: 'Magic Wand',
    toolCrop: 'Crop',
    toolEraser: 'Eraser',
    toolSmartEraser: 'Smart Color Eraser',
    brushSizeLabel: 'Brush size',
    brushTooltip:
      'Use [ and ] keys to adjust brush size. Hold Alt + click any background halo pixel to erase only matching shades.',
    targetColorLabel: 'Target color',
    sampleAltClick: 'Alt+Click',
    colorToleranceLabel: 'Color tolerance',
    wandSection: 'Magic Wand & Edge BG',
    wandTooltip:
      'Controls tolerance and feathering for Magic Wand clicks and Remove Edge BG. Uncheck Contiguous to remove matching color across the entire image.',
    wandTolerance: 'Wand tolerance',
    edgeSmoothing: 'Edge smoothing',
    contiguousOnly: 'Contiguous pixels only',
    edgeBgColor: 'Edge BG color',
    eyedropperBtn: 'Eyedropper',
    cropSection: 'Crop Aspect Ratio',
    cropTooltip:
      'Drag handles to adjust frame. Hold Alt for center-symmetric resize, Shift to lock 1:1. Press Enter to apply.',
    cropFree: 'Free',
    applyCropBtn: 'Apply crop (Enter)',
    cancelCropBtn: 'Cancel crop',
    resetAllBtn: 'Reset to original',
    saveChangesBtn: 'Save result',
    bgPreviewLabel: 'Backdrop preview',

    // Notifications & Errors
    toastFilesAdded: (n) => `Added ${n} ${n === 1 ? 'file' : 'files'} to queue`,
    toastDemoAdded: 'Neutral demo sample added to queue',
    toastNoPending: 'No pending files in queue',
    toastZipReady: (n) => `Downloaded ZIP archive (${n} files)`,
    toastPromptReset: 'Prompt reset to preset default',
    toastSaved: 'Changes saved',
    toastSettingsSaved: 'Settings saved',
    toastKeyCleared: 'API key removed from browser',
    toastNothingUndo: 'Nothing to undo',
    toastResetOrig: 'Reset to original image',
    toastCropApplied: 'Crop applied',
    toastColorPicked: (hex) => `Sampled color ${hex}`,
    toastPickOpaque: 'Click an opaque pixel to sample its color',
    toastAlignedChest: 'Standardized to 1:1 chest portrait (1024×1024)',
    toastTrimmed: 'Transparent margins tightly trimmed (1:1)',
    toastEdgeBgRemoved: 'Outer background removed',
    toastFinishCropFirst: 'Apply (Enter) or cancel the active crop before saving',

    // Structured AI Errors
    errNoKey: 'API key missing. Open Settings to paste your key, or switch to Local Browser mode.',
    errInvalidKey:
      'Invalid or restricted API key (400/403). Check your key and HTTP referrer restrictions in Google AI Studio.',
    errQuota:
      'Rate limit or quota reached (429). Wait 30–60s, verify billing in Google AI Studio, or try Nano Banana 2 Lite.',
    errModelNotFound:
      'Selected model is unavailable for this API key (404). Switch to Nano Banana 2.1 or Nano Banana 2 Lite in Settings.',
    errSafety:
      'Generation blocked by safety filter. Adjust the prompt or use Local Browser mode.',
    errNetwork:
      'Network connection failed. Check your internet connection or browser content blocker.',
    errNoImage:
      'Model returned text without an image. Try processing again or switch to Nano Banana 2.1.',
    errGeneric: (msg) => `Gemini API error: ${msg}`,
  },

  uk: {
    brandName: 'Cutout Studio',
    brandTag: 'Локально в браузері',
    tabLogo: 'Очищення лого',
    tabPortrait: 'Портрети / Хедшоти',
    beforeAfterBtn: 'До / Після',
    settingsBtn: 'Налаштування',
    keyActive: 'API ключ активний',
    keyMissing: 'Немає API ключа',
    switchLangLabel: 'Змінити мову інтерфейсу',
    switchThemeDark: 'Увімкнути світлу тему',
    switchThemeLight: 'Увімкнути темну тему',

    uploadLogoTitle: 'Перетягніть логотипи сюди або клікніть для вибору',
    uploadPortraitTitle: 'Перетягніть портретні фото сюди або клікніть для вибору',
    uploadHint: 'PNG, JPG, WebP, SVG · Вставка з буфера обміну Ctrl + V',
    processPending: 'Обробити чергу',
    loadDemoSample: 'Завантажити демо-приклад',
    methodSectionTitle: 'Метод очищення',
    methodLogoTooltip:
      'Локальний браузерний режим миттєво та безкоштовно видаляє однорідний фон з країв. Gemini AI реконструює чіткість деталей і одразу видає нативну прозорість на Nano Banana 3.',
    methodBrowserTitle: 'Браузер (Миттєво)',
    methodBrowserDesc: 'Безкоштовно · Видалення фону з країв + щільна підрізка 1:1',
    methodGeminiTitle: 'Gemini AI Реконструкція',
    methodGeminiDesc: 'Підвищення чіткості + нативний альфа-канал',

    portraitPresetTitle: 'Пресет обробки',
    portraitPresetTooltip:
      'Оберіть миттєву локальну обробку в браузері (без API ключа) або нейтральні пресети реконструкції портрета через Gemini AI.',
    groupLocalNoAi: 'Локально в браузері — Без ШІ (Безкоштовно)',
    groupGeminiAi: 'Gemini AI — Реконструкція портрета',
    bgToleranceLabel: 'Допуск видалення фону',
    bgToleranceTooltip:
      'Більші значення прибирають ширший діапазон відтінків фону з країв, а менші захищають світлий одяг.',
    aiPostOptionsTitle: 'Пост-обробка',
    ensureTransparentLabel: 'Гарантувати прозорий фон',
    autoChestCropLabel: 'Авто-кроп портрета по груди 1:1 (1024×1024)',
    promptLabel: 'Промпт Gemini',
    resetPromptBtn: 'Скинути промпт',

    queueTitle: 'Черга',
    filesCount: (n) => `${n} ${n === 1 ? 'файл' : n >= 2 && n <= 4 ? 'файли' : 'файлів'}`,
    doneCount: (n) => `${n} готово`,
    downloadZipBtn: 'Завантажити всі (.ZIP)',
    clearDoneBtn: 'Очистити готові',
    clearAllBtn: 'Очистити чергу',
    emptyQueueTitle: 'Черга обробки порожня',
    emptyQueueDesc:
      'Перетягніть зображення ліворуч, вставте з буфера через Ctrl + V або завантажте нейтральний демо-приклад для перевірки видалення фону та редактора.',
    emptyStep1: '1. Додайте файли PNG, JPG, WebP або SVG',
    emptyStep2: '2. Запустіть миттєве вирізання або Gemini Nano Banana 3',
    emptyStep3: '3. Допрацюйте краї Чарівною паличкою та скачайте PNG / ZIP',
    tryDemoLogoBtn: 'Демо-логотип',
    tryDemoPortraitBtn: 'Демо-портрет',
    openShowcaseBtn: 'Переглянути До / Після',

    statusPending: 'Очікує',
    statusProcessing: 'Обробка…',
    statusDone: 'Готово',
    statusError: 'Помилка',
    renameTitle: 'Клікніть, щоб перейменувати файл',
    renameAria: 'Назва вихідного файлу',
    downloadPngBtn: 'Скачати PNG',
    processItemAria: 'Обробити зображення',
    reprocessItemAria: 'Обробити повторно',
    editItemAria: 'Відкрити в редакторі',
    removeItemAria: 'Видалити з черги',

    settingsTitle: 'Модель та API ключ',
    settingsSubtitle:
      'Оберіть модель Gemini та вкажіть ваш ключ Google AI Studio. Локальні режими працюють без API ключа.',
    modelLabel: 'Модель генерації Gemini',
    recommendedBadge: 'Оптимальна',
    apiKeyLabel: 'Gemini API ключ',
    apiKeyPlaceholder: 'AIzaSy...',
    showKey: 'Показати ключ',
    hideKey: 'Сховати ключ',
    storageModeLabel: 'Зберігання ключа на пристрої',
    storagePersistent: 'Запам’ятати в браузері (localStorage)',
    storageSession: 'Лише поточна вкладка (sessionStorage)',
    securityNoticeTitle: 'Безпека зберігання ключа',
    securityNoticeBody:
      'Ключ зберігається локально у вашому браузері й передається виключно через HTTP-заголовок x-goog-api-key напряму до generativelanguage.googleapis.com (ніколи не потрапляє в URL). Рекомендується обмежити ключ за HTTP-referrer та встановити ліміт витрат у Google AI Studio.',
    clearKeyBtn: 'Видалити ключ',
    cancelBtn: 'Скасувати',
    saveSettingsBtn: 'Зберегти',

    showcaseTitle: 'Інтерактивне демо До / Після',
    showcaseSubtitle:
      'Потягніть повзунок порівняння, щоб перевірити очищення фону, країв та стандартизацію портрета 1:1 на нейтральних демо-зображеннях.',
    showcaseCaseLogo: 'Очищення логотипа',
    showcaseCasePortrait: 'Портрет по груди 1:1',
    showcaseBeforeTag: 'До · Оригінал',
    showcaseAfterTag: 'Після · Прозорий PNG',
    showcaseLoadInQueue: 'Завантажити цей приклад у чергу',
    showcaseSliderAria: 'Повзунок порівняння до та після',
    closeBtn: 'Закрити',

    editorTitle: 'Редактор полотна',
    editorShortcutsTooltip:
      'Колесо миші — зум до курсора · Пробіл + миша — панорама · Ctrl+Z / Ctrl+Y — скасувати / повторити · [ та ] — розмір пензля · Alt + клік у Гумці — взяти колір для Розумної гумки · Alt у Кропі — симетрично від центру · Enter — застосувати кроп.',
    fileNamePlaceholder: 'Назва файлу',
    historyStep: (cur, max) => `Крок ${cur} / ${max}`,
    undoBtn: 'Скасувати',
    redoBtn: 'Повторити',
    autoAlignSection: 'Швидка стандартизація',
    autoAlignTooltip:
      'Центрування портрета по груди (1024×1024), щільна підрізка прозорих полів (1:1) або видалення фону від країв полотна.',
    alignChestBtn: 'Вирівняти по груди (1:1)',
    trimEdgesBtn: 'Підрізати поля',
    removeEdgeBgBtn: 'Видалити фон',
    toolsSection: 'Інструменти',
    toolsTooltip:
      'Чарівна паличка · Кадрування · Гумка · Розумна гумка за кольором. Повторний клік вимикає активний інструмент.',
    toolWand: 'Чарівна паличка',
    toolCrop: 'Кадрування',
    toolEraser: 'Гумка',
    toolSmartEraser: 'Розумна гумка',
    brushSizeLabel: 'Розмір пензля',
    brushTooltip:
      'Клавіші [ та ] змінюють розмір пензля. Затисніть Alt + клікніть по ореолу фону — розумна гумка стиратиме лише схожий відтінок.',
    targetColorLabel: 'Колір стирання',
    sampleAltClick: 'Alt+Клік',
    colorToleranceLabel: 'Допуск кольору',
    wandSection: 'Чарівна паличка та Фон',
    wandTooltip:
      'Налаштування допуску та згладжування для Чарівної палички й кнопки «Видалити фон». Вимкніть «Тільки суміжні пікселі», щоб прибрати колір по всьому полотну.',
    wandTolerance: 'Допуск палички',
    edgeSmoothing: 'Згладжування країв',
    contiguousOnly: 'Тільки суміжні пікселі',
    edgeBgColor: 'Колір фону країв',
    eyedropperBtn: 'Піпетка',
    cropSection: 'Пропорції кадрування',
    cropTooltip:
      'Тягніть рамку для обрізки. Alt — симетрично від центру, Shift — фіксація 1:1. Enter — застосувати.',
    cropFree: 'Вільне',
    applyCropBtn: 'Застосувати кроп (Enter)',
    cancelCropBtn: 'Скасувати кроп',
    resetAllBtn: 'Скинути до оригіналу',
    saveChangesBtn: 'Зберегти результат',
    bgPreviewLabel: 'Підкладка перегляду',

    toastFilesAdded: (n) => `Додано у чергу: ${n}`,
    toastDemoAdded: 'Демо-приклад додано у чергу',
    toastNoPending: 'Немає файлів в очікуванні',
    toastZipReady: (n) => `Завантажено ZIP (${n} файлів)`,
    toastPromptReset: 'Промпт скинуто до стандартного',
    toastSaved: 'Зміни збережено',
    toastSettingsSaved: 'Налаштування збережено',
    toastKeyCleared: 'API ключ видалено з браузера',
    toastNothingUndo: 'Нічого скасовувати',
    toastResetOrig: 'Скинуто до оригіналу',
    toastCropApplied: 'Кадрування застосовано',
    toastColorPicked: (hex) => `Вибрано колір ${hex}`,
    toastPickOpaque: 'Клікніть на непрозорий піксель для вибору кольору',
    toastAlignedChest: 'Портрет вирівняно по груди (1024×1024)',
    toastTrimmed: 'Прозорі краї щільно підрізано (1:1)',
    toastEdgeBgRemoved: 'Зовнішній фон видалено',
    toastFinishCropFirst: 'Спочатку застосуйте (Enter) або скасуйте активний кроп',

    errNoKey:
      'Немає API ключа. Відкрийте Налаштування, щоб вставити ключ, або оберіть локальний режим без ШІ.',
    errInvalidKey:
      'Недійсний або обмежений API ключ (400/403). Перевірте ключ та обмеження HTTP-referrer у Google AI Studio.',
    errQuota:
      'Перевищено ліміт запитів або квоту (429). Зачекайте 30–60 с, перевірте білінг або спробуйте Nano Banana 2 Lite.',
    errModelNotFound:
      'Обрана модель недоступна для цього ключа (404). Перемкніться на Nano Banana 2.1 або Nano Banana 2 Lite у Налаштуваннях.',
    errSafety:
      'Запит відхилено фільтром безпеки. Змініть промпт або скористайтеся локальним режимом.',
    errNetwork:
      'Помилка мережі. Перевірте підключення до інтернету або блокувальник реклами.',
    errNoImage:
      'Модель не повернула зображення. Спробуйте ще раз або оберіть Nano Banana 2.1.',
    errGeneric: (msg) => `Помилка Gemini API: ${msg}`,
  },
};
