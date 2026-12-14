import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Cpu, HardDrive, Trash2, Settings } from 'lucide-react';
import { getFavorites, getRecentTools, clearLocalPrefs, PREFS_EVENT } from '../utils/localPrefs';

export const LocalPrivacyBadge: React.FC = () => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [favCount, setFavCount] = useState(() => getFavorites().length);
    const [recentCount, setRecentCount] = useState(() => getRecentTools().length);
    const wrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const sync = () => {
            setFavCount(getFavorites().length);
            setRecentCount(getRecentTools().length);
        };
        window.addEventListener(PREFS_EVENT, sync);
        return () => window.removeEventListener(PREFS_EVENT, sync);
    }, []);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [open]);

    return (
        <div ref={wrapRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-500/40 transition-all whitespace-nowrap"
                title="All processing runs on your device with zero server uploads"
            >
                <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <span>On-Device</span>
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl p-4 z-50 animate-fade-in">
                    <div className="flex items-center gap-2.5 mb-2">
                        <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <ShieldCheck size={18} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-white">100% On-Device Execution</h3>
                            <p className="text-[11px] text-emerald-400 font-medium">Zero server uploads • Works offline</p>
                        </div>
                    </div>

                    <p className="text-xs text-zinc-400 leading-relaxed mb-3">
                        Every file you add stays inside your browser&apos;s memory. Processing runs locally using WebAssembly, Canvas, and Web Workers — nothing is ever transmitted to a server.
                    </p>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                        <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/70">
                            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                                <Cpu size={12} className="text-indigo-400" />
                                <span>Pinned Tools</span>
                            </div>
                            <div className="text-base font-bold text-white mt-0.5">{favCount}</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/70">
                            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                                <HardDrive size={12} className="text-indigo-400" />
                                <span>Recent Tools</span>
                            </div>
                            <div className="text-base font-bold text-white mt-0.5">{recentCount}</div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                navigate('/settings');
                            }}
                            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 transition-all"
                        >
                            <Settings size={13} />
                            <span>Local Settings →</span>
                        </button>

                        {(favCount > 0 || recentCount > 0) && (
                            <button
                                type="button"
                                onClick={() => {
                                    clearLocalPrefs();
                                    setOpen(false);
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium text-zinc-400 hover:text-red-300 bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/30 transition-all"
                            >
                                <Trash2 size={13} />
                                <span>Clear local pins &amp; recents</span>
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
