const GITHUB_PAGES_URL = 'https://yonmar22leal.github.io/premios/';

export const AVAILABLE_CUTOUTS = [
  { label: 'Abigail', path: 'images/cutouts/abigail.png' },
  { label: 'Adrián', path: 'images/cutouts/adrian.png' },
  { label: 'Alejandro', path: 'images/cutouts/alejandro.png' },
  { label: 'Alfredo', path: 'images/cutouts/alfredo.png' },
  { label: 'Camila', path: 'images/cutouts/camila.png' },
  { label: 'Claudia', path: 'images/cutouts/claudia.png' },
  { label: 'Enmanuel', path: 'images/cutouts/enmanuel.png' },
  { label: 'Euselmar', path: 'images/cutouts/eusel.png' },
  { label: 'Gabriel', path: 'images/cutouts/gabriel.png' },
  { label: 'Génesis', path: 'images/cutouts/genesis.png' },
  { label: 'Gregori', path: 'images/cutouts/gregori.png' },
  { label: 'Irianny', path: 'images/cutouts/irianny.png' },
  { label: 'José Griman', path: 'images/cutouts/jose griman.png' },
  { label: 'July', path: 'images/cutouts/july.png' },
  { label: 'Lely', path: 'images/cutouts/lely.png' },
  { label: 'Luis Eduardo', path: 'images/cutouts/luis eduerdo.png' },
  { label: 'Luis Enrique', path: 'images/cutouts/luis enrique.png' },
  { label: 'Mariannys', path: 'images/cutouts/marianis.png' },
  { label: 'Marielys', path: 'images/cutouts/marielys.png' },
  { label: 'Mariems', path: 'images/cutouts/mariems.png' },
  { label: 'Miguel', path: 'images/cutouts/miguel.png' },
  { label: 'Nerimary', path: 'images/cutouts/nerimary.png' },
  { label: 'Roberto', path: 'images/cutouts/roberto.png' },
  { label: 'Sara', path: 'images/cutouts/sara.png' },
  { label: 'Valeria', path: 'images/cutouts/valeria.png' },
  { label: 'Yonmar', path: 'images/cutouts/yonmar.png' },
];

const CUTOUT_OVERRIDES = {
  'images/abigail.jpeg': 'images/cutouts/abigail.png',
  'images/abigail.png': 'images/cutouts/abigail.png',
  'images/adrian.jpeg': 'images/cutouts/adrian.png',
  'images/alejandro.jpeg': 'images/cutouts/alejandro.png',
  'images/alfredo.jpeg': 'images/cutouts/alfredo.png',
  'images/camila.jpeg': 'images/cutouts/camila.png',
  'images/claudia.jpeg': 'images/cutouts/claudia.png',
  'images/enmanuel.jpeg': 'images/cutouts/enmanuel.png',
  'images/eusel.jpeg': 'images/cutouts/eusel.png',
  'images/gabriel.jpeg': 'images/cutouts/gabriel.png',
  'images/genesis.jpeg': 'images/cutouts/genesis.png',
  'images/gregori.jpeg': 'images/cutouts/gregori.png',
  'images/griman.jpeg': 'images/cutouts/jose griman.png',
  'images/irianny.jpeg': 'images/cutouts/irianny.png',
  'images/irinianni.jpeg': 'images/cutouts/irianny.png',
  'images/jose griman.jpeg': 'images/cutouts/jose griman.png',
  'images/july.jpeg': 'images/cutouts/july.png',
  'images/lely.jpeg': 'images/cutouts/lely.png',
  'images/luis eduardo.jpeg': 'images/cutouts/luis eduerdo.png',
  'images/luis eduerdo.jpeg': 'images/cutouts/luis eduerdo.png',
  'images/luis enrique.jpeg': 'images/cutouts/luis enrique.png',
  'images/marianni.jpeg': 'images/cutouts/marianis.png',
  'images/marianis.jpeg': 'images/cutouts/marianis.png',
  'images/marielys.jpeg': 'images/cutouts/marielys.png',
  'images/mariems.jpeg': 'images/cutouts/mariems.png',
  'images/miguel.jpeg': 'images/cutouts/miguel.png',
  'images/nerimary.jpeg': 'images/cutouts/nerimary.png',
  'images/roberto.jpeg': 'images/cutouts/roberto.png',
  'images/sara.jpeg': 'images/cutouts/sara.png',
  'images/valeria.jpeg': 'images/cutouts/valeria.png',
  'images/yonmar.jpeg': 'images/cutouts/yonmar.png',
};

export const assetUrl = (path) => {
  const cleanPath = String(path || '').replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${cleanPath}`;
};

export const mediaUrl = (url) => {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const normalized = trimmed.replace(/^\.?\//, '');
  const resolved = CUTOUT_OVERRIDES[normalized.toLowerCase()] || normalized;
  return assetUrl(encodeURI(resolved));
};

export const getAppBaseUrl = () => {
  if (typeof window === 'undefined') return GITHUB_PAGES_URL;
  const { hostname, href } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return GITHUB_PAGES_URL;
  }
  const base = href.split('#')[0];
  return base.endsWith('/') ? base : `${base}/`;
};

export const getVoteUrl = (isAdmin = false) =>
  `${getAppBaseUrl()}#/votar${isAdmin ? '?admin=true' : ''}`;
