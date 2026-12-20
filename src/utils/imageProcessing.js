export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не вдалося завантажити зображення'));
    img.src = src;
  });
}

export function removeSmallAlphaIslands(canvas, minAreaRatio = 0.002) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;

  const visited = new Uint8Array(total);
  const labels = new Int32Array(total);
  const compSizes = [0];
  const queue = new Int32Array(total);
  let compId = 0;
  let maxCompSize = 0;

  for (let i = 0; i < total; i++) {
    if (!visited[i] && d[i * 4 + 3] > 28) {
      compId++;
      let head = 0,
        tail = 0;
      queue[tail++] = i;
      visited[i] = 1;
      labels[i] = compId;
      let size = 0;

      while (head < tail) {
        const cur = queue[head++];
        size++;
        const x0 = cur % w;
        const nbs = [cur - 1, cur + 1, cur - w, cur + w];
        for (let k = 0; k < 4; k++) {
          const n = nbs[k];
          if (n < 0 || n >= total) continue;
          if (Math.abs((n % w) - x0) > 1) continue;
          if (!visited[n] && d[n * 4 + 3] > 28) {
            visited[n] = 1;
            labels[n] = compId;
            queue[tail++] = n;
          }
        }
      }
      compSizes.push(size);
      if (size > maxCompSize) maxCompSize = size;
    }
  }

  if (maxCompSize === 0) return canvas;
  const minKeep = Math.max(25, Math.round(maxCompSize * minAreaRatio));

  for (let i = 0; i < total; i++) {
    const lid = labels[i];
    if (lid === 0) {
      if (d[i * 4 + 3] < 18) d[i * 4 + 3] = 0;
    } else if (compSizes[lid] < minKeep) {
      d[i * 4 + 3] = 0;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export function floodFillRemoveBgCanvas(
  canvas,
  { tolerance = 38, smooth = 2, targetHex = null } = {}
) {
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
    const pts = [
      [0, 0],
      [w - 1, 0],
      [w >> 1, 0],
      [0, Math.min(h - 1, h >> 3)],
      [w - 1, Math.min(h - 1, h >> 3)],
      [0, h >> 2],
      [w - 1, h >> 2],
    ];
    let rSum = 0,
      gSum = 0,
      bSum = 0,
      count = 0;
    for (const [px, py] of pts) {
      const idx = (py * w + px) * 4;
      if (d[idx + 3] > 200) {
        rSum += d[idx];
        gSum += d[idx + 1];
        bSum += d[idx + 2];
        count++;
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
  let qHead = 0,
    qTail = 0;

  // Seed from top, bottom, left, and right borders where color matches sampled background
  for (let x = 0; x < w; x++) {
    if (!mask[x] && dist(x * 4) <= tolerance) {
      mask[x] = 1;
      queue[qTail++] = x;
    }
    const bIdx = (h - 1) * w + x;
    if (!mask[bIdx] && dist(bIdx * 4) <= tolerance) {
      mask[bIdx] = 1;
      queue[qTail++] = bIdx;
    }
  }
  for (let y = 1; y < h - 1; y++) {
    const l = y * w;
    if (!mask[l] && dist(l * 4) <= tolerance) {
      mask[l] = 1;
      queue[qTail++] = l;
    }
    const r = y * w + (w - 1);
    if (!mask[r] && dist(r * 4) <= tolerance) {
      mask[r] = 1;
      queue[qTail++] = r;
    }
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
        let sum = 0,
          cnt = 0;
        for (let dy = -smooth; dy <= smooth; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -smooth; dx <= smooth; dx++) {
            const nx = x + dx;
            if (nx >= 0 && nx < w) {
              sum += mask[ny * w + nx];
              cnt++;
            }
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
  removeSmallAlphaIslands(canvas, 0.002);
  return canvas;
}

export async function browserRemoveBgFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    floodFillRemoveBgCanvas(c, { tolerance: 42, smooth: 2 });
    return await autoTrimDataURL(c.toDataURL('image/png'), 'transparent', true, 0);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function autoTrimDataURL(
  dataURL,
  mode = 'transparent',
  padBottom = false,
  pad = 0
) {
  const img = await loadImage(dataURL);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);

  if (mode === 'transparent') {
    removeSmallAlphaIslands(c, 0.0015);
  }

  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const w = c.width,
    h = c.height;

  let hasTransparency = false;
  for (let i = 3; i < d.length; i += 16) {
    if (d[i] < 200) {
      hasTransparency = true;
      break;
    }
  }
  const effectiveMode = mode === 'transparent' && !hasTransparency ? 'white' : mode;

  const isFG = (x, y) => {
    const i = (y * w + x) * 4;
    if (effectiveMode === 'transparent') return d[i + 3] > 48;
    return !(d[i] > 243 && d[i + 1] > 243 && d[i + 2] > 243) && d[i + 3] > 48;
  };

  let minX = w,
    maxX = 0,
    minY = h,
    maxY = 0;
  for (let y = 0; y < h; y++) {
    let rowCount = 0;
    let rMin = w,
      rMax = 0;
    for (let x = 0; x < w; x++) {
      if (isFG(x, y)) {
        rowCount++;
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
      }
    }
    if (rowCount >= 2) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (rMin < minX) minX = rMin;
      if (rMax > maxX) maxX = rMax;
    }
  }

  if (maxX <= minX || maxY <= minY || maxX - minX < 10 || maxY - minY < 10) {
    return dataURL;
  }

  const tx = Math.max(0, minX - pad);
  const ty = Math.max(0, minY - pad);
  const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
  const th = padBottom
    ? Math.min(h - ty, maxY - ty + 1 + pad)
    : Math.min(h - ty, maxY - ty + 1);

  const out = document.createElement('canvas');
  out.width = tw;
  out.height = th;
  out.getContext('2d').drawImage(c, tx, ty, tw, th, 0, 0, tw, th);
  return out.toDataURL('image/png');
}

/**
 * STANDARDIZE PLAYER PORTRAIT (1024x1024, Clean BG removal, Full-Width Edge-to-Edge Shoulder Fill)
 * Ensures shoulders completely fill the lower horizontal width (zero empty side gaps / corner wedges)
 * while keeping consistent head scale and clean headroom.
 */
export async function standardizePlayerPortrait(
  dataURL,
  { removeBg = true, autoBustCrop = true, bgTolerance = 44 } = {}
) {
  const img = await loadImage(dataURL);
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);

  const rawD = ctx.getImageData(0, 0, c.width, c.height).data;
  const alreadyTransparentCorners =
    rawD[3] < 20 && rawD[(c.width - 1) * 4 + 3] < 20;

  if (removeBg && !alreadyTransparentCorners) {
    floodFillRemoveBgCanvas(c, { tolerance: bgTolerance, smooth: 2 });
  } else if (alreadyTransparentCorners) {
    removeSmallAlphaIslands(c, 0.002);
  }

  if (!autoBustCrop) {
    return c.toDataURL('image/png');
  }

  const w = c.width,
    h = c.height;
  const d = ctx.getImageData(0, 0, w, h).data;
  const hasAlphaBg = d[3] < 40 || d[(w - 1) * 4 + 3] < 40;

  const OUT = 1024;

  // Scan solid silhouette bounds per row (requiring 3 contiguous opaque pixels so soft edge halos don't fake extra width)
  const rowMinX = new Int32Array(h).fill(w);
  const rowMaxX = new Int32Array(h).fill(-1);
  let topY = -1,
    bottomY = -1;

  const isSolidFg = (x, y) => {
    const i = (y * w + x) * 4;
    if (hasAlphaBg) return d[i + 3] > 105;
    return !(d[i] > 242 && d[i + 1] > 242 && d[i + 2] > 242) && d[i + 3] > 105;
  };

  for (let y = 0; y < h; y++) {
    let rMin = -1,
      rMax = -1;
    for (let x = 0; x < w - 2; x++) {
      if (isSolidFg(x, y) && isSolidFg(x + 1, y) && isSolidFg(x + 2, y)) {
        rMin = x;
        break;
      }
    }
    if (rMin !== -1) {
      for (let x = w - 1; x >= rMin + 2; x--) {
        if (isSolidFg(x, y) && isSolidFg(x - 1, y) && isSolidFg(x - 2, y)) {
          rMax = x;
          break;
        }
      }
    }
    if (rMin !== -1 && rMax >= rMin) {
      rowMinX[y] = rMin;
      rowMaxX[y] = rMax;
      if (topY === -1) topY = y;
      bottomY = y;
    }
  }

  // Fallback for opaque unsegmented non-white photos (when removeBg === false on a stadium photo):
  // Do a clean top-centered 1:1 full-bleed cover crop with zero transparent borders.
  const topSpan = topY !== -1 ? rowMaxX[topY] - rowMinX[topY] + 1 : 0;
  if (
    topY === -1 ||
    bottomY - topY < 32 ||
    (!hasAlphaBg && !removeBg && topY <= 2 && topSpan >= w * 0.94)
  ) {
    const out = document.createElement('canvas');
    out.width = OUT;
    out.height = OUT;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    const coverScale = Math.max(OUT / w, OUT / h);
    const dw = Math.round(w * coverScale);
    const dh = Math.round(h * coverScale);
    const dx = Math.round((OUT - dw) / 2);
    const dy = 0;
    octx.drawImage(c, dx, dy, dw, dh);
    return out.toDataURL('image/png');
  }

  const availSrcH = bottomY - topY + 1;
  const rawWidths = new Int32Array(h);
  for (let y = topY; y <= bottomY; y++) {
    rawWidths[y] = rowMaxX[y] >= rowMinX[y] ? rowMaxX[y] - rowMinX[y] + 1 : 0;
  }

  // 5-row moving average smoothing to ignore stray hair strands
  const widths = new Float32Array(h);
  for (let y = topY; y <= bottomY; y++) {
    const y0 = Math.max(topY, y - 2);
    const y1 = Math.min(bottomY, y + 2);
    let s = 0;
    for (let k = y0; k <= y1; k++) s += rawWidths[k];
    widths[y] = s / (y1 - y0 + 1);
  }

  // 1. Detect true head width & neck/shoulder flare (works identically on bust, half-body, and full-body photos)
  let headPeakW = 0;
  let shoulderStartY = -1;
  const scanLimit = Math.min(bottomY, topY + Math.round(availSrcH * 0.68));

  for (let y = topY + 3; y <= scanLimit; y++) {
    const wCur = widths[y];
    const dy = y - topY;
    if (headPeakW === 0 || (wCur > headPeakW && shoulderStartY === -1)) {
      if (headPeakW >= w * 0.05 && dy > headPeakW * 0.82 && wCur > headPeakW * 1.2) {
        shoulderStartY = y;
        break;
      }
      headPeakW = wCur;
    } else if (headPeakW >= w * 0.05 && dy > headPeakW * 0.65 && wCur < headPeakW * 0.88) {
      const neckFlareLimit = Math.min(bottomY, topY + Math.round(headPeakW * 2.5));
      for (let sy = y + 1; sy <= neckFlareLimit; sy++) {
        if (widths[sy] > headPeakW * 1.18) {
          shoulderStartY = sy;
          break;
        }
      }
      break;
    }
  }

  let headZoneEnd =
    shoulderStartY !== -1
      ? shoulderStartY - 4
      : Math.min(bottomY, topY + Math.round(headPeakW * 1.35));
  headZoneEnd = Math.max(topY + 6, Math.min(headZoneEnd, topY + Math.round(headPeakW * 1.45)));

  let sumHeadW = 0,
    sumCenterX = 0,
    cntHead = 0;
  for (let y = topY + 4; y <= headZoneEnd; y++) {
    if (widths[y] >= headPeakW * 0.68 && widths[y] <= headPeakW * 1.06) {
      sumHeadW += widths[y];
      sumCenterX += (rowMinX[y] + rowMaxX[y]) / 2;
      cntHead++;
    }
  }

  const headWidth = cntHead > 0 ? sumHeadW / cntHead : headPeakW || w * 0.25;
  const headCenterX = cntHead > 0 ? sumCenterX / cntHead : w / 2;

  if (shoulderStartY === -1) {
    const maxShScan = Math.min(bottomY, topY + Math.round(headWidth * 2.4));
    for (let sy = headZoneEnd; sy <= maxShScan; sy++) {
      if (widths[sy] > headWidth * 1.25) {
        shoulderStartY = sy;
        break;
      }
    }
  }

  // 2. Optimize cutBottomY so the entire lower shoulder band spans 100% of 1024px width (zero side/corner gaps)
  const TOP_PAD = 16;
  const availOutH = OUT - TOP_PAD; // 1008px

  let idealBustH, minBustH, maxBustH;
  if (shoulderStartY !== -1 && shoulderStartY - topY > headWidth * 0.7) {
    const headAndNeckH = shoulderStartY - topY;
    idealBustH = Math.round(headAndNeckH * 1.6);
    minBustH = Math.round(headAndNeckH * 1.28);
    maxBustH = Math.round(headAndNeckH * 1.98);
  } else {
    idealBustH = Math.round(headWidth * 2.32);
    minBustH = Math.round(headWidth * 1.88);
    maxBustH = Math.round(headWidth * 2.9);
  }

  const minCutY = Math.min(bottomY, topY + Math.max(24, minBustH) - 1);
  const maxCutY = Math.min(bottomY, topY + Math.max(32, maxBustH) - 1);
  const idealCutY = Math.min(maxCutY, Math.max(minCutY, topY + idealBustH - 1));

  // Computes conservative solid inner span across bottom 9% rows of [topY..cy]
  // so curved/sloped shoulders already reach x=0 and x=1024 above the bottom corners!
  const getSolidBottomSpan = (cy) => {
    const srcH = cy - topY + 1;
    const b0 = Math.max(topY, cy - Math.max(3, Math.round(srcH * 0.09)));
    const mins = [];
    const maxs = [];
    for (let y = b0; y <= cy; y++) {
      if (rowMaxX[y] >= rowMinX[y]) {
        mins.push(rowMinX[y]);
        maxs.push(rowMaxX[y]);
      }
    }
    if (!mins.length) return { sMin: 0, sMax: w - 1, sW: w };
    mins.sort((a, b) => a - b);
    maxs.sort((a, b) => a - b);
    const idxHi = Math.min(mins.length - 1, Math.floor(mins.length * 0.75));
    const idxLo = Math.max(0, maxs.length - 1 - idxHi);
    let sMin = mins[idxHi];
    let sMax = maxs[idxLo];
    if (sMax < sMin) {
      sMin = mins[0];
      sMax = maxs[maxs.length - 1];
    }
    return { sMin, sMax, sW: Math.max(1, sMax - sMin + 1) };
  };

  let bestCutY = idealCutY;
  let bestScore = -1e9;
  const step = Math.max(1, Math.floor((maxCutY - minCutY) / 120));
  const candidates = [];
  for (let cy = minCutY; cy <= maxCutY; cy += step) candidates.push(cy);
  if (!candidates.includes(idealCutY)) candidates.push(idealCutY);
  if (!candidates.includes(maxCutY)) candidates.push(maxCutY);

  for (const cy of candidates) {
    const srcH = cy - topY + 1;
    const sc = availOutH / srcH;
    const { sW } = getSolidBottomSpan(cy);
    const rendSolidW = sW * sc;
    const fillRatio = Math.min(1.025, rendSolidW / OUT);
    const distPenalty =
      (Math.abs(cy - idealCutY) / Math.max(1, maxCutY - minCutY)) * 0.05;
    const score = fillRatio - distPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestCutY = cy;
    }
  }

  let cutBottomY = bestCutY;
  let srcDrawH = cutBottomY - topY + 1;
  let scale = availOutH / srcDrawH;

  // Extra zoom boost if shoulders are still slightly narrower than 1024px (within safe max head size ~47% of canvas)
  let { sMin, sMax, sW } = getSolidBottomSpan(cutBottomY);
  const maxHeadScale = (OUT * 0.47) / headWidth;
  if (sW * scale < OUT) {
    const neededScale = (OUT * 1.015) / sW;
    const targetScale = Math.min(neededScale, Math.max(scale, maxHeadScale));
    if (targetScale > scale) {
      const newSrcH = Math.max(24, Math.round(availOutH / targetScale));
      if (newSrcH <= availSrcH) {
        const newCy = Math.min(bottomY, topY + newSrcH - 1);
        const nextSpan = getSolidBottomSpan(newCy);
        if (nextSpan.sW * targetScale > sW * scale) {
          cutBottomY = newCy;
          srcDrawH = cutBottomY - topY + 1;
          scale = availOutH / srcDrawH;
          sMin = nextSpan.sMin;
          sMax = nextSpan.sMax;
          sW = nextSpan.sW;
        }
      }
    }
  }

  let cropMinX = w,
    cropMaxX = 0;
  for (let y = topY; y <= cutBottomY; y++) {
    if (rowMaxX[y] >= rowMinX[y]) {
      if (rowMinX[y] < cropMinX) cropMinX = rowMinX[y];
      if (rowMaxX[y] > cropMaxX) cropMaxX = rowMaxX[y];
    }
  }
  const cropW = Math.max(16, cropMaxX - cropMinX + 1);

  const destSubjW = Math.round(cropW * scale);
  const destSubjH = Math.round(srcDrawH * scale);
  const dy = OUT - destSubjH; // Crown at ~16px, bottom 100% flush at 1024px

  const shoulderCenterX = (sMin + sMax) / 2;
  const anchorX = headCenterX * 0.58 + shoulderCenterX * 0.42;
  let dx = Math.round(OUT / 2 - (anchorX - cropMinX) * scale);

  const solidLeftOut = dx + Math.round((sMin - cropMinX) * scale);
  const solidRightOut = dx + Math.round((sMax - cropMinX + 1) * scale);
  const renderedSolidW = solidRightOut - solidLeftOut;

  if (renderedSolidW >= OUT) {
    // Clamp so neither left shoulder nor right shoulder pulls inward leaving any empty border
    if (solidLeftOut > 0) {
      dx -= solidLeftOut;
    } else if (solidRightOut < OUT) {
      dx += OUT - solidRightOut;
    }
  } else {
    // Keep pre-clipped source edges flush if shoulders were narrower than frame even at max head zoom
    if (cropMinX <= 1 && cropMaxX < w - 2) dx = 0;
    else if (cropMaxX >= w - 2 && cropMinX > 1) dx = OUT - destSubjW;
  }

  const out = document.createElement('canvas');
  out.width = OUT;
  out.height = OUT;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';

  if (!removeBg && !hasAlphaBg) {
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, OUT, OUT);
  }

  octx.drawImage(
    c,
    cropMinX,
    topY,
    cropW,
    srcDrawH,
    dx,
    dy,
    destSubjW,
    destSubjH
  );

  return out.toDataURL('image/png');
}
