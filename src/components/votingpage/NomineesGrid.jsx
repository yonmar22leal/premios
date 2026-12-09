import { CheckCircle2, User } from 'lucide-react';
import { mediaUrl } from '../../utils/assets.js';

const NomineesGrid = ({
  nominees,
  selectedNomineeId,
  votedNomineeId,
  onSelectNominee,
  sendingVote,
  alreadyVoted,
  loadingNominees,
}) => {
  if (loadingNominees) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="rounded-2xl bg-slate-900/60 border border-white/10 p-4 flex flex-col items-center animate-pulse"
          >
            <div className="w-20 h-20 rounded-full bg-white/10 mb-3" />
            <div className="h-4 w-24 bg-white/10 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (!nominees.length) {
    return (
      <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-6 text-center text-slate-300">
        No hay nominados registrados para esta categoría.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
      {nominees.map((nominee) => {
        const isVotedTarget =
          alreadyVoted && String(votedNomineeId) === String(nominee.id);
        const isSelected =
          !alreadyVoted && String(selectedNomineeId) === String(nominee.id);

        return (
          <button
            key={nominee.id}
            type="button"
            onClick={() => onSelectNominee(nominee.id)}
            disabled={sendingVote || alreadyVoted}
            aria-pressed={isSelected || isVotedTarget}
            className={`group relative rounded-2xl p-4 flex flex-col items-center text-center transition-all duration-200 border backdrop-blur-md ${
              isVotedTarget
                ? 'bg-emerald-950/65 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.28)]'
                : isSelected
                ? 'bg-amber-950/60 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.28)] scale-[1.02]'
                : alreadyVoted
                ? 'bg-slate-900/45 border-white/10 opacity-55 cursor-not-allowed'
                : 'bg-slate-900/70 border-white/15 hover:bg-slate-800/80 hover:border-amber-300/60 active:scale-[0.98]'
            }`}
          >
            {(isSelected || isVotedTarget) && (
              <span
                className={`absolute top-2.5 right-2.5 rounded-full p-0.5 ${
                  isVotedTarget ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
              </span>
            )}

            <div
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 mb-3 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))] flex items-center justify-center transition-colors ${
                isVotedTarget
                  ? 'border-emerald-400'
                  : isSelected
                  ? 'border-amber-300'
                  : 'border-amber-300/50 group-hover:border-amber-300'
              }`}
            >
              {nominee.img_url ? (
                <img
                  src={mediaUrl(nominee.img_url)}
                  alt={nominee.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-9 h-9 text-slate-400" />
              )}
            </div>

            <span
              className={`font-bold text-sm sm:text-base leading-tight ${
                isVotedTarget
                  ? 'text-emerald-200'
                  : isSelected
                  ? 'text-amber-200'
                  : 'text-amber-50'
              }`}
            >
              {nominee.name}
            </span>

            {isVotedTarget && (
              <span className="mt-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Tu elección
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default NomineesGrid;
