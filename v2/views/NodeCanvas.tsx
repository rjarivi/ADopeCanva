import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ReactFlow,
    ReactFlowProvider,
    Background,
    BackgroundVariant,
    useReactFlow,
    type OnConnectEnd,
    type OnConnectStart,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Play, Loader2 } from 'lucide-react';
import { usePipelineStore } from '../stores/usePipelineStore';
import { getNodeOutputSocketType, type NodeKind, type SocketType } from '../types/pipeline';
import { MediaInputNode } from '../components/canvas/nodes/MediaInputNode';
import { VideoTrimNode } from '../components/canvas/nodes/VideoTrimNode';
import { AudioMixNode } from '../components/canvas/nodes/AudioMixNode';
import { ConvertNode } from '../components/canvas/nodes/ConvertNode';
import { ExportNode } from '../components/canvas/nodes/ExportNode';
import { QuickAddMenu } from '../components/canvas/QuickAddMenu';
import { FloatingDock } from '../components/canvas/FloatingDock';
import { ElementsSidebar } from '../components/canvas/ElementsSidebar';

const nodeTypes = {
    mediaInput: MediaInputNode,
    videoTrim: VideoTrimNode,
    audioMix: AudioMixNode,
    convert: ConvertNode,
    export: ExportNode,
};

const CanvasInner: React.FC = () => {
    const nodes = usePipelineStore(s => s.nodes);
    const edges = usePipelineStore(s => s.edges);
    const onNodesChange = usePipelineStore(s => s.onNodesChange);
    const onEdgesChange = usePipelineStore(s => s.onEdgesChange);
    const onConnect = usePipelineStore(s => s.onConnect);
    const isValidConnection = usePipelineStore(s => s.isValidConnection);
    const addNode = usePipelineStore(s => s.addNode);
    const setMediaInputFile = usePipelineStore(s => s.setMediaInputFile);
    const runPipeline = usePipelineStore(s => s.runPipeline);
    const isRunning = usePipelineStore(s => s.isRunning);
    const undo = usePipelineStore(s => s.undo);
    const redo = usePipelineStore(s => s.redo);

    const { screenToFlowPosition } = useReactFlow();
    const [sidebarOpen, setSidebarOpen] = useState(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 768 : true
    );
    const [panMode, setPanMode] = useState(false);

    const lastPointerRef = useRef<{ x: number; y: number }>({
        x: typeof window !== 'undefined' ? window.innerWidth / 2 : 500,
        y: typeof window !== 'undefined' ? window.innerHeight / 2 : 340,
    });
    const pendingConnectRef = useRef<{ nodeId: string; handleId?: string | null; socketType: SocketType } | null>(null);
    const spawnOffsetRef = useRef(0);

    const [menuState, setMenuState] = useState<{
        open: boolean;
        screenPos: { x: number; y: number };
        connectFrom: { nodeId: string; handleId?: string | null; socketType: SocketType } | null;
    }>({
        open: false,
        screenPos: { x: 300, y: 200 },
        connectFrom: null,
    });

    // Spacebar to open Quick-Add menu at cursor; Ctrl/Cmd+Z for Undo/Redo
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) {
                return;
            }
            if (e.code === 'Space' && !e.repeat) {
                e.preventDefault();
                setMenuState({
                    open: true,
                    screenPos: lastPointerRef.current,
                    connectFrom: null,
                });
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) redo();
                else undo();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [undo, redo]);

    const handleConnectStart: OnConnectStart = useCallback((_, params) => {
        if (params.handleType !== 'source' || !params.nodeId) {
            pendingConnectRef.current = null;
            return;
        }
        const srcNode = usePipelineStore.getState().nodes.find(n => n.id === params.nodeId);
        if (!srcNode) return;
        pendingConnectRef.current = {
            nodeId: params.nodeId,
            handleId: params.handleId,
            socketType: getNodeOutputSocketType(srcNode.data),
        };
    }, []);

    const handleConnectEnd: OnConnectEnd = useCallback((event, connectionState) => {
        const pending = pendingConnectRef.current;
        pendingConnectRef.current = null;
        if (!pending || connectionState.isValid) return;

        const targetEl = event.target as HTMLElement | null;
        if (!targetEl || !targetEl.closest('.react-flow__pane')) return;

        const clientX = 'clientX' in event ? event.clientX : event.changedTouches?.[0]?.clientX ?? 400;
        const clientY = 'clientY' in event ? event.clientY : event.changedTouches?.[0]?.clientY ?? 300;

        setMenuState({
            open: true,
            screenPos: { x: clientX, y: clientY },
            connectFrom: pending,
        });
    }, []);

    const handleSelectMenuNode = (kind: NodeKind) => {
        const flowPos = screenToFlowPosition(menuState.screenPos);
        addNode(kind, flowPos, menuState.connectFrom ?? undefined);
        setMenuState(s => ({ ...s, open: false, connectFrom: null }));
    };

    const handleAddNodeAtCenter = (kind: NodeKind) => {
        const offset = (spawnOffsetRef.current % 5) * 28;
        spawnOffsetRef.current += 1;
        const center = screenToFlowPosition({
            x: window.innerWidth * 0.56 + offset,
            y: window.innerHeight * 0.36 + offset,
        });
        addNode(kind, center);
    };

    const handleDropOnCanvas = (e: React.DragEvent) => {
        // 1. Dragged from ElementsSidebar
        const nodeKind = e.dataTransfer.getData('application/adopecanva-node') as NodeKind | '';
        if (nodeKind) {
            e.preventDefault();
            const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
            addNode(nodeKind, flowPos);
            return;
        }

        // 2. Dropped OS media file
        const files = e.dataTransfer.files;
        if (!files || files.length === 0) return;
        e.preventDefault();
        const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
        const newId = addNode('mediaInput', flowPos);
        setMediaInputFile(newId, files[0]);
    };

    return (
        <div className="flex w-full h-[calc(100vh-56px)] bg-[#0A0A0B] overflow-hidden">
            <ElementsSidebar
                open={sidebarOpen}
                onToggle={() => setSidebarOpen(v => !v)}
                onAddNodeAtCenter={handleAddNodeAtCenter}
            />

            <div
                className="relative flex-1 h-full overflow-hidden"
                onPointerMove={(e) => {
                    lastPointerRef.current = { x: e.clientX, y: e.clientY };
                }}
                onDragOver={(e) => {
                    if (
                        e.dataTransfer.types.includes('Files') ||
                        e.dataTransfer.types.includes('application/adopecanva-node')
                    ) {
                        e.preventDefault();
                    }
                }}
                onDrop={handleDropOnCanvas}
            >
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    isValidConnection={isValidConnection}
                    onConnectStart={handleConnectStart}
                    onConnectEnd={handleConnectEnd}
                    onPaneContextMenu={(e) => {
                        e.preventDefault();
                        setMenuState({
                            open: true,
                            screenPos: { x: e.clientX, y: e.clientY },
                            connectFrom: null,
                        });
                    }}
                    panOnDrag={panMode ? true : [1, 2]}
                    selectionOnDrag={!panMode}
                    snapToGrid
                    snapGrid={[16, 16]}
                    fitView
                    fitViewOptions={{ padding: 0.36 }}
                    minZoom={0.2}
                    maxZoom={2}
                    proOptions={{ hideAttribution: true }}
                    defaultEdgeOptions={{ animated: false, style: { strokeWidth: 1.5 } }}
                >
                    <Background
                        variant={BackgroundVariant.Dots}
                        gap={24}
                        size={1}
                        color="rgba(255, 255, 255, 0.09)"
                    />
                </ReactFlow>

                <FloatingDock panMode={panMode} onSetPanMode={setPanMode} />

                {/* Top-right Run Pipeline CTA (matches Flora / Weave top-right action) */}
                {nodes.length > 0 && (
                    <button
                        type="button"
                        onClick={() => runPipeline()}
                        disabled={isRunning}
                        className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-zinc-100 hover:bg-white disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 font-mono text-[10px] font-bold uppercase tracking-wider shadow-lg transition-colors"
                    >
                        {isRunning ? (
                            <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                        ) : (
                            <Play size={10} fill="currentColor" aria-hidden="true" />
                        )}
                        <span>{isRunning ? 'Running…' : 'Run Pipeline'}</span>
                    </button>
                )}

                <QuickAddMenu
                    open={menuState.open}
                    screenPos={menuState.screenPos}
                    connectFrom={menuState.connectFrom}
                    onSelect={handleSelectMenuNode}
                    onClose={() => setMenuState(s => ({ ...s, open: false, connectFrom: null }))}
                />
            </div>
        </div>
    );
};

export const NodeCanvas: React.FC = () => (
    <ReactFlowProvider>
        <CanvasInner />
    </ReactFlowProvider>
);
