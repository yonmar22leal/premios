import { useEffect, useRef } from 'react';
import { assetUrl } from '../../utils/assets.js';

/* ------------------------------------------------------------------ */
/* Bokeh: partículas doradas flotando sobre cortina oscura             */
/* ------------------------------------------------------------------ */
const BokehCanvas = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let frameId;

    const palette = [
      [255, 205, 110],
      [255, 180, 70],
      [255, 232, 170],
      [255, 255, 255],
    ];

    const makeParticle = (randomY = true) => {
      const color = palette[Math.floor(Math.random() * palette.length)];
      const big = Math.random() < 0.18;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 20,
        r: big ? Math.random() * 9 + 6 : Math.random() * 3.2 + 0.8,
        vy: -(Math.random() * 0.35 + 0.08),
        vx: (Math.random() - 0.5) * 0.18,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.02 + 0.008,
        base: big ? Math.random() * 0.22 + 0.12 : Math.random() * 0.6 + 0.25,
        color,
      };
    };

    const particles = Array.from({ length: 120 }, () => makeParticle(true));

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.phase += p.speed;
        if (p.y < -p.r * 2) Object.assign(p, makeParticle(false));

        const flicker = 0.6 + 0.4 * Math.sin(p.phase);
        const alpha = p.base * flicker;
        const [r, g, b] = p.color;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
        grad.addColorStop(0.55, `rgba(${r},${g},${b},${alpha * 0.55})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'source-over';
      frameId = requestAnimationFrame(draw);
    };

    draw();

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

const BokehBackground = () => (
  <div className="absolute inset-0 overflow-hidden bg-[#080402]">
    {/* Cortina con pliegues verticales */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'repeating-linear-gradient(90deg, rgba(255,190,90,0.085) 0px, rgba(255,190,90,0.085) 2px, transparent 2px, transparent 34px), repeating-linear-gradient(90deg, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 14px, transparent 14px, transparent 34px)',
      }}
    />
    {/* Resplandor cálido central */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse 70% 55% at 50% 62%, rgba(190,115,30,0.42) 0%, rgba(110,60,12,0.22) 45%, transparent 75%), linear-gradient(to bottom, rgba(0,0,0,0.75) 0%, transparent 45%)',
      }}
    />
    {/* Reflectores inferiores */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse 30% 42% at 0% 100%, rgba(255,243,210,0.95) 0%, rgba(255,205,125,0.4) 38%, transparent 72%), radial-gradient(ellipse 30% 42% at 100% 100%, rgba(255,243,210,0.95) 0%, rgba(255,205,125,0.4) 38%, transparent 72%)',
      }}
    />
    <BokehCanvas />
    {/* Viñeta para dar profundidad */}
    <div
      className="absolute inset-0"
      style={{
        background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)',
      }}
    />
  </div>
);

/* ------------------------------------------------------------------ */
/* Escenario: haces de luz desde arriba y piso reflectante             */
/* ------------------------------------------------------------------ */
const StageBackground = () => (
  <div className="absolute inset-0 overflow-hidden bg-[#0c0502]">
    <div
      className="absolute inset-0"
      style={{
        background:
          'linear-gradient(to bottom, #0b0402 0%, #1d0d05 38%, #3b1b0b 68%, #55290f 74%, #1b0c05 76%, #0e0603 100%)',
      }}
    />

    {/* Haz izquierdo */}
    <div
      className="absolute top-0 left-0 w-[62%] h-[78%] animate-pulse-slow"
      style={{
        background:
          'linear-gradient(120deg, rgba(255,220,160,0.75) 0%, rgba(255,190,110,0.28) 38%, transparent 72%)',
        clipPath: 'polygon(0% 0%, 13% 0%, 92% 100%, 34% 100%)',
        filter: 'blur(10px)',
      }}
    />
    {/* Haz derecho */}
    <div
      className="absolute top-0 right-0 w-[62%] h-[78%] animate-pulse-slow"
      style={{
        background:
          'linear-gradient(240deg, rgba(255,220,160,0.75) 0%, rgba(255,190,110,0.28) 38%, transparent 72%)',
        clipPath: 'polygon(100% 0%, 87% 0%, 8% 100%, 66% 100%)',
        filter: 'blur(10px)',
        animationDelay: '1.4s',
      }}
    />

    {/* Brillo del piso */}
    <div
      className="absolute left-0 right-0"
      style={{
        top: '70%',
        height: '14%',
        background:
          'linear-gradient(to bottom, rgba(255,205,130,0.55) 0%, rgba(255,170,80,0.18) 35%, transparent 100%)',
        filter: 'blur(6px)',
      }}
    />
    <div
      className="absolute left-0 right-0 h-[2px]"
      style={{
        top: '72%',
        background:
          'linear-gradient(to right, transparent, rgba(255,235,190,0.95) 25%, rgba(255,235,190,0.95) 75%, transparent)',
        boxShadow: '0 0 18px 4px rgba(255,200,120,0.55)',
      }}
    />

    {/* Viñeta */}
    <div
      className="absolute inset-0"
      style={{
        background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 100%)',
      }}
    />
  </div>
);

/* ------------------------------------------------------------------ */
/* Gala rojo: el fondo original con cintas doradas                     */
/* ------------------------------------------------------------------ */
const GalaBackground = () => (
  <div className="absolute inset-0">
    <div
      className="absolute inset-0 bg-cover bg-center"
      style={{ backgroundImage: `url(${assetUrl('images/2.png')})` }}
    />
    <div className="absolute inset-0 bg-slate-950/45" />
  </div>
);

const ThemeBackground = ({ theme }) => (
  <div key={theme} className="fixed inset-0 z-0 pointer-events-none animate-bgFade">
    {theme === 'bokeh' && <BokehBackground />}
    {theme === 'escenario' && <StageBackground />}
    {theme === 'gala' && <GalaBackground />}
  </div>
);

export default ThemeBackground;
