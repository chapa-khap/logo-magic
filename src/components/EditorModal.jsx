import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  X,
  Undo2,
  Redo2,
  RotateCcw,
  Check,
  Eraser,
  Wand2,
  Pipette,
  Scissors,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Crop,
  Sparkles,
} from 'lucide-react';
import {
  autoTrimDataURL,
  smartRemoveBgCanvas,
  perceptualColorDist,
  loadImage,
  standardizePortrait,
} from '../utils/imageProcessing';

const ZOOM_STEPS = [0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 6];

const hexToRgb = (hex) => ({
  r: parseInt(hex.slice(1, 3), 16) || 0,
  g: parseInt(hex.slice(3, 5), 16) || 0,
  b: parseInt(hex.slice(5, 7), 16) || 0,
});

export default function EditorModal({ t, item, type = 'logo', onClose, onSave }) {
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const wrapRef = useRef(null);

  const [fileName, setFileName] = useState('');
  const [ext, setExt] = useState('.png');
  const [canvasDims, setCanvasDims] = useState({ w: 0, h: 0 });

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [bgView, setBgView] = useState('checker');
  const spaceDown = useRef(false);
  const [altHeld, setAltHeld] = useState(false);

  const historyRef = useRef([]);
  const [histIdx, setHistIdx] = useState(-1);

  // 'wand' | 'crop' | 'eraser' | 'smart' | null
  const [tool, setTool] = useState(null);

  // Smart BG & Wand controls
  const [wandTol, setWandTol] = useState(38);
  const [edgeGradation, setEdgeGradation] = useState(55);
  const [cleanLetters, setCleanLetters] = useState(true);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [customBgOn, setCustomBgOn] = useState(false);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [pickingFor, setPickingFor] = useState(null); // 'bg' | 'smart' | null

  // Brush & Smart Color Eraser
  const [brushSize, setBrushSize] = useState(28);
  const [smartColor, setSmartColor] = useState('#ffffff');
  const [smartTol, setSmartTol] = useState(38);
  const [cursorPos, setCursorPos] = useState(null);
  const paintingRef = useRef(false);
  const lastPtRef = useRef(null);

  const panningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  const [cropRect, setCropRect] = useState(null);
  const [cropAspect, setCropAspect] = useState('free');
  const cropDragRef = useRef(null);

  const clearOverlay = useCallback(() => {
    const ov = overlayRef.current;
    if (ov) ov.getContext('2d').clearRect(0, 0, ov.width, ov.height);
  }, []);

  const fitToScreen = useCallback((w, h) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const cw = w || canvasRef.current?.width || 512;
    const ch = h || canvasRef.current?.height || 512;
    const s = Math.min(
      1,
      Math.max(100, wrap.clientWidth - 56) / cw,
      Math.max(100, wrap.clientHeight - 56) / ch
    );
    setScale(s);
    setOffset({
      x: Math.round((wrap.clientWidth - cw * s) / 2),
      y: Math.round((wrap.clientHeight - ch * s) / 2),
    });
  }, []);

  useEffect(() => {
    if (!item) return;
    const mExt = item.name.match(/\.[^.]+$/)?.[0] || '.png';
    setExt(mExt);
    setFileName(item.name.replace(/\.[^.]+$/, ''));

    const init = async () => {
      let url = item.result;
      let revoke = false;
      if (!url && item.file) {
        url = URL.createObjectURL(item.file);
        revoke = true;
      }
      if (!url) return;
      try {
        const img = await loadImage(url);
        const c = canvasRef.current;
        const ov = overlayRef.current;
        if (!c || !ov) return;
        c.width = img.width;
        c.height = img.height;
        ov.width = img.width;
        ov.height = img.height;
        setCanvasDims({ w: c.width, h: c.height });

        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);

        historyRef.current = [
          {
            width: c.width,
            height: c.height,
            data: ctx.getImageData(0, 0, c.width, c.height),
          },
        ];
        setHistIdx(0);
        fitToScreen(img.width, img.height);
      } finally {
        if (revoke) URL.revokeObjectURL(url);
      }
    };
    init();
  }, [item, fitToScreen]);

  useEffect(() => {
    if (tool !== 'wand') clearOverlay();
  }, [tool, clearOverlay]);

  const pushHistory = useCallback(() => {
    const c = canvasRef.current;
    const ov = overlayRef.current;
    if (!c) return;
    if (ov && (ov.width !== c.width || ov.height !== c.height)) {
      ov.width = c.width;
      ov.height = c.height;
    }
    setCanvasDims({ w: c.width, h: c.height });
    const snap = {
      width: c.width,
      height: c.height,
      data: c.getContext('2d').getImageData(0, 0, c.width, c.height),
    };
    setHistIdx((idx) => {
      const next = historyRef.current.slice(0, idx + 1);
      next.push(snap);
      if (next.length > 35) next.shift();
      historyRef.current = next;
      return next.length - 1;
    });
  }, []);

  const restoreHistory = useCallback(
    (idx) => {
      const snap = historyRef.current[idx];
      const c = canvasRef.current;
      const ov = overlayRef.current;
      if (!snap || !c || !ov) return;
      const resized = c.width !== snap.width || c.height !== snap.height;
      c.width = snap.width;
      c.height = snap.height;
      ov.width = snap.width;
      ov.height = snap.height;
      setCanvasDims({ w: snap.width, h: snap.height });
      c.getContext('2d').putImageData(snap.data, 0, 0);
      ov.getContext('2d').clearRect(0, 0, ov.width, ov.height);
      setHistIdx(idx);
      if (resized) fitToScreen(snap.width, snap.height);
    },
    [fitToScreen]
  );

  const handleUndo = useCallback(() => {
    if (histIdx > 0) {
      setCropRect(null);
      restoreHistory(histIdx - 1);
    }
  }, [histIdx, restoreHistory]);

  const handleRedo = useCallback(() => {
    if (histIdx < historyRef.current.length - 1) {
      setCropRect(null);
      restoreHistory(histIdx + 1);
    }
  }, [histIdx, restoreHistory]);

  const applyCrop = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !cropRect) return;
    const tmp = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round(cropRect.w));
    tmp.height = Math.max(1, Math.round(cropRect.h));
    tmp.getContext('2d').drawImage(c, Math.round(-cropRect.x), Math.round(-cropRect.y));
    c.width = tmp.width;
    c.height = tmp.height;
    c.getContext('2d').drawImage(tmp, 0, 0);
    setCropRect(null);
    setTool(null);
    fitToScreen(c.width, c.height);
    pushHistory();
  }, [cropRect, fitToScreen, pushHistory]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Alt') setAltHeld(true);
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        spaceDown.current = true;
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === '[') {
        setBrushSize((s) => Math.max(2, s - 4));
      } else if (e.key === ']') {
        setBrushSize((s) => Math.min(180, s + 4));
      } else if (e.key === 'Enter' && cropRect) {
        e.preventDefault();
        applyCrop();
      } else if (e.key === 'Escape') {
        if (cropRect) {
          setCropRect(null);
          setTool(null);
        } else if (pickingFor) {
          setPickingFor(null);
        } else {
          onClose();
        }
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') spaceDown.current = false;
      if (e.key === 'Alt') setAltHeld(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleUndo, handleRedo, cropRect, pickingFor, applyCrop, onClose]);

  const zoomAt = (newScale, px, py) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const clamped = Math.max(0.1, Math.min(8, newScale));
    const cx = px !== undefined ? px : wrap.clientWidth / 2;
    const cy = py !== undefined ? py : wrap.clientHeight / 2;
    const ratio = clamped / scale;
    setOffset((prev) => ({
      x: cx - (cx - prev.x) * ratio,
      y: cy - (cy - prev.y) * ratio,
    }));
    setScale(clamped);
  };

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onWheel = (e) => {
      e.preventDefault();
      const r = wrap.getBoundingClientRect();
      zoomAt(scale * (e.deltaY < 0 ? 1.14 : 0.88), e.clientX - r.left, e.clientY - r.top);
    };
    wrap.addEventListener('wheel', onWheel, { passive: false });
    return () => wrap.removeEventListener('wheel', onWheel);
  });

  const screenToCanvas = (clientX, clientY) => {
    const r = wrapRef.current.getBoundingClientRect();
    return {
      x: (clientX - r.left - offset.x) / scale,
      y: (clientY - r.top - offset.y) / scale,
    };
  };

  const sampleHex = (cx, cy) => {
    const c = canvasRef.current;
    const ix = Math.floor(cx);
    const iy = Math.floor(cy);
    if (!c || ix < 0 || iy < 0 || ix >= c.width || iy >= c.height) return null;
    const p = c.getContext('2d').getImageData(ix, iy, 1, 1).data;
    if (p[3] === 0) return null;
    return '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
  };

  const computeWandMask = (cx, cy) => {
    const c = canvasRef.current;
    const ix = Math.floor(cx);
    const iy = Math.floor(cy);
    if (!c || ix < 0 || iy < 0 || ix >= c.width || iy >= c.height) return null;
    const w = c.width;
    const h = c.height;
    const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const si = (iy * w + ix) * 4;
    if (d[si + 3] === 0) return null;

    const sr = d[si], sg = d[si + 1], sb = d[si + 2];
    const matches = (i4) =>
      d[i4 + 3] > 0 && perceptualColorDist(d[i4], d[i4 + 1], d[i4 + 2], sr, sg, sb) <= wandTol;

    const mask = new Uint8Array(w * h);
    if (wandContiguous) {
      const q = new Int32Array(w * h);
      let head = 0, tail = 0;
      const start = iy * w + ix;
      mask[start] = 1;
      q[tail++] = start;
      while (head < tail) {
        const cur = q[head++];
        const x0 = cur % w;
        const nbs = [cur - 1, cur + 1, cur - w, cur + w];
        for (let k = 0; k < 4; k++) {
          const n = nbs[k];
          if (n >= 0 && n < w * h && Math.abs((n % w) - x0) <= 1 && !mask[n] && matches(n * 4)) {
            mask[n] = 1;
            q[tail++] = n;
          }
        }
      }
    } else {
      for (let i = 0; i < w * h; i++) if (matches(i * 4)) mask[i] = 1;
    }
    return { mask, sr, sg, sb };
  };

  const renderWandPreview = (cx, cy) => {
    const ov = overlayRef.current;
    if (!ov) return;
    const octx = ov.getContext('2d');
    const res = computeWandMask(cx, cy);
    if (!res) {
      octx.clearRect(0, 0, ov.width, ov.height);
      return;
    }
    const { mask } = res;
    const imgData = octx.createImageData(ov.width, ov.height);
    const od = imgData.data;
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) {
        const i4 = i * 4;
        od[i4] = 220;
        od[i4 + 1] = 38;
        od[i4 + 2] = 38;
        od[i4 + 3] = 105;
      }
    }
    octx.putImageData(imgData, 0, 0);
  };

  const applyWandAt = (cx, cy) => {
    const c = canvasRef.current;
    const res = computeWandMask(cx, cy);
    if (!c || !res) return;
    const { mask, sr, sg, sb } = res;
    const w = c.width;
    const h = c.height;
    const ctx = c.getContext('2d');
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    for (let i = 0; i < w * h; i++) {
      if (mask[i]) d[i * 4 + 3] = 0;
    }

    if (edgeGradation > 0) {
      const tOut = wandTol + 4 + edgeGradation * 0.6;
      const defringe = Math.min(1, edgeGradation / 45);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (mask[idx] || d[idx * 4 + 3] === 0) continue;
          const near =
            (x > 0 && mask[idx - 1]) ||
            (x < w - 1 && mask[idx + 1]) ||
            (y > 0 && mask[idx - w]) ||
            (y < h - 1 && mask[idx + w]);
          if (!near) continue;
          const i4 = idx * 4;
          const dist = perceptualColorDist(d[i4], d[i4 + 1], d[i4 + 2], sr, sg, sb);
          if (dist < tOut) {
            const f = Math.max(0, Math.min(1, (dist - wandTol * 0.7) / Math.max(1, tOut - wandTol * 0.7)));
            const af = f * f * (3 - 2 * f);
            d[i4 + 3] = Math.round(d[i4 + 3] * af);
            if (af > 0.06 && af < 0.96 && defringe > 0) {
              const inv = 1 - af;
              d[i4] = Math.round(d[i4] * (1 - defringe) + Math.max(0, Math.min(255, (d[i4] - inv * sr) / af)) * defringe);
              d[i4 + 1] = Math.round(d[i4 + 1] * (1 - defringe) + Math.max(0, Math.min(255, (d[i4 + 1] - inv * sg) / af)) * defringe);
              d[i4 + 2] = Math.round(d[i4 + 2] * (1 - defringe) + Math.max(0, Math.min(255, (d[i4 + 2] - inv * sb) / af)) * defringe);
            }
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    clearOverlay();
    pushHistory();
  };

  const paintStroke = (p1, p2) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');

    if (tool === 'eraser') {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = brushSize;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const r = brushSize / 2;
    const { r: tr, g: tg, b: tb } = hexToRgb(smartColor);
    const minX = Math.max(0, Math.floor(Math.min(p1.x, p2.x) - r - 2));
    const minY = Math.max(0, Math.floor(Math.min(p1.y, p2.y) - r - 2));
    const maxX = Math.min(c.width, Math.ceil(Math.max(p1.x, p2.x) + r + 2));
    const maxY = Math.min(c.height, Math.ceil(Math.max(p1.y, p2.y) + r + 2));
    const bw = maxX - minX;
    const bh = maxY - minY;
    if (bw <= 0 || bh <= 0) return;

    const imgData = ctx.getImageData(minX, minY, bw, bh);
    const d = imgData.data;
    const steps = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / Math.max(1, r * 0.3)));
    const rSq = r * r;

    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      const cx = p1.x + (p2.x - p1.x) * k;
      const cy = p1.y + (p2.y - p1.y) * k;
      for (let py = Math.max(minY, Math.floor(cy - r)); py <= Math.min(maxY - 1, Math.ceil(cy + r)); py++) {
        for (let px = Math.max(minX, Math.floor(cx - r)); px <= Math.min(maxX - 1, Math.ceil(cx + r)); px++) {
          const dSq = (px - cx) ** 2 + (py - cy) ** 2;
          if (dSq > rSq) continue;
          const i4 = ((py - minY) * bw + (px - minX)) * 4;
          if (d[i4 + 3] === 0) continue;
          const cDist = perceptualColorDist(d[i4], d[i4 + 1], d[i4 + 2], tr, tg, tb);
          if (cDist <= smartTol * 1.2) {
            const cf = cDist <= smartTol * 0.75 ? 1 : 1 - (cDist - smartTol * 0.75) / (smartTol * 0.45);
            d[i4 + 3] = Math.round(d[i4 + 3] * (1 - Math.max(0, Math.min(1, cf))));
          }
        }
      }
    }
    ctx.putImageData(imgData, minX, minY);
  };

  const handleSmartRemoveBg = () => {
    const c = canvasRef.current;
    if (!c) return;
    setCropRect(null);
    smartRemoveBgCanvas(c, {
      tolerance: wandTol,
      edgeGradation,
      cleanLetterHoles: type === 'logo' ? cleanLetters : false,
      targetHex: customBgOn ? bgColor : null,
    });
    pushHistory();
  };

  const handleTightTrim = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setCropRect(null);
    const trimmed = await autoTrimDataURL(c.toDataURL('image/png'), 'transparent', type === 'logo');
    const img = await loadImage(trimmed);
    const pad = type === 'portrait' ? 6 : 12;
    const side = Math.max(img.width, img.height) + pad;
    c.width = side;
    c.height = side;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, side, side);
    const dx = Math.round((side - img.width) / 2);
    const dy = type === 'portrait' ? side - img.height : Math.round((side - img.height) / 2);
    ctx.drawImage(img, dx, dy);
    fitToScreen(side, side);
    pushHistory();
  };

  const handleComboBgAndTrim = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setCropRect(null);
    smartRemoveBgCanvas(c, {
      tolerance: wandTol,
      edgeGradation,
      cleanLetterHoles: cleanLetters,
      targetHex: customBgOn ? bgColor : null,
    });
    await handleTightTrim();
  };

  const handlePortraitBustAlign = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setCropRect(null);
    const url = await standardizePortrait(c.toDataURL('image/png'), {
      removeBg: true,
      autoBustCrop: true,
      bgTolerance: wandTol,
      edgeGradation,
    });
    const img = await loadImage(url);
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    fitToScreen(c.width, c.height);
    pushHistory();
  };

  const initCrop = (aspectStr) => {
    const c = canvasRef.current;
    if (!c) return;
    setTool('crop');
    setCropAspect(aspectStr);
    let cw = c.width;
    let ch = c.height;
    if (aspectStr !== 'free') {
      const [aw, ah] = aspectStr.split(':').map(Number);
      const ratio = aw / ah;
      if (cw / ch > ratio) cw = ch * ratio;
      else ch = cw / ratio;
    }
    setCropRect({
      x: Math.round((c.width - cw) / 2),
      y: Math.round((c.height - ch) / 2),
      w: Math.round(cw),
      h: Math.round(ch),
    });
  };

  const showAltPipette = altHeld && (tool === 'eraser' || tool === 'smart');
  const showBrushCircle =
    (tool === 'eraser' || tool === 'smart') && cursorPos && !pickingFor && !showAltPipette;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3"
      onMouseUp={() => {
        panningRef.current = false;
        cropDragRef.current = null;
        if (paintingRef.current) {
          paintingRef.current = false;
          lastPtRef.current = null;
          pushHistory();
        }
      }}
    >
      <div className="w-full max-w-[1320px] h-[92vh] bg-surface border border-border-hi rounded-card flex flex-col overflow-hidden">
        {/* HEADER */}
        <div className="h-13 px-4 border-b border-border flex items-center gap-2.5 shrink-0">
          <span className="text-[14px] font-semibold text-txt-strong">{t.editorTitle}</span>
          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="h-8 px-2.5 w-48 rounded-control bg-surface-2 border border-border-hi text-[12px] text-txt-strong focus:border-accent focus:outline-none"
          />
          {canvasDims.w > 0 && (
            <span className="px-2.5 py-1 rounded-pill bg-surface-2 border border-border text-[11px] font-medium tabular-nums text-txt-dim">
              {canvasDims.w} × {canvasDims.h} px
            </span>
          )}
          <span className="text-[12px] text-txt-dim ml-auto tabular-nums">
            {t.stepLabel} {Math.max(0, histIdx)} / {Math.max(0, historyRef.current.length - 1)}
          </span>
          <button
            type="button"
            onClick={handleUndo}
            disabled={histIdx <= 0}
            className="h-8 px-2.5 rounded-control bg-surface-2 border border-border text-[12px] text-txt hover:border-border-hi disabled:opacity-35 flex items-center gap-1"
          >
            <Undo2 size={14} />
            <span>{t.undoBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={histIdx >= historyRef.current.length - 1}
            className="h-8 px-2.5 rounded-control bg-surface-2 border border-border text-[12px] text-txt hover:border-border-hi disabled:opacity-35 flex items-center"
          >
            <Redo2 size={14} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-control text-txt-dim hover:text-txt-strong hover:bg-surface-2 flex items-center justify-center"
          >
            <X size={18} />
          </button>
        </div>

        {/* WORKSPACE + SIDEBAR */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div
            ref={wrapRef}
            onMouseLeave={() => {
              setCursorPos(null);
              if (tool === 'wand') clearOverlay();
            }}
            onMouseDown={(e) => {
              if (e.button === 1 || (e.button === 0 && (spaceDown.current || (!tool && !pickingFor)))) {
                panningRef.current = true;
                panStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
                return;
              }
              if (e.button !== 0) return;
              const pt = screenToCanvas(e.clientX, e.clientY);
              if (pickingFor || showAltPipette) {
                const hex = sampleHex(pt.x, pt.y);
                if (hex) {
                  if (pickingFor === 'bg') {
                    setBgColor(hex);
                    setCustomBgOn(true);
                  } else {
                    setSmartColor(hex);
                    setTool('smart');
                  }
                }
                setPickingFor(null);
                return;
              }
              if (tool === 'wand') applyWandAt(pt.x, pt.y);
              else if (tool === 'eraser' || tool === 'smart') {
                paintingRef.current = true;
                lastPtRef.current = pt;
                paintStroke(pt, pt);
              }
            }}
            onMouseMove={(e) => {
              const r = wrapRef.current.getBoundingClientRect();
              setCursorPos({ x: e.clientX - r.left, y: e.clientY - r.top });
              if (panningRef.current) {
                setOffset({
                  x: panStartRef.current.ox + (e.clientX - panStartRef.current.x),
                  y: panStartRef.current.oy + (e.clientY - panStartRef.current.y),
                });
                return;
              }
              if (cropDragRef.current && cropRect) {
                const { handle, sx, sy, orig } = cropDragRef.current;
                const dx = (e.clientX - sx) / scale;
                const dy = (e.clientY - sy) / scale;
                if (handle === 'move') {
                  setCropRect({
                    ...orig,
                    x: Math.round(orig.x + dx),
                    y: Math.round(orig.y + dy),
                  });
                } else {
                  // Photoshop-style Alt symmetric resize around center
                  const mult = e.altKey ? 2 : 1;
                  const deltaW = (handle.includes('r') ? dx : handle.includes('l') ? -dx : 0) * mult;
                  const deltaH = (handle.includes('b') ? dy : handle.includes('t') ? -dy : 0) * mult;

                  let nw = Math.max(24, Math.round(orig.w + deltaW));
                  let nh = Math.max(24, Math.round(orig.h + deltaH));

                  if (cropAspect !== 'free') {
                    const [aw, ah] = cropAspect.split(':').map(Number);
                    const ratio = aw / ah;
                    if (handle === 't' || handle === 'b') {
                      nw = Math.round(nh * ratio);
                    } else {
                      nh = Math.round(nw / ratio);
                    }
                  }

                  let nx = orig.x;
                  let ny = orig.y;
                  if (e.altKey) {
                    const cx = orig.x + orig.w / 2;
                    const cy = orig.y + orig.h / 2;
                    nx = Math.round(cx - nw / 2);
                    ny = Math.round(cy - nh / 2);
                  } else {
                    if (handle.includes('l')) nx = orig.x + orig.w - nw;
                    if (handle.includes('t')) ny = orig.y + orig.h - nh;
                  }
                  setCropRect({ x: nx, y: ny, w: nw, h: nh });
                }
                return;
              }

              const pt = screenToCanvas(e.clientX, e.clientY);
              if (paintingRef.current) {
                paintStroke(lastPtRef.current || pt, pt);
                lastPtRef.current = pt;
              } else if (tool === 'wand' && !pickingFor) {
                renderWandPreview(pt.x, pt.y);
              }
            }}
            className={`flex-1 relative overflow-hidden select-none editor-stage-bg ${
              pickingFor || tool === 'wand' || showAltPipette
                ? 'cursor-crosshair'
                : showBrushCircle
                ? 'cursor-none'
                : 'cursor-grab'
            }`}
          >
            <div
              style={{
                position: 'absolute',
                left: offset.x,
                top: offset.y,
                width: canvasDims.w * scale,
                height: canvasDims.h * scale,
              }}
              className={`pointer-events-none ${
                bgView === 'white'
                  ? 'bg-white'
                  : bgView === 'black'
                  ? 'bg-black'
                  : 'checker-bg'
              } ring-1 ring-white/20`}
            />

            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                transformOrigin: '0 0',
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              }}
            >
              <canvas ref={canvasRef} className="block" />
              <canvas ref={overlayRef} className="block absolute inset-0 pointer-events-none" />
            </div>

            {cropRect && (
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  cropDragRef.current = {
                    handle: 'move',
                    sx: e.clientX,
                    sy: e.clientY,
                    orig: { ...cropRect },
                  };
                }}
                style={{
                  position: 'absolute',
                  left: offset.x + cropRect.x * scale,
                  top: offset.y + cropRect.y * scale,
                  width: cropRect.w * scale,
                  height: cropRect.h * scale,
                }}
                className="border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.72)] cursor-move z-20"
              >
                <div className="pointer-events-none absolute -top-7 left-0 px-2 py-0.5 rounded bg-black/85 border border-accent/60 text-[11px] font-semibold tabular-nums text-white whitespace-nowrap">
                  {cropAspect === 'free' ? t.cropFree : cropAspect} · {Math.round(cropRect.w)} ×{' '}
                  {Math.round(cropRect.h)} px
                </div>
                {['tl', 'tr', 'bl', 'br', 'l', 'r', 't', 'b'].map((h) => (
                  <div
                    key={h}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      cropDragRef.current = {
                        handle: h,
                        sx: e.clientX,
                        sy: e.clientY,
                        orig: { ...cropRect },
                      };
                    }}
                    className={`absolute w-3 h-3 bg-accent border-2 border-white rounded-sm ${
                      h === 'tl'
                        ? '-top-1.5 -left-1.5 cursor-nwse-resize'
                        : h === 'tr'
                        ? '-top-1.5 -right-1.5 cursor-nesw-resize'
                        : h === 'bl'
                        ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                        : h === 'br'
                        ? '-bottom-1.5 -right-1.5 cursor-nwse-resize'
                        : h === 'l'
                        ? 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize'
                        : h === 'r'
                        ? 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize'
                        : h === 't'
                        ? '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'
                        : '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'
                    }`}
                  />
                ))}
              </div>
            )}

            {showBrushCircle && (
              <div
                style={{
                  left: cursorPos.x,
                  top: cursorPos.y,
                  width: brushSize * scale,
                  height: brushSize * scale,
                }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-pill border-2 flex items-center justify-center z-30 ${
                  tool === 'smart'
                    ? 'border-accent shadow-[0_0_0_1px_rgba(255,255,255,0.75)]'
                    : 'border-white shadow-[0_0_0_1px_rgba(0,0,0,0.85)]'
                }`}
              >
                {tool === 'smart' && (
                  <span
                    style={{ backgroundColor: smartColor }}
                    className="w-2 h-2 rounded-pill border border-black/75"
                  />
                )}
              </div>
            )}

            {/* Zoom & Backdrop Pill */}
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill bg-black/80 border border-white/15 text-white"
            >
              <button
                type="button"
                onClick={() =>
                  zoomAt(
                    ZOOM_STEPS[Math.max(0, ZOOM_STEPS.findIndex((z) => z >= scale) - 1)] || 0.25
                  )
                }
                className="w-6 h-6 rounded-pill hover:bg-white/15 flex items-center justify-center"
              >
                <ZoomOut size={14} />
              </button>
              <span className="text-[12px] font-semibold tabular-nums min-w-[44px] text-center">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => zoomAt(ZOOM_STEPS.find((z) => z > scale + 0.01) || 6)}
                className="w-6 h-6 rounded-pill hover:bg-white/15 flex items-center justify-center"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                onClick={() => fitToScreen()}
                className="w-6 h-6 rounded-pill hover:bg-white/15 flex items-center justify-center"
              >
                <Maximize2 size={13} />
              </button>
              <div className="w-px h-3.5 bg-white/20 mx-1" />
              {[
                ['checker', 'bg-neutral-500'],
                ['white', 'bg-white'],
                ['black', 'bg-black'],
              ].map(([id, cls]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBgView(id)}
                  className={`w-5 h-5 rounded flex items-center justify-center border ${
                    bgView === id ? 'border-accent' : 'border-white/25 opacity-70'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-sm ${cls}`} />
                </button>
              ))}
            </div>
          </div>

          {/* RIGHT TOOLS SIDEBAR */}
          <div className="w-[312px] shrink-0 border-l border-border bg-surface flex flex-col overflow-y-auto">
            {/* 1. QUICK ACTIONS: MAIN RED BUTTON + TRIM MARGINS (LEFT) & REMOVE BG (RIGHT) */}
            <div className="p-3.5 border-b border-border space-y-2">
              <div className="text-[12px] font-semibold text-txt-strong">
                {t.quickActionsTitle}
              </div>

              {type === 'portrait' ? (
                <button
                  type="button"
                  onClick={handlePortraitBustAlign}
                  className="w-full h-10 px-3 rounded-control bg-accent hover:bg-accent-hover text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-ui"
                >
                  <Sparkles size={14} />
                  <span>{t.alignBustBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleComboBgAndTrim}
                  className="w-full h-10 px-3 rounded-control bg-accent hover:bg-accent-hover text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-ui"
                >
                  <Sparkles size={14} />
                  <span>{t.mainLogoActionBtn}</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleTightTrim}
                  className="h-9 px-2 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong hover:border-accent flex items-center justify-center gap-1 transition-ui"
                >
                  <Crop size={13} />
                  <span>{t.trimMarginsBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSmartRemoveBg}
                  className="h-9 px-2 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong hover:border-accent flex items-center justify-center gap-1 transition-ui"
                >
                  <Scissors size={13} />
                  <span>{t.removeBgOnlyBtn}</span>
                </button>
              </div>
            </div>

            {/* 2. SMART BG GRADATION, CUSTOM BG EYEDROPPER & LETTER HOLES */}
            <div className="p-3.5 border-b border-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[12px] text-txt cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={customBgOn}
                    onChange={(e) => setCustomBgOn(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>{t.bgCustomMode}</span>
                </label>
                {customBgOn && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="w-6 h-6 rounded border border-border-hi bg-transparent cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => setPickingFor(pickingFor === 'bg' ? null : 'bg')}
                      className={`px-2 h-6 rounded text-[11px] border ${
                        pickingFor === 'bg'
                          ? 'border-accent bg-accent-soft text-txt-strong'
                          : 'border-border-hi text-txt-dim hover:text-txt-strong'
                      }`}
                    >
                      {t.pickBgBtn}
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[12px]">
                  <span className="text-txt-dim">{t.bgToleranceLabel}</span>
                  <span className="font-semibold tabular-nums text-txt-strong">{wandTol}</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="95"
                  value={wandTol}
                  onChange={(e) => setWandTol(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[12px]">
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

              {type === 'logo' && (
                <label className="flex items-center gap-2 text-[12px] text-txt cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={cleanLetters}
                    onChange={(e) => setCleanLetters(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>{t.cleanLettersLabel}</span>
                </label>
              )}
            </div>

            {/* 3. RETOUCH TOOLS */}
            <div className="p-3.5 border-b border-border space-y-2.5">
              <div className="text-[12px] font-semibold text-txt-strong">{t.toolsTitle}</div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  ['wand', Wand2, t.toolWand],
                  ['crop', Crop, t.toolCrop],
                  ['eraser', Eraser, t.toolEraser],
                  ['smart', Pipette, t.toolSmart],
                ].map(([id, Icon, label]) => (
                  <button
                    key={id}
                    type="button"
                    title={label}
                    aria-label={label}
                    onClick={() => {
                      if (id === 'crop') {
                        if (tool === 'crop') {
                          setCropRect(null);
                          setTool(null);
                        } else initCrop('free');
                      } else {
                        setCropRect(null);
                        setTool(tool === id ? null : id);
                      }
                    }}
                    className={`h-10 rounded-control border relative flex items-center justify-center transition-ui ${
                      tool === id
                        ? 'border-accent bg-accent-soft text-accent-txt'
                        : 'border-border bg-surface-2 text-txt-dim hover:text-txt-strong'
                    }`}
                  >
                    <Icon size={17} />
                    {id === 'smart' && (
                      <span
                        style={{ backgroundColor: smartColor }}
                        className="w-2 h-2 rounded-pill border border-black/70 absolute bottom-1.5 right-1.5"
                      />
                    )}
                  </button>
                ))}
              </div>

              {tool === 'wand' && (
                <label className="flex items-center gap-2 text-[12px] text-txt-dim cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={wandContiguous}
                    onChange={(e) => setWandContiguous(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>{t.contiguousLabel}</span>
                </label>
              )}

              {(tool === 'eraser' || tool === 'smart') && (
                <div className="space-y-2 pt-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-txt-dim">{t.brushSizeLabel}</span>
                    <span className="font-semibold tabular-nums text-txt-strong">
                      {brushSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="180"
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full"
                  />

                  {tool === 'smart' && (
                    <div className="p-2.5 rounded-control bg-surface-2 border border-border space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={smartColor}
                          onChange={(e) => setSmartColor(e.target.value)}
                          className="w-7 h-7 rounded border border-border-hi bg-transparent cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => setPickingFor(pickingFor === 'smart' ? null : 'smart')}
                          className="ml-auto px-2.5 h-7 rounded-control border border-border-hi text-[11px] font-medium text-txt hover:border-accent"
                        >
                          {t.pickColorBtn}
                        </button>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-txt-dim">{t.colorTolLabel}</span>
                        <span className="font-semibold tabular-nums text-txt-strong">
                          {smartTol}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="4"
                        max="110"
                        value={smartTol}
                        onChange={(e) => setSmartTol(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. CROP ASPECTS */}
            <div className="p-3.5 space-y-2">
              <div className="text-[12px] font-semibold text-txt-strong">{t.cropTitle}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  [t.cropFree, 'free'],
                  ['1 : 1', '1:1'],
                  ['4 : 5', '4:5'],
                  ['2 : 1', '2:1'],
                ].map(([lbl, asp]) => (
                  <button
                    key={asp}
                    type="button"
                    onClick={() => initCrop(asp)}
                    className={`h-8 rounded-control border text-[12px] font-medium transition-ui ${
                      tool === 'crop' && cropAspect === asp
                        ? 'border-accent bg-accent-soft text-txt-strong'
                        : 'border-border bg-surface-2 text-txt-dim hover:text-txt-strong'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {cropRect && (
                <button
                  type="button"
                  onClick={applyCrop}
                  className="w-full h-9 rounded-control bg-accent hover:bg-accent-hover text-white text-[12px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Check size={14} />
                  <span>{t.applyCropBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="h-14 px-4 border-t border-border flex items-center justify-between bg-surface shrink-0">
          <button
            type="button"
            onClick={() => {
              if (historyRef.current.length > 0) {
                setCropRect(null);
                restoreHistory(0);
              }
            }}
            className="h-9 px-3.5 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong flex items-center gap-1.5"
          >
            <RotateCcw size={14} />
            <span>{t.resetBtn}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-control border border-border-hi text-[13px] font-medium text-txt hover:text-txt-strong"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              disabled={!!cropRect}
              onClick={() => {
                const c = canvasRef.current;
                if (!c) return;
                onSave(c.toDataURL('image/png'), (fileName.trim() || 'image') + ext);
              }}
              className="h-10 px-5 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center gap-1.5 disabled:opacity-40"
            >
              <Check size={16} />
              <span>{t.saveBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
