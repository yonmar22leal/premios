// src/components/projector/CategoriesView.jsx
import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { supabase } from '../../services/supabase.js';
import {
  getOfflineCategories,
  isOfflineModeEnabled,
} from '../../utils/offlineStore.js';

const CategoriesView = ({ onBack, onSelectCategory }) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchCategories = async () => {
      const offlineCats = getOfflineCategories();
      if ((isOfflineModeEnabled() || !navigator.onLine) && offlineCats.length > 0) {
        if (active) {
          setCategories(offlineCats);
          setLoading(false);
        }
        return;
      }

      if (active) setLoading(true);
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('id', { ascending: true });

      if (!active) return;
      if (error) {
        console.error('Error cargando categorías:', error);
        setCategories(offlineCats);
      } else {
        setCategories(data || offlineCats);
      }
      setLoading(false);
    };

    fetchCategories();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950/80 text-white flex items-center justify-center">
        <p className="text-2xl font-semibold text-amber-200 animate-pulse">
          Cargando categorías...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-white flex flex-col relative animate-fadeIn">
      <header className="relative z-10 px-8 pt-8 pb-6 flex flex-col items-center text-center">
        <p className="text-sm md:text-lg font-bold tracking-[0.35em] uppercase text-amber-200/90 mb-2">
          Premiación IEC
        </p>
        <h1 className="text-3xl md:text-5xl lg:text-6xl font-black tracking-wide bg-gradient-to-b from-amber-100 via-amber-300 to-yellow-500 bg-clip-text text-transparent drop-shadow-2xl">
          CATEGORÍAS DE LA NOCHE
        </h1>
      </header>

      {onBack && (
        <div className="relative z-10 px-8 pb-4 flex justify-center">
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-3 rounded-xl bg-white/10 border border-white/30 text-base md:text-lg hover:bg-white/20 transition-all duration-200 shadow-lg"
          >
            ← Volver al inicio
          </button>
        </div>
      )}

      <main className="relative z-10 flex-1 px-6 md:px-12 pb-10 flex items-center justify-center">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 w-full max-w-7xl">
          {categories.map((cat, index) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory?.(cat)}
              className="group relative overflow-hidden rounded-3xl bg-slate-950/55 backdrop-blur-md border border-amber-300/25 hover:bg-slate-900/75 hover:border-amber-300/70 transition-all duration-300 shadow-[0_14px_40px_rgba(0,0,0,0.65)] text-left p-7 md:p-8 flex flex-col justify-between min-h-48 md:min-h-56"
            >
              <span className="text-6xl md:text-7xl font-black text-amber-300/15 group-hover:text-amber-300/30 transition-colors absolute -top-2 right-4 select-none">
                {(index + 1).toString().padStart(2, '0')}
              </span>

              <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-300">
                <Trophy className="w-5 h-5" />
              </div>

              <h2 className="relative z-10 text-2xl md:text-3xl lg:text-4xl font-extrabold text-amber-100 drop-shadow-lg leading-tight mt-4">
                {cat.name}
              </h2>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
};

export default CategoriesView;
