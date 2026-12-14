import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Settings as SettingsIcon, ChevronLeft, MoveHorizontal, Sparkles,
    Clock, Star, HardDrive, Trash2, ShieldCheck, Check
} from 'lucide-react';
import {
    getFavorites, clearFavorites,
    getRecentTools, clearRecents,
    getTrackRecents, setTrackRecents,
    getWideTools, setWideTools,
    getLocalStorageBytes, eraseAllLocalData,
    PREFS_EVENT
} from '../utils/localPrefs';
import { BuyMeCoffee } from '../components/BuyMeCoffee';

function formatStorage(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
}

export const Settings: React.FC = () => {
    const navigate = useNavigate();
    const [wideTools, setWideState] = useState(() => getWideTools());
    const [trackRecents, setTrackState] = useState(() => getTrackRecents());
    const [favCount, setFavCount] = useState(() => getFavorites().length);
    const [recentCount, setRecentCount] = useState(() => getRecentTools().length);
    const [storageBytes, setStorageBytes] = useState(() => getLocalStorageBytes());
    const [confirmErase, setConfirmErase] = useState(false);
    const [erasedNotice, setErasedNotice] = useState(false);

    useEffect(() => {
        const sync = () => {
            setWideState(getWideTools());
            setTrackState(getTrackRecents());
            setFavCount(getFavorites().length);
            setRecentCount(getRecentTools().length);
            setStorageBytes(getLocalStorageBytes());
        };
        window.addEventListener(PREFS_EVENT, sync);
        return () => window.removeEventListener(PREFS_EVENT, sync);
    }, []);

    const switchToV2 = () => {
        try { localStorage.setItem('adopecanva_ui_version', 'v2'); } catch { /* ignore */ }
        window.location.href = '/v2';
    };

    const handleEraseAll = () => {
        if (!confirmErase) {
            setConfirmErase(true);
            setTimeout(() => setConfirmErase(false), 4000);
            return;
        }
        eraseAllLocalData();
        setConfirmErase(false);
        setErasedNotice(true);
        setTimeout(() => setErasedNotice(false), 2500);
    };

    return (
        <div className="max-w-4xl mx-auto p-6 md:p-10 space-y-8 animate-fade-in">
            {/* Breadcrumb */}
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-200 transition-colors group"
                >
                    <ChevronLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
                    <span>All tools</span>
                </button>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                    <ShieldCheck size={13} />
                    <span>100% Local Preferences</span>
                </span>
            </div>

            {/* Header */}
            <div className="space-y-2">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <SettingsIcon size={24} />
                    </div>
                    <h1 className="text-3xl font-bold font-unbounded text-white">Settings</h1>
                </div>
                <p className="text-sm text-zinc-400">
                    Stored strictly in this browser — nothing is synced, tracked, or sent to any server.
                </p>
            </div>

            {/* Settings Card */}
            <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 divide-y divide-zinc-800/80 overflow-hidden">
                {/* Workspace Width */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-md">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                            <MoveHorizontal size={14} className="text-indigo-400" />
                            <span>Tool Workspace Width</span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            Expand editors and studios across the full screen width, or keep them centered inside a fixed container.
                        </p>
                    </div>
                    <div className="flex bg-zinc-950 p-1 rounded-xl border border-zinc-800 shrink-0">
                        <button
                            type="button"
                            onClick={() => setWideTools(true)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                wideTools ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                            }`}
                        >
                            Full Width
                        </button>
                        <button
                            type="button"
                            onClick={() => setWideTools(false)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                !wideTools ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                            }`}
                        >
                            Centered
                        </button>
                    </div>
                </div>

                {/* Interface Version */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-md">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                            <Sparkles size={14} className="text-indigo-400" />
                            <span>Interface Mode</span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            Switch between the classic dark dashboard (V1) and the experimental Node Canvas workspace (V2).
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/15 border border-indigo-500/30 text-indigo-200">
                            V1 Active
                        </span>
                        <button
                            type="button"
                            onClick={switchToV2}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40 text-zinc-300 hover:text-white transition-all"
                        >
                            Switch to V2 →
                        </button>
                    </div>
                </div>

                {/* Recent Tools */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-md">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                            <Clock size={14} className="text-indigo-400" />
                            <span>Recently Used Tools</span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            Remember your last 6 opened tools for quick access on the dashboard and in the Ctrl+K palette.
                        </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setTrackRecents(!trackRecents)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                                trackRecents
                                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                    : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                            }`}
                        >
                            {trackRecents ? 'Tracking On' : 'Tracking Off'}
                        </button>
                        <button
                            type="button"
                            onClick={clearRecents}
                            disabled={recentCount === 0}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40 transition-all"
                        >
                            Clear ({recentCount})
                        </button>
                    </div>
                </div>

                {/* Pinned Tools */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-md">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                            <Star size={14} className="text-amber-400" />
                            <span>Pinned Tools</span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            Tools you&apos;ve starred for instant access on your homepage and command palette.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={clearFavorites}
                        disabled={favCount === 0}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40 transition-all shrink-0"
                    >
                        Clear Pins ({favCount})
                    </button>
                </div>

                {/* Local Storage & Erase */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-md">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-300">
                            <HardDrive size={14} className="text-indigo-400" />
                            <span>Local Browser Storage</span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            Currently using <strong className="text-zinc-200">{formatStorage(storageBytes)}</strong> in this browser for pins, recents, and workspace preferences.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleEraseAll}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all shrink-0 ${
                            erasedNotice
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                : confirmErase
                                    ? 'bg-red-600 border-red-500 text-white'
                                    : 'bg-zinc-950 border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50'
                        }`}
                    >
                        {erasedNotice ? <Check size={14} /> : <Trash2 size={14} />}
                        <span>
                            {erasedNotice ? 'Local data erased' : confirmErase ? 'Click again to confirm' : 'Erase all local data'}
                        </span>
                    </button>
                </div>

                {/* Support */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-950/40">
                    <div className="space-y-1 max-w-md">
                        <div className="text-xs font-bold uppercase tracking-widest text-amber-300">Support AdopeCanva</div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            No accounts, no paywalls, and no server uploads. Buy me a coffee to help fund new tools.
                        </p>
                    </div>
                    <div className="shrink-0">
                        <BuyMeCoffee variant="footer" />
                    </div>
                </div>
            </div>
        </div>
    );
};
