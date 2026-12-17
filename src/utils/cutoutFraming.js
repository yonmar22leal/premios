// src/utils/cutoutFraming.js
// Utilidades para recortar márgenes transparentes y encuadrar fotos al lienzo 750x600 de PopoutAvatar.

export const FRAME_W = 750;
export const FRAME_H = 600;
export const TOP_POPOUT_PAD = 14;
export const DEFAULT_CUT_PERCENT = 68;
export const DEFAULT_CURVE_PERCENT = 0;

const CIRCLE_CX = 50;
const CIRCLE_CY = 59.0164;
const CIRCLE_RX = 32.7869;
const CIRCLE_RY = 40.9836;

export const POPOUT_CLIP_POLYGON = buildPopoutClipPolygon(
  DEFAULT_CUT_PERCENT,
  DEFAULT_CURVE_PERCENT
);

/**
 * Genera el clip-path inferior siguiendo el arco del aro dorado desde `cutPercent` hasta 100%,
 * con curvatura opcional en los extremos laterales (`curvePercent` de -25 a +25).
 * Si `cutPercent >= 99`, desactiva el corte ('none').
 */
export function buildPopoutClipPolygon(
  cutPercent = DEFAULT_CUT_PERCENT,
  curvePercent = DEFAULT_CURVE_PERCENT
) {
  const cut = Math.max(58, Math.min(100, Number(cutPercent) || DEFAULT_CUT_PERCENT));
  if (cut >= 99) return 'none';

  const curve = Math.max(-25, Math.min(25, Number(curvePercent) || 0));

  const circleEdgeAtY = (y) => {
    const sinT = Math.max(-1, Math.min(1, (y - CIRCLE_CY) / CIRCLE_RY));
    const cosT = Math.sqrt(Math.max(0, 1 - sinT * sinT));
    const offset = CIRCLE_RX * cosT;
    return {
      left: Number((CIRCLE_CX - offset).toFixed(1)),
      right: Number((CIRCLE_CX + offset).toFixed(1)),
    };
  };

  const startEdge = circleEdgeAtY(cut);
  const rightArc = [];
  const leftArc = [];

  for (let y = Math.ceil(cut + 3); y < 100; y += 3.5) {
    const edge = circleEdgeAtY(y);
    const yStr = Number(y.toFixed(1));
    rightArc.push(`${edge.right}% ${yStr}%`);
    leftArc.unshift(`${edge.left}% ${yStr}%`);
  }

  // Puntos curvos para el ala derecha (de x=100% hacia startEdge.right) e izquierda (de startEdge.left hacia x=0%)
  const rightWing = [];
  const leftWing = [];
  if (curve === 0) {
    rightWing.push(`100% ${cut}%`);
    leftWing.push(`0% ${cut}%`);
  } else {
    const steps = 6;
    for (let i = steps; i >= 1; i -= 1) {
      const u = i / steps; // 1 en borde exterior, >0 cerca del círculo
      const yCurved = Math.max(0, Math.min(100, cut + curve * u * u));
      const rx = startEdge.right + (100 - startEdge.right) * u;
      rightWing.push(`${Number(rx.toFixed(1))}% ${Number(yCurved.toFixed(1))}%`);
    }
    for (let i = 1; i <= steps; i += 1) {
      const u = i / steps;
      const yCurved = Math.max(0, Math.min(100, cut + curve * u * u));
      const lx = startEdge.left * (1 - u);
      leftWing.push(`${Number(lx.toFixed(1))}% ${Number(yCurved.toFixed(1))}%`);
    }
  }

  const points = [
    '0% 0%',
    '100% 0%',
    ...rightWing,
    `${startEdge.right}% ${cut}%`,
    ...rightArc,
    '50% 100%',
    ...leftArc,
    `${startEdge.left}% ${cut}%`,
    ...leftWing,
  ];

  return `polygon(${points.join(', ')})`;
}

/**
 * Lee los parámetros `?cut=XX&curve=YY` guardados en la URL de la foto.
 */
export function parseFramingFromUrl(url) {
  if (!url || typeof url !== 'string') {
    return { cutPercent: DEFAULT_CUT_PERCENT, curvePercent: DEFAULT_CURVE_PERCENT };
  }
  const cutMatch = url.match(/[?&]cut=(\d{2,3})(?:&|#|$)/);
  const curveMatch = url.match(/[?&]curve=(-?\d{1,2})(?:&|#|$)/);

  const rawCut = cutMatch ? Number(cutMatch[1]) : DEFAULT_CUT_PERCENT;
  const rawCurve = curveMatch ? Number(curveMatch[1]) : DEFAULT_CURVE_PERCENT;

  return {
    cutPercent: Number.isNaN(rawCut)
      ? DEFAULT_CUT_PERCENT
      : Math.max(58, Math.min(100, rawCut)),
    curvePercent: Number.isNaN(rawCurve)
      ? DEFAULT_CURVE_PERCENT
      : Math.max(-25, Math.min(25, rawCurve)),
  };
}

export function parseCutPercentFromUrl(url) {
  return parseFramingFromUrl(url).cutPercent;
}

/**
 * Adjunta o actualiza `?cut=XX&curve=YY` en una URL HTTP/HTTPS si difieren de los valores por defecto.
 */
export function withCutPercentInUrl(url, cutPercent, curvePercent = DEFAULT_CURVE_PERCENT) {
  if (!url || typeof url !== 'string' || url.startsWith('data:')) return url;
  const cleanUrl = url
    .replace(/([?&])cut=\d{2,3}(&?)/g, (_, sep, trail) =>
      sep === '?' && trail ? '?' : trail ? sep : ''
    )
    .replace(/([?&])curve=-?\d{1,2}(&?)/g, (_, sep, trail) =>
      sep === '?' && trail ? '?' : trail ? sep : ''
    )
    .replace(/[?&]$/, '');

  const normalizedCut = Math.round(Math.max(58, Math.min(100, cutPercent)));
  const normalizedCurve = Math.round(Math.max(-25, Math.min(25, curvePercent)));

  const params = [];
  if (normalizedCut !== DEFAULT_CUT_PERCENT) params.push(`cut=${normalizedCut}`);
  if (normalizedCurve !== DEFAULT_CURVE_PERCENT && normalizedCut < 99) {
    params.push(`curve=${normalizedCurve}`);
  }
  if (params.length === 0) return cleanUrl;

  const joiner = cleanUrl.includes('?') ? '&' : '?';
  return `${cleanUrl}${joiner}${params.join('&')}`;
}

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
 * Dibuja el recorte con zoom, posición y rotación en cualquier contexto Canvas 2D 750x600.
 */
export function drawFramedCutout(ctx, analysis, transform = {}) {
  if (!ctx || !analysis?.canvas) return;
  const { crop } = analysis;
  const { dx, dy, drawW, drawH } = computeFramePlacement(
    crop.width,
    crop.height,
    transform
  );
  const rotation = Number(transform.rotation || 0);

  ctx.clearRect(0, 0, FRAME_W, FRAME_H);
  ctx.save();
  ctx.translate(dx + drawW / 2, dy + drawH / 2);
  if (rotation !== 0) {
    ctx.rotate((rotation * Math.PI) / 180);
  }
  ctx.drawImage(
    analysis.canvas,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    -drawW / 2,
    -drawH / 2,
    drawW,
    drawH
  );
  ctx.restore();
}

/**
 * Renderiza el recorte con zoom/desplazamiento/rotación sobre 750x600 y devuelve WebP + DataURL.
 */
export function renderFramedCutout(analysis, transform = {}) {
  return new Promise((resolve, reject) => {
    if (!analysis?.canvas) {
      reject(new Error('Canvas no disponible'));
      return;
    }

    const out = document.createElement('canvas');
    out.width = FRAME_W;
    out.height = FRAME_H;
    const ctx = out.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas 2D no disponible'));
      return;
    }

    drawFramedCutout(ctx, analysis, transform);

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
