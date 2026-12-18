// ProjectorView.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone } from 'lucide-react';
import { supabase } from '../services/supabase.js';
import { getVoteUrl } from '../utils/assets.js';
import { preloadMediaUrls } from '../utils/imageCache.js';
import {
  getLocalPresentationState,
  getOfflineCategoryName,
  getOfflineNomineesForCategory,
  isOfflineModeEnabled,
  refreshOfflineCatalogQuietly,
  saveLocalPresentationState,
  subscribeLocalControlEvents,
} from '../utils/offlineStore.js';
import {
  getStoredTheme,
  isValidTheme,
  resolveTheme,
  storeTheme,
} from '../utils/projectorTheme.js';
import TitleScreen from '../components/projector/TitleScreen.jsx';
import CategoriesView from '../components/projector/CategoriesView.jsx';
import CategoryAnnounce from '../components/projector/CategoryAnnounce.jsx';
import NomineesView from '../components/projector/NomineesView.jsx';
import WinnerView from '../components/projector/WinnerView.jsx';
import PresentationView from '../components/projector/PresentationView.jsx';
import ThemeBackground from '../components/projector/ThemeBackground.jsx';

const ProjectorView = () => {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nominees, setNominees] = useState(null);
  const [remotePresentation, setRemotePresentation] = useState(null);
  const [qrOverlay, setQrOverlay] = useState({ show: false, url: '' });
  const [stepReveal, setStepReveal] = useState(null); // { categoryId, count } | null
  const [activeCategoryName, setActiveCategoryName] = useState(null);
  const [themeId, setThemeId] = useState(getStoredTheme);

  const cacheRef = useRef({ categories: {} });
  const lastStateJsonRef = useRef(null);
  const offlineModeRef = useRef(isOfflineModeEnabled());

  const preloadAllNomineeMedia = useCallback(async () => {
    try {
      const catalog = await refreshOfflineCatalogQuietly();
      if (catalog?.nominees?.length) {
        preloadMediaUrls(
          catalog.nominees.map((item) => item.img_url),
          { concurrency: 4 }
        );
        return;
      }
      if (!navigator.onLine) return;
      const { data } = await supabase
        .from('nominees')
        .select('img_url')
        .not('img_url', 'is', null);
      if (data?.length) {
        preloadMediaUrls(
          data.map((item) => item.img_url),
          { concurrency: 4 }
        );
      }
    } catch (err) {
      console.warn('Error precargando imágenes de nominados:', err);
    }
  }, []);

  const loadNominees = useCallback(async (categoryId) => {
    if (cacheRef.current[categoryId]) {
      const cached = cacheRef.current[categoryId];
      setNominees(cached);
      preloadMediaUrls(
        cached.map((n) => n.img_url),
        { concurrency: 6 }
      );
      return;
    }

    const offlineList = getOfflineNomineesForCategory(categoryId);
    if (offlineList.length > 0 && (offlineModeRef.current || !navigator.onLine)) {
      cacheRef.current[categoryId] = offlineList;
      setNominees(offlineList);
      preloadMediaUrls(
        offlineList.map((n) => n.img_url),
        { concurrency: 6 }
      );
      return;
    }

    try {
      const { data: joins, error: joinsError } = await supabase
        .from('nominee_categories')
        .select('nominee_id')
        .eq('category_id', categoryId);

      if (joinsError) {
        throw joinsError;
      }

      if (!joins || joins.length === 0) {
        setNominees(offlineList);
        cacheRef.current[categoryId] = offlineList;
        return;
      }

      const nomineeIds = joins.map((j) => j.nominee_id);
      const { data: nomineesData, error: nomineesError } = await supabase
        .from('nominees')
        .select('id, name, img_url, video_url')
        .in('id', nomineeIds)
        .order('id', { ascending: true });

      if (nomineesError) {
        throw nomineesError;
      }

      const result = nomineesData || [];
      setNominees(result);
      cacheRef.current[categoryId] = result;
      preloadMediaUrls(
        result.map((n) => n.img_url),
        { concurrency: 6 }
      );
    } catch (err) {
      console.error('Error loadNominees (usando respaldo offline si existe)', err);
      setNominees(offlineList);
      cacheRef.current[categoryId] = offlineList;
      preloadMediaUrls(
        offlineList.map((n) => n.img_url),
        { concurrency: 6 }
      );
    }
  }, []);

  const loadCategoryName = useCallback(async (categoryId) => {
    if (cacheRef.current.categories[categoryId]) {
      return cacheRef.current.categories[categoryId];
    }

    const offlineCat = getOfflineCategoryName(categoryId);
    if (offlineCat && (offlineModeRef.current || !navigator.onLine)) {
      cacheRef.current.categories[categoryId] = offlineCat;
      return offlineCat;
    }

    try {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name')
        .eq('id', categoryId)
        .single();

      if (error || !data) {
        const fallback = offlineCat || { id: categoryId, name: `Categoría ${categoryId}` };
        cacheRef.current.categories[categoryId] = fallback;
        return fallback;
      }

      cacheRef.current.categories[categoryId] = data;
      return data;
    } catch (err) {
      console.error('Error loadCategoryName', err);
      const fallback = offlineCat || { id: categoryId, name: `Categoría ${categoryId}` };
      cacheRef.current.categories[categoryId] = fallback;
      return fallback;
    }
  }, []);

  const applyStateSnapshot = useCallback(
    async (stateData) => {
      if (!stateData) return;
      const serialized = JSON.stringify({
        current_view: stateData.current_view,
        current_category_id: stateData.current_category_id,
        is_voting_open: stateData.is_voting_open,
      });
      if (serialized === lastStateJsonRef.current) return;

      lastStateJsonRef.current = serialized;
      saveLocalPresentationState(stateData);
      setState(stateData);

      const { current_view, current_category_id } = stateData;

      if (current_category_id) {
        const cat = await loadCategoryName(current_category_id);
        setActiveCategoryName(cat);
      } else {
        setActiveCategoryName(null);
      }

      if ((current_view === 'nominees' || current_view === 'voting') && current_category_id) {
        await loadNominees(current_category_id);
      } else {
        setNominees(null);
      }
    },
    [loadCategoryName, loadNominees]
  );

  const fetchState = useCallback(
    async (isInitial) => {
      if (offlineModeRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        await applyStateSnapshot(getLocalPresentationState());
        if (isInitial) setLoading(false);
        return;
      }

      try {
        const { data: stateData, error } = await supabase
          .from('presentation_state')
          .select('*')
          .eq('id', 1)
          .single();

        if (error || !stateData) {
          console.error('Error al obtener presentation_state', error);
          if (isInitial) {
            await applyStateSnapshot(getLocalPresentationState());
            setLoading(false);
          }
          return;
        }

        await applyStateSnapshot(stateData);
        if (isInitial) setLoading(false);
      } catch (err) {
        console.error('Error en fetchState', err);
        if (isInitial) {
          await applyStateSnapshot(getLocalPresentationState());
          setLoading(false);
        }
      }
    },
    [applyStateSnapshot]
  );

  // Fetch inicial + broadcast + bus local offline + polling
  useEffect(() => {
    const initTimeout = setTimeout(() => {
      fetchState(true);
      if (navigator.onLine) {
        preloadAllNomineeMedia();
      }
    }, 0);

    const handleControlEvent = (eventName, payload) => {
      if (eventName === 'state_update' && payload) {
        applyStateSnapshot(payload);
      } else if (eventName === 'refresh') {
        fetchState(false);
      } else if (eventName === 'refresh_catalog') {
        cacheRef.current = { categories: {} };
        lastStateJsonRef.current = null;
        fetchState(false);
        preloadAllNomineeMedia();
      } else if (eventName === 'present_nominee') {
        const nominee = payload?.nominee || payload || null;
        if (nominee && nominee.video_url) {
          setRemotePresentation(nominee);
        }
      } else if (eventName === 'stop_presentation') {
        setRemotePresentation(null);
      } else if (eventName === 'toggle_qr') {
        setQrOverlay({
          show: Boolean(payload?.show),
          url: payload?.url || getVoteUrl(false),
        });
      } else if (eventName === 'reveal_step') {
        if (!payload || payload.count === null || payload.count === undefined) {
          setStepReveal(null);
        } else {
          setStepReveal({
            categoryId: payload.categoryId,
            count: Number(payload.count),
          });
        }
      } else if (eventName === 'set_theme') {
        if (payload && isValidTheme(payload.theme)) {
          storeTheme(payload.theme);
          setThemeId(payload.theme);
        }
      } else if (eventName === 'offline_mode') {
        offlineModeRef.current = Boolean(payload?.enabled);
      }
    };

    const unsubscribeLocal = subscribeLocalControlEvents(({ event, payload }) => {
      handleControlEvent(event, payload);
    });

    const channel = supabase.channel('presentation_control');

    channel.on('broadcast', { event: 'refresh' }, () => {
      handleControlEvent('refresh');
    });

    channel.on('broadcast', { event: 'refresh_catalog' }, () => {
      handleControlEvent('refresh_catalog');
    });

    channel.on('broadcast', { event: 'present_nominee' }, (msg) => {
      handleControlEvent('present_nominee', msg.nominee || msg.payload?.nominee);
    });

    channel.on('broadcast', { event: 'stop_presentation' }, () => {
      handleControlEvent('stop_presentation');
    });

    channel.on('broadcast', { event: 'toggle_qr' }, (msg) => {
      handleControlEvent('toggle_qr', msg.payload || msg);
    });

    channel.on('broadcast', { event: 'reveal_step' }, (msg) => {
      handleControlEvent('reveal_step', msg.payload || msg);
    });

    channel.on('broadcast', { event: 'set_theme' }, (msg) => {
      handleControlEvent('set_theme', msg.payload || msg);
    });

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channel.send({ type: 'broadcast', event: 'request_theme', payload: {} });
      }
    });

    const interval = setInterval(() => {
      if (!offlineModeRef.current && navigator.onLine) {
        fetchState(false);
      }
    }, 500);

    return () => {
      clearTimeout(initTimeout);
      unsubscribeLocal();
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [applyStateSnapshot, fetchState, preloadAllNomineeMedia]);

  if (loading || !state) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-2xl text-amber-200 animate-pulse">Preparando presentación...</p>
      </div>
    );
  }

  const { current_view, current_category_id } = state;
  const fallbackCategory = {
    id: current_category_id,
    name: activeCategoryName?.name || `Categoría ${current_category_id}`,
  };

  let mainContent = <TitleScreen />;

  if (remotePresentation) {
    mainContent = (
      <PresentationView
        nominee={remotePresentation}
        onEnd={() => setRemotePresentation(null)}
      />
    );
  } else if (current_view === 'title') {
    mainContent = <TitleScreen />;
  } else if (current_view === 'category') {
    if (current_category_id) {
      if (!activeCategoryName) {
        mainContent = (
          <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
            <p className="text-2xl text-amber-200 animate-pulse">Cargando categoría...</p>
          </div>
        );
      } else {
        mainContent = (
          <CategoryAnnounce
            key={`cat-${current_category_id}`}
            name={activeCategoryName.name}
          />
        );
      }
    } else {
      mainContent = <CategoriesView />;
    }
  } else if (current_view === 'nominees' || current_view === 'voting') {
    const visibleLimit =
      stepReveal && String(stepReveal.categoryId) === String(current_category_id)
        ? stepReveal.count
        : null;

    mainContent = (
      <NomineesView
        key={`nominees-${current_category_id}`}
        category={fallbackCategory}
        nominees={nominees}
        visibleLimit={visibleLimit}
      />
    );
  } else if (current_view === 'results' || current_view === 'winner') {
    mainContent = (
      <WinnerView
        key={`winner-${current_category_id}`}
        category={fallbackCategory}
      />
    );
  }

  return (
    <div className="relative min-h-screen">
      {!remotePresentation && (
        <ThemeBackground theme={resolveTheme(themeId, current_view)} />
      )}

      <div className="relative z-10 min-h-screen">{mainContent}</div>

      {/* Overlay de código QR activado desde el Panel de Control */}
      {qrOverlay.show && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-lg flex items-center justify-center p-8 animate-fadeIn">
          <div className="max-w-xl w-full rounded-3xl bg-slate-900/90 border-2 border-amber-300/45 p-10 text-center shadow-[0_0_80px_rgba(251,191,36,0.25)] flex flex-col items-center gap-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-sm font-bold uppercase tracking-[0.25em]">
              <Smartphone className="w-4 h-4" />
              Votación en vivo
            </div>

            <h2 className="text-3xl md:text-5xl font-black text-amber-200">
              ¡Escanea para votar!
            </h2>

            <div className="bg-white p-5 rounded-3xl shadow-2xl">
              <QRCodeSVG value={qrOverlay.url} size={260} />
            </div>

            <p className="text-slate-300 text-lg">
              Apunta la cámara de tu teléfono al código QR para elegir a tu favorito.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectorView;
