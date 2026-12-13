import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Clock, Sparkles, X } from 'lucide-react';
import type { ToolItem } from '../types';
import { getRecentToolIds } from '../utils/recentTools';

interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
    tools: ToolItem[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose, tools }) => {
    const [query, setQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();

    const availableTools = useMemo(() => tools.filter(t => !t.comingSoon), [tools]);

    const recentIds = useMemo(() => (isOpen ? getRecentToolIds() : []), [isOpen]);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            const recentSet = new Set(recentIds);
            const recents = recentIds
                .map(id => availableTools.find(t => t.id === id))
                .filter((t): t is ToolItem => !!t);
            const popular = availableTools.filter(t => t.popular && !recentSet.has(t.id));
            const rest = availableTools.filter(t => !t.popular && !recentSet.has(t.id));
            return [...recents, ...popular, ...rest].slice(0, 14);
        }

        return availableTools
            .filter(t =>
                t.title.toLowerCase().includes(q) ||
                t.description.toLowerCase().includes(q) ||
                t.category.toLowerCase().includes(q) ||
                t.id.toLowerCase().includes(q)
            )
            .slice(0, 16);
    }, [query, availableTools, recentIds]);

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setSelectedIndex(0);
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    }, [isOpen]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [query]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
                return;
            }
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex(prev => (results.length ? (prev + 1) % results.length : 0));
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex(prev => (results.length ? (prev - 1 + results.length) % results.length : 0));
                return;
            }
            if (e.key === 'Enter' && results[selectedIndex]) {
                e.preventDefault();
                navigate(`/${results[selectedIndex].id}`);
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, results, selectedIndex, navigate, onClose]);

    useEffect(() => {
        const activeEl = listRef.current?.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`);
        activeEl?.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    if (!isOpen) return null;

    const recentSet = new Set(recentIds);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick tool switcher"
            className="fixed inset-0 z-[110] flex items-start justify-center pt-[12vh] px-4"
        >
            <div
                className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
                onClick={onClose}
            />

            <div className="relative w-full max-w-xl bg-zinc-900 border border-white/10 rounded-2xl shadow-[0_24px_72px_rgba(0,0,0,0.8)] overflow-hidden animate-scale-in">
                {/* Search Input */}
                <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10 bg-zinc-950/60">
                    <Search size={17} className="text-zinc-400 shrink-0" aria-hidden="true" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Jump to any tool (e.g. background remover, svg, resize)…"
                        aria-label="Search all tools"
                        className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            aria-label="Clear search"
                            className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                        >
                            <X size={14} />
                        </button>
                    )}
                    <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono text-zinc-400 bg-zinc-800 border border-white/10 rounded">
                        ESC
                    </kbd>
                </div>

                {/* Results */}
                <div
                    ref={listRef}
                    role="listbox"
                    className="max-h-[52vh] overflow-y-auto overscroll-contain p-2 space-y-0.5"
                >
                    {!query.trim() && (
                        <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                            {recentIds.length > 0 ? <Clock size={12} className="text-indigo-400" /> : <Sparkles size={12} className="text-indigo-400" />}
                            <span>{recentIds.length > 0 ? 'Recent & Popular' : 'Popular Tools'}</span>
                        </div>
                    )}

                    {results.map((tool, index) => {
                        const Icon = tool.icon;
                        const isSelected = index === selectedIndex;
                        const isRecent = !query.trim() && recentSet.has(tool.id);

                        return (
                            <Link
                                key={tool.id}
                                to={`/${tool.id}`}
                                data-index={index}
                                role="option"
                                aria-selected={isSelected}
                                onClick={onClose}
                                onMouseEnter={() => setSelectedIndex(index)}
                                className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-[background-color,border-color,color] duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                    isSelected
                                        ? 'bg-indigo-500/15 border-indigo-500/30 text-white'
                                        : 'border-transparent text-zinc-300 hover:bg-zinc-800/60'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`p-2 rounded-lg border shrink-0 ${isSelected ? 'bg-indigo-500/20 border-indigo-400/30 text-indigo-300' : 'bg-zinc-950 border-white/10 text-zinc-400'}`}>
                                        <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-medium truncate">{tool.title}</span>
                                            {isRecent && (
                                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-white/10">
                                                    Recent
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-zinc-400 truncate">{tool.description}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[11px] text-zinc-400 bg-zinc-950/80 border border-white/10 px-2 py-0.5 rounded-md hidden sm:inline">
                                        {tool.category}
                                    </span>
                                    <ArrowRight size={14} className={isSelected ? 'text-indigo-300' : 'text-zinc-600'} aria-hidden="true" />
                                </div>
                            </Link>
                        );
                    })}

                    {results.length === 0 && (
                        <div className="py-10 text-center text-sm text-zinc-400">
                            No tools match “<span className="text-zinc-200">{query}</span>”
                        </div>
                    )}
                </div>

                {/* Footer hints */}
                <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/10 bg-zinc-950/70 text-[11px] text-zinc-400">
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-zinc-800 border border-white/10 rounded font-mono text-zinc-300">↑↓</kbd> Navigate</span>
                        <span className="inline-flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-zinc-800 border border-white/10 rounded font-mono text-zinc-300">↵</kbd> Open</span>
                    </div>
                    <span className="tabular-nums text-zinc-400">{availableTools.length} tools</span>
                </div>
            </div>
        </div>
    );
};
