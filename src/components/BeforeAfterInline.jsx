import React, { useState, useEffect } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { createDemoShowcasePair } from '../utils/imageProcessing';

export default function BeforeAfterInline({ t, kind = 'logo' }) {
  const [splitPos, setSplitPos] = useState(52);
  const [pair, setPair] = useState({ beforeUrl: '', afterUrl: '' });

  useEffect(() => {
    let cancelled = false;
    createDemoShowcasePair(kind).then((res) => {
      if (!cancelled) setPair(res);
    });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  return (
    <div className="w-full max-w-[440px] mx-auto">
      <div className="relative w-full h-[228px] rounded-card border border-border-hi overflow-hidden select-none checker-bg">
        {/* AFTER (Transparent PNG on checkerboard) */}
        <div className="absolute inset-0 flex items-center justify-center p-4">
          {pair.afterUrl && (
            <img
              src={pair.afterUrl}
              alt={t.showcaseAfterTag}
              className="max-w-full max-h-full object-contain"
            />
          )}
        </div>

        {/* BEFORE (Original source on left) */}
        <div
          style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
          className="absolute inset-0 bg-[#ebe9e4] flex items-center justify-center p-4"
        >
          {pair.beforeUrl && (
            <img
              src={pair.beforeUrl}
              alt={t.showcaseBeforeTag}
              className="max-w-full max-h-full object-contain"
            />
          )}
        </div>

        {/* Split Line & Handle */}
        <div
          style={{ left: `${splitPos}%` }}
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent"
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-pill bg-accent text-white border-2 border-white flex items-center justify-center shadow-md">
            <MoveHorizontal size={14} />
          </div>
        </div>

        <input
          type="range"
          min="6"
          max="94"
          value={splitPos}
          aria-label={t.showcaseSliderAria}
          onChange={(e) => setSplitPos(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
        />

        <span className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-pill bg-black/75 text-white text-[11px] font-semibold">
          {t.showcaseBeforeTag}
        </span>
        <span className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-pill bg-accent text-white text-[11px] font-semibold">
          {t.showcaseAfterTag}
        </span>
      </div>
    </div>
  );
}
