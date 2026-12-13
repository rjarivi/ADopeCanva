import React, { useRef, useState } from 'react';
import type { NodeProps } from '@xyflow/react';
import { Film, Music, Image as ImageIcon, Plus, Replace } from 'lucide-react';
import { NodeShell } from '../NodeShell';
import { SOCKET_META, type MediaInputNodeData } from '../../../types/pipeline';
import { usePipelineStore, type PipelineNode } from '../../../stores/usePipelineStore';
import { formatBytes, formatTimecode } from '../../../utils/pipelineEngine';

export const MediaInputNode: React.FC<NodeProps<PipelineNode>> = ({ id, data, selected }) => {
    const d = data as MediaInputNodeData;
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [dragOver, setDragOver] = useState(false);

    const setMediaInputFile = usePipelineStore(s => s.setMediaInputFile);
    const artifact = usePipelineStore(s => s.artifacts[id]);

    const socketType = d.mediaType ?? 'video';
    const meta = SOCKET_META[socketType];

    const Icon = socketType === 'audio' ? Music : socketType === 'image' ? ImageIcon : Film;

    const handleFiles = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        setMediaInputFile(id, files[0]);
    };

    const footerMeta = artifact
        ? `${formatBytes(artifact.size)}${artifact.duration !== undefined ? ` · ${formatTimecode(artifact.duration)}` : artifact.width ? ` · ${artifact.width}×${artifact.height}` : ''}`
        : 'NO FILE';

    return (
        <NodeShell
            nodeId={id}
            categoryTag="INPUT"
            tagColor={meta.color}
            title={d.label || 'Media Source'}
            icon={Icon}
            status={d.status}
            progress={d.progress}
            error={d.error}
            selected={selected}
            outputs={[{ id: 'out', label: socketType.toUpperCase(), socketType }]}
            footerLeft={footerMeta}
            widthClass="w-[280px]"
        >
            <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*,image/*,.mp4,.webm,.mov,.mp3,.wav,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
            />

            {!artifact ? (
                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOver(false);
                        handleFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`nodrag cursor-pointer rounded border border-dashed p-4 flex flex-col items-center justify-center text-center gap-2 transition-colors ${
                        dragOver
                            ? 'border-white/50 bg-white/[0.06]'
                            : 'border-white/[0.12] bg-[#0A0A0C] hover:border-white/[0.25]'
                    }`}
                >
                    <Plus size={16} className="text-zinc-400" aria-hidden="true" />
                    <div>
                        <p className="font-mono text-[11px] font-medium text-zinc-200 uppercase tracking-wider">
                            Add Media
                        </p>
                        <p className="font-mono text-[9px] text-zinc-500 mt-1">
                            MP4 · WEBM · MP3 · WAV · PNG · JPG
                        </p>
                    </div>
                </div>
            ) : (
                <div className="space-y-2">
                    <div className="relative rounded overflow-hidden bg-[#0A0A0C] border border-white/[0.07]">
                        {artifact.mediaType === 'video' && (
                            <video
                                src={artifact.url}
                                className="nodrag w-full h-28 object-cover bg-black"
                                controls
                                muted
                                playsInline
                            />
                        )}
                        {artifact.mediaType === 'audio' && (
                            <div className="p-2.5 space-y-2">
                                <div className="w-full h-7 rounded bg-white/[0.02] border border-white/[0.05] flex items-center justify-center gap-1 px-2">
                                    {[35, 65, 90, 50, 80, 40, 95, 60, 45, 75, 55, 85, 40, 70].map((h, i) => (
                                        <span
                                            key={i}
                                            className="w-0.5 rounded-full bg-emerald-400/70"
                                            style={{ height: `${h}%` }}
                                        />
                                    ))}
                                </div>
                                <audio src={artifact.url} controls className="nodrag w-full h-7" />
                            </div>
                        )}
                        {artifact.mediaType === 'image' && (
                            <img
                                src={artifact.url}
                                alt={artifact.fileName}
                                className="w-full h-28 object-contain bg-checkerboard"
                            />
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#0A0A0C] border border-white/[0.06]">
                        <span className="font-mono text-[10px] text-zinc-300 truncate" title={artifact.fileName}>
                            {artifact.fileName}
                        </span>
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="nodrag inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 hover:text-white shrink-0 transition-colors"
                        >
                            <Replace size={10} aria-hidden="true" />
                            SWAP
                        </button>
                    </div>
                </div>
            )}
        </NodeShell>
    );
};
