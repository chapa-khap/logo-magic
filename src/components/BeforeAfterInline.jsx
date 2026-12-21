import React, { useEffect, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { createDemoShowcasePair } from '../utils/imageProcessing';

export default function BeforeAfterInline({ t, kind = 'logo' }) {
  const [pair, setPair] = useState(null);
  const [split, setSplit] = useState(52);

  useEffect(() => {
    let active = true;
    createDemoShowcasePair(kind).then((res) => {
      if (active) setPair(res);
    });
    return () => {
      active = false;
    };
  }, [kind]);

  return (
    <div className="relative w-full aspect-[3/2] rounded-card border border-border-hi overflow-hidden checker-bg select-none shadow-lg">
      {pair && (
        <>
          {/* AFTER (Transparent Cutout PNG) */}
          <div className="absolute inset-0 flex items-center justify-center p-5">
            <img
              src={pair.afterUrl}
              alt="After cutout"
              className="max-w-full max-h-full object-contain pointer-events-none"
            />
          </div>

          {/* BEFORE (Clipped left side) */}
          <div
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
            className="absolute inset-0 flex items-center justify-center bg-surface-2"
          >
            <img
              src={pair.beforeUrl}
              alt="Before source"
              className="w-full h-full object-cover pointer-events-none"
            />
          </div>

          {/* Divider Line + Handle */}
          <div
            style={{ left: `${split}%` }}
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)]"
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-pill bg-accent text-white border-2 border-white flex items-center justify-center shadow-md">
              <MoveHorizontal size={14} />
            </div>
          </div>

          <span className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-pill bg-black/75 text-white text-[11px] font-medium">
            {t.showcaseBeforeTag}
          </span>
          <span className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-pill bg-black/75 text-white text-[11px] font-medium">
            {t.showcaseAfterTag}
          </span>

          <input
            type="range"
            min="5"
            max="95"
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label={t.showcaseSliderAria}
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize m-0"
          />
        </>
      )}
    </div>
  );
}
