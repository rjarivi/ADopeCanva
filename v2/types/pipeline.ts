export type SocketType = 'video' | 'audio' | 'image';

export const SOCKET_META: Record<SocketType, { label: string; color: string; bgClass: string; borderClass: string; textClass: string }> = {
    video: {
        label: 'Video Stream',
        color: '#38BDF8',
        bgClass: 'bg-sky-400/15',
        borderClass: 'border-sky-400/40',
        textClass: 'text-sky-400',
    },
    audio: {
        label: 'Audio Track',
        color: '#34D399',
        bgClass: 'bg-emerald-400/15',
        borderClass: 'border-emerald-400/40',
        textClass: 'text-emerald-400',
    },
    image: {
        label: 'Image / Frame',
        color: '#FBBF24',
        bgClass: 'bg-amber-400/15',
        borderClass: 'border-amber-400/40',
        textClass: 'text-amber-400',
    },
};

export type NodeStatus = 'idle' | 'queued' | 'processing' | 'done' | 'error';

export type NodeKind = 'mediaInput' | 'videoTrim' | 'audioMix' | 'convert' | 'export';

export interface MediaArtifact {
    blob: Blob;
    url: string;
    mimeType: string;
    fileName: string;
    size: number;
    mediaType: SocketType;
    duration?: number;
    width?: number;
    height?: number;
    hash: string;
}

export interface BaseNodeData extends Record<string, unknown> {
    label: string;
    status: NodeStatus;
    progress: number;
    error?: string;
    outputHash?: string;
    cachedHit?: boolean;
}

export interface MediaInputNodeData extends BaseNodeData {
    kind: 'mediaInput';
    fileName?: string;
    mediaType?: SocketType;
    duration?: number;
    width?: number;
    height?: number;
    size?: number;
}

export interface VideoTrimNodeData extends BaseNodeData {
    kind: 'videoTrim';
    startTime: number;
    endTime: number;
    duration: number;
}

export interface AudioMixNodeData extends BaseNodeData {
    kind: 'audioMix';
    muteOriginal: boolean;
    originalVolume: number; // 0 - 100
    musicVolume: number;    // 0 - 100
    loopMusic: boolean;
    fadeOut: boolean;
}

export type ConvertFormat = 'mp4' | 'webm' | 'gif' | 'mp3' | 'webp';
export type ConvertResolution = 'original' | '1080p' | '720p' | '480p';

export interface ConvertNodeData extends BaseNodeData {
    kind: 'convert';
    targetFormat: ConvertFormat;
    resolution: ConvertResolution;
    quality: number; // 1 - 100 (mapped to CRF / quality)
}

export interface ExportNodeData extends BaseNodeData {
    kind: 'export';
    customFilename: string;
}

export type PipelineNodeData =
    | MediaInputNodeData
    | VideoTrimNodeData
    | AudioMixNodeData
    | ConvertNodeData
    | ExportNodeData;

export interface PortSpec {
    id: string;
    label: string;
    accepts: SocketType[];
}

export interface NodeCatalogEntry {
    kind: NodeKind;
    title: string;
    subtitle: string;
    category: 'Source' | 'Edit' | 'Audio' | 'Convert' | 'Output';
    inputs: PortSpec[];
    outputs: { id: string; label: string; type: SocketType | 'dynamic' }[];
}

export const NODE_CATALOG: Record<NodeKind, NodeCatalogEntry> = {
    mediaInput: {
        kind: 'mediaInput',
        title: 'Media Source',
        subtitle: 'Add video, audio, or image once',
        category: 'Source',
        inputs: [],
        outputs: [{ id: 'out', label: 'Media', type: 'dynamic' }],
    },
    videoTrim: {
        kind: 'videoTrim',
        title: 'Quick Video Trim',
        subtitle: 'Frame-accurate In / Out scrubber',
        category: 'Edit',
        inputs: [{ id: 'video', label: 'Video', accepts: ['video'] }],
        outputs: [{ id: 'out', label: 'Trimmed Video', type: 'video' }],
    },
    audioMix: {
        kind: 'audioMix',
        title: 'Audio Swap & Mixer',
        subtitle: 'Mute, swap, or mix background music',
        category: 'Audio',
        inputs: [
            { id: 'video', label: 'Video', accepts: ['video'] },
            { id: 'audio', label: 'Music / Audio', accepts: ['audio'] },
        ],
        outputs: [{ id: 'out', label: 'Merged Video', type: 'video' }],
    },
    convert: {
        kind: 'convert',
        title: 'Format & Size Converter',
        subtitle: 'MP4, WebM, GIF, MP3, WebP & scale',
        category: 'Convert',
        inputs: [{ id: 'in', label: 'Media', accepts: ['video', 'image'] }],
        outputs: [{ id: 'out', label: 'Converted', type: 'dynamic' }],
    },
    export: {
        kind: 'export',
        title: 'Final Export',
        subtitle: 'Preview & download output',
        category: 'Output',
        inputs: [{ id: 'in', label: 'Media', accepts: ['video', 'audio', 'image'] }],
        outputs: [],
    },
};

export function getNodeOutputSocketType(data: PipelineNodeData): SocketType {
    switch (data.kind) {
        case 'mediaInput':
            return data.mediaType ?? 'video';
        case 'videoTrim':
        case 'audioMix':
            return 'video';
        case 'convert':
            if (data.targetFormat === 'mp3') return 'audio';
            if (data.targetFormat === 'webp' || data.targetFormat === 'gif') return 'image';
            return 'video';
        case 'export':
            return 'video';
    }
}

export function getNodeInputAccepts(kind: NodeKind, handleId?: string | null): SocketType[] {
    const spec = NODE_CATALOG[kind];
    if (!spec || spec.inputs.length === 0) return [];
    if (handleId) {
        const port = spec.inputs.find(p => p.id === handleId);
        if (port) return port.accepts;
    }
    return spec.inputs[0].accepts;
}

export function isSocketCompatible(sourceType: SocketType, targetKind: NodeKind, targetHandleId?: string | null): boolean {
    const accepts = getNodeInputAccepts(targetKind, targetHandleId);
    return accepts.includes(sourceType);
}
