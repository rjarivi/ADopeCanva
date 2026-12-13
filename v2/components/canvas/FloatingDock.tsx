import React from 'react';
import {
    MousePointer,
    Hand,
    Maximize2,
    ZoomIn,
    ZoomOut,
    Play,
    Loader2,
    Sparkles,
} from 'lucide-react';
import { useReactFlow, useViewport } from '@xyflow/react';
import { usePipelineStore } from '../../stores/usePipelineStore';

interface FloatingDockProps {
    panMode: boolean;
    onSetPanMode: (pan: boolean) => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({ panMode, onSetPanMode }) => {
    const isRunning = usePipelineStore(s => s.isRunning);
    const nodes = usePipelineStore(s => s.nodes);
    const runPipeline = usePipelineStore(s => s.runPipeline);
    const loadStarterTemplate = usePipelineStore(s => s.loadStarterTemplate);

    const { zoomIn, zoomOut, fitView } = useReactFlow();
    const { zoom } = useViewport();
    const zoomPct = Math.round(zoom * 100);

    return (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#111113]/95 border border-white/[0.1] shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-md">
            {/* Zoom Controls */}
            <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/[0.08]">
                <button
                    type="button"
                    onClick={() => zoomOut({ duration: 150 })}
                    title="Zoom Out"
                    className="p-1.5 rounded text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors"
                >
                    <ZoomOut size={12} aria-hidden="true" />
                </button>
                <span className="font-mono text-[10px] text-zinc-400 w-9 text-center tabular-nums">
                    {zoomPct}%
                </span>
                <button
                    type="button"
                    onClick={() => zoomIn({ duration: 150 })}
                    title="Zoom In"
                    className="p-1.5 rounded text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors"
                >
                    <ZoomIn size={12} aria-hidden="true" />
                </button>
            </div>

            {/* Cursor / Move Mode */}
            <div className="flex items-center gap-0.5 px-1 border-r border-white/[0.08]">
                <button
                    type="button"
                    onClick={() => onSetPanMode(false)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                        !panMode
                            ? 'bg-white/[0.1] text-white'
                            : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                >
                    <MousePointer size={11} aria-hidden="true" />
                    <span className="hidden sm:inline">Cursor</span>
                </button>
                <button
                    type="button"
                    onClick={() => onSetPanMode(true)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                        panMode
                            ? 'bg-white/[0.1] text-white'
                            : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                >
                    <Hand size={11} aria-hidden="true" />
                    <span className="hidden sm:inline">Move</span>
                </button>
            </div>

            {/* Fit */}
            <button
                type="button"
                onClick={() => fitView({ padding: 0.25, duration: 200 })}
                title="Fit View"
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors"
            >
                <Maximize2 size={11} aria-hidden="true" />
                <span className="hidden sm:inline">Fit</span>
            </button>

            <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

            {/* Primary CTA */}
            {nodes.length === 0 ? (
                <button
                    type="button"
                    onClick={loadStarterTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-zinc-100 hover:bg-white text-zinc-950 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors"
                >
                    <Sparkles size={11} aria-hidden="true" />
                    <span>Starter</span>
                </button>
            ) : (
                <button
                    type="button"
                    onClick={() => runPipeline()}
                    disabled={isRunning}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-zinc-100 hover:bg-white disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors"
                >
                    {isRunning ? (
                        <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                    ) : (
                        <Play size={10} fill="currentColor" aria-hidden="true" />
                    )}
                    <span>{isRunning ? 'Running' : 'Run'}</span>
                </button>
            )}
        </div>
    );
};
