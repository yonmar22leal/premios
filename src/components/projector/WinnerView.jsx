import { useCallback, useEffect, useState, useRef } from 'react';
import { Crown, RefreshCw, Sparkles, WifiOff } from 'lucide-react';
import { supabase } from '../../services/supabase.js';
import { getOfflineNomineesForCategory } from '../../utils/offlineStore.js';
import PopoutAvatar from '../PopoutAvatar.jsx';

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(i * 3.6 + (i % 3) * 1.5) % 98}%`,
  delay: `${(i % 7) * 0.45}s`,
  duration: `${4.2 + (i % 5) * 0.7}s`,
  size: i % 2 === 0 ? 'w-3 h-3' : 'w-2 h-4',
  color:
    i % 3 === 0
      ? 'bg-amber-300'
      : i % 3 === 1
      ? 'bg-yellow-200'
      : 'bg-amber-500',
}));

const WinnerView = ({ category }) => {
  const [winners, setWinners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isTie, setIsTie] = useState(false);
  const [stage, setStage] = useState('counting'); // 'counting' | 'revealed'
  const [totalVotes, setTotalVotes] = useState(0);
  const [onlyOneNominee, setOnlyOneNominee] = useState(false);
  const [networkError, setNetworkError] = useState('');

  const lastCategoryIdRef = useRef(null);

  const checkCategory = useCallback(async () => {
    if (!category) return;

    setLoading(true);
    setStage('counting');
    setNetworkError('');

    const offlineNominees = getOfflineNomineesForCategory(category.id);
    let nomineeList = offlineNominees;

    if (nomineeList.length === 0) {
      const { data: nomineeJoins, error: joinsError } = await supabase
        .from('nominee_categories')
        .select('nominee_id')
        .eq('category_id', category.id);

      if (joinsError) {
        console.error('Error nominee_categories:', joinsError);
        setNetworkError('Sin conexión a internet para consultar al ganador.');
        setLoading(false);
        return;
      }

      if (!nomineeJoins?.length) {
        setOnlyOneNominee(false);
        setWinners([]);
        lastCategoryIdRef.current = category.id;
        setLoading(false);
        return;
      }

      const { data: nomsData, error: nomsErr } = await supabase
        .from('nominees')
        .select('id, name, img_url')
        .in(
          'id',
          nomineeJoins.map((j) => j.nominee_id)
        );

      if (nomsErr) {
        console.error('Error nominees:', nomsErr);
        setNetworkError('Sin conexión a internet para consultar al ganador.');
        setLoading(false);
        return;
      }
      nomineeList = nomsData || [];
    }

    const nomineeCount = nomineeList.length;
    setOnlyOneNominee(nomineeCount === 1);

    if (nomineeCount === 0) {
      setWinners([]);
      lastCategoryIdRef.current = category.id;
      setLoading(false);
      return;
    }

    if (nomineeCount === 1) {
      setWinners([nomineeList[0]]);
      setIsTie(false);
      lastCategoryIdRef.current = category.id;
      setLoading(false);
      return;
    }

    // Única consulta obligatoria con internet: los votos en vivo de esta categoría
    const { data: votes, error: votesError } = await supabase
      .from('votes')
      .select('nominee_id')
      .eq('category_id', category.id);

    if (votesError) {
      console.error('Error votes:', votesError);
      setNetworkError('Se necesita internet para consultar los votos y revelar al ganador.');
      setLoading(false);
      return;
    }

    if (!votes || votes.length === 0) {
      setWinners([]);
      setTotalVotes(0);
      setIsTie(false);
      lastCategoryIdRef.current = category.id;
      setLoading(false);
      return;
    }

    const counts = {};
    votes.forEach((v) => {
      counts[v.nominee_id] = (counts[v.nominee_id] || 0) + 1;
    });

    setTotalVotes(votes.length);

    const maxVotes = Math.max(...Object.values(counts));
    const winnerIds = Object.entries(counts)
      .filter(([, count]) => count === maxVotes)
      .map(([id]) => Number(id));

    setIsTie(winnerIds.length > 1);

    const winnerIdSet = new Set(winnerIds.map(String));
    let winnersBase = nomineeList.filter((n) => winnerIdSet.has(String(n.id)));

    if (winnersBase.length < winnerIds.length) {
      const { data: remoteWinners } = await supabase
        .from('nominees')
        .select('id, name, img_url')
        .in('id', winnerIds);
      if (remoteWinners?.length) winnersBase = remoteWinners;
    }

    const withCounts = winnersBase.map((n) => ({
      ...n,
      votes: counts[n.id] || 0,
    }));

    setWinners(withCounts);
    lastCategoryIdRef.current = category.id;
    setLoading(false);
  }, [category]);

  useEffect(() => {
    if (!category) return;
    if (lastCategoryIdRef.current === category.id) return;
    const t = setTimeout(() => {
      checkCategory();
    }, 0);
    return () => clearTimeout(t);
  }, [category, checkCategory]);

  // Si falló por falta de internet, reintentar automáticamente al volver la conexión
  useEffect(() => {
    if (!networkError) return undefined;
    const onOnline = () => {
      checkCategory();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [networkError, checkCategory]);

  useEffect(() => {
    if (loading || !winners || winners.length === 0) return;

    const t = setTimeout(() => {
      setStage('revealed');
    }, 5500);

    return () => clearTimeout(t);
  }, [loading, winners]);

  if (!category) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-2xl">No hay categoría seleccionada.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-2xl text-amber-200 animate-pulse">Cargando resultados...</p>
      </div>
    );
  }

  if (networkError) {
    return (
      <div className="min-h-screen bg-slate-950/85 text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl bg-slate-900/90 border border-amber-300/35 p-8 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center text-amber-300">
            <WifiOff className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-amber-200">
            Se requiere internet para ver al ganador
          </h2>
          <p className="text-sm text-slate-300">{networkError}</p>
          <button
            type="button"
            onClick={checkCategory}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition"
          >
            <RefreshCw className="w-4 h-4" />
            Reintentar ahora
          </button>
        </div>
      </div>
    );
  }

  if (!winners || winners.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-2xl text-slate-300">
          Aún no hay votos registrados para esta categoría.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-white flex flex-col items-center justify-center relative overflow-hidden p-6">
      {/* Luces radiales festivas */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(250,204,21,0.28),transparent_60%),radial-gradient(circle_at_bottom,rgba(2,6,23,0.55),transparent_70%)] pointer-events-none" />

      {/* Confeti dorado al revelar */}
      {stage === 'revealed' && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-10">
          {CONFETTI_PIECES.map((piece) => (
            <span
              key={piece.id}
              className={`confetti-piece absolute top-0 rounded-sm opacity-85 ${piece.size} ${piece.color}`}
              style={{
                left: piece.left,
                animationDelay: piece.delay,
                animationDuration: piece.duration,
              }}
            />
          ))}
        </div>
      )}

      <div className="relative z-20 flex flex-col items-center text-center max-w-5xl w-full">
        {stage === 'counting' ? (
          <div className="flex flex-col items-center gap-6 animate-fadeIn">
            <div className="w-28 h-28 rounded-full border-4 border-amber-300/30 border-t-amber-300 flex items-center justify-center animate-spin">
              <Sparkles className="w-10 h-10 text-amber-300" />
            </div>
            <p className="text-sm md:text-lg tracking-[0.35em] uppercase text-amber-200/85 font-semibold">
              {category.name}
            </p>
            <h2 className="text-4xl md:text-6xl font-black text-amber-200 drop-shadow-2xl animate-pulse">
              {onlyOneNominee ? '¡Preparando al ganador!' : 'Contando los votos...'}
            </h2>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center animate-popIn w-full">
            <p className="text-sm md:text-lg tracking-[0.35em] uppercase text-amber-200/90 font-bold mb-2">
              {category.name}
            </p>

            <div className="mb-10">
              {isTie ? (
                <h1 className="text-4xl md:text-6xl font-black bg-gradient-to-b from-sky-200 to-amber-300 bg-clip-text text-transparent drop-shadow-2xl">
                  ¡ES UN EMPATE!
                </h1>
              ) : (
                <h1 className="text-4xl md:text-6xl font-black bg-gradient-to-b from-amber-100 via-amber-300 to-yellow-500 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(250,204,21,0.5)]">
                  ¡Y EL GANADOR ES!
                </h1>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-12">
              {winners.map((winner) => {
                const percentage =
                  totalVotes > 0 && !onlyOneNominee
                    ? Math.round((winner.votes / totalVotes) * 100)
                    : 0;

                return (
                  <div
                    key={winner.id}
                    className="flex flex-col items-center text-center"
                  >
                    <div className="relative mt-10 md:mt-14 mb-6">
                      <div className="absolute -top-14 md:-top-16 left-1/2 -translate-x-1/2 z-20 bg-amber-400 text-slate-950 rounded-full p-2.5 shadow-[0_0_25px_rgba(251,191,36,0.9)]">
                        <Crown className="w-7 h-7" />
                      </div>

                      <PopoutAvatar
                        src={winner.img_url}
                        alt={winner.name}
                        sizeClass="w-52 h-52 md:w-72 md:h-72"
                        borderClass="border-[8px] border-amber-300"
                        glowClass="shadow-[0_0_70px_rgba(250,204,21,0.75)]"
                        fallbackClass="w-24 h-24 text-amber-200/70"
                      />
                    </div>

                    <h2 className="text-3xl md:text-5xl font-black text-white drop-shadow-xl">
                      {winner.name}
                    </h2>

                    {!onlyOneNominee && (
                      <div className="mt-4 px-5 py-2 rounded-full bg-slate-950/65 backdrop-blur-md border border-amber-300/40 text-lg md:text-2xl text-amber-200 font-bold">
                        {winner.votes} {winner.votes === 1 ? 'voto' : 'votos'} · {percentage}%
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WinnerView;
