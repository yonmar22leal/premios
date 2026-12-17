// src/utils/deviceFingerprint.js
// Identificador persistente multi-almacenamiento + huella digital multivariable
// diseñada para resistir borrado de caché/incógnito y distinguir dispositivos del mismo modelo.

const STORAGE_KEY = 'iec_voter_id';
const LEGACY_STORAGE_KEY = 'user_id';
const IDB_NAME = 'iec_voting_db';
const IDB_STORE = 'identity';
const CACHE_NAME = 'iec-voter-cache-v1';
const CACHE_URL = '/__iec_voter_token__';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let cachedFingerprintPromise = null;

function createUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readCookieId() {
  try {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    for (const raw of cookies) {
      const [k, ...rest] = raw.trim().split('=');
      if (k === STORAGE_KEY) {
        const val = decodeURIComponent(rest.join('='));
        if (UUID_RE.test(val)) return val;
      }
    }
  } catch {
    // Ignorar errores de acceso a cookies
  }
  return null;
}

function writeCookieId(id) {
  try {
    document.cookie = `${STORAGE_KEY}=${encodeURIComponent(id)}; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // Ignorar si cookies están deshabilitadas
  }
}

function readIndexedDbId() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(STORAGE_KEY);
          getReq.onsuccess = () => {
            const val = getReq.result;
            db.close();
            resolve(typeof val === 'string' && UUID_RE.test(val) ? val : null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeIndexedDbId(id) {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve();
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(id, STORAGE_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function readCacheStorageId() {
  try {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(CACHE_URL);
    if (!res) return null;
    const val = (await res.text()).trim();
    return UUID_RE.test(val) ? val : null;
  } catch {
    return null;
  }
}

async function writeCacheStorageId(id) {
  try {
    if (typeof caches === 'undefined') return;
    const cache = await caches.open(CACHE_NAME);
    await cache.put(CACHE_URL, new Response(id, { headers: { 'Content-Type': 'text/plain' } }));
  } catch {
    // Ignorar en entornos sin CacheStorage
  }
}

/**
 * Obtiene y sincroniza un UUID único en localStorage, cookies, IndexedDB y CacheStorage.
 * Si el usuario borra solo una parte de los datos del navegador, el token se recupera.
 */
export async function getPersistentVoterId() {
  let lsId = null;
  let legacyId = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw && UUID_RE.test(raw)) lsId = raw;
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy && UUID_RE.test(legacy)) legacyId = legacy;
  } catch {
    // Ignorar
  }

  const cookieId = readCookieId();
  const [idbId, cacheId] = await Promise.all([readIndexedDbId(), readCacheStorageId()]);

  const resolvedId = lsId || idbId || cookieId || cacheId || legacyId || createUuid();

  // Reparar cualquier almacenamiento que haya sido limpiado
  try {
    localStorage.setItem(STORAGE_KEY, resolvedId);
    localStorage.setItem(LEGACY_STORAGE_KEY, resolvedId);
  } catch {
    // Ignorar
  }
  if (cookieId !== resolvedId) writeCookieId(resolvedId);
  await Promise.all([
    idbId !== resolvedId ? writeIndexedDbId(resolvedId) : Promise.resolve(),
    cacheId !== resolvedId ? writeCacheStorageId(resolvedId) : Promise.resolve(),
  ]);

  return resolvedId;
}

async function getOsAndModelSignature() {
  try {
    if (navigator.userAgentData?.getHighEntropyValues) {
      const hints = await navigator.userAgentData.getHighEntropyValues([
        'architecture',
        'bitness',
        'model',
        'platform',
        'platformVersion',
      ]);
      const parts = [
        hints.platform || '',
        hints.platformVersion || '',
        hints.model || '',
        hints.architecture || '',
        hints.bitness || '',
      ];
      if (parts.some(Boolean)) {
        return parts.join('|');
      }
    }
  } catch {
    // Fallback a parsing de UserAgent sin marca de navegador
  }

  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    const iosMatch = ua.match(/OS (\d+[_\d]*)/i);
    const kind = /iPad/i.test(ua) ? 'iPad' : /iPod/i.test(ua) ? 'iPod' : 'iPhone';
    return `iOS|${kind}|${iosMatch ? iosMatch[1] : 'unknown'}`;
  }
  if (/Android/i.test(ua)) {
    const ver = ua.match(/Android\s+([0-9.]+)/i);
    const modelMatch = ua.match(/Android[^;)]+;\s*([^;)]+)/i);
    const model = modelMatch ? modelMatch[1].replace(/\s*Build\/.*/i, '').trim() : '';
    return `Android|${ver ? ver[1] : 'unknown'}|${model}`;
  }
  return `Desktop|${navigator.platform || 'unknown'}`;
}

function getDisplayAndHardwareSignature() {
  // Normalizar min/max para que girar el celular horizontalmente no cambie la huella
  const sw = Math.min(screen.width || 0, screen.height || 0);
  const sh = Math.max(screen.width || 0, screen.height || 0);
  const aw = Math.min(screen.availWidth || 0, screen.availHeight || 0);
  const ah = Math.max(screen.availWidth || 0, screen.availHeight || 0);
  const availDelta = Math.abs(sh - ah) + Math.abs(sw - aw);

  return [
    `${sw}x${sh}`,
    `ad:${availDelta}`,
    `cd:${screen.colorDepth || 0}`,
    `dpr:${Number(window.devicePixelRatio || 1).toFixed(2)}`,
    `hc:${navigator.hardwareConcurrency || 0}`,
    `dm:${navigator.deviceMemory || 0}`,
    `tp:${navigator.maxTouchPoints || 0}`,
  ].join('|');
}

function getPreferencesAndLocaleSignature() {
  const mq = (query) => {
    try {
      return window.matchMedia?.(query)?.matches ? 1 : 0;
    } catch {
      return -1;
    }
  };

  let rootFont = '';
  try {
    rootFont = getComputedStyle(document.documentElement).fontSize || '';
  } catch {
    rootFont = '';
  }

  let tz = '';
  let cal = '';
  let num = '';
  let loc = '';
  try {
    const opts = Intl.DateTimeFormat().resolvedOptions();
    tz = opts.timeZone || '';
    cal = opts.calendar || '';
    num = opts.numberingSystem || '';
    loc = opts.locale || '';
  } catch {
    // Ignorar
  }

  const langs = Array.isArray(navigator.languages)
    ? navigator.languages.join(',')
    : navigator.language || '';

  return [
    `dark:${mq('(prefers-color-scheme: dark)')}`,
    `light:${mq('(prefers-color-scheme: light)')}`,
    `rm:${mq('(prefers-reduced-motion: reduce)')}`,
    `con:${mq('(prefers-contrast: more)')}`,
    `p3:${mq('(color-gamut: p3)')}`,
    `hdr:${mq('(dynamic-range: high)')}`,
    `ptr:${mq('(pointer: coarse)') ? 'coarse' : 'fine'}`,
    `rf:${rootFont}`,
    `langs:${langs}`,
    `tz:${tz}`,
    `cal:${cal}`,
    `num:${num}`,
    `loc:${loc}`,
  ].join('|');
}

function getFontsSignature() {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-canvas';

    const testFonts = [
      'Roboto',
      'Noto Sans',
      'Noto Color Emoji',
      'SamsungOne',
      'MiSans',
      'San Francisco',
      'Apple Color Emoji',
      'Helvetica Neue',
      'Segoe UI',
      'Segoe UI Emoji',
      'Arial',
      'Georgia',
      'Times New Roman',
      'Courier New',
      'Trebuchet MS',
      'Verdana',
      'Tahoma',
      'Impact',
    ];
    const sample = 'mmmmmmmmlli1WW🏆✨IEC2025áéíóú';
    ctx.font = '32px monospace';
    const baseWidth = ctx.measureText(sample).width;

    const deltas = testFonts.map((font) => {
      ctx.font = `32px "${font}", monospace`;
      return Math.round((ctx.measureText(sample).width - baseWidth) * 100);
    });
    return deltas.join(',');
  } catch {
    return 'no-fonts';
  }
}

function getCanvasSignature() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-canvas';

    ctx.textBaseline = 'top';
    const grad = ctx.createLinearGradient(0, 0, 240, 64);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 240, 64);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '15px sans-serif';
    ctx.fillText('Premios IEC 2025 🏆✨', 8, 8);

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(190, 32, 20, 0, Math.PI * 1.65);
    ctx.stroke();

    const raw = canvas.toDataURL();
    // Tomar segmentos representativos del PNG base64
    return `${raw.length}:${raw.slice(-96)}`;
  } catch {
    return 'no-canvas';
  }
}

function getWebGLSignature() {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return 'no-webgl';

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = dbg
      ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);

    const exts = gl.getSupportedExtensions() || [];
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxRb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
    const maxAttribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    const lineRange = gl.getParameter(gl.ALIASED_LINE_WIDTH_RANGE);

    return [
      vendor || '',
      renderer || '',
      exts.length,
      maxTex,
      maxRb,
      maxAttribs,
      lineRange ? Array.from(lineRange).join(',') : '',
    ].join('|');
  } catch {
    return 'no-webgl';
  }
}

async function getAudioSignature() {
  try {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx) return 'no-audio';

    const ctx = new OfflineCtx(1, 4410, 44100);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(10000, ctx.currentTime);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-50, ctx.currentTime);
    comp.knee.setValueAtTime(40, ctx.currentTime);
    comp.ratio.setValueAtTime(12, ctx.currentTime);
    comp.attack.setValueAtTime(0, ctx.currentTime);
    comp.release.setValueAtTime(0.25, ctx.currentTime);

    osc.connect(comp);
    comp.connect(ctx.destination);
    osc.start(0);

    const rendered = await Promise.race([
      ctx.startRendering(),
      new Promise((resolve) => setTimeout(() => resolve(null), 350)),
    ]);

    if (!rendered) return 'audio-timeout';
    const data = rendered.getChannelData(0);
    let sum = 0;
    for (let i = 1000; i < 3000; i += 1) {
      sum += Math.abs(data[i]);
    }
    return `audio:${sum.toFixed(6)}`;
  } catch {
    return 'no-audio';
  }
}

function getMathSignature() {
  return [
    Math.tan(-1e300),
    Math.sinh(1),
    Math.expm1(1),
    Math.atan2(0.5, 0.3),
  ]
    .map((n) => Number(n).toString().slice(0, 12))
    .join(',');
}

async function sha256Hex(input) {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Respaldo determinístico de 64 caracteres hex para contextos HTTP no seguros (LAN)
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x243f6a88, 0xb7e15162, 0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a];
  return seeds
    .map((seed, idx) => {
      let h = seed ^ (idx * 0x45d9f3b);
      for (let i = 0; i < input.length; i += 1) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
      }
      return (h >>> 0).toString(16).padStart(8, '0');
    })
    .join('');
}

/**
 * Calcula una huella SHA-256 estable combinando hardware, GPU, fuentes,
 * audio DSP, idioma/teclado, preferencias del sistema y versión de sistema/modelo.
 */
export async function getDeviceFingerprint() {
  if (!cachedFingerprintPromise) {
    cachedFingerprintPromise = (async () => {
      const [osModel, audio] = await Promise.all([
        getOsAndModelSignature(),
        getAudioSignature(),
      ]);

      const payload = [
        `os=${osModel}`,
        `hw=${getDisplayAndHardwareSignature()}`,
        `pref=${getPreferencesAndLocaleSignature()}`,
        `fonts=${getFontsSignature()}`,
        `canvas=${getCanvasSignature()}`,
        `webgl=${getWebGLSignature()}`,
        `audio=${audio}`,
        `math=${getMathSignature()}`,
      ].join('||');

      return sha256Hex(payload);
    })();
  }
  return cachedFingerprintPromise;
}
