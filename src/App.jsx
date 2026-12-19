import React, { useState, useEffect, useCallback } from 'react';
import JSZip from 'jszip';
import { Shield, User, Users } from 'lucide-react';
import Header from './components/Header';
import LogoTab from './components/LogoTab';
import PlayerTab from './components/PlayerTab';
import MatchupTab from './components/MatchupTab';
import EditorModal from './components/EditorModal';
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
  const [activeTab, setActiveTab] = useState('player'); // Open right into Player / Logo easily
  const [model, setModel] = useState('gemini-2.5-flash-image');

  const [apiKey, setApiKey] = useState(getStoredApiKey());
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyInput, setKeyInput] = useState(getStoredApiKey());

  // Logo queue
  const [logoItems, setLogoItems] = useState([]);
  const [logoMethod, setLogoMethod] = useState('browser');

  // Player queue & Stage selection
  const [playerItems, setPlayerItems] = useState([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);
  const [playerMode, setPlayerMode] = useState('football');
  const [playerPrompt, setPlayerPrompt] = useState(SPORT_PROMPTS.football.prompt);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [autoBustCrop, setAutoBustCrop] = useState(true);
  const [localBgTol, setLocalBgTol] = useState(40);

  // Matchup slots
  const [leftMatchup, setLeftMatchup] = useState(null);
  const [rightMatchup, setRightMatchup] = useState(null);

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
        // Immediately focus the newly uploaded photo on the big Stage!
        setSelectedPlayerId(created[created.length - 1].id);
      }
      notify(`Додано файлів: ${created.length}`, 'ok');
    },
    [notify]
  );

  const loadMatchupFile = useCallback((side, file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (side === 'left') setLeftMatchup(e.target.result);
      else setRightMatchup(e.target.result);
    };
    reader.readAsDataURL(file);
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

      if (activeTab === 'matchup') {
        const targetSide = !leftMatchup ? 'left' : !rightMatchup ? 'right' : 'left';
        loadMatchupFile(targetSide, files[0]);
        notify(`Вставлено → ${targetSide === 'left' ? 'Гравець 1' : 'Гравець 2'}`, 'ok');
      } else {
        addFilesToQueue(activeTab, files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    activeTab,
    editorTarget,
    keyModalOpen,
    leftMatchup,
    rightMatchup,
    addFilesToQueue,
    loadMatchupFile,
    notify,
  ]);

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

  // Process Single Player (Supports both NO-AI Local Modes AND Gemini AI Modes!)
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
        // FAST LOCAL MODE WITHOUT AI: Center player, remove BG (optional), tight bust crop!
        const sourceUrl = item.file ? await fileToDataURL(item.file) : item.result;
        standardizedUrl = await standardizePlayerPortrait(sourceUrl, {
          removeBg: localCfg.removeBg,
          autoBustCrop: localCfg.autoBustCrop,
          bgTolerance: localBgTol,
        });
      } else {
        // GEMINI AI MODE + Post-standardization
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
      setSelectedPlayerId(id);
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
    const a = document.createElement('a');
    a.href = item.result;
    a.download = `${item.name.replace(/\.[^.]+$/, '')}_processed.png`;
    a.click();
  };

  const downloadZip = async (type) => {
    const list = (type === 'logo' ? logoItems : playerItems).filter(
      (i) => i.status === 'done' && i.result
    );
    if (!list.length) return;
    const zip = new JSZip();
    const folder = zip.folder(`${type}s_processed`);
    list.forEach((it) => {
      const b64 = it.result.split(',')[1];
      folder.file(`${it.name.replace(/\.[^.]+$/, '')}_processed.png`, b64, { base64: true });
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${type}s_processed.zip`;
    a.click();
    notify(`Завантажено ZIP (${list.length} файлів)`, 'ok');
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-txt">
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

      {/* TABS */}
      <div className="px-5 lg:px-7 bg-surface border-b border-border flex items-center gap-1 overflow-x-auto">
        {[
          { id: 'logo', label: 'Логотип', Icon: Shield, count: logoItems.length },
          { id: 'player', label: 'Фото гравця', Icon: User, count: playerItems.length },
          {
            id: 'matchup',
            label: 'Пара гравців',
            Icon: Users,
            count: (leftMatchup ? 1 : 0) + (rightMatchup ? 1 : 0),
          },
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
              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-surface-3 text-txt-dim">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* MAIN CONTENT */}
      <main className="flex-1 p-4 lg:px-6 lg:py-5 max-w-[1640px] w-full mx-auto">
        {activeTab === 'logo' && (
          <LogoTab
            items={logoItems}
            logoMethod={logoMethod}
            setLogoMethod={setLogoMethod}
            onAddFiles={(files) => addFilesToQueue('logo', files)}
            onProcessOne={processLogoOne}
            onProcessAll={() => processAll('logo')}
            onEdit={(item) => setEditorTarget({ type: 'logo', item })}
            onDownloadOne={downloadItem}
            onDownloadAll={() => downloadZip('logo')}
            onRemove={(id) => setLogoItems((prev) => prev.filter((i) => i.id !== id))}
          />
        )}

        {activeTab === 'player' && (
          <PlayerTab
            items={playerItems}
            selectedId={selectedPlayerId}
            setSelectedId={setSelectedPlayerId}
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
            onDownloadOne={downloadItem}
            onDownloadAll={() => downloadZip('player')}
            onRemove={(id) => setPlayerItems((prev) => prev.filter((i) => i.id !== id))}
          />
        )}

        {activeTab === 'matchup' && (
          <MatchupTab
            leftSlot={leftMatchup}
            rightSlot={rightMatchup}
            onLoadFile={loadMatchupFile}
            onClearSlot={(side) =>
              side === 'left' ? setLeftMatchup(null) : setRightMatchup(null)
            }
            onOpenResultInEditor={(dataURL) => {
              const newItem = {
                id: `matchup_${Date.now()}`,
                name: 'matchup.png',
                file: null,
                status: 'done',
                result: dataURL,
              };
              setLogoItems((prev) => [newItem, ...prev]);
              setActiveTab('logo');
              setEditorTarget({ type: 'logo', item: newItem });
            }}
            notify={notify}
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
            notify('Зміни збережено ✓', 'ok');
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
            <h2 className="font-display text-base font-extrabold mb-1.5">Gemini API ключ</h2>
            <p className="text-xs text-txt-dim mb-4 leading-relaxed">
              Потрібен для режимів Gemini AI. Для локальної обрізки та видалення фону «Без ШІ» ключ не обов’язковий.
            </p>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIza..."
              className="w-full h-10 px-3 bg-surface-2 border border-border rounded font-mono text-xs text-txt mb-4 focus:outline-none focus:border-accent"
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
