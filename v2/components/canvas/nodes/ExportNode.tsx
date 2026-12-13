import React from 'react';
import type { NodeProps } from '@xyflow/react';
import { Download, PackageCheck } from 'lucide-react';
import { NodeShell } from '../NodeShell';
import { SOCKET_META, type ExportNodeData } from '../../../types/pipeline';
import { usePipelineStore, type PipelineNode } from '../../../stores/usePipelineStore';
import { formatBytes, formatTimecode } from '../../../utils/pipelineEngine';

function triggerDownload(url: string, fileName: string) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

export const ExportNode: React.FC<NodeProps<PipelineNode>> = ({ id, data, selected }) => {
    const d = data as ExportNodeData;
    const updateNodeData = usePipelineStore(s => s.updateNodeData);
    const nodes = usePipelineStore(s => s.nodes);
    const edges = usePipelineStore(s => s.edges);
    const artifacts = usePipelineStore(s => s.artifacts);

    const incomingEdge = edges.find(e => e.target === id);
    const upstreamArtifact = incomingEdge ? artifacts[incomingEdge.source] : undefined;
    const artifact = artifacts[id] ?? upstreamArtifact;

    const inputSocketType = artifact?.mediaType ?? 'video';

    const readyExports = nodes
        .filter(n => n.data.kind === 'export')
        .map(n => {
            const inc = edges.find(e => e.target === n.id);
            const art = artifacts[n.id] ?? (inc ? artifacts[inc.source] : undefined);
            const expData = n.data as ExportNodeData;
            return art && art.size > 0 ? { art, filename: expData.customFilename || art.fileName } : null;
        })
        .filter((x): x is { art: NonNullable<typeof artifact>; filename: string } => x !== null);

    const effectiveName = d.customFilename || artifact?.fileName || 'output.mp4';
    const ext = effectiveName.split('.').pop()?.toUpperCase() || 'OUT';

    const handleDownload = () => {
        if (!artifact || artifact.size === 0) return;
        triggerDownload(artifact.url, effectiveName);
    };

    const handleBatchExport = () => {
        readyExports.forEach((item, idx) => {
            setTimeout(() => {
                triggerDownload(item.art.url, item.filename);
            }, idx * 200);
        });
    };

    return (
        <NodeShell
            nodeId={id}
            categoryTag="OUTPUT"
            tagColor={SOCKET_META[inputSocketType].color}
            title={d.label || 'Final Export'}
            icon={Download}
            status={d.status}
            progress={d.progress}
            error={d.error}
            selected={selected}
            canRunToHere
            inputs={[{ id: 'in', label: 'MEDIA', socketType: inputSocketType }]}
            footerLeft={artifact ? `${formatBytes(artifact.size)} · ${ext}` : 'AWAITING RUN'}
            widthClass="w-[292px]"
        >
            {/* Preview Frame */}
            <div className="rounded overflow-hidden bg-[#0A0A0C] border border-white/[0.07]">
                {artifact && artifact.size > 0 ? (
                    artifact.mediaType === 'video' ? (
                        <video src={artifact.url} controls playsInline className="nodrag w-full h-32 object-contain bg-black" />
                    ) : artifact.mediaType === 'audio' ? (
                        <div className="p-2.5">
                            <audio src={artifact.url} controls className="nodrag w-full h-8" />
                        </div>
                    ) : (
                        <img src={artifact.url} alt={effectiveName} className="w-full h-32 object-contain bg-checkerboard" />
                    )
                ) : (
                    <div className="h-24 flex items-center justify-center font-mono text-[10px] text-zinc-600 uppercase tracking-wider px-4 text-center">
                        RUN PIPELINE TO RENDER
                    </div>
                )}
            </div>

            {/* Metadata Table (like reference AUDIO_OUTPUT) */}
            {artifact && artifact.size > 0 && (
                <div className="px-2.5 py-2 rounded bg-[#0A0A0C] border border-white/[0.06] space-y-1 font-mono text-[10px]">
                    <div className="flex justify-between text-zinc-500">
                        <span>SIZE</span>
                        <span className="text-zinc-200 tabular-nums">{formatBytes(artifact.size)}</span>
                    </div>
                    {artifact.duration !== undefined && (
                        <div className="flex justify-between text-zinc-500">
                            <span>DURATION</span>
                            <span className="text-zinc-200 tabular-nums">{formatTimecode(artifact.duration)}</span>
                        </div>
                    )}
                    {artifact.width && artifact.height && (
                        <div className="flex justify-between text-zinc-500">
                            <span>RESOLUTION</span>
                            <span className="text-zinc-200 tabular-nums">{artifact.width}×{artifact.height}</span>
                        </div>
                    )}
                </div>
            )}

            {/* Filename input */}
            <input
                type="text"
                value={d.customFilename}
                placeholder={artifact?.fileName || 'final-output.mp4'}
                onChange={(e) => updateNodeData(id, { customFilename: e.target.value })}
                className="nodrag w-full px-2.5 py-1.5 rounded bg-[#0A0A0C] border border-white/[0.07] font-mono text-[10px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-white/30"
            />

            {/* Actions */}
            <div className="flex flex-col gap-1.5">
                <button
                    type="button"
                    disabled={!artifact || artifact.size === 0}
                    onClick={handleDownload}
                    className="nodrag w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-zinc-100 hover:bg-white disabled:bg-white/[0.05] disabled:text-zinc-600 text-zinc-950 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors"
                >
                    <Download size={11} aria-hidden="true" />
                    Export File
                </button>

                {readyExports.length > 1 && (
                    <button
                        type="button"
                        onClick={handleBatchExport}
                        className="nodrag w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded border border-white/[0.08] hover:bg-white/[0.05] text-zinc-300 font-mono text-[10px] uppercase tracking-wider transition-colors"
                    >
                        <PackageCheck size={11} className="text-emerald-400" aria-hidden="true" />
                        Batch Export ({readyExports.length})
                    </button>
                )}
            </div>
        </NodeShell>
    );
};
