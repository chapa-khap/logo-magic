import React from 'react';
import { X } from 'lucide-react';
import BeforeAfterInline from './BeforeAfterInline';

export default function ShowcaseModal({ t, onClose }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[920px] bg-surface border border-border-hi rounded-card p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-txt-strong">
              {t.showcaseModalTitle}
            </h2>
            <p className="text-[12px] text-txt-dim mt-0.5">
              {t.showcaseModalSub}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-control bg-surface-2 text-txt-dim hover:text-txt-strong flex items-center justify-center transition-ui"
          >
            <X size={17} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-txt-strong">{t.tabLogos}</div>
            <BeforeAfterInline t={t} kind="logo" />
          </div>
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-txt-strong">{t.tabPortraits}</div>
            <BeforeAfterInline t={t} kind="portrait" />
          </div>
        </div>
      </div>
    </div>
  );
}
