import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { assetUrl } from './utils/assets.js';

// Cargar la fuente variable local Montserrat de forma compatible con dev (/premios/) y build (./)
if (typeof FontFace !== 'undefined') {
  const montserratFace = new FontFace(
    'Montserrat',
    `url(${assetUrl('fonts/MONTSERRAT-VARIABLEFONT_WGHT.TTF')})`,
    { weight: '100 900', style: 'normal', display: 'swap' }
  );
  montserratFace
    .load()
    .then((loaded) => {
      document.fonts.add(loaded);
    })
    .catch((err) => {
      console.warn('No se pudo cargar Montserrat local:', err);
    });
}

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(assetUrl('sw.js')).catch((err) => {
      console.warn('No se pudo registrar Service Worker offline:', err);
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
