import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Coffee, ExternalLink, X, Heart } from 'lucide-react';

export const BMC_URL = 'https://buymeacoffee.com/gwxch9nt16';

interface BuyMeCoffeeProps {
    variant?: 'floating' | 'footer';
}

export const BuyMeCoffee: React.FC<BuyMeCoffeeProps> = ({ variant = 'floating' }) => {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const modal = open
        ? createPortal(
              <div
                  className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
                  onClick={() => setOpen(false)}
              >
                  <div
                      className="relative w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-3xl bg-zinc-900 border border-zinc-800 p-6 text-center shadow-2xl space-y-4"
                      style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.65), 0 0 0 1px rgba(245,158,11,0.18)' }}
                      onClick={(e) => e.stopPropagation()}
                  >
                      <button
                          type="button"
                          onClick={() => setOpen(false)}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                          aria-label="Close support modal"
                      >
                          <X size={16} />
                      </button>

                      <div className="flex flex-col items-center gap-2">
                          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                              <Coffee size={24} />
                          </div>
                          <h3 className="text-lg font-bold font-unbounded text-white">Fuel AdopeCanva</h3>
                          <p className="text-xs text-zinc-400 leading-relaxed max-w-xs">
                              AdopeCanva runs 100% on your device with zero paywalls, zero watermarks, and zero server uploads. Every coffee helps me ship more tools.
                          </p>
                      </div>

                      <div className="mx-auto w-48 h-48 p-3 rounded-2xl bg-white shadow-inner flex items-center justify-center">
                          <img
                              src="/bmc-qr.png"
                              alt="Scan QR code to buy me a coffee"
                              className="w-full h-full object-contain"
                          />
                      </div>
                      <p className="text-[11px] text-zinc-500">Scan with your phone camera or click below</p>

                      <a
                          href={BMC_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs transition-all shadow-lg shadow-amber-500/20"
                      >
                          <Heart size={14} className="fill-zinc-950" />
                          <span>buymeacoffee.com/gwxch9nt16</span>
                          <ExternalLink size={13} />
                      </a>
                  </div>
              </div>,
              document.body
          )
        : null;

    return (
        <>
            {variant === 'floating' ? (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    title="Support AdopeCanva — Buy me a coffee"
                    className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full text-xs font-bold text-amber-200 bg-zinc-900/95 border border-amber-500/30 hover:bg-amber-500/15 hover:border-amber-400/60 hover:text-white shadow-xl backdrop-blur-md transition-all hover:-translate-y-0.5"
                >
                    <Coffee size={15} className="text-amber-400" />
                    <span>Buy me a coffee</span>
                </button>
            ) : (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 hover:bg-amber-500/25 hover:border-amber-400/50 hover:text-white transition-all text-xs font-bold shadow-lg shadow-amber-500/5"
                >
                    <Coffee size={15} className="text-amber-400" />
                    <span>Buy me a coffee — keep AdopeCanva free</span>
                </button>
            )}

            {modal}
        </>
    );
};
