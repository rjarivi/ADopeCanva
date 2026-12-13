import React, { useMemo, useState } from 'react';
import {
    Plus,
    Search,
    Film,
    Scissors,
    Music2,
    RefreshCw,
    Download,
    LayoutGrid,
    Undo2,
    Redo2,
    Trash2,
    ChevronDown,
    X,
} from 'lucide-react';
import { NODE_CATALOG, type NodeKind } from '../../types/pipeline';
import { usePipelineStore } from '../../stores/usePipelineStore';

interface ElementsSidebarProps {
    open: boolean;
    onToggle: () => void;
    onAddNodeAtCenter: (kind: NodeKind) => void;
}

const NODE_ICONS: Record<NodeKind, React.ElementType> = {
    mediaInput: Film,
    videoTrim: Scissors,
    audioMix: Music2,
    convert: RefreshCw,
    export: Download,
};

const CATEGORIES: Array<{ id: string; label: string; kinds: NodeKind[] }> = [
    { id: 'Source', label: 'INPUTS', kinds: ['mediaInput'] },
    { id: 'Edit', label: 'EDIT & AUDIO', kinds: ['videoTrim', 'audioMix'] },
    { id: 'Convert', label: 'TRANSFORM', kinds: ['convert'] },
    { id: 'Output', label: 'OUTPUTS', kinds: ['export'] },
];

export const ElementsSidebar: React.FC<ElementsSidebarProps> = ({
    open,
    onToggle,
    onAddNodeAtCenter,
}) => {
    const [query, setQuery] = useState('');
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

    const autoLayout = usePipelineStore(s => s.autoLayout);
    const clearCanvas = usePipelineStore(s => s.clearCanvas);
    const undo = usePipelineStore(s => s.undo);
    const redo = usePipelineStore(s => s.redo);
    const past = usePipelineStore(s => s.past);
    const future = usePipelineStore(s => s.future);
    const nodes = usePipelineStore(s => s.nodes);

    const q = query.trim().toLowerCase();

    const filteredCategories = useMemo(() => {
        return CATEGORIES.map((cat) => ({
            ...cat,
            entries: cat.kinds
                .map((k) => NODE_CATALOG[k])
                .filter(
                    (entry) =>
                        !q ||
                        entry.title.toLowerCase().includes(q) ||
                        entry.subtitle.toLowerCase().includes(q)
                ),
        })).filter((cat) => cat.entries.length > 0);
    }, [q]);

    const handleDragStart = (e: React.DragEvent, kind: NodeKind) => {
        e.dataTransfer.setData('application/adopecanva-node', kind);
        e.dataTransfer.effectAllowed = 'move';
    };

    return (
        <div className="flex h-full shrink-0 z-20 select-none">
            {/* Ultra-thin Left Icon Rail */}
            <div className="w-11 bg-[#0D0D0F] border-r border-white/[0.06] flex flex-col items-center py-3 gap-1.5">
                <button
                    type="button"
                    onClick={onToggle}
                    title="Add Elements"
                    className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                        open
                            ? 'bg-white/[0.1] text-white border border-white/[0.14]'
                            : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                >
                    <Plus size={14} aria-hidden="true" />
                </button>

                <button
                    type="button"
                    onClick={autoLayout}
                    disabled={nodes.length === 0}
                    title="Auto-Layout (Dagre)"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] disabled:opacity-30 transition-colors"
                >
                    <LayoutGrid size={13} aria-hidden="true" />
                </button>

                <button
                    type="button"
                    onClick={undo}
                    disabled={past.length === 0}
                    title="Undo (Ctrl+Z)"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] disabled:opacity-25 transition-colors"
                >
                    <Undo2 size={13} aria-hidden="true" />
                </button>

                <button
                    type="button"
                    onClick={redo}
                    disabled={future.length === 0}
                    title="Redo (Ctrl+Shift+Z)"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] disabled:opacity-25 transition-colors"
                >
                    <Redo2 size={13} aria-hidden="true" />
                </button>

                <div className="flex-1" />

                <button
                    type="button"
                    onClick={clearCanvas}
                    disabled={nodes.length === 0}
                    title="Clear Canvas"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-25 transition-colors"
                >
                    <Trash2 size={13} aria-hidden="true" />
                </button>
            </div>

            {/* Collapsible ADD ELEMENTS Drawer */}
            {open && (
                <aside className="w-[228px] bg-[#0D0D0F] border-r border-white/[0.06] flex flex-col h-full">
                    <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2.5">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-300">
                            ADD ELEMENTS
                        </span>
                        <button
                            type="button"
                            onClick={onToggle}
                            className="text-zinc-600 hover:text-zinc-300 transition-colors"
                            aria-label="Close elements drawer"
                        >
                            <X size={12} />
                        </button>
                    </div>

                    {/* Search */}
                    <div className="px-3 pb-3">
                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#0A0A0B] border border-white/[0.08] focus-within:border-white/25 transition-colors">
                            <Search size={12} className="text-zinc-600 shrink-0" aria-hidden="true" />
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search nodes..."
                                className="w-full bg-transparent font-mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
                            />
                        </div>
                    </div>

                    {/* Categorized Node List */}
                    <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-4 no-scrollbar">
                        {filteredCategories.map((cat) => {
                            const isCollapsed = collapsed[cat.id];
                            return (
                                <div key={cat.id} className="space-y-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setCollapsed((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                                        }
                                        className="w-full flex items-center justify-between font-mono text-[9px] font-semibold uppercase tracking-widest text-zinc-600 hover:text-zinc-400 py-0.5 transition-colors"
                                    >
                                        <span>{cat.label}</span>
                                        <ChevronDown
                                            size={11}
                                            className={`transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                                        />
                                    </button>

                                    {!isCollapsed && (
                                        <div className="space-y-0.5">
                                            {cat.entries.map((entry) => {
                                                const Icon = NODE_ICONS[entry.kind];
                                                return (
                                                    <button
                                                        key={entry.kind}
                                                        type="button"
                                                        draggable
                                                        onDragStart={(e) => handleDragStart(e, entry.kind)}
                                                        onClick={() => onAddNodeAtCenter(entry.kind)}
                                                        title={`${entry.subtitle} — Click or drag onto canvas`}
                                                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded border border-transparent hover:border-white/[0.1] hover:bg-white/[0.04] text-left group transition-colors cursor-grab active:cursor-grabbing"
                                                    >
                                                        <Icon
                                                            size={13}
                                                            className="text-zinc-500 group-hover:text-zinc-100 shrink-0 transition-colors"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-400 group-hover:text-zinc-100 truncate transition-colors">
                                                            {entry.title}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Local Privacy Footer */}
                    <div className="px-3.5 py-2.5 border-t border-white/[0.06] font-mono text-[9px] uppercase tracking-wider text-zinc-600 flex items-center justify-between">
                        <span>IN-BROWSER</span>
                        <span className="text-emerald-500/80">0 UPLOADS</span>
                    </div>
                </aside>
            )}
        </div>
    );
};
