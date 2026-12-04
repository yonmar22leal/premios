import { useMemo } from 'react';
import { Clock, ShieldCheck, Sparkles } from 'lucide-react';

const CategorySelector = ({
  categories,
  selectedCategoryId,
  presentationState,
  loadingCategories,
}) => {
  const currentCategory = useMemo(
    () => categories.find((cat) => String(cat.id) === String(selectedCategoryId)),
    [categories, selectedCategoryId]
  );

  const isCategoryActive =
    presentationState?.current_view === 'voting' ||
    presentationState?.current_view === 'nominees';

  if (loadingCategories) {
    return (
      <div className="rounded-2xl bg-slate-900/70 backdrop-blur-md border border-white/10 p-4 animate-pulse">
        <div className="h-4 w-28 bg-white/10 rounded mb-2" />
        <div className="h-6 w-52 bg-white/15 rounded" />
      </div>
    );
  }

  if (!categories.length) {
    return (
      <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-4 text-slate-300 text-sm">
        No hay categorías disponibles en este momento.
      </div>
    );
  }

  if (!selectedCategoryId) {
    return (
      <div className="rounded-2xl bg-slate-900/75 backdrop-blur-md border border-amber-300/20 px-5 py-6 text-center shadow-xl">
        <div className="w-11 h-11 mx-auto mb-3 rounded-full bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-300">
          <Clock className="w-5 h-5" />
        </div>
        <p className="font-semibold text-amber-100">La gala está por comenzar</p>
        <p className="text-xs text-slate-300 mt-1">
          En cuanto el presentador anuncie una categoría aparecerá aquí automáticamente.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl backdrop-blur-md border px-4 py-4 shadow-xl transition-all ${
        isCategoryActive
          ? 'bg-emerald-950/55 border-emerald-400/45 shadow-emerald-950/30'
          : 'bg-slate-900/75 border-amber-300/25'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full ${
            isCategoryActive
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
              : 'bg-amber-500/15 text-amber-200 border border-amber-400/25'
          }`}
        >
          {isCategoryActive ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Votación abierta
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              Categoría anunciada
            </>
          )}
        </span>

        {currentCategory?.admin && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-500/25 border border-purple-400/40 text-purple-200 text-xs rounded-full font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            ADMIN
          </span>
        )}
      </div>

      <h2 className="text-xl sm:text-2xl font-extrabold text-amber-100 leading-snug">
        {currentCategory?.name || 'Categoría seleccionada'}
      </h2>
      <p className="text-xs text-slate-300 mt-1">
        {isCategoryActive
          ? 'Toca a tu favorito abajo y confirma tu voto.'
          : 'Presta atención a la pantalla principal mientras inicia la votación.'}
      </p>
    </div>
  );
};

export default CategorySelector;
