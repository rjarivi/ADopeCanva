import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Film, Scissors, Music2, RefreshCw, Download, Search, Sparkles } from 'lucide-react';
import {
    isSocketCompatible,
    NODE_CATALOG,
    SOCKET_META,
    type NodeKind,
    type SocketType,
} from '../../types/pipeline';

interface QuickAddMenuProps {
    open: boolean;
    screenPos: { x: number; y: number };
    /** Present when opened by dropping a wire onto empty canvas (Smart Auto-Connect) */
    connectFrom?: { nodeId: string; handleId?: string | null; socketType: SocketType } | null;
    onSelect: (kind: NodeKind) => void;
    onClose: () => void;
}

const NODE_ICONS: Record<NodeKind, React.ElementType> = {
    mediaInput: Film,
    videoTrim: Scissors,
    audioMix: Music2,
    convert: RefreshCw,
    export: Download,
};

export const QuickAddMenu: React.FC<QuickAddMenuProps> = ({
    open,
    screenPos,
    connectFrom,
    onSelect,
    onClose,
}) => {
    const [query, setQuery] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) {
            setQuery('');
            setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    const items = useMemo(() => {
        const all = Object.values(NODE_CATALOG);
        const compatible = connectFrom
            ? all.filter((entry) => {
                  if (entry.kind === 'mediaInput') return false;
                  if (entry.kind === 'audioMix' && connectFrom.socketType === 'audio') {
                      return isSocketCompatible('audio', 'audioMix', 'audio');
                  }
                  return isSocketCompatible(connectFrom.socketType, entry.kind);
              })
            : all;

        const q = query.trim().toLowerCase();
        if (!q) return compatible;
        return compatible.filter(
            (item) =>
                item.title.toLowerCase().includes(q) ||
                item.subtitle.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q)
        );
    }, [connectFrom, query]);

    if (!open) return null;

    // Clamp menu inside viewport
    const left = Math.min(Math.max(16, screenPos.x), window.innerWidth - 310);
    const top = Math.min(Math.max(68, screenPos.y), window.innerHeight - 340);

    return (
        <>
            <div className="fixed inset-0 z-40" onClick={onClose} />
            <div
                style={{ left, top }}
                className="fixed z-50 w-[264px] rounded-lg bg-[#111113]/95 border border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl overflow-hidden animate-scale-in"
            >
                {connectFrom && (
                    <div className="px-3 py-1.5 bg-white/[0.04] border-b border-white/[0.06] flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-zinc-300">
                        <Sparkles size={10} className="text-sky-400" aria-hidden="true" />
                        <span>Link {SOCKET_META[connectFrom.socketType].label}</span>
                    </div>
                )}

                <div className="flex items-center gap-2 px-3 py-2 border-b border-white/[0.06]">
                    <Search size={12} className="text-zinc-500 shrink-0" aria-hidden="true" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && items.length > 0) {
                                onSelect(items[0].kind);
                            }
                        }}
                        placeholder="Search nodes..."
                        className="w-full bg-transparent font-mono text-[11px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                    />
                </div>

                <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
                    {items.length === 0 ? (
                        <div className="px-3 py-4 text-center font-mono text-[10px] text-zinc-600">
                            NO COMPATIBLE NODES
                        </div>
                    ) : (
                        items.map((item) => {
                            const Icon = NODE_ICONS[item.kind];
                            return (
                                <button
                                    key={item.kind}
                                    type="button"
                                    onClick={() => onSelect(item.kind)}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left hover:bg-white/[0.06] transition-colors group"
                                >
                                    <Icon size={13} className="text-zinc-500 group-hover:text-white shrink-0" aria-hidden="true" />
                                    <div className="min-w-0 flex-1">
                                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-200 group-hover:text-white truncate">
                                            {item.title}
                                        </div>
                                        <div className="text-[10px] text-zinc-500 truncate">
                                            {item.subtitle}
                                        </div>
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>
            </div>
        </>
    );
};
