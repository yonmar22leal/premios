import { useEffect, useRef, useState } from 'react';
import { PartyPopper, Volume2 } from 'lucide-react';

const RevealWinnerButton = ({ state, updateState, drumrollSfx, winnerSfx }) => {
  const { current_category_id, current_view } = state;
  const [countdown, setCountdown] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  if (!current_category_id) return null;

  const isRevealedView = current_view === 'results' || current_view === 'winner';

  const handleReveal = async () => {
    if (countdown !== null) return;

    await updateState({ current_view: 'results', current_category_id });

    const drum = new Audio(drumrollSfx);
    drum.play().catch(console.error);

    let remaining = 5;
    setCountdown(remaining);

    timerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setCountdown(null);
        const win = new Audio(winnerSfx);
        win.play().catch(console.error);
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  return (
    <section className="bg-slate-900/75 backdrop-blur-md border border-purple-400/25 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
      <div>
        <h2 className="text-lg font-bold text-purple-200 flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-amber-300" />
          3. Revelación del ganador
        </h2>
        <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5 text-purple-300" />
          Reproduce 5s de redoble en este equipo y revela al ganador en el proyector.
        </p>
      </div>

      <button
        type="button"
        onClick={handleReveal}
        disabled={countdown !== null}
        className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-base font-extrabold border-2 transition-all shrink-0 ${
          countdown !== null
            ? 'bg-amber-500/20 border-amber-300 text-amber-200 cursor-wait'
            : isRevealedView
            ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white border-purple-300 shadow-lg shadow-purple-500/25'
            : 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white border-purple-400/70 hover:from-purple-500 hover:to-fuchsia-500 shadow-lg shadow-purple-500/20 active:scale-[0.98]'
        }`}
      >
        <PartyPopper className="w-5 h-5" />
        {countdown !== null
          ? `Redoble en curso (${countdown}s)...`
          : isRevealedView
          ? 'Repetir revelación y sonido'
          : 'Revelar Ganador'}
      </button>
    </section>
  );
};

export default RevealWinnerButton;
