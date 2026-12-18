import { User } from 'lucide-react';
import { mediaUrl } from '../utils/assets.js';
import {
  buildPopoutClipPolygon,
  parseFramingFromUrl,
} from '../utils/cutoutFraming.js';
import { useCachedMediaSrc } from '../utils/imageCache.js';

/**
 * Avatar circular donde el recorte de la persona sobresale por arriba y por los lados
 * superiores del círculo, manteniendo el arco inferior contenido dentro del aro dorado.
 */
const PopoutAvatar = ({
  src,
  alt = '',
  sizeClass = 'w-32 h-32',
  borderClass = 'border-4 border-amber-300/85',
  glowClass = 'shadow-[0_0_25px_rgba(251,191,36,0.28)]',
  bgClass = 'bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))]',
  fallbackClass = 'w-10 h-10 text-amber-200/60',
  className = '',
}) => {
  const resolvedSrc = src ? mediaUrl(src) : '';
  const { cutPercent, curvePercent } = parseFramingFromUrl(resolvedSrc);
  const clipPolygon = buildPopoutClipPolygon(cutPercent, curvePercent);
  const displaySrc = useCachedMediaSrc(resolvedSrc);

  return (
    <div className={`relative shrink-0 select-none ${sizeClass} ${className}`}>
      {/* Base circular con fondo de gala y aro dorado */}
      <div
        className={`absolute inset-0 rounded-full ${borderClass} ${glowClass} ${bgClass}`}
      />

      {resolvedSrc ? (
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
          {displaySrc && (
            <img
              src={displaySrc}
              alt={alt}
              decoding="async"
              className="w-full h-full object-contain object-bottom drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)]"
            />
          )}
        </div>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <User className={fallbackClass} />
        </div>
      )}
    </div>
  );
};

export default PopoutAvatar;
