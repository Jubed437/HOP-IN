import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { ShieldCheck, Sparkles, Navigation } from 'lucide-react';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Brand Hero Pane */}
      <div className="md:w-5/12 bg-brand-navy text-white p-8 md:p-12 flex flex-col justify-between relative overflow-hidden">
        {/* Background visual graphics */}
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-brand-yellow/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <BrandLogo variant="light" size="lg" showTagline />
        </div>

        <div className="relative z-10 my-12 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-yellow/20 border border-brand-yellow/30 text-brand-yellow text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>One Account for Urban & Highway Travel</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold font-display leading-tight tracking-tight">
            Hop into city bikes, autos or shared highway rides in seconds.
          </h1>

          <p className="text-slate-300 text-sm leading-relaxed">
            Switch effortlessly between booking quick urban rides and sharing intercity empty seats with verified commuters.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-xl">
              <span className="text-brand-yellow font-bold text-lg font-display">0%</span>
              <p className="text-xs text-slate-300">Surge Pricing on regular city bike rides</p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-xl">
              <span className="text-brand-green font-bold text-lg font-display">100%</span>
              <p className="text-xs text-slate-300">Govt ID & Aadhaar verified co-riders</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 flex items-center justify-between border-t border-slate-800 pt-6">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-brand-green" />
            Secure Neon Auth
          </span>
          <Link to="/" className="text-brand-yellow hover:underline">
            ← Back to Home
          </Link>
        </div>
      </div>

      {/* Form Content Pane */}
      <div className="md:w-7/12 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
};
