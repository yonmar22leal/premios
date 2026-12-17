// src/components/admin/AvatarFrameEditor.jsx
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Move, RotateCcw, Scissors, Sparkles, ZoomIn } from 'lucide-react';
import {
  FRAME_H,
  FRAME_W,
  POPOUT_CLIP_POLYGON,
  analyzeImageCutout,
  computeFramePlacement,
  loadEditableImage,
  renderFramedCutout,
} from '../../utils/cutoutFraming.js';
import { mediaUrl } from '../../utils/assets.js';

/**
 * Editor visual 750x600 que replica el aro dorado y el recorte de PopoutAvatar.
 * Permite hacer zoom y arrastrar la foto para ajustar parejas anchas o cuerpo completo.
 */
const AvatarFrameEditor = ({
  editorRef,
  imgUrl,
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
  const [dirty, setDirty] = useState(false);

  const resolvedUrl = imgUrl ? mediaUrl(imgUrl) : '';

  // Cargar y analizar imagen cuando cambia la URL
  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!resolvedUrl) {
        if (active) {
          setAnalysis(null);
          setLoadError('');
          setZoom(1);
          setPanX(0);
          setPanY(0);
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
  }, [resolvedUrl]);

  // Dibujar vista previa en vivo sobre el canvas 750x600
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analysis?.canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { crop } = analysis;
    const { dx, dy, drawW, drawH } = computeFramePlacement(crop.width, crop.height, {
      zoom,
      panX,
      panY,
    });

    ctx.clearRect(0, 0, FRAME_W, FRAME_H);
    ctx.drawImage(
      analysis.canvas,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      dx,
      dy,
      drawW,
      drawH
    );
  }, [analysis, zoom, panX, panY]);

  const applyCurrentFraming = async () => {
    if (!analysis) return null;
    setApplying(true);
    try {
      const { blob, dataUrl, mime } = await renderFramedCutout(analysis, {
        zoom,
        panX,
        panY,
      });
      const savedUrl = await onApplyFraming?.({ blob, dataUrl, mime });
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
    hasPendingChanges: () => Boolean(analysis && (dirty || analysis.needsTrim)),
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
      onStatusNote?.('Fondo eliminado. Ajusta el zoom/posición y guarda el participante.');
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
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origPanX: panX,
      origPanY: panY,
      boxWidth: e.currentTarget.getBoundingClientRect().width || 300,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const scaleFactor = FRAME_W / dragRef.current.boxWidth;
    const deltaX = (e.clientX - dragRef.current.startX) * scaleFactor;
    const deltaY = (e.clientY - dragRef.current.startY) * scaleFactor;
    setPanX(Math.round(dragRef.current.origPanX + deltaX));
    setPanY(Math.round(dragRef.current.origPanY + deltaY));
    setDirty(true);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleReset = () => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setDirty(true);
  };

  if (!resolvedUrl) return null;

  const isBusy = loading || removingBg || applying || disabled;
  const canApply = Boolean(analysis && (dirty || analysis.needsTrim));

  return (
    <div className="rounded-2xl bg-slate-950/75 border border-amber-300/25 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
            <Move className="w-3.5 h-3.5" />
            Encuadre en el círculo del proyector
          </p>
          <p className="text-[11px] text-slate-300">
            Arrastra la foto dentro del círculo y ajusta el zoom para centrar rostros o parejas.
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
            Centrar
          </button>
        </div>
      </div>

      {loadError ? (
        <p className="text-xs text-rose-300">{loadError}</p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          {/* Marco interactivo 1.25:1 idéntico a PopoutAvatar */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative w-[275px] h-[220px] sm:w-[300px] sm:h-[240px] rounded-2xl bg-slate-900/90 border border-white/10 overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing shrink-0"
          >
            {/* Guía sutil del ancho aproximado de la tarjeta */}
            <div
              className="absolute inset-y-1 border-x border-dashed border-white/10 pointer-events-none"
              style={{ left: '8%', right: '8%' }}
            />

            {/* Círculo dorado idéntico a PopoutAvatar (100/152.5 ancho, 100/122 alto) */}
            <div
              className="absolute rounded-full border-4 border-amber-300/90 shadow-[0_0_25px_rgba(251,191,36,0.28)] bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))] pointer-events-none"
              style={{
                left: '17.21%',
                top: '18.03%',
                width: '65.57%',
                height: '81.97%',
              }}
            />

            {/* Recorte renderizado con clipPath inferior exacto */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ clipPath: POPOUT_CLIP_POLYGON }}
            >
              <canvas
                ref={canvasRef}
                width={FRAME_W}
                height={FRAME_H}
                className="w-full h-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)]"
              />
            </div>

            {(loading || removingBg) && (
              <div className="absolute inset-0 bg-slate-950/75 flex items-center justify-center text-xs text-amber-200 font-semibold">
                {removingBg ? 'Quitando fondo...' : 'Cargando vista...'}
              </div>
            )}
          </div>

          {/* Controles de Zoom y Aplicar */}
          <div className="flex-1 w-full space-y-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5 text-amber-300" />
                  Zoom
                </span>
                <span className="text-amber-200 font-bold">{Math.round(zoom * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.6"
                max="2.8"
                step="0.05"
                disabled={isBusy || !analysis}
                value={zoom}
                onChange={(e) => {
                  setZoom(Number(e.target.value));
                  setDirty(true);
                }}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <p className="text-[11px] text-slate-400">
                Sube el zoom en fotos de cuerpo entero para acercar las caras y cortar piernas abajo.
              </p>
            </div>

            {analysis?.needsTrim && !dirty && (
              <p className="text-[11px] text-amber-300/95 bg-amber-500/10 border border-amber-300/25 rounded-lg px-2.5 py-1.5">
                Se recortaron bordes vacíos automáticamente en la vista. Pulsa{' '}
                <span className="font-bold">Aplicar encuadre</span> o guarda para actualizarla.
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
