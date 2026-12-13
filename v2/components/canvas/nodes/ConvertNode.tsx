import React from 'react';
import type { NodeProps } from '@xyflow/react';
import { RefreshCw } from 'lucide-react';
import { NodeShell } from '../NodeShell';
import {
    getNodeOutputSocketType,
    SOCKET_META,
    type ConvertFormat,
    type ConvertNodeData,
    type ConvertResolution,
} from '../../../types/pipeline';
import { usePipelineStore, type PipelineNode } from '../../../stores/usePipelineStore';

const FORMAT_OPTIONS: { value: ConvertFormat; label: string }[] = [
    { value: 'mp4', label: 'MP4 · H.264' },
    { value: 'webm', label: 'WEBM · VP8' },
    { value: 'gif', label: 'GIF · ANIMATED' },
    { value: 'mp3', label: 'MP3 · AUDIO' },
    { value: 'webp', label: 'WEBP · IMAGE' },
];

const RESOLUTION_OPTIONS: { value: ConvertResolution; label: string }[] = [
    { value: 'original', label: 'ORIG' },
    { value: '1080p', label: '1080P' },
    { value: '720p', label: '720P' },
    { value: '480p', label: '480P' },
];

export const ConvertNode: React.FC<NodeProps<PipelineNode>> = ({ id, data, selected }) => {
    const d = data as ConvertNodeData;
    const updateNodeData = usePipelineStore(s => s.updateNodeData);
    const edges = usePipelineStore(s => s.edges);
    const artifacts = usePipelineStore(s => s.artifacts);

    const incomingEdge = edges.find(e => e.target === id);
    const upstreamArtifact = incomingEdge ? artifacts[incomingEdge.source] : undefined;
    const inputSocketType = upstreamArtifact?.mediaType ?? 'video';
    const outputSocketType = getNodeOutputSocketType(d);

    return (
        <NodeShell
            nodeId={id}
            categoryTag="CONVERT"
            tagColor={SOCKET_META[outputSocketType].color}
            title={d.label || 'Format Converter'}
            icon={RefreshCw}
            status={d.status}
            progress={d.progress}
            error={d.error}
            cachedHit={d.cachedHit}
            selected={selected}
            canRunToHere
            inputs={[{ id: 'in', label: 'MEDIA', socketType: inputSocketType }]}
            outputs={[{ id: 'out', label: d.targetFormat.toUpperCase(), socketType: outputSocketType }]}
            footerLeft={`${d.targetFormat.toUpperCase()} · ${d.resolution.toUpperCase()}`}
            widthClass="w-[280px]"
        >
            <div className="p-2.5 rounded bg-[#0A0A0C] border border-white/[0.07] space-y-2.5">
                <div className="space-y-1">
                    <label className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                        Target Format
                    </label>
                    <select
                        value={d.targetFormat}
                        onChange={(e) =>
                            updateNodeData(id, {
                                targetFormat: e.target.value as ConvertFormat,
                                status: 'idle',
                            })
                        }
                        className="nodrag w-full px-2 py-1.5 rounded bg-[#111113] border border-white/[0.08] font-mono text-[11px] text-zinc-100 focus:outline-none focus:border-white/30"
                    >
                        {FORMAT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>

                {d.targetFormat !== 'mp3' && (
                    <div className="space-y-1">
                        <label className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                            Resolution
                        </label>
                        <div className="grid grid-cols-4 gap-1">
                            {RESOLUTION_OPTIONS.map((res) => (
                                <button
                                    key={res.value}
                                    type="button"
                                    onClick={() => updateNodeData(id, { resolution: res.value, status: 'idle' })}
                                    className={`nodrag py-1 rounded border font-mono text-[9px] tracking-wider transition-colors ${
                                        d.resolution === res.value
                                            ? 'bg-white/[0.08] border-white/[0.2] text-zinc-100'
                                            : 'border-white/[0.06] text-zinc-500 hover:text-zinc-300'
                                    }`}
                                >
                                    {res.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-zinc-500 uppercase">Quality</span>
                        <span className="text-zinc-200 tabular-nums">{d.quality}%</span>
                    </div>
                    <input
                        type="range"
                        min={20}
                        max={100}
                        value={d.quality}
                        onChange={(e) => updateNodeData(id, { quality: Number(e.target.value), status: 'idle' })}
                        className="nodrag canvas-range w-full"
                    />
                </div>
            </div>
        </NodeShell>
    );
};
