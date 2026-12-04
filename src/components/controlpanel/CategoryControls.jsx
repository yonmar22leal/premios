import { LayoutGrid, Monitor, ShieldCheck } from 'lucide-react';

const CategoryControls = ({ categories, state, updateState }) => {
  const { current_view, current_category_id } = state;
  const isShowingAllCategories =
    current_view === 'category' && !current_category_id;

  return (
    <section className="bg-slate-900/75 backdrop-blur-md border border-white/15 rounded-2xl p-5 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-bold text-amber-200">
            1. Escenas generales y categorías
          </h2>
          <p className="text-xs text-slate-300">
            Elige qué pantalla mostrar en el proyector o selecciona una categoría para comenzar.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              updateState({ current_view: 'title', current_category_id: null })
            }
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition ${
              current_view === 'title'
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/20'
                : 'bg-white/5 border-white/15 text-white/90 hover:bg-white/10'
            }`}
          >
            <Monitor className="w-4 h-4" />
            Portada / Título
          </button>

          <button
            type="button"
            onClick={() =>
              updateState({ current_view: 'category', current_category_id: null })
            }
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition ${
              isShowingAllCategories
                ? 'bg-sky-400 text-slate-950 border-sky-300 shadow-lg shadow-sky-500/20'
                : 'bg-white/5 border-white/15 text-white/90 hover:bg-white/10'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Todas las categorías
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {categories.map((cat, index) => {
          const isSelected = String(current_category_id) === String(cat.id);
          const catName =
            cat.name || cat.nombre || cat.title || cat.display_name || `Cat ${cat.id}`;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                updateState({ current_view: 'category', current_category_id: cat.id })
              }
              className={`group flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-left text-sm font-semibold border transition-all ${
                isSelected
                  ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400 shadow-lg shadow-emerald-500/15'
                  : 'bg-white/5 border-white/10 text-white/90 hover:bg-white/10 hover:border-amber-300/40'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-white/10 text-amber-200'
                  }`}
                >
                  {index + 1}
                </span>
                <span className="truncate">{catName}</span>
              </div>

              {cat.admin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/25 border border-purple-400/40 text-purple-200 text-[10px] font-bold shrink-0">
                  <ShieldCheck className="w-3 h-3" />
                  ADMIN
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default CategoryControls;
