import { Loader2 } from 'lucide-react';

const Loader = ({ text = 'Cargando...' }) => (
  <div className="min-h-screen bg-slate-950/75 backdrop-blur-md text-white flex flex-col items-center justify-center gap-3 p-6">
    <Loader2 className="w-9 h-9 text-amber-300 animate-spin" />
    <p className="text-lg font-medium text-amber-100">{text}</p>
  </div>
);

export default Loader;
