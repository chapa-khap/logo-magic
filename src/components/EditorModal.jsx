import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Undo2,
  Redo2,
  Wand2,
  Crop,
  Eraser,
  Sparkles,
  Pipette,
  RotateCcw,
  Check,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  UserCheck,
  Minimize2,
} from 'lucide-react';
import {
  loadImage,
  floodFillRemoveBgCanvas,
  removeSmallAlphaIslands,
  standardizePortrait,
} from '../utils/imageProcessing';
import { fileToDataURL } from '../utils/geminiApi';
import InfoTooltip from './InfoTooltip';

const ZOOM_STEPS = [0.1, 0.15, 0.2, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8];

export default function EditorModal({ t, item, type = 'logo', notify, onClose, onSave }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const origImgRef = useRef(null);

  const extMatch = item.name.match(/\.[^.]+$/)?.[0] || '.png';
  const [editBaseName, setEditBaseName] = useState(item.name.replace(/\.[^.]+$/, ''));

  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [canvasDims, setCanvasDims] = useState({ w: 0, h: 0 });
  const [altHeld, setAltHeld] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [bgStyle, setBgStyle] = useState('checker');

  const [tool, setTool] = useState(null);
  const [wandTol, setWandTol] = useState(32);
  const [wandSmooth, setWandSmooth] = useState(2);
  const [wandContig, setWandContig] = useState(true);

  const [brushSize, setBrushSize] = useState(28);
  const [smartColor, setSmartColor] = useState('#ffffff');
  const [smartTol, setSmartTol] = useState(38);

  const [bgColor, setBgColor] = useState('#ffffff');
  const [pickingFor, setPickingFor] = useState(null);

  const [cropAspect, setCropAspect] = useState('1:1');
  const [cropRect, setCropRect] = useState(null);

  const [cursorPos, setCursorPos] = useState(null);
  const isPanning = useRef(false);
  const spaceDown = useRef(false);
  const panOrigin = useRef({ mx: 0, my: 0, px: 0, py: 0 });

  const isErasing = useRef(false);
  const lastErasePt = useRef(null);
  const cropAction = useRef(null);
  const wandHoverRaf = useRef(null);

  const clearOverlay = useCallback(() => {
    const ov = overlayRef.current;
    if (!ov) return;
    ov.getContext('2d').clearRect(0, 0, ov.width, ov.height);
  }, []);

  const syncOverlaySize = useCallback(() => {
    const c = canvasRef.current;
    const ov = overlayRef.current;
    if (!c || !ov) return;
    if (ov.width !== c.width || ov.height !== c.height) {
      ov.width = c.width;
      ov.height = c.height;
    }
    setCanvasDims({ w: c.width, h: c.height });
  }, []);

  const fitCanvas = useCallback(() => {
    const st = stageRef.current;
    const c = canvasRef.current;
    if (!st || !c || !c.width) return;
    const sw = st.clientWidth;
    const sh = st.clientHeight;
    const pad = 56;
    const z = Math.min((sw - pad) / c.width, (sh - pad) / c.height, 2);
    const clampedZ = Math.max(0.1, z);
    setZoom(clampedZ);
    setPan({
      x: Math.round((sw - c.width * clampedZ) / 2),
      y: Math.round((sh - c.height * clampedZ) / 2),
    });
  }, []);

  const zoomAtPoint = useCallback(
    (newZ, cx, cy) => {
      const clamped = Math.max(0.1, Math.min(8, newZ));
      setPan((prevPan) => {
        const imgX = (cx - prevPan.x) / zoom;
        const imgY = (cy - prevPan.y) / zoom;
        return {
          x: Math.round(cx - imgX * clamped),
          y: Math.round(cy - imgY * clamped),
        };
      });
      setZoom(clamped);
    },
    [zoom]
  );

  const stepZoom = useCallback(
    (dir) => {
      const st = stageRef.current;
      if (!st) return;
      const cx = st.clientWidth / 2;
      const cy = st.clientHeight / 2;
      let next = zoom;
      if (dir > 0) {
        next = ZOOM_STEPS.find((s) => s > zoom + 0.01) || 8;
      } else {
        next = [...ZOOM_STEPS].reverse().find((s) => s < zoom - 0.01) || 0.1;
      }
      zoomAtPoint(next, cx, cy);
    },
    [zoom, zoomAtPoint]
  );

  const pushSnapshot = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !c.width) return;
    syncOverlaySize();
    const ctx = c.getContext('2d');
    const snap = {
      w: c.width,
      h: c.height,
      data: ctx.getImageData(0, 0, c.width, c.height),
    };
    setHistory((prev) => {
      const sliced = prev.slice(0, histIdx + 1);
      const next = [...sliced, snap].slice(-35);
      setHistIdx(next.length - 1);
      return next;
    });
  }, [histIdx, syncOverlaySize]);

  const restoreSnapshot = useCallback(
    (snap) => {
      const c = canvasRef.current;
      if (!c || !snap) return;
      const sizeChanged = c.width !== snap.w || c.height !== snap.h;
      c.width = snap.w;
      c.height = snap.h;
      syncOverlaySize();
      clearOverlay();
      c.getContext('2d').putImageData(snap.data, 0, 0);
      if (sizeChanged) requestAnimationFrame(fitCanvas);
    },
    [fitCanvas, syncOverlaySize, clearOverlay]
  );

  const undo = useCallback(() => {
    if (histIdx <= 0) {
      notify(t.toastNothingUndo);
      return;
    }
    const nextIdx = histIdx - 1;
    setHistIdx(nextIdx);
    restoreSnapshot(history[nextIdx]);
    setCropRect(null);
  }, [histIdx, history, restoreSnapshot, notify, t]);

  const redo = useCallback(() => {
    if (histIdx >= history.length - 1) return;
    const nextIdx = histIdx + 1;
    setHistIdx(nextIdx);
    restoreSnapshot(history[nextIdx]);
    setCropRect(null);
  }, [histIdx, history, restoreSnapshot]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const src = item.result || (await fileToDataURL(item.file));
      const img = await loadImage(src);
      if (!mounted) return;
      origImgRef.current = img;

      const c = canvasRef.current;
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      syncOverlaySize();
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const d = ctx.getImageData(0, 0, 1, 1).data;
      if (d[3] > 200) {
        const hex =
          '#' +
          [d[0], d[1], d[2]]
            .map((v) => v.toString(16).padStart(2, '0'))
            .join('');
        setBgColor(hex);
        setSmartColor(hex);
      }

      const initialSnap = {
        w: c.width,
        h: c.height,
        data: ctx.getImageData(0, 0, c.width, c.height),
      };
      setHistory([initialSnap]);
      setHistIdx(0);
      requestAnimationFrame(fitCanvas);
    })();
    return () => {
      mounted = false;
    };
  }, [item, fitCanvas, syncOverlaySize]);

  useEffect(() => {
    clearOverlay();
    if (tool === 'crop') {
      const c = canvasRef.current;
      if (!c) return;
      let cw = c.width;
      let ch = c.height;
      if (cropAspect !== 'free') {
        const [aw, ah] = cropAspect.split(':').map(Number);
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
    } else {
      setCropRect(null);
    }
  }, [tool, cropAspect, clearOverlay]);

  const applyCrop = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !cropRect || cropRect.w < 8 || cropRect.h < 8) return;
    const rx = Math.max(0, Math.round(cropRect.x));
    const ry = Math.max(0, Math.round(cropRect.y));
    const rw = Math.min(c.width - rx, Math.round(cropRect.w));
    const rh = Math.min(c.height - ry, Math.round(cropRect.h));
    if (rw < 4 || rh < 4) return;

    const tmp = document.createElement('canvas');
    tmp.width = rw;
    tmp.height = rh;
    tmp.getContext('2d').drawImage(c, rx, ry, rw, rh, 0, 0, rw, rh);

    c.width = rw;
    c.height = rh;
    syncOverlaySize();
    c.getContext('2d').drawImage(tmp, 0, 0);

    setCropRect(null);
    setTool(null);
    pushSnapshot();
    requestAnimationFrame(fitCanvas);
    notify(t.toastCropApplied, 'ok');
  }, [cropRect, pushSnapshot, fitCanvas, notify, syncOverlaySize, t]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Alt') setAltHeld(true);
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        spaceDown.current = true;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === '[') {
        setBrushSize((s) => Math.max(2, s - 4));
      } else if (e.key === ']') {
        setBrushSize((s) => Math.min(180, s + 4));
      } else if (e.key === 'Enter' && tool === 'crop' && cropRect) {
        e.preventDefault();
        applyCrop();
      } else if (e.key === 'Escape') {
        if (pickingFor) setPickingFor(null);
        else if (tool) {
          setTool(null);
          clearOverlay();
        } else onClose();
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
  }, [undo, redo, tool, cropRect, pickingFor, onClose, applyCrop, clearOverlay]);

  useEffect(() => {
    const st = stageRef.current;
    if (!st) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = st.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.13 : 1 / 1.13;
      zoomAtPoint(zoom * factor, cx, cy);
    };
    st.addEventListener('wheel', onWheel, { passive: false });
    return () => st.removeEventListener('wheel', onWheel);
  }, [zoom, zoomAtPoint]);

  const clientToCanvas = (clientX, clientY) => {
    const st = stageRef.current;
    const rect = st.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const computeWandMask = (sx, sy) => {
    const c = canvasRef.current;
    const w = c.width;
    const h = c.height;
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;
    const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const si = (sy * w + sx) * 4;
    if (d[si + 3] < 10) return null;

    const sr = d[si];
    const sg = d[si + 1];
    const sb = d[si + 2];
    const tolSq = wandTol * wandTol * 3;
    const match = (i4) => {
      if (d[i4 + 3] === 0) return false;
      const dr = d[i4] - sr;
      const dg = d[i4 + 1] - sg;
      const db = d[i4 + 2] - sb;
      return dr * dr + dg * dg + db * db <= tolSq;
    };

    const mask = new Uint8Array(w * h);
    if (wandContig) {
      const q = new Int32Array(w * h);
      let head = 0;
      let tail = 0;
      const start = sy * w + sx;
      mask[start] = 1;
      q[tail++] = start;
      while (head < tail) {
        const cur = q[head++];
        const cx = cur % w;
        const nbs = [cur - 1, cur + 1, cur - w, cur + w];
        for (let k = 0; k < 4; k++) {
          const n = nbs[k];
          if (n < 0 || n >= w * h) continue;
          if (Math.abs((n % w) - cx) > 1) continue;
          if (!mask[n] && match(n * 4)) {
            mask[n] = 1;
            q[tail++] = n;
          }
        }
      }
    } else {
      for (let i = 0; i < w * h; i++) {
        if (match(i * 4)) mask[i] = 1;
      }
    }
    return mask;
  };

  const renderWandPreview = (sx, sy) => {
    const ov = overlayRef.current;
    if (!ov) return;
    const ctx = ov.getContext('2d');
    const w = ov.width;
    const h = ov.height;
    ctx.clearRect(0, 0, w, h);
    const mask = computeWandMask(sx, sy);
    if (!mask) return;

    const imgData = ctx.createImageData(w, h);
    const od = imgData.data;
    for (let i = 0; i < w * h; i++) {
      if (!mask[i]) continue;
      const x = i % w;
      const y = (i / w) | 0;
      const isBorder =
        x === 0 ||
        x === w - 1 ||
        y === 0 ||
        y === h - 1 ||
        !mask[i - 1] ||
        !mask[i + 1] ||
        !mask[i - w] ||
        !mask[i + w];

      const p = i * 4;
      if (isBorder) {
        od[p] = 255;
        od[p + 1] = 255;
        od[p + 2] = 255;
        od[p + 3] = 235;
      } else {
        od[p] = 220;
        od[p + 1] = 38;
        od[p + 2] = 38;
        od[p + 3] = 95;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  };

  const runMagicWand = (sx, sy) => {
    const c = canvasRef.current;
    const w = c.width;
    const h = c.height;
    const mask = computeWandMask(sx, sy);
    if (!mask) return;

    const ctx = c.getContext('2d');
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    if (wandSmooth > 0) {
      const r = wandSmooth;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sum = 0;
          let cnt = 0;
          for (let dy = -r; dy <= r; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -r; dx <= r; dx++) {
              const nx = x + dx;
              if (nx >= 0 && nx < w) {
                sum += mask[ny * w + nx];
                cnt++;
              }
            }
          }
          const ratio = sum / cnt;
          if (ratio > 0.04) {
            const idx = (y * w + x) * 4 + 3;
            d[idx] = Math.round(d[idx] * (1 - ratio));
          }
        }
      }
    } else {
      for (let i = 0; i < w * h; i++) {
        if (mask[i]) d[i * 4 + 3] = 0;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    removeSmallAlphaIslands(c, 0.0015);
    clearOverlay();
    pushSnapshot();
  };

  const eraseSegment = (p1, p2) => {
    const c = canvasRef.current;
    const ctx = c.getContext('2d');
    const rad = brushSize / 2;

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

    if (tool === 'smart') {
      const tr = parseInt(smartColor.slice(1, 3), 16);
      const tg = parseInt(smartColor.slice(3, 5), 16);
      const tb = parseInt(smartColor.slice(5, 7), 16);
      const distLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const steps = Math.max(1, Math.ceil(distLen / Math.max(1.5, rad * 0.3)));

      const minX = Math.max(0, Math.floor(Math.min(p1.x, p2.x) - rad - 2));
      const minY = Math.max(0, Math.floor(Math.min(p1.y, p2.y) - rad - 2));
      const maxX = Math.min(c.width - 1, Math.ceil(Math.max(p1.x, p2.x) + rad + 2));
      const maxY = Math.min(c.height - 1, Math.ceil(Math.max(p1.y, p2.y) + rad + 2));
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (bw <= 0 || bh <= 0) return;

      const imgData = ctx.getImageData(minX, minY, bw, bh);
      const d = imgData.data;

      for (let s = 0; s <= steps; s++) {
        const tVal = s / steps;
        const cx = p1.x + (p2.x - p1.x) * tVal;
        const cy = p1.y + (p2.y - p1.y) * tVal;

        const y0 = Math.max(minY, Math.floor(cy - rad));
        const y1 = Math.min(maxY, Math.ceil(cy + rad));
        const x0 = Math.max(minX, Math.floor(cx - rad));
        const x1 = Math.min(maxX, Math.ceil(cx + rad));

        for (let py = y0; py <= y1; py++) {
          for (let px = x0; px <= x1; px++) {
            const spatialDist = Math.hypot(px - cx, py - cy);
            if (spatialDist > rad) continue;

            const idx = ((py - minY) * bw + (px - minX)) * 4;
            if (d[idx + 3] === 0) continue;

            const colorDist = Math.sqrt(
              (d[idx] - tr) ** 2 + (d[idx + 1] - tg) ** 2 + (d[idx + 2] - tb) ** 2
            );
            if (colorDist <= smartTol) {
              const colorStrength =
                colorDist < smartTol * 0.65
                  ? 1
                  : 1 - (colorDist - smartTol * 0.65) / (smartTol * 0.35);
              const radialStrength =
                spatialDist < rad * 0.65
                  ? 1
                  : 1 - (spatialDist - rad * 0.65) / (rad * 0.35);
              const eraseFactor = Math.min(1, colorStrength * radialStrength);
              d[idx + 3] = Math.round(d[idx + 3] * (1 - eraseFactor));
            }
          }
        }
      }
      ctx.putImageData(imgData, minX, minY);
    }
  };

  const samplePixelHex = (pt) => {
    const c = canvasRef.current;
    const ix = Math.floor(pt.x);
    const iy = Math.floor(pt.y);
    if (ix < 0 || iy < 0 || ix >= c.width || iy >= c.height) return null;
    const p = c.getContext('2d').getImageData(ix, iy, 1, 1).data;
    if (p[3] < 10) return null;
    return (
      '#' +
      [p[0], p[1], p[2]]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
    );
  };

  const handleStageMouseDown = (e) => {
    if (e.button === 1 || spaceDown.current || (!tool && !pickingFor)) {
      isPanning.current = true;
      panOrigin.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
      return;
    }

    const pt = clientToCanvas(e.clientX, e.clientY);

    if (pickingFor || (e.altKey && (tool === 'smart' || tool === 'eraser'))) {
      const hex = samplePixelHex(pt);
      if (hex) {
        if (pickingFor === 'bg') setBgColor(hex);
        else {
          setSmartColor(hex);
          if (tool === 'eraser') setTool('smart');
        }
        notify(t.toastColorPicked(hex), 'ok');
      } else {
        notify(t.toastPickOpaque, 'err');
      }
      setPickingFor(null);
      return;
    }

    if (tool === 'wand') {
      runMagicWand(Math.floor(pt.x), Math.floor(pt.y));
      return;
    }

    if (tool === 'eraser' || tool === 'smart') {
      isErasing.current = true;
      lastErasePt.current = pt;
      eraseSegment(pt, pt);
    }
  };

  const handleStageMouseMove = (e) => {
    const st = stageRef.current;
    if (!st) return;
    const rect = st.getBoundingClientRect();
    setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    if (isPanning.current) {
      setPan({
        x: panOrigin.current.px + (e.clientX - panOrigin.current.mx),
        y: panOrigin.current.py + (e.clientY - panOrigin.current.my),
      });
      return;
    }

    if (isErasing.current && lastErasePt.current) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      eraseSegment(lastErasePt.current, pt);
      lastErasePt.current = pt;
      return;
    }

    if (tool === 'wand' && !pickingFor) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      if (wandHoverRaf.current) cancelAnimationFrame(wandHoverRaf.current);
      wandHoverRaf.current = requestAnimationFrame(() => {
        renderWandPreview(Math.floor(pt.x), Math.floor(pt.y));
      });
      return;
    }

    if (cropAction.current && cropRect) {
      const c = canvasRef.current;
      const act = cropAction.current;
      const dx = (e.clientX - act.startMx) / zoom;
      const dy = (e.clientY - act.startMy) / zoom;
      const s = act.startRect;

      if (act.type === 'move') {
        const nx = Math.max(0, Math.min(c.width - s.w, s.x + dx));
        const ny = Math.max(0, Math.min(c.height - s.h, s.y + dy));
        setCropRect({ ...s, x: nx, y: ny });
      } else {
        const dir = act.type;
        let ratio = null;
        if (cropAspect !== 'free') {
          const [aw, ah] = cropAspect.split(':').map(Number);
          ratio = aw / ah;
        } else if (e.shiftKey) {
          ratio = 1;
        }

        if (e.altKey) {
          const cx = s.x + s.w / 2;
          const cy = s.y + s.h / 2;
          let nw = s.w;
          let nh = s.h;
          if (dir.includes('e')) nw = s.w + dx * 2;
          if (dir.includes('w')) nw = s.w - dx * 2;
          if (dir.includes('s')) nh = s.h + dy * 2;
          if (dir.includes('n')) nh = s.h - dy * 2;

          nw = Math.max(24, nw);
          nh = Math.max(24, nh);

          if (ratio) {
            if (dir === 'n' || dir === 's') nw = nh * ratio;
            else nh = nw / ratio;
          }

          const maxHalfW = Math.min(cx, c.width - cx);
          const maxHalfH = Math.min(cy, c.height - cy);
          if (nw / 2 > maxHalfW) {
            nw = maxHalfW * 2;
            if (ratio) nh = nw / ratio;
          }
          if (nh / 2 > maxHalfH) {
            nh = maxHalfH * 2;
            if (ratio) nw = nh * ratio;
          }
          setCropRect({
            x: cx - nw / 2,
            y: cy - nh / 2,
            w: Math.max(20, nw),
            h: Math.max(20, nh),
          });
        } else {
          let left = s.x;
          let top = s.y;
          let right = s.x + s.w;
          let bottom = s.y + s.h;

          if (dir.includes('e')) right = Math.min(c.width, Math.max(left + 24, right + dx));
          if (dir.includes('w')) left = Math.max(0, Math.min(right - 24, left + dx));
          if (dir.includes('s')) bottom = Math.min(c.height, Math.max(top + 24, bottom + dy));
          if (dir.includes('n')) top = Math.max(0, Math.min(bottom - 24, top + dy));

          let nw = right - left;
          let nh = bottom - top;

          if (ratio) {
            if (dir === 'n' || dir === 's') {
              nw = nh * ratio;
              const cx = (left + right) / 2;
              left = cx - nw / 2;
              right = cx + nw / 2;
            } else {
              nh = nw / ratio;
              if (dir.includes('n')) top = bottom - nh;
              else bottom = top + nh;
            }

            if (left < 0) {
              left = 0;
              nw = right - left;
              nh = nw / ratio;
            }
            if (right > c.width) {
              right = c.width;
              nw = right - left;
              nh = nw / ratio;
            }
            if (top < 0) {
              top = 0;
              nh = bottom - top;
              nw = nh * ratio;
            }
            if (bottom > c.height) {
              bottom = c.height;
              nh = bottom - top;
              nw = nh * ratio;
            }

            if (dir.includes('w')) left = right - nw;
            else if (dir.includes('e')) right = left + nw;
            if (dir.includes('n')) top = bottom - nh;
            else bottom = top + nh;
          }

          setCropRect({
            x: left,
            y: top,
            w: Math.max(20, right - left),
            h: Math.max(20, bottom - top),
          });
        }
      }
    }
  };

  const handleStageMouseUp = () => {
    isPanning.current = false;
    cropAction.current = null;
    if (isErasing.current) {
      isErasing.current = false;
      lastErasePt.current = null;
      pushSnapshot();
    }
  };

  const handleAutoBustAlign = async () => {
    const c = canvasRef.current;
    const alignedUrl = await standardizePortrait(c.toDataURL('image/png'), {
      removeBg: false,
      autoBustCrop: true,
    });
    const img = await loadImage(alignedUrl);
    c.width = img.width;
    c.height = img.height;
    syncOverlaySize();
    c.getContext('2d').drawImage(img, 0, 0);
    pushSnapshot();
    requestAnimationFrame(fitCanvas);
    notify(t.toastAlignedChest, 'ok');
  };

  const handleTightSquareTrim = () => {
    const c = canvasRef.current;
    removeSmallAlphaIslands(c, 0.0015);
    const w = c.width;
    const h = c.height;
    const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const hasAlpha = d[3] < 40 || d[(w - 1) * 4 + 3] < 40;

    let minX = w;
    let maxX = -1;
    let minY = h;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      let rowHits = 0;
      let rMin = w;
      let rMax = -1;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const fg = hasAlpha
          ? d[i + 3] > 32
          : !(d[i] > 243 && d[i + 1] > 243 && d[i + 2] > 243) && d[i + 3] > 32;
        if (fg) {
          rowHits++;
          if (x < rMin) rMin = x;
          if (x > rMax) rMax = x;
        }
      }
      if (rowHits >= 2) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (rMin < minX) minX = rMin;
        if (rMax > maxX) maxX = rMax;
      }
    }

    if (maxX <= minX || maxY <= minY) return;
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const pad = type === 'portrait' ? 6 : 12;
    const side = Math.max(bw, bh) + pad;

    const tmp = document.createElement('canvas');
    tmp.width = side;
    tmp.height = side;
    const dx = Math.round((side - bw) / 2);
    const dy = type === 'portrait' ? side - bh : Math.round((side - bh) / 2);
    tmp.getContext('2d').drawImage(c, minX, minY, bw, bh, dx, dy, bw, bh);

    c.width = side;
    c.height = side;
    syncOverlaySize();
    c.getContext('2d').drawImage(tmp, 0, 0);
    pushSnapshot();
    requestAnimationFrame(fitCanvas);
    notify(t.toastTrimmed, 'ok');
  };

  const handleAutoBgRemove = () => {
    const c = canvasRef.current;
    floodFillRemoveBgCanvas(c, {
      tolerance: wandTol,
      smooth: wandSmooth,
      targetHex: bgColor,
    });
    pushSnapshot();
    notify(t.toastEdgeBgRemoved, 'ok');
  };

  const handleResetAll = () => {
    const img = origImgRef.current;
    const c = canvasRef.current;
    if (!img || !c) return;
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    syncOverlaySize();
    clearOverlay();
    c.getContext('2d').drawImage(img, 0, 0);
    setCropRect(null);
    setTool(null);
    pushSnapshot();
    requestAnimationFrame(fitCanvas);
    notify(t.toastResetOrig);
  };

  const handleSave = () => {
    if (tool === 'crop' && cropRect) {
      notify(t.toastFinishCropFirst, 'err');
      return;
    }
    const cleanBase =
      editBaseName.trim() || item.name.replace(/\.[^.]+$/, '') || 'image';
    const finalName = `${cleanBase}${extMatch}`;
    onSave(canvasRef.current.toDataURL('image/png'), finalName);
  };

  const canvasBgClass =
    bgStyle === 'checker'
      ? 'editor-checker-bg'
      : bgStyle === 'white'
      ? 'bg-white'
      : 'bg-[#09090b]';

  const showAltPipette = altHeld && (tool === 'eraser' || tool === 'smart');
  const showBrushCircle = (tool === 'eraser' || tool === 'smart') && cursorPos && !pickingFor && !showAltPipette;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.editorTitle}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-surface border border-border-hi rounded-card w-full max-w-[1460px] h-[92vh] flex flex-col overflow-hidden animate-panel-in">
        {/* TOP HEADER */}
        <div className="px-5 py-3 border-b border-border flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 shrink-0">
            <h2 className="text-[14px] font-semibold text-txt-strong">{t.editorTitle}</h2>
            <InfoTooltip text={t.editorShortcutsTooltip} />
          </div>

          {/* Editable File Name */}
          <div className="flex items-center max-w-[300px] w-full bg-surface-2 border border-border focus-within:border-accent rounded-control px-3 h-9 transition-ui">
            <input
              type="text"
              value={editBaseName}
              onChange={(e) => setEditBaseName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              aria-label={t.fileNamePlaceholder}
              placeholder={t.fileNamePlaceholder}
              className="w-full bg-transparent text-[13px] font-medium text-txt-strong focus:outline-none truncate"
            />
            <span className="text-[12px] text-txt-faint select-none ml-1">{extMatch}</span>
          </div>

          {canvasDims.w > 0 && (
            <span className="px-2.5 py-1 rounded-pill bg-surface-2 border border-border text-[11px] font-medium tabular-nums text-txt-dim">
              {canvasDims.w} × {canvasDims.h} px
            </span>
          )}

          <span className="text-[12px] text-txt-dim ml-auto tabular-nums">
            {t.historyStep(Math.max(1, histIdx + 1), Math.max(1, history.length))}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={undo}
              disabled={histIdx <= 0}
              className="h-9 px-3 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong disabled:opacity-35 flex items-center gap-1.5 transition-ui"
            >
              <Undo2 size={14} /> {t.undoBtn}
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={histIdx >= history.length - 1}
              className="h-9 px-3 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong disabled:opacity-35 flex items-center gap-1.5 transition-ui"
            >
              <Redo2 size={14} /> {t.redoBtn}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeBtn}
              className="h-9 w-9 rounded-control bg-surface-2 border border-border-hi text-txt-dim hover:text-txt-strong flex items-center justify-center transition-ui"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* WORKSPACE */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* STAGE */}
          <div
            ref={stageRef}
            onMouseDown={handleStageMouseDown}
            onMouseMove={handleStageMouseMove}
            onMouseUp={handleStageMouseUp}
            onMouseLeave={() => {
              setCursorPos(null);
              clearOverlay();
              handleStageMouseUp();
            }}
            className={`relative flex-1 overflow-hidden editor-stage-bg select-none ${
              pickingFor || tool === 'wand' || showAltPipette
                ? 'cursor-crosshair'
                : showBrushCircle
                ? 'cursor-none'
                : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            {/* TRANSFORMED CANVAS LAYER */}
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: '0 0',
              }}
              className={`absolute top-0 left-0 shadow-[0_12px_40px_rgba(0,0,0,0.65)] ring-1 ring-white/15 ${canvasBgClass}`}
            >
              <canvas
                ref={canvasRef}
                className={`block transition-all ${
                  tool === 'crop' && cropRect ? 'brightness-[0.42]' : ''
                }`}
                style={{ imageRendering: zoom > 2.5 ? 'pixelated' : 'auto' }}
              />
              <canvas
                ref={overlayRef}
                className="pointer-events-none absolute inset-0 block"
                style={{ imageRendering: zoom > 2.5 ? 'pixelated' : 'auto' }}
              />

              {/* CROP OVERLAY */}
              {tool === 'crop' && cropRect && (
                <div
                  style={{
                    left: cropRect.x,
                    top: cropRect.y,
                    width: cropRect.w,
                    height: cropRect.h,
                    backdropFilter: 'brightness(2.38)',
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    cropAction.current = {
                      type: 'move',
                      startMx: e.clientX,
                      startMy: e.clientY,
                      startRect: { ...cropRect },
                    };
                  }}
                  className="absolute border-2 border-accent cursor-move"
                >
                  <div className="pointer-events-none absolute -top-7 left-0 px-2 py-0.5 rounded bg-black/85 border border-accent/60 text-[11px] font-semibold tabular-nums text-white whitespace-nowrap">
                    {cropAspect === "free" ? t.cropFree : cropAspect} · {Math.round(cropRect.w)} × {Math.round(cropRect.h)} px
                  </div>
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {[...Array(9)].map((_, idx) => (
                      <div key={idx} className="border border-white/25" />
                    ))}
                  </div>

                  {['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((dir) => {
                    const posMap = {
                      nw: '-top-1.5 -left-1.5 cursor-nwse-resize',
                      n: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                      ne: '-top-1.5 -right-1.5 cursor-nesw-resize',
                      e: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize',
                      se: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
                      s: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
                      sw: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                      w: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize',
                    };
                    return (
                      <div
                        key={dir}
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          cropAction.current = {
                            type: dir,
                            startMx: e.clientX,
                            startMy: e.clientY,
                            startRect: { ...cropRect },
                          };
                        }}
                        style={{
                          transform: `scale(${1 / zoom})`,
                          transformOrigin: 'center',
                        }}
                        className={`absolute w-3.5 h-3.5 bg-accent border border-white rounded-sm ${posMap[dir]}`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* BRUSH CURSOR RING */}
            {showBrushCircle && (
              <div
                style={{
                  left: cursorPos.x,
                  top: cursorPos.y,
                  width: Math.max(6, brushSize * zoom),
                  height: Math.max(6, brushSize * zoom),
                  transform: 'translate(-50%, -50%)',
                }}
                className={`pointer-events-none absolute rounded-pill border-2 flex items-center justify-center ${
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

            {/* BOTTOM FLOATING ZOOM & BACKDROP BAR */}
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-surface/95 backdrop-blur-md border border-border-hi rounded-pill px-3.5 py-1.5 flex items-center gap-2 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => stepZoom(-1)}
                aria-label="Zoom out"
                className="w-7 h-7 flex items-center justify-center rounded-pill hover:bg-surface-2 text-txt-dim hover:text-txt-strong"
              >
                <ZoomOut size={14} />
              </button>
              <span className="text-[12px] font-semibold tabular-nums w-12 text-center text-txt-strong">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => stepZoom(1)}
                aria-label="Zoom in"
                className="w-7 h-7 flex items-center justify-center rounded-pill hover:bg-surface-2 text-txt-dim hover:text-txt-strong"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                onClick={fitCanvas}
                aria-label="Fit canvas to view"
                className="w-7 h-7 flex items-center justify-center rounded-pill hover:bg-surface-2 text-txt-dim hover:text-txt-strong"
              >
                <Maximize2 size={13} />
              </button>

              <div className="h-4 w-px bg-border-hi mx-1" aria-hidden="true" />

              {[
                ['checker', 'Checker'],
                ['white', 'White'],
                ['dark', 'Dark'],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-label={`${t.bgPreviewLabel}: ${label}`}
                  onClick={() => setBgStyle(k)}
                  className={`w-5 h-5 rounded-pill border ${
                    bgStyle === k ? 'border-accent ring-2 ring-accent/40' : 'border-border-hi'
                  } ${
                    k === 'checker'
                      ? 'editor-checker-bg'
                      : k === 'white'
                      ? 'bg-white'
                      : 'bg-[#09090b]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* RIGHT SIDEBAR */}
          <aside className="w-[330px] shrink-0 bg-surface border-l border-border p-4 overflow-y-auto flex flex-col gap-4">
            {/* Quick Standardization */}
            <div className="space-y-2 pb-3.5 border-b border-border">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-txt-strong">
                  {t.autoAlignSection}
                </span>
                <InfoTooltip text={t.autoAlignTooltip} />
              </div>
              <button
                type="button"
                onClick={handleAutoBustAlign}
                className="w-full h-9 px-3 rounded-control bg-accent-soft border border-accent/40 text-txt-strong text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:border-accent transition-ui"
              >
                <UserCheck size={14} className="text-accent-txt" />
                <span>{t.alignChestBtn}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleTightSquareTrim}
                  className="h-9 px-2.5 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong hover:border-accent flex items-center justify-center gap-1.5 transition-ui"
                >
                  <Minimize2 size={13} />
                  <span className="truncate">{t.trimEdgesBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAutoBgRemove}
                  className="h-9 px-2.5 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong hover:border-accent flex items-center justify-center gap-1.5 transition-ui"
                >
                  <Sparkles size={13} />
                  <span className="truncate">{t.removeEdgeBgBtn}</span>
                </button>
              </div>
            </div>

            {/* Manual Tools */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-txt-strong">
                  {t.toolsSection}
                </span>
                <InfoTooltip text={t.toolsTooltip} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'wand', label: t.toolWand, Icon: Wand2 },
                  { id: 'crop', label: t.toolCrop, Icon: Crop },
                  { id: 'eraser', label: t.toolEraser, Icon: Eraser },
                  { id: 'smart', label: t.toolSmartEraser, Icon: Sparkles },
                ].map(({ id, label, Icon }) => {
                  const active = tool === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTool((cur) => (cur === id ? null : id))}
                      className={`h-10 px-2.5 rounded-control border text-[12px] font-medium flex items-center gap-2 transition-ui ${
                        active
                          ? 'border-accent bg-accent-soft text-txt-strong font-semibold'
                          : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi hover:text-txt-strong'
                      }`}
                    >
                      <Icon size={14} className={active ? 'text-accent-txt' : ''} />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Brush & Smart Eraser Panel */}
            {(tool === 'eraser' || tool === 'smart') && (
              <div className="space-y-3 p-3.5 rounded-control bg-surface-2 border border-border">
                <div className="flex items-center justify-between text-[12px]">
                  <div className="flex items-center gap-1.5 text-txt-dim">
                    <span>{t.brushSizeLabel}</span>
                    <InfoTooltip text={t.brushTooltip} />
                  </div>
                  <span className="font-semibold tabular-nums text-txt-strong">
                    {brushSize} px
                  </span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="160"
                  value={brushSize}
                  aria-label={t.brushSizeLabel}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-full"
                />

                {tool === 'smart' && (
                  <>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[12px] text-txt-dim">{t.targetColorLabel}:</span>
                      <input
                        type="color"
                        value={smartColor}
                        aria-label={t.targetColorLabel}
                        onChange={(e) => setSmartColor(e.target.value)}
                        className="w-7 h-7 rounded border border-border-hi cursor-pointer bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPickingFor((p) => (p === 'smart' ? null : 'smart'))
                        }
                        className={`flex-1 h-8 px-2.5 rounded-control border text-[11px] font-medium flex items-center justify-center gap-1 transition-ui ${
                          pickingFor === 'smart'
                            ? 'border-accent bg-accent-soft text-txt-strong'
                            : 'border-border-hi bg-surface text-txt-dim hover:text-txt-strong'
                        }`}
                      >
                        <Pipette size={12} /> {t.sampleAltClick}
                      </button>
                    </div>

                    <div>
                      <div className="flex justify-between text-[12px] text-txt-dim mb-1">
                        <span>{t.colorToleranceLabel}</span>
                        <span className="font-semibold tabular-nums text-txt-strong">
                          {smartTol}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="110"
                        value={smartTol}
                        aria-label={t.colorToleranceLabel}
                        onChange={(e) => setSmartTol(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Magic Wand & Edge BG Panel */}
            <div className="space-y-3 p-3.5 rounded-control bg-surface-2 border border-border">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-txt-strong">
                  {t.wandSection}
                </span>
                <InfoTooltip text={t.wandTooltip} />
              </div>

              <div>
                <div className="flex justify-between text-[12px] text-txt-dim mb-1">
                  <span>{t.wandTolerance}</span>
                  <span className="font-semibold tabular-nums text-txt-strong">{wandTol}</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="110"
                  value={wandTol}
                  aria-label={t.wandTolerance}
                  onChange={(e) => setWandTol(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[12px] text-txt-dim mb-1">
                  <span>{t.edgeSmoothing}</span>
                  <span className="font-semibold tabular-nums text-txt-strong">
                    {wandSmooth} px
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="6"
                  value={wandSmooth}
                  aria-label={t.edgeSmoothing}
                  onChange={(e) => setWandSmooth(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <label className="flex items-center gap-2 text-[12px] text-txt cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wandContig}
                  onChange={(e) => setWandContig(e.target.checked)}
                  className="accent-accent w-4 h-4 rounded"
                />
                <span>{t.contiguousOnly}</span>
              </label>

              <div className="flex items-center gap-2 pt-1 border-t border-border">
                <span className="text-[12px] text-txt-dim">{t.edgeBgColor}:</span>
                <input
                  type="color"
                  value={bgColor}
                  aria-label={t.edgeBgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-7 h-7 rounded border border-border-hi cursor-pointer bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setPickingFor((p) => (p === 'bg' ? null : 'bg'))}
                  className={`flex-1 h-8 px-2.5 rounded-control border text-[11px] font-medium flex items-center justify-center gap-1 transition-ui ${
                    pickingFor === 'bg'
                      ? 'border-accent bg-accent-soft text-txt-strong'
                      : 'border-border-hi bg-surface text-txt-dim hover:text-txt-strong'
                  }`}
                >
                  <Pipette size={12} /> {t.eyedropperBtn}
                </button>
              </div>
            </div>

            {/* Crop Aspect Panel */}
            {tool === 'crop' && (
              <div className="space-y-2.5 p-3.5 rounded-control bg-surface-2 border border-accent/50">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-txt-strong">
                    {t.cropSection}
                  </span>
                  <InfoTooltip text={t.cropTooltip} />
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    ['1:1', '1:1'],
                    ['4:5', '4:5'],
                    ['2:1', '2:1'],
                    ['free', t.cropFree],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCropAspect(val)}
                      className={`h-8 rounded-pill border text-[11px] font-semibold transition-ui ${
                        cropAspect === val
                          ? 'bg-pill-bg text-pill-txt border-transparent'
                          : 'border-border-hi bg-surface text-txt-dim hover:text-txt-strong'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={applyCrop}
                  className="w-full h-9 rounded-control bg-accent hover:bg-accent-hover text-white font-semibold text-[12px] flex items-center justify-center gap-1.5 transition-ui"
                >
                  <Check size={14} /> {t.applyCropBtn}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCropRect(null);
                    setTool(null);
                  }}
                  className="w-full h-8 rounded-control border border-border-hi text-[12px] text-txt-dim hover:text-txt-strong transition-ui"
                >
                  {t.cancelCropBtn}
                </button>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="mt-auto pt-3 border-t border-border space-y-2">
              <button
                type="button"
                onClick={handleResetAll}
                className="w-full h-10 rounded-control border border-border-hi text-[12px] font-medium text-txt-dim hover:text-txt-strong flex items-center justify-center gap-1.5 transition-ui"
              >
                <RotateCcw size={13} /> {t.resetAllBtn}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="w-full h-11 rounded-control bg-accent hover:bg-accent-hover text-white font-semibold text-[13px] flex items-center justify-center gap-2 transition-ui"
              >
                <Check size={16} /> {t.saveChangesBtn}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
