import { useId } from 'react';

const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * Dibuja hojas de laurel a lo largo de un arco. Devuelve elementos SVG.
 */
const buildLeaves = ({ cx, cy, r, from, to, count, leafW, leafH, fill }) => {
  const leaves = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0 : i / (count - 1);
    const theta = from + (to - from) * t;
    const rad = toRad(theta);
    const size = 1 - t * 0.28; // las hojas se hacen más pequeñas hacia la punta
    const px = cx + r * Math.cos(rad);
    const py = cy + r * Math.sin(rad);
    const nx = Math.cos(rad); // normal hacia afuera
    const ny = Math.sin(rad);

    [
      { offset: 5, angle: theta - 32 }, // hoja exterior
      { offset: -5, angle: theta + 32 }, // hoja interior
    ].forEach(({ offset, angle }, side) => {
      const lx = px + nx * offset * size;
      const ly = py + ny * offset * size;
      leaves.push(
        <ellipse
          key={`${i}-${side}`}
          cx={lx}
          cy={ly}
          rx={leafW * size}
          ry={leafH * size}
          fill={fill}
          transform={`rotate(${angle} ${lx} ${ly})`}
        />
      );
    });
  }
  return leaves;
};

const LeafGradient = ({ id }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stopColor="#fff3b0" />
    <stop offset="45%" stopColor="#e6b43a" />
    <stop offset="100%" stopColor="#8a5a12" />
  </linearGradient>
);

/**
 * Una rama de laurel curvada (para flanquear un título).
 */
export const LaurelBranch = ({ mirror = false, className = '' }) => {
  const gid = useId().replace(/:/g, '');
  const VIEW_W = 150;
  const fill = `url(#leaf-${gid})`;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} 240`}
      className={className}
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.55))' }}
    >
      <defs>
        <LeafGradient id={`leaf-${gid}`} />
      </defs>
      <g transform={mirror ? `translate(${VIEW_W} 0) scale(-1 1)` : undefined}>
        <path
          d="M 76 228 A 130 130 0 0 1 76 12"
          fill="none"
          stroke={fill}
          strokeWidth="3"
          strokeLinecap="round"
          transform="translate(0 0)"
        />
        {buildLeaves({
          cx: 150,
          cy: 120,
          r: 130,
          from: 125,
          to: 237,
          count: 11,
          leafW: 7.5,
          leafH: 19,
          fill,
        })}
      </g>
    </svg>
  );
};

/**
 * Emblema circular con laureles y podio dorado (estilo "Award ceremony").
 */
export const LaurelEmblem = ({ title = 'PREMIOS', subtitle = 'IEC', className = '' }) => {
  const gid = useId().replace(/:/g, '');
  const fill = `url(#leaf-${gid})`;

  return (
    <svg
      viewBox="0 0 200 270"
      className={className}
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 10px 22px rgba(0,0,0,0.6))' }}
    >
      <defs>
        <LeafGradient id={`leaf-${gid}`} />
        <radialGradient id={`disc-${gid}`} cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#7a4a1c" />
          <stop offset="60%" stopColor="#3b1d0a" />
          <stop offset="100%" stopColor="#1a0a04" />
        </radialGradient>
        <linearGradient id={`ring-${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="50%" stopColor="#d9a232" />
          <stop offset="100%" stopColor="#7a4d10" />
        </linearGradient>
        <linearGradient id={`podium-${gid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6e4310" />
          <stop offset="35%" stopColor="#f3cf6a" />
          <stop offset="70%" stopColor="#b8801f" />
          <stop offset="100%" stopColor="#5a350c" />
        </linearGradient>
        <linearGradient id={`podium-top-${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe9a0" />
          <stop offset="100%" stopColor="#c48a25" />
        </linearGradient>
      </defs>

      {/* Laureles a ambos lados del disco */}
      <g>
        {buildLeaves({ cx: 100, cy: 100, r: 78, from: 108, to: 256, count: 11, leafW: 5.5, leafH: 14, fill })}
      </g>
      <g transform="translate(200 0) scale(-1 1)">
        {buildLeaves({ cx: 100, cy: 100, r: 78, from: 108, to: 256, count: 11, leafW: 5.5, leafH: 14, fill })}
      </g>

      {/* Disco central */}
      <circle cx="100" cy="100" r="60" fill={`url(#disc-${gid})`} stroke={`url(#ring-${gid})`} strokeWidth="4" />
      <circle cx="100" cy="100" r="52" fill="none" stroke={`url(#ring-${gid})`} strokeWidth="1" opacity="0.7" />

      {/* Estrellas */}
      <text x="100" y="66" textAnchor="middle" fontSize="11" fill="#f3cf6a" letterSpacing="3">
        ★★★★★
      </text>
      <text
        x="100"
        y="98"
        textAnchor="middle"
        fontSize="19"
        fontWeight="800"
        fill="#fbe29a"
        letterSpacing="2"
      >
        {title}
      </text>
      <line x1="68" y1="107" x2="132" y2="107" stroke="#d9a232" strokeWidth="1" />
      <text x="100" y="125" textAnchor="middle" fontSize="12" fontWeight="600" fill="#f3cf6a" letterSpacing="3">
        {subtitle}
      </text>

      {/* Podio */}
      <ellipse cx="100" cy="246" rx="86" ry="14" fill="#000" opacity="0.35" />
      <ellipse cx="100" cy="236" rx="82" ry="15" fill={`url(#podium-${gid})`} />
      <path d="M 32 205 V 224 A 68 13 0 0 0 168 224 V 205 Z" fill={`url(#podium-${gid})`} />
      <ellipse cx="100" cy="205" rx="68" ry="13" fill={`url(#podium-top-${gid})`} />
      <ellipse cx="100" cy="205" rx="56" ry="9" fill="none" stroke="#fff3b0" strokeWidth="1" opacity="0.6" />
    </svg>
  );
};
