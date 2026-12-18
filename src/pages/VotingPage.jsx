import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, Send, ShieldCheck, Trophy } from 'lucide-react';
import { supabase } from '../services/supabase.js';
import { mediaUrl } from '../utils/assets.js';
import { preloadMediaUrls, useCachedMediaSrc } from '../utils/imageCache.js';
import { subscribeLocalControlEvents } from '../utils/offlineStore.js';
import { getVotedNomineeId, markCategoryVoted } from '../utils/votingCache.js';
import CategorySelector from '../components/votingpage/CategorySelector.jsx';
import NomineesGrid from '../components/votingpage/NomineesGrid.jsx';

const VotingPage = ({ isAdmin = false }) => {
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [nominees, setNominees] = useState([]);
  const [selectedNomineeId, setSelectedNomineeId] = useState(null);
  const [votedNomineeId, setVotedNomineeId] = useState(null);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingNominees, setLoadingNominees] = useState(false);
  const [sendingVote, setSendingVote] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [presentationState, setPresentationState] = useState(null);
  const [stepReveal, setStepReveal] = useState(null); // { categoryId, count } | null

  // Cargar categorías
  useEffect(() => {
    let active = true;
    const fetchCategories = async () => {
      setLoadingCategories(true);
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('id', { ascending: true });

      if (active && !error && data) {
        setCategories(data);
      }
      if (active) setLoadingCategories(false);
    };
    fetchCategories();
    return () => {
      active = false;
    };
  }, []);

  // Realtime subscription al estado de presentación (+ respaldo por reconexión/foco)
  useEffect(() => {
    const syncState = async () => {
      const { data } = await supabase
        .from('presentation_state')
        .select('*')
        .eq('id', 1)
        .single();
      if (data) {
        setPresentationState(data);
        setSelectedCategoryId((prev) =>
          String(prev) === String(data.current_category_id || null)
            ? prev
            : data.current_category_id || null
        );
      }
    };

    const channel = supabase
      .channel('presentation_state_changes_voting')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'presentation_state', filter: 'id=eq.1' },
        (payload) => {
          const st = payload.new;
          setPresentationState(st);
          setSelectedCategoryId(st.current_category_id || null);
        }
      )
      .subscribe();

    const applyRevealPayload = (data) => {
      if (!data || data.count === null || data.count === undefined) {
        setStepReveal(null);
      } else {
        setStepReveal({
          categoryId: data.categoryId,
          count: Number(data.count),
        });
      }
    };

    const unsubscribeLocal = subscribeLocalControlEvents(({ event, payload }) => {
      if (event === 'reveal_step') {
        applyRevealPayload(payload);
      }
    });

    const controlChan = supabase
      .channel('presentation_control')
      .on('broadcast', { event: 'reveal_step' }, (msg) => {
        applyRevealPayload(msg.payload || msg);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          controlChan.send({
            type: 'broadcast',
            event: 'request_reveal_step',
            payload: {},
          });
        }
      });

    syncState();

    const onFocusOrOnline = () => syncState();
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);
    const fallbackPoll = setInterval(() => {
      if (document.visibilityState === 'visible') syncState();
    }, 8000);

    return () => {
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      clearInterval(fallbackPoll);
      unsubscribeLocal();
      supabase.removeChannel(channel);
      supabase.removeChannel(controlChan);
    };
  }, []);

  // Cargar nominados y voto previo cuando cambia categoría
  useEffect(() => {
    let active = true;

    const loadCategoryData = async () => {
      if (!selectedCategoryId) {
        if (active) {
          setNominees([]);
          setAlreadyVoted(false);
          setVotedNomineeId(null);
          setSelectedNomineeId(null);
          setMessage('');
          setErrorMsg('');
        }
        return;
      }

      if (active) {
        setSelectedNomineeId(null);
        setMessage('');
        setErrorMsg('');
        setLoadingNominees(true);
      }

      const [existingNomineeId, joinsRes] = await Promise.all([
        getVotedNomineeId(selectedCategoryId),
        supabase
          .from('nominee_categories')
          .select('nominee_id')
          .eq('category_id', selectedCategoryId),
      ]);

      if (!active) return;

      setVotedNomineeId(existingNomineeId);
      setAlreadyVoted(existingNomineeId !== null);

      const joins = joinsRes.data;
      if (!joins?.length) {
        setNominees([]);
        setLoadingNominees(false);
        return;
      }

      const { data: nomineesData } = await supabase
        .from('nominees')
        .select('*')
        .in(
          'id',
          joins.map((j) => j.nominee_id)
        )
        .order('id', { ascending: true });

      if (!active) return;
      const list = nomineesData || [];
      setNominees(list);
      setLoadingNominees(false);
      preloadMediaUrls(
        list.map((n) => n.img_url),
        { concurrency: 4 }
      );
    };

    loadCategoryData();
    return () => {
      active = false;
    };
  }, [selectedCategoryId]);

  const handleConfirmVote = async () => {
    if (!selectedCategoryId || !selectedNomineeId) return;

    const existingNomineeId = await getVotedNomineeId(selectedCategoryId);
    if (existingNomineeId !== null) {
      setVotedNomineeId(existingNomineeId);
      setAlreadyVoted(true);
      setMessage('Ya registraste tu voto en esta categoría.');
      return;
    }

    setSendingVote(true);
    setMessage('');
    setErrorMsg('');

    const result = await markCategoryVoted(selectedCategoryId, selectedNomineeId);

    if (!result.ok && result.duplicate) {
      setAlreadyVoted(true);
      if (result.existingNomineeId !== null) {
        setVotedNomineeId(result.existingNomineeId);
      }
      setMessage('Ya se registró un voto desde este dispositivo en esta categoría.');
    } else if (!result.ok) {
      setErrorMsg('No se pudo registrar tu voto. Intenta de nuevo.');
    } else {
      setAlreadyVoted(true);
      setVotedNomineeId(selectedNomineeId);
      setMessage(
        isAdmin
          ? '¡Voto administrativo registrado con éxito!'
          : '¡Voto registrado! Gracias por participar.'
      );
    }

    setSendingVote(false);
  };

  const currentCategory = categories.find(
    (cat) => String(cat.id) === String(selectedCategoryId)
  );
  const isCategoryActive =
    presentationState?.current_view === 'voting' ||
    presentationState?.current_view === 'nominees';
  const isAdminCategory = currentCategory?.admin === true;
  const canVoteInCategory = isCategoryActive && (!isAdminCategory || isAdmin);

  const selectedNominee = nominees.find(
    (n) => String(n.id) === String(selectedNomineeId)
  );
  const selectedNomineeSrc = useCachedMediaSrc(
    selectedNominee?.img_url ? mediaUrl(selectedNominee.img_url) : ''
  );
  const votedNominee = nominees.find(
    (n) => String(n.id) === String(votedNomineeId)
  );
  const isStepping =
    stepReveal &&
    selectedCategoryId &&
    String(stepReveal.categoryId) === String(selectedCategoryId) &&
    typeof stepReveal.count === 'number';
  const visibleNominees = isStepping
    ? nominees.slice(0, Math.max(0, stepReveal.count))
    : nominees;

  return (
    <div className="min-h-screen bg-slate-950/65 backdrop-blur-sm text-white flex flex-col">
      {/* Cabecera */}
      <header className="px-4 sm:px-6 py-4 border-b border-amber-300/15 bg-slate-950/55 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center text-amber-300 shrink-0">
              {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <Trophy className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-amber-200 leading-tight">
                {isAdmin ? 'Votación ADMIN · Premios IEC' : 'Premios IEC · Votación'}
              </h1>
              <p className="text-xs text-slate-300">
                {isAdmin
                  ? 'Modo autorizado para categorías administrativas'
                  : 'Elige a tu favorito en vivo desde tu celular'}
              </p>
            </div>
          </div>

          {alreadyVoted && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Votado
            </span>
          )}
        </div>
      </header>

      {/* Contenido */}
      <main className="flex-1 px-4 sm:px-6 py-5 pb-32 max-w-3xl w-full mx-auto flex flex-col gap-5">
        <CategorySelector
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          presentationState={presentationState}
          loadingCategories={loadingCategories}
        />

        {alreadyVoted && (votedNominee || message) && (
          <div className="rounded-2xl bg-emerald-950/65 border border-emerald-400/45 p-4 flex items-center gap-3 shadow-lg animate-fadeIn">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-200">
                {message || '¡Tu voto ya fue registrado!'}
              </p>
              {votedNominee && (
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Votaste por <span className="font-bold text-white">{votedNominee.name}</span>.
                  Espera al siguiente premio en la pantalla principal.
                </p>
              )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl bg-red-950/70 border border-red-400/50 p-4 text-sm text-red-200 text-center">
            {errorMsg}
          </div>
        )}

        {selectedCategoryId && isCategoryActive ? (
          isAdminCategory && !isAdmin ? (
            <div className="text-center py-10 px-6 bg-purple-950/60 backdrop-blur-md border border-purple-400/40 rounded-3xl shadow-xl">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-200">
                <Lock className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-purple-200 mb-2">
                Categoría Administrativa
              </h3>
              <p className="text-purple-100/80 text-sm max-w-sm mx-auto">
                Esta categoría es exclusiva del jurado administrativo. Pronto continuaremos con las votaciones del público.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {isStepping && visibleNominees.length < nominees.length && (
                <div className="text-center">
                  <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-xs font-semibold">
                    Presentando nominados ({visibleNominees.length} de {nominees.length})...
                  </span>
                </div>
              )}
              <NomineesGrid
                nominees={visibleNominees}
                selectedNomineeId={selectedNomineeId}
                votedNomineeId={votedNomineeId}
                onSelectNominee={(id) => {
                  if (!alreadyVoted && !sendingVote) {
                    setSelectedNomineeId(id);
                    setErrorMsg('');
                  }
                }}
                sendingVote={sendingVote}
                alreadyVoted={alreadyVoted}
                loadingNominees={loadingNominees}
              />
            </div>
          )
        ) : selectedCategoryId && !isCategoryActive ? (
          <div className="text-center py-12 px-6 rounded-3xl bg-slate-900/60 backdrop-blur-md border border-white/10">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-amber-400/10 border border-amber-300/25 flex items-center justify-center text-amber-300">
              <Clock className="w-7 h-7" />
            </div>
            <p className="text-amber-100 font-semibold text-base">
              Esperando que inicie la votación
            </p>
            <p className="text-xs text-slate-300 mt-1.5 max-w-xs mx-auto">
              Atento al escenario: en cuanto presenten los nominados podrás elegir a tu favorito aquí.
            </p>
          </div>
        ) : null}
      </main>

      {/* Barra inferior fija para confirmar el voto */}
      {canVoteInCategory && !alreadyVoted && selectedNominee && (
        <div className="fixed bottom-0 inset-x-0 z-30 p-4 bg-slate-950/90 backdrop-blur-lg border-t border-amber-300/25 shadow-2xl animate-fadeIn">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {selectedNomineeSrc && (
                <img
                  src={selectedNomineeSrc}
                  alt={selectedNominee.name}
                  className="w-11 h-11 rounded-full object-cover border-2 border-amber-300 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))] shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-amber-200/80 font-semibold">
                  Seleccionado
                </p>
                <p className="text-sm sm:text-base font-bold text-white truncate">
                  {selectedNominee.name}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmVote}
              disabled={sendingVote}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm sm:text-base bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 hover:from-amber-300 hover:to-yellow-200 shadow-lg shadow-amber-500/25 active:scale-95 transition disabled:opacity-60 shrink-0"
            >
              <Send className="w-4 h-4" />
              {sendingVote ? 'Enviando...' : 'Confirmar voto'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VotingPage;
