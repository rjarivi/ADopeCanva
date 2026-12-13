import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Play, X, Loader2 } from 'lucide-react';
import { SOCKET_META, type NodeStatus, type SocketType } from '../../types/pipeline';
import { usePipelineStore } from '../../stores/usePipelineStore';

interface HandleSpec {
    id: string;
    label: string;
    socketType: SocketType;
}

interface NodeShellProps {
    nodeId: string;
    categoryTag: string;
    tagColor?: string;
    title: string;
    icon: React.ElementType;
    status: NodeStatus;
    progress: number;
    error?: string;
    cachedHit?: boolean;
    selected?: boolean;
    inputs?: HandleSpec[];
    outputs?: HandleSpec[];
    canRunToHere?: boolean;
    widthClass?: string;
    footerLeft?: React.ReactNode;
    children: React.ReactNode;
}

const STATUS_LABEL: Record<NodeStatus, { text: string; className: string }> = {
    idle: { text: 'IDLE', className: 'text-zinc-500' },
    queued: { text: 'QUEUED', className: 'text-amber-400' },
    processing: { text: 'RUNNING', className: 'text-indigo-400' },
    done: { text: 'READY', className: 'text-emerald-400' },
    error: { text: 'ERROR', className: 'text-rose-400' },
};

export const NodeShell: React.FC<NodeShellProps> = ({
    nodeId,
    categoryTag,
    tagColor = '#38BDF8',
    title,
    icon: Icon,
    status,
    progress,
    error,
    cachedHit,
    selected,
    inputs = [],
    outputs = [],
    canRunToHere = false,
    widthClass = 'w-[288px]',
    footerLeft,
    children,
}) => {
    const removeNode = usePipelineStore(s => s.removeNode);
    const runPipeline = usePipelineStore(s => s.runPipeline);
    const isRunning = usePipelineStore(s => s.isRunning);

    const st = STATUS_LABEL[status];
    const hasPorts = inputs.length > 0 || outputs.length > 0;

    return (
        <div
            className={`relative rounded-lg bg-[#111113] border transition-[border-color,box-shadow] duration-150 select-none ${widthClass} ${
                selected
                    ? 'border-white/40 shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.85)]'
                    : 'border-white/[0.1] hover:border-white/[0.18] shadow-[0_12px_32px_rgba(0,0,0,0.7)]'
            }`}
        >
            {/* Header */}
            <div className="px-3.5 pt-3 pb-2.5 border-b border-white/[0.06]">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                        className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] font-mono text-[9px] font-bold uppercase tracking-wider"
                        style={{
                            backgroundColor: `${tagColor}22`,
                            color: tagColor,
                        }}
                    >
                        + {categoryTag}
                    </span>

                    <div className="flex items-center gap-1">
                        {canRunToHere && (
                            <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    runPipeline(nodeId);
                                }}
                                disabled={isRunning}
                                title="Run up to this node"
                                className="nodrag w-5 h-5 rounded flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/[0.08] disabled:opacity-35 transition-colors"
                            >
                                <Play size={10} fill="currentColor" aria-hidden="true" />
                            </button>
                        )}
                        <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                                e.stopPropagation();
                                removeNode(nodeId);
                            }}
                            title="Remove node"
                            className="nodrag w-5 h-5 rounded flex items-center justify-center text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                            <X size={11} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Icon size={13} className="text-zinc-400 shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-100 truncate">
                        {title}
                    </span>
                </div>
            </div>

            {/* Thin progress hairline */}
            {status === 'processing' && (
                <div className="h-[2px] w-full bg-zinc-900 overflow-hidden">
                    <div
                        className="h-full bg-white transition-all duration-200"
                        style={{ width: `${Math.max(6, progress)}%` }}
                    />
                </div>
            )}

            {/* Dedicated Port Row (handles aligned cleanly on card perimeter) */}
            {hasPorts && (
                <div className="relative flex items-start justify-between gap-2 py-2 border-b border-white/[0.05] bg-[#0C0C0E]">
                    <div className="flex flex-col gap-1.5">
                        {inputs.map((inp) => {
                            const meta = SOCKET_META[inp.socketType];
                            return (
                                <div key={inp.id} className="relative flex items-center h-4 pl-3.5">
                                    <Handle
                                        type="target"
                                        position={Position.Left}
                                        id={inp.id}
                                        style={{
                                            width: 9,
                                            height: 9,
                                            left: -5,
                                            background: '#0A0A0B',
                                            border: `1.5px solid ${meta.color}`,
                                        }}
                                    />
                                    <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                                        {inp.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex flex-col items-end gap-1.5 ml-auto">
                        {outputs.map((out) => {
                            const meta = SOCKET_META[out.socketType];
                            return (
                                <div key={out.id} className="relative flex items-center h-4 pr-3.5">
                                    <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                                        {out.label}
                                    </span>
                                    <Handle
                                        type="source"
                                        position={Position.Right}
                                        id={out.id}
                                        style={{
                                            width: 9,
                                            height: 9,
                                            right: -5,
                                            background: meta.color,
                                            border: '1.5px solid #0A0A0B',
                                        }}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Recessed Body */}
            <div className="p-3 space-y-2.5 text-xs text-zinc-300">
                {children}
                {error && (
                    <div className="px-2.5 py-1.5 rounded bg-rose-500/10 border border-rose-500/25 font-mono text-[10px] text-rose-300 leading-snug">
                        {error}
                    </div>
                )}
            </div>

            {/* Monospace Footer */}
            <div className="px-3.5 py-2 border-t border-white/[0.05] flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                <div className="text-zinc-500 truncate">
                    {footerLeft ?? '—'}
                </div>
                <span className={`inline-flex items-center gap-1 font-semibold tracking-wider shrink-0 ${st.className}`}>
                    {status === 'processing' && <Loader2 size={9} className="animate-spin" aria-hidden="true" />}
                    {status === 'processing'
                        ? `${progress}%`
                        : cachedHit && status === 'done'
                        ? 'CACHED'
                        : st.text}
                </span>
            </div>
        </div>
    );
};
