import React, { useRef, useState } from 'react';
import {
  UserPlus,
  Cog,
  Download,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import QueueCard from './QueueCard';
import InfoTooltip from './InfoTooltip';
import { SPORT_PROMPTS, LOCAL_PLAYER_MODES } from '../utils/prompts';

export default function PlayerTab({
  items,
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
  onRename,
  onDownloadOne,
  onDownloadAll,
  onRemove,
}) {
  const inputRef = useRef(null);
  const [promptOpen, setPromptOpen] = useState(false);

  const isLocalMode = Boolean(LOCAL_PLAYER_MODES[playerMode]);
  const hasDone = items.some((i) => i.status === 'done');
  const hasPending = items.some((i) => i.status === 'pending');

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-accent', 'bg-accent/5');
    if (e.dataTransfer.files?.length) {
      onAddFiles([...e.dataTransfer.files]);
    }
  };

  const countLabel =
    items.length === 1
      ? 'файл'
      : items.length > 1 && items.length < 5
      ? 'файли'
      : 'файлів';

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[330px_1fr] xl:grid-cols-[350px_1fr] gap-4 lg:h-full">
      {/* LEFT COLUMN: ADAPTIVE UPLOAD TOP + PLAYER SETTINGS PINNED TO BOTTOM */}
      <div className="flex flex-col gap-4 lg:h-full min-h-0 lg:overflow-y-auto pr-0.5">
        {/* UPLOAD CARD (adapts to window height with enforced minimum height) */}
        <div className="bg-surface border border-border rounded-xl p-4 flex-1 min-h-[210px] flex flex-col">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-3">
            <span className="font-display text-[11px] font-bold tracking-widest uppercase text-accent">
              Завантажити фото гравців
            </span>
            <InfoTooltip text="Підтримуються формати PNG, JPG, WEBP (можна вибрати кілька фото одночасно). Швидка вставка з буфера обміну — Ctrl+V." />
          </div>

          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add('border-accent', 'bg-accent/5');
            }}
            onDragLeave={(e) => {
              e.currentTarget.classList.remove('border-accent', 'bg-accent/5');
            }}
            onDrop={handleDrop}
            className="flex-1 min-h-[104px] border-2 border-dashed border-border rounded-lg p-4 text-center cursor-pointer bg-surface-2 hover:border-accent hover:bg-accent/5 transition flex flex-col items-center justify-center"
          >
            <UserPlus className="mb-2 text-txt-dim opacity-75" size={26} />
            <div className="text-xs text-txt-dim">
              <strong className="text-accent">Клікніть для вибору</strong> або перетягніть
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

          <button
            onClick={onProcessAll}
            disabled={!hasPending}
            className="shrink-0 w-full mt-3.5 h-10 rounded-lg bg-accent text-[#08090a] font-display font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(0,231,138,0.2)] hover:brightness-105 disabled:opacity-40 disabled:shadow-none transition"
          >
            <Cog size={15} /> Обробити всі в черзі
          </button>
        </div>

        {/* SETTINGS CARD (PINNED TO THE BOTTOM EDGE OF LEFT COLUMN) */}
        <div className="shrink-0 mt-auto bg-surface border border-border rounded-xl p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[11px] font-bold tracking-widest uppercase text-accent">
              Налаштування фото гравця
            </span>
            <InfoTooltip text="Режими «Без ШІ» миттєво у браузері видаляють фон та центрують портрет по груди (1024×1024). Режими Gemini AI генерують студійний портрет під обраний вид спорту." />
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-txt-faint mb-1.5">
              Режим та категорія спорту
            </div>
            <select
              value={playerMode}
              onChange={(e) => onPlayerModeChange(e.target.value)}
              className="w-full h-9 px-2.5 bg-surface-2 border border-border rounded-lg text-xs font-medium text-txt focus:outline-none focus:border-accent cursor-pointer"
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
                <div className="flex justify-between text-xs text-txt-dim">
                  <span>Допуск видалення фону</span>
                  <span className="font-semibold tabular-nums text-txt">{localBgTol}</span>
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
            <div className="space-y-2.5 pt-0.5">
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-xs text-txt-dim cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoRemoveBg}
                    onChange={(e) => setAutoRemoveBg(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>Авто-видалення фону (PNG)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-txt-dim cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoBustCrop}
                    onChange={(e) => setAutoBustCrop(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>Єдиний масштаб по груди (1:1)</span>
                </label>
              </div>

              {/* COLLAPSIBLE AI PROMPT INSIDE SETTINGS */}
              <div className="pt-1 border-t border-border">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setPromptOpen((o) => !o)}
                    className="py-1 flex items-center gap-1.5 text-xs font-semibold text-txt-dim hover:text-accent transition"
                  >
                    {promptOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    <span>{promptOpen ? 'Згорнути AI промпт' : 'Редагувати AI промпт'}</span>
                  </button>
                  <InfoTooltip text="Системні інструкції для Gemini AI під обраний спорт. За потреби змініть текст перед запуском обробки." />
                </div>

                {promptOpen && (
                  <div className="mt-2 space-y-2">
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      rows={6}
                      className="w-full max-h-[220px] p-2.5 bg-surface-2 border border-border rounded-lg font-sans text-xs leading-relaxed text-txt focus:outline-none focus:border-accent resize-y"
                    />
                    <button
                      type="button"
                      onClick={onResetPrompt}
                      className="text-[11px] text-txt-dim hover:text-accent flex items-center gap-1 transition"
                    >
                      <RotateCcw size={11} /> Скинути до стандартного
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: FIXED PANEL WHERE ONLY TILES SCROLL */}
      <div className="bg-surface border border-border rounded-xl p-4 lg:h-full min-h-[360px] lg:min-h-0 flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-3 mb-3">
          <div className="font-display text-xs font-bold tracking-wider uppercase text-txt-faint tabular-nums">
            Черга — {items.length} {countLabel}
          </div>
          {hasDone && (
            <button
              onClick={onDownloadAll}
              className="h-8 px-3.5 rounded-lg bg-surface-2 border border-border text-xs font-medium text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent transition"
            >
              <Download size={14} /> Завантажити всі ZIP
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="h-full min-h-[240px] rounded-lg border border-dashed border-border bg-surface-2/40 flex items-center justify-center p-4 text-center text-xs text-txt-faint">
              Черга порожня
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2.5 content-start">
              {items.map((item) => (
                <QueueCard
                  key={item.id}
                  item={item}
                  onProcess={onProcessOne}
                  onEdit={onEdit}
                  onRename={onRename}
                  onDownload={onDownloadOne}
                  onRemove={onRemove}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
