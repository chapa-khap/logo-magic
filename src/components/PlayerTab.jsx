import React, { useRef, useState, useEffect } from 'react';
import {
  UserPlus,
  Cog,
  Download,
  RotateCcw,
  Edit3,
  Play,
  Trash2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  Sparkles,
} from 'lucide-react';
import { SPORT_PROMPTS, LOCAL_PLAYER_MODES } from '../utils/prompts';

function MiniQueueTile({ item, isSelected, onSelect, onProcess, onEdit, onDownload, onRemove }) {
  const [thumb, setThumb] = useState(item.result || '');

  useEffect(() => {
    if (item.result) {
      setThumb(item.result);
      return;
    }
    if (item.file) {
      const u = URL.createObjectURL(item.file);
      setThumb(u);
      return () => URL.revokeObjectURL(u);
    }
  }, [item.result, item.file]);

  const statusDot = {
    pending: 'bg-txt-faint',
    processing: 'bg-warning animate-pulse',
    done: 'bg-success',
    error: 'bg-error',
  }[item.status] || 'bg-txt-faint';

  return (
    <div
      onClick={() => onSelect(item.id)}
      className={`group rounded-lg border bg-surface-2 overflow-hidden cursor-pointer flex flex-col transition ${
        isSelected
          ? 'border-accent ring-1 ring-accent/40'
          : item.status === 'done'
          ? 'border-accent/25 hover:border-border-hi'
          : item.status === 'error'
          ? 'border-error/40'
          : 'border-border hover:border-border-hi'
      }`}
    >
      <div className="relative aspect-square w-full checker-bg overflow-hidden flex items-center justify-center">
        {thumb && (
          <img src={thumb} alt={item.name} className="w-full h-full object-contain" />
        )}
        <span
          className={`absolute top-1.5 left-1.5 w-2.5 h-2.5 rounded-full border border-black/50 ${statusDot}`}
          title={item.errorMsg || item.status}
        />

        {/* Quick hover actions */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition bg-black/75 backdrop-blur-sm rounded p-1"
        >
          <button
            onClick={() => onProcess(item.id)}
            disabled={item.status === 'processing'}
            className="p-1 rounded text-white/80 hover:text-accent disabled:opacity-40"
            title="Обробити"
          >
            <Play size={13} />
          </button>
          <button
            onClick={() => onEdit(item)}
            disabled={item.status === 'processing'}
            className="p-1 rounded text-white/80 hover:text-accent disabled:opacity-40"
            title="Редактор"
          >
            <Edit3 size={13} />
          </button>
          {item.status === 'done' && (
            <button
              onClick={() => onDownload(item)}
              className="p-1 rounded text-accent hover:brightness-125"
              title="Завантажити PNG"
            >
              <Download size={13} />
            </button>
          )}
          <button
            onClick={() => onRemove(item.id)}
            disabled={item.status === 'processing'}
            className="p-1 rounded text-error/80 hover:text-error disabled:opacity-40"
            title="Видалити"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="px-2 py-1.5 flex items-center justify-between gap-1 bg-surface">
        <span className="text-[11px] text-txt-dim truncate" title={item.name}>
          {item.name}
        </span>
      </div>
    </div>
  );
}

export default function PlayerTab({
  items,
  selectedId,
  setSelectedId,
  playerMode,
  onPlayerModeChange,
  prompt,
  setPrompt,
  onResetPrompt,
  autoRemoveBg,
  setAutoRemoveBg,
  autoBustCrop,
  setAutoBustCrop,
  localBgTol,
  setLocalBgTol,
  onAddFiles,
  onProcessOne,
  onProcessAll,
  onEdit,
  onDownloadOne,
  onDownloadAll,
  onRemove,
}) {
  const inputRef = useRef(null);
  const [stageBg, setStageBg] = useState('checker'); // 'checker' | 'white' | 'black'
  const [showOriginal, setShowOriginal] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [stageSrc, setStageSrc] = useState('');
  const [imgDims, setImgDims] = useState(null);

  const isLocalMode = Boolean(LOCAL_PLAYER_MODES[playerMode]);
  const activeIdx = items.findIndex((i) => i.id === selectedId);
  const activeItem = activeIdx >= 0 ? items[activeIdx] : items[0] || null;

  // Keep selectedId synced when items change
  useEffect(() => {
    if (!items.length) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (!selectedId || !items.some((i) => i.id === selectedId)) {
      setSelectedId(items[items.length - 1].id);
    }
  }, [items, selectedId, setSelectedId]);

  // Reset showOriginal when switching items
  useEffect(() => {
    setShowOriginal(false);
  }, [activeItem?.id, activeItem?.result]);

  // Build full-resolution stage image URL
  useEffect(() => {
    if (!activeItem) {
      setStageSrc('');
      setImgDims(null);
      return;
    }
    if (activeItem.result && !showOriginal) {
      setStageSrc(activeItem.result);
      return;
    }
    if (activeItem.file) {
      const u = URL.createObjectURL(activeItem.file);
      setStageSrc(u);
      return () => URL.revokeObjectURL(u);
    }
    setStageSrc(activeItem.result || '');
  }, [activeItem, showOriginal]);

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-accent', 'bg-accent/5');
    if (e.dataTransfer.files?.length) {
      onAddFiles([...e.dataTransfer.files]);
    }
  };

  const hasDone = items.some((i) => i.status === 'done');
  const hasPending = items.some((i) => i.status === 'pending');

  const stageBgClass =
    stageBg === 'white'
      ? 'bg-white'
      : stageBg === 'black'
      ? 'bg-[#101113]'
      : 'checker-bg';

  return (
    <div className="space-y-4">
      {/* MAIN WORKSPACE: BIG STAGE (LEFT) + COMPACT UPLOAD & QUEUE (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_390px] gap-4 items-stretch">
        {/* LEFT: MAIN FULL-SCALE STAGE */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.currentTarget.classList.add('border-accent');
          }}
          onDragLeave={(e) => e.currentTarget.classList.remove('border-accent')}
          onDrop={handleDrop}
          className={`relative rounded-xl border border-border overflow-hidden flex items-center justify-center h-[calc(100vh-195px)] min-h-[480px] max-h-[760px] transition ${stageBgClass}`}
        >
          {activeItem && stageSrc ? (
            <>
              {/* FULL-SCALE IMAGE EDGE-TO-EDGE */}
              <img
                src={stageSrc}
                alt={activeItem.name}
                onLoad={(e) =>
                  setImgDims({
                    w: e.currentTarget.naturalWidth,
                    h: e.currentTarget.naturalHeight,
                  })
                }
                className="w-full h-full object-contain select-none"
              />

              {/* TOP-LEFT INFO BADGE */}
              <div className="absolute top-3 left-3 z-10 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/10 text-white text-xs">
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeItem.status === 'done'
                      ? 'bg-success'
                      : activeItem.status === 'processing'
                      ? 'bg-warning animate-pulse'
                      : activeItem.status === 'error'
                      ? 'bg-error'
                      : 'bg-zinc-400'
                  }`}
                />
                <span className="font-medium max-w-[200px] truncate">{activeItem.name}</span>
                {imgDims && (
                  <span className="font-mono text-[11px] text-white/60">
                    {imgDims.w}×{imgDims.h}
                  </span>
                )}
              </div>

              {/* TOP-RIGHT VIEW CONTROLS (Before/After + Stage Background) */}
              <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/10 text-white">
                {activeItem.result && activeItem.file && (
                  <button
                    onClick={() => setShowOriginal((v) => !v)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 transition mr-1 ${
                      showOriginal
                        ? 'bg-warning text-black'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                    title="Порівняти До / Після"
                  >
                    <Eye size={12} />
                    {showOriginal ? 'Оригінал' : 'Результат'}
                  </button>
                )}

                {[
                  ['checker', 'Шахівниця', 'bg-zinc-600'],
                  ['white', 'Білий фон', 'bg-white'],
                  ['black', 'Чорний фон', 'bg-black'],
                ].map(([id, lbl, cls]) => (
                  <button
                    key={id}
                    onClick={() => setStageBg(id)}
                    title={lbl}
                    className={`w-5 h-5 rounded flex items-center justify-center border ${
                      stageBg === id ? 'border-accent scale-110' : 'border-white/25 opacity-70'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-sm ${cls}`} />
                  </button>
                ))}
              </div>

              {/* PREV / NEXT ARROWS IF MULTIPLE ITEMS */}
              {items.length > 1 && (
                <>
                  <button
                    onClick={() => {
                      const prev = (activeIdx - 1 + items.length) % items.length;
                      setSelectedId(items[prev].id);
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition"
                    title="Попереднє фото"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    onClick={() => {
                      const next = (activeIdx + 1) % items.length;
                      setSelectedId(items[next].id);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition"
                    title="Наступне фото"
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}

              {/* BOTTOM FLOATING ACTION BAR */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3 py-2 rounded-xl bg-black/75 backdrop-blur-md border border-white/15 shadow-xl">
                <button
                  onClick={() => onProcessOne(activeItem.id)}
                  disabled={activeItem.status === 'processing'}
                  className="h-8 px-3.5 rounded-lg bg-accent text-[#08090a] font-display font-bold text-xs flex items-center gap-1.5 hover:brightness-110 disabled:opacity-40 transition whitespace-nowrap"
                >
                  <Sparkles size={13} />
                  {activeItem.status === 'processing'
                    ? 'Обробка…'
                    : activeItem.status === 'done'
                    ? 'Обробити ще раз'
                    : 'Обробити фото'}
                </button>

                <button
                  onClick={() => onEdit(activeItem)}
                  disabled={activeItem.status === 'processing'}
                  className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 transition whitespace-nowrap"
                >
                  <Edit3 size={13} /> Редактор
                </button>

                {activeItem.status === 'done' && (
                  <button
                    onClick={() => onDownloadOne(activeItem)}
                    className="h-8 px-3 rounded-lg bg-white/10 hover:bg-accent hover:text-[#08090a] text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
                  >
                    <Download size={13} /> PNG
                  </button>
                )}

                <button
                  onClick={() => onRemove(activeItem.id)}
                  disabled={activeItem.status === 'processing'}
                  className="h-8 w-8 rounded-lg bg-white/5 hover:bg-error/25 text-error flex items-center justify-center disabled:opacity-40 transition"
                  title="Видалити з черги"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </>
          ) : (
            /* EMPTY STAGE — CLICK OR DROP DIRECTLY TO INSERT AT MAX SCALE */
            <div
              onClick={() => inputRef.current?.click()}
              className="w-full h-full flex flex-col items-center justify-center text-center p-8 cursor-pointer hover:bg-accent/5 transition"
            >
              <div className="w-14 h-14 rounded-2xl bg-surface/90 border border-border flex items-center justify-center mb-3 text-accent">
                <UserPlus size={26} />
              </div>
              <div className="font-display font-bold text-base text-txt">
                Сцена фото гравця
              </div>
              <div className="text-xs text-txt-dim mt-1 max-w-sm">
                Клікніть сюди, перетягніть фото або натисніть{' '}
                <kbd className="px-1.5 py-0.5 bg-surface-3 border border-border-hi rounded font-mono text-[10px]">
                  Ctrl+V
                </kbd>{' '}
                — знімок одразу відкриється у повному масштабі
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: COMPACT UPLOAD TILE + SETTINGS DROPDOWN + VISIBLE QUEUE */}
        <div className="bg-surface border border-border rounded-xl p-3.5 flex flex-col gap-3 h-[calc(100vh-195px)] min-h-[480px] max-h-[760px]">
          {/* 1. COMPACT UPLOAD TILE */}
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add('border-accent', 'bg-accent/5');
            }}
            onDragLeave={(e) =>
              e.currentTarget.classList.remove('border-accent', 'bg-accent/5')
            }
            onDrop={handleDrop}
            className="border border-dashed border-border-hi rounded-lg px-3 py-2.5 bg-surface-2 hover:border-accent hover:bg-accent/5 cursor-pointer flex items-center gap-3 transition shrink-0"
          >
            <div className="w-8 h-8 rounded-md bg-surface-3 flex items-center justify-center text-accent shrink-0">
              <UserPlus size={17} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-txt truncate">
                Додати фото гравців
              </div>
              <div className="text-[11px] text-txt-faint truncate">
                Клік, перетягування або Ctrl+V
              </div>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onAddFiles([...e.target.files]);
              e.target.value = '';
            }}
          />

          {/* 2. MODE & SPORT DROPDOWN + OPTIONS */}
          <div className="p-2.5 rounded-lg bg-surface-2 border border-border space-y-2.5 shrink-0">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-txt-faint mb-1">
                Режим та категорія спорту
              </div>
              <select
                value={playerMode}
                onChange={(e) => onPlayerModeChange(e.target.value)}
                className="w-full h-8 px-2.5 bg-surface border border-border rounded text-xs font-medium text-txt focus:outline-none focus:border-accent cursor-pointer"
              >
                <optgroup label="Швидка обробка (без ШІ)">
                  {Object.entries(LOCAL_PLAYER_MODES).map(([k, cfg]) => (
                    <option key={k} value={k}>
                      {cfg.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Генерація через Gemini AI">
                  {Object.entries(SPORT_PROMPTS).map(([k, cfg]) => (
                    <option key={k} value={k}>
                      {cfg.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {isLocalMode ? (
              playerMode === 'local_bg_bust' && (
                <div className="space-y-1 pt-0.5">
                  <div className="flex justify-between text-[11px] text-txt-dim">
                    <span>Допуск видалення фону</span>
                    <span className="font-mono text-txt">{localBgTol}</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="95"
                    value={localBgTol}
                    onChange={(e) => setLocalBgTol(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              )
            ) : (
              <div className="flex flex-col gap-1.5 pt-0.5">
                <label className="flex items-center gap-2 text-[11px] text-txt-dim cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoRemoveBg}
                    onChange={(e) => setAutoRemoveBg(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>Авто-видалення фону (прозорий PNG)</span>
                </label>
                <label className="flex items-center gap-2 text-[11px] text-txt-dim cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoBustCrop}
                    onChange={(e) => setAutoBustCrop(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>Єдиний масштаб по груди (1024×1024)</span>
                </label>
              </div>
            )}

            <div className="flex gap-1.5 pt-0.5">
              <button
                onClick={onProcessAll}
                disabled={!hasPending}
                className="flex-1 h-8 px-3 rounded bg-accent text-[#08090a] font-display font-extrabold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 hover:brightness-105 disabled:opacity-35 transition"
              >
                <Cog size={14} /> Обробити всі
              </button>
              {hasDone && (
                <button
                  onClick={onDownloadAll}
                  className="h-8 px-2.5 rounded bg-surface border border-border text-xs text-txt-dim flex items-center gap-1 hover:border-accent hover:text-accent transition"
                  title="Завантажити готові одним ZIP"
                >
                  <Download size={13} /> ZIP
                </button>
              )}
            </div>
          </div>

          {/* 3. ALWAYS-VISIBLE QUEUE IN RIGHT SIDEBAR */}
          <div className="flex items-center justify-between px-0.5 shrink-0">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider text-txt-faint">
              Черга ({items.length})
            </span>
            {items.length > 0 && (
              <span className="text-[11px] text-txt-faint">
                Клік — відкрити на сцені
              </span>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
            {items.length === 0 ? (
              <div className="h-full rounded-lg border border-border/60 bg-surface-2/40 flex items-center justify-center p-4 text-center text-xs text-txt-faint">
                Черга порожня. Додані фото з’являться тут.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {items.map((item) => (
                  <MiniQueueTile
                    key={item.id}
                    item={item}
                    isSelected={activeItem?.id === item.id}
                    onSelect={setSelectedId}
                    onProcess={onProcessOne}
                    onEdit={onEdit}
                    onDownload={onDownloadOne}
                    onRemove={onRemove}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BELOW WORKSPACE: OPTIONAL COLLAPSIBLE AI PROMPT EDITOR */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <button
          onClick={() => setPromptOpen((o) => !o)}
          className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-surface-2/60 transition"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-accent">
              AI Промпт
            </span>
            <span className="text-xs text-txt-dim">
              {isLocalMode
                ? '(не використовується у швидкому режимі без ШІ — розгорніть для налаштування Gemini)'
                : `(${SPORT_PROMPTS[playerMode]?.label || 'редагується за бажанням'})`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-txt-dim">
            <span>{promptOpen ? 'Згорнути' : 'Редагувати промпт'}</span>
            {promptOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </div>
        </button>

        {promptOpen && (
          <div className="px-4 pb-4 pt-1 border-t border-border space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-txt-faint">
                Можна змінити інструкції для Gemini перед натисканням «Обробити»
              </span>
              {!isLocalMode && (
                <button
                  onClick={onResetPrompt}
                  className="text-xs text-txt-dim hover:text-accent flex items-center gap-1 transition"
                >
                  <RotateCcw size={12} /> Скинути до стандартного
                </button>
              )}
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={9}
              disabled={isLocalMode}
              className="w-full p-3 bg-surface-2 border border-border rounded-lg font-mono text-xs leading-relaxed text-txt focus:outline-none focus:border-accent disabled:opacity-50 resize-y"
            />
          </div>
        )}
      </div>
    </div>
  );
}
