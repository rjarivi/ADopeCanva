import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Star, Clock, ArrowRight, X, CornerDownLeft } from 'lucide-react';
import { TOOLS } from '../views/Dashboard';
import { getFavorites, getRecentTools, toggleFavorite, PREFS_EVENT } from '../utils/localPrefs';

interface CommandPaletteProps {
    open: boolean;
    onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
    const [recents, setRecents] = useState<string[]>(() => getRecentTools());
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const sync = () => {
            setFavorites(getFavorites());
            setRecents(getRecentTools());
        };
        window.addEventListener(PREFS_EVENT, sync);
        return () => window.removeEventListener(PREFS_EVENT, sync);
    }, []);

    useEffect(() => {
        if (open) {
            setQuery('');
            setSelectedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 10);
        }
    }, [open]);

    const availableTools = useMemo(() => TOOLS.filter((t) => !t.comingSoon), []);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            const favTools = favorites
                .map((id) => availableTools.find((t) => t.id === id))
                .filter((t): t is NonNullable<typeof t> => !!t);
            const recentTools = recents
                .filter((id) => !favorites.includes(id))
                .map((id) => availableTools.find((t) => t.id === id))
                .filter((t): t is NonNullable<typeof t> => !!t);
            const popularTools = availableTools
                .filter((t) => t.popular && !favorites.includes(t.id) && !recents.includes(t.id))
                .slice(0, 8);
            const combined = [...favTools, ...recentTools, ...popularTools];
            return combined.length > 0 ? combined : availableTools.slice(0, 10);
        }

        return availableTools
            .filter((t) =>
                t.title.toLowerCase().includes(q) ||
                t.description.toLowerCase().includes(q) ||
                t.category.toLowerCase().includes(q) ||
                t.id.toLowerCase().includes(q) ||
                t.keywords?.some((k) => k.toLowerCase().includes(q))
            )
            .slice(0, 14);
    }, [query, availableTools, favorites, recents]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [query]);

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => (results.length ? (i + 1) % results.length : 0));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
            } else if (e.key === 'Enter' && results[selectedIndex]) {
                e.preventDefault();
                navigate(`/${results[selectedIndex].id}`);
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, results, selectedIndex, navigate, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4 bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={onClose}
        >
            <div
                className="w-full max-w-2xl rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden"
                style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(79,70,229,0.2)' }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-800 bg-zinc-950/50">
                    <Search size={18} className="text-indigo-400 shrink-0" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={`Jump to any of ${availableTools.length} on-device tools...`}
                        className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
                            aria-label="Clear search"
                        >
                            <X size={14} />
                        </button>
                    )}
                    <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono text-zinc-400 bg-zinc-800 border border-zinc-700 rounded">
                        ESC
                    </kbd>
                </div>

                <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
                    {!query.trim() && (
                        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                            {favorites.length > 0 || recents.length > 0 ? 'Pinned, Recent & Popular' : 'Popular Tools'}
                        </div>
                    )}

                    {results.length === 0 ? (
                        <div className="py-10 text-center text-sm text-zinc-500">
                            No tools match &ldquo;{query}&rdquo;
                        </div>
                    ) : (
                        results.map((tool, idx) => {
                            const Icon = tool.icon;
                            const isSelected = idx === selectedIndex;
                            const isFav = favorites.includes(tool.id);
                            const isRecent = recents.includes(tool.id);

                            return (
                                <div
                                    key={tool.id}
                                    onMouseEnter={() => setSelectedIndex(idx)}
                                    onClick={() => {
                                        navigate(`/${tool.id}`);
                                        onClose();
                                    }}
                                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                                        isSelected
                                            ? 'bg-indigo-500/15 border border-indigo-500/35 text-white'
                                            : 'border border-transparent text-zinc-300 hover:bg-zinc-800/60'
                                    }`}
                                >
                                    <div className={`p-2 rounded-lg shrink-0 ${isSelected ? 'bg-indigo-500/20 text-indigo-300' : 'bg-zinc-800 text-zinc-400'}`}>
                                        <Icon size={16} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-semibold truncate">{tool.title}</span>
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 font-medium shrink-0">
                                                {tool.category}
                                            </span>
                                            {isRecent && !query.trim() && (
                                                <Clock size={11} className="text-zinc-500 shrink-0" />
                                            )}
                                        </div>
                                        <p className="text-xs text-zinc-500 truncate">{tool.description}</p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            toggleFavorite(tool.id);
                                        }}
                                        title={isFav ? 'Unpin tool' : 'Pin tool'}
                                        className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                                            isFav ? 'text-amber-400 hover:bg-amber-500/10' : 'text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800'
                                        }`}
                                    >
                                        <Star size={14} fill={isFav ? 'currentColor' : 'none'} />
                                    </button>

                                    {isSelected && <ArrowRight size={14} className="text-indigo-400 shrink-0" />}
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="flex items-center justify-between px-4 py-2.5 border-t border-zinc-800 bg-zinc-950/60 text-[11px] text-zinc-500">
                    <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-[10px]">↑↓</kbd>
                            Navigate
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-[10px]">
                                <CornerDownLeft size={10} className="inline" />
                            </kbd>
                            Open
                        </span>
                    </div>
                    <span>100% On-Device • {availableTools.length} tools</span>
                </div>
            </div>
        </div>
    );
};
