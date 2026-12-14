import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Cpu, HardDrive, Trash2, Settings, SlidersHorizontal, BookOpen, MoveHorizontal } from 'lucide-react';
import {
    getFavorites, getRecentTools, clearLocalPrefs,
    getWideTools, setWideTools, PREFS_EVENT
} from '../utils/localPrefs';

export const LocalPrivacyBadge: React.FC = () => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [favCount, setFavCount] = useState(() => getFavorites().length);
    const [recentCount, setRecentCount] = useState(() => getRecentTools().length);
    const [wideTools, setWideState] = useState(() => getWideTools());
    const wrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const sync = () => {
            setFavCount(getFavorites().length);
            setRecentCount(getRecentTools().length);
            setWideState(getWideTools());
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
                aria-label="Workspace & Privacy Settings"
                title="On-Device Workspace & Settings"
                className={`relative w-9 h-9 rounded-full flex items-center justify-center border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    open
                        ? 'bg-indigo-500/20 border-indigo-500/50 text-white shadow-[0_0_16px_rgba(79,70,229,0.25)]'
                        : 'bg-zinc-900/90 border-white/10 text-zinc-300 hover:text-white hover:border-indigo-500/40 hover:bg-zinc-800'
                }`}
            >
                <SlidersHorizontal size={15} />
                <span
                    className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-zinc-950"
                    title="100% On-Device"
                >
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </span>
            </button>

            {open && (
                <div className="absolute right-0 mt-2.5 w-80 rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl p-4 z-50 animate-fade-in space-y-3">
                    {/* Privacy Status Header */}
                    <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-800/80">
                        <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <ShieldCheck size={18} />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-white">On-Device Workspace</h3>
                            <p className="text-[11px] text-emerald-400 font-medium">0 server uploads • Runs in browser</p>
                        </div>
                    </div>

                    {/* Quick Stats */}
                    <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/70">
                            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                                <Cpu size={12} className="text-indigo-400" />
                                <span>Pinned</span>
                            </div>
                            <div className="text-base font-bold text-white mt-0.5">{favCount}</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/70">
                            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                                <HardDrive size={12} className="text-indigo-400" />
                                <span>Recent</span>
                            </div>
                            <div className="text-base font-bold text-white mt-0.5">{recentCount}</div>
                        </div>
                    </div>

                    {/* Quick Workspace Toggle */}
                    <button
                        type="button"
                        onClick={() => setWideTools(!wideTools)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950/80 border border-zinc-800 hover:border-indigo-500/35 text-xs transition-all"
                    >
                        <span className="inline-flex items-center gap-2 text-zinc-300 font-medium">
                            <MoveHorizontal size={13} className="text-indigo-400" />
                            Full-Width Tools
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            wideTools ? 'bg-indigo-500/20 text-indigo-300' : 'bg-zinc-800 text-zinc-500'
                        }`}>
                            {wideTools ? 'On' : 'Off'}
                        </span>
                    </button>

                    {/* Navigation Links */}
                    <div className="space-y-1.5 pt-1 border-t border-zinc-800/80">
                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                navigate('/settings');
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 transition-all"
                        >
                            <span className="inline-flex items-center gap-2">
                                <Settings size={13} />
                                <span>All Settings &amp; Storage</span>
                            </span>
                            <span>→</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                navigate('/guides');
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-white bg-zinc-950/60 hover:bg-zinc-800 border border-zinc-800/70 transition-all"
                        >
                            <span className="inline-flex items-center gap-2">
                                <BookOpen size={13} className="text-zinc-400" />
                                <span>How-to Guides</span>
                            </span>
                            <span>→</span>
                        </button>

                        {(favCount > 0 || recentCount > 0) && (
                            <button
                                type="button"
                                onClick={() => {
                                    clearLocalPrefs();
                                    setOpen(false);
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium text-zinc-400 hover:text-red-300 bg-zinc-950 hover:bg-red-500/10 border border-zinc-800 hover:border-red-500/30 transition-all"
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
