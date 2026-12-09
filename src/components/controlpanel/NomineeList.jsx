import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Film,
  ListOrdered,
  Pause,
  Play,
  Square,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { mediaUrl } from '../../utils/assets.js';

const NomineeList = ({
  state,
  nominees,
  presentNominee,
  stopPresentation,
  showAllNominees,
  stepRevealCount,
  isAutoStepping,
  onToggleAutoStep,
  startStepReveal,
  setStepCount,
  voteCounts = {},
  totalVotes = 0,
}) => {
  const { current_category_id, current_view } = state;
  const [showLiveVotes, setShowLiveVotes] = useState(false);

  if (!current_category_id) return null;

  const isNomineesActive =
    current_view === 'nominees' || current_view === 'voting';
  const isStepMode =
    isNomineesActive && typeof stepRevealCount === 'number';
  const hasMoreSteps = isStepMode && stepRevealCount < nominees.length;

  return (
    <section className="bg-slate-900/75 backdrop-blur-md border border-white/15 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-amber-200">
            2. Nominados, votación y videos
          </h2>
          <p className="text-xs text-slate-300">
            Elige mostrar todos los nominados de golpe o presentarlos uno por uno automáticamente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={showAllNominees}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
              isNomineesActive && !isStepMode
                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                : 'bg-sky-500/20 border-sky-400/50 text-sky-100 hover:bg-sky-500/30'
            }`}
          >
            <Trophy className="w-4 h-4" />
            {isNomineesActive && !isStepMode
              ? 'Todos en pantalla'
              : 'Mostrar todos y votar'}
          </button>

          <button
            type="button"
            onClick={startStepReveal}
            disabled={nominees.length === 0}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition disabled:opacity-45 ${
              isStepMode
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/20'
                : 'bg-amber-400/15 border-amber-300/45 text-amber-100 hover:bg-amber-400/25'
            }`}
          >
            <ListOrdered className="w-4 h-4" />
            {isStepMode ? 'Reiniciar 1 por 1' : 'Presentar 1 por 1'}
          </button>
        </div>
      </div>

      {/* Controles automáticos / manuales cuando el modo 1 por 1 está activo */}
      {isStepMode && nominees.length > 0 && (
        <div className="rounded-xl bg-amber-400/10 border border-amber-300/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <p className="text-sm font-bold text-amber-100 flex items-center gap-2">
                <span>
                  Mostrando {stepRevealCount} de {nominees.length} nominados
                </span>
                {isAutoStepping && hasMoreSteps && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Automático
                  </span>
                )}
              </p>
              <p className="text-xs text-amber-200/80">
                {hasMoreSteps
                  ? `Siguiente: ${nominees[stepRevealCount]?.name}`
                  : 'Todos los nominados ya están en su puesto'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasMoreSteps && (
              <button
                type="button"
                onClick={onToggleAutoStep}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition ${
                  isAutoStepping
                    ? 'bg-amber-500/20 border-amber-300/50 text-amber-100 hover:bg-amber-500/30'
                    : 'bg-emerald-500 text-slate-950 border-emerald-400 hover:bg-emerald-400'
                }`}
              >
                {isAutoStepping ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pausar
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Reanudar auto
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setStepCount(stepRevealCount - 1)}
              disabled={stepRevealCount <= 1}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-white disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </button>

            {hasMoreSteps ? (
              <button
                type="button"
                onClick={() => setStepCount(stepRevealCount + 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-amber-100 transition"
              >
                Siguiente ({stepRevealCount + 1}/{nominees.length})
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                ✓ Todos en su puesto
              </span>
            )}
          </div>
        </div>
      )}

      {/* Barra de utilidades: detener video + ver conteo */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={() => setShowLiveVotes((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 border border-white/15 text-slate-200 hover:bg-white/10 transition"
        >
          {showLiveVotes ? (
            <>
              <EyeOff className="w-3.5 h-3.5 text-amber-300" />
              Ocultar conteo parcial
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-amber-300" />
              Ver conteo parcial ({totalVotes})
            </>
          )}
        </button>

        <button
          type="button"
          onClick={stopPresentation}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 border border-rose-400/35 text-rose-200 hover:bg-rose-500/25 transition"
        >
          <Square className="w-3.5 h-3.5" />
          Detener video en proyector
        </button>
      </div>

      {/* Lista de nominados */}
      {nominees.length === 0 ? (
        <p className="text-sm text-slate-300 py-4 text-center bg-white/5 rounded-xl">
          No hay nominados cargados en esta categoría.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {nominees.map((n, index) => {
            const count = voteCounts[n.id] || 0;
            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
            const isVisibleInStep = !isStepMode || index < stepRevealCount;

            return (
              <div
                key={n.id}
                className={`flex flex-col gap-2.5 p-3 border rounded-xl transition ${
                  isStepMode && !isVisibleInStep
                    ? 'bg-white/[0.02] border-white/5 opacity-60'
                    : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.25),rgba(127,29,29,0.5)_55%,rgba(2,6,23,0.95))] border border-amber-300/40 flex items-center justify-center shrink-0">
                    {n.img_url ? (
                      <img
                        src={mediaUrl(n.img_url)}
                        alt={n.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-300/80">
                        #{index + 1}
                      </span>
                      <span className="text-sm font-bold text-white truncate">
                        {n.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Film className="w-3.5 h-3.5" />
                        {n.video_url ? 'Video listo' : 'Sin video'}
                      </span>
                      {isStepMode && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isVisibleInStep
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {isVisibleInStep ? 'En pantalla' : 'Pendiente'}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => presentNominee(n)}
                    disabled={!n.video_url}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition shrink-0 ${
                      n.video_url
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-md active:scale-95'
                        : 'bg-white/5 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    Presentar
                  </button>
                </div>

                {showLiveVotes && (
                  <div className="space-y-1 pt-1 border-t border-white/10">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>{count} {count === 1 ? 'voto' : 'votos'}</span>
                      <span className="font-semibold text-amber-200">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default NomineeList;
