// PresentationView.jsx
import { useRef, useEffect, useCallback, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { mediaUrl } from '../../utils/assets.js';

const PresentationView = ({ nominee, onEnd }) => {
  const videoRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleEnd = useCallback(() => {
    if (onEnd) onEnd();
  }, [onEnd]);

  const enterFullscreen = useCallback(() => {
    const video = videoRef.current;
    if (video && video.requestFullscreen) {
      video
        .requestFullscreen()
        .then(() => {
          setIsFullscreen(true);
        })
        .catch(() => {});
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !nominee?.video_url) return;

    const handleLoadedMetadata = () => {
      enterFullscreen();
      video.play().catch((e) => console.error('[PresentationView] Error play:', e));
    };

    const handleError = () => {
      handleEnd();
    };

    const handleEnded = () => {
      handleEnd();
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('error', handleError);
    video.addEventListener('ended', handleEnded);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    video.play().catch(() => {});

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('error', handleError);
      video.removeEventListener('ended', handleEnded);
      video.pause();
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      exitFullscreen();
    };
  }, [nominee?.video_url, handleEnd, enterFullscreen, exitFullscreen]);

  if (!nominee || !nominee.video_url) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <p className="text-2xl">No hay presentación disponible.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-black relative animate-fadeIn">
      <div className="w-full h-full flex flex-col items-center justify-center max-w-6xl relative">
        {/* Badge discreto con nombre del nominado fuera de fullscreen */}
        {!isFullscreen && (
          <div className="absolute bottom-6 left-6 z-40 px-5 py-3 rounded-2xl bg-slate-950/80 backdrop-blur-md border border-amber-300/35 shadow-2xl">
            <p className="text-[11px] uppercase tracking-[0.25em] text-amber-300 font-semibold">
              Presentando a
            </p>
            <p className="text-xl font-extrabold text-white">{nominee.name}</p>
          </div>
        )}

        {/* Controles discretos en esquina */}
        <div className="absolute top-4 right-4 z-50 flex items-center gap-2">
          {!isFullscreen ? (
            <button
              type="button"
              onClick={enterFullscreen}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-md transition"
              title="Pantalla completa"
            >
              <Maximize2 className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={exitFullscreen}
              className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-md transition"
              title="Salir de pantalla completa"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleEnd}
            className="p-2.5 rounded-full bg-rose-600/80 hover:bg-rose-500 text-white shadow-xl transition"
            title="Cerrar presentación"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <video
          ref={videoRef}
          className={`w-full h-[85vh] max-w-6xl object-contain rounded-2xl shadow-2xl transition-all duration-300 ${
            isFullscreen ? 'rounded-none shadow-none h-screen max-w-none' : ''
          }`}
          src={mediaUrl(nominee.video_url)}
          autoPlay
          muted
          playsInline
          controls={false}
          preload="auto"
          loop={false}
        >
          Tu navegador no soporta video.
        </video>
      </div>
    </div>
  );
};

export default PresentationView;
