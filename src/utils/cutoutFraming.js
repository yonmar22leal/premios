// src/utils/cutoutFraming.js
// Utilidades para recortar márgenes transparentes y encuadrar fotos al lienzo 750x600 de PopoutAvatar.

export const FRAME_W = 750;
export const FRAME_H = 600;
export const TOP_POPOUT_PAD = 14;

export const POPOUT_CLIP_POLYGON =
  'polygon(0% 0%, 100% 0%, 100% 68%, 80.8% 73%, 76.9% 82.5%, 71.1% 90.4%, 63.9% 96.2%, 55.7% 99.4%, 50% 100%, 44.3% 99.4%, 36.1% 96.2%, 28.9% 90.4%, 23.1% 82.5%, 19.2% 73%, 0% 68%)';

/**
 * Carga una imagen desde File, Blob o URL (con CORS anónimo si es remota).
 */
export async function loadEditableImage(source) {
  let objectUrl = null;
  let imgSrc = '';

  if (source instanceof Blob) {
    objectUrl = URL.createObjectURL(source);
    imgSrc = objectUrl;
  } else if (typeof source === 'string') {
    if (source.startsWith('http://') || source.startsWith('https://')) {
      try {
        const res = await fetch(source, { mode: 'cors' });
        if (res.ok) {
          const blob = await res.blob();
          objectUrl = URL.createObjectURL(blob);
          imgSrc = objectUrl;
        }
      } catch {
        // Fallback directo a Image con crossOrigin
      }
    }
    if (!imgSrc) imgSrc = source;
  } else {
    throw new Error('Origen de imagen inválido');
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (imgSrc.startsWith('http://') || imgSrc.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo cargar la imagen'));
    };
    img.src = imgSrc;
  });
}

/**
 * Analiza el canal alfa de una imagen para detectar si tiene fondo transparente
 * y obtener el rectángulo recortado sin márgenes vacíos.
 */
export function analyzeImageCutout(img) {
  const maxDim = 1200;
  const preScale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round((img.width || 1) * preScale));
  const h = Math.max(1, Math.round((img.height || 1) * preScale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      canvas: null,
      width: img.width,
      height: img.height,
      crop: { x: 0, y: 0, width: img.width, height: img.height },
      hasTransparency: false,
      needsTrim: false,
    };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  let transparentBorderPixels = 0;
  let borderSamples = 0;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const alpha = data[(y * w + x) * 4 + 3];
      const isEdge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      if (isEdge) {
        borderSamples += 1;
        if (alpha < 220) transparentBorderPixels += 1;
      }
      if (alpha > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const hasTransparency =
    borderSamples > 0 && transparentBorderPixels / borderSamples > 0.15;

  if (maxX < minX || maxY < minY) {
    return {
      canvas,
      width: w,
      height: h,
      crop: { x: 0, y: 0, width: w, height: h },
      hasTransparency,
      needsTrim: false,
    };
  }

  const crop = {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };

  const marginRatio = Math.max(
    minY / h,
    minX / w,
    (w - 1 - maxX) / w,
    (h - 1 - maxY) / h
  );

  return {
    canvas,
    width: w,
    height: h,
    crop,
    hasTransparency,
    needsTrim: hasTransparency && marginRatio > 0.04,
  };
}

/**
 * Calcula las coordenadas y dimensiones de dibujo en el lienzo 750x600.
 * Al hacer zoom sobre fotos de cuerpo completo, mantiene la cabeza en la zona superior.
 */
export function computeFramePlacement(cropW, cropH, { zoom = 1, panX = 0, panY = 0 } = {}) {
  const safeW = Math.max(1, cropW);
  const safeH = Math.max(1, cropH);
  const targetH = FRAME_H - TOP_POPOUT_PAD;
  const maxDefaultW = 680;

  let baseScale = targetH / safeH;
  if (safeW * baseScale > maxDefaultW) {
    baseScale = maxDefaultW / safeW;
  }

  const scale = baseScale * zoom;
  const drawW = safeW * scale;
  const drawH = safeH * scale;
  const baseY = Math.max(TOP_POPOUT_PAD, FRAME_H - drawH);

  return {
    dx: (FRAME_W - drawW) / 2 + panX,
    dy: baseY + panY,
    drawW,
    drawH,
    baseScale,
  };
}

/**
 * Renderiza el recorte con zoom/desplazamiento sobre el lienzo 750x600 y devuelve WebP + DataURL.
 */
export function renderFramedCutout(analysis, transform = {}) {
  return new Promise((resolve, reject) => {
    if (!analysis?.canvas) {
      reject(new Error('Canvas no disponible'));
      return;
    }

    const { crop } = analysis;
    const { dx, dy, drawW, drawH } = computeFramePlacement(
      crop.width,
      crop.height,
      transform
    );

    const out = document.createElement('canvas');
    out.width = FRAME_W;
    out.height = FRAME_H;
    const ctx = out.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas 2D no disponible'));
      return;
    }

    ctx.clearRect(0, 0, FRAME_W, FRAME_H);
    ctx.drawImage(
      analysis.canvas,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      dx,
      dy,
      drawW,
      drawH
    );

    const mime = 'image/webp';
    out.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('No se pudo exportar la imagen'));
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => resolve({ blob, dataUrl: reader.result, mime });
        reader.onerror = () => reject(new Error('Error leyendo el WebP generado'));
        reader.readAsDataURL(blob);
      },
      mime,
      0.88
    );
  });
}
