import React from 'react';
import type { NodeProps } from '@xyflow/react';
import { Volume2, VolumeX, Music2 } from 'lucide-react';
import { NodeShell } from '../NodeShell';
import { SOCKET_META, type AudioMixNodeData } from '../../../types/pipeline';
import { usePipelineStore, type PipelineNode } from '../../../stores/usePipelineStore';

export const AudioMixNode: React.FC<NodeProps<PipelineNode>> = ({ id, data, selected }) => {
    const d = data as AudioMixNodeData;
    const updateNodeData = usePipelineStore(s => s.updateNodeData);
    const edges = usePipelineStore(s => s.edges);

    const hasAudioInput = edges.some(e => e.target === id && e.targetHandle === 'audio');

    return (
        <NodeShell
            nodeId={id}
            categoryTag="AUDIO"
            tagColor={SOCKET_META.audio.color}
            title={d.label || 'Audio Swap & Mixer'}
            icon={Music2}
            status={d.status}
            progress={d.progress}
            error={d.error}
            cachedHit={d.cachedHit}
            selected={selected}
            canRunToHere
            inputs={[
                { id: 'video', label: 'VIDEO', socketType: 'video' },
                { id: 'audio', label: 'MUSIC', socketType: 'audio' },
            ]}
            outputs={[{ id: 'out', label: 'MERGED', socketType: 'video' }]}
            footerLeft={d.muteOriginal ? 'ORIG MUTED' : `ORIG ${d.originalVolume}%`}
            widthClass="w-[288px]"
        >
            <div className="p-2.5 rounded bg-[#0A0A0C] border border-white/[0.07] space-y-2.5">
                <button
                    type="button"
                    onClick={() => updateNodeData(id, { muteOriginal: !d.muteOriginal, status: 'idle' })}
                    className={`nodrag w-full flex items-center justify-between px-2 py-1.5 rounded border text-[10px] font-mono uppercase tracking-wider transition-colors ${
                        d.muteOriginal
                            ? 'bg-white/[0.06] border-white/[0.16] text-zinc-100'
                            : 'bg-transparent border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                    }`}
                >
                    <span className="flex items-center gap-1.5">
                        {d.muteOriginal ? <VolumeX size={11} /> : <Volume2 size={11} />}
                        Mute Original
                    </span>
                    <span className={d.muteOriginal ? 'text-white' : 'text-zinc-600'}>
                        {d.muteOriginal ? 'ON' : 'OFF'}
                    </span>
                </button>

                <div className={`space-y-1 transition-opacity ${d.muteOriginal ? 'opacity-30 pointer-events-none' : ''}`}>
                    <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-zinc-500 uppercase">Original</span>
                        <span className="text-zinc-200 tabular-nums">{d.originalVolume}%</span>
                    </div>
                    <input
                        type="range"
                        min={0}
                        max={100}
                        value={d.originalVolume}
                        onChange={(e) => updateNodeData(id, { originalVolume: Number(e.target.value), status: 'idle' })}
                        className="nodrag canvas-range w-full"
                    />
                </div>

                <div className={`space-y-1 transition-opacity ${!hasAudioInput ? 'opacity-40' : ''}`}>
                    <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-zinc-500 uppercase">Music</span>
                        <span className="text-zinc-200 tabular-nums">{d.musicVolume}%</span>
                    </div>
                    <input
                        type="range"
                        min={0}
                        max={100}
                        value={d.musicVolume}
                        onChange={(e) => updateNodeData(id, { musicVolume: Number(e.target.value), status: 'idle' })}
                        className="nodrag canvas-range w-full"
                    />
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                        type="button"
                        onClick={() => updateNodeData(id, { loopMusic: !d.loopMusic, status: 'idle' })}
                        className={`nodrag px-2 py-1 rounded border font-mono text-[10px] uppercase tracking-wider transition-colors ${
                            d.loopMusic
                                ? 'bg-white/[0.06] border-white/[0.15] text-zinc-100'
                                : 'border-white/[0.06] text-zinc-500 hover:text-zinc-300'
                        }`}
                    >
                        Loop: {d.loopMusic ? 'On' : 'Off'}
                    </button>
                    <button
                        type="button"
                        onClick={() => updateNodeData(id, { fadeOut: !d.fadeOut, status: 'idle' })}
                        className={`nodrag px-2 py-1 rounded border font-mono text-[10px] uppercase tracking-wider transition-colors ${
                            d.fadeOut
                                ? 'bg-white/[0.06] border-white/[0.15] text-zinc-100'
                                : 'border-white/[0.06] text-zinc-500 hover:text-zinc-300'
                        }`}
                    >
                        Fade: {d.fadeOut ? 'On' : 'Off'}
                    </button>
                </div>
            </div>
        </NodeShell>
    );
};
