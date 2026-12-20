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
import InfoTooltip from './InfoTooltip';
import {
  autoTrimDataURL,
  floodFillRemoveBgCanvas,
  loadImage,
  standardizePlayerPortrait,
} from '../utils/imageProcessing';

const ZOOM_STEPS = [0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 6];

const hexToRgb = (hex) => ({
  r: parseInt(hex.slice(1, 3), 16) || 0,
  g: parseInt(hex.slice(3, 5), 16) || 0,
  b: parseInt(hex.slice(5, 7), 16) || 0,
});

export default function EditorModal({ item, type, onClose, onSave, notify }) {
  const canvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const wrapRef = useRef(null);

  const [fileName, setFileName] = useState('');
  const [ext, setExt] = useState('.png');
  const [canvasSize, setCanvasSize] = useState({ w: 512, h: 512 });

  // Transform state (zoom & pan)
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [bgView, setBgView] = useState('checker');
  const [spacePressed, setSpacePressed] = useState(false);
  const [altPressed, setAltPressed] = useState(false);

  // Clean Undo / Redo Stack ({ width, height, data })
  const historyRef = useRef([]);
  const [histIndex, setHistIndex] = useState(-1);

  // Active Tool: 'wand' | 'eraser' | 'smart_eraser' | 'crop' | null
  const [activeTool, setActiveTool] = useState(null);

  // Magic Wand & Edge BG settings
  const [wandTol, setWandTol] = useState(32);
  const [wandSmooth, setWandSmooth] = useState(1);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [eyedropperTarget, setEyedropperTarget] = useState(null); // 'bg' | 'smart' | null

  // Eraser & Smart Color Eraser settings
  const [brushSize, setBrushSize] = useState(28);
  const [smartColor, setSmartColor] = useState('#ffffff');
  const [smartTol, setSmartTol] = useState(38);
  const [cursorPos, setCursorPos] = useState(null);
  const isPaintingRef = useRef(false);
  const lastPaintPtRef = useRef(null);

  // Panning ref
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  // Crop state (Photoshop style)
  const [cropRect, setCropRect] = useState(null);
  const [cropAspect, setCropAspect] = useState(null);
  const cropDragRef = useRef(null);

  const fitToScreen = useCallback((w, h) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const cw = w || canvasRef.current?.width || 512;
    const ch = h || canvasRef.current?.height || 512;
    const pad = 52;
    const availW = Math.max(100, wrap.clientWidth - pad);
    const availH = Math.max(100, wrap.clientHeight - pad);
    const s = Math.min(1, availW / cw, availH / ch);
    setScale(s);
    setOffset({
      x: Math.round((wrap.clientWidth - cw * s) / 2),
      y: Math.round((wrap.clientHeight - ch * s) / 2),
    });
  }, []);

  // Load image on open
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
        setCanvasSize({ w: img.width, h: img.height });

        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);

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
  }, [item, fitToScreen]);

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

  const restoreSnapshot = useCallback(
    (idx) => {
      const snap = historyRef.current[idx];
      const c = canvasRef.current;
      const oc = overlayCanvasRef.current;
      if (!snap || !c || !oc) return;
      const sizeChanged = c.width !== snap.width || c.height !== snap.height;
      c.width = snap.width;
      c.height = snap.height;
      oc.width = snap.width;
      oc.height = snap.height;
      setCanvasSize({ w: snap.width, h: snap.height });
      c.getContext('2d').putImageData(snap.data, 0, 0);
      oc.getContext('2d').clearRect(0, 0, oc.width, oc.height);
      setHistIndex(idx);
      if (sizeChanged) fitToScreen(snap.width, snap.height);
    },
    [fitToScreen]
  );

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

  // Apply crop function (used by button and Enter key)
  const applyCrop = useCallback(() => {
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
    setCanvasSize({ w: tmp.width, h: tmp.height });

    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(tmp, 0, 0);

    setCropRect(null);
    setActiveTool(null);
    fitToScreen(c.width, c.height);
    pushHistory();
    notify('Кадрування застосовано', 'ok');
  }, [cropRect, fitToScreen, pushHistory, notify]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Alt') {
        e.preventDefault();
        setAltPressed(true);
      }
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
        setBrushSize((s) => Math.min(180, s + 4));
      } else if (e.key === 'Enter' && cropRect) {
        e.preventDefault();
        applyCrop();
      } else if (e.key === 'Escape') {
        if (cropRect) {
          setCropRect(null);
          setActiveTool(null);
        } else if (eyedropperTarget) {
          setEyedropperTarget(null);
        } else if (activeTool) {
          setActiveTool(null);
        } else {
          onClose();
        }
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') setSpacePressed(false);
      if (e.key === 'Alt') setAltPressed(false);
    };
    const onBlur = () => {
      setAltPressed(false);
      setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleUndo, handleRedo, cropRect, activeTool, eyedropperTarget, applyCrop, onClose]);

  useEffect(() => {
    const oc = overlayCanvasRef.current;
    if (oc) oc.getContext('2d').clearRect(0, 0, oc.width, oc.height);
  }, [activeTool, wandTol, wandContiguous]);

  // Zoom around pivot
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
    let bestIdx = 0,
      bestDiff = 999;
    ZOOM_STEPS.forEach((v, i) => {
      const d = Math.abs(v - scale);
      if (d < bestDiff) {
        bestDiff = d;
        bestIdx = i;
      }
    });
    const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, bestIdx + dir));
    zoomAt(ZOOM_STEPS[nextIdx]);
  };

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

  const screenToCanvas = (clientX, clientY) => {
    const wrap = wrapRef.current;
    if (!wrap) return { x: 0, y: 0 };
    const rect = wrap.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offset.x) / scale,
      y: (clientY - rect.top - offset.y) / scale,
    };
  };

  const sampleCanvasHex = (cx, cy) => {
    const c = canvasRef.current;
    const ix = Math.floor(cx),
      iy = Math.floor(cy);
    if (!c || ix < 0 || iy < 0 || ix >= c.width || iy >= c.height) return null;
    const px = c.getContext('2d').getImageData(ix, iy, 1, 1).data;
    if (px[3] === 0) return null;
    return (
      '#' +
      [px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, '0')).join('')
    );
  };

  const computeWandMask = (cx, cy) => {
    const c = canvasRef.current;
    if (!c) return null;
    const w = c.width,
      h = c.height;
    const x = Math.floor(cx),
      y = Math.floor(cy);
    if (x < 0 || y < 0 || x >= w || y >= h) return null;

    const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const si = (y * w + x) * 4;
    if (d[si + 3] === 0) return null;

    const sr = d[si],
      sg = d[si + 1],
      sb = d[si + 2];
    const tolSq = wandTol * wandTol;
    const matches = (i4) => {
      if (d[i4 + 3] === 0) return false;
      const dr = d[i4] - sr,
        dg = d[i4 + 1] - sg,
        db = d[i4 + 2] - sb;
      return dr * dr + dg * dg + db * db <= tolSq;
    };

    const mask = new Uint8Array(w * h);
    if (wandContiguous) {
      const queue = new Int32Array(w * h);
      let head = 0,
        tail = 0;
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

  const previewWandHover = (cx, cy) => {
    const oc = overlayCanvasRef.current;
    if (!oc) return;
    const octx = oc.getContext('2d');
    octx.clearRect(0, 0, oc.width, oc.height);
    if (oc.width * oc.height > 2600000) return;

    const mask = computeWandMask(cx, cy);
    if (!mask) return;
    const imgData = octx.createImageData(oc.width, oc.height);
    const od = imgData.data;
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) {
        const i4 = i * 4;
        od[i4] = 248;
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

    const w = c.width,
      h = c.height;
    const ctx = c.getContext('2d');
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    if (wandSmooth > 0) {
      const blur = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let s = 0,
            cnt = 0;
          for (let dy = -wandSmooth; dy <= wandSmooth; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -wandSmooth; dx <= wandSmooth; dx++) {
              const nx = x + dx;
              if (nx >= 0 && nx < w) {
                s += mask[ny * w + nx];
                cnt++;
              }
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

  const eraseStandardStroke = (fromPt, toPt) => {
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

  const eraseSmartColorStroke = (fromPt, toPt) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const r = brushSize / 2;
    const { r: tr, g: tg, b: tb } = hexToRgb(smartColor);

    const dx = toPt.x - fromPt.x;
    const dy = toPt.y - fromPt.y;
    const dist = Math.hypot(dx, dy);
    const stepSize = Math.max(1, r * 0.28);
    const steps = Math.max(1, Math.ceil(dist / stepSize));

    const minX = Math.max(0, Math.floor(Math.min(fromPt.x, toPt.x) - r - 2));
    const minY = Math.max(0, Math.floor(Math.min(fromPt.y, toPt.y) - r - 2));
    const maxX = Math.min(c.width, Math.ceil(Math.max(fromPt.x, toPt.x) + r + 2));
    const maxY = Math.min(c.height, Math.ceil(Math.max(fromPt.y, toPt.y) + r + 2));
    const bw = maxX - minX;
    const bh = maxY - minY;
    if (bw <= 0 || bh <= 0) return;

    const imgData = ctx.getImageData(minX, minY, bw, bh);
    const d = imgData.data;
    const rSq = r * r;
    const innerTol = smartTol * 0.78;
    const outerTol = smartTol * 1.18;

    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 0 : s / steps;
      const cx = fromPt.x + dx * t;
      const cy = fromPt.y + dy * t;

      const x0 = Math.max(minX, Math.floor(cx - r));
      const y0 = Math.max(minY, Math.floor(cy - r));
      const x1 = Math.min(maxX - 1, Math.ceil(cx + r));
      const y1 = Math.min(maxY - 1, Math.ceil(cy + r));

      for (let py = y0; py <= y1; py++) {
        const dyPx = py - cy;
        for (let px = x0; px <= x1; px++) {
          const dxPx = px - cx;
          const dSq = dxPx * dxPx + dyPx * dyPx;
          if (dSq > rSq) continue;

          const idx = ((py - minY) * bw + (px - minX)) * 4;
          if (d[idx + 3] === 0) continue;

          const cr = d[idx] - tr;
          const cg = d[idx + 1] - tg;
          const cb = d[idx + 2] - tb;
          const cDist = Math.sqrt(cr * cr + cg * cg + cb * cb);

          if (cDist <= outerTol) {
            const radialFactor =
              dSq > rSq * 0.64 ? 1 - (Math.sqrt(dSq) - r * 0.8) / (r * 0.2) : 1;
            const colorFactor =
              cDist <= innerTol
                ? 1
                : 1 - (cDist - innerTol) / Math.max(1, outerTol - innerTol);
            const strength = Math.max(0, Math.min(1, radialFactor * colorFactor));
            d[idx + 3] = Math.round(d[idx + 3] * (1 - strength));
          }
        }
      }
    }

    ctx.putImageData(imgData, minX, minY);
  };

  const onWrapMouseDown = (e) => {
    if (
      e.button === 1 ||
      (e.button === 0 && (spacePressed || (!activeTool && !eyedropperTarget)))
    ) {
      e.preventDefault();
      isPanningRef.current = true;
      panStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
      return;
    }

    if (e.button !== 0) return;
    const pt = screenToCanvas(e.clientX, e.clientY);

    if (eyedropperTarget) {
      const hex = sampleCanvasHex(pt.x, pt.y);
      if (hex) {
        if (eyedropperTarget === 'bg') setBgColor(hex);
        else setSmartColor(hex);
        notify(`Вибрано колір: ${hex}`, 'ok');
      }
      setEyedropperTarget(null);
      return;
    }

    if ((e.altKey || altPressed) && (activeTool === 'smart_eraser' || activeTool === 'eraser')) {
      e.preventDefault();
      const hex = sampleCanvasHex(pt.x, pt.y);
      if (hex) {
        setSmartColor(hex);
        if (activeTool !== 'smart_eraser') setActiveTool('smart_eraser');
        notify(`Розумна гумка — колір ${hex}`, 'ok');
      } else {
        notify('Клікніть на непрозорий піксель для вибору кольору');
      }
      return;
    }

    if (activeTool === 'wand') {
      applyWandErase(pt.x, pt.y);
    } else if (activeTool === 'eraser') {
      isPaintingRef.current = true;
      lastPaintPtRef.current = pt;
      eraseStandardStroke(pt, pt);
    } else if (activeTool === 'smart_eraser') {
      isPaintingRef.current = true;
      lastPaintPtRef.current = pt;
      eraseSmartColorStroke(pt, pt);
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

    if (isPaintingRef.current) {
      if (activeTool === 'eraser') {
        eraseStandardStroke(lastPaintPtRef.current || pt, pt);
        lastPaintPtRef.current = pt;
      } else if (activeTool === 'smart_eraser') {
        eraseSmartColorStroke(lastPaintPtRef.current || pt, pt);
        lastPaintPtRef.current = pt;
      }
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

  const handleStandardizeBust = async () => {
    const c = canvasRef.current;
    const oc = overlayCanvasRef.current;
    if (!c || !oc) return;
    setCropRect(null);
    const stdUrl = await standardizePlayerPortrait(c.toDataURL('image/png'), {
      removeBg: true,
      autoBustCrop: true,
      bgTolerance: wandTol,
    });
    const img = await loadImage(stdUrl);
    c.width = img.width;
    c.height = img.height;
    oc.width = img.width;
    oc.height = img.height;
    setCanvasSize({ w: img.width, h: img.height });
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0);
    fitToScreen(c.width, c.height);
    pushHistory();
    notify('Портрет вирівняно по груди (1024×1024)', 'ok');
  };

  const handleAutoTrim = async () => {
    const c = canvasRef.current;
    const oc = overlayCanvasRef.current;
    if (!c || !oc) return;
    setCropRect(null);
    const trimmedURL = await autoTrimDataURL(
      c.toDataURL('image/png'),
      'transparent',
      type === 'logo',
      0
    );
    const img = await loadImage(trimmedURL);
    const side = type === 'player' ? 1024 : Math.max(img.width, img.height);
    c.width = side;
    c.height = side;
    oc.width = side;
    oc.height = side;
    setCanvasSize({ w: side, h: side });
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, side, side);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (type === 'player') {
      // Full-bleed 1:1 cover so shoulders and bottom fill the frame without empty margins
      const coverScale = Math.max(side / img.width, side / img.height);
      const dw = Math.round(img.width * coverScale);
      const dh = Math.round(img.height * coverScale);
      const ox = Math.round((side - dw) / 2);
      const oy = 0;
      ctx.drawImage(img, ox, oy, dw, dh);
    } else {
      const ox = Math.round((side - img.width) / 2);
      const oy = Math.round((side - img.height) / 2);
      ctx.drawImage(img, ox, oy);
    }

    fitToScreen(side, side);
    pushHistory();
    notify('Пусті краї щільно підрізано (1:1)', 'ok');
  };

  const handleAutoRemoveBg = () => {
    const c = canvasRef.current;
    if (!c) return;
    floodFillRemoveBgCanvas(c, {
      tolerance: wandTol,
      smooth: wandSmooth,
      targetHex: bgColor,
    });
    pushHistory();
    notify('Фон з країв видалено', 'ok');
  };

  const initCrop = (aspect) => {
    const c = canvasRef.current;
    if (!c) return;
    setActiveTool('crop');
    setCropAspect(aspect);

    const base = cropRect || { x: 0, y: 0, w: c.width, h: c.height };
    const cx = base.x + base.w / 2;
    const cy = base.y + base.h / 2;

    if (!aspect) {
      setCropRect({
        x: Math.round(base.x),
        y: Math.round(base.y),
        w: Math.round(base.w),
        h: Math.round(base.h),
      });
      return;
    }

    let cw = base.w;
    let ch = base.h;
    if (cw / ch > aspect) {
      cw = ch * aspect;
    } else {
      ch = cw / aspect;
    }
    cw = Math.round(cw);
    ch = Math.round(ch);

    setCropRect({
      x: Math.round(cx - cw / 2),
      y: Math.round(cy - ch / 2),
      w: cw,
      h: ch,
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
    const orig = drag.orig;
    const H = drag.handle;

    if (H === 'move') {
      setCropRect({
        x: Math.round(orig.x + dx),
        y: Math.round(orig.y + dy),
        w: orig.w,
        h: orig.h,
      });
      return;
    }

    const isAlt = e.altKey || altPressed;
    const effAspect = cropAspect || (e.shiftKey ? 1 : null);
    const cx = orig.x + orig.w / 2;
    const cy = orig.y + orig.h / 2;

    const hasR = H.includes('r');
    const hasL = H.includes('l');
    const hasB = H.includes('b');
    const hasT = H.includes('t');

    let x = orig.x;
    let y = orig.y;
    let w = orig.w;
    let h = orig.h;

    if (isAlt) {
      if (hasR) w = Math.max(24, orig.w + dx * 2);
      if (hasL) w = Math.max(24, orig.w - dx * 2);
      if (hasB) h = Math.max(24, orig.h + dy * 2);
      if (hasT) h = Math.max(24, orig.h - dy * 2);

      if (effAspect) {
        if ((hasL || hasR) && !(hasT || hasB)) {
          h = w / effAspect;
        } else if ((hasT || hasB) && !(hasL || hasR)) {
          w = h * effAspect;
        } else {
          if (Math.abs(dx) >= Math.abs(dy)) h = w / effAspect;
          else w = h * effAspect;
        }
      }
      x = cx - w / 2;
      y = cy - h / 2;
    } else {
      if (hasR) w = Math.max(24, orig.w + dx);
      if (hasL) {
        w = Math.max(24, orig.w - dx);
        x = orig.x + orig.w - w;
      }
      if (hasB) h = Math.max(24, orig.h + dy);
      if (hasT) {
        h = Math.max(24, orig.h - dy);
        y = orig.y + orig.h - h;
      }

      if (effAspect) {
        if ((hasL || hasR) && !(hasT || hasB)) {
          h = w / effAspect;
          y = cy - h / 2;
          if (hasL) x = orig.x + orig.w - w;
        } else if ((hasT || hasB) && !(hasL || hasR)) {
          w = h * effAspect;
          x = cx - w / 2;
          if (hasT) y = orig.y + orig.h - h;
        } else {
          h = w / effAspect;
          if (hasT) y = orig.y + orig.h - h;
          if (hasL) x = orig.x + orig.w - w;
        }
      }
    }

    setCropRect({
      x: Math.round(x),
      y: Math.round(y),
      w: Math.max(24, Math.round(w)),
      h: Math.max(24, Math.round(h)),
    });
  };

  const handleSave = () => {
    if (cropRect) {
      notify('Спочатку застосуйте (Enter) або скасуйте активний кроп', 'err');
      return;
    }
    const c = canvasRef.current;
    if (!c) return;
    const finalName = (fileName.trim() || 'image') + ext;
    onSave(c.toDataURL('image/png'), finalName);
  };

  const surfaceBgClass =
    bgView === 'white'
      ? 'bg-white'
      : bgView === 'black'
      ? 'bg-[#171a1f]'
      : 'editor-checker-bg';

  const isBrushTool = activeTool === 'eraser' || activeTool === 'smart_eraser';
  const showAltPipette = altPressed && isBrushTool;

  const workspaceCursor = isPanningRef.current
    ? 'grabbing'
    : spacePressed || (!activeTool && !eyedropperTarget)
    ? 'grab'
    : eyedropperTarget || activeTool === 'wand' || showAltPipette
    ? 'crosshair'
    : isBrushTool
    ? 'none'
    : 'default';

  const bgLeft = cropRect ? Math.min(0, cropRect.x) : 0;
  const bgTop = cropRect ? Math.min(0, cropRect.y) : 0;
  const bgRight = cropRect ? Math.max(canvasSize.w, cropRect.x + cropRect.w) : canvasSize.w;
  const bgBottom = cropRect ? Math.max(canvasSize.h, cropRect.y + cropRect.h) : canvasSize.h;

  const cropModeLabel =
    cropAspect === 1
      ? '1 : 1'
      : cropAspect === 4 / 5
      ? '4 : 5'
      : cropAspect === 2
      ? '2 : 1'
      : 'Вільне';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-4 font-sans"
      onMouseUp={onWrapMouseUp}
    >
      <div className="w-full max-w-[1280px] h-[93vh] bg-surface border border-border rounded-xl flex flex-col overflow-hidden shadow-2xl">
        {/* TOP HEADER */}
        <div className="h-12 px-4 border-b border-border flex items-center gap-2.5 shrink-0 bg-surface">
          <span className="font-display font-bold text-sm text-txt">Редактор</span>
          <InfoTooltip text="Колесо миші — зум · Пробіл + миша — панорама · Ctrl+Z / Ctrl+Y — скасувати / повторити · [ / ] — розмір пензля · Alt + клік у гумці — взяти колір · Alt у кропі — симетрично від центру · Enter — застосувати кроп." />

          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="ml-1 px-2.5 py-1 w-44 sm:w-52 bg-surface-2 border border-border rounded text-xs font-sans font-medium text-txt focus:outline-none focus:border-accent"
            placeholder="Назва файлу"
          />

          <span className="hidden md:inline font-sans tabular-nums text-[11px] text-txt-faint px-2 py-0.5 rounded bg-surface-2 border border-border">
            {canvasSize.w} × {canvasSize.h}px
          </span>

          <div className="flex-1" />

          <span className="text-[11px] font-sans tabular-nums text-txt-faint hidden sm:inline">
            Крок {Math.max(0, histIndex)} / {Math.max(0, historyRef.current.length - 1)}
          </span>

          <button
            onClick={handleUndo}
            disabled={histIndex <= 0}
            className="h-8 px-2.5 rounded bg-surface-2 border border-border text-xs text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent disabled:opacity-35 transition"
          >
            <Undo2 size={14} /> <span className="hidden md:inline">Скасувати</span>
          </button>

          <button
            onClick={handleRedo}
            disabled={histIndex >= historyRef.current.length - 1}
            className="h-8 px-2.5 rounded bg-surface-2 border border-border text-xs text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent disabled:opacity-35 transition"
          >
            <Redo2 size={14} />
          </button>

          <button
            onClick={onClose}
            className="h-8 w-8 rounded bg-surface-2 border border-border text-txt-dim flex items-center justify-center hover:border-error hover:text-error transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* CANVAS STAGE (DARK SUBTLE GRID) */}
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
            className="flex-1 relative overflow-hidden select-none editor-stage-bg"
          >
            {/* Illuminated Active Surface strictly inside Canvas / Crop bounds */}
            <div
              style={{
                position: 'absolute',
                left: offset.x + bgLeft * scale,
                top: offset.y + bgTop * scale,
                width: Math.max(1, (bgRight - bgLeft) * scale),
                height: Math.max(1, (bgBottom - bgTop) * scale),
              }}
              className={`pointer-events-none ${surfaceBgClass} ${
                !cropRect
                  ? 'ring-1 ring-white/25 shadow-[0_14px_48px_rgba(0,0,0,0.78)]'
                  : ''
              }`}
            />

            {/* Transformed Image Canvas */}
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
              <canvas
                ref={overlayCanvasRef}
                className="block absolute inset-0 pointer-events-none"
              />
            </div>

            {cropRect && (
              <div
                style={{
                  position: 'absolute',
                  left: offset.x,
                  top: offset.y,
                  width: canvasSize.w * scale,
                  height: canvasSize.h * scale,
                }}
                className="pointer-events-none border border-dashed border-white/20 z-10"
              />
            )}

            {/* PHOTOSHOP CROP OVERLAY (BRIGHTNESS HIGHLIGHT) */}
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
                className="border-2 border-accent ring-1 ring-white/35 shadow-[0_0_0_9999px_rgba(3,4,6,0.75)] cursor-move z-20"
              >
                <div className="pointer-events-none absolute -top-7 left-0 px-2 py-0.5 rounded bg-black/80 border border-accent/40 text-[10px] font-sans font-semibold tabular-nums text-accent whitespace-nowrap">
                  {cropModeLabel} · {cropRect.w} × {cropRect.h}px
                </div>

                <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                  {[...Array(9)].map((_, idx) => (
                    <div key={idx} className="border border-white/20" />
                  ))}
                </div>
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none">
                  <div className="absolute inset-x-0 top-1/2 h-px bg-accent/80" />
                  <div className="absolute inset-y-0 left-1/2 w-px bg-accent/80" />
                </div>

                {[
                  ['tl', '-top-1.5 -left-1.5 w-3.5 h-3.5 cursor-nwse-resize'],
                  ['tr', '-top-1.5 -right-1.5 w-3.5 h-3.5 cursor-nesw-resize'],
                  ['bl', '-bottom-1.5 -left-1.5 w-3.5 h-3.5 cursor-nesw-resize'],
                  ['br', '-bottom-1.5 -right-1.5 w-3.5 h-3.5 cursor-nwse-resize'],
                  ['t', '-top-1.5 left-1/2 -translate-x-1/2 w-6 h-2.5 cursor-ns-resize'],
                  ['b', '-bottom-1.5 left-1/2 -translate-x-1/2 w-6 h-2.5 cursor-ns-resize'],
                  ['l', 'top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-6 cursor-ew-resize'],
                  ['r', 'top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-6 cursor-ew-resize'],
                ].map(([h, cls]) => (
                  <div
                    key={h}
                    onMouseDown={(e) => startCropDrag(e, h)}
                    className={`absolute bg-accent border-2 border-white rounded-sm shadow ${cls}`}
                  />
                ))}
              </div>
            )}

            {/* Brush Cursor */}
            {isBrushTool && cursorPos && !spacePressed && !showAltPipette && (
              <div
                style={{
                  left: cursorPos.x,
                  top: cursorPos.y,
                  width: brushSize * scale,
                  height: brushSize * scale,
                  borderColor: activeTool === 'smart_eraser' ? '#00e78a' : '#ffffff',
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-[0_0_0_1px_rgba(0,0,0,0.85)] z-30 flex items-center justify-center"
              >
                {activeTool === 'smart_eraser' && (
                  <span
                    style={{ backgroundColor: smartColor }}
                    className="w-2 h-2 rounded-full border border-black/70"
                  />
                )}
              </div>
            )}

            {/* Floating Zoom & Background Bar */}
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white"
            >
              <button
                onClick={() => stepZoom(-1)}
                className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center"
              >
                <ZoomOut size={14} />
              </button>
              <span className="font-sans font-semibold tabular-nums text-xs min-w-[44px] text-center">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={() => stepZoom(1)}
                className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center"
              >
                <ZoomIn size={14} />
              </button>
              <button
                onClick={() => fitToScreen()}
                className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center ml-0.5"
              >
                <Maximize2 size={13} />
              </button>

              <div className="w-px h-3.5 bg-white/20 mx-1" />

              {[
                ['checker', 'bg-zinc-500'],
                ['white', 'bg-white'],
                ['black', 'bg-black'],
              ].map(([id, dotCls]) => (
                <button
                  key={id}
                  onClick={() => setBgView(id)}
                  className={`w-5 h-5 rounded flex items-center justify-center border ${
                    bgView === id ? 'border-accent scale-110' : 'border-white/25 opacity-70'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-sm ${dotCls}`} />
                </button>
              ))}
            </div>
          </div>

          {/* RIGHT SIDEBAR */}
          <div className="w-76 min-w-[296px] max-w-[296px] shrink-0 border-l border-border bg-surface flex flex-col overflow-y-auto">
            {/* 1. AUTO-ALIGNMENT AT THE VERY TOP */}
            <div className="p-3.5 border-b border-border space-y-2 bg-surface-2/40">
              <div className="flex items-center justify-between">
                <span className="font-display text-[10px] font-bold tracking-wider uppercase text-accent">
                  Авто-вирівнювання
                </span>
                <InfoTooltip text="Швидке центрування портрета по груди (1024×1024), щільна підрізка пустих прозорих країв (1:1) або заливка видалення фону від країв полотна." />
              </div>

              {type === 'player' && (
                <button
                  onClick={handleStandardizeBust}
                  className="w-full h-9 px-3 rounded-lg bg-accent text-[#08090a] font-display font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition shadow-sm"
                >
                  <Sparkles size={14} /> Вирівняти по груди (1:1)
                </button>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={handleAutoTrim}
                  className="h-8 px-2 rounded-lg bg-surface-2 border border-border text-txt-dim text-[11px] font-semibold flex items-center justify-center gap-1 hover:border-accent hover:text-accent transition"
                >
                  <Crop size={12} /> Підрізати краї
                </button>

                <button
                  onClick={handleAutoRemoveBg}
                  className="h-8 px-2 rounded-lg bg-surface-2 border border-border text-txt-dim text-[11px] font-semibold flex items-center justify-center gap-1 hover:border-accent hover:text-accent transition"
                >
                  <Scissors size={12} /> Видалити фон
                </button>
              </div>
            </div>

            {/* 2. TOOLS SELECTOR (ICON-ONLY UNIFORM BUTTONS) */}
            <div className="p-3.5 border-b border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="font-display text-[10px] font-bold tracking-wider uppercase text-txt-faint">
                  Інструменти
                </span>
                <InfoTooltip text="Чарівна паличка · Кадрування (Кроп) · Гумка · Розумна гумка (стирання за кольором). Повторний клік по активному інструменту вимикає його." />
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  onClick={() => {
                    setCropRect(null);
                    setActiveTool(activeTool === 'wand' ? null : 'wand');
                  }}
                  title="Чарівна паличка"
                  aria-label="Чарівна паличка"
                  className={`h-10 rounded-lg border flex items-center justify-center transition ${
                    activeTool === 'wand'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt'
                  }`}
                >
                  <Wand2 size={17} />
                </button>

                <button
                  onClick={() => {
                    if (activeTool === 'crop') {
                      setCropRect(null);
                      setActiveTool(null);
                    } else {
                      initCrop(null);
                    }
                  }}
                  title="Кадрування (Кроп)"
                  aria-label="Кадрування"
                  className={`h-10 rounded-lg border flex items-center justify-center transition ${
                    activeTool === 'crop'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt'
                  }`}
                >
                  <Crop size={17} />
                </button>

                <button
                  onClick={() => {
                    setCropRect(null);
                    setActiveTool(activeTool === 'eraser' ? null : 'eraser');
                  }}
                  title="Гумка"
                  aria-label="Гумка"
                  className={`h-10 rounded-lg border flex items-center justify-center transition ${
                    activeTool === 'eraser'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt'
                  }`}
                >
                  <Eraser size={17} />
                </button>

                <button
                  onClick={() => {
                    setCropRect(null);
                    setActiveTool(activeTool === 'smart_eraser' ? null : 'smart_eraser');
                  }}
                  title="Розумна гумка (стирання за кольором)"
                  aria-label="Розумна гумка"
                  className={`h-10 rounded-lg border relative flex items-center justify-center transition ${
                    activeTool === 'smart_eraser'
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt'
                  }`}
                >
                  <Pipette size={17} />
                  <span
                    style={{ backgroundColor: smartColor }}
                    className="w-2 h-2 rounded-full border border-black/60 absolute bottom-1.5 right-1.5"
                  />
                </button>
              </div>
            </div>

            {/* 3. ERASER & SMART RETOUCH SETTINGS — OPENS WHEN ERASER OR SMART ERASER IS SELECTED */}
            {isBrushTool && (
              <div className="p-3.5 border-b border-border space-y-2.5 bg-surface-2/30">
                <div className="flex justify-between items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[10px] font-bold tracking-wider uppercase text-accent">
                      {activeTool === 'smart_eraser' ? 'Розумна гумка' : 'Гумка'}
                    </span>
                    <InfoTooltip text="Клавіші [ та ] змінюють розмір пензля. Затисніть Alt + клікніть по фону або ореолу біля волосся — розумна гумка стиратиме лише вибраний відтінок." />
                  </div>
                  <span className="font-sans font-semibold tabular-nums text-xs text-txt">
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

                {activeTool === 'smart_eraser' && (
                  <div className="p-2.5 rounded-lg bg-surface-2 border border-accent/30 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-txt-dim">Колір:</span>
                      <input
                        type="color"
                        value={smartColor}
                        onChange={(e) => setSmartColor(e.target.value)}
                        className="w-6 h-6 rounded border border-border bg-transparent cursor-pointer"
                      />
                      <span className="font-sans font-medium tabular-nums text-[11px] text-txt-dim">
                        {smartColor}
                      </span>
                      <button
                        onClick={() =>
                          setEyedropperTarget(eyedropperTarget === 'smart' ? null : 'smart')
                        }
                        className={`ml-auto px-2 py-1 rounded border text-[11px] flex items-center gap-1 transition ${
                          eyedropperTarget === 'smart'
                            ? 'border-accent text-accent bg-accent/10'
                            : 'border-border bg-surface text-txt-dim hover:border-accent'
                        }`}
                      >
                        <Pipette size={11} /> Alt+Клік
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-txt-dim">
                        <span>Допуск кольору</span>
                        <span className="font-semibold tabular-nums text-txt">{smartTol}</span>
                      </div>
                      <input
                        type="range"
                        min="3"
                        max="120"
                        value={smartTol}
                        onChange={(e) => setSmartTol(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. MAGIC WAND SETTINGS — OPENS WHEN MAGIC WAND TOOL IS SELECTED */}
            {activeTool === 'wand' && (
              <div className="p-3.5 border-b border-border space-y-2.5 bg-surface-2/30">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[10px] font-bold tracking-wider uppercase text-accent">
                    Чарівна паличка та Фон
                  </span>
                  <InfoTooltip text="Налаштування для Чарівної палички та кнопки «Видалити фон». Якщо вимкнути «Тільки суміжні пікселі», паличка видалить обраний колір по всьому зображенню." />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-txt-dim">
                    <span>Допуск палички</span>
                    <span className="font-semibold tabular-nums text-txt">{wandTol}</span>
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
                    <span className="font-semibold tabular-nums text-txt">{wandSmooth}px</span>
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

                <label className="flex items-center gap-2 text-xs text-txt-dim cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={wandContiguous}
                    onChange={(e) => setWandContiguous(e.target.checked)}
                    className="accent-accent rounded"
                  />
                  <span>Тільки суміжні пікселі</span>
                </label>

                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs text-txt-dim">Фон країв:</span>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-6 h-6 rounded border border-border bg-transparent cursor-pointer"
                  />
                  <button
                    onClick={() => setEyedropperTarget(eyedropperTarget === 'bg' ? null : 'bg')}
                    className={`px-2 py-1 rounded border text-xs flex items-center gap-1 transition ml-auto ${
                      eyedropperTarget === 'bg'
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-border bg-surface-2 text-txt-dim hover:border-accent'
                    }`}
                  >
                    <Pipette size={11} /> Піпетка
                  </button>
                </div>
              </div>
            )}

            {/* 5. CROP PRESETS */}
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-[10px] font-bold tracking-wider uppercase text-txt-faint">
                  Кадрування
                </span>
                <InfoTooltip text="На сцені активна область кропу виділена повною яскравістю. Тягніть край із затиснутим Alt для симетричного стискання від центру. Shift фіксує 1:1. Enter — застосувати." />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {[
                  ['Вільне (100%)', null],
                  ['1 : 1', 1],
                  ['4 : 5', 4 / 5],
                  ['2 : 1', 2],
                ].map(([lbl, asp]) => (
                  <button
                    key={lbl}
                    onClick={() => initCrop(asp)}
                    className={`h-8 rounded-lg border text-xs font-semibold transition ${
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
                <div className="pt-1 flex flex-col gap-1.5">
                  <div className="text-[11px] font-sans font-semibold tabular-nums text-accent flex justify-between">
                    <span>{cropModeLabel}:</span>
                    <span>
                      {cropRect.w} × {cropRect.h}px
                    </span>
                  </div>
                  <button
                    onClick={applyCrop}
                    className="w-full h-8 rounded-lg bg-accent text-[#08090a] font-display font-bold text-xs flex items-center justify-center gap-1 hover:brightness-110 transition"
                  >
                    <Check size={14} /> Застосувати кроп (Enter)
                  </button>
                  <button
                    onClick={() => {
                      setCropRect(null);
                      setActiveTool(null);
                    }}
                    className="w-full h-7 rounded-lg bg-surface-3 border border-border text-txt-dim text-xs hover:text-txt transition"
                  >
                    Скасувати
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="h-13 px-4 py-2.5 border-t border-border flex items-center gap-2.5 shrink-0 bg-surface">
          <button
            onClick={handleReset}
            className="h-9 px-3.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold text-txt-dim flex items-center gap-1.5 hover:border-border-hi hover:text-txt transition"
          >
            <RotateCcw size={14} /> Скинути все
          </button>

          <div className="flex-1" />

          <button
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-surface-2 border border-border text-xs font-semibold text-txt-dim hover:text-txt transition"
          >
            Закрити
          </button>
          <button
            onClick={handleSave}
            disabled={!!cropRect}
            className="h-9 px-5 rounded-lg bg-accent text-[#08090a] font-display text-xs font-bold flex items-center gap-1.5 hover:brightness-110 disabled:opacity-40 transition"
          >
            <Check size={15} /> Зберегти
          </button>
        </div>
      </div>
    </div>
  );
}
