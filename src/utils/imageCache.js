// src/utils/imageCache.js
// Caché persistente en CacheStorage + ObjectURLs en memoria RAM para evitar
// que las fotos de Supabase Storage (servidas con `no-cache`) se vuelvan a descargar.
import { useEffect, useState } from 'react';
import { mediaUrl } from './assets.js';

const MEDIA_CACHE_NAME = 'premios-iec-media-v1';

const memoryUrlMap = new Map();
const inflightMap = new Map();

function normalizeCacheKey(resolvedUrl) {
  if (!resolvedUrl) return '';
  if (resolvedUrl.startsWith('data:') || resolvedUrl.startsWith('blob:')) {
    return resolvedUrl;
  }
  return resolvedUrl
    .split('#')[0]
    .replace(/([?&])(cut=\d{2,3}|curve=-?\d{1,2})(&?)/g, (_, sep, __, trail) =>
      sep === '?' && trail ? '?' : trail ? sep : ''
    )
    .replace(/[?&]$/, '');
}

function preDecodeImage(src) {
  if (typeof Image === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = resolve;
    img.src = src;
  });
}

/**
 * Devuelve al instante (0ms) el `blob:` en RAM si la foto ya fue precargada/cacheada.
 */
export function getCachedMediaUrlSync(resolvedUrl) {
  if (!resolvedUrl) return '';
  if (resolvedUrl.startsWith('data:') || resolvedUrl.startsWith('blob:')) {
    return resolvedUrl;
  }
  const key = normalizeCacheKey(resolvedUrl);
  return memoryUrlMap.get(key) || null;
}

/**
 * Resuelve la foto desde RAM -> CacheStorage (disco) -> Red (guardando en CacheStorage).
 */
export function resolveCachedMediaUrl(resolvedUrl) {
  if (!resolvedUrl) return Promise.resolve('');
  if (resolvedUrl.startsWith('data:') || resolvedUrl.startsWith('blob:')) {
    return Promise.resolve(resolvedUrl);
  }

  const key = normalizeCacheKey(resolvedUrl);
  if (memoryUrlMap.has(key)) {
    return Promise.resolve(memoryUrlMap.get(key));
  }
  if (inflightMap.has(key)) {
    return inflightMap.get(key);
  }

  const promise = (async () => {
    try {
      const cache =
        typeof caches !== 'undefined'
          ? await caches.open(MEDIA_CACHE_NAME).catch(() => null)
          : null;

      if (cache) {
        const cachedRes = await cache.match(key);
        if (cachedRes) {
          const blob = await cachedRes.blob();
          const objUrl = URL.createObjectURL(blob);
          memoryUrlMap.set(key, objUrl);
          await preDecodeImage(objUrl);
          return objUrl;
        }
      }

      const isRemote = /^https?:\/\//i.test(key);
      const res = await fetch(key, {
        mode: isRemote ? 'cors' : 'same-origin',
        cache: 'force-cache',
      });

      if (!res.ok) {
        return resolvedUrl;
      }

      if (cache) {
        await cache.put(key, res.clone()).catch(() => {});
      }

      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      memoryUrlMap.set(key, objUrl);
      await preDecodeImage(objUrl);
      return objUrl;
    } catch {
      return resolvedUrl;
    } finally {
      inflightMap.delete(key);
    }
  })();

  inflightMap.set(key, promise);
  return promise;
}

/**
 * Precarga una lista de URLs crudas (tal como vienen de Supabase) con concurrencia controlada
 * para no saturar conexiones lentas.
 */
export async function preloadMediaUrls(
  rawUrls = [],
  { concurrency = 4, onProgress } = {}
) {
  const uniqueResolved = [];
  const seen = new Set();

  for (const raw of rawUrls) {
    if (!raw) continue;
    const resolved = mediaUrl(raw);
    const key = normalizeCacheKey(resolved);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    uniqueResolved.push(resolved);
  }

  const total = uniqueResolved.length;
  if (total === 0) {
    onProgress?.({ done: 0, total: 0 });
    return;
  }

  let done = 0;
  onProgress?.({ done: 0, total });

  let cursor = 0;
  const workerCount = Math.min(concurrency, total);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < total) {
      const idx = cursor;
      cursor += 1;
      await resolveCachedMediaUrl(uniqueResolved[idx]);
      done += 1;
      onProgress?.({ done, total });
    }
  });

  await Promise.all(workers);
}

/**
 * Hook React que usa caché síncrona en RAM y carga persistente sin revalidar por red.
 */
export function useCachedMediaSrc(resolvedSrc) {
  const syncUrl = getCachedMediaUrlSync(resolvedSrc);
  const [asyncEntry, setAsyncEntry] = useState(null);

  useEffect(() => {
    if (!resolvedSrc || getCachedMediaUrlSync(resolvedSrc)) return undefined;
    let active = true;
    resolveCachedMediaUrl(resolvedSrc).then((finalUrl) => {
      if (active && finalUrl) {
        setAsyncEntry({ src: resolvedSrc, url: finalUrl });
      }
    });
    return () => {
      active = false;
    };
  }, [resolvedSrc]);

  if (!resolvedSrc) return '';
  if (syncUrl) return syncUrl;
  if (asyncEntry?.src === resolvedSrc) return asyncEntry.url;
  return typeof caches !== 'undefined' ? '' : resolvedSrc;
}
