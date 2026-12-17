// src/components/admin/AvatarFrameEditor.jsx
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eye,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import {
  DEFAULT_CURVE_PERCENT,
  DEFAULT_CUT_PERCENT,
  FRAME_H,
  FRAME_W,
  analyzeImageCutout,
  buildPopoutClipPolygon,
  drawFramedCutout,
  loadEditableImage,
  parseFramingFromUrl,
  renderFramedCutout,
} from '../../utils/cutoutFraming.js';
import { mediaUrl } from '../../utils/assets.js';

/**
 * Editor visual que replica el div real de la tarjeta del proyector (NomineesView + PopoutAvatar).
 * Permite ampliar, encoger, girar, mover y bajar/subir la línea de corte inferior.
 */
const AvatarFrameEditor = ({
  editorRef,
  imgUrl,
  nomineeName = '',
  disabled = false,
  onApplyFraming,
  onStatusNote,
}) => {
  const canvasRef = useRef(null);
  const dragRef = useRef(null);

  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [removingBg, setRemovingBg] = useState(false);
  const [applying, setApplying] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [coarseRot, setCoarseRot] = useState(0);
  const [fineRot, setFineRot] = useState(0);
  const [cutPercent, setCutPercent] = useState(DEFAULT_CUT_PERCENT);
  const [initialCutPercent, setInitialCutPercent] = useState(DEFAULT_CUT_PERCENT);
  const [curvePercent, setCurvePercent] = useState(DEFAULT_CURVE_PERCENT);
  const [initialCurvePercent, setInitialCurvePercent] = useState(DEFAULT_CURVE_PERCENT);
  const [dirty, setDirty] = useState(false);

  const resolvedUrl = imgUrl ? mediaUrl(imgUrl) : '';
  const totalRotation = coarseRot + fineRot;

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { cutPercent: parsedCut, curvePercent: parsedCurve } =
        parseFramingFromUrl(imgUrl);

      if (!resolvedUrl) {
        if (active) {
          setAnalysis(null);
          setLoadError('');
          setZoom(1);
          setPanX(0);
          setPanY(0);
          setCoarseRot(0);
          setFineRot(0);
          setCutPercent(DEFAULT_CUT_PERCENT);
          setInitialCutPercent(DEFAULT_CUT_PERCENT);
          setCurvePercent(DEFAULT_CURVE_PERCENT);
          setInitialCurvePercent(DEFAULT_CURVE_PERCENT);
          setDirty(false);
        }
        return;
      }

      if (active) {
        setLoading(true);
        setLoadError('');
        setZoom(1);
        setPanX(0);
        setPanY(0);
        setCoarseRot(0);
        setFineRot(0);
        setCutPercent(parsedCut);
        setInitialCutPercent(parsedCut);
        setCurvePercent(parsedCurve);
        setInitialCurvePercent(parsedCurve);
        setDirty(false);
      }

      try {
        const img = await loadEditableImage(resolvedUrl);
        if (!active) return;
        const result = analyzeImageCutout(img);
        setAnalysis(result);
      } catch (err) {
        console.error('Error cargando imagen en editor:', err);
        if (active) {
          setAnalysis(null);
          setLoadError('No se pudo abrir esta imagen para editar el encuadre.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [resolvedUrl, imgUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analysis?.canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawFramedCutout(ctx, analysis, {
      zoom,
      panX,
      panY,
      rotation: totalRotation,
    });
  }, [analysis, zoom, panX, panY, totalRotation]);

  const applyCurrentFraming = async () => {
    if (!analysis) return null;
    setApplying(true);
    try {
      const { blob, dataUrl, mime } = await renderFramedCutout(analysis, {
        zoom,
        panX,
        panY,
        rotation: totalRotation,
      });
      const savedUrl = await onApplyFraming?.({
        blob,
        dataUrl,
        mime,
        cutPercent,
        curvePercent,
      });
      setInitialCutPercent(cutPercent);
      setInitialCurvePercent(curvePercent);
      setDirty(false);
      return savedUrl || dataUrl || null;
    } catch (err) {
      console.error(err);
      onStatusNote?.('No se pudo aplicar el recorte.');
      return null;
    } finally {
      setApplying(false);
    }
  };

  useImperativeHandle(editorRef, () => ({
    hasPendingChanges: () =>
      Boolean(
        analysis &&
          (dirty ||
            analysis.needsTrim ||
            cutPercent !== initialCutPercent ||
            curvePercent !== initialCurvePercent)
      ),
    applyFraming: applyCurrentFraming,
  }));

  const handleRemoveBackgroundNow = async () => {
    if (!resolvedUrl || removingBg || disabled) return;
    setRemovingBg(true);
    onStatusNote?.('Quitando fondo a la imagen actual...');
    try {
      const res = await fetch(resolvedUrl, { mode: 'cors' });
      const srcBlob = await res.blob();
      const { removeBackground } = await import('@imgly/background-removal');
      const cutBlob = await removeBackground(srcBlob);
      const cutImg = await loadEditableImage(cutBlob);
      const cutAnalysis = analyzeImageCutout(cutImg);
      setAnalysis(cutAnalysis);
      setZoom(1);
      setPanX(0);
      setPanY(0);
      setDirty(true);
      onStatusNote?.('Fondo eliminado. Ajusta tamaño/giro/corte y guarda.');
    } catch (err) {
      console.error(err);
      onStatusNote?.('No se pudo quitar el fondo a esta imagen.');
    } finally {
      setRemovingBg(false);
    }
  };

  const handlePointerDown = (e) => {
    if (!analysis || disabled || applying) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvasBoxWidth =
      canvasRef.current?.getBoundingClientRect().width || 244;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origPanX: panX,
      origPanY: panY,
      scaleFactor: FRAME_W / canvasBoxWidth,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const deltaX = (e.clientX - dragRef.current.startX) * dragRef.current.scaleFactor;
    const deltaY = (e.clientY - dragRef.current.startY) * dragRef.current.scaleFactor;
    setPanX(Math.round(dragRef.current.origPanX + deltaX));
    setPanY(Math.round(dragRef.current.origPanY + deltaY));
    setDirty(true);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const adjustZoom = (delta) => {
    setZoom((prev) =>
      Math.min(3, Math.max(0.5, Number((prev + delta).toFixed(2))))
    );
    setDirty(true);
  };

  const rotateQuarter = (deltaDeg) => {
    setCoarseRot((prev) => (prev + deltaDeg + 360) % 360);
    setDirty(true);
  };

  const nudgePan = (dx, dy) => {
    setPanX((prev) => prev + dx);
    setPanY((prev) => prev + dy);
    setDirty(true);
  };

  const handleReset = () => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setCoarseRot(0);
    setFineRot(0);
    setCutPercent(DEFAULT_CUT_PERCENT);
    setCurvePercent(DEFAULT_CURVE_PERCENT);
    setDirty(true);
  };

  if (!resolvedUrl) return null;

  const isBusy = loading || removingBg || applying || disabled;
  const canApply = Boolean(
    analysis &&
      (dirty ||
        analysis.needsTrim ||
        cutPercent !== initialCutPercent ||
        curvePercent !== initialCurvePercent)
  );
  const clipPolygon = buildPopoutClipPolygon(cutPercent, curvePercent);

  return (
    <div className="rounded-2xl bg-slate-950/80 border border-amber-300/30 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            Vista previa real de cómo saldrá en la pantalla
          </p>
          <p className="text-[11px] text-slate-300">
            Arrastra dentro de la tarjeta y ajusta tamaño, giro o corte inferior.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {analysis && !analysis.hasTransparency && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleRemoveBackgroundNow}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 border border-purple-300/40 text-purple-200 text-[11px] font-bold transition disabled:opacity-50"
            >
              <Scissors className="w-3 h-3" />
              {removingBg ? 'Recortando...' : 'Quitar fondo'}
            </button>
          )}
          <button
            type="button"
            disabled={isBusy || !analysis}
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-semibold transition disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" />
            Restablecer
          </button>
        </div>
      </div>

      {loadError ? (
        <p className="text-xs text-rose-300">{loadError}</p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-5">
          {/* Escenario mini con la tarjeta exacta de NomineesView */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="px-6 py-4 rounded-2xl bg-[radial-gradient(ellipse_at_top,rgba(127,29,29,0.55),rgba(15,23,42,0.95)_70%)] border border-amber-300/15 flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing shrink-0 relative"
          >
            <div className="w-[200px] rounded-3xl bg-slate-950/65 backdrop-blur-md border border-amber-300/30 shadow-[0_12px_35px_rgba(0,0,0,0.65)] flex flex-col items-center justify-between px-4 pb-4 pt-9">
              <div className="relative w-40 h-40 shrink-0 mb-3">
                <div className="absolute inset-0 rounded-full border-4 border-amber-300/85 shadow-[0_0_25px_rgba(251,191,36,0.28)] bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))]" />
                <div
                  className="absolute z-10 pointer-events-none flex items-end justify-center"
                  style={{
                    left: '-26.25%',
                    width: '152.5%',
                    height: '122%',
                    bottom: '3px',
                    clipPath: clipPolygon,
                  }}
                >
                  <canvas
                    ref={canvasRef}
                    width={FRAME_W}
                    height={FRAME_H}
                    className="w-full h-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)]"
                  />
                </div>
              </div>

              <div className="min-h-[2.75rem] flex items-center justify-center w-full">
                <p className="font-extrabold text-center text-amber-50 text-sm leading-tight uppercase break-words">
                  {nomineeName?.trim() || 'NOMINADO'}
                </p>
              </div>
            </div>

            {(loading || removingBg) && (
              <div className="absolute inset-0 rounded-2xl bg-slate-950/80 flex items-center justify-center text-xs text-amber-200 font-semibold z-20">
                {removingBg ? 'Quitando fondo...' : 'Cargando vista previa...'}
              </div>
            )}
          </div>

          {/* Controles: Tamaño, Girar, Corte inferior, Posición */}
          <div className="flex-1 w-full space-y-3">
            {/* Tamaño */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5 text-amber-300" />
                  Tamaño
                </span>
                <span className="text-amber-200 font-bold">{Math.round(zoom * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy || !analysis || zoom <= 0.5}
                  onClick={() => adjustZoom(-0.1)}
                  title="Encoger"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white disabled:opacity-40"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min="0.5"
                  max="3.0"
                  step="0.05"
                  disabled={isBusy || !analysis}
                  value={zoom}
                  onChange={(e) => {
                    setZoom(Number(e.target.value));
                    setDirty(true);
                  }}
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                <button
                  type="button"
                  disabled={isBusy || !analysis || zoom >= 3}
                  onClick={() => adjustZoom(0.1)}
                  title="Ampliar"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Girar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5 text-amber-300" />
                  Girar foto
                </span>
                <span className="text-amber-200 font-bold">
                  {totalRotation > 180 ? totalRotation - 360 : totalRotation}°
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy || !analysis}
                  onClick={() => rotateQuarter(-90)}
                  title="Girar 90° izquierda"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white disabled:opacity-40"
                >
                  <RotateCcw className="w-3 h-3" />
                  90°
                </button>
                <input
                  type="range"
                  min="-45"
                  max="45"
                  step="1"
                  disabled={isBusy || !analysis}
                  value={fineRot}
                  onChange={(e) => {
                    setFineRot(Number(e.target.value));
                    setDirty(true);
                  }}
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                <button
                  type="button"
                  disabled={isBusy || !analysis}
                  onClick={() => rotateQuarter(90)}
                  title="Girar 90° derecha"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white disabled:opacity-40"
                >
                  90°
                  <RotateCw className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Bajar / subir corte lateral inferior */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-amber-300" />
                  Bajar corte del borde
                </span>
                <span className="text-amber-200 font-bold">
                  {cutPercent >= 99 ? 'Sin corte' : `${cutPercent}%`}
                </span>
              </div>
              <input
                type="range"
                min="62"
                max="100"
                step="1"
                disabled={isBusy || !analysis}
                value={cutPercent}
                onChange={(e) => setCutPercent(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Más arriba (62%)</span>
                <span>Más abajo / libre (100%)</span>
              </div>
            </div>

            {/* Curvar corte */}
            {cutPercent < 99 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">
                    Curvar corte
                  </span>
                  <span className="text-amber-200 font-bold">
                    {curvePercent === 0
                      ? 'Recto (0%)'
                      : curvePercent < 0
                        ? `Arriba (${curvePercent}%)`
                        : `Abajo (+${curvePercent}%)`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-25"
                  max="25"
                  step="1"
                  disabled={isBusy || !analysis}
                  value={curvePercent}
                  onChange={(e) => setCurvePercent(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Curva arriba</span>
                  <span>Recto</span>
                  <span>Curva abajo</span>
                </div>
              </div>
            )}

            {/* Mover posición */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/90 border border-white/10 px-3 py-1.5">
              <span className="text-[11px] text-slate-300 font-semibold">
                Mover posición
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isBusy || !analysis}
                  onClick={() => nudgePan(-18, 0)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 disabled:opacity-40"
                  title="Izquierda"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isBusy || !analysis}
                  onClick={() => nudgePan(0, -18)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 disabled:opacity-40"
                  title="Subir"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isBusy || !analysis}
                  onClick={() => nudgePan(0, 18)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 disabled:opacity-40"
                  title="Bajar"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isBusy || !analysis}
                  onClick={() => nudgePan(18, 0)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 disabled:opacity-40"
                  title="Derecha"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {analysis?.needsTrim && !dirty && (
              <p className="text-[11px] text-amber-300/95 bg-amber-500/10 border border-amber-300/25 rounded-lg px-2.5 py-1.5">
                Se detectaron bordes vacíos y ya se centró en la tarjeta. Pulsa{' '}
                <span className="font-bold">Aplicar encuadre</span> o guarda para actualizar.
              </p>
            )}

            {analysis && !analysis.hasTransparency && (
              <p className="text-[11px] text-amber-200/85 bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1.5">
                Esta foto tiene fondo sólido. Usa <span className="font-bold">Quitar fondo</span>{' '}
                para que sobresalga limpia sin rectángulo.
              </p>
            )}

            <button
              type="button"
              disabled={isBusy || !canApply}
              onClick={applyCurrentFraming}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-amber-200 text-xs font-bold transition disabled:opacity-45"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {applying ? 'Aplicando encuadre...' : 'Aplicar encuadre ahora'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AvatarFrameEditor;
