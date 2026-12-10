import { QRCodeSVG } from 'qrcode.react';
import { getVoteUrl } from '../../utils/assets.js';
import { LaurelBranch } from './Laurel.jsx';

const GOLD_TEXT =
  'bg-gradient-to-b from-[#fff3a8] via-[#ffd23f] to-[#d6951c] bg-clip-text text-transparent';

const TitleScreen = () => {
  const voteUrl = getVoteUrl(false);

  return (
    <div className="min-h-screen w-full relative flex flex-col items-center justify-between px-4 md:px-10 py-6 md:py-8 text-white overflow-hidden animate-fadeIn">
      <div className="flex-1 w-full max-w-[96rem] flex items-center justify-center gap-2 md:gap-6 lg:gap-10">
        <LaurelBranch className="h-[26vh] sm:h-[36vh] md:h-[48vh] w-auto shrink-0" />

        <div className="text-center flex flex-col items-center min-w-0">
          <p className="text-[0.7rem] sm:text-base md:text-2xl tracking-[0.32em] uppercase font-medium text-amber-50 mb-3 md:mb-5">
            Noche de reconocimiento y celebración
          </p>

          <h1
            className={`font-black uppercase leading-[0.88] tracking-[0.06em] drop-shadow-[0_6px_22px_rgba(0,0,0,0.65)] ${GOLD_TEXT}`}
            style={{ fontSize: 'clamp(3.2rem, 11.5vw, 10.5rem)' }}
          >
            Premios
          </h1>

          <h2
            className={`font-extrabold uppercase tracking-[0.42em] pl-[0.42em] mt-1 md:mt-3 drop-shadow-[0_4px_16px_rgba(0,0,0,0.6)] ${GOLD_TEXT}`}
            style={{ fontSize: 'clamp(1.8rem, 5.8vw, 5.5rem)' }}
          >
            IEC
          </h2>
        </div>

        <LaurelBranch
          mirror
          className="h-[26vh] sm:h-[36vh] md:h-[48vh] w-auto shrink-0"
        />
      </div>

      {/* QR compacto abajo sin solapar el título */}
      <div className="relative z-10 mt-4 flex items-center gap-4 px-5 py-3 rounded-2xl bg-black/55 backdrop-blur-md border border-amber-300/30 shadow-2xl">
        <div className="bg-white p-2 rounded-xl">
          <QRCodeSVG value={voteUrl} size={80} />
        </div>
        <div className="text-left max-w-[15rem]">
          <p className="text-amber-200 font-bold text-base md:text-lg leading-tight">
            ¡Prepárate para votar!
          </p>
          <p className="text-slate-200/90 text-xs md:text-sm mt-0.5">
            Escanea el código con la cámara de tu celular.
          </p>
        </div>
      </div>
    </div>
  );
};

export default TitleScreen;
