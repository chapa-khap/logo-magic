import React, { useRef } from 'react';
import { UserPlus, Cog, Download, RotateCcw } from 'lucide-react';
import { SPORT_PROMPTS } from '../utils/prompts';
import QueueCard from './QueueCard';

export default function PlayerTab({
  items,
  sport,
  onSportChange,
  prompt,
  setPrompt,
  onResetPrompt,
  autoRemoveBg,
  setAutoRemoveBg,
  autoBustCrop,
  setAutoBustCrop,
  onAddFiles,
  onProcessOne,
  onProcessAll,
  onEdit,
  onDownloadOne,
  onDownloadAll,
  onRemove,
  onSendToMatchup,
}) {
  const inputRef = useRef(null);

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-accent', 'bg-accent/5');
    if (e.dataTransfer.files?.length) {
      onAddFiles([...e.dataTransfer.files]);
    }
  };

  const hasDone = items.some((i) => i.status === 'done');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-4 items-start">
        {/* UPLOAD CARD */}
        <div className="bg-surface border border-border rounded-lg p-5">
          <div className="text-[11px] font-bold tracking-widest uppercase text-accent mb-3.5">
            Завантажити фото гравців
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
            className="border-2 border-dashed border-border rounded-lg py-10 px-5 text-center cursor-pointer bg-surface-2 hover:border-accent hover:bg-accent/5 transition"
          >
            <UserPlus className="mx-auto mb-2.5 text-txt-dim opacity-70" size={32} />
            <div className="text-sm text-txt-dim">
              <strong className="text-accent">Клікніть для вибору</strong> або перетягніть фото
            </div>
            <div className="text-xs text-txt-faint mt-1">
              Gemini AI + авто-видалення фону + єдиний масштаб по груди (1024×1024) ·{' '}
              <kbd className="px-1.5 py-0.5 bg-surface-3 border border-border-hi rounded font-mono text-[10px]">
                Ctrl+V
              </kbd>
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

          {/* Post-processing standardization toggles */}
          <div className="mt-4 p-3 rounded-lg bg-surface-2 border border-border flex flex-wrap gap-4 items-center">
            <label className="flex items-center gap-2 text-xs text-txt cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoRemoveBg}
                onChange={(e) => setAutoRemoveBg(e.target.checked)}
                className="accent-accent"
              />
              <span>Авто-видалення білого фону (прозорий PNG)</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-txt cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoBustCrop}
                onChange={(e) => setAutoBustCrop(e.target.checked)}
                className="accent-accent"
              />
              <span>Єдиний масштаб по груди (відрізати зайвий торс)</span>
            </label>
          </div>

          <button
            onClick={onProcessAll}
            disabled={!items.some((i) => i.status === 'pending')}
            className="w-full mt-3.5 h-10 rounded bg-accent text-[#08090a] font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(0,231,138,0.2)] hover:brightness-105 disabled:opacity-40 disabled:shadow-none transition"
          >
            <Cog size={16} /> Обробити всі в черзі
          </button>
        </div>

        {/* SPORT PRESETS & PROMPT CARD */}
        <div className="bg-surface border border-border rounded-lg p-5 space-y-3.5">
          <div className="text-[11px] font-bold tracking-widest uppercase text-accent">
            Налаштування спорту та AI
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-txt-faint mb-1.5">
              Вид спорту
            </div>
            <select
              value={sport}
              onChange={(e) => onSportChange(e.target.value)}
              className="w-full h-9 px-3 bg-surface-2 border border-border rounded text-xs text-txt focus:outline-none focus:border-accent cursor-pointer"
            >
              {Object.entries(SPORT_PROMPTS).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-txt-faint">
                AI Промпт (редагується)
              </span>
              <button
                onClick={onResetPrompt}
                className="text-[11px] text-txt-dim hover:text-accent flex items-center gap-1 transition"
                title="Повернути стандартний промпт для вибраного спорту"
              >
                <RotateCcw size={11} /> Скинути
              </button>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={8}
              className="w-full p-2.5 bg-surface-2 border border-border rounded font-mono text-[11px] leading-relaxed text-txt focus:outline-none focus:border-accent resize-y"
            />
          </div>
        </div>
      </div>

      {/* QUEUE */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-bold tracking-wider uppercase text-txt-faint">
            Черга — {items.length} {items.length === 1 ? 'файл' : items.length < 5 && items.length > 0 ? 'файли' : 'файлів'}
          </div>
          {hasDone && (
            <button
              onClick={onDownloadAll}
              className="h-8 px-3.5 rounded bg-surface border border-border text-xs text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent transition"
            >
              <Download size={14} /> Завантажити всі ZIP
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg py-10 text-center text-xs text-txt-faint">
            Файлів ще немає. Додайте фото гравців або натисніть Ctrl+V.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
            {items.map((item) => (
              <QueueCard
                key={item.id}
                item={item}
                type="player"
                onProcess={onProcessOne}
                onEdit={onEdit}
                onDownload={onDownloadOne}
                onRemove={onRemove}
                onSendToMatchup={onSendToMatchup}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
