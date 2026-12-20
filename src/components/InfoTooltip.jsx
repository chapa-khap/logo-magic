import React, { useState, useRef, useLayoutEffect, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export default function InfoTooltip({ text, className = '' }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, ready: false });
  const btnRef = useRef(null);
  const tipRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !btnRef.current || !tipRef.current) return;
    const br = btnRef.current.getBoundingClientRect();
    const tr = tipRef.current.getBoundingClientRect();

    let left = br.left + br.width / 2 - tr.width / 2;
    left = Math.max(10, Math.min(window.innerWidth - tr.width - 10, left));

    let top = br.top - tr.height - 8;
    if (top < 10) {
      top = br.bottom + 8;
    }

    setCoords({ top, left, ready: true });
  }, [open, text]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  if (!text) return null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onMouseEnter={() => {
          setCoords((c) => ({ ...c, ready: false }));
          setOpen(true);
        }}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => {
          setCoords((c) => ({ ...c, ready: false }));
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        aria-label="Інформація"
        className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-txt-faint hover:text-accent hover:bg-accent/10 transition shrink-0 cursor-help focus:outline-none ${className}`}
      >
        <Info size={13} />
      </button>

      {open &&
        createPortal(
          <div
            ref={tipRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              opacity: coords.ready ? 1 : 0,
            }}
            className="z-[9999] pointer-events-none max-w-[260px] px-3 py-2 rounded-lg bg-[#14171a] border border-border-hi font-sans text-[11px] leading-relaxed text-[#f0f2f4] shadow-2xl transition-opacity duration-100"
          >
            {text}
          </div>,
          document.body
        )}
    </>
  );
}
