// src/components/controlpanel/VoteResetter.jsx
import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, RotateCcw, Trash2 } from 'lucide-react';
import { supabase } from '../../services/supabase.js';
import { resetCategoryVoted, resetAllVoted } from '../../utils/votingCache.js';

const VoteResetter = ({ state, categories, onVotesChanged }) => {
  const { current_category_id } = state || {};
  const [expanded, setExpanded] = useState(false);
  const [modalMode, setModalMode] = useState(null); // 'category' | 'all' | null
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'err', text: string }

  const currentCat = categories?.find(
    (c) => String(c.id) === String(current_category_id)
  );
  const catName =
    currentCat?.name || currentCat?.nombre || `Categoría ${current_category_id}`;

  const resetCategoryVotes = async () => {
    if (!current_category_id) return;
    setBusy(true);
    setFeedback(null);

    try {
      const { error: deleteError } = await supabase
        .from('votes')
        .delete()
        .eq('category_id', current_category_id);

      if (deleteError) {
        console.error('[VoteResetter] Error DELETE categoría:', deleteError);
        setFeedback({ type: 'err', text: 'No se pudieron eliminar los votos de esta categoría.' });
      } else {
        resetCategoryVoted(current_category_id);
        onVotesChanged?.();
        setFeedback({
          type: 'ok',
          text: `Votos de "${catName}" eliminados. Todos pueden votar de nuevo.`,
        });
      }
    } catch (err) {
      console.error('[VoteResetter] Excepción reseteando categoría:', err);
      setFeedback({ type: 'err', text: 'Error inesperado al eliminar votos.' });
    } finally {
      setBusy(false);
      setModalMode(null);
      setConfirmText('');
    }
  };

  const resetAllVotes = async () => {
    if (confirmText.trim().toUpperCase() !== 'SI') return;
    setBusy(true);
    setFeedback(null);

    try {
      const { error: deleteAllError } = await supabase
        .from('votes')
        .delete()
        .neq('id', -1);

      if (deleteAllError) {
        console.error('[VoteResetter] Error DELETE total:', deleteAllError);
        setFeedback({ type: 'err', text: 'Error al eliminar todos los votos.' });
      } else {
        resetAllVoted();
        onVotesChanged?.();
        setFeedback({
          type: 'ok',
          text: 'Todos los votos fueron eliminados. Las votaciones empiezan desde cero.',
        });
      }
    } catch (err) {
      console.error('[VoteResetter] Excepción reseteando todos:', err);
      setFeedback({ type: 'err', text: 'Error inesperado al eliminar todos los votos.' });
    } finally {
      setBusy(false);
      setModalMode(null);
      setConfirmText('');
    }
  };

  return (
    <section className="bg-slate-900/70 backdrop-blur-md border border-red-500/30 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-red-950/25 transition"
      >
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-red-400" />
          <div>
            <h2 className="text-sm sm:text-base font-bold text-red-200">
              Zona de reinicio de votos (Administración)
            </h2>
            <p className="text-xs text-slate-400">
              Oculta por seguridad durante la gala. Úsala solo si necesitas repetir una votación.
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-slate-400" />
        ) : (
          <ChevronDown className="w-5 h-5 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-2 border-t border-red-500/20 space-y-4">
          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-sm border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-200'
                  : 'bg-red-950/60 border-red-400/40 text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirmText('');
                setModalMode('category');
              }}
              disabled={!current_category_id}
              className={`px-4 py-3 rounded-xl font-semibold text-sm border flex items-center justify-center gap-2 transition ${
                current_category_id
                  ? 'bg-red-600/25 hover:bg-red-600/40 border-red-400/50 text-red-100'
                  : 'bg-white/5 border-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              Reiniciar categoría actual
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmText('');
                setModalMode('all');
              }}
              className="px-4 py-3 rounded-xl font-bold text-sm bg-rose-600/80 hover:bg-rose-500 border border-rose-400 text-white flex items-center justify-center gap-2 transition"
            >
              <Trash2 className="w-4 h-4" />
              Eliminar TODOS los votos
            </button>
          </div>
        </div>
      )}

      {/* Modal de confirmación */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-red-400/40 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-300">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-bold">
                {modalMode === 'category'
                  ? '¿Reiniciar votos de esta categoría?'
                  : '¿Eliminar TODOS los votos?'}
              </h3>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {modalMode === 'category'
                ? `Se borrarán todos los votos registrados para "${catName}" y los asistentes podrán volver a votar.`
                : 'Esta acción borrará permanentemente los votos de TODAS las categorías. No se puede deshacer.'}
            </p>

            {modalMode === 'all' && (
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Escribe <span className="font-bold text-red-300">SI</span> para confirmar:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="SI"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/20 text-white text-sm focus:outline-none focus:border-red-400"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModalMode(null);
                  setConfirmText('');
                }}
                disabled={busy}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15 text-white"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={modalMode === 'category' ? resetCategoryVotes : resetAllVotes}
                disabled={
                  busy ||
                  (modalMode === 'all' && confirmText.trim().toUpperCase() !== 'SI')
                }
                className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-500 text-white disabled:opacity-50"
              >
                {busy ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default VoteResetter;
