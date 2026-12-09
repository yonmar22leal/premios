import { useEffect, useRef, useState } from 'react';
import { Sparkles, User } from 'lucide-react';
import { assetUrl, mediaUrl } from '../../utils/assets.js';

const GRID_COL_MAP = {
  1: 'grid-cols-1 max-w-md mx-auto',
  2: 'grid-cols-2 max-w-3xl mx-auto',
  3: 'grid-cols-3 max-w-5xl mx-auto',
  4: 'grid-cols-2 md:grid-cols-4',
  5: 'grid-cols-2 md:grid-cols-5',
  6: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6',
};

const NomineesView = ({ category, nominees, visibleLimit = null }) => {
  // spotlight: { index, phase: 'enter' | 'center' | 'moving' | 'settling', delta: { x, y, scale } }
  const [spotlight, setSpotlight] = useState(null);
  const [justSettledIndex, setJustSettledIndex] = useState(null);
  const lastAnimatedCountRef = useRef(0);
  const cardRefs = useRef([]);
  const spotlightRef = useRef(null);

  useEffect(() => {
    // Si aún no cargaron los nominados, no consumimos el conteo animado
    if (!nominees || nominees.length === 0) return undefined;

    if (typeof visibleLimit !== 'number' || visibleLimit <= 0) {
      lastAnimatedCountRef.current = 0;
      const clearTimer = setTimeout(() => {
        setSpotlight(null);
        setJustSettledIndex(null);
      }, 0);
      return () => clearTimeout(clearTimer);
    }

    const clampedLimit = Math.min(visibleLimit, nominees.length);
    const prevAnimated = lastAnimatedCountRef.current;

    // Si retrocedimos ("Anterior"), actualizamos sin spotlight
    if (clampedLimit <= prevAnimated) {
      lastAnimatedCountRef.current = clampedLimit;
      const clearTimer = setTimeout(() => {
        setSpotlight(null);
      }, 0);
      return () => clearTimeout(clearTimer);
    }

    lastAnimatedCountRef.current = clampedLimit;
    const targetIndex = clampedLimit - 1;

    // Paso 1: entra pequeño y crece suavemente en el centro
    const enterTimer = setTimeout(() => {
      setJustSettledIndex(null);
      setSpotlight({
        index: targetIndex,
        phase: 'enter',
        delta: { x: 0, y: 0, scale: 1 },
      });
    }, 0);

    const centerTimer = setTimeout(() => {
      setSpotlight((prev) =>
        prev && prev.index === targetIndex
          ? { ...prev, phase: 'center' }
          : prev
      );
    }, 40);

    // Paso 2: después de lucirse en el centro, calcula la posición de su puesto y se desliza hacia allá
    const moveTimer = setTimeout(() => {
      const targetEl = cardRefs.current[targetIndex];
      const spotEl = spotlightRef.current;

      if (targetEl && spotEl) {
        const targetRect = targetEl.getBoundingClientRect();
        const spotRect = spotEl.getBoundingClientRect();

        const dx =
          targetRect.left +
          targetRect.width / 2 -
          (spotRect.left + spotRect.width / 2);
        const dy =
          targetRect.top +
          targetRect.height / 2 -
          (spotRect.top + spotRect.height / 2);

        const scaleX = targetRect.width / Math.max(1, spotRect.width);
        const scaleY = targetRect.height / Math.max(1, spotRect.height);
        const scale = Math.max(0.25, Math.min(0.95, Math.min(scaleX, scaleY)));

        setSpotlight({
          index: targetIndex,
          phase: 'moving',
          delta: { x: dx, y: dy, scale },
        });
      } else {
        setSpotlight(null);
      }
    }, 1900);

    // Paso 3: llega a su puesto y hace crossfade limpio con la tarjeta fija del grid
    const settleStartTimer = setTimeout(() => {
      setJustSettledIndex(targetIndex);
      setSpotlight((prev) =>
        prev && prev.index === targetIndex
          ? { ...prev, phase: 'settling' }
          : prev
      );
    }, 2750);

    const settleEndTimer = setTimeout(() => {
      setSpotlight(null);
    }, 2950);

    const glowEndTimer = setTimeout(() => {
      setJustSettledIndex(null);
    }, 3600);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(centerTimer);
      clearTimeout(moveTimer);
      clearTimeout(settleStartTimer);
      clearTimeout(settleEndTimer);
      clearTimeout(glowEndTimer);
    };
  }, [visibleLimit, nominees]);

  if (!category) {
    return (
      <div className="min-h-screen bg-slate-950/80 text-white flex items-center justify-center">
        <p className="text-2xl text-amber-100">Selecciona una categoría primero.</p>
      </div>
    );
  }

  if (nominees === null || nominees === undefined) {
    return (
      <div className="min-h-screen bg-slate-950/80 text-white flex flex-col items-center justify-center">
        <p className="text-2xl text-amber-200 animate-pulse">Cargando nominados...</p>
      </div>
    );
  }

  if (nominees.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950/80 text-white flex flex-col items-center justify-center">
        <p className="text-2xl text-slate-200">No hay nominados asignados a esta categoría.</p>
      </div>
    );
  }

  const isStepping = typeof visibleLimit === 'number' && visibleLimit >= 0;
  const shownCount = isStepping
    ? Math.max(0, Math.min(visibleLimit, nominees.length))
    : nominees.length;

  const totalCount = nominees.length;

  const getGridClasses = () => {
    if (totalCount <= 6 && GRID_COL_MAP[totalCount]) {
      return `grid ${GRID_COL_MAP[totalCount]} gap-4 md:gap-6 justify-items-center`;
    }
    if (totalCount > 10) {
      return 'grid grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-3 md:gap-4 justify-items-center';
    }
    return 'grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5 justify-items-center';
  };

  const getAvatarSize = () => {
    if (totalCount <= 4) return 'w-36 h-36 md:w-48 md:h-48 border-4';
    if (totalCount <= 6) return 'w-32 h-32 md:w-40 md:h-40 border-4';
    if (totalCount > 10) return 'w-20 h-20 md:w-28 md:h-28 border-2';
    return 'w-28 h-28 md:w-36 md:h-36 border-4';
  };

  const getTextSize = () => {
    if (totalCount > 10) return 'text-base md:text-lg';
    if (totalCount <= 4) return 'text-2xl md:text-3xl';
    return 'text-xl md:text-2xl';
  };

  const spotlightNominee =
    spotlight && nominees[spotlight.index] ? nominees[spotlight.index] : null;

  const getSpotlightStyle = () => {
    if (!spotlight) return {};

    if (spotlight.phase === 'enter') {
      return {
        transform: 'translate3d(0px, 24px, 0) scale(0.78)',
        opacity: 0,
        transition: 'none',
      };
    }

    if (spotlight.phase === 'center') {
      return {
        transform: 'translate3d(0px, 0px, 0) scale(1)',
        opacity: 1,
        transition:
          'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease',
      };
    }

    if (spotlight.phase === 'moving') {
      return {
        transform: `translate3d(${spotlight.delta.x}px, ${spotlight.delta.y}px, 0) scale(${spotlight.delta.scale})`,
        opacity: 1,
        transition:
          'transform 850ms cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }

    // phase === 'settling'
    return {
      transform: `translate3d(${spotlight.delta.x}px, ${spotlight.delta.y}px, 0) scale(${spotlight.delta.scale})`,
      opacity: 0,
      transition: 'opacity 200ms ease',
    };
  };

  return (
    <div
      className="min-h-screen w-screen text-white flex flex-col overflow-hidden bg-cover bg-center bg-no-repeat relative animate-fadeIn"
      style={{ backgroundImage: `url(${assetUrl('images/2.png')})` }}
    >
      <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />

      <header className="relative z-10 flex-shrink-0 px-6 pt-6 pb-4 flex flex-col items-center text-center">
        <p className="text-sm md:text-lg tracking-[0.35em] uppercase font-bold text-amber-200/90 mb-1">
          Nominados · Premio
        </p>

        <h1 className="text-3xl md:text-5xl lg:text-6xl font-black bg-gradient-to-b from-amber-100 via-amber-300 to-yellow-500 bg-clip-text text-transparent drop-shadow-2xl leading-tight">
          {category.name}
        </h1>

        {isStepping && shownCount < totalCount && (
          <span className="mt-2 px-4 py-1 rounded-full bg-slate-950/65 border border-amber-300/35 text-amber-200 text-xs md:text-sm font-semibold tracking-wider uppercase backdrop-blur-md">
            Presentando {shownCount} de {totalCount}
          </span>
        )}
      </header>

      {/* Grid fijo con todos los puestos */}
      <main className="relative z-10 flex-1 px-4 md:px-10 pb-8 flex items-center justify-center">
        <div className={`w-full max-w-7xl ${getGridClasses()} items-stretch`}>
          {nominees.map((nominee, index) => {
            const isRevealed = index < shownCount;
            const hideUntilArrived =
              spotlight &&
              spotlight.index === index &&
              spotlight.phase !== 'settling';
            const isJustSettled = justSettledIndex === index;

            if (!isRevealed) {
              return (
                <div
                  key={nominee.id}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  className="w-full rounded-3xl bg-slate-950/25 border border-dashed border-amber-300/15 flex flex-col items-center justify-center p-4 md:p-6 opacity-40"
                >
                  <div
                    className={`${getAvatarSize()} rounded-full border-dashed border-amber-300/20 bg-slate-950/30 flex items-center justify-center mb-3`}
                  >
                    <span className="text-2xl md:text-3xl font-black text-amber-200/30">
                      ?
                    </span>
                  </div>
                  <div className="h-6 w-24 rounded-full bg-white/5" />
                </div>
              );
            }

            return (
              <div
                key={nominee.id}
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                className={`w-full rounded-3xl bg-slate-950/55 backdrop-blur-md border shadow-[0_12px_35px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center p-4 md:p-6 transition-all duration-300 ${
                  hideUntilArrived ? 'opacity-0' : 'opacity-100'
                } ${
                  isJustSettled
                    ? 'border-amber-300 shadow-[0_0_45px_rgba(251,191,36,0.45)]'
                    : 'border-amber-300/25'
                }`}
              >
                <div
                  className={`${getAvatarSize()} rounded-full overflow-hidden border-amber-300/80 shadow-[0_0_25px_rgba(251,191,36,0.28)] mb-3 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))] flex items-center justify-center shrink-0`}
                >
                  {nominee.img_url ? (
                    <img
                      src={mediaUrl(nominee.img_url)}
                      alt={nominee.name}
                      className="w-full h-full object-cover object-center"
                      loading="lazy"
                    />
                  ) : (
                    <User className="w-12 h-12 text-amber-200/60" />
                  )}
                </div>

                <h2
                  className={`font-extrabold text-center text-amber-50 drop-shadow-md leading-tight ${getTextSize()}`}
                >
                  {nominee.name}
                </h2>
              </div>
            );
          })}
        </div>
      </main>

      {/* Spotlight central grande que luego se desliza a su puesto */}
      {spotlightNominee && (
        <>
          <div
            className={`fixed inset-0 z-30 bg-slate-950/75 backdrop-blur-md pointer-events-none transition-opacity duration-500 ${
              spotlight.phase === 'moving' || spotlight.phase === 'settling'
                ? 'opacity-0'
                : 'opacity-100'
            }`}
          />

          <div className="fixed inset-0 z-40 flex items-center justify-center p-6 pointer-events-none">
            <div
              ref={spotlightRef}
              style={getSpotlightStyle()}
              className="rounded-[2rem] bg-slate-950/90 backdrop-blur-xl border-2 border-amber-300/75 shadow-[0_0_95px_rgba(251,191,36,0.5)] px-10 py-8 md:px-14 md:py-10 flex flex-col items-center text-center max-w-lg w-full will-change-transform"
            >
              <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs md:text-sm font-bold tracking-[0.25em] uppercase mb-5">
                <Sparkles className="w-4 h-4 text-amber-300" />
                Nominado #{spotlight.index + 1}
              </span>

              <div className="w-52 h-52 md:w-72 md:h-72 rounded-full overflow-hidden border-[6px] border-amber-300 shadow-[0_0_50px_rgba(251,191,36,0.5)] mb-6 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.32),rgba(127,29,29,0.6)_55%,rgba(2,6,23,0.95))] flex items-center justify-center shrink-0">
                {spotlightNominee.img_url ? (
                  <img
                    src={mediaUrl(spotlightNominee.img_url)}
                    alt={spotlightNominee.name}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <User className="w-24 h-24 text-amber-200/70" />
                )}
              </div>

              <h2 className="text-3xl md:text-5xl font-black text-white drop-shadow-xl leading-tight">
                {spotlightNominee.name}
              </h2>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default NomineesView;
