import React, { useRef } from 'react';
import { ImagePlus, Cog, Download } from 'lucide-react';
import QueueCard from './QueueCard';

export default function LogoTab({
  items,
  logoMethod,
  setLogoMethod,
  onAddFiles,
  onProcessOne,
  onProcessAll,
  onEdit,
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-start">
        {/* UPLOAD CARD */}
        <div className="bg-surface border border-border rounded-xl p-5">
          <div className="font-display text-[11px] font-bold tracking-widest uppercase text-accent mb-3.5">
            Завантажити логотипи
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
            className="border-2 border-dashed border-border rounded-lg py-7 px-5 text-center cursor-pointer bg-surface-2 hover:border-accent hover:bg-accent/5 transition"
          >
            <ImagePlus className="mx-auto mb-2 text-txt-dim opacity-70" size={28} />
            <div className="text-sm text-txt-dim">
              <strong className="text-accent">Клікніть для вибору</strong> або перетягніть файли
            </div>
            <div className="text-xs text-txt-faint mt-1">
              PNG, JPG, WEBP, SVG — кілька файлів ·{' '}
              <kbd className="px-1.5 py-0.5 bg-surface-3 border border-border-hi rounded font-mono text-[10px]">
                Ctrl+V
              </kbd>{' '}
              для вставки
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
            disabled={!items.some((i) => i.status === 'pending')}
            className="w-full mt-3.5 h-10 rounded-lg bg-accent text-[#08090a] font-display font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(0,231,138,0.2)] hover:brightness-105 disabled:opacity-40 disabled:shadow-none transition"
          >
            <Cog size={16} /> Обробити всі в черзі
          </button>
        </div>

        {/* SETTINGS CARD */}
        <div className="bg-surface border border-border rounded-xl p-5">
          <div className="font-display text-[11px] font-bold tracking-widest uppercase text-accent mb-3.5">
            Налаштування логотипів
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
                <span className="font-medium">{opt.title}</span>
                <span className="ml-auto text-[11px] text-txt-faint">{opt.badge}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* QUEUE */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="font-display text-xs font-bold tracking-wider uppercase text-txt-faint">
            Черга — {items.length} {items.length === 1 ? 'файл' : items.length < 5 && items.length > 0 ? 'файли' : 'файлів'}
          </div>
          {hasDone && (
            <button
              onClick={onDownloadAll}
              className="h-8 px-3.5 rounded-lg bg-surface border border-border text-xs text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent transition"
            >
              <Download size={14} /> Завантажити всі ZIP
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-surface border border-border rounded-xl py-10 text-center text-xs text-txt-faint">
            Файлів ще немає. Додайте або вставте логотип через Ctrl+V.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
            {items.map((item) => (
              <QueueCard
                key={item.id}
                item={item}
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
  );
}
