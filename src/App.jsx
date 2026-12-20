import React, { useState, useEffect, useCallback } from 'react';
import JSZip from 'jszip';
import { Shield, User } from 'lucide-react';
import Header from './components/Header';
import LogoTab from './components/LogoTab';
import PlayerTab from './components/PlayerTab';
import EditorModal from './components/EditorModal';
import InfoTooltip from './components/InfoTooltip';
import { LOGO_PROMPT, SPORT_PROMPTS, LOCAL_PLAYER_MODES } from './utils/prompts';
import {
  getStoredApiKey,
  saveStoredApiKey,
  fileToB64,
  fileToDataURL,
  callGeminiImage,
} from './utils/geminiApi';
import {
  browserRemoveBgFile,
  autoTrimDataURL,
  floodFillRemoveBgCanvas,
  loadImage,
  standardizePlayerPortrait,
} from './utils/imageProcessing';

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [activeTab, setActiveTab] = useState('logo');
  const [model, setModel] = useState('gemini-2.5-flash-image');

  const [apiKey, setApiKey] = useState(getStoredApiKey());
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyInput, setKeyInput] = useState(getStoredApiKey());

  // Logo queue
  const [logoItems, setLogoItems] = useState([]);
  const [logoMethod, setLogoMethod] = useState('browser');

  // Player queue (defaults to No-AI mode)
  const [playerItems, setPlayerItems] = useState([]);
  const [playerMode, setPlayerMode] = useState('local_bg_bust');
  const [playerPrompt, setPlayerPrompt] = useState(SPORT_PROMPTS.football.prompt);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [autoBustCrop, setAutoBustCrop] = useState(true);
  const [localBgTol, setLocalBgTol] = useState(40);

  // Editor target
  const [editorTarget, setEditorTarget] = useState(null);

  // Toasts
  const [toasts, setToasts] = useState([]);
  const notify = useCallback((msg, kind = '') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handlePlayerModeChange = (newMode) => {
    setPlayerMode(newMode);
    if (SPORT_PROMPTS[newMode]) {
      setPlayerPrompt(SPORT_PROMPTS[newMode].prompt);
    }
  };

  const addFilesToQueue = useCallback(
    (type, files) => {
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
        setPlayerItems((prev) => [...prev, ...created]);
      }
      notify(`Додано файлів: ${created.length}`, 'ok');
    },
    [notify]
  );

  const renameQueueItem = useCallback((type, id, newName) => {
    const setter = type === 'logo' ? setLogoItems : setPlayerItems;
    setter((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name: newName } : item))
    );
  }, []);

  // Global Ctrl+V Paste
  useEffect(() => {
    const onPaste = (e) => {
      if (editorTarget || keyModalOpen) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const items = [...(e.clipboardData?.items || [])].filter((i) =>
        i.type.startsWith('image/')
      );
      if (!items.length) return;

      const files = items.map((it, idx) => {
        const blob = it.getAsFile();
        const ext = it.type.split('/')[1] || 'png';
        return new File([blob], `paste_${Date.now()}_${idx}.${ext}`, { type: it.type });
      });

      addFilesToQueue(activeTab, files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [activeTab, editorTarget, keyModalOpen, addFilesToQueue]);

  // Process Single Logo
  const processLogoOne = async (id) => {
    const item = logoItems.find((i) => i.id === id);
    if (!item || item.status === 'processing') return;

    if (logoMethod === 'gemini' && !apiKey) {
      setKeyModalOpen(true);
      notify('Введіть API ключ Gemini', 'err');
      return;
    }

    setLogoItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: 'processing', errorMsg: null } : i))
    );
    try {
      let resDataUrl;
      if (logoMethod === 'gemini') {
        const b64 = await fileToB64(item.file);
        const rawB64 = await callGeminiImage({
          apiKey,
          b64,
          mimeType: item.file.type,
          prompt: LOGO_PROMPT,
          model,
        });
        const img = await loadImage(`data:image/png;base64,${rawB64}`);
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        floodFillRemoveBgCanvas(c, { tolerance: 38, smooth: 2 });
        resDataUrl = await autoTrimDataURL(c.toDataURL('image/png'), 'transparent', true);
      } else {
        resDataUrl = await browserRemoveBgFile(item.file);
      }
      setLogoItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'done', result: resDataUrl } : i))
      );
    } catch (err) {
      setLogoItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'error', errorMsg: err.message } : i))
      );
      notify(`Помилка: ${err.message}`, 'err');
    }
  };

  // Process Single Player (Local No-AI Modes & Gemini AI Modes)
  const processPlayerOne = async (id) => {
    const item = playerItems.find((i) => i.id === id);
    if (!item || item.status === 'processing') return;

    const localCfg = LOCAL_PLAYER_MODES[playerMode];
    if (!localCfg && !apiKey) {
      setKeyModalOpen(true);
      notify('Для обробки через Gemini введіть API ключ (або оберіть режим «Без ШІ»)', 'err');
      return;
    }

    setPlayerItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: 'processing', errorMsg: null } : i))
    );

    try {
      let standardizedUrl;

      if (localCfg) {
        const sourceUrl = item.file ? await fileToDataURL(item.file) : item.result;
        standardizedUrl = await standardizePlayerPortrait(sourceUrl, {
          removeBg: localCfg.removeBg,
          autoBustCrop: localCfg.autoBustCrop,
          bgTolerance: localBgTol,
        });
      } else {
        const b64 = await fileToB64(item.file);
        const rawB64 = await callGeminiImage({
          apiKey,
          b64,
          mimeType: item.file.type,
          prompt: playerPrompt,
          model,
        });
        const rawUrl = `data:image/png;base64,${rawB64}`;
        standardizedUrl = await standardizePlayerPortrait(rawUrl, {
          removeBg: autoRemoveBg,
          autoBustCrop: autoBustCrop,
          bgTolerance: 38,
        });
      }

      setPlayerItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'done', result: standardizedUrl } : i))
      );
    } catch (err) {
      setPlayerItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, status: 'error', errorMsg: err.message } : i))
      );
      notify(`Помилка: ${err.message}`, 'err');
    }
  };

  const processAll = async (type) => {
    const list = type === 'logo' ? logoItems : playerItems;
    const pending = list.filter((i) => i.status === 'pending');
    if (!pending.length) {
      notify('Немає файлів в очікуванні');
      return;
    }
    for (const item of pending) {
      if (type === 'logo') await processLogoOne(item.id);
      else await processPlayerOne(item.id);
    }
  };

  const downloadItem = (item) => {
    if (!item?.result) return;
    const baseName = item.name.replace(/\.[^.]+$/, '').trim() || 'image';
    const a = document.createElement('a');
    a.href = item.result;
    a.download = `${baseName}.png`;
    a.click();
  };

  const downloadZip = async (type) => {
    const list = (type === 'logo' ? logoItems : playerItems).filter(
      (i) => i.status === 'done' && i.result
    );
    if (!list.length) return;
    const zip = new JSZip();
    const folder = zip.folder(`${type}s_processed`);
    const usedNames = new Map();

    list.forEach((it) => {
      const b64 = it.result.split(',')[1];
      const base = it.name.replace(/\.[^.]+$/, '').trim() || 'image';
      const count = usedNames.get(base) || 0;
      usedNames.set(base, count + 1);
      const finalFileName = count === 0 ? `${base}.png` : `${base}_${count + 1}.png`;
      folder.file(finalFileName, b64, { base64: true });
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${type}s_processed.zip`;
    a.click();
    notify(`Завантажено ZIP (${list.length} файлів)`, 'ok');
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-bg text-txt font-sans">
      <Header
        theme={theme}
        toggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        model={model}
        setModel={setModel}
        hasKey={!!apiKey}
        onOpenKeyModal={() => {
          setKeyInput(apiKey);
          setKeyModalOpen(true);
        }}
      />

      {/* TABS (ONLY LOGO & PLAYER) */}
      <div className="shrink-0 px-5 lg:px-7 bg-surface border-b border-border flex items-center gap-1 overflow-x-auto">
        {[
          { id: 'logo', label: 'Логотип', Icon: Shield, count: logoItems.length },
          { id: 'player', label: 'Фото гравця', Icon: User, count: playerItems.length },
        ].map(({ id, label, Icon, count }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`px-4 py-3 font-display text-xs font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 whitespace-nowrap transition ${
              activeTab === id
                ? 'border-accent text-accent'
                : 'border-transparent text-txt-faint hover:text-txt-dim'
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
            {count > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-semibold tabular-nums rounded bg-surface-3 text-txt-dim">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* MAIN CONTENT — FIXED VIEWPORT ON DESKTOP SO ONLY QUEUE TILES SCROLL */}
      <main className="flex-1 min-h-0 p-4 lg:px-6 lg:py-4 max-w-[1680px] w-full mx-auto flex flex-col lg:overflow-hidden">
        {activeTab === 'logo' && (
          <LogoTab
            items={logoItems}
            logoMethod={logoMethod}
            setLogoMethod={setLogoMethod}
            onAddFiles={(files) => addFilesToQueue('logo', files)}
            onProcessOne={processLogoOne}
            onProcessAll={() => processAll('logo')}
            onEdit={(item) => setEditorTarget({ type: 'logo', item })}
            onRename={(id, newName) => renameQueueItem('logo', id, newName)}
            onDownloadOne={downloadItem}
            onDownloadAll={() => downloadZip('logo')}
            onRemove={(id) => setLogoItems((prev) => prev.filter((i) => i.id !== id))}
          />
        )}

        {activeTab === 'player' && (
          <PlayerTab
            items={playerItems}
            playerMode={playerMode}
            onPlayerModeChange={handlePlayerModeChange}
            prompt={playerPrompt}
            setPrompt={setPlayerPrompt}
            onResetPrompt={() => {
              if (SPORT_PROMPTS[playerMode]) {
                setPlayerPrompt(SPORT_PROMPTS[playerMode].prompt);
                notify('Промпт скинуто до стандартного');
              }
            }}
            autoRemoveBg={autoRemoveBg}
            setAutoRemoveBg={setAutoRemoveBg}
            autoBustCrop={autoBustCrop}
            setAutoBustCrop={setAutoBustCrop}
            localBgTol={localBgTol}
            setLocalBgTol={setLocalBgTol}
            onAddFiles={(files) => addFilesToQueue('player', files)}
            onProcessOne={processPlayerOne}
            onProcessAll={() => processAll('player')}
            onEdit={(item) => setEditorTarget({ type: 'player', item })}
            onRename={(id, newName) => renameQueueItem('player', id, newName)}
            onDownloadOne={downloadItem}
            onDownloadAll={() => downloadZip('player')}
            onRemove={(id) => setPlayerItems((prev) => prev.filter((i) => i.id !== id))}
          />
        )}
      </main>

      {/* EDITOR MODAL */}
      {editorTarget && (
        <EditorModal
          item={editorTarget.item}
          type={editorTarget.type}
          notify={notify}
          onClose={() => setEditorTarget(null)}
          onSave={(newDataUrl, newName) => {
            const setter = editorTarget.type === 'logo' ? setLogoItems : setPlayerItems;
            setter((prev) =>
              prev.map((i) =>
                i.id === editorTarget.item.id
                  ? { ...i, result: newDataUrl, name: newName, status: 'done' }
                  : i
              )
            );
            setEditorTarget(null);
            notify('Зміни збережено', 'ok');
          }}
        />
      )}

      {/* API KEY MODAL */}
      {keyModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setKeyModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="bg-surface border border-border rounded-xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-extrabold">Gemini API ключ</h2>
              <InfoTooltip text="API ключ потрібен для режимів Gemini AI. Для локальної обробки логотипів «Браузер» та фото гравців «Без ШІ» ключ не потрібен." />
            </div>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIza..."
              className="w-full h-10 px-3 bg-surface-2 border border-border rounded text-xs font-sans text-txt mb-4 focus:outline-none focus:border-accent"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setKeyModalOpen(false)}
                className="h-9 px-4 rounded border border-border text-xs text-txt-dim hover:text-txt transition"
              >
                Скасувати
              </button>
              <button
                onClick={() => {
                  saveStoredApiKey(keyInput);
                  setApiKey(keyInput.trim());
                  setKeyModalOpen(false);
                  notify('API ключ збережено', 'ok');
                }}
                className="h-9 px-5 rounded bg-accent text-[#08090a] font-display font-bold text-xs hover:brightness-110 transition"
              >
                Зберегти ключ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOASTS */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-3.5 py-2.5 rounded-lg bg-surface border text-xs shadow-lg max-w-xs ${
              t.kind === 'ok'
                ? 'border-success text-success'
                : t.kind === 'err'
                ? 'border-error text-error'
                : 'border-border text-txt-dim'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
