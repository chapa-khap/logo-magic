import React, { useRef } from 'react';
import {
  ImagePlus,
  Sparkles,
  Crop,
  Scissors,
  Download,
  FlaskConical,
  Trash2,
} from 'lucide-react';
import QueueCard from './QueueCard';
import InfoTooltip from './InfoTooltip';
import BeforeAfterInline from './BeforeAfterInline';

export default function LogoTab({
  t,
  items,
  bgMode,
  setBgMode,
  customBgHex,
  setCustomBgHex,
  bgTolerance,
  setBgTolerance,
  edgeGradation,
  setEdgeGradation,
  cleanLetterHoles,
  setCleanLetterHoles,
  useGeminiLogo,
  setUseGeminiLogo,
  onAddFiles,
  onRunLogoBatch,
  onProcessOne,
  onEdit,
  onRename,
  onDownloadOne,
  onDownloadAll,
  onRemove,
  onClearAll,
  onLoadDemo,
  onOpenShowcase,
}) {
  const inputRef = useRef(null);

  const hasItems = items.length > 0;
  const hasDone = items.some((i) => i.status === 'done');
  const isBusy = items.some((i) => i.status === 'processing');

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-accent', 'bg-accent-soft');
    if (e.dataTransfer.files?.length) {
      onAddFiles([...e.dataTransfer.files]);
    }
  };

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[364px_1fr] gap-4 lg:h-full">
      {/* LEFT COLUMN */}
      <div className="flex flex-col gap-4 lg:h-full min-h-0 lg:overflow-y-auto pr-0.5">
        {/* UPLOAD + PRIMARY RED ACTION & 2 SECONDARY ACTIONS */}
        <div className="bg-surface border border-border rounded-card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-txt-strong">
              {t.logoUploadTitle}
            </span>
            <InfoTooltip text={t.logoUploadTip} />
          </div>

          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add('border-accent', 'bg-accent-soft');
            }}
            onDragLeave={(e) => {
              e.currentTarget.classList.remove('border-accent', 'bg-accent-soft');
            }}
            onDrop={handleDrop}
            className="min-h-[108px] border border-dashed border-border-hi rounded-control p-4 text-center cursor-pointer bg-surface-2 hover:border-accent transition-ui flex flex-col items-center justify-center"
          >
            <ImagePlus className="mb-2 text-txt-dim" size={24} />
            <div className="text-[12px] text-txt-dim">
              <strong className="text-txt-strong font-semibold">{t.dropClick}</strong>{' '}
              {t.dropOrDrag}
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

          {/* 1. MAIN RED CTA: REMOVE BG + AUTO-TRIM */}
          <button
            type="button"
            onClick={() => onRunLogoBatch('bg_trim')}
            disabled={!hasItems || isBusy}
            className="w-full h-11 px-4 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-40 transition-ui"
          >
            <Sparkles size={16} />
            <span>{t.mainLogoActionBtn}</span>
          </button>

          {/* 2. SECONDARY PAIR: TRIM MARGINS (LEFT) | REMOVE BG (RIGHT) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRunLogoBatch('trim_only')}
              disabled={!hasItems || isBusy}
              className="h-9 px-3 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong hover:border-accent disabled:opacity-40 flex items-center justify-center gap-1.5 transition-ui"
            >
              <Crop size={14} />
              <span>{t.trimMarginsBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => onRunLogoBatch('bg_only')}
              disabled={!hasItems || isBusy}
              className="h-9 px-3 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong hover:border-accent disabled:opacity-40 flex items-center justify-center gap-1.5 transition-ui"
            >
              <Scissors size={14} />
              <span>{t.removeBgOnlyBtn}</span>
            </button>
          </div>
        </div>

        {/* SMART BACKGROUND ENGINE CONTROLS */}
        <div className="bg-surface border border-border rounded-card p-4 space-y-3.5 mt-auto">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-txt-strong">
              {t.logoEngineTitle}
            </span>
            <InfoTooltip text={t.logoEngineTip} />
          </div>

          <div className="space-y-1.5">
            <span className="block text-[12px] font-medium text-txt-dim">
              {t.bgDetectLabel}
            </span>
            <div className="flex items-center gap-2">
              <div className="grid grid-cols-2 gap-1.5 flex-1">
                {[
                  ['auto', t.bgAutoMode],
                  ['custom', t.bgCustomMode],
                ].map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBgMode(id)}
                    className={`h-9 px-2.5 rounded-control border text-[12px] font-medium truncate transition-ui ${
                      bgMode === id
                        ? 'border-accent bg-accent-soft text-txt-strong'
                        : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {bgMode === 'custom' && (
                <input
                  type="color"
                  value={customBgHex}
                  onChange={(e) => setCustomBgHex(e.target.value)}
                  aria-label={t.bgCustomMode}
                  className="w-9 h-9 rounded-control border border-border-hi bg-surface-2 cursor-pointer shrink-0"
                />
              )}
            </div>
          </div>

          {/* Slider 1: Background Removal Gradation */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-txt-dim">{t.bgToleranceLabel}</span>
              <div className="flex items-center gap-1.5">
                {[
                  [22, t.gradSoft],
                  [38, t.gradBalanced],
                  [62, t.gradStrong],
                ].map(([val, tag]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setBgTolerance(val)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-ui ${
                      Math.abs(bgTolerance - val) <= 3
                        ? 'bg-accent text-white'
                        : 'bg-surface-2 text-txt-dim hover:text-txt-strong'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
                <span className="font-semibold tabular-nums text-txt-strong min-w-[26px] text-right">
                  {bgTolerance}
                </span>
              </div>
            </div>
            <input
              type="range"
              min="5"
              max="95"
              value={bgTolerance}
              onChange={(e) => setBgTolerance(Number(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Slider 2: Edge Softness & Anti-Halo */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-txt-dim">{t.edgeGradationLabel}</span>
              <span className="font-semibold tabular-nums text-txt-strong">
                {edgeGradation}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={edgeGradation}
              onChange={(e) => setEdgeGradation(Number(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Toggle 1: Clean BG inside letters (А, Р, Д, О...) */}
          <label className="flex items-start gap-2.5 p-2.5 rounded-control bg-surface-2 border border-border cursor-pointer select-none">
            <input
              type="checkbox"
              checked={cleanLetterHoles}
              onChange={(e) => setCleanLetterHoles(e.target.checked)}
              className="mt-0.5 accent-accent"
            />
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-txt-strong">
                {t.cleanLettersLabel}
              </div>
              <div className="text-[11px] text-txt-dim leading-snug mt-0.5">
                {t.cleanLettersHint}
              </div>
            </div>
          </label>

          {/* Toggle 2: Optional Gemini AI pre-enhancement */}
          <label className="flex items-start gap-2.5 p-2.5 rounded-control bg-surface-2 border border-border cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useGeminiLogo}
              onChange={(e) => setUseGeminiLogo(e.target.checked)}
              className="mt-0.5 accent-accent"
            />
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-txt-strong">
                {t.useAiLogoLabel}
              </div>
              <div className="text-[11px] text-txt-dim leading-snug mt-0.5">
                {t.useAiLogoHint}
              </div>
            </div>
          </label>
        </div>
      </div>

      {/* RIGHT COLUMN: QUEUE */}
      <div className="bg-surface border border-border rounded-card p-4 lg:h-full min-h-[360px] lg:min-h-0 flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-3 mb-3">
          <div className="text-[13px] font-semibold text-txt-strong tabular-nums">
            {t.queueTitle} — {items.length} {t.filesCount}
          </div>
          <div className="flex items-center gap-2">
            {hasDone && (
              <button
                type="button"
                onClick={onDownloadAll}
                className="h-9 px-3.5 rounded-control bg-surface-2 border border-border-hi text-[12px] font-semibold text-txt-strong hover:border-accent flex items-center gap-1.5 transition-ui"
              >
                <Download size={14} />
                <span>{t.downloadZipBtn}</span>
              </button>
            )}
            {hasItems && (
              <button
                type="button"
                onClick={onClearAll}
                className="h-9 px-3 rounded-control bg-surface-2 border border-border text-[12px] text-txt-dim hover:text-txt-strong flex items-center gap-1.5 transition-ui"
              >
                <Trash2 size={13} />
                <span>{t.clearQueueBtn}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="h-full min-h-[340px] rounded-card border border-dashed border-border-hi bg-surface-2/50 flex items-center justify-center p-6">
              <div className="w-full max-w-[820px] grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-3.5 text-left">
                  <h3 className="text-[16px] font-semibold text-txt-strong">
                    {t.emptyQueueTitle}
                  </h3>
                  <p className="text-[13px] text-txt-dim leading-relaxed">
                    {t.emptyQueueDesc}
                  </p>
                  <div className="space-y-1.5 p-3.5 rounded-control bg-surface border border-border text-[12px] text-txt-dim">
                    <div>{t.emptyStep1}</div>
                    <div>{t.emptyStep2}</div>
                    <div>{t.emptyStep3}</div>
                  </div>
                  <div className="flex items-center gap-2.5 pt-1 flex-wrap">
                    <button
                      type="button"
                      onClick={onLoadDemo}
                      className="h-10 px-4 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center gap-2 transition-ui"
                    >
                      <FlaskConical size={14} />
                      <span>{t.tryDemoLogoBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenShowcase}
                      className="h-10 px-3.5 rounded-control bg-surface border border-border-hi text-[13px] font-medium text-txt hover:text-txt-strong transition-ui"
                    >
                      {t.openShowcaseBtn}
                    </button>
                  </div>
                </div>
                <BeforeAfterInline t={t} kind="logo" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3 content-start">
              {items.map((item) => (
                <QueueCard
                  key={item.id}
                  t={t}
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
