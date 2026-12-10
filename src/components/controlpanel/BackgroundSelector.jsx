import { Check, Palette } from 'lucide-react';
import { PROJECTOR_THEMES } from '../../utils/projectorTheme.js';

const BackgroundSelector = ({ value, onChange }) => (
  <section className="bg-slate-900/75 backdrop-blur-md border border-white/15 rounded-2xl p-5 shadow-xl">
    <div className="flex items-start gap-3 mb-4">
      <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center text-amber-300 shrink-0">
        <Palette className="w-5 h-5" />
      </div>
      <div>
        <h2 className="text-lg font-bold text-amber-200">Fondo del proyector</h2>
        <p className="text-xs text-slate-300">
          Cámbialo en vivo y quédate con el que mejor se vea en la pantalla grande.
        </p>
      </div>
    </div>

    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {PROJECTOR_THEMES.map((theme) => {
        const active = value === theme.id;
        return (
          <button
            key={theme.id}
            type="button"
            onClick={() => onChange(theme.id)}
            aria-pressed={active}
            className={`relative text-left rounded-xl p-2.5 border transition ${
              active
                ? 'bg-amber-400/15 border-amber-300 shadow-lg shadow-amber-500/15'
                : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-amber-300/40'
            }`}
          >
            <div
              className="h-20 rounded-lg border border-white/10 mb-2.5"
              style={{ background: theme.preview }}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">{theme.label}</span>
              {active && (
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-400 text-slate-950 shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
              {theme.description}
            </p>
          </button>
        );
      })}
    </div>
  </section>
);

export default BackgroundSelector;
