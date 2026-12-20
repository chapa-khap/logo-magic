export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

export function hasNativeAlphaBackground(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  if (w < 4 || h < 4) return false;
  const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const sampleCoords = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
    [w >> 1, 0],
    [0, h >> 2],
    [w - 1, h >> 2],
  ];
  let transparentHits = 0;
  for (const [x, y] of sampleCoords) {
    if (d[(y * w + x) * 4 + 3] < 24) transparentHits++;
  }
  return transparentHits >= 3;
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
      let head = 0;
      let tail = 0;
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

  let sr;
  let sg;
  let sb;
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
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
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
  let qHead = 0;
  let qTail = 0;

  for (let x = 0; x < w; x++) {
    if (!mask[x] && dist(x * 4) <= tolerance) {
      mask[x] = 1;
      queue[qTail++] = x;
    }
  }
  for (let y = 1; y < h; y++) {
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
        let sum = 0;
        let cnt = 0;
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

export function ensureTransparentCanvas(canvas, { tolerance = 38, smooth = 2 } = {}) {
  if (hasNativeAlphaBackground(canvas)) {
    removeSmallAlphaIslands(canvas, 0.0015);
    return canvas;
  }
  return floodFillRemoveBgCanvas(canvas, { tolerance, smooth });
}

export async function browserRemoveBgFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    ensureTransparentCanvas(c, { tolerance: 42, smooth: 2 });
    return await autoTrimDataURL(c.toDataURL('image/png'), 'transparent', true);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function autoTrimDataURL(dataURL, mode = 'transparent', padBottom = false) {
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
  const w = c.width;
  const h = c.height;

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
    if (effectiveMode === 'transparent') return d[i + 3] > 32;
    return !(d[i] > 244 && d[i + 1] > 244 && d[i + 2] > 244) && d[i + 3] > 32;
  };

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    let rowCount = 0;
    let rMin = w;
    let rMax = 0;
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

  if (maxX <= minX || maxY <= minY || maxX - minX < 10 || maxY - minY < 10) return dataURL;

  const pad = 4;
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

export async function standardizePortrait(
  dataURL,
  { removeBg = true, autoBustCrop = true, bgTolerance = 38 } = {}
) {
  const img = await loadImage(dataURL);
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);

  if (removeBg) {
    ensureTransparentCanvas(c, { tolerance: bgTolerance, smooth: 2 });
  } else if (hasNativeAlphaBackground(c)) {
    removeSmallAlphaIslands(c, 0.002);
  }

  if (!autoBustCrop) {
    return c.toDataURL('image/png');
  }

  const w = c.width;
  const h = c.height;
  const d = ctx.getImageData(0, 0, w, h).data;
  const hasAlphaBg = d[3] < 40 || d[(w - 1) * 4 + 3] < 40;

  const rowMinX = new Int32Array(h).fill(w);
  const rowMaxX = new Int32Array(h).fill(-1);
  let topY = -1;
  let bottomY = -1;

  for (let y = 0; y < h; y++) {
    let count = 0;
    let rMin = w;
    let rMax = -1;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const isFg = hasAlphaBg
        ? d[i + 3] > 38
        : !(d[i] > 243 && d[i + 1] > 243 && d[i + 2] > 243) && d[i + 3] > 38;
      if (isFg) {
        count++;
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
      }
    }
    if (count >= 3 && rMax >= rMin) {
      rowMinX[y] = rMin;
      rowMaxX[y] = rMax;
      if (topY === -1) topY = y;
      bottomY = y;
    }
  }

  if (topY === -1 || bottomY - topY < 32) {
    return c.toDataURL('image/png');
  }

  const subjH = bottomY - topY + 1;
  const widths = new Int32Array(h);
  for (let y = topY; y <= bottomY; y++) {
    widths[y] = rowMaxX[y] >= rowMinX[y] ? rowMaxX[y] - rowMinX[y] + 1 : 0;
  }

  let peakHeadW = 0;
  const earlyLimit = Math.min(bottomY, topY + Math.max(24, Math.round(subjH * 0.25)));
  for (let y = topY; y <= earlyLimit; y++) {
    if (widths[y] > peakHeadW) {
      if (peakHeadW > w * 0.08 && widths[y] > peakHeadW * 1.42) break;
      peakHeadW = widths[y];
    }
  }

  let sumHeadW = 0;
  let sumCenterX = 0;
  let cntHead = 0;
  const headBottomSearchEnd = Math.min(bottomY, topY + Math.round(peakHeadW * 1.45));
  for (let y = topY + 4; y <= headBottomSearchEnd; y++) {
    if (widths[y] >= peakHeadW * 0.65 && widths[y] <= peakHeadW * 1.15) {
      sumHeadW += widths[y];
      sumCenterX += (rowMinX[y] + rowMaxX[y]) / 2;
      cntHead++;
    }
  }

  const headWidth = cntHead > 0 ? sumHeadW / cntHead : peakHeadW || w * 0.28;
  const headCenterX = cntHead > 0 ? sumCenterX / cntHead : w / 2;

  let shoulderStartY = -1;
  const maxShoulderScan = Math.min(bottomY, topY + Math.round(headWidth * 2.2));
  for (let y = topY + Math.round(headWidth * 0.65); y <= maxShoulderScan; y++) {
    if (widths[y] > headWidth * 1.42) {
      shoulderStartY = y;
      break;
    }
  }

  let targetBustH;
  if (shoulderStartY !== -1 && shoulderStartY - topY > headWidth * 0.65) {
    const headAndNeckH = shoulderStartY - topY;
    targetBustH = Math.round(headAndNeckH * 1.54);
  } else {
    targetBustH = Math.round(headWidth * 2.08);
  }

  const cutBottomY =
    subjH > targetBustH * 1.08 ? Math.min(bottomY, topY + targetBustH) : bottomY;

  const finalSubjH = cutBottomY - topY + 1;

  let minX = w;
  let maxX = 0;
  for (let y = topY; y <= cutBottomY; y++) {
    if (rowMaxX[y] >= rowMinX[y]) {
      if (rowMinX[y] < minX) minX = rowMinX[y];
      if (rowMaxX[y] > maxX) maxX = rowMaxX[y];
    }
  }
  const subjW = Math.max(16, maxX - minX + 1);

  const OUT = 1024;
  const TOP_PAD = 26;
  const availH = OUT - TOP_PAD;

  const scaleByH = availH / finalSubjH;
  const scaleByW = (OUT * 0.97) / subjW;
  const scale = Math.min(scaleByH, scaleByW);

  const out = document.createElement('canvas');
  out.width = OUT;
  out.height = OUT;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';

  const destSubjW = Math.round(subjW * scale);
  const destSubjH = Math.round(finalSubjH * scale);

  const bodyCenterX = (minX + maxX) / 2;
  const anchorX = headCenterX * 0.65 + bodyCenterX * 0.35;
  let dx = Math.round(OUT / 2 - (anchorX - minX) * scale);
  if (destSubjW <= OUT) {
    dx = Math.max(8, Math.min(OUT - destSubjW - 8, dx));
  }
  const dy = OUT - destSubjH;

  octx.drawImage(c, minX, topY, subjW, finalSubjH, dx, dy, destSubjW, destSubjH);

  return out.toDataURL('image/png');
}

// Neutral synthetic sample generator for portfolio showcase & instant 1-click queue testing
export function renderDemoSampleCanvas(kind = 'logo', transparentAfter = false) {
  const c = document.createElement('canvas');
  if (kind === 'logo') {
    c.width = 640;
    c.height = 480;
    const ctx = c.getContext('2d');
    if (!transparentAfter) {
      ctx.fillStyle = '#f3f1ec';
      ctx.fillRect(0, 0, c.width, c.height);
    }

    const cx = 320;
    const cy = 225;
    // Outer geometric badge
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    const r = 118;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#DC2626';
    ctx.stroke();

    // Inner white architectural monogram
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-42, 36);
    ctx.lineTo(0, -52);
    ctx.lineTo(42, 36);
    ctx.lineTo(18, 36);
    ctx.lineTo(0, -4);
    ctx.lineTo(-18, 36);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, 26, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wordmark bar
    ctx.fillStyle = '#18181b';
    ctx.font = '700 28px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('APEX STUDIO', cx, 392);
    return c;
  }

  // Neutral editorial studio portrait sample (wide waist shot -> 1:1 chest crop)
  c.width = 720;
  c.height = 880;
  const ctx = c.getContext('2d');
  if (!transparentAfter) {
    ctx.fillStyle = '#eae8e3';
    ctx.fillRect(0, 0, c.width, c.height);
  }

  const cx = 375;
  // Torso / blazer (intentionally extends down to waist so 1:1 chest auto-crop demonstrates standardization)
  ctx.fillStyle = '#1f242d';
  ctx.beginPath();
  ctx.moveTo(cx - 195, 880);
  ctx.quadraticCurveTo(cx - 190, 465, cx - 72, 430);
  ctx.lineTo(cx + 72, 430);
  ctx.quadraticCurveTo(cx + 190, 465, cx + 195, 880);
  ctx.closePath();
  ctx.fill();

  // Crisp shirt collar V
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cx - 46, 430);
  ctx.lineTo(cx, 545);
  ctx.lineTo(cx + 46, 430);
  ctx.closePath();
  ctx.fill();

  // Red lapel accent pin
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(cx + 68, 515, 8, 0, Math.PI * 2);
  ctx.fill();

  // Neck
  ctx.fillStyle = '#d9a98c';
  ctx.beginPath();
  ctx.roundRect(cx - 38, 350, 76, 98, 22);
  ctx.fill();

  // Subtle chin shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.beginPath();
  ctx.ellipse(cx, 376, 38, 16, 0, 0, Math.PI);
  ctx.fill();

  // Head
  ctx.fillStyle = '#e5b89b';
  ctx.beginPath();
  ctx.ellipse(cx, 272, 82, 102, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair silhouette
  ctx.fillStyle = '#262322';
  ctx.beginPath();
  ctx.ellipse(cx, 222, 86, 68, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(cx + 90, 250, cx + 80, 282);
  ctx.quadraticCurveTo(cx + 64, 215, cx, 210);
  ctx.quadraticCurveTo(cx - 64, 215, cx - 80, 282);
  ctx.quadraticCurveTo(cx - 90, 250, cx - 86, 222);
  ctx.fill();

  // Minimalist editorial glasses
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(cx - 56, 252, 44, 30, 8);
  ctx.roundRect(cx + 12, 252, 44, 30, 8);
  ctx.moveTo(cx - 12, 266);
  ctx.lineTo(cx + 12, 266);
  ctx.stroke();

  return c;
}

export async function createDemoSampleFile(kind = 'logo') {
  const c = renderDemoSampleCanvas(kind, false);
  const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
  const fileName = kind === 'logo' ? 'demo_apex_logo.png' : 'demo_studio_portrait.png';
  return new File([blob], fileName, { type: 'image/png' });
}

export async function createDemoShowcasePair(kind = 'logo') {
  const beforeCanvas = renderDemoSampleCanvas(kind, false);
  const beforeUrl = beforeCanvas.toDataURL('image/png');
  if (kind === 'logo') {
    const copy = renderDemoSampleCanvas('logo', false);
    ensureTransparentCanvas(copy, { tolerance: 40, smooth: 2 });
    const afterUrl = await autoTrimDataURL(copy.toDataURL('image/png'), 'transparent', true);
    return { beforeUrl, afterUrl };
  }
  const afterUrl = await standardizePortrait(beforeUrl, {
    removeBg: true,
    autoBustCrop: true,
    bgTolerance: 40,
  });
  return { beforeUrl, afterUrl };
}
