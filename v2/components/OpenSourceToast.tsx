import React, { useState, useEffect } from 'react';
import { Star, X, Code2 } from 'lucide-react';

const DISMISS_KEY = 'adopecanva_oss_toast_dismissed_v1';
const AUTO_CLOSE_MS = 8000;
const GITHUB_URL = 'https://github.com/rjarivi/ADopeCanva';

export const OpenSourceToast: React.FC = () => {
    const [visible, setVisible] = useState<boolean>(() => {
        try {
            return localStorage.getItem(DISMISS_KEY) !== '1';
        } catch {
            return true;
        }
    });
    const [paused, setPaused] = useState(false);
    const [progress, setProgress] = useState(100);

    const dismiss = () => {
        setVisible(false);
        try {
            localStorage.setItem(DISMISS_KEY, '1');
        } catch {
            // ignore storage errors
        }
    };

    useEffect(() => {
        if (!visible || paused) return;
        const stepMs = 50;
        const dec = (stepMs / AUTO_CLOSE_MS) * 100;
        const timer = window.setInterval(() => {
            setProgress((p) => {
                if (p - dec <= 0) {
                    window.clearInterval(timer);
                    dismiss();
                    return 0;
                }
                return p - dec;
            });
        }, stepMs);
        return () => window.clearInterval(timer);
    }, [visible, paused]);

    if (!visible) return null;

    return (
        <aside
            aria-label="Open Source announcement"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="hidden sm:block fixed bottom-5 right-5 z-40 w-[330px] rounded-2xl bg-zinc-900/95 backdrop-blur-md border border-indigo-500/30 shadow-[0_8px_32px_rgba(79,70,229,0.18)] overflow-hidden animate-slide-up"
        >
            <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-[10px] font-bold uppercase tracking-widest text-indigo-300">
                        <Code2 size={11} aria-hidden="true" />
                        <span>Open Source · MIT</span>
                    </div>
                    <button
                        type="button"
                        onClick={dismiss}
                        aria-label="Dismiss open source notice"
                        className="p-1 -mt-1 -mr-1 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition-colors"
                    >
                        <X size={14} />
                    </button>
                </div>

                <div>
                    <h3 className="text-sm font-bold text-white font-unbounded">
                        AdopeCanva is now Open Source
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                        85+ tools running 100% in your browser. Inspect the code, self-host, or contribute.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <a
                        href={GITHUB_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={dismiss}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-all hover:-translate-y-0.5"
                    >
                        <Star size={13} className="text-amber-500 fill-amber-500" aria-hidden="true" />
                        <span>Star on GitHub</span>
                    </a>
                    <button
                        type="button"
                        onClick={dismiss}
                        className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
                    >
                        Later
                    </button>
                </div>
            </div>

            {/* Auto-close countdown bar */}
            <div className="h-0.5 w-full bg-zinc-800">
                <div
                    className="h-full bg-indigo-500 transition-[width] duration-75 ease-linear"
                    style={{ width: `${progress}%` }}
                />
            </div>
        </aside>
    );
};
