import { ArrowRight, CheckCircle2, Sparkles, Trophy, Users } from 'lucide-react';

const VIEW_LABELS = {
  title: { label: 'Pantalla de Título', color: 'bg-amber-500/20 text-amber-200 border-amber-400/35' },
  category: { label: 'Presentando Categoría', color: 'bg-sky-500/20 text-sky-200 border-sky-400/35' },
  nominees: { label: 'Nominados y Votación', color: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35' },
  voting: { label: 'Votación Abierta', color: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35' },
  results: { label: 'Mostrando Ganador', color: 'bg-purple-500/20 text-purple-200 border-purple-400/35' },
  winner: { label: 'Mostrando Ganador', color: 'bg-purple-500/20 text-purple-200 border-purple-400/35' },
};

const STEPS = [
  { id: 'category', label: '1. Categoría' },
  { id: 'nominees', label: '2. Nominados y Votación' },
  { id: 'results', label: '3. Ganador' },
];

const StateInfo = ({
  state,
  categories,
  totalVotes,
  nextStepAction,
  loadingAction,
}) => {
  const { current_view, current_category_id } = state;
  const activeCategory = categories.find(
    (c) => String(c.id) === String(current_category_id)
  );
  const categoryName = activeCategory?.name || activeCategory?.nombre || null;
  const viewMeta = VIEW_LABELS[current_view] || {
    label: current_view || 'Desconocida',
    color: 'bg-white/10 text-slate-200 border-white/20',
  };

  const activeStepIndex =
    current_view === 'results' || current_view === 'winner'
      ? 2
      : current_view === 'nominees' || current_view === 'voting'
      ? 1
      : current_view === 'category' && current_category_id
      ? 0
      : -1;

  return (
    <section className="bg-slate-900/75 backdrop-blur-md border border-amber-300/20 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${viewMeta.color}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {viewMeta.label}
            </span>

            {current_category_id && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/15 text-amber-100">
                <Users className="w-3.5 h-3.5 text-amber-300" />
                {totalVotes} {totalVotes === 1 ? 'voto' : 'votos'}
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
            <span>{categoryName || 'Sin categoría seleccionada'}</span>
          </h2>
        </div>

        {nextStepAction && (
          <button
            type="button"
            onClick={nextStepAction.onClick}
            disabled={loadingAction || nextStepAction.disabled}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm sm:text-base bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 hover:from-amber-300 hover:to-yellow-200 shadow-lg shadow-amber-500/20 transition active:scale-[0.98] disabled:opacity-50 shrink-0"
          >
            <span>{nextStepAction.label}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Barra de progreso de la categoría actual */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
        {STEPS.map((step, index) => {
          const isCompleted = activeStepIndex > index;
          const isCurrent = activeStepIndex === index;

          return (
            <div
              key={step.id}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                isCurrent
                  ? 'bg-amber-400/15 border-amber-300/60 text-amber-200'
                  : isCompleted
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  isCompleted
                    ? 'text-emerald-400'
                    : isCurrent
                    ? 'text-amber-300'
                    : 'text-slate-500'
                }`}
              />
              <span className="truncate">{step.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default StateInfo;
