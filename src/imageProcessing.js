// Load an image from URL or DataURL
export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не вдалося завантажити зображення'));
    img.src = src;
  });
}

// Flood-fill background removal from edges with smoothing
export function floodFillRemoveBgCanvas(canvas, { tolerance = 38, smooth = 2, targetHex = null } = {}) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let sr, sg, sb;
  if (targetHex) {
    sr = parseInt(targetHex.slice(1, 3), 16);
    sg = parseInt(targetHex.slice(3, 5), 16);
    sb = parseInt(targetHex.slice(5, 7), 16);
  } else {
    // Sample corners and top/side edges (avoid bottom center where athlete chest sits!)
    const pts = [
      [0, 0], [w - 1, 0], [w >> 1, 0],
      [0, h >> 2], [w - 1, h >> 2],
      [0, h >> 1], [w - 1, h >> 1]
    ];
    let rSum = 0, gSum = 0, bSum = 0, count = 0;
    for (const [px, py] of pts) {
      const idx = (py * w + px) * 4;
      if (d[idx + 3] > 200) {
        rSum += d[idx]; gSum += d[idx + 1]; bSum += d[idx + 2]; count++;
      }
    }
    if (count === 0) return canvas;
    sr = Math.round(rSum / count);
    sg = Math.round(gSum / count);
    sb = Math.round(bSum / count);
  }

  const dist = (i4) => {
    const dr = d[i4] - sr;
    const dg = d[i4 + 1] - sg;
    const db = d[i4 + 2] - sb;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const mask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0, qTail = 0;

  // Seed top, left, right edges, and bottom corners
  for (let x = 0; x < w; x++) {
    if (!mask[x] && dist(x * 4) <= tolerance) { mask[x] = 1; queue[qTail++] = x; }
  }
  for (let y = 1; y < h; y++) {
    const l = y * w;
    if (!mask[l] && dist(l * 4) <= tolerance) { mask[l] = 1; queue[qTail++] = l; }
    const r = y * w + (w - 1);
    if (!mask[r] && dist(r * 4) <= tolerance) { mask[r] = 1; queue[qTail++] = r; }
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x0 = idx % w;
    const neighbors = [idx - 1, idx + 1, idx - w, idx + w];
    for (let k = 0; k < 4; k++) {
      const n = neighbors[k];
      if (n < 0 || n >= w * h) continue;
      const nx = n % w;
      if (Math.abs(nx - x0) > 1) continue;
      if (!mask[n] && dist(n * 4) <= tolerance) {
        mask[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  if (smooth > 0) {
    const blur = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        for (let dy = -smooth; dy <= smooth; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -smooth; dx <= smooth; dx++) {
            const nx = x + dx;
            if (nx >= 0 && nx < w) { sum += mask[ny * w + nx]; cnt++; }
          }
        }
        blur[y * w + x] = sum / cnt;
      }
    }
    for (let i = 0; i < w * h; i++) {
      if (blur[i] > 0.04) {
        d[i * 4 + 3] = Math.round(d[i * 4 + 3] * (1 - blur[i]));
      }
    }
  } else {
    for (let i = 0; i < w * h; i++) {
      if (mask[i]) d[i * 4 + 3] = 0;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

// Browser BG removal for Logos (file -> trimmed PNG dataURL)
export async function browserRemoveBgFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    floodFillRemoveBgCanvas(c, { tolerance: 42, smooth: 2 });
    return await autoTrimDataURL(c.toDataURL('image/png'), 'transparent', true);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Auto-trim transparent or white borders
export async function autoTrimDataURL(dataURL, mode = 'transparent', padBottom = false) {
  const img = await loadImage(dataURL);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const w = c.width, h = c.height;

  const isBG = (x, y) => {
    const i = (y * w + x) * 4;
    if (mode === 'transparent') return d[i + 3] < 12;
    return d[i] > 242 && d[i + 1] > 242 && d[i + 2] > 242 && d[i + 3] > 200;
  };

  let minX = w, maxX = 0, minY = h, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isBG(x, y)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY || (maxX - minX < 10) || (maxY - minY < 10)) return dataURL;

  const pad = 4;
  const tx = Math.max(0, minX - pad);
  const ty = Math.max(0, minY - pad);
  const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
  const th = Math.min(h - ty, maxY - minY + 1 + pad + (padBottom ? pad : 0));

  const out = document.createElement('canvas');
  out.width = tw;
  out.height = th;
  out.getContext('2d').drawImage(c, tx, ty, tw, th, 0, 0, tw, th);
  return out.toDataURL('image/png');
}

/**
 * STANDARDIZE PLAYER PORTRAIT (1024x1024, Transparent BG, Uniform Bust Scale!)
 * Solves two AI issues automatically:
 * 1. Removes white/light background around the athlete so all portraits have clean alpha.
 * 2. Detects head top, head width (crown to neck), and shoulders silhouette.
 *    If Gemini generated a torso/waist-up shot instead of collarbone-up, it automatically
 *    crops off the lower torso and scales the athlete so head & shoulders match a uniform template!
 */
export async function standardizePlayerPortrait(dataURL, { removeBg = true, autoBustCrop = true } = {}) {
  const img = await loadImage(dataURL);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);

  if (removeBg) {
    floodFillRemoveBgCanvas(c, { tolerance: 36, smooth: 2 });
  }

  if (!autoBustCrop) {
    return c.toDataURL('image/png');
  }

  const w = c.width, h = c.height;
  const d = ctx.getImageData(0, 0, w, h).data;

  // Compute row-by-row horizontal span of non-transparent (or non-white) pixels
  const rowMinX = new Int32Array(h).fill(w);
  const rowMaxX = new Int32Array(h).fill(-1);
  let topY = -1, bottomY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const isFg = removeBg ? d[i + 3] > 25 : !(d[i] > 244 && d[i + 1] > 244 && d[i + 2] > 244);
      if (isFg) {
        if (x < rowMinX[y]) rowMinX[y] = x;
        if (x > rowMaxX[y]) rowMaxX[y] = x;
      }
    }
    if (rowMaxX[y] >= rowMinX[y]) {
      if (topY === -1) topY = y;
      bottomY = y;
    }
  }

  if (topY === -1 || bottomY - topY < 40) {
    return c.toDataURL('image/png');
  }

  const subjH = bottomY - topY + 1;

  // Analyze width profile from topY downwards to estimate head width
  // Head typically occupies the top 12%..38% of a bust, or 10%..25% of a half-body shot.
  // Look for the local maximum width in the upper segment before shoulders widen sharply.
  const widths = new Int32Array(h);
  for (let y = topY; y <= bottomY; y++) {
    widths[y] = rowMaxX[y] >= rowMinX[y] ? (rowMaxX[y] - rowMinX[y] + 1) : 0;
  }

  // Find head width by scanning downwards from topY:
  // Head widens quickly to temples/ears, stays ~constant, then either narrows slightly at neck or jumps 1.8x+ at shoulders.
  let headWidth = 0;
  let shoulderStartY = -1;
  const maxScanY = Math.min(bottomY, topY + Math.round(subjH * 0.65));

  // Measure characteristic width in the upper head zone (topY + 8% to 22% of canvas height)
  const sampleStart = Math.min(bottomY, topY + Math.max(8, Math.round(subjH * 0.08)));
  const sampleEnd = Math.min(bottomY, topY + Math.max(20, Math.round(subjH * 0.24)));
  let sumHeadW = 0, cntHeadW = 0, sumCenterX = 0;

  for (let y = sampleStart; y <= sampleEnd; y++) {
    if (widths[y] > 0) {
      sumHeadW += widths[y];
      sumCenterX += (rowMinX[y] + rowMaxX[y]) / 2;
      cntHeadW++;
    }
  }
  headWidth = cntHeadW > 0 ? sumHeadW / cntHeadW : w * 0.3;
  const headCenterX = cntHeadW > 0 ? sumCenterX / cntHeadW : w / 2;

  // Detect where shoulders expand (> 1.45 * headWidth)
  for (let y = sampleStart; y <= maxScanY; y++) {
    if (widths[y] > headWidth * 1.48) {
      shoulderStartY = y;
      break;
    }
  }

  // Determine ideal cut height from top of head:
  // Standard head-to-collarbone bust height is ~2.15 * headWidth (or ~1.55 * (shoulderStartY - topY)).
  let targetBustH;
  if (shoulderStartY !== -1 && (shoulderStartY - topY) > headWidth * 0.7) {
    const headAndNeckH = shoulderStartY - topY;
    targetBustH = Math.round(headAndNeckH * 1.58);
  } else {
    targetBustH = Math.round(headWidth * 2.15);
  }

  // Clamp targetBustH so we never cut higher than actual content if it's already a tight bust,
  // unless it's clearly a long torso shot (subjH > targetBustH * 1.12).
  const cutBottomY = (subjH > targetBustH * 1.10)
    ? Math.min(bottomY, topY + targetBustH)
    : bottomY;

  const finalSubjH = cutBottomY - topY + 1;

  // Compute horizontal bounds within [topY .. cutBottomY]
  let minX = w, maxX = 0;
  for (let y = topY; y <= cutBottomY; y++) {
    if (rowMaxX[y] >= rowMinX[y]) {
      if (rowMinX[y] < minX) minX = rowMinX[y];
      if (rowMaxX[y] > maxX) maxX = rowMaxX[y];
    }
  }

  // Output standardized 1024x1024 square portrait:
  // Top headroom = 6% (62px), athlete fills remaining 94% height (962px) flush to bottom edge!
  const OUT = 1024;
  const TOP_PAD = 64;
  const availH = OUT - TOP_PAD; // 960px

  const scaleByH = availH / finalSubjH;
  const subjW = maxX - minX + 1;
  // Also prevent extreme shoulder clipping on ultra-wide shoulders (keep within 96% width)
  const scaleByW = (OUT * 0.96) / subjW;
  const scale = Math.min(scaleByH, scaleByW);

  const drawW = Math.round(c.width * scale);
  const drawH = Math.round(c.height * scale);

  // Align athlete bottom (cutBottomY) flush to bottom of 1024x1024 canvas, centered on headCenterX (clamped)
  const out = document.createElement('canvas');
  out.width = OUT;
  out.height = OUT;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';

  const dy = OUT - Math.round((cutBottomY + 1) * scale);
  let dx = Math.round(OUT / 2 - headCenterX * scale);

  // Keep shoulders reasonably centered if head was slightly tilted
  const bodyCenterX = (minX + maxX) / 2;
  dx = Math.round(OUT / 2 - (headCenterX * 0.6 + bodyCenterX * 0.4) * scale);

  octx.drawImage(c, 0, 0, c.width, cutBottomY + 1, dx, dy, drawW, Math.round((cutBottomY + 1) * scale));
  return out.toDataURL('image/png');
}
