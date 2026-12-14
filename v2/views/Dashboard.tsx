import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GENERATED_TOOLS } from '../utils/toolRegistry.generated';
import { ToolItem, ToolCategory } from '../types';
import { Search, X, LayoutGrid, List, Clock, ArrowUpRight, Sparkles, Star } from 'lucide-react';
import { Tooltip } from '../components/ui/Tooltip';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useIsMobile } from '../hooks/useIsMobile';
import { getRecentToolIds } from '../utils/recentTools';
import { UniversalDrop } from '../components/UniversalDrop';
import { getFavorites, toggleFavorite, PREFS_EVENT } from '../utils/localPrefs';

const CORE_TOOLS: ToolItem[] = []; // Fully migrated — see tools/<id>/manifest.json

/**
 * Full registry: hand-maintained core tools (legacy, being migrated) +
 * manifest-generated tools from tools/<id>/ (see scripts/build-registry.mjs).
 * New tools MUST go in tools/ — do not append here.
 */
export const TOOLS: ToolItem[] = [...CORE_TOOLS, ...GENERATED_TOOLS];

interface DashboardProps {
    activeCategory: string;
    setActiveCategory?: (category: string) => void;
    onOpenCommandPalette?: () => void;
}

const DENSITY_STORAGE_KEY = 'adopecanva_view_density';
const WORKFLOW_IDS = ['image-editor', 'background-remover', 'palette-extractor', 'device-mockup', 'svg-to-code'];

export const Dashboard: React.FC<DashboardProps> = ({
    activeCategory,
    setActiveCategory,
    onOpenCommandPalette,
}) => {
    const isMobile = useIsMobile();
    const [searchParams, setSearchParams] = useSearchParams();
    const urlQuery = searchParams.get('q') ?? '';
    const [searchQuery, setSearchQuery] = useState(urlQuery);
    const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
    const [density, setDensity] = useState<'grid' | 'compact'>(() => {
        try {
            return localStorage.getItem(DENSITY_STORAGE_KEY) === 'compact' ? 'compact' : 'grid';
        } catch {
            return 'grid';
        }
    });
    const searchInputRef = useRef<HTMLInputElement>(null);

    // Sync local state if URL ?q= changes externally
    useEffect(() => {
        setSearchQuery(urlQuery);
    }, [urlQuery]);

    useEffect(() => {
        const sync = () => setFavorites(getFavorites());
        window.addEventListener(PREFS_EVENT, sync);
        return () => window.removeEventListener(PREFS_EVENT, sync);
    }, []);

    const updateQuery = (value: string) => {
        setSearchQuery(value);
        const next = new URLSearchParams(searchParams);
        if (value.trim()) {
            next.set('q', value);
        } else {
            next.delete('q');
        }
        setSearchParams(next, { replace: true });
    };

    const toggleDensity = (next: 'grid' | 'compact') => {
        setDensity(next);
        try {
            localStorage.setItem(DENSITY_STORAGE_KEY, next);
        } catch {
            // ignore private-mode storage failures
        }
    };

    const recentTools = useMemo(() => {
        const ids = getRecentToolIds();
        return ids
            .map(id => TOOLS.find(t => t.id === id && !t.comingSoon))
            .filter((t): t is ToolItem => !!t)
            .slice(0, 4);
    }, []);

    const quickWorkflows = useMemo(() => {
        return WORKFLOW_IDS
            .map(id => TOOLS.find(t => t.id === id && !t.comingSoon))
            .filter((t): t is ToolItem => !!t);
    }, []);

    const filteredTools = useMemo(() => {
        let tools = activeCategory === 'All'
            ? TOOLS
            : activeCategory === 'Pinned'
                ? TOOLS.filter(t => favorites.includes(t.id) && !t.comingSoon)
                : activeCategory === 'Media'
                    ? TOOLS.filter(t => [ToolCategory.VIDEO, ToolCategory.AUDIO, ToolCategory.IMAGE].includes(t.category))
                    : TOOLS.filter(t => t.category === activeCategory);

        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            tools = tools.filter(t =>
                t.title.toLowerCase().includes(query) ||
                t.description.toLowerCase().includes(query) ||
                t.category.toLowerCase().includes(query)
            );
        }

        return [...tools].sort((a, b) => {
            if (a.comingSoon !== b.comingSoon) return (a.comingSoon ? 1 : 0) - (b.comingSoon ? 1 : 0);
            if (!searchQuery.trim() && a.popular !== b.popular) {
                return (b.popular ? 1 : 0) - (a.popular ? 1 : 0);
            }
            return 0;
        });
    }, [activeCategory, searchQuery, favorites]);

    const showWorkbenchStrip = activeCategory === 'All' && !searchQuery.trim();

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Universal Drop Hero */}
            {showWorkbenchStrip && <UniversalDrop />}

            {/* Search & View Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Search className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                    </div>
                    <input
                        id="mobile-tool-search"
                        ref={searchInputRef}
                        type="search"
                        autoComplete="off"
                        className="block w-full pl-10 pr-24 py-2.5 border border-white/10 rounded-xl bg-zinc-900/70 text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:bg-zinc-900 focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500/50 text-sm transition-[background-color,border-color,box-shadow] duration-150"
                        placeholder="Filter tools by name, format, or workflow…"
                        value={searchQuery}
                        onChange={(e) => updateQuery(e.target.value)}
                        aria-label="Filter tools"
                    />
                    <div className="absolute inset-y-0 right-0 flex items-center gap-1.5 pr-2.5">
                        {searchQuery ? (
                            <button
                                type="button"
                                onClick={() => { updateQuery(''); searchInputRef.current?.focus(); }}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                aria-label="Clear search"
                            >
                                <X size={14} />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={onOpenCommandPalette}
                                title="Open quick switcher (⌘K)"
                                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-zinc-400 hover:text-zinc-200 bg-zinc-950/70 border border-white/10 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                            >
                                ⌘K
                            </button>
                        )}
                    </div>
                </div>

                {/* Density Switcher (Desktop/Tablet) */}
                {!isMobile && (
                    <SegmentedControl
                        ariaLabel="View density"
                        value={density}
                        onChange={toggleDensity}
                        className="shrink-0 self-end sm:self-auto"
                        options={[
                            { id: 'grid', label: 'Grid', icon: LayoutGrid, title: 'Card grid view' },
                            { id: 'compact', label: 'Compact', icon: List, title: 'Compact list view' },
                        ]}
                    />
                )}
            </div>

            {/* Recent & Quick Designer Workflows Strip */}
            {showWorkbenchStrip && (recentTools.length > 0 || quickWorkflows.length > 0) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    {recentTools.length > 0 ? (
                        <>
                            <span className="inline-flex items-center gap-1.5 text-zinc-400 font-medium mr-1">
                                <Clock size={12} className="text-indigo-400" aria-hidden="true" />
                                Recent
                            </span>
                            {recentTools.map(tool => (
                                <Link
                                    key={tool.id}
                                    to={`/${tool.id}`}
                                    onClick={() => setActiveCategory?.(tool.category)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/70 border border-white/[0.08] hover:border-indigo-500/40 hover:bg-zinc-800/80 text-zinc-300 hover:text-white transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    <tool.icon size={12} className="text-indigo-400" aria-hidden="true" />
                                    <span>{tool.title}</span>
                                </Link>
                            ))}
                        </>
                    ) : (
                        <>
                            <span className="inline-flex items-center gap-1.5 text-zinc-400 font-medium mr-1">
                                <Sparkles size={12} className="text-indigo-400" aria-hidden="true" />
                                Studio picks
                            </span>
                            {quickWorkflows.map(tool => (
                                <Link
                                    key={tool.id}
                                    to={`/${tool.id}`}
                                    onClick={() => setActiveCategory?.(tool.category)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/70 border border-white/[0.08] hover:border-indigo-500/40 hover:bg-zinc-800/80 text-zinc-300 hover:text-white transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    <tool.icon size={12} className="text-indigo-400" aria-hidden="true" />
                                    <span>{tool.title}</span>
                                </Link>
                            ))}
                        </>
                    )}
                </div>
            )}

            {/* Result count */}
            {(searchQuery || activeCategory !== 'All') && filteredTools.length > 0 && (
                <div className="text-xs text-zinc-400 font-medium tabular-nums">
                    {filteredTools.length} tool{filteredTools.length !== 1 ? 's' : ''}
                    {searchQuery && <span> matching “<span className="text-zinc-200">{searchQuery}</span>”</span>}
                </div>
            )}

            {/* Grid vs Compact Density */}
            {density === 'compact' && !isMobile ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {filteredTools.map((tool) => {
                        const Icon = tool.icon;
                        if (tool.comingSoon) {
                            return (
                                <div
                                    key={tool.id}
                                    aria-disabled="true"
                                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-zinc-900/40 border border-white/[0.06] opacity-60 cursor-not-allowed"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-zinc-500 shrink-0">
                                            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-semibold text-zinc-300 truncate">{tool.title}</h3>
                                            <p className="text-xs text-zinc-500 truncate">{tool.description}</p>
                                        </div>
                                    </div>
                                    <span className="text-[11px] font-medium text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-md border border-white/10 shrink-0">
                                        Soon
                                    </span>
                                </div>
                            );
                        }

                        return (
                            <Link
                                key={tool.id}
                                to={`/${tool.id}`}
                                onClick={() => setActiveCategory?.(tool.category)}
                                className="group flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-zinc-900/60 border border-white/[0.08] hover:border-indigo-500/35 hover:bg-zinc-900 transition-[background-color,border-color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="p-2 rounded-lg bg-zinc-950/80 border border-white/[0.08] text-zinc-300 group-hover:text-indigo-300 group-hover:border-indigo-500/30 transition-colors shrink-0">
                                        <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-white truncate">{tool.title}</h3>
                                            {tool.popular && (
                                                <span className="text-[10px] font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 px-1.5 py-0.5 rounded">
                                                    Popular
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-zinc-400 truncate">{tool.description}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[11px] font-medium text-zinc-400 bg-zinc-950/60 border border-white/[0.08] px-2 py-0.5 rounded-md">
                                        {tool.category}
                                    </span>
                                    <ArrowUpRight size={14} className="text-zinc-500 group-hover:text-indigo-400 transition-colors" aria-hidden="true" />
                                </div>
                            </Link>
                        );
                    })}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredTools.map((tool) => {
                        const Icon = tool.icon;
                        const cardBody = (
                            <div className="relative z-10 flex flex-col h-full p-5">
                                <div className="flex items-start justify-between mb-4">
                                    {isMobile ? (
                                        <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] text-zinc-200">
                                            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                                        </div>
                                    ) : (
                                        <Tooltip content={tool.category} position="right">
                                            <div className="p-2.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] text-zinc-200 group-hover:text-indigo-300 group-hover:border-indigo-500/30 group-hover:bg-indigo-500/10 transition-[background-color,border-color,color] duration-150">
                                                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                                            </div>
                                        </Tooltip>
                                    )}
                                    <div className="flex items-center gap-1.5">
                                        {tool.popular && (
                                            <span className="bg-indigo-500/10 text-indigo-300 text-[11px] px-2 py-0.5 rounded-md border border-indigo-500/25 font-medium">
                                                Popular
                                            </span>
                                        )}
                                        {!tool.comingSoon && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    toggleFavorite(tool.id);
                                                }}
                                                title={favorites.includes(tool.id) ? 'Unpin tool' : 'Pin to favorites'}
                                                className={`p-1.5 rounded-lg transition-colors ${
                                                    favorites.includes(tool.id)
                                                        ? 'text-amber-400 bg-amber-500/10'
                                                        : 'text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-zinc-200 hover:bg-zinc-800'
                                                }`}
                                            >
                                                <Star size={13} fill={favorites.includes(tool.id) ? 'currentColor' : 'none'} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="flex-1 min-w-0">
                                    <h3 className="text-base font-semibold text-zinc-100 mb-1.5 group-hover:text-white transition-colors tracking-tight">
                                        {tool.title}
                                    </h3>
                                    <p className="text-sm text-zinc-400 group-hover:text-zinc-300 line-clamp-2 leading-relaxed transition-colors">
                                        {tool.description}
                                    </p>
                                </div>

                                <div className="mt-5 flex items-center justify-between pt-3 border-t border-white/[0.06]">
                                    <span className="text-[11px] font-medium text-zinc-400 bg-zinc-950/60 px-2 py-0.5 rounded-md border border-white/[0.07]">
                                        {tool.category}
                                    </span>
                                    {tool.comingSoon ? (
                                        <span className="text-zinc-400 font-medium text-[11px] bg-zinc-800/80 px-2 py-0.5 rounded-md border border-white/10">
                                            Coming Soon
                                        </span>
                                    ) : (
                                        <span className="text-xs font-semibold text-zinc-400 group-hover:text-indigo-300 transition-colors inline-flex items-center gap-1">
                                            Open
                                            <ArrowUpRight size={13} className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                                        </span>
                                    )}
                                </div>
                            </div>
                        );

                        if (tool.comingSoon) {
                            return (
                                <div
                                    key={tool.id}
                                    aria-disabled="true"
                                    className="bg-zinc-900/40 border border-white/[0.06] rounded-2xl relative flex flex-col h-full opacity-60 cursor-not-allowed"
                                >
                                    {cardBody}
                                </div>
                            );
                        }

                        return (
                            <Link
                                key={tool.id}
                                to={`/${tool.id}`}
                                onClick={() => setActiveCategory?.(tool.category)}
                                className="group bg-zinc-900/60 border border-white/[0.08] rounded-2xl transition-[background-color,border-color,transform,box-shadow] duration-150 ease-out relative flex flex-col h-full hover:bg-zinc-900 hover:-translate-y-0.5 hover:border-indigo-500/35 hover:shadow-[0_8px_32px_rgba(79,70,229,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                            >
                                <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
                                    <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full blur-3xl transition-opacity duration-200 opacity-0 group-hover:opacity-100 bg-indigo-500/10" />
                                </div>
                                {cardBody}
                            </Link>
                        );
                    })}
                </div>
            )}

            {filteredTools.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center py-16 text-zinc-400">
                    <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-white/10 mb-4">
                        <Search size={22} className="text-zinc-400" aria-hidden="true" />
                    </div>
                    <p className="text-base font-semibold text-zinc-200 mb-1">No tools found</p>
                    <p className="text-sm text-zinc-400 text-center max-w-xs">
                        No results for “<span className="text-zinc-200">{searchQuery}</span>” — try another keyword
                    </p>
                    <button
                        type="button"
                        onClick={() => updateQuery('')}
                        className="mt-4 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 hover:bg-indigo-500/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                        Clear filter
                    </button>
                </div>
            )}
        </div>
    );
};
