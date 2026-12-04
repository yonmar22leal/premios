import { useEffect, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { assetUrl } from '../utils/assets.js';

const ChristmasLayout = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let animationId;

    const snowflakes = [];
    const maxFlakes = window.innerWidth < 768 ? 45 : 75;

    for (let i = 0; i < maxFlakes; i++) {
      snowflakes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 2.8 + 0.9,
        speedY: Math.random() * 0.7 + 0.35,
        speedX: (Math.random() - 0.5) * 0.35,
        opacity: Math.random() * 0.65 + 0.2,
      });
    }

    function drawSnowflakes() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#e5bd66';
      for (const flake of snowflakes) {
        ctx.globalAlpha = flake.opacity;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function updateSnowflakes() {
      for (const flake of snowflakes) {
        flake.y += flake.speedY;
        flake.x += flake.speedX;
        if (flake.y > height) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
        if (flake.x > width) {
          flake.x = 0;
        } else if (flake.x < 0) {
          flake.x = width;
        }
      }
    }

    function animate() {
      updateSnowflakes();
      drawSnowflakes();
      animationId = requestAnimationFrame(animate);
    }

    animate();

    function onResize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden relative bg-slate-950">
      {/* Fondo limpio de gala (sin texto incrustado) */}
      <div
        className="fixed inset-0 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: `url(${assetUrl('images/2.png')})` }}
      />

      {/* Viñeta sutil para mejorar lectura */}
      <div className="fixed inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-slate-950/60 pointer-events-none" />

      {/* Canvas para nieve dorada */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none"
        style={{ display: 'block' }}
      />

      {/* Contenido de cualquier ruta */}
      <div className="relative z-10 min-h-screen">
        <Outlet />
      </div>
    </div>
  );
};

export default ChristmasLayout;
