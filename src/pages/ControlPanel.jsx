import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, FolderKanban, QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { supabase } from '../services/supabase.js';
import { getVoteUrl } from '../utils/assets.js';
import { getStoredTheme, storeTheme } from '../utils/projectorTheme.js';
import drumrollSfx from '/audio/drumroll.mp3';
import winnerSfx from '/audio/winner.mp3';
import StateInfo from '../components/controlpanel/StateInfo.jsx';
import CategoryControls from '../components/controlpanel/CategoryControls.jsx';
import BackgroundSelector from '../components/controlpanel/BackgroundSelector.jsx';
import NomineeList from '../components/controlpanel/NomineeList.jsx';
import RevealWinnerButton from '../components/controlpanel/RevealWinnerButton.jsx';
import Loader from '../components/controlpanel/Loader.jsx';
import VoteResetter from '../components/controlpanel/VoteResetter.jsx';

const ControlPanel = () => {
  const [state, setState] = useState(null);
  const [categories, setCategories] = useState([]);
  const [nomineesList, setNomineesList] = useState([]);
  const [voteCounts, setVoteCounts] = useState({});
  const [totalVotes, setTotalVotes] = useState(0);
  const [loadingState, setLoadingState] = useState(true);
  const [loadingAction, setLoadingAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrOnProjector, setQrOnProjector] = useState(false);
  const [copiedLink, setCopiedLink] = useState('');
  const [stepRevealCount, setStepRevealCount] = useState(null);
  const [isAutoStepping, setIsAutoStepping] = useState(false);
  const [projectorTheme, setProjectorTheme] = useState(getStoredTheme);

  const controlChannelRef = useRef(null);
  const themeRef = useRef(projectorTheme);

  const publicVoteUrl = useMemo(() => getVoteUrl(false), []);

  const adminVoteUrl = useMemo(() => getVoteUrl(true), []);

  // Carga inicial de datos
  useEffect(() => {
    const load = async () => {
      setLoadingState(true);
      setErrorMsg('');

      const { data: st, error: stError } = await supabase
        .from('presentation_state')
        .select('*')
        .eq('id', 1)
        .single();

      if (stError) {
        console.error(stError);
        setErrorMsg('No se pudo cargar el estado de presentación.');
      } else {
        setState(st);
      }

      const { data: cats, error: catsError } = await supabase
        .from('categories')
        .select('*')
        .order('id', { ascending: true });

      if (catsError) {
        console.error(catsError);
      } else {
        setCategories(cats || []);
      }

      setLoadingState(false);
    };
    load();
  }, []);

  // Suscripción realtime al estado y canal de control persistente
  useEffect(() => {
    const channel = supabase
      .channel('presentation_state_changes_control')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'presentation_state', filter: 'id=eq.1' },
        (payload) => {
          setState(payload.new);
        }
      )
      .subscribe();

    const controlChan = supabase
      .channel('presentation_control')
      .on('broadcast', { event: 'refresh' }, () => {})
      .on('broadcast', { event: 'request_theme' }, () => {
        // El proyector acaba de conectarse: le mandamos el fondo elegido
        const chan = controlChannelRef.current;
        if (!chan) return;
        const payload = { theme: themeRef.current };
        if (typeof chan.httpSend === 'function') {
          chan.httpSend('set_theme', payload).catch(() => {});
        } else {
          chan.send({ type: 'broadcast', event: 'set_theme', payload });
        }
      })
      .subscribe();

    controlChannelRef.current = controlChan;

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(controlChan);
      controlChannelRef.current = null;
    };
  }, []);

  // Cargar votos de la categoría activa
  const fetchVotesForCategory = useCallback(async (categoryId) => {
    if (!categoryId) {
      setVoteCounts({});
      setTotalVotes(0);
      return;
    }

    const { data, error } = await supabase
      .from('votes')
      .select('nominee_id')
      .eq('category_id', categoryId);

    if (error) {
      console.error('Error cargando votos:', error);
      return;
    }

    const counts = {};
    (data || []).forEach((v) => {
      counts[v.nominee_id] = (counts[v.nominee_id] || 0) + 1;
    });
    setVoteCounts(counts);
    setTotalVotes(data?.length || 0);
  }, []);

  // Cargar nominados cuando cambie la categoría
  useEffect(() => {
    let active = true;
    const categoryId = state?.current_category_id;

    const loadNoms = async () => {
      setStepRevealCount(null);
      setIsAutoStepping(false);
      if (!categoryId) {
        if (active) {
          setNomineesList([]);
          setVoteCounts({});
          setTotalVotes(0);
        }
        return;
      }

      try {
        const [{ data: joins, error: joinsError }] = await Promise.all([
          supabase
            .from('nominee_categories')
            .select('nominee_id')
            .eq('category_id', categoryId),
          fetchVotesForCategory(categoryId),
        ]);

        if (!active) return;

        if (joinsError || !joins?.length) {
          setNomineesList([]);
          return;
        }

        const { data: noms, error: nomsError } = await supabase
          .from('nominees')
          .select('id, name, img_url, video_url')
          .in(
            'id',
            joins.map((j) => j.nominee_id)
          );

        if (!active) return;
        if (nomsError) {
          console.error('Error loading nominees for control panel', nomsError);
          setNomineesList([]);
          return;
        }

        setNomineesList(noms || []);
      } catch (e) {
        console.error('Error loading nominees', e);
        if (active) setNomineesList([]);
      }
    };

    loadNoms();
    return () => {
      active = false;
    };
  }, [state?.current_category_id, fetchVotesForCategory]);

  // Suscripción en tiempo real a nuevos votos
  useEffect(() => {
    const categoryId = state?.current_category_id;
    if (!categoryId) return;

    const votesChannel = supabase
      .channel(`control_votes_${categoryId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'votes' },
        () => {
          fetchVotesForCategory(categoryId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(votesChannel);
    };
  }, [state?.current_category_id, fetchVotesForCategory]);

  const sendControlBroadcast = useCallback(async (event, payload) => {
    try {
      const chan = controlChannelRef.current;
      if (!chan) return;
      if (typeof chan.httpSend === 'function') {
        await chan.httpSend(event, payload);
      } else {
        await chan.send({ type: 'broadcast', event, payload });
      }
    } catch (err) {
      console.warn(`[ControlPanel] Error enviando ${event}:`, err);
    }
  }, []);

  // Función para actualizar estado
  const updateState = useCallback(
    async (patch) => {
      if (!state) return;
      setLoadingAction(true);
      setErrorMsg('');

      const { data, error } = await supabase
        .from('presentation_state')
        .update(patch)
        .eq('id', 1)
        .select('*')
        .single();

      if (error) {
        console.error(error);
        setErrorMsg('Error al actualizar el estado.');
      } else {
        setState(data);
        await sendControlBroadcast('refresh', { ts: new Date().toISOString() });
      }

      setLoadingAction(false);
    },
    [state, sendControlBroadcast]
  );

  // Cambiar el fondo del proyector en vivo
  const changeProjectorTheme = async (themeId) => {
    themeRef.current = themeId;
    setProjectorTheme(themeId);
    storeTheme(themeId);
    await sendControlBroadcast('set_theme', { theme: themeId });
  };

  // Presentar nominado en proyector
  const presentNominee = async (nominee) => {
    if (!nominee?.video_url) return;
    await sendControlBroadcast('present_nominee', { nominee });
  };

  // Detener video en proyector
  const stopPresentation = async () => {
    await sendControlBroadcast('stop_presentation', { ts: Date.now() });
  };

  // Mostrar/Ocultar QR en proyector
  const toggleQrOnProjector = async (forceValue) => {
    const next = typeof forceValue === 'boolean' ? forceValue : !qrOnProjector;
    setQrOnProjector(next);
    await sendControlBroadcast('toggle_qr', { show: next, url: publicVoteUrl });
  };

  // Avance automático 1 por 1: al terminar de acomodarse uno (~3.15s), empieza el siguiente
  useEffect(() => {
    if (
      !isAutoStepping ||
      typeof stepRevealCount !== 'number' ||
      !state?.current_category_id ||
      nomineesList.length === 0
    ) {
      return undefined;
    }

    if (stepRevealCount >= nomineesList.length) {
      const stopTimer = setTimeout(() => {
        setIsAutoStepping(false);
      }, 3000);
      return () => clearTimeout(stopTimer);
    }

    const nextTimer = setTimeout(() => {
      const nextCount = stepRevealCount + 1;
      setStepRevealCount(nextCount);
      sendControlBroadcast('reveal_step', {
        categoryId: state.current_category_id,
        count: nextCount,
      });
    }, 3150);

    return () => clearTimeout(nextTimer);
  }, [
    isAutoStepping,
    stepRevealCount,
    state?.current_category_id,
    nomineesList.length,
    sendControlBroadcast,
  ]);

  // Mostrar todos los nominados (modo normal)
  const showAllNominees = async () => {
    if (!state?.current_category_id) return;
    setIsAutoStepping(false);
    setStepRevealCount(null);
    await sendControlBroadcast('reveal_step', {
      categoryId: state.current_category_id,
      count: null,
    });
    if (state.current_view !== 'nominees') {
      await updateState({
        current_view: 'nominees',
        current_category_id: state.current_category_id,
      });
    }
  };

  // Presentación uno por uno automática (modo opcional)
  const startStepReveal = async () => {
    if (!state?.current_category_id || nomineesList.length === 0) return;
    const initialCount = 1;
    setStepRevealCount(initialCount);
    setIsAutoStepping(nomineesList.length > 1);
    await sendControlBroadcast('reveal_step', {
      categoryId: state.current_category_id,
      count: initialCount,
    });
    if (state.current_view !== 'nominees') {
      await updateState({
        current_view: 'nominees',
        current_category_id: state.current_category_id,
      });
    }
  };

  const setStepCount = async (nextCount) => {
    if (!state?.current_category_id) return;
    const clamped = Math.max(1, Math.min(nextCount, nomineesList.length || 1));
    setIsAutoStepping(false);
    setStepRevealCount(clamped);
    await sendControlBroadcast('reveal_step', {
      categoryId: state.current_category_id,
      count: clamped,
    });
  };

  const copyToClipboard = async (text, tag) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(tag);
      setTimeout(() => setCopiedLink(''), 2000);
    } catch (e) {
      console.warn('No se pudo copiar al portapapeles:', e);
    }
  };

  // Acción guiada "Siguiente paso"
  const nextStepAction = useMemo(() => {
    if (!state) return null;
    const { current_view, current_category_id } = state;

    if (!current_category_id) {
      if (!categories.length) return null;
      return {
        label: 'Iniciar con 1ª categoría',
        onClick: () =>
          updateState({ current_view: 'category', current_category_id: categories[0].id }),
      };
    }

    if (current_view === 'category') {
      return {
        label: 'Mostrar nominados y votar',
        onClick: () =>
          updateState({ current_view: 'nominees', current_category_id }),
      };
    }

    if (current_view === 'nominees' || current_view === 'voting') {
      return {
        label: 'Revelar ganador',
        onClick: async () => {
          await updateState({ current_view: 'results', current_category_id });
          const drum = new Audio(drumrollSfx);
          drum.play().catch(console.error);
          setTimeout(() => {
            const win = new Audio(winnerSfx);
            win.play().catch(console.error);
          }, 5000);
        },
      };
    }

    if (current_view === 'results' || current_view === 'winner') {
      const idx = categories.findIndex(
        (c) => String(c.id) === String(current_category_id)
      );
      const nextCat = idx >= 0 && idx + 1 < categories.length ? categories[idx + 1] : null;
      if (nextCat) {
        return {
          label: `Siguiente: ${nextCat.name}`,
          onClick: () =>
            updateState({ current_view: 'category', current_category_id: nextCat.id }),
        };
      }
      return {
        label: 'Volver a portada final',
        onClick: () =>
          updateState({ current_view: 'title', current_category_id: null }),
      };
    }

    return null;
  }, [state, categories, updateState]);

  if (loadingState || !state) {
    return <Loader text="Cargando panel de control..." />;
  }

  return (
    <div className="min-h-screen bg-slate-950/75 backdrop-blur-sm text-white flex flex-col">
      <header className="px-4 sm:px-6 py-4 border-b border-amber-300/15 bg-slate-950/70 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-amber-300">
              Panel de Control · Premios IEC
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm">
              Dirige el proyector y las votaciones en tiempo real.
            </p>
            {errorMsg && <p className="text-xs text-red-400 mt-1">{errorMsg}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {loadingAction && (
              <span className="text-xs text-sky-300 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/30">
                Sincronizando...
              </span>
            )}

            <button
              type="button"
              onClick={() => toggleQrOnProjector()}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                qrOnProjector
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/20'
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/15'
              }`}
            >
              <QrCode className="w-4 h-4" />
              {qrOnProjector ? 'Ocultar QR en proyector' : 'Proyectar QR'}
            </button>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/5 border border-white/15 text-amber-100 hover:bg-white/10 transition"
            >
              <ExternalLink className="w-4 h-4" />
              Enlaces / QR
            </button>

            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-purple-500/20 border border-purple-400/40 text-purple-100 hover:bg-purple-500/30 transition"
            >
              <FolderKanban className="w-4 h-4" />
              Editar Nominados
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 py-6 max-w-5xl w-full mx-auto flex flex-col gap-5">
        <StateInfo
          state={state}
          categories={categories}
          totalVotes={totalVotes}
          nextStepAction={nextStepAction}
          loadingAction={loadingAction}
        />

        <CategoryControls
          categories={categories}
          state={state}
          updateState={updateState}
        />

        <BackgroundSelector value={projectorTheme} onChange={changeProjectorTheme} />

        {state.current_category_id && (
          <>
            <NomineeList
              state={state}
              nominees={nomineesList}
              presentNominee={presentNominee}
              stopPresentation={stopPresentation}
              showAllNominees={showAllNominees}
              stepRevealCount={stepRevealCount}
              isAutoStepping={isAutoStepping}
              onToggleAutoStep={() => setIsAutoStepping((prev) => !prev)}
              startStepReveal={startStepReveal}
              setStepCount={setStepCount}
              voteCounts={voteCounts}
              totalVotes={totalVotes}
            />
            <RevealWinnerButton
              state={state}
              updateState={updateState}
              drumrollSfx={drumrollSfx}
              winnerSfx={winnerSfx}
            />
          </>
        )}

        <VoteResetter
          state={state}
          categories={categories}
          onVotesChanged={() => fetchVotesForCategory(state.current_category_id)}
        />
      </main>

      {/* Modal con QR y enlaces de votación */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-amber-300/30 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-amber-200 flex items-center gap-2">
                <QrCode className="w-5 h-5" />
                Acceso para votar
              </h3>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-white p-4 rounded-2xl w-fit mx-auto shadow-lg">
              <QRCodeSVG value={publicVoteUrl} size={190} />
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-300 mb-1">
                  Enlace de votación público
                </p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={publicVoteUrl}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(publicVoteUrl, 'public')}
                    className="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1"
                  >
                    {copiedLink === 'public' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedLink === 'public' ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-purple-300 mb-1">
                  Enlace votación ADMIN
                </p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={adminVoteUrl}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-purple-400/30 text-xs text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(adminVoteUrl, 'admin')}
                    className="px-3 py-2 rounded-xl bg-purple-500 text-white text-xs font-bold flex items-center gap-1"
                  >
                    {copiedLink === 'admin' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedLink === 'admin' ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ControlPanel;
