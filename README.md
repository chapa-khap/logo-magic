# Cutout Studio

Browser-based desktop tool to clean up logos and portraits: instant local background removal, smart 1:1 chest auto-crop, manual Canvas retouching tools, and optional Gemini AI reconstruction. Runs locally in the browser; your API key stays on your device.

## Key Capabilities

- **Logo Cleanup:** Instant edge flood-fill background removal and tight 1:1 auto-trim in the browser, or Gemini AI clarity reconstruction with native alpha transparency (`gemini-nano-banana-3`).
- **Portraits & Headshots:** Standardized `1024×1024` head-and-shoulders framing using local silhouette geometry or neutral Gemini AI presets (clean cutout headshot, studio white backdrop, group photo isolation, lighting restoration).
- **Interactive Canvas Editor:** Magic Wand with live hover mask preview, Smart Color Eraser (`Alt + Click` color sampling), standard Eraser (`[` / `]` sizing), Photoshop-style Crop (`1:1`, `4:5`, `2:1`, Free, `Alt` symmetric resize), wheel zoom to cursor, and 35-step Undo/Redo history.
- **Batch Queue & Export:** Drag-and-drop or `Ctrl + V` clipboard paste, inline file renaming, individual PNG download, and one-click `.ZIP` archive export.
- **Privacy & Security First:** Zero backend storage. Gemini API requests send the key via the `x-goog-api-key` HTTP header directly to `generativelanguage.googleapis.com` (never in URL query parameters), with optional session-only storage and strict CSP headers in `vercel.json`.

## Tech Stack

- React 18 + Vite 6
- Tailwind CSS (Portfolio design tokens, dark/light themes, `prefers-reduced-motion`)
- HTML5 Canvas 2D API & JSZip
- Google Gemini API (`gemini-nano-banana-3`, `gemini-nano-banana-2.1`, `gemini-3.1-flash-lite-image`, `gemini-3-pro-image`)
- Vercel static hosting with security & immutable asset caching headers

## Local Setup

```bash
npm install
npm run dev
```

### Font Setup (`FixelVariable.woff2`)

Place `FixelVariable.woff2` inside `public/fonts/FixelVariable.woff2`. The stylesheet preloads the single variable font file (`font-weight: 100 900`, `font-display: swap`) and gracefully falls back to system sans-serif if omitted.

## Portfolio Case Summary

- **Title:** Cutout Studio
- **Subtitle:** Browser-based tool to clean up logos and portraits: background removal, auto-crop, optional Gemini AI reconstruction. Runs locally in the browser, your key stays on your device.
- **Stack:** React, Vite, Tailwind CSS, Canvas API, Gemini API, Vercel
