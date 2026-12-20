import React, { useState, useEffect } from 'react';
import { X, ArrowRight, MoveHorizontal } from 'lucide-react';
import { createDemoShowcasePair } from '../utils/imageProcessing';

export default function BeforeAfterModal({ t, initialCase = 'logo', onClose, onLoadSample }) {
  const [activeCase, setActiveCase] = useState(initialCase);
  const [splitPos, setSplitPos] = useState(52);
  const [pair, setPair] = useState({ beforeUrl: '', afterUrl: '' });

  useEffect(() => {
    let cancelled = false;
    createDemoShowcasePair(activeCase).then((res) => {
      if (!cancelled) setPair(res);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCase]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="showcase-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
    >
      <div className="w-full max-w-[760px] bg-surface border border-border-hi rounded-card overflow-hidden animate-panel-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4">
          <div>
            <h2 id="showcase-modal-title" className="text-[16px] font-semibold text-txt-strong">
              {t.showcaseTitle}
            </h2>
            <p className="text-[13px] text-txt-dim mt-0.5">{t.showcaseSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-10 h-10 -mr-2 -mt-1 rounded-control text-txt-dim hover:text-txt-strong hover:bg-surface-2 flex items-center justify-center transition-ui"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Case Pill Switcher */}
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex p-1 rounded-pill bg-surface-2 border border-border">
              {[
                ['logo', t.showcaseCaseLogo],
                ['portrait', t.showcaseCasePortrait],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveCase(id)}
                  className={`h-8 px-4 rounded-pill text-[13px] font-semibold transition-ui ${
                    activeCase === id
                      ? 'bg-pill-bg text-pill-txt'
                      : 'text-txt-dim hover:text-txt-strong'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <span className="text-[12px] font-medium text-txt-dim tabular-nums">
              {splitPos}% / {100 - splitPos}%
            </span>
          </div>

          {/* Interactive Split Comparison Stage */}
          <div className="relative w-full h-[380px] rounded-card border border-border-hi overflow-hidden select-none checker-bg">
            {/* AFTER (Full stage on checkerboard transparency) */}
            <div className="absolute inset-0 flex items-center justify-center p-6">
              {pair.afterUrl && (
                <img
                  src={pair.afterUrl}
                  alt={t.showcaseAfterTag}
                  className="max-w-full max-h-full object-contain"
                />
              )}
            </div>

            {/* BEFORE (Clipped left side) */}
            <div
              style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
              className="absolute inset-0 bg-[#ebe9e4] flex items-center justify-center p-6"
            >
              {pair.beforeUrl && (
                <img
                  src={pair.beforeUrl}
                  alt={t.showcaseBeforeTag}
                  className="max-w-full max-h-full object-contain"
                />
              )}
            </div>

            {/* Divider Line & Handle */}
            <div
              style={{ left: `${splitPos}%` }}
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent"
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-pill bg-accent text-white border-2 border-white flex items-center justify-center shadow-lg">
                <MoveHorizontal size={16} />
              </div>
            </div>

            {/* Accessible Range Overlay */}
            <input
              type="range"
              min="5"
              max="95"
              value={splitPos}
              aria-label={t.showcaseSliderAria}
              onChange={(e) => setSplitPos(Number(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
            />

            {/* Corner Badges */}
            <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-pill bg-black/75 text-white text-[11px] font-semibold">
              {t.showcaseBeforeTag}
            </span>
            <span className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-pill bg-accent text-white text-[11px] font-semibold">
              {t.showcaseAfterTag}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-between gap-3 bg-surface">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-control border border-border-hi text-[13px] font-medium text-txt hover:text-txt-strong transition-ui"
          >
            {t.closeBtn}
          </button>

          <button
            type="button"
            onClick={() => {
              onLoadSample(activeCase);
              onClose();
            }}
            className="h-11 px-5 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center gap-2 transition-ui"
          >
            <span>{t.showcaseLoadInQueue}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
