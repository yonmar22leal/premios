import { QRCodeSVG } from 'qrcode.react';
import { Sparkles, Trophy } from 'lucide-react';
import { assetUrl, getVoteUrl } from '../../utils/assets.js';

const TitleScreen = () => {
  const voteUrl = getVoteUrl(false);

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center relative flex flex-col items-center justify-center p-8 text-white overflow-hidden animate-fadeIn"
      style={{ backgroundImage: `url(${assetUrl('images/2.png')})` }}
    >
      {/* Brillo radial dorado */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(236,207,88,0.18)_0%,rgba(2,6,23,0.68)_70%)] pointer-events-none" />

      <div className="relative z-10 max-w-5xl w-full flex flex-col items-center text-center gap-8">
        <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-sm md:text-base font-semibold tracking-[0.25em] uppercase backdrop-blur-md">
          <Sparkles className="w-4 h-4 text-amber-300" />
          Noche de Gala
        </div>

        <div className="space-y-3">
          <div className="w-20 h-20 md:w-24 md:h-24 mx-auto rounded-full bg-gradient-to-br from-amber-300/30 to-yellow-600/20 border-2 border-amber-300/60 flex items-center justify-center shadow-[0_0_50px_rgba(236,207,88,0.35)] mb-4">
            <Trophy className="w-10 h-10 md:w-12 md:h-12 text-amber-300" />
          </div>

          <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-wider bg-gradient-to-b from-amber-100 via-amber-300 to-yellow-500 bg-clip-text text-transparent drop-shadow-[0_6px_25px_rgba(0,0,0,0.85)]">
            PREMIOS IEC
          </h1>
          <p className="award-script text-4xl sm:text-5xl md:text-6xl text-amber-200/95 drop-shadow-lg">
            Celebrando juntos
          </p>
        </div>

        {/* Tarjeta QR para que los asistentes entren a votar */}
        <div className="mt-2 flex flex-col sm:flex-row items-center gap-5 px-6 py-5 rounded-3xl bg-slate-950/65 backdrop-blur-md border border-amber-300/30 shadow-2xl">
          <div className="bg-white p-3 rounded-2xl shadow-lg">
            <QRCodeSVG value={voteUrl} size={120} />
          </div>
          <div className="text-center sm:text-left max-w-xs">
            <p className="text-amber-200 font-bold text-lg">
              ¡Prepárate para votar!
            </p>
            <p className="text-slate-200/90 text-sm mt-1">
              Escanea el código QR con la cámara de tu celular para abrir la página de votación.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TitleScreen;
