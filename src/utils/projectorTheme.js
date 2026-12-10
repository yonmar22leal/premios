const STORAGE_KEY = 'iec_projector_theme';

export const PROJECTOR_THEMES = [
  {
    id: 'auto',
    label: 'Automático',
    description: 'Portada y ganador con bokeh dorado, categorías con escenario.',
    preview:
      'linear-gradient(135deg, #0a0603 0%, #5a3510 45%, #2a1206 70%, #7a1a14 100%)',
  },
  {
    id: 'gala',
    label: 'Gala rojo',
    description: 'El fondo rojo con cintas doradas que ya tenías.',
    preview: 'linear-gradient(135deg, #5b0a0a 0%, #9a1c1c 50%, #d4a53a 100%)',
  },
  {
    id: 'bokeh',
    label: 'Bokeh dorado',
    description: 'Cortina oscura con luces doradas y reflectores.',
    preview:
      'radial-gradient(circle at 20% 80%, #ffd98a 0%, transparent 30%), radial-gradient(circle at 85% 85%, #ffe9b8 0%, transparent 28%), linear-gradient(180deg, #0a0603, #2b1706)',
  },
  {
    id: 'escenario',
    label: 'Escenario',
    description: 'Escenario marrón con haces de luz desde arriba.',
    preview:
      'linear-gradient(115deg, rgba(255,214,150,0.6) 0%, transparent 35%), linear-gradient(245deg, rgba(255,214,150,0.6) 0%, transparent 35%), linear-gradient(180deg, #120703 0%, #3a1a0a 70%, #1c0d05 100%)',
  },
];

const VALID_IDS = PROJECTOR_THEMES.map((t) => t.id);

export const getStoredTheme = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return VALID_IDS.includes(saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
};

export const storeTheme = (themeId) => {
  try {
    localStorage.setItem(STORAGE_KEY, themeId);
  } catch {
    /* sin almacenamiento disponible */
  }
};

export const isValidTheme = (themeId) => VALID_IDS.includes(themeId);

/**
 * Resuelve el fondo real a dibujar. En modo "auto" cada pantalla usa el
 * estilo que mejor le queda: bokeh para portada y ganador, escenario para el resto.
 */
export const resolveTheme = (themeId, currentView) => {
  if (themeId !== 'auto') return themeId;
  if (currentView === 'title' || currentView === 'results' || currentView === 'winner') {
    return 'bokeh';
  }
  return 'escenario';
};
