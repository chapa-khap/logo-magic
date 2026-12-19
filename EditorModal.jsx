import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  X, Undo2, Redo2, RotateCcw, Check, Eraser, Wand2, Pipette,
  Scissors, ZoomIn, ZoomOut, Maximize2, Crop, Sparkles
} from 'lucide-react';
import { autoTrimDataURL, floodFillRemoveBgCanvas, loadImage, standardizePlayerPortrait } from '../utils/imageProcessing';

const ZOOM_STEPS = [0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 6];

export default function EditorModal({ item, type, onClose, onSave, notify }) {
  const canvasRef = useRef(null);
  const overlayCanvasRef = useRef(null); // For live Magic Wand highlight & brush preview
  const wrapRef = useRef(null);

  const [fileName, setFileName] = useState('');
  const [ext, setExt] = useState('.png');

  // Transform state (zoom & pan)
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // canvas top-left in wrap coords
  const [bgView, setBgView] = useState('checker'); // 'checker' | 'white' | 'black'
  const [spacePressed, setSpacePressed] = useState(false);

  // Clean Undo / Redo Stack (stores { width, height, imageData })
  const historyRef = useRef([]);
  const [histIndex, setHistIndex] = useState(-1);

  // Active Tool: 'wand' | 'eraser' | 'crop' | null
  const [activeTool, setActiveTool] = useState(null);

  // Magic Wand & BG settings
  const [wandTol, setWandTol] = useState(32);
  const [wandSmooth, setWandSmooth] = useState(1);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [eyedropperActive, setEyedropperActive] = useState(false);

  // Eraser settings
  const [brushSize, setBrushSize] = useState(24);
  const [cursorPos, setCursorPos] = useState(null);
  const isPaintingRef = useRef(false);
  const lastPaintPtRef = useRef(null);

  // Panning ref
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  // Crop state (in canvas pixel coordinates)
  const [cropRect, setCropRect] = useState(null);
  const [cropAspect, setCropAspect] = useState(null);
  const cropDragRef = useRef(null);

  // Initialize filename and load image
  useEffect(() => {
    if (!item) return;
    const matchExt = item.name.match(/\.[^.]+$/)?.[0] || '.png';
    setExt(matchExt);
    setFileName(item.name.replace(/\.[^.]+$/, ''));

    const loadInitial = async () => {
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
        const oc = overlayCanvasRef.current;
        if (!c || !oc) return;
        c.width = img.width;
        c.height = img.height;
        oc.width = img.width;
        oc.height = img.height;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);

        // Reset history cleanly
        const snap = {
          width: c.width,
          height: c.height,
          data: ctx.getImageData(0, 0, c.width, c.height),
        };
        historyRef.current = [snap];
        setHistIndex(0);
        fitToScreen(img.width, img.height);
      } finally {
        if (revoke) URL.revokeObjectURL(url);
      }
    };
    loadInitial();
  }, [item]);

  const fitToScreen = useCallback((w, h) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const cw = w || canvasRef.current?.width || 512;
    const ch = h || canvasRef.current?.height || 512;
    const pad = 48;
    const availW = Math.max(100, wrap.clientWidth - pad);
    const availH = Math.max(100, wrap.clientHeight - pad);
    const s = Math.min(1, availW / cw, availH / ch);
    setScale(s);
    setOffset({
      x: Math.round((wrap.clientWidth - cw * s) / 2),
      y: Math.round((wrap.clientHeight - ch * s) / 2),
    });
  }, []);

  // Push snapshot to Undo/Redo stack (handles canvas resize from Crop / Trim properly!)
  const pushHistory = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const snap = {
      width: c.width,
      height: c.height,
      data: ctx.getImageData(0, 0, c.width, c.height),
    };
    setHistIndex((prevIdx) => {
      const sliced = historyRef.current.slice(0, prevIdx + 1);
      sliced.push(snap);
      if (sliced.length > 35) sliced.shift();
      historyRef.current = sliced;
      return sliced.length - 1;
    });
  }, []);

  const restoreSnapshot = useCallback((idx) => {
    const snap = historyRef.current[idx];
    const c = canvasRef.current;
    const oc = overlayCanvasRef.current;
    if (!snap || !c || !oc) return;
    const sizeChanged = c.width !== snap.width || c.height !== snap.height;
    c.width = snap.width;
    c.height = snap.height;
    oc.width = snap.width;
    oc.height = snap.height;
    c.getContext('2d').putImageData(snap.data, 0, 0);
    oc.getContext('2d').clearRect(0, 0, oc.width, oc.height);
    setHistIndex(idx);
    if (sizeChanged) fitToScreen(snap.width, snap.height);
  }, [fitToScreen]);

  const handleUndo = useCallback(() => {
    if (histIndex > 0) {
      setCropRect(null);
      restoreSnapshot(histIndex - 1);
    } else {
      notify('Нічого скасовувати');
    }
  }, [histIndex, restoreSnapshot, notify]);

  const handleRedo = useCallback(() => {
    if (histIndex < historyRef.current.length - 1) {
      setCropRect(null);
      restoreSnapshot(histIndex + 1);
    }
  }, [histIndex, restoreSnapshot]);

  const handleReset = () => {
    if (historyRef.current.length > 0) {
      setCropRect(null);
      restoreSnapshot(0);
      notify('Скинуто до оригіналу');
    }
  };

  // Keyboard shortcuts: Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z, Spacebar pan, [ ] brush size, Esc
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePressed(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === '[') {
        setBrushSize((s) => Math.max(2, s - 4));
      } else if (e.key === ']') {
        setBrushSize((s) => Math.min(150, s + 4));
      } else if (e.key === 'Escape') {
        if (cropRect) setCropRect(null);
        else if (activeTool) setActiveTool(null);
        else onClose();
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleUndo, handleRedo, cropRect, activeTool, onClose]);

  // Clear wand hover overlay when tool changes
  useEffect(() => {
    const oc = overlayCanvasRef.current;
    if (oc) oc.getContext('2d').clearRect(0, 0, oc.width, oc.height);
  }, [activeTool, wandTol, wandContiguous]);

  // Zoom around a wrap-local pivot point
  const zoomAt = (newScale, pivotX, pivotY) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const clamped = Math.max(0.1, Math.min(8, newScale));
    const px = pivotX !== undefined ? pivotX : wrap.clientWidth / 2;
    const py = pivotY !== undefined ? pivotY : wrap.clientHeight / 2;
    const ratio = clamped / scale;
    setOffset((prev) => ({
      x: px - (px - prev.x) * ratio,
      y: py - (py - prev.y) * ratio,
    }));
    setScale(clamped);
  };

  const stepZoom = (dir) => {
    let bestIdx = 0;
    let bestDiff = 999;
    ZOOM_STEPS.forEach((v, i) => {
      const d = Math.abs(v - scale);
      if (d < bestDiff) { bestDiff = d; bestIdx = i; }
    });
    const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, bestIdx + dir));
    zoomAt(ZOOM_STEPS[nextIdx]);
  };

  // Wheel zoom to cursor
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = wrap.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      zoomAt(scale * factor, mx, my);
    };
    wrap.addEventListener('wheel', onWheel, { passive: false });
    return () => wrap.removeEventListener('wheel', onWheel);
  });

  // Convert screen clientX/Y to canvas pixel coordinates
  const screenToCanvas = (clientX, clientY) => {
    const wrap = wrapRef.current;
    if (!wrap) return { x: 0, y: 0 };
    const rect = wrap.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offset.x) / scale,
      y: (clientY - rect.top - offset.y) / scale,
    };
  };

  // Compute Magic Wand mask (supports Contiguous flood-fill OR Global color match)
  const computeWandMask = (cx, cy) => {
    const c = canvasRef.current;
    if (!c) return null;
    const w = c.width, h = c.height;
    const x = Math.floor(cx), y = Math.floor(cy);
    if (x < 0 || y < 0 || x >= w || y >= h) return null;

    const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const si = (y * w + x) * 4;
    if (d[si + 3] === 0) return null; // already transparent

    const sr = d[si], sg = d[si + 1], sb = d[si + 2];
    const tolSq = wandTol * wandTol * 3; // perceptual scaled tolerance
    const matches = (i4) => {
      if (d[i4 + 3] === 0) return false;
      const dr = d[i4] - sr, dg = d[i4 + 1] - sg, db = d[i4 + 2] - sb;
      return (dr * dr + dg * dg + db * db) <= (wandTol * wandTol);
    };

    const mask = new Uint8Array(w * h);
    if (wandContiguous) {
      const queue = new Int32Array(w * h);
      let head = 0, tail = 0;
      const startIdx = y * w + x;
      mask[startIdx] = 1;
      queue[tail++] = startIdx;
      while (head < tail) {
        const idx = queue[head++];
        const x0 = idx % w;
        const nbs = [idx - 1, idx + 1, idx - w, idx + w];
        for (let k = 0; k < 4; k++) {
          const n = nbs[k];
          if (n < 0 || n >= w * h) continue;
          if (Math.abs((n % w) - x0) > 1) continue;
          if (!mask[n] && matches(n * 4)) {
            mask[n] = 1;
            queue[tail++] = n;
          }
        }
      }
    } else {
      for (let i = 0; i < w * h; i++) {
        if (matches(i * 4)) mask[i] = 1;
      }
    }
    return mask;
  };

  // Live Magic Wand hover preview (draws semi-transparent red tint on overlay canvas)
  const previewWandHover = (cx, cy) => {
    const oc = overlayCanvasRef.current;
    if (!oc) return;
    const octx = oc.getContext('2d');
    octx.clearRect(0, 0, oc.width, oc.height);
    // Skip live preview on huge >2000px images to keep 60fps
    if (oc.width * oc.height > 2600000) return;

    const mask = computeWandMask(cx, cy);
    if (!mask) return;
    const imgData = octx.createImageData(oc.width, oc.height);
    const od = imgData.data;
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) {
        const i4 = i * 4;
        od[i4] = 248;     // Red highlight
        od[i4 + 1] = 80;
        od[i4 + 2] = 96;
        od[i4 + 3] = 115;
      }
    }
    octx.putImageData(imgData, 0, 0);
  };

  const applyWandErase = (cx, cy) => {
    const c = canvasRef.current;
    const oc = overlayCanvasRef.current;
    if (!c) return;
    const mask = computeWandMask(cx, cy);
    if (!mask) return;

    const w = c.width, h = c.height;
    const ctx = c.getContext('2d');
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    if (wandSmooth > 0) {
      const blur = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let s = 0, cnt = 0;
          for (let dy = -wandSmooth; dy <= wandSmooth; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -wandSmooth; dx <= wandSmooth; dx++) {
              const nx = x + dx;
              if (nx >= 0 && nx < w) { s += mask[ny * w + nx]; cnt++; }
            }
          }
          blur[y * w + x] = s / cnt;
        }
      }
      for (let i = 0; i < w * h; i++) {
        if (blur[i] > 0.04) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * (1 - blur[i]));
      }
    } else {
      for (let i = 0; i < w * h; i++) {
        if (mask[i]) d[i * 4 + 3] = 0;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    if (oc) oc.getContext('2d').clearRect(0, 0, oc.width, oc.height);
    pushHistory();
  };

  // Smooth continuous line eraser
  const eraseStroke = (fromPt, toPt) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    ctx.beginPath();
    ctx.moveTo(fromPt.x, fromPt.y);
    ctx.lineTo(toPt.x, toPt.y);
    ctx.stroke();
    ctx.restore();
  };

  // Mouse handlers on workspace
  const onWrapMouseDown = (e) => {
    // Middle click or Space+LeftClick => Pan
    if (e.button === 1 || (e.button === 0 && (spacePressed || (!activeTool && !eyedropperActive)))) {
      e.preventDefault();
      isPanningRef.current = true;
      panStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
      return;
    }

    if (e.button !== 0) return;
    const pt = screenToCanvas(e.clientX, e.clientY);

    if (eyedropperActive) {
      const c = canvasRef.current;
      const ix = Math.floor(pt.x), iy = Math.floor(pt.y);
      if (c && ix >= 0 && iy >= 0 && ix < c.width && iy < c.height) {
        const px = c.getContext('2d').getImageData(ix, iy, 1, 1).data;
        const hex = '#' + [px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
        setBgColor(hex);
        notify(`Колір фону вибрано: ${hex}`);
      }
      setEyedropperActive(false);
      return;
    }

    if (activeTool === 'wand') {
      applyWandErase(pt.x, pt.y);
    } else if (activeTool === 'eraser') {
      isPaintingRef.current = true;
      lastPaintPtRef.current = pt;
      eraseStroke(pt, pt);
    }
  };

  const onWrapMouseMove = (e) => {
    const wrap = wrapRef.current;
    if (wrap) {
      const r = wrap.getBoundingClientRect();
      setCursorPos({ x: e.clientX - r.left, y: e.clientY - r.top });
    }

    if (isPanningRef.current) {
      setOffset({
        x: panStartRef.current.ox + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.oy + (e.clientY - panStartRef.current.y),
      });
      return;
    }

    if (cropDragRef.current && cropRect) {
      handleCropDragMove(e);
      return;
    }

    const pt = screenToCanvas(e.clientX, e.clientY);

    if (isPaintingRef.current && activeTool === 'eraser') {
      eraseStroke(lastPaintPtRef.current || pt, pt);
      lastPaintPtRef.current = pt;
    } else if (activeTool === 'wand' && !spacePressed) {
      previewWandHover(pt.x, pt.y);
    }
  };

  const onWrapMouseUp = () => {
    if (isPanningRef.current) isPanningRef.current = false;
    if (isPaintingRef.current) {
      isPaintingRef.current = false;
      lastPaintPtRef.current = null;
      pushHistory();
    }
    if (cropDragRef.current) cropDragRef.current = null;
  };

  // Edge flood-fill background removal
  const handleAutoRemoveBg = () => {
    const c = canvasRef.current;
    if (!c) return;
    floodFillRemoveBgCanvas(c, {
      tolerance: wandTol,
      smooth: wandSmooth,
      targetHex: bgColor,
    });
    pushHistory();
    notify('Фон видалено ✓', 'ok');
  };

  // Trim transparent edges
  const handleAutoTrim = async () => {
    const c = canvasRef.current;
    const oc = overlayCanvasRef.current;
    if (!c || !oc) return;
    const trimmedURL = await autoTrimDataURL(c.toDataURL('image/png'), 'transparent', type === 'logo');
    const img = await loadImage(trimmedURL);
    const side = Math.max(img.width, img.height);
    c.width = side;
    c.height = side;
    oc.width = side;
    oc.height = side;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, side, side);
    const ox = Math.round((side - img.width) / 2);
    const oy = type === 'player' ? side - img.height : Math.round((side - img.height) / 2);
    ctx.drawImage(img, ox, oy);
    fitToScreen(side, side);
    pushHistory();
    notify('Авто-підрізка 1:1 застосована ✓', 'ok');
  };

  // Standardize Player Portrait inside editor in 1 click
  const handleStandardizeBust = async () => {
    const c = canvasRef.current;
    const oc = overlayCanvasRef.current;
    if (!c || !oc) return;
    const stdUrl = await standardizePlayerPortrait(c.toDataURL('image/png'), {
      removeBg: true,
      autoBustCrop: true,
    });
    const img = await loadImage(stdUrl);
    c.width = img.width;
    c.height = img.height;
    oc.width = img.width;
    oc.height = img.height;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0);
    fitToScreen(c.width, c.height);
    pushHistory();
    notify('Портрет вирівняно під єдиний масштаб (по груди, без фону) ✓', 'ok');
  };

  // Crop Tool Helpers
  const initCrop = (aspect) => {
    const c = canvasRef.current;
    if (!c) return;
    setActiveTool('crop');
    setCropAspect(aspect);
    let cw = c.width * 0.84;
    let ch = c.height * 0.84;
    if (aspect) {
      if (cw / ch > aspect) cw = ch * aspect;
      else ch = cw / aspect;
    }
    setCropRect({
      x: Math.round((c.width - cw) / 2),
      y: Math.round((c.height - ch) / 2),
      w: Math.round(cw),
      h: Math.round(ch),
    });
  };

  const startCropDrag = (e, handle) => {
    e.stopPropagation();
    e.preventDefault();
    cropDragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...cropRect },
    };
  };

  const handleCropDragMove = (e) => {
    const drag = cropDragRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startX) / scale;
    const dy = (e.clientY - drag.startY) / scale;
    let { x, y, w, h } = drag.orig;
    const H = drag.handle;

    if (H === 'move') {
      x += dx;
      y += dy;
    } else {
      const hasR = H.includes('r');
      const hasL = H.includes('l');
      const hasB = H.includes('b');
      const hasT = H.includes('t');

      if (hasR) w = Math.max(24, drag.orig.w + dx);
      if (hasL) {
        w = Math.max(24, drag.orig.w - dx);
        x = drag.orig.x + drag.orig.w - w;
      }
      if (!cropAspect) {
        if (hasB) h = Math.max(24, drag.orig.h + dy);
        if (hasT) {
          h = Math.max(24, drag.orig.h - dy);
          y = drag.orig.y + drag.orig.h - h;
        }
      } else {
        if (hasL || hasR) {
          h = w / cropAspect;
        } else {
          if (hasB) h = Math.max(24, drag.orig.h + dy);
          if (hasT) h = Math.max(24, drag.orig.h - dy);
          w = h * cropAspect;
        }
        if (hasT) y = drag.orig.y + drag.orig.h - h;
        if (hasL) x = drag.orig.x + drag.orig.w - w;
      }
    }
    setCropRect({
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w),
      h: Math.round(h),
    });
  };

  const applyCrop = () => {
    const c = canvasRef.current;
    const oc = overlayCanvasRef.current;
    if (!c || !oc || !cropRect) return;
    const { x, y, w, h } = cropRect;
    const tmp = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round(w));
    tmp.height = Math.max(1, Math.round(h));
    tmp.getContext('2d').drawImage(c, Math.round(-x), Math.round(-y));

    c.width = tmp.width;
    c.height = tmp.height;
    oc.width = tmp.width;
    oc.height = tmp.height;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(tmp, 0, 0);

    setCropRect(null);
    setActiveTool(null);
    fitToScreen(c.width, c.height);
    pushHistory();
    notify('Кадрування застосовано ✓', 'ok');
  };

  const handleSave = () => {
    if (cropRect) {
      notify('Спочатку застосуйте або скасуйте активний кроп', 'err');
      return;
    }
    const c = canvasRef.current;
    if (!c) return;
    const finalName = (fileName.trim() || 'image') + ext;
    onSave(c.toDataURL('image/png'), finalName);
  };

  const bgWorkspaceClass =
    bgView === 'white'
      ? 'bg-white'
      : bgView === 'black'
      ? 'bg-[#111111]'
      : 'checker-bg';

  const workspaceCursor = isPanningRef.current
    ? 'grabbing'
    : spacePressed || (!activeTool && !eyedropperActive)
    ? 'grab'
    : eyedropperActive || activeTool === 'wand'
    ? 'crosshair'
    : activeTool === 'eraser'
    ? 'none'
    : 'default';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-4"
      onMouseUp={onWrapMouseUp}
    >
      <div className="w-full max-w-[1240px] h-[92vh] bg-surface border border-border rounded-xl flex flex-col overflow-hidden shadow-2xl">
        {/* TOP HEADER */}
        <div className="h-12 px-4 border-b border-border flex items-center gap-3 shrink-0 bg-surface">
          <span className="font-bold text-sm text-txt">Редактор</span>
          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="px-2 py-1 w-48 bg-surface-2 border border-border rounded text-xs font-mono text-txt focus:outline-none focus:border-accent"
            placeholder="Назва файлу"
          />

          <div className="flex-1" />

          <span className="text-[11px] font-mono text-txt-faint hidden sm:inline">
            Крок {Math.max(0, histIndex)} / {Math.max(0, historyRef.current.length - 1)}
          </span>

          <button
            onClick={handleUndo}
            disabled={histIndex <= 0}
            className="h-8 px-2.5 rounded bg-surface-2 border border-border text-xs text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent disabled:opacity-35 transition"
            title="Скасувати (Ctrl+Z)"
          >
            <Undo2 size={14} /> <span className="hidden md:inline">Скасувати</span>
          </button>

          <button
            onClick={handleRedo}
            disabled={histIndex >= historyRef.current.length - 1}
            className="h-8 px-2.5 rounded bg-surface-2 border border-border text-xs text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent disabled:opacity-35 transition"
            title="Повторити (Ctrl+Y)"
          >
            <Redo2 size={14} />
          </button>

          <button
            onClick={onClose}
            className="h-8 w-8 rounded bg-surface-2 border border-border text-txt-dim flex items-center justify-center hover:border-error hover:text-error transition"
            title="Закрити (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* BODY: CANVAS + RIGHT SIDEBAR */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* CANVAS WORKSPACE */}
          <div
            ref={wrapRef}
            onMouseDown={onWrapMouseDown}
            onMouseMove={onWrapMouseMove}
            onMouseLeave={() => {
              setCursorPos(null);
              const oc = overlayCanvasRef.current;
              if (oc) oc.getContext('2d').clearRect(0, 0, oc.width, oc.height);
            }}
            style={{ cursor: workspaceCursor }}
            className={`flex-1 relative overflow-hidden select-none ${bgWorkspaceClass}`}
          >
            {/* Transformed Canvas Layer */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                transformOrigin: '0 0',
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              }}
            >
              <canvas ref={canvasRef} className="block shadow-sm" />
              <canvas
                ref={overlayCanvasRef}
                className="block absolute inset-0 pointer-events-none"
              />
            </div>

            {/* Crop Interactive Box */}
            {cropRect && (
              <div
                onMouseDown={(e) => startCropDrag(e, 'move')}
                style={{
                  position: 'absolute',
                  left: offset.x + cropRect.x * scale,
                  top: offset.y + cropRect.y * scale,
                  width: cropRect.w * scale,
                  height: cropRect.h * scale,
                }}
                className="border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.52)] cursor-move z-20"
              >
                {/* 3x3 Rule of thirds grid + collarbone guide for players */}
                <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                  {[...Array(9)].map((_, idx) => (
                    <div key={idx} className="border border-white/15" />
                  ))}
                </div>
                {type === 'player' && (
                  <div
                    className="absolute inset-x-0 border-t border-dashed border-accent/70 pointer-events-none flex justify-end pr-1"
                    style={{ top: '6.5%' }}
                  >
                    <span className="text-[9px] font-mono text-accent bg-black/60 px-1 rounded">
                      Маківка
                    </span>
                  </div>
                )}

                {/* 8 Resize Handles */}
                {[
                  ['tl', '-top-1.5 -left-1.5 cursor-nwse-resize'],
                  ['tr', '-top-1.5 -right-1.5 cursor-nesw-resize'],
                  ['bl', '-bottom-1.5 -left-1.5 cursor-nesw-resize'],
                  ['br', '-bottom-1.5 -right-1.5 cursor-nwse-resize'],
                  ['t', '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'],
                  ['b', '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'],
                  ['l', 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize'],
                  ['r', 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize'],
                ].map(([h, cls]) => (
                  <div
                    key={h}
                    onMouseDown={(e) => startCropDrag(e, h)}
                    className={`absolute w-3 h-3 bg-accent border-2 border-white rounded-sm ${cls}`}
                  />
                ))}
              </div>
            )}

            {/* Real-size Eraser Brush Cursor */}
            {activeTool === 'eraser' && cursorPos && !spacePressed && (
              <div
                style={{
                  left: cursorPos.x,
                  top: cursorPos.y,
                  width: brushSize * scale,
                  height: brushSize * scale,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.8)] z-30"
              />
            )}

            {/* Floating Bottom-Left Zoom & Background Switcher */}
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white"
            >
              <button
                onClick={() => stepZoom(-1)}
                className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center"
                title="Зменшити"
              >
                <ZoomOut size={14} />
              </button>
              <span className="font-mono text-xs min-w-[44px] text-center">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={() => stepZoom(1)}
                className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center"
                title="Збільшити"
              >
                <ZoomIn size={14} />
              </button>
              <button
                onClick={() => fitToScreen()}
                className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center ml-0.5"
                title="Вписати у вікно"
              >
                <Maximize2 size={13} />
              </button>

              <div className="w-px h-3.5 bg-white/20 mx-1" />

              {[
                ['checker', 'Прозорий (шахівниця)', 'bg-zinc-600'],
                ['white', 'Білий фон перегляду', 'bg-white'],
                ['black', 'Чорний фон перегляду', 'bg-black'],
              ].map(([id, lbl, dotCls]) => (
                <button
                  key={id}
                  onClick={() => setBgView(id)}
                  title={lbl}
                  className={`w-5 h-5 rounded flex items-center justify-center border ${
                    bgView === id ? 'border-accent scale-110' : 'border-white/25 opacity-70'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-sm ${dotCls}`} />
                </button>
              ))}
            </div>

            {/* Subtle Hotkey Hint */}
            <div className="absolute top-2.5 left-3 pointer-events-none text-[11px] font-mono text-white/60 bg-black/50 px-2.5 py-1 rounded backdrop-blur-sm">
              Колесо: зум · Пробіл + миша: рух полотна · [ ] розмір гумки
            </div>
          </div>

          {/* FOCUSED RIGHT SIDEBAR: Wand, Eraser, Crop, Auto-Bust/Trim */}
          <div className="w-72 shrink-0 border-l border-border bg-surface flex flex-col overflow-y-auto">
            {/* CORE TOOLS SELECTOR */}
            <div className="p-4 border-b border-border">
              <div className="text-[10px] font-bold tracking-wider uppercase text-txt-faint mb-2.5">
                Основні інструменти
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => {
                    setCropRect(null);
                    setActiveTool(activeTool === 'wand' ? null : 'wand');
                  }}
                  className={`py-2 px-2 rounded border text-xs font-semibold flex flex-col items-center gap-1 transition ${
                    activeTool === 'wand'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt'
                  }`}
                >
                  <Wand2 size={16} />
                  Паличка
                </button>

                <button
                  onClick={() => {
                    setCropRect(null);
                    setActiveTool(activeTool === 'eraser' ? null : 'eraser');
                  }}
                  className={`py-2 px-2 rounded border text-xs font-semibold flex flex-col items-center gap-1 transition ${
                    activeTool === 'eraser'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt'
                  }`}
                >
                  <Eraser size={16} />
                  Гумка
                </button>

                <button
                  onClick={() => {
                    if (activeTool === 'crop') {
                      setCropRect(null);
                      setActiveTool(null);
                    } else {
                      initCrop(1);
                    }
                  }}
                  className={`py-2 px-2 rounded border text-xs font-semibold flex flex-col items-center gap-1 transition ${
                    activeTool === 'crop'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt'
                  }`}
                >
                  <Crop size={16} />
                  Кроп
                </button>
              </div>
            </div>

            {/* MAGIC WAND & AUTO BG SETTINGS */}
            <div className="p-4 border-b border-border space-y-3">
              <div className="text-[10px] font-bold tracking-wider uppercase text-txt-faint">
                Чарівна паличка та Фон
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-txt-dim">
                  <span>Допуск кольору</span>
                  <span className="font-mono text-txt">{wandTol}</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="120"
                  value={wandTol}
                  onChange={(e) => setWandTol(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-txt-dim">
                  <span>Згладжування країв</span>
                  <span className="font-mono text-txt">{wandSmooth}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="6"
                  value={wandSmooth}
                  onChange={(e) => setWandSmooth(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-txt-dim cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={wandContiguous}
                  onChange={(e) => setWandContiguous(e.target.checked)}
                  className="accent-accent rounded"
                />
                <span>Тільки суміжні пікселі (заливка)</span>
              </label>

              <div className="pt-1 flex items-center gap-2">
                <span className="text-xs text-txt-dim">Колір фону:</span>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-7 h-6 rounded border border-border bg-transparent cursor-pointer"
                />
                <button
                  onClick={() => setEyedropperActive(!eyedropperActive)}
                  className={`px-2 py-1 rounded border text-xs flex items-center gap-1 transition ml-auto ${
                    eyedropperActive
                      ? 'border-accent text-accent bg-accent/10'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-accent'
                  }`}
                >
                  <Pipette size={12} /> Піпетка
                </button>
              </div>

              <button
                onClick={handleAutoRemoveBg}
                className="w-full h-9 rounded bg-accent text-[#08090a] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 hover:brightness-110 transition"
              >
                <Scissors size={14} /> Видалити фон з країв
              </button>
            </div>

            {/* ERASER OPTIONS */}
            <div className="p-4 border-b border-border space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold tracking-wider uppercase text-txt-faint">
                  Розмір гумки
                </span>
                <span className="font-mono text-xs text-txt">{brushSize}px</span>
              </div>
              <input
                type="range"
                min="2"
                max="150"
                value={brushSize}
                onChange={(e) => {
                  setBrushSize(Number(e.target.value));
                  if (activeTool !== 'eraser') setActiveTool('eraser');
                }}
                className="w-full"
              />
            </div>

            {/* CROP PRESETS */}
            <div className="p-4 border-b border-border space-y-2.5">
              <div className="text-[10px] font-bold tracking-wider uppercase text-txt-faint">
                Пропорції кадрування
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  ['1 : 1', 1],
                  ['Вільне', null],
                  ['4 : 5', 4 / 5],
                  ['2 : 1', 2],
                ].map(([lbl, asp]) => (
                  <button
                    key={lbl}
                    onClick={() => initCrop(asp)}
                    className={`h-8 rounded border text-xs font-semibold transition ${
                      activeTool === 'crop' && cropAspect === asp
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-border bg-surface-2 text-txt-dim hover:border-accent hover:text-accent'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {cropRect && (
                <div className="pt-2 flex flex-col gap-1.5">
                  <div className="text-[11px] font-mono text-accent flex justify-between">
                    <span>Розмір кропу:</span>
                    <span>{cropRect.w} × {cropRect.h}px</span>
                  </div>
                  <button
                    onClick={applyCrop}
                    className="w-full h-8 rounded bg-accent text-[#08090a] font-bold text-xs flex items-center justify-center gap-1 hover:brightness-110 transition"
                  >
                    <Check size={14} /> Застосувати кроп
                  </button>
                  <button
                    onClick={() => {
                      setCropRect(null);
                      setActiveTool(null);
                    }}
                    className="w-full h-7 rounded bg-surface-3 border border-border text-txt-dim text-xs hover:text-txt transition"
                  >
                    Скасувати кроп
                  </button>
                </div>
              )}
            </div>

            {/* SMART AUTO-ALIGN / TRIM */}
            <div className="p-4 space-y-2">
              <div className="text-[10px] font-bold tracking-wider uppercase text-txt-faint">
                Авто-вирівнювання
              </div>

              {type === 'player' && (
                <button
                  onClick={handleStandardizeBust}
                  className="w-full py-2 px-3 rounded bg-accent/15 border border-accent/50 text-accent font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-accent/25 transition"
                  title="Прибирає фон та обрізає портрет по груди до єдиного масштабу 1024×1024"
                >
                  <Sparkles size={14} /> Вирівняти портрет (по груди)
                </button>
              )}

              <button
                onClick={handleAutoTrim}
                className="w-full h-8 rounded bg-surface-2 border border-border text-txt-dim text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-accent hover:text-accent transition"
              >
                <Crop size={13} /> Підрізати пусті краї (1:1)
              </button>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="h-13 px-4 py-2.5 border-t border-border flex items-center gap-2.5 shrink-0 bg-surface">
          <button
            onClick={handleReset}
            className="h-9 px-3.5 rounded bg-surface-2 border border-border text-xs font-semibold text-txt-dim flex items-center gap-1.5 hover:border-border-hi hover:text-txt transition"
          >
            <RotateCcw size={14} /> Скинути все
          </button>

          <div className="flex-1" />

          <button
            onClick={onClose}
            className="h-9 px-4 rounded bg-surface-2 border border-border text-xs font-semibold text-txt-dim hover:text-txt transition"
          >
            Закрити
          </button>
          <button
            onClick={handleSave}
            disabled={!!cropRect}
            className="h-9 px-5 rounded bg-accent text-[#08090a] text-xs font-bold flex items-center gap-1.5 hover:brightness-110 disabled:opacity-40 transition"
          >
            <Check size={15} /> Зберегти в чергу
          </button>
        </div>
      </div>
    </div>
  );
}
