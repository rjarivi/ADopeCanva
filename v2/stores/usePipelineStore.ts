import { create } from 'zustand';
import {
    addEdge,
    type Connection,
    type Edge,
    type EdgeChangeset,
    type Node,
    type NodeChangeset,
} from '@xyflow/react';
import dagre from '@dagrejs/dagre';
import {
    getNodeOutputSocketType,
    isSocketCompatible,
    SOCKET_META,
    type AudioMixNodeData,
    type ConvertNodeData,
    type ExportNodeData,
    type MediaArtifact,
    type MediaInputNodeData,
    type NodeKind,
    type PipelineNodeData,
    type VideoTrimNodeData,
} from '../types/pipeline';
import {
    computeHash,
    executeAudioMix,
    executeConvert,
    executeVideoTrim,
    probeMediaFile,
} from '../utils/pipelineEngine';

export type PipelineNode = Node<PipelineNodeData, NodeKind>;

interface GraphSnapshot {
    nodes: PipelineNode[];
    edges: Edge[];
}

interface PipelineState {
    nodes: PipelineNode[];
    edges: Edge[];
    artifacts: Record<string, MediaArtifact>;
    cache: Record<string, MediaArtifact>;
    isRunning: boolean;
    past: GraphSnapshot[];
    future: GraphSnapshot[];

    onNodesChange: (changes: NodeChangeset<PipelineNode>) => void;
    onEdgesChange: (changes: EdgeChangeset<Edge>) => void;
    onConnect: (connection: Connection) => void;
    isValidConnection: (connection: Connection | Edge) => boolean;

    addNode: (kind: NodeKind, position: { x: number; y: number }, connectFrom?: { nodeId: string; handleId?: string | null }) => string;
    updateNodeData: (nodeId: string, partial: Partial<PipelineNodeData>) => void;
    removeNode: (nodeId: string) => void;
    setMediaInputFile: (nodeId: string, file: File) => Promise<void>;

    runPipeline: (targetNodeId?: string) => Promise<void>;
    autoLayout: () => void;
    clearCanvas: () => void;
    loadStarterTemplate: () => void;
    undo: () => void;
    redo: () => void;
}

let nodeCounter = 100;
const nextId = (prefix: string) => `${prefix}_${++nodeCounter}_${Math.random().toString(36).slice(2, 5)}`;

export function createDefaultNodeData(kind: NodeKind): PipelineNodeData {
    switch (kind) {
        case 'mediaInput':
            return {
                kind: 'mediaInput',
                label: 'Media Source',
                status: 'idle',
                progress: 0,
            } satisfies MediaInputNodeData;
        case 'videoTrim':
            return {
                kind: 'videoTrim',
                label: 'Quick Video Trim',
                status: 'idle',
                progress: 0,
                startTime: 0,
                endTime: 10,
                duration: 10,
            } satisfies VideoTrimNodeData;
        case 'audioMix':
            return {
                kind: 'audioMix',
                label: 'Audio Swap & Mixer',
                status: 'idle',
                progress: 0,
                muteOriginal: false,
                originalVolume: 100,
                musicVolume: 70,
                loopMusic: true,
                fadeOut: true,
            } satisfies AudioMixNodeData;
        case 'convert':
            return {
                kind: 'convert',
                label: 'Format & Size Converter',
                status: 'idle',
                progress: 0,
                targetFormat: 'mp4',
                resolution: 'original',
                quality: 82,
            } satisfies ConvertNodeData;
        case 'export':
            return {
                kind: 'export',
                label: 'Final Export',
                status: 'idle',
                progress: 0,
                customFilename: '',
            } satisfies ExportNodeData;
    }
}

function createStarterGraph(): GraphSnapshot {
    const n1: PipelineNode = {
        id: 'starter_input',
        type: 'mediaInput',
        position: { x: 80, y: 150 },
        data: createDefaultNodeData('mediaInput'),
    };
    const n2: PipelineNode = {
        id: 'starter_export',
        type: 'export',
        position: { x: 460, y: 150 },
        data: createDefaultNodeData('export'),
    };
    const e1: Edge = {
        id: 'e_starter_1_2',
        source: 'starter_input',
        sourceHandle: 'out',
        target: 'starter_export',
        targetHandle: 'in',
        animated: true,
        style: { stroke: SOCKET_META.video.color, strokeWidth: 2 },
    };
    return { nodes: [n1, n2], edges: [e1] };
}

function wouldCreateCycle(edges: Edge[], source: string, target: string): boolean {
    if (source === target) return true;
    const adj = new Map<string, string[]>();
    for (const e of edges) {
        const list = adj.get(e.source) ?? [];
        list.push(e.target);
        adj.set(e.source, list);
    }
    const visited = new Set<string>();
    const stack = [target];
    while (stack.length > 0) {
        const curr = stack.pop()!;
        if (curr === source) return true;
        if (visited.has(curr)) continue;
        visited.add(curr);
        for (const nxt of adj.get(curr) ?? []) {
            stack.push(nxt);
        }
    }
    return false;
}

function getAncestorsAndSelf(edges: Edge[], targetId: string): Set<string> {
    const rev = new Map<string, string[]>();
    for (const e of edges) {
        const list = rev.get(e.target) ?? [];
        list.push(e.source);
        rev.set(e.target, list);
    }
    const result = new Set<string>();
    const stack = [targetId];
    while (stack.length > 0) {
        const curr = stack.pop()!;
        if (result.has(curr)) continue;
        result.add(curr);
        for (const prev of rev.get(curr) ?? []) {
            stack.push(prev);
        }
    }
    return result;
}

function topologicalSort(nodes: PipelineNode[], edges: Edge[], subset?: Set<string>): string[] {
    const activeIds = new Set(nodes.filter(n => !subset || subset.has(n.id)).map(n => n.id));
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();
    for (const id of activeIds) {
        inDegree.set(id, 0);
        adj.set(id, []);
    }
    for (const e of edges) {
        if (!activeIds.has(e.source) || !activeIds.has(e.target)) continue;
        adj.get(e.source)!.push(e.target);
        inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    }
    const queue: string[] = [];
    for (const [id, deg] of inDegree.entries()) {
        if (deg === 0) queue.push(id);
    }
    const order: string[] = [];
    while (queue.length > 0) {
        const curr = queue.shift()!;
        order.push(curr);
        for (const nxt of adj.get(curr) ?? []) {
            const d = (inDegree.get(nxt) ?? 1) - 1;
            inDegree.set(nxt, d);
            if (d === 0) queue.push(nxt);
        }
    }
    return order;
}

const starter = createStarterGraph();

export const usePipelineStore = create<PipelineState>((set, get) => ({
    nodes: starter.nodes,
    edges: starter.edges,
    artifacts: {},
    cache: {},
    isRunning: false,
    past: [],
    future: [],

    onNodesChange: (changes) => {
        set((state) => ({
            nodes: changes.applyTo(state.nodes),
        }));
    },

    onEdgesChange: (changes) => {
        set((state) => ({
            edges: changes.applyTo(state.edges),
        }));
    },

    isValidConnection: (connection) => {
        const { source, target, targetHandle } = connection;
        if (!source || !target) return false;
        const { nodes, edges } = get();
        if (wouldCreateCycle(edges, source, target)) return false;
        const srcNode = nodes.find(n => n.id === source);
        const tgtNode = nodes.find(n => n.id === target);
        if (!srcNode || !tgtNode) return false;

        const srcSocket = getNodeOutputSocketType(srcNode.data);
        return isSocketCompatible(srcSocket, tgtNode.data.kind, targetHandle);
    },

    onConnect: (connection) => {
        if (!get().isValidConnection(connection)) return;
        const { nodes, edges } = get();
        const srcNode = nodes.find(n => n.id === connection.source);
        const srcSocket = srcNode ? getNodeOutputSocketType(srcNode.data) : 'video';
        const stroke = SOCKET_META[srcSocket].color;

        // Replace existing edge on same targetHandle (single input per socket)
        const filteredEdges = edges.filter(
            e => !(e.target === connection.target && (e.targetHandle ?? null) === (connection.targetHandle ?? null))
        );

        const newEdge: Edge = {
            ...connection,
            id: `e_${connection.source}_${connection.target}_${connection.targetHandle ?? 'in'}`,
            animated: true,
            style: { stroke, strokeWidth: 2 },
        } as Edge;

        set({
            past: [...get().past.slice(-29), { nodes, edges }],
            future: [],
            edges: addEdge(newEdge, filteredEdges),
        });
    },

    addNode: (kind, position, connectFrom) => {
        const id = nextId(kind);
        const newNode: PipelineNode = {
            id,
            type: kind,
            position,
            data: createDefaultNodeData(kind),
        };
        const { nodes, edges } = get();
        let nextEdges = edges;

        if (connectFrom) {
            const srcNode = nodes.find(n => n.id === connectFrom.nodeId);
            if (srcNode) {
                const srcSocket = getNodeOutputSocketType(srcNode.data);
                const targetHandle =
                    kind === 'audioMix'
                        ? srcSocket === 'audio' ? 'audio' : 'video'
                        : kind === 'videoTrim'
                        ? 'video'
                        : 'in';

                if (isSocketCompatible(srcSocket, kind, targetHandle)) {
                    const edge: Edge = {
                        id: `e_${connectFrom.nodeId}_${id}_${targetHandle}`,
                        source: connectFrom.nodeId,
                        sourceHandle: connectFrom.handleId ?? 'out',
                        target: id,
                        targetHandle,
                        animated: true,
                        style: { stroke: SOCKET_META[srcSocket].color, strokeWidth: 2 },
                    };
                    nextEdges = [...edges, edge];
                }
            }
        }

        set({
            past: [...nodes.length ? [...get().past.slice(-29), { nodes, edges }] : get().past],
            future: [],
            nodes: [...nodes, newNode],
            edges: nextEdges,
        });
        return id;
    },

    updateNodeData: (nodeId, partial) => {
        set((state) => ({
            nodes: state.nodes.map((n) => {
                if (n.id !== nodeId) return n;
                const updated = { ...n.data, ...partial } as PipelineNodeData;
                return { ...n, data: updated };
            }),
        }));
    },

    removeNode: (nodeId) => {
        const { nodes, edges, artifacts, past } = get();
        const nextArtifacts = { ...artifacts };
        delete nextArtifacts[nodeId];
        set({
            past: [...past.slice(-29), { nodes, edges }],
            future: [],
            nodes: nodes.filter(n => n.id !== nodeId),
            edges: edges.filter(e => e.source !== nodeId && e.target !== nodeId),
            artifacts: nextArtifacts,
        });
    },

    setMediaInputFile: async (nodeId, file) => {
        get().updateNodeData(nodeId, { status: 'processing', progress: 25, error: undefined });
        try {
            const artifact = await probeMediaFile(file);
            const { nodes, edges, artifacts, cache } = get();

            // Prune outgoing edges that are incompatible with the newly loaded mediaType,
            // and recolor remaining compatible edges.
            const stroke = SOCKET_META[artifact.mediaType].color;
            const updatedEdges = edges
                .filter((e) => {
                    if (e.source !== nodeId) return true;
                    const tgt = nodes.find(n => n.id === e.target);
                    if (!tgt) return false;
                    return isSocketCompatible(artifact.mediaType, tgt.data.kind, e.targetHandle);
                })
                .map((e) =>
                    e.source === nodeId
                        ? { ...e, style: { ...e.style, stroke, strokeWidth: 2 } }
                        : e
                );

            // Sync duration to directly connected VideoTrimNode if applicable
            const directTrimTargets = new Set(
                updatedEdges.filter(e => e.source === nodeId).map(e => e.target)
            );

            // Clear stale downstream artifacts
            const nextArtifacts = { ...artifacts, [nodeId]: artifact };
            for (const n of nodes) {
                if (n.id !== nodeId && n.data.kind !== 'mediaInput') {
                    delete nextArtifacts[n.id];
                }
            }

            const updatedNodes = nodes.map((n) => {
                if (n.id === nodeId) {
                    return {
                        ...n,
                        data: {
                            ...n.data,
                            kind: 'mediaInput',
                            status: 'done',
                            progress: 100,
                            fileName: artifact.fileName,
                            mediaType: artifact.mediaType,
                            duration: artifact.duration,
                            width: artifact.width,
                            height: artifact.height,
                            size: artifact.size,
                            outputHash: artifact.hash,
                            error: undefined,
                        } as MediaInputNodeData,
                    };
                }
                if (directTrimTargets.has(n.id) && n.data.kind === 'videoTrim' && artifact.duration) {
                    return {
                        ...n,
                        data: {
                            ...n.data,
                            duration: artifact.duration,
                            startTime: 0,
                            endTime: Number(artifact.duration.toFixed(1)),
                            status: 'idle',
                            error: undefined,
                        } as VideoTrimNodeData,
                    };
                }
                if (n.data.kind !== 'mediaInput') {
                    return {
                        ...n,
                        data: { ...n.data, status: 'idle' as const, progress: 0, error: undefined } as PipelineNodeData,
                    };
                }
                return n;
            });

            set({
                nodes: updatedNodes,
                edges: updatedEdges,
                artifacts: nextArtifacts,
                cache: { ...cache, [artifact.hash]: artifact },
            });
        } catch (err) {
            get().updateNodeData(nodeId, {
                status: 'error',
                progress: 0,
                error: err instanceof Error ? err.message : 'Failed to read media file',
            });
        }
    },

    runPipeline: async (targetNodeId) => {
        if (get().isRunning) return;
        set({ isRunning: true });

        try {
            const { nodes, edges } = get();
            const subset = targetNodeId ? getAncestorsAndSelf(edges, targetNodeId) : undefined;
            const order = topologicalSort(nodes, edges, subset);

            // Mark queued
            for (const id of order) {
                const node = get().nodes.find(n => n.id === id);
                if (node && node.data.kind !== 'mediaInput') {
                    get().updateNodeData(id, { status: 'queued', progress: 0, error: undefined, cachedHit: false });
                }
            }

            for (const id of order) {
                const node = get().nodes.find(n => n.id === id);
                if (!node) continue;
                const data = node.data;

                if (data.kind === 'mediaInput') {
                    const art = get().artifacts[id];
                    if (!art) {
                        get().updateNodeData(id, { status: 'error', error: 'Add a media file first' });
                        break;
                    }
                    continue;
                }

                // Gather incoming edges
                const incoming = get().edges.filter(e => e.target === id);
                const getInputArtifact = (handleId?: string): MediaArtifact | undefined => {
                    const edge = handleId
                        ? incoming.find(e => e.targetHandle === handleId)
                        : incoming[0];
                    if (!edge) return undefined;
                    return get().artifacts[edge.source];
                };

                if (data.kind === 'videoTrim') {
                    const inArt = getInputArtifact('video') ?? getInputArtifact();
                    if (!inArt) {
                        get().updateNodeData(id, { status: 'error', error: 'Connect a video source' });
                        continue;
                    }
                    if (!isSocketCompatible(inArt.mediaType, 'videoTrim', 'video')) {
                        get().updateNodeData(id, {
                            status: 'error',
                            error: `Incompatible input: expected video, got ${inArt.mediaType}`,
                        });
                        continue;
                    }
                    const reqHash = computeHash(['trim', inArt.hash, data.startTime, data.endTime]);
                    const cached = get().cache[reqHash];
                    if (cached) {
                        set((s) => ({ artifacts: { ...s.artifacts, [id]: cached } }));
                        get().updateNodeData(id, { status: 'done', progress: 100, outputHash: reqHash, cachedHit: true });
                        continue;
                    }
                    get().updateNodeData(id, { status: 'processing', progress: 5 });
                    try {
                        const out = await executeVideoTrim(inArt, data, (pct) => {
                            get().updateNodeData(id, { progress: pct });
                        });
                        set((s) => ({
                            artifacts: { ...s.artifacts, [id]: out },
                            cache: { ...s.cache, [reqHash]: out },
                        }));
                        get().updateNodeData(id, { status: 'done', progress: 100, outputHash: reqHash, cachedHit: false });
                    } catch (err) {
                        get().updateNodeData(id, {
                            status: 'error',
                            progress: 0,
                            error: err instanceof Error ? err.message : 'Trim failed',
                        });
                    }
                } else if (data.kind === 'audioMix') {
                    const vArt = getInputArtifact('video');
                    const aArt = getInputArtifact('audio');
                    if (!vArt) {
                        get().updateNodeData(id, { status: 'error', error: 'Connect a primary video input' });
                        continue;
                    }
                    if (!isSocketCompatible(vArt.mediaType, 'audioMix', 'video')) {
                        get().updateNodeData(id, {
                            status: 'error',
                            error: `Incompatible primary input: expected video, got ${vArt.mediaType}`,
                        });
                        continue;
                    }
                    if (aArt && !isSocketCompatible(aArt.mediaType, 'audioMix', 'audio')) {
                        get().updateNodeData(id, {
                            status: 'error',
                            error: `Incompatible audio input: expected audio, got ${aArt.mediaType}`,
                        });
                        continue;
                    }
                    const reqHash = computeHash([
                        'audioMix',
                        vArt.hash,
                        aArt?.hash ?? 'none',
                        data.muteOriginal,
                        data.originalVolume,
                        data.musicVolume,
                        data.loopMusic,
                        data.fadeOut,
                    ]);
                    const cached = get().cache[reqHash];
                    if (cached) {
                        set((s) => ({ artifacts: { ...s.artifacts, [id]: cached } }));
                        get().updateNodeData(id, { status: 'done', progress: 100, outputHash: reqHash, cachedHit: true });
                        continue;
                    }
                    get().updateNodeData(id, { status: 'processing', progress: 5 });
                    try {
                        const out = await executeAudioMix(vArt, aArt, data, (pct) => {
                            get().updateNodeData(id, { progress: pct });
                        });
                        set((s) => ({
                            artifacts: { ...s.artifacts, [id]: out },
                            cache: { ...s.cache, [reqHash]: out },
                        }));
                        get().updateNodeData(id, { status: 'done', progress: 100, outputHash: reqHash, cachedHit: false });
                    } catch (err) {
                        get().updateNodeData(id, {
                            status: 'error',
                            progress: 0,
                            error: err instanceof Error ? err.message : 'Audio mix failed',
                        });
                    }
                } else if (data.kind === 'convert') {
                    const inArt = getInputArtifact('in') ?? getInputArtifact();
                    if (!inArt) {
                        get().updateNodeData(id, { status: 'error', error: 'Connect a video or image input' });
                        continue;
                    }
                    if (!isSocketCompatible(inArt.mediaType, 'convert', 'in')) {
                        get().updateNodeData(id, {
                            status: 'error',
                            error: `Incompatible input: expected video or image, got ${inArt.mediaType}`,
                        });
                        continue;
                    }
                    const reqHash = computeHash(['convert', inArt.hash, data.targetFormat, data.resolution, data.quality]);
                    const cached = get().cache[reqHash];
                    if (cached) {
                        set((s) => ({ artifacts: { ...s.artifacts, [id]: cached } }));
                        get().updateNodeData(id, { status: 'done', progress: 100, outputHash: reqHash, cachedHit: true });
                        continue;
                    }
                    get().updateNodeData(id, { status: 'processing', progress: 5 });
                    try {
                        const out = await executeConvert(inArt, data, (pct) => {
                            get().updateNodeData(id, { progress: pct });
                        });
                        set((s) => ({
                            artifacts: { ...s.artifacts, [id]: out },
                            cache: { ...s.cache, [reqHash]: out },
                        }));
                        get().updateNodeData(id, { status: 'done', progress: 100, outputHash: reqHash, cachedHit: false });
                    } catch (err) {
                        get().updateNodeData(id, {
                            status: 'error',
                            progress: 0,
                            error: err instanceof Error ? err.message : 'Conversion failed',
                        });
                    }
                } else if (data.kind === 'export') {
                    const edge = incoming.find(e => e.targetHandle === 'in') ?? incoming[0];
                    const upstreamNode = edge ? get().nodes.find(n => n.id === edge.source) : undefined;
                    const inArt = edge ? get().artifacts[edge.source] : undefined;
                    if (!inArt || inArt.size === 0 || upstreamNode?.data.status === 'error') {
                        get().updateNodeData(id, {
                            status: 'error',
                            error: upstreamNode?.data.status === 'error'
                                ? 'Upstream node failed'
                                : 'Connect a valid upstream node',
                        });
                        continue;
                    }
                    set((s) => ({ artifacts: { ...s.artifacts, [id]: inArt } }));
                    get().updateNodeData(id, {
                        status: 'done',
                        progress: 100,
                        outputHash: inArt.hash,
                        customFilename: data.customFilename || inArt.fileName,
                    });
                }
            }
        } finally {
            set({ isRunning: false });
        }
    },

    autoLayout: () => {
        const { nodes, edges, past } = get();
        if (nodes.length === 0) return;

        const g = new dagre.graphlib.Graph();
        g.setDefaultEdgeLabel(() => ({}));
        g.setGraph({ rankdir: 'LR', nodesep: 64, ranksep: 110, marginx: 40, marginy: 40 });

        for (const n of nodes) {
            const w = n.measured?.width ?? 300;
            const h = n.measured?.height ?? 240;
            g.setNode(n.id, { width: w, height: h });
        }
        for (const e of edges) {
            g.setEdge(e.source, e.target);
        }
        dagre.layout(g);

        const laidOut = nodes.map((n) => {
            const pos = g.node(n.id);
            const w = n.measured?.width ?? 300;
            const h = n.measured?.height ?? 240;
            return {
                ...n,
                position: {
                    x: Math.round(pos.x - w / 2),
                    y: Math.round(pos.y - h / 2),
                },
            };
        });

        set({
            past: [...past.slice(-29), { nodes, edges }],
            future: [],
            nodes: laidOut,
        });
    },

    clearCanvas: () => {
        const { nodes, edges, past, cache } = get();
        Object.values(cache).forEach((art) => {
            try { URL.revokeObjectURL(art.url); } catch {}
        });
        set({
            past: [...past.slice(-29), { nodes, edges }],
            future: [],
            nodes: [],
            edges: [],
            artifacts: {},
            cache: {},
        });
    },

    loadStarterTemplate: () => {
        const { nodes, edges, past } = get();
        const s = createStarterGraph();
        set({
            past: [...past.slice(-29), { nodes, edges }],
            future: [],
            nodes: s.nodes,
            edges: s.edges,
            artifacts: {},
        });
    },

    undo: () => {
        const { past, future, nodes, edges } = get();
        if (past.length === 0) return;
        const prev = past[past.length - 1];
        set({
            past: past.slice(0, -1),
            future: [{ nodes, edges }, ...future.slice(0, 29)],
            nodes: prev.nodes,
            edges: prev.edges,
        });
    },

    redo: () => {
        const { past, future, nodes, edges } = get();
        if (future.length === 0) return;
        const next = future[0];
        set({
            past: [...past.slice(-29), { nodes, edges }],
            future: future.slice(1),
            nodes: next.nodes,
            edges: next.edges,
        });
    },
}));
