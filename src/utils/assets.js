const GITHUB_PAGES_URL = 'https://yonmar22leal.github.io/premios/';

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
  return assetUrl(encodeURI(trimmed));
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
