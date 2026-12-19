import React, { useEffect, useRef, useState } from 'react';
import { User, FlipHorizontal, Trash2, Download, Edit3, RotateCcw } from 'lucide-react';
import { loadImage } from '../utils/imageProcessing';

export default function MatchupTab({
  leftSlot,
  rightSlot,
  onLoadFile,
  onClearSlot,
  onOpenResultInEditor,
  notify,
}) {
  const resultCanvasRef = useRef(null);

  const [leftCfg, setLeftCfg] = useState({ flipped: false, scale: 1, dy: 0 });
  const [rightCfg, setRightCfg] = useState({ flipped: false, scale: 1, dy: 0 });

  const [gap, setGap] = useState(0); // -50% .. +30%
  const [bgMode, setBgMode] = useState('transparent'); // 'transparent' | 'white' | 'black' | 'custom'
  const [bgColor, setBgColor] = useState('#ffffff');
  const [ratio, setRatio] = useState('free'); // 'free' | '2:1' | '1:1'

  const [leftImg, setLeftImg] = useState(null);
  const [rightImg, setRightImg] = useState(null);

  useEffect(() => {
    if (!leftSlot) { setLeftImg(null); return; }
    loadImage(leftSlot).then(setLeftImg).catch(() => setLeftImg(null));
  }, [leftSlot]);

  useEffect(() => {
    if (!rightSlot) { setRightImg(null); return; }
    loadImage(rightSlot).then(setRightImg).catch(() => setRightImg(null));
  }, [rightSlot]);

  // Render composite canvas
  useEffect(() => {
    const rc = resultCanvasRef.current;
    if (!rc) return;
    const slotSize = 1024;
    const gapPx = Math.round((slotSize * gap) / 100);
    let totalW = Math.max(128, slotSize * 2 + gapPx);
    let totalH = slotSize;
    if (ratio === '2:1') totalH = Math.round(totalW / 2);
    else if (ratio === '1:1') totalH = totalW;

    rc.width = totalW;
    rc.height = totalH;
    const ctx = rc.getContext('2d');
    ctx.clearRect(0, 0, totalW, totalH);

    if (bgMode !== 'transparent') {
      ctx.fillStyle = bgMode === 'white' ? '#ffffff' : bgMode === 'black' ? '#111111' : bgColor;
      ctx.fillRect(0, 0, totalW, totalH);
    }

    const midX = totalW / 2;

    const drawSide = (img, cfg, slotX, clipX, clipW) => {
      if (!img) return;
      const baseScale = Math.min(slotSize / img.width, totalH / img.height);
      const s = baseScale * cfg.scale;
      const pw = img.width * s;
      const ph = img.height * s;
      const ox = slotX + (slotSize - pw) / 2;
      // Flush bottom alignment by default + user vertical offset
      const oy = totalH - ph + (cfg.dy / 100) * totalH;

      ctx.save();
      ctx.beginPath();
      ctx.rect(clipX, 0, clipW, totalH);
      ctx.clip();
      if (cfg.flipped) {
        ctx.translate(ox + pw, oy);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, pw, ph);
      } else {
        ctx.drawImage(img, ox, oy, pw, ph);
      }
      ctx.restore();
    };

    if (gapPx >= 0) {
      drawSide(leftImg, leftCfg, 0, 0, slotSize);
      drawSide(rightImg, rightCfg, slotSize + gapPx, slotSize + gapPx, slotSize);
    } else {
      drawSide(leftImg, leftCfg, 0, 0, midX);
      drawSide(rightImg, rightCfg, slotSize + gapPx, midX, totalW - midX);
    }
  }, [leftImg, rightImg, leftCfg, rightCfg, gap, bgMode, bgColor, ratio]);

  // Autocrop non-empty bounds on export
  const buildCroppedOutput = () => {
    const rc = resultCanvasRef.current;
    if (!rc) return null;
    if (bgMode !== 'transparent') return rc.toDataURL('image/png');

    const w = rc.width, h = rc.height;
    const d = rc.getContext('2d').getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return rc.toDataURL('image/png');

    const pad = 12;
    let x0 = Math.max(0, minX - pad);
    let y0 = Math.max(0, minY - pad);
    let cw = Math.min(w - x0, maxX - minX + 1 + pad * 2);
    // Keep bottom flush (no extra empty space below chest!)
    let ch = Math.min(h - y0, maxY - y0 + 1);

    if (ratio === '2:1') {
      if (cw / ch < 2) {
        const targetW = Math.round(ch * 2);
        x0 = Math.max(0, Math.round((minX + maxX) / 2 - targetW / 2));
        cw = Math.min(w - x0, targetW);
      }
    } else if (ratio === '1:1') {
      const side = Math.max(cw, ch);
      x0 = Math.max(0, Math.round((minX + maxX) / 2 - side / 2));
      cw = Math.min(w - x0, side);
      ch = Math.min(h - y0, side);
    }

    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    out.getContext('2d').drawImage(rc, x0, y0, cw, ch, 0, 0, cw, ch);
    return out.toDataURL('image/png');
  };

  const handleDownload = () => {
    if (!leftImg && !rightImg) {
      notify('Спочатку додайте гравців');
      return;
    }
    const url = buildCroppedOutput();
    const a = document.createElement('a');
    a.href = url;
    a.download = 'matchup.png';
    a.click();
    notify('Пару гравців збережено ✓', 'ok');
  };

  const renderPlayerCard = (side, label, slotSrc, cfg, setCfg) => {
    const inputId = `mu-file-${side}`;
    return (
      <div className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-3">
        <div className="text-[11px] font-bold tracking-wider uppercase text-txt-faint">
          {label}
        </div>

        <label
          htmlFor={!slotSrc ? inputId : undefined}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f && f.type.startsWith('image/')) onLoadFile(side, f);
          }}
          className={`aspect-square rounded-lg border-2 flex flex-col items-center justify-center overflow-hidden transition ${
            slotSrc
              ? 'border-border-hi checker-bg p-2'
              : 'border-dashed border-border bg-surface-2 hover:border-accent cursor-pointer p-4 text-center'
          }`}
        >
          {slotSrc ? (
            <img src={slotSrc} alt={label} className="max-w-full max-h-full object-contain" />
          ) : (
            <>
              <User size={34} className="text-txt-faint mb-2" />
              <span className="text-xs text-txt-dim">Клікніть або перетягніть</span>
              <span className="text-[11px] text-txt-faint mt-1">PNG, JPG, WEBP · Ctrl+V</span>
            </>
          )}
        </label>

        <input
          id={inputId}
          type="file"
          accept=".png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) onLoadFile(side, e.target.files[0]);
            e.target.value = '';
          }}
        />

        {slotSrc && (
          <div className="space-y-2.5 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-txt-dim">
                <span>Масштаб</span>
                <span className="font-mono">{Math.round(cfg.scale * 100)}%</span>
              </div>
              <input
                type="range"
                min="60"
                max="150"
                value={Math.round(cfg.scale * 100)}
                onChange={(e) => setCfg({ ...cfg, scale: Number(e.target.value) / 100 })}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-txt-dim">
                <span>Висота (зсув)</span>
                <span className="font-mono">{cfg.dy}%</span>
              </div>
              <input
                type="range"
                min="-30"
                max="30"
                value={cfg.dy}
                onChange={(e) => setCfg({ ...cfg, dy: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                onClick={() => setCfg({ ...cfg, flipped: !cfg.flipped })}
                className={`flex-1 h-8 px-2 rounded border text-xs font-medium flex items-center justify-center gap-1 transition ${
                  cfg.flipped
                    ? 'border-accent text-accent bg-accent/10'
                    : 'border-border bg-surface-2 text-txt-dim hover:border-accent'
                }`}
              >
                <FlipHorizontal size={13} /> Дзеркало
              </button>

              <button
                onClick={() => setCfg({ flipped: false, scale: 1, dy: 0 })}
                className="h-8 px-2.5 rounded border border-border bg-surface-2 text-txt-dim hover:text-txt transition"
                title="Скинути позицію"
              >
                <RotateCcw size={13} />
              </button>

              <button
                onClick={() => {
                  setCfg({ flipped: false, scale: 1, dy: 0 });
                  onClearSlot(side);
                }}
                className="h-8 px-2.5 rounded border border-error/40 bg-surface-2 text-error/80 hover:bg-error/10 hover:text-error transition"
                title="Очистити слот"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr_270px] xl:grid-cols-[300px_1fr_300px] gap-4 items-start">
      {/* LEFT PLAYER */}
      {renderPlayerCard('left', 'Гравець 1 (ліворуч)', leftSlot, leftCfg, setLeftCfg)}

      {/* CENTER PREVIEW & CONTROLS */}
      <div className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-4 min-w-0">
        <div className="text-[11px] font-bold tracking-wider uppercase text-accent text-center">
          Результат пари гравців
        </div>

        {/* Settings Bar */}
        <div className="p-3.5 rounded-lg bg-surface-2 border border-border space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-txt-dim w-40 shrink-0">Відступ / перекриття:</span>
            <input
              type="range"
              min="-50"
              max="30"
              value={gap}
              onChange={(e) => setGap(Number(e.target.value))}
              className="flex-1 min-w-[120px]"
            />
            <span className="font-mono text-xs text-txt w-11 text-right">{gap}%</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-txt-dim w-40 shrink-0">Фон:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                ['transparent', 'Прозорий'],
                ['white', 'Білий'],
                ['black', 'Чорний'],
              ].map(([m, lbl]) => (
                <button
                  key={m}
                  onClick={() => setBgMode(m)}
                  className={`h-7 px-2.5 rounded border text-xs transition ${
                    bgMode === m
                      ? 'border-accent bg-accent/15 text-accent font-semibold'
                      : 'border-border bg-surface text-txt-dim hover:border-border-hi'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              <input
                type="color"
                value={bgColor}
                onChange={(e) => {
                  setBgColor(e.target.value);
                  setBgMode('custom');
                }}
                className="w-7 h-7 rounded border border-border bg-transparent cursor-pointer"
                title="Власний колір фону"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-txt-dim w-40 shrink-0">Формат:</span>
            <div className="flex gap-1.5">
              {[
                ['free', 'Авто (щільний)'],
                ['2:1', '2 : 1'],
                ['1:1', '1 : 1'],
              ].map(([r, lbl]) => (
                <button
                  key={r}
                  onClick={() => setRatio(r)}
                  className={`h-7 px-2.5 rounded border text-xs transition ${
                    ratio === r
                      ? 'border-accent bg-accent/15 text-accent font-semibold'
                      : 'border-border bg-surface text-txt-dim hover:border-border-hi'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Result Preview */}
        <div className="w-full min-h-[280px] max-h-[480px] rounded-lg border border-border checker-bg flex items-center justify-center overflow-hidden relative p-3">
          <canvas
            ref={resultCanvasRef}
            className="max-w-full max-h-[440px] object-contain block"
          />
          {!leftImg && !rightImg && (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-txt-faint p-4 text-center pointer-events-none">
              Завантажте гравців або перекиньте готовий портрет кнопкою «У пару»
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 justify-center">
          <button
            onClick={handleDownload}
            disabled={!leftImg && !rightImg}
            className="h-9 px-5 rounded bg-accent text-[#08090a] font-bold text-xs flex items-center gap-1.5 hover:brightness-110 disabled:opacity-40 transition"
          >
            <Download size={14} /> Завантажити PNG
          </button>

          <button
            onClick={() => {
              if (!leftImg && !rightImg) return;
              const url = buildCroppedOutput();
              onOpenResultInEditor(url);
            }}
            disabled={!leftImg && !rightImg}
            className="h-9 px-4 rounded bg-surface-2 border border-border text-xs font-semibold text-txt-dim flex items-center gap-1.5 hover:border-accent hover:text-accent disabled:opacity-40 transition"
          >
            <Edit3 size={14} /> Допрацювати в Редакторі
          </button>
        </div>
      </div>

      {/* RIGHT PLAYER */}
      {renderPlayerCard('right', 'Гравець 2 (праворуч)', rightSlot, rightCfg, setRightCfg)}
    </div>
  );
}
