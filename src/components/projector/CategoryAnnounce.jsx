import { LaurelEmblem } from './Laurel.jsx';

/**
 * Pantalla de categoría estilo "Award ceremony": emblema con podio a la
 * izquierda y el nombre de la categoría a la derecha.
 */
const CategoryAnnounce = ({ name }) => (
  <div className="min-h-screen w-full relative flex items-center justify-center px-6 md:px-14 py-10 text-white overflow-hidden animate-fadeIn">
    <div className="relative z-10 w-full max-w-[90rem] flex flex-col md:flex-row items-center justify-center gap-6 md:gap-14 lg:gap-24">
      <LaurelEmblem
        title="PREMIOS"
        subtitle="IEC"
        className="w-[48vw] max-w-[17rem] md:w-[30vw] md:max-w-[30rem] shrink-0 h-auto"
      />

      <div className="text-center md:text-left min-w-0 md:max-w-[52%]">
        <p className="text-sm md:text-2xl uppercase tracking-[0.5em] text-amber-200/80 mb-3 md:mb-5 font-light">
          Categoría
        </p>
        <h1
          className="font-semibold uppercase leading-[1.08] tracking-[0.14em] text-amber-50 drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)] break-words"
          style={{ fontSize: 'clamp(1.9rem, 5.2vw, 5.2rem)' }}
        >
          {name}
        </h1>
        <div className="mt-5 md:mt-8 h-[2px] w-40 md:w-72 mx-auto md:mx-0 bg-gradient-to-r from-amber-300 via-amber-200/70 to-transparent" />
      </div>
    </div>
  </div>
);

export default CategoryAnnounce;
