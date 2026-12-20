import React, { useState, useEffect, useCallback } from 'react';
import JSZip from 'jszip';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import Header from './components/Header';
import LogoTab from './components/LogoTab';
import PortraitTab from './components/PortraitTab';
import EditorModal from './components/EditorModal';
import SettingsModal from './components/SettingsModal';
import BeforeAfterModal from './components/BeforeAfterModal';
import { DICT, getInitialLang, saveLang } from './utils/i18n';
import { getLogoPrompt, PORTRAIT_PROMPTS, LOCAL_PORTRAIT_MODES } from './utils/prompts';
import {
  getStoredModel,
  saveStoredModel,
  getStoredApiKey,
  saveStoredApiKey,
  clearStoredApiKey,
  getKeyStorageMode,
  fileToDataURL,
  fileToGeminiPayload,
  callGeminiImage,
  formatGeminiError,
} from './utils/geminiApi';
import {
  browserRemoveBgFile,
  autoTrimDataURL,
  ensureTransparentCanvas,
  loadImage,
  standardizePortrait,
  createDemoSampleFile,
} from './utils/imageProcessing';

export default function App() {
  const [lang, setLang] = useState(getInitialLang);
  const t = DICT[lang] || DICT.en;

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('cutout_studio_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [activeTab, setActiveTab] = useState('logo');
  const [model, setModel] = useState(getStoredModel);
  const [apiKey, setApiKey] = useState(getStoredApiKey);
  const [keyStorageMode, setKeyStorageMode] = useState(getKeyStorageMode);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showcaseOpen, setShowcaseOpen] = useState(false);

  // Logo queue
  const [logoItems, setLogoItems] = useState([]);
  const [logoMethod, setLogoMethod] = useState('browser');

  // Portrait queue (defaults to local No-AI mode)
  const [portraitItems, setPortraitItems] = useState([]);
  const [portraitMode, setPortraitMode] = useState('local_bg_bust');
  const [portraitPrompt, setPortraitPrompt] = useState(
    PORTRAIT_PROMPTS.headshot_clean.prompt
  );
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [autoBustCrop, setAutoBustCrop] = useState(true);
  const [localBgTol, setLocalBgTol] = useState(40);

  // Active Canvas Editor item
  const [editorTarget, setEditorTarget] = useState(null);

  // Accessible Toast Notifications
  const [toasts, setToasts] = useState([]);
  const notify = useCallback((msg, kind = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('cutout_studio_theme', theme);
    } catch {
      // ignore
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#ffffff');
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    saveLang(lang);
  }, [lang]);

  const handlePortraitModeChange = (nextMode) => {
    setPortraitMode(nextMode);
    if (PORTRAIT_PROMPTS[nextMode]) {
      setPortraitPrompt(PORTRAIT_PROMPTS[nextMode].prompt);
      setAutoRemoveBg(PORTRAIT_PROMPTS[nextMode].defaultRemoveBg);
    }
  };

  const addFilesToQueue = useCallback(
    (type, files, customToast = null) => {
      const imageFiles = files.filter(
        (f) => f.type.startsWith('image/') || f.name.toLowerCase().endsWith('.svg')
      );
      if (!imageFiles.length) return;

      const created = imageFiles.map((f) => ({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        file: f,
        status: 'pending',
        result: null,
        errorMsg: null,
      }));

      if (type === 'logo') {
        setLogoItems((prev) => [...prev, ...created]);
      } else {
        setPortraitItems((prev) => [...prev, ...created]);
      }
      notify(customToast || t.toastFilesAdded(created.length), 'ok');
    },
    [notify, t]
  );

  const handleLoadDemoSample = useCallback(
    async (kind) => {
      const targetTab = kind === 'portrait' ? 'portrait' : 'logo';
      setActiveTab(targetTab);
      const sampleFile = await createDemoSampleFile(targetTab);
      addFilesToQueue(targetTab, [sampleFile], t.toastDemoAdded);
    },
    [addFilesToQueue, t]
  );

  const renameQueueItem = useCallback((type, id, newName) => {
    const setter = type === 'logo' ? setLogoItems : setPortraitItems;
    setter((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name: newName } : item))
    );
  }, []);

  // Global Ctrl + V Clipboard Paste
  useEffect(() => {
    const onPaste = (e) => {
      if (editorTarget || settingsOpen || showcaseOpen) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const pasted = [...(e.clipboardData?.items || [])].filter((i) =>
        i.type.startsWith('image/')
      );
      if (!pasted.length) return;

      const files = pasted.map((it, idx) => {
        const blob = it.getAsFile();
        const ext = it.type.split('/')[1] || 'png';
        return new File([blob], `clipboard_${Date.now()}_${idx}.${ext}`, {
          type: it.type,
        });
      });

      addFilesToQueue(activeTab, files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [activeTab, editorTarget, settingsOpen, showcaseOpen, addFilesToQueue]);

  // Process Single Logo
  const processLogoOne = async (id) => {
    const item = logoItems.find((i) => i.id === id);
    if (!item || item.status === 'processing') return;

    if (logoMethod === 'gemini' && !apiKey) {
      setSettingsOpen(true);
      notify(t.errNoKey, 'err');
      return;
    }

    setLogoItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: 'processing', errorMsg: null } : i))
    );

    try {
      let resDataUrl;
      if (logoMethod === 'gemini') {
        const { b64, mimeType } = await fileToGeminiPayload(item.file);
        const rawB64 = await callGeminiImage({
          apiKey,
          b64,
          mimeType,
          prompt: getLogoPrompt(model),
          model,
        });
        const img = await loadImage(`data:image/png;base64,${rawB64}`);
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        // Preserves native alpha transparency from Nano Banana 3 automatically
        ensureTransparentCanvas(c, { tolerance: 38, smooth: 2 });
        resDataUrl = await autoTrimDataURL(c.toDataURL('image/png'), 'transparent', true);
      } else {
        resDataUrl = await browserRemoveBgFile(item.file);
      }

      setLogoItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'done', result: resDataUrl } : i))
      );
    } catch (err) {
      const msg = formatGeminiError(err, t);
      setLogoItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'error', errorMsg: msg } : i))
      );
      notify(msg, 'err');
    }
  };

  // Process Single Portrait
  const processPortraitOne = async (id) => {
    const item = portraitItems.find((i) => i.id === id);
    if (!item || item.status === 'processing') return;

    const localCfg = LOCAL_PORTRAIT_MODES[portraitMode];
    if (!localCfg && !apiKey) {
      setSettingsOpen(true);
      notify(t.errNoKey, 'err');
      return;
    }

    setPortraitItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: 'processing', errorMsg: null } : i))
    );

    try {
      let standardizedUrl;
      if (localCfg) {
        const sourceUrl = item.file ? await fileToDataURL(item.file) : item.result;
        standardizedUrl = await standardizePortrait(sourceUrl, {
          removeBg: localCfg.removeBg,
          autoBustCrop: localCfg.autoBustCrop,
          bgTolerance: localBgTol,
        });
      } else {
        const { b64, mimeType } = await fileToGeminiPayload(item.file);
        const rawB64 = await callGeminiImage({
          apiKey,
          b64,
          mimeType,
          prompt: portraitPrompt,
          model,
        });
        const rawUrl = `data:image/png;base64,${rawB64}`;
        standardizedUrl = await standardizePortrait(rawUrl, {
          removeBg: autoRemoveBg,
          autoBustCrop,
          bgTolerance: 38,
        });
      }

      setPortraitItems((prev) =>
        prev.map((i) =>
          i.id === id ? { ...i, status: 'done', result: standardizedUrl } : i
        )
      );
    } catch (err) {
      const msg = formatGeminiError(err, t);
      setPortraitItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'error', errorMsg: msg } : i))
      );
      notify(msg, 'err');
    }
  };

  const processAll = async (type) => {
    const list = type === 'logo' ? logoItems : portraitItems;
    const pending = list.filter((i) => i.status === 'pending');
    if (!pending.length) {
      notify(t.toastNoPending);
      return;
    }
    if (type === 'logo' && logoMethod === 'gemini' && !apiKey) {
      setSettingsOpen(true);
      notify(t.errNoKey, 'err');
      return;
    }
    if (type === 'portrait' && !LOCAL_PORTRAIT_MODES[portraitMode] && !apiKey) {
      setSettingsOpen(true);
      notify(t.errNoKey, 'err');
      return;
    }

    for (const item of pending) {
      if (type === 'logo') await processLogoOne(item.id);
      else await processPortraitOne(item.id);
    }
  };

  const downloadItem = (item) => {
    if (!item?.result) return;
    const baseName = item.name.replace(/\.[^.]+$/, '').trim() || 'cutout';
    const a = document.createElement('a');
    a.href = item.result;
    a.download = `${baseName}.png`;
    a.click();
  };

  const downloadZip = async (type) => {
    const list = (type === 'logo' ? logoItems : portraitItems).filter(
      (i) => i.status === 'done' && i.result
    );
    if (!list.length) return;
    const zip = new JSZip();
    const folderName = type === 'logo' ? 'logos_cutout' : 'portraits_cutout';
    const folder = zip.folder(folderName);
    const usedNames = new Map();

    list.forEach((it) => {
      const b64 = it.result.split(',')[1];
      const base = it.name.replace(/\.[^.]+$/, '').trim() || 'cutout';
      const count = usedNames.get(base) || 0;
      usedNames.set(base, count + 1);
      const finalFileName = count === 0 ? `${base}.png` : `${base}_${count + 1}.png`;
      folder.file(finalFileName, b64, { base64: true });
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${folderName}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify(t.toastZipReady(list.length), 'ok');
  };

  return (
    <div id="top" className="h-screen overflow-hidden flex flex-col bg-bg text-txt font-sans">
      <Header
        t={t}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'uk' : 'en'))}
        theme={theme}
        onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        logoCount={logoItems.length}
        portraitCount={portraitItems.length}
        model={model}
        hasKey={Boolean(apiKey)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenShowcase={() => setShowcaseOpen(true)}
      />

      <main className="flex-1 min-h-0 px-6 py-5 max-w-[1680px] w-full mx-auto flex flex-col overflow-hidden">
        {activeTab === 'logo' ? (
          <LogoTab
            t={t}
            items={logoItems}
            logoMethod={logoMethod}
            setLogoMethod={setLogoMethod}
            onAddFiles={(files) => addFilesToQueue('logo', files)}
            onLoadDemo={() => handleLoadDemoSample('logo')}
            onOpenShowcase={() => setShowcaseOpen(true)}
            onProcessOne={processLogoOne}
            onProcessAll={() => processAll('logo')}
            onEdit={(item) => setEditorTarget({ type: 'logo', item })}
            onRename={(id, newName) => renameQueueItem('logo', id, newName)}
            onDownloadOne={downloadItem}
            onDownloadAll={() => downloadZip('logo')}
            onRemove={(id) => setLogoItems((prev) => prev.filter((i) => i.id !== id))}
            onClearDone={() =>
              setLogoItems((prev) => prev.filter((i) => i.status !== 'done'))
            }
            onClearAll={() => setLogoItems([])}
          />
        ) : (
          <PortraitTab
            t={t}
            lang={lang}
            items={portraitItems}
            portraitMode={portraitMode}
            onPortraitModeChange={handlePortraitModeChange}
            prompt={portraitPrompt}
            setPrompt={setPortraitPrompt}
            onResetPrompt={() => {
              if (PORTRAIT_PROMPTS[portraitMode]) {
                setPortraitPrompt(PORTRAIT_PROMPTS[portraitMode].prompt);
                notify(t.toastPromptReset);
              }
            }}
            autoRemoveBg={autoRemoveBg}
            setAutoRemoveBg={setAutoRemoveBg}
            autoBustCrop={autoBustCrop}
            setAutoBustCrop={setAutoBustCrop}
            localBgTol={localBgTol}
            setLocalBgTol={setLocalBgTol}
            onAddFiles={(files) => addFilesToQueue('portrait', files)}
            onLoadDemo={() => handleLoadDemoSample('portrait')}
            onOpenShowcase={() => setShowcaseOpen(true)}
            onProcessOne={processPortraitOne}
            onProcessAll={() => processAll('portrait')}
            onEdit={(item) => setEditorTarget({ type: 'portrait', item })}
            onRename={(id, newName) => renameQueueItem('portrait', id, newName)}
            onDownloadOne={downloadItem}
            onDownloadAll={() => downloadZip('portrait')}
            onRemove={(id) =>
              setPortraitItems((prev) => prev.filter((i) => i.id !== id))
            }
            onClearDone={() =>
              setPortraitItems((prev) => prev.filter((i) => i.status !== 'done'))
            }
            onClearAll={() => setPortraitItems([])}
          />
        )}
      </main>

      {/* CANVAS EDITOR MODAL */}
      {editorTarget && (
        <EditorModal
          t={t}
          item={editorTarget.item}
          type={editorTarget.type}
          notify={notify}
          onClose={() => setEditorTarget(null)}
          onSave={(newDataUrl, newName) => {
            const setter =
              editorTarget.type === 'logo' ? setLogoItems : setPortraitItems;
            setter((prev) =>
              prev.map((i) =>
                i.id === editorTarget.item.id
                  ? { ...i, result: newDataUrl, name: newName, status: 'done', errorMsg: null }
                  : i
              )
            );
            setEditorTarget(null);
            notify(t.toastSaved, 'ok');
          }}
        />
      )}

      {/* MODEL & API KEY SETTINGS MODAL */}
      {settingsOpen && (
        <SettingsModal
          t={t}
          lang={lang}
          currentModel={model}
          currentKey={apiKey}
          currentStorageMode={keyStorageMode}
          onClose={() => setSettingsOpen(false)}
          onSave={({ model: nextModel, apiKey: nextKey, storageMode }) => {
            setModel(nextModel);
            saveStoredModel(nextModel);
            const savedKey = saveStoredApiKey(nextKey, storageMode);
            setApiKey(savedKey);
            setKeyStorageMode(storageMode);
            setSettingsOpen(false);
            notify(t.toastSettingsSaved, 'ok');
          }}
          onClearKey={() => {
            clearStoredApiKey();
            setApiKey('');
            notify(t.toastKeyCleared);
          }}
        />
      )}

      {/* INTERACTIVE BEFORE / AFTER SHOWCASE MODAL */}
      {showcaseOpen && (
        <BeforeAfterModal
          t={t}
          initialCase={activeTab}
          onClose={() => setShowcaseOpen(false)}
          onLoadSample={handleLoadDemoSample}
        />
      )}

      {/* ACCESSIBLE TOAST NOTIFICATIONS */}
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((toast) => {
          const isOk = toast.kind === 'ok';
          const isErr = toast.kind === 'err';
          const ToastIcon = isOk ? CheckCircle2 : isErr ? AlertCircle : Info;
          return (
            <div
              key={toast.id}
              className={`px-4 py-3 rounded-control bg-surface border text-[13px] shadow-2xl max-w-sm flex items-start gap-2.5 animate-panel-in ${
                isOk
                  ? 'border-success/50 text-txt-strong'
                  : isErr
                  ? 'border-error/60 text-txt-strong'
                  : 'border-border-hi text-txt'
              }`}
            >
              <ToastIcon
                size={16}
                aria-hidden="true"
                className={`shrink-0 mt-0.5 ${
                  isOk ? 'text-success' : isErr ? 'text-error' : 'text-txt-dim'
                }`}
              />
              <span className="leading-snug">{toast.msg}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
