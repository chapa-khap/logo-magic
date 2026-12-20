import React, { useState, useRef, useLayoutEffect, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export default function InfoTooltip({ text, label = 'More information', className = '' }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, ready: false });
  const btnRef = useRef(null);
  const tipRef = useRef(null);
  const tooltipId = useId();

  useLayoutEffect(() => {
    if (!open || !btnRef.current || !tipRef.current) return;
    const br = btnRef.current.getBoundingClientRect();
    const tr = tipRef.current.getBoundingClientRect();

    let left = br.left + br.width / 2 - tr.width / 2;
    left = Math.max(12, Math.min(window.innerWidth - tr.width - 12, left));

    let top = br.top - tr.height - 8;
    if (top < 12) {
      top = br.bottom + 8;
    }

    setCoords({ top, left, ready: true });
  }, [open, text]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!text) return null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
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
        className={`-m-2 inline-flex items-center justify-center w-10 h-10 rounded-pill text-txt-faint hover:text-txt-strong hover:bg-surface-2 transition-ui shrink-0 cursor-help ${className}`}
      >
        <Info size={15} />
      </button>

      {open &&
        createPortal(
          <div
            id={tooltipId}
            ref={tipRef}
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              opacity: coords.ready ? 1 : 0,
            }}
            className="z-[9999] pointer-events-none max-w-[290px] px-3.5 py-2.5 rounded-control bg-[#171717] border border-white/20 text-[12px] leading-relaxed text-[#e5e5e5] shadow-2xl transition-opacity duration-150"
          >
            {text}
          </div>,
          document.body
        )}
    </>
  );
}
