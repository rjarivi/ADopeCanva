import React, { useEffect, useRef, useState } from 'react';
import type { NodeProps } from '@xyflow/react';
import { Scissors, Play, Pause } from 'lucide-react';
import { NodeShell } from '../NodeShell';
import { SOCKET_META, type VideoTrimNodeData } from '../../../types/pipeline';
import { usePipelineStore, type PipelineNode } from '../../../stores/usePipelineStore';
import { formatTimecode } from '../../../utils/pipelineEngine';

export const VideoTrimNode: React.FC<NodeProps<PipelineNode>> = ({ id, data, selected }) => {
    const d = data as VideoTrimNodeData;
    const updateNodeData = usePipelineStore(s => s.updateNodeData);
    const edges = usePipelineStore(s => s.edges);
    const artifacts = usePipelineStore(s => s.artifacts);

    const incomingEdge = edges.find(e => e.target === id);
    const upstreamArtifact = incomingEdge ? artifacts[incomingEdge.source] : undefined;
    const ownArtifact = artifacts[id];
    const previewUrl = upstreamArtifact?.mediaType === 'video' ? upstreamArtifact.url : ownArtifact?.url;

    const totalDuration = upstreamArtifact?.duration || d.duration || 10;
    const start = Math.max(0, Math.min(d.startTime, totalDuration - 0.2));
    const end = Math.max(start + 0.2, Math.min(d.endTime || totalDuration, totalDuration));

    const videoRef = useRef<HTMLVideoElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const [playing, setPlaying] = useState(false);
    const [playhead, setPlayhead] = useState(start);
    const [dragging, setDragging] = useState<'start' | 'end' | null>(null);

    useEffect(() => {
        if (upstreamArtifact?.duration && Math.abs(upstreamArtifact.duration - d.duration) > 0.1) {
            updateNodeData(id, {
                duration: upstreamArtifact.duration,
                startTime: 0,
                endTime: Number(upstreamArtifact.duration.toFixed(1)),
            });
        }
    }, [upstreamArtifact?.duration, d.duration, id, updateNodeData]);

    useEffect(() => {
        const v = videoRef.current;
        if (!v) return;
        const onTime = () => {
            setPlayhead(v.currentTime);
            if (v.currentTime >= end) {
                v.pause();
                v.currentTime = start;
                setPlaying(false);
            }
        };
        v.addEventListener('timeupdate', onTime);
        return () => v.removeEventListener('timeupdate', onTime);
    }, [start, end]);

    useEffect(() => {
        if (!dragging) return;
        const onMove = (e: PointerEvent) => {
            const rect = trackRef.current?.getBoundingClientRect();
            if (!rect || rect.width <= 0) return;
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const t = Number((ratio * totalDuration).toFixed(1));
            if (dragging === 'start') {
                const clamped = Math.min(t, end - 0.2);
                updateNodeData(id, { startTime: Math.max(0, clamped), status: 'idle' });
                if (videoRef.current) videoRef.current.currentTime = Math.max(0, clamped);
            } else {
                const clamped = Math.max(t, start + 0.2);
                updateNodeData(id, { endTime: Math.min(totalDuration, clamped), status: 'idle' });
                if (videoRef.current) videoRef.current.currentTime = Math.min(totalDuration, clamped);
            }
        };
        const onUp = () => setDragging(null);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [dragging, totalDuration, start, end, id, updateNodeData]);

    const togglePlay = () => {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) {
            if (v.currentTime < start || v.currentTime >= end) {
                v.currentTime = start;
            }
            v.play().then(() => setPlaying(true)).catch(() => {});
        } else {
            v.pause();
            setPlaying(false);
        }
    };

    const startPct = (start / totalDuration) * 100;
    const endPct = (end / totalDuration) * 100;
    const headPct = Math.max(0, Math.min(100, (playhead / totalDuration) * 100));

    return (
        <NodeShell
            nodeId={id}
            categoryTag="EDIT"
            tagColor={SOCKET_META.video.color}
            title={d.label || 'Quick Video Trim'}
            icon={Scissors}
            status={d.status}
            progress={d.progress}
            error={d.error}
            cachedHit={d.cachedHit}
            selected={selected}
            canRunToHere
            inputs={[{ id: 'video', label: 'VIDEO', socketType: 'video' }]}
            outputs={[{ id: 'out', label: 'CLIP', socketType: 'video' }]}
            footerLeft={`${formatTimecode(end - start)} CLIP`}
            widthClass="w-[300px]"
        >
            {/* Preview Frame */}
            <div className="relative rounded overflow-hidden bg-[#0A0A0C] border border-white/[0.07] h-28 flex items-center justify-center">
                {previewUrl ? (
                    <>
                        <video
                            ref={videoRef}
                            src={previewUrl}
                            className="w-full h-full object-contain bg-black"
                            muted
                            playsInline
                            onEnded={() => setPlaying(false)}
                        />
                        <button
                            type="button"
                            onClick={togglePlay}
                            className="nodrag absolute bottom-2 left-2 w-6 h-6 rounded bg-zinc-900/90 border border-white/15 text-white flex items-center justify-center hover:bg-white hover:text-zinc-950 transition-colors"
                            aria-label={playing ? 'Pause preview' : 'Play trimmed range'}
                        >
                            {playing ? <Pause size={10} /> : <Play size={10} fill="currentColor" />}
                        </button>
                    </>
                ) : (
                    <span className="font-mono text-[10px] text-zinc-600 uppercase tracking-wider">
                        LINK VIDEO INPUT
                    </span>
                )}
            </div>

            {/* Scrubber */}
            <div className="space-y-2">
                <div
                    ref={trackRef}
                    className="nodrag relative h-6 rounded bg-[#0A0A0C] border border-white/[0.07] cursor-pointer overflow-hidden"
                    onClick={(e) => {
                        if (dragging) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        const t = ratio * totalDuration;
                        setPlayhead(t);
                        if (videoRef.current) videoRef.current.currentTime = t;
                    }}
                >
                    <div
                        className="absolute top-0 bottom-0 bg-sky-400/15 border-y border-sky-400/40"
                        style={{ left: `${startPct}%`, width: `${Math.max(1, endPct - startPct)}%` }}
                    />
                    <div
                        className="absolute top-0 bottom-0 w-px bg-white/80 pointer-events-none"
                        style={{ left: `${headPct}%` }}
                    />
                    <div
                        onPointerDown={(e) => {
                            e.stopPropagation();
                            setDragging('start');
                        }}
                        style={{ left: `calc(${startPct}% - 4px)` }}
                        className="absolute top-0.5 bottom-0.5 w-2 rounded-sm bg-sky-400 cursor-ew-resize"
                    />
                    <div
                        onPointerDown={(e) => {
                            e.stopPropagation();
                            setDragging('end');
                        }}
                        style={{ left: `calc(${endPct}% - 4px)` }}
                        className="absolute top-0.5 bottom-0.5 w-2 rounded-sm bg-sky-400 cursor-ew-resize"
                    />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex items-center justify-between px-2 py-1 rounded bg-[#0A0A0C] border border-white/[0.07]">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">IN</span>
                        <input
                            type="number"
                            step="0.1"
                            min={0}
                            max={Number((end - 0.1).toFixed(1))}
                            value={start}
                            onChange={(e) => {
                                const v = Math.max(0, Math.min(Number(e.target.value) || 0, end - 0.2));
                                updateNodeData(id, { startTime: v, status: 'idle' });
                            }}
                            className="nodrag w-14 bg-transparent text-right font-mono text-[10px] text-zinc-200 focus:outline-none tabular-nums"
                        />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1 rounded bg-[#0A0A0C] border border-white/[0.07]">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">OUT</span>
                        <input
                            type="number"
                            step="0.1"
                            min={Number((start + 0.1).toFixed(1))}
                            max={Number(totalDuration.toFixed(1))}
                            value={end}
                            onChange={(e) => {
                                const v = Math.min(totalDuration, Math.max(Number(e.target.value) || 0, start + 0.2));
                                updateNodeData(id, { endTime: v, status: 'idle' });
                            }}
                            className="nodrag w-14 bg-transparent text-right font-mono text-[10px] text-zinc-200 focus:outline-none tabular-nums"
                        />
                    </label>
                </div>
            </div>
        </NodeShell>
    );
};
