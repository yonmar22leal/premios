// src/utils/offlineStore.js
// Almacén offline para categorías, nominados, asignaciones, assets de la app
// y bus local (BroadcastChannel + localStorage) entre Panel de Control y Proyector.
import { supabase } from '../services/supabase.js';
import { assetUrl } from './assets.js';
import { preloadMediaUrls } from './imageCache.js';

const CATALOG_KEY = 'premios_iec_catalog_v1';
const LOCAL_STATE_KEY = 'premios_iec_local_state_v1';
const OFFLINE_MODE_KEY = 'premios_iec_offline_mode';
const LOCAL_EVENT_KEY = 'premios_iec_local_event_v1';
const CHANNEL_NAME = 'premios_iec_local_bus';
const APP_CACHE_NAME = 'premios-iec-app-v1';

const DEFAULT_LOCAL_STATE = {
  id: 1,
  current_view: 'title',
  current_category_id: null,
  is_voting_open: true,
};

let sharedBroadcastChannel = null;

function getBroadcastChannel() {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedBroadcastChannel) {
    sharedBroadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
  return sharedBroadcastChannel;
}

export function isOfflineModeEnabled() {
  try {
    return localStorage.getItem(OFFLINE_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOfflineModeEnabled(enabled) {
  const flag = Boolean(enabled);
  try {
    localStorage.setItem(OFFLINE_MODE_KEY, flag ? '1' : '0');
  } catch {
    // Ignorar errores de almacenamiento
  }
  postLocalControlEvent('offline_mode', { enabled: flag });
}

export function getOfflineCatalog() {
  try {
    const raw = localStorage.getItem(CATALOG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.categories) || !Array.isArray(parsed?.nominees)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveOfflineCatalog({ categories, nominees, joins }) {
  const payload = {
    updatedAt: new Date().toISOString(),
    categories: categories || [],
    nominees: nominees || [],
    joins: joins || [],
  };
  try {
    localStorage.setItem(CATALOG_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('No se pudo guardar catálogo offline:', err);
  }
  return payload;
}

export function getOfflineCategories() {
  const cat = getOfflineCatalog();
  if (!cat?.categories) return [];
  return [...cat.categories].sort((a, b) => Number(a.id) - Number(b.id));
}

export function getOfflineCategoryName(categoryId) {
  if (!categoryId) return null;
  const cat = getOfflineCatalog();
  const found = cat?.categories?.find((c) => String(c.id) === String(categoryId));
  return found ? { id: found.id, name: found.name } : null;
}

export function getOfflineNomineeIdsForCategory(categoryId) {
  if (!categoryId) return [];
  const cat = getOfflineCatalog();
  if (!cat?.joins) return [];
  return cat.joins
    .filter((j) => String(j.category_id) === String(categoryId))
    .map((j) => j.nominee_id);
}

export function getOfflineNomineesForCategory(categoryId) {
  if (!categoryId) return [];
  const cat = getOfflineCatalog();
  if (!cat) return [];
  const idSet = new Set(getOfflineNomineeIdsForCategory(categoryId).map(String));
  return (cat.nominees || []).filter((n) => idSet.has(String(n.id)));
}

export function getLocalPresentationState() {
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return DEFAULT_LOCAL_STATE;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? { ...DEFAULT_LOCAL_STATE, ...parsed }
      : DEFAULT_LOCAL_STATE;
  } catch {
    return DEFAULT_LOCAL_STATE;
  }
}

export function saveLocalPresentationState(nextState) {
  if (!nextState) return DEFAULT_LOCAL_STATE;
  const normalized = { ...DEFAULT_LOCAL_STATE, ...nextState };
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignorar
  }
  return normalized;
}

/**
 * Envía un evento local instantáneo entre Panel de Control y Proyector en la misma PC.
 */
export function postLocalControlEvent(event, payload = {}) {
  const message = { event, payload, ts: Date.now(), nonce: Math.random() };
  try {
    getBroadcastChannel()?.postMessage(message);
  } catch {
    // Fallback a storage event
  }
  try {
    localStorage.setItem(LOCAL_EVENT_KEY, JSON.stringify(message));
  } catch {
    // Ignorar
  }
}

/**
 * Escucha eventos locales vía BroadcastChannel y evento `storage`.
 */
export function subscribeLocalControlEvents(handler) {
  const bc = getBroadcastChannel();

  const onBc = (e) => {
    if (e?.data?.event) handler(e.data);
  };

  const onStorage = (e) => {
    if (e.key !== LOCAL_EVENT_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue);
      if (parsed?.event) handler(parsed);
    } catch {
      // Ignorar
    }
  };

  bc?.addEventListener('message', onBc);
  window.addEventListener('storage', onStorage);

  return () => {
    bc?.removeEventListener('message', onBc);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Descarga silenciosamente categorías, nominados y asignaciones cuando hay conexión.
 */
export async function refreshOfflineCatalogQuietly() {
  try {
    const [catsRes, nomsRes, joinsRes] = await Promise.all([
      supabase.from('categories').select('*').order('id', { ascending: true }),
      supabase.from('nominees').select('id, name, img_url, video_url').order('id', { ascending: true }),
      supabase.from('nominee_categories').select('category_id, nominee_id'),
    ]);

    if (catsRes.error || nomsRes.error || joinsRes.error) return null;

    return saveOfflineCatalog({
      categories: catsRes.data || [],
      nominees: nomsRes.data || [],
      joins: joinsRes.data || [],
    });
  } catch {
    return null;
  }
}

/**
 * Precachea todo el shell de la app + audios + fuentes + catálogo + todas las fotos
 * para poder presentar sin conexión y usar internet solo al consultar al ganador.
 */
export async function syncAllForOffline({ onProgress } = {}) {
  onProgress?.({ phase: 'catalog', done: 0, total: 1, label: 'Descargando categorías y nominados...' });

  const [catsRes, nomsRes, joinsRes] = await Promise.all([
    supabase.from('categories').select('*').order('id', { ascending: true }),
    supabase.from('nominees').select('id, name, img_url, video_url').order('id', { ascending: true }),
    supabase.from('nominee_categories').select('category_id, nominee_id'),
  ]);

  if (catsRes.error) throw catsRes.error;
  if (nomsRes.error) throw nomsRes.error;
  if (joinsRes.error) throw joinsRes.error;

  const categories = catsRes.data || [];
  const nominees = nomsRes.data || [];
  const joins = joinsRes.data || [];

  const saved = saveOfflineCatalog({ categories, nominees, joins });

  // Cachear recursos base de la interfaz (HTML, JS, CSS, fuente, fondo, audios)
  onProgress?.({ phase: 'assets', done: 0, total: 1, label: 'Guardando interfaz y audios offline...' });
  try {
    if (typeof caches !== 'undefined') {
      const appCache = await caches.open(APP_CACHE_NAME);
      const shellUrls = new Set([
        './',
        assetUrl('index.html'),
        assetUrl('vite.svg'),
        assetUrl('images/2.png'),
        assetUrl('fonts/MONTSERRAT-VARIABLEFONT_WGHT.TTF'),
        assetUrl('audio/drumroll.mp3'),
        assetUrl('audio/winner.mp3'),
      ]);

      document.querySelectorAll('script[src], link[rel="stylesheet"][href]').forEach((el) => {
        const href = el.getAttribute('src') || el.getAttribute('href');
        if (href) shellUrls.add(new URL(href, window.location.href).href);
      });

      await Promise.all(
        Array.from(shellUrls).map(async (u) => {
          try {
            const res = await fetch(u, { cache: 'reload' });
            if (res.ok) await appCache.put(u, res);
          } catch {
            // Ignorar assets opcionales
          }
        })
      );
    }
  } catch {
    // Ignorar si CacheStorage no está disponible
  }

  // Descargar y guardar todas las fotos de nominados en CacheStorage + RAM
  const imgUrls = nominees.map((n) => n.img_url).filter(Boolean);
  await preloadMediaUrls(imgUrls, {
    concurrency: 4,
    onProgress: ({ done, total }) => {
      onProgress?.({
        phase: 'photos',
        done,
        total,
        label: total > 0 ? `Guardando fotos (${done}/${total})...` : 'Sin fotos pendientes',
      });
    },
  });

  return {
    categoriesCount: categories.length,
    nomineesCount: nominees.length,
    photosCount: imgUrls.length,
    updatedAt: saved.updatedAt,
  };
}
