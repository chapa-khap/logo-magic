import React, { useRef } from 'react';
import { ImagePlus, Cog, Download } from 'lucide-react';
import QueueCard from './QueueCard';
import InfoTooltip from './InfoTooltip';

export default function LogoTab({
  items,
  logoMethod,
  setLogoMethod,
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

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-accent', 'bg-accent/5');
    if (e.dataTransfer.files?.length) {
      onAddFiles([...e.dataTransfer.files]);
    }
  };

  const hasDone = items.some((i) => i.status === 'done');
  const hasPending = items.some((i) => i.status === 'pending');

  const countLabel =
    items.length === 1
      ? 'файл'
      : items.length > 1 && items.length < 5
      ? 'файли'
      : 'файлів';

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[330px_1fr] xl:grid-cols-[350px_1fr] gap-4 lg:h-full">
      {/* LEFT COLUMN: ADAPTIVE UPLOAD TOP + PINNED SETTINGS AT BOTTOM */}
      <div className="flex flex-col gap-4 lg:h-full min-h-0 lg:overflow-y-auto pr-0.5">
        {/* UPLOAD CARD (stretches dynamically with window height, enforces safe minimum) */}
        <div className="bg-surface border border-border rounded-xl p-4 flex-1 min-h-[210px] flex flex-col">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-3">
            <span className="font-display text-[11px] font-bold tracking-widest uppercase text-accent">
              Завантажити логотипи
            </span>
            <InfoTooltip text="Підтримуються формати PNG, JPG, WEBP, SVG (можна вибрати кілька файлів одночасно). Швидка вставка з буфера обміну — Ctrl+V." />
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
            <ImagePlus className="mb-2 text-txt-dim opacity-75" size={26} />
            <div className="text-xs text-txt-dim">
              <strong className="text-accent">Клікніть для вибору</strong> або перетягніть
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg"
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

        {/* SETTINGS CARD (PINNED TO THE BOTTOM EDGE) */}
        <div className="shrink-0 mt-auto bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="font-display text-[11px] font-bold tracking-widest uppercase text-accent">
              Налаштування логотипів
            </span>
            <InfoTooltip text="Браузер — миттєве локальне видалення однотонного фону з країв без API ключа. Gemini AI — реконструкція деталей і підвищення чіткості з подальшим видаленням фону." />
          </div>

          <div className="text-[11px] font-semibold uppercase tracking-wider text-txt-faint mb-2">
            Метод обробки та видалення фону
          </div>

          <div className="space-y-2">
            {[
              { id: 'browser', title: 'Браузер (миттєво)', badge: 'Безкоштовно' },
              { id: 'gemini', title: 'Gemini AI + видалення фону', badge: 'Реконструкція' },
            ].map((opt) => (
              <label
                key={opt.id}
                onClick={() => setLogoMethod(opt.id)}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs transition ${
                  logoMethod === opt.id
                    ? 'border-accent bg-accent/10 text-txt'
                    : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi'
                }`}
              >
                <input
                  type="radio"
                  name="logo-method"
                  checked={logoMethod === opt.id}
                  onChange={() => setLogoMethod(opt.id)}
                  className="accent-accent"
                />
                <span className="font-medium truncate">{opt.title}</span>
                <span className="ml-auto text-[11px] text-txt-faint shrink-0">{opt.badge}</span>
              </label>
            ))}
          </div>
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
