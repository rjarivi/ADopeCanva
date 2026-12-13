/// <reference lib="dom" />
import React, { useState, useRef, useEffect } from 'react';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import {
    ToolWorkspace,
    ToolSidebar,
    ToolSidebarHeader,
    ToolStage,
} from '../../components/WorkspaceLayout';
import { useToolFile } from '../../hooks/useToolFile';
import {
    Crop, RotateCw, RotateCcw, Check, Undo2, Download, Maximize,
    Square, RectangleHorizontal, RectangleVertical, MousePointer2,
    ZoomIn, ZoomOut, Move, Hand, Settings, Share2, Trash2, RefreshCw, Image,
    FlipHorizontal, FlipVertical
} from 'lucide-react';
import { SectionLabel } from '../../components/EditorControls';
import { preprocessImageFileData, preprocessHeic } from '../../utils/imagePreprocess';

interface CropArea {
    x: number; // Percentage 0-100
    y: number; // Percentage 0-100
    width: number; // Percentage 0-100
    height: number; // Percentage 0-100
}

type AspectRatio = 'free' | 'custom' | '1:1' | '16:9' | '4:3' | '3:2' | '9:16' | '4:5' | '2:1';

export const ImageCropper: React.FC = () => {
    const { file, select, clear } = useToolFile();
    const [rotation, setRotation] = useState(0);
    const [flipX, setFlipX] = useState(false);
    const [flipY, setFlipY] = useState(false);
    const [croppedImage, setCroppedImage] = useState<string | null>(null);
    const [aspectRatio, setAspectRatio] = useState<AspectRatio>('free');

    const handleFileSelect = async (selectedFile: FileData | FileData[]) => {
        const first = Array.isArray(selectedFile) ? selectedFile[0] : selectedFile;
        if (!first) return;
        const processed = await preprocessImageFileData(first);
        select(processed);
    };

    // Crop state in percentages
    const [crop, setCrop] = useState<CropArea>({ x: 10, y: 10, width: 80, height: 80 });

    // Viewport State
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isPanMode, setIsPanMode] = useState(false);
    const [isSpaceHeld, setIsSpaceHeld] = useState(false);

    const [isDragging, setIsDragging] = useState(false);
    const [dragType, setDragType] = useState<'move' | 'nw' | 'ne' | 'sw' | 'se' | 'pan' | null>(null);
    const isDraggingRef = useRef(false);
    const dragTypeRef = useRef<'move' | 'nw' | 'ne' | 'sw' | 'se' | 'pan' | null>(null);

    // Custom Dimension Inputs
    const [customW, setCustomW] = useState<number>(0);
    const [customH, setCustomH] = useState<number>(0);
    const [imageDimensions, setImageDimensions] = useState({ w: 0, h: 0 });

    const containerRef = useRef<HTMLDivElement>(null); // The Rotated Wrapper
    const imageRef = useRef<HTMLImageElement>(null);
    const viewportRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Refs for drag operations
    const startMouseRef = useRef({ x: 0, y: 0 });
    const startPanRef = useRef({ x: 0, y: 0 });
    const startCropRef = useRef<CropArea>({ x: 0, y: 0, width: 0, height: 0 });

    useEffect(() => {
        if (file) {
            setCrop({ x: 10, y: 10, width: 80, height: 80 });
            setRotation(0);
            setFlipX(false);
            setFlipY(false);
            setAspectRatio('free');
            setZoom(1);
            setPan({ x: 0, y: 0 });
            setIsPanMode(false);
        }
    }, [file]);

    // Handle Spacebar for temporary pan mode
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'Space' && !e.repeat) setIsSpaceHeld(true);
        };
        const handleKeyUp = (e: KeyboardEvent) => {
            if (e.code === 'Space') setIsSpaceHeld(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, []);

    // Update pixel inputs when crop changes
    useEffect(() => {
        if (imageRef.current) {
            const naturalWidth = imageRef.current.naturalWidth;
            const naturalHeight = imageRef.current.naturalHeight;
            setCustomW(Math.round((crop.width / 100) * naturalWidth));
            setCustomH(Math.round((crop.height / 100) * naturalHeight));
        }
    }, [crop, file]);

    const applyAspectRatio = (ratioType: AspectRatio) => {
        setAspectRatio(ratioType);
        if (ratioType === 'free' || ratioType === 'custom') return;

        let targetRatio = 1;
        switch (ratioType) {
            case '16:9': targetRatio = 16 / 9; break;
            case '4:3': targetRatio = 4 / 3; break;
            case '3:2': targetRatio = 3 / 2; break;
            case '9:16': targetRatio = 9 / 16; break;
            case '4:5': targetRatio = 4 / 5; break;
            case '2:1': targetRatio = 2 / 1; break;
            case '1:1': default: targetRatio = 1; break;
        }

        if (!imageRef.current) return;

        const imgAspect = imageRef.current.naturalWidth / imageRef.current.naturalHeight;
        let newHeight = (crop.width * imgAspect) / targetRatio;

        // Clamp
        if (crop.y + newHeight > 100) {
            newHeight = 100 - crop.y;
            let newWidth = (newHeight * targetRatio) / imgAspect;
            newWidth = Math.min(newWidth, 100 - crop.x);
            newHeight = Math.min(newHeight, 100 - crop.y);
            setCrop(c => ({ ...c, width: newWidth, height: newHeight }));
        } else {
            setCrop(c => ({ ...c, height: newHeight }));
        }
    };

    const handleCustomDimensionChange = (dim: 'w' | 'h', value: number) => {
        if (!imageRef.current) return;
        const naturalWidth = imageRef.current.naturalWidth;
        const naturalHeight = imageRef.current.naturalHeight;

        if (dim === 'w') {
            setCustomW(value);
            let newWidthPerc = (value / naturalWidth) * 100;
            if (newWidthPerc > 100) newWidthPerc = 100;
            setCrop(c => ({ ...c, width: newWidthPerc }));
        } else {
            setCustomH(value);
            let newHeightPerc = (value / naturalHeight) * 100;
            if (newHeightPerc > 100) newHeightPerc = 100;
            setCrop(c => ({ ...c, height: newHeightPerc }));
        }
        setAspectRatio('custom');
    };

    const handleWheel = (e: React.WheelEvent) => {
        // Prevent default is harder in passive event listeners, 
        // but inside the component wrapper it usually works if focus is there.
        // We rely on the overflow-hidden of the parent to prevent page scroll mostly.
        const delta = -e.deltaY * 0.001;
        setZoom(z => Math.min(Math.max(0.1, z + delta), 5));
    };

    // Rotate a point (dx, dy) around (0,0) by degrees
    const rotatePoint = (dx: number, dy: number, angleDeg: number) => {
        const angleRad = (angleDeg * Math.PI) / 180;
        return {
            x: dx * Math.cos(angleRad) - dy * Math.sin(angleRad),
            y: dx * Math.sin(angleRad) + dy * Math.cos(angleRad)
        };
    };

    const handlePointerDown = (e: React.PointerEvent, type: 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'bg') => {
        if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
        e.preventDefault();
        e.stopPropagation();

        // Check if we should pan
        const shouldPan = type === 'bg' || isPanMode || isSpaceHeld || e.button === 1;

        if (shouldPan) {
            isDraggingRef.current = true;
            dragTypeRef.current = 'pan';
            setIsDragging(true);
            setDragType('pan');
            startMouseRef.current = { x: e.clientX, y: e.clientY };
            startPanRef.current = { ...pan };
            return;
        }

        // Otherwise, handle crop drag
        if (!containerRef.current || !imageRef.current) return;
        isDraggingRef.current = true;
        dragTypeRef.current = type;
        setIsDragging(true);
        setDragType(type);
        startMouseRef.current = { x: e.clientX, y: e.clientY };
        startCropRef.current = { ...crop };
    };

    useEffect(() => {
        const handleGlobalUp = () => {
            if (!isDraggingRef.current) return;
            isDraggingRef.current = false;
            dragTypeRef.current = null;
            setIsDragging(false);
            setDragType(null);
        };

        const handleGlobalMove = (e: PointerEvent) => {
            if (!isDraggingRef.current) return;

            // Never track an unpressed hovering cursor if mouseup was missed outside window
            if (e.pointerType === 'mouse' && (e.buttons & 1) === 0 && (e.buttons & 4) === 0) {
                handleGlobalUp();
                return;
            }

            const currentDrag = dragTypeRef.current;

            // 1. Panning Logic (Screen Space)
            if (currentDrag === 'pan') {
                const deltaX = e.clientX - startMouseRef.current.x;
                const deltaY = e.clientY - startMouseRef.current.y;
                setPan({
                    x: startPanRef.current.x + deltaX,
                    y: startPanRef.current.y + deltaY
                });
                return;
            }

            // 2. Cropping Logic (Image Space)
            if (!containerRef.current || !imageRef.current || !currentDrag) return;

            // Calculate RAW screen delta
            const rawDx = e.clientX - startMouseRef.current.x;
            const rawDy = e.clientY - startMouseRef.current.y;

            // Adjust for Zoom
            const zoomedDx = rawDx / zoom;
            const zoomedDy = rawDy / zoom;

            // Adjust for Rotation + Flip
            const flipSx = flipX ? -1 : 1;
            const flipSy = flipY ? -1 : 1;
            const { x: localDxPixels, y: localDyPixels } = rotatePoint(zoomedDx * flipSx, zoomedDy * flipSy, -rotation);

            // Convert pixels to Percentages
            const containerW = containerRef.current.offsetWidth || 1;
            const containerH = containerRef.current.offsetHeight || 1;

            const deltaX = (localDxPixels / containerW) * 100;
            const deltaY = (localDyPixels / containerH) * 100;

            const prev = startCropRef.current;
            const img = imageRef.current;
            const imgAspect = img.naturalWidth / img.naturalHeight;

            // Aspect Ratio Math
            let targetRatio: number | null = null;
            if (aspectRatio !== 'free') {
                if (aspectRatio === 'custom') {
                    targetRatio = (prev.width * img.naturalWidth) / (prev.height * img.naturalHeight);
                } else {
                    const [rW, rH] = aspectRatio.split(':').map(Number);
                    if (rW && rH) targetRatio = rW / rH;
                }
            }

            let newCrop = { ...prev };

            if (currentDrag === 'move') {
                newCrop.x = Math.min(Math.max(prev.x + deltaX, 0), 100 - prev.width);
                newCrop.y = Math.min(Math.max(prev.y + deltaY, 0), 100 - prev.height);
            } else {
                // Resize with Ratio
                if (targetRatio !== null) {
                    const K = imgAspect / targetRatio;
                    let w = prev.width;
                    let h = prev.height;

                    if (currentDrag === 'se') {
                        w = Math.max(1, prev.width + deltaX);
                        h = w * K;
                        if (prev.x + w > 100) { w = 100 - prev.x; h = w * K; }
                        if (prev.y + h > 100) { h = 100 - prev.y; w = h / K; }
                        newCrop.width = w; newCrop.height = h;
                    }
                    else if (currentDrag === 'sw') {
                        w = Math.max(1, prev.width - deltaX);
                        h = w * K;
                        const rightEdge = prev.x + prev.width;
                        if (w > rightEdge) { w = rightEdge; h = w * K; }
                        if (prev.y + h > 100) { h = 100 - prev.y; w = h / K; }
                        newCrop.width = w; newCrop.height = h;
                        newCrop.x = rightEdge - w;
                    }
                    else if (currentDrag === 'ne') {
                        w = Math.max(1, prev.width + deltaX);
                        h = w * K;
                        const bottomEdge = prev.y + prev.height;
                        if (prev.x + w > 100) { w = 100 - prev.x; h = w * K; }
                        if (h > bottomEdge) { h = bottomEdge; w = h / K; }
                        newCrop.width = w; newCrop.height = h;
                        newCrop.y = bottomEdge - h;
                    }
                    else if (currentDrag === 'nw') {
                        w = Math.max(1, prev.width - deltaX);
                        h = w * K;
                        const rightEdge = prev.x + prev.width;
                        const bottomEdge = prev.y + prev.height;
                        if (w > rightEdge) { w = rightEdge; h = w * K; }
                        if (h > bottomEdge) { h = bottomEdge; w = h / K; }
                        newCrop.width = w; newCrop.height = h;
                        newCrop.x = rightEdge - w;
                        newCrop.y = bottomEdge - h;
                    }
                } else {
                    // Free Resize
                    if (currentDrag === 'se') {
                        newCrop.width = Math.max(1, prev.width + deltaX);
                        newCrop.height = Math.max(1, prev.height + deltaY);
                    } else if (currentDrag === 'sw') {
                        newCrop.x = Math.min(prev.x + prev.width - 1, prev.x + deltaX);
                        newCrop.width = Math.max(1, prev.width - deltaX);
                        newCrop.height = Math.max(1, prev.height + deltaY);
                    } else if (currentDrag === 'ne') {
                        newCrop.y = Math.min(prev.y + prev.height - 1, prev.y + deltaY);
                        newCrop.width = Math.max(1, prev.width + deltaX);
                        newCrop.height = Math.max(1, prev.height - deltaY);
                    } else if (currentDrag === 'nw') {
                        newCrop.x = Math.min(prev.x + prev.width - 1, prev.x + deltaX);
                        newCrop.width = Math.max(1, prev.width - deltaX);
                        newCrop.y = Math.min(prev.y + prev.height - 1, prev.y + deltaY);
                        newCrop.height = Math.max(1, prev.height - deltaY);
                    }

                    // Final clamps
                    if (newCrop.x < 0) { newCrop.width += newCrop.x; newCrop.x = 0; }
                    if (newCrop.y < 0) { newCrop.height += newCrop.y; newCrop.y = 0; }
                    if (newCrop.x + newCrop.width > 100) newCrop.width = 100 - newCrop.x;
                    if (newCrop.y + newCrop.height > 100) newCrop.height = 100 - newCrop.y;
                }
            }
            setCrop(newCrop);
        };

        if (isDragging) {
            window.addEventListener('pointermove', handleGlobalMove);
            window.addEventListener('pointerup', handleGlobalUp);
            window.addEventListener('pointercancel', handleGlobalUp);
            window.addEventListener('blur', handleGlobalUp);
        }
        return () => {
            window.removeEventListener('pointermove', handleGlobalMove);
            window.removeEventListener('pointerup', handleGlobalUp);
            window.removeEventListener('pointercancel', handleGlobalUp);
            window.removeEventListener('blur', handleGlobalUp);
        };
    }, [isDragging, aspectRatio, zoom, rotation, flipX, flipY]);


    const handleCropImage = () => {
        if (!imageRef.current) return;

        const canvas = document.createElement('canvas');
        const img = imageRef.current;
        const naturalWidth = img.naturalWidth;
        const naturalHeight = img.naturalHeight;

        // Create intermediate canvas to handle rotation
        const tempCanvas = document.createElement('canvas');
        // Calculate rotated bounding box size to avoid clipping
        // For 90 degree increments it swaps W/H
        if (Math.abs(rotation % 180) === 90) {
            tempCanvas.width = naturalHeight;
            tempCanvas.height = naturalWidth;
        } else {
            tempCanvas.width = naturalWidth;
            tempCanvas.height = naturalHeight;
        }

        const tempCtx = tempCanvas.getContext('2d');
        if (!tempCtx) return;

        // Draw rotated image onto temp canvas.
        // Flip is applied AFTER rotation (in canvas matrix terms:
        // translate · rotate · scale), matching the on-screen transform order.
        tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
        tempCtx.rotate(rotation * Math.PI / 180);
        tempCtx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        tempCtx.drawImage(img, -naturalWidth / 2, -naturalHeight / 2);

        // Map crop percentages to rotated dimensions
        const pixelX = (crop.x / 100) * tempCanvas.width;
        const pixelY = (crop.y / 100) * tempCanvas.height;
        const pixelW = (crop.width / 100) * tempCanvas.width;
        const pixelH = (crop.height / 100) * tempCanvas.height;

        canvas.width = pixelW;
        canvas.height = pixelH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(tempCanvas, pixelX, pixelY, pixelW, pixelH, 0, 0, pixelW, pixelH);

        const result = canvas.toDataURL(file?.file.type || 'image/png');
        setCroppedImage(result);
    };

    const handleDownload = () => {
        if (!croppedImage) return;
        const link = document.createElement('a');
        link.href = croppedImage;
        link.download = `cropped-${file?.file.name.replace(/\.[^.]+$/, '') || 'image'}.png`;
        link.click();
    };

    if (!file) {
        return (
            <ToolShell
                icon={Crop}
                title="Image Cropper"
                description="Resize, crop, and adjust your images with precision anchors."
                features={[
                    { icon: Crop, label: 'Precision Crop', desc: 'Exact pixel control' },
                    { icon: RotateCcw, label: 'Rotate', desc: 'Correct orientation' },
                    { icon: ZoomIn, label: 'Zoom & Pan', desc: 'Focus on details' },
                    { icon: Download, label: 'HD Export', desc: 'Lossless quality' },
                ]}
                file={file}
                accept="image/*, .heic, .heif, .avif"
                uploadLabel="Add Image"
                uploadDescription="Supports JPG, PNG, WEBP, AVIF, HEIC"
                onFileSelect={handleFileSelect}
            >
                <></>
            </ToolShell>
        );
    }

    if (croppedImage) {
        return (
            <div className="max-w-3xl mx-auto text-center space-y-6 animate-fade-in py-12">
                <div className="w-20 h-20 bg-green-500/10 text-green-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/20">
                    <Check size={40} />
                </div>
                <h2 className="text-3xl font-black text-white font-unbounded">Image Ready!</h2>
                <div className="bg-surface p-2 rounded-2xl border border-zinc-800 inline-block shadow-2xl relative bg-checkerboard">
                    <img
                        src={croppedImage}
                        alt="Result"
                        className="max-h-[400px] rounded-xl object-contain relative z-10"
                    />
                </div>
                <div className="flex justify-center gap-4">
                    <Button variant="secondary" onClick={() => setCroppedImage(null)}>
                        <Undo2 size={18} className="mr-2" /> Adjust
                    </Button>
                    <Button onClick={handleDownload}>
                        <Download size={18} className="mr-2" /> Download Image
                    </Button>
                </div>
            </div>
        );
    }

    const isHand = isPanMode || isSpaceHeld;

    // Visual scaling: Calculate inverse scale for UI elements
    // This ensures that as zoom increases, the visual size of handles and borders decreases
    // relative to the image, remaining constant relative to the screen.
    const uiScale = 1 / zoom;
    const borderW = 2 * uiScale;
    const handlePx = 14 * uiScale; // 14px visual handle size

    const handleStyle = (pos: React.CSSProperties): React.CSSProperties => ({
        position: 'absolute',
        width: `${handlePx}px`,
        height: `${handlePx}px`,
        borderWidth: `${2 * uiScale}px`,
        borderColor: 'white',
        borderStyle: 'solid',
        backgroundColor: '#3b82f6', // blue-500
        borderRadius: '9999px',
        transform: 'translate(-50%, -50%)',
        zIndex: 20,
        cursor: isHand ? 'grab' : undefined,
        ...pos
    });

    return (
        <ToolWorkspace>
            <ToolSidebar>
                <ToolSidebarHeader
                    icon={Crop}
                    title="Cropper Settings"
                    onReset={() => clear()}
                    resetTitle="Close and pick another image"
                    actions={
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="text-xs font-medium text-zinc-400 hover:text-indigo-300 transition-colors flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            title="Replace image"
                        >
                            <RefreshCw size={13} /> Replace
                        </button>
                    }
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar">
                    <div className="space-y-5 animate-fade-in">
                        <section className="space-y-3">
                            <SectionLabel>Precise Dimensions</SectionLabel>
                            <div className="grid grid-cols-2 gap-2.5">
                                <div className="bg-zinc-900 border border-white/[0.08] rounded-xl p-3">
                                    <label htmlFor="crop-width" className="text-[11px] text-zinc-400 font-medium mb-1 block">Width (px)</label>
                                    <input
                                        id="crop-width"
                                        type="number"
                                        value={customW}
                                        onChange={(e) => handleCustomDimensionChange('w', parseInt(e.target.value) || 0)}
                                        className="w-full bg-transparent text-sm font-mono tabular-nums text-white outline-none focus-visible:text-indigo-300"
                                    />
                                </div>
                                <div className="bg-zinc-900 border border-white/[0.08] rounded-xl p-3">
                                    <label htmlFor="crop-height" className="text-[11px] text-zinc-400 font-medium mb-1 block">Height (px)</label>
                                    <input
                                        id="crop-height"
                                        type="number"
                                        value={customH}
                                        onChange={(e) => handleCustomDimensionChange('h', parseInt(e.target.value) || 0)}
                                        className="w-full bg-transparent text-sm font-mono tabular-nums text-white outline-none focus-visible:text-indigo-300"
                                    />
                                </div>
                            </div>
                        </section>

                        <section>
                            <SectionLabel>Orientation</SectionLabel>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setRotation(r => r - 45)}
                                    className="flex items-center justify-center gap-2 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-colors text-zinc-300 hover:text-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                >
                                    <RotateCcw size={15} />
                                    <span className="text-xs font-semibold tabular-nums">-45°</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRotation(r => r + 45)}
                                    className="flex items-center justify-center gap-2 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-colors text-zinc-300 hover:text-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                >
                                    <RotateCw size={15} />
                                    <span className="text-xs font-semibold tabular-nums">+45°</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFlipX(f => !f)}
                                    className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${flipX ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-indigo-500/40 hover:text-indigo-300'}`}
                                >
                                    <FlipHorizontal size={15} />
                                    <span className="text-xs font-semibold">Flip H</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFlipY(f => !f)}
                                    className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${flipY ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-indigo-500/40 hover:text-indigo-300'}`}
                                >
                                    <FlipVertical size={15} />
                                    <span className="text-xs font-semibold">Flip V</span>
                                </button>
                            </div>
                        </section>

                        <section className="space-y-3">
                            <SectionLabel>Aspect Ratios</SectionLabel>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'free', icon: MousePointer2, label: 'Free' },
                                    { id: '1:1', icon: Square, label: '1:1' },
                                    { id: '16:9', icon: RectangleHorizontal, label: '16:9' },
                                    { id: '4:3', icon: RectangleHorizontal, label: '4:3' },
                                    { id: '9:16', icon: RectangleVertical, label: '9:16' },
                                    { id: '2:1', icon: RectangleHorizontal, label: '2:1' },
                                ].map((ratio) => (
                                    <button
                                        key={ratio.id}
                                        type="button"
                                        onClick={() => applyAspectRatio(ratio.id as AspectRatio)}
                                        className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${aspectRatio === ratio.id ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'}`}
                                    >
                                        <ratio.icon size={14} />
                                        <span className="text-[11px] font-semibold tabular-nums">{ratio.label}</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        <div className="pt-2 space-y-2.5">
                            <Button className="w-full h-11" onClick={handleCropImage}>
                                <Check size={16} className="mr-2" /> Apply Crop
                            </Button>
                            <Button variant="secondary" className="w-full h-10" onClick={() => fileInputRef.current?.click()}>
                                <RefreshCw size={15} className="mr-2" /> New Image
                            </Button>
                        </div>
                    </div>
                </div>

                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*, .heic, .heif, .avif"
                    onChange={async (e) => {
                        const uploadedFile = e.target.files?.[0];
                        if (uploadedFile) {
                            const processedFile = await preprocessHeic(uploadedFile);
                            select({
                                file: processedFile,
                                previewUrl: URL.createObjectURL(processedFile),
                                size: (processedFile.size / (1024 * 1024)).toFixed(2) + ' MB',
                                type: processedFile.type
                            });
                        }
                    }}
                />
            </ToolSidebar>

            <ToolStage className="p-0 md:p-4 min-w-0">
                <div
                    ref={viewportRef}
                    className={`relative z-10 w-full h-full overflow-hidden touch-none flex items-center justify-center ${isHand ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    onWheel={handleWheel}
                    onPointerDown={(e) => handlePointerDown(e, 'bg')}
                >
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 bg-zinc-900/85 backdrop-blur border border-white/[0.08] p-1 rounded-full shadow-2xl">
                        <button
                            type="button"
                            onClick={() => setIsPanMode(!isPanMode)}
                            className={`p-2 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${isPanMode ? 'bg-indigo-500 text-white' : 'text-zinc-400 hover:text-white'}`}
                            aria-label={isPanMode ? 'Switch to crop tool' : 'Switch to pan tool'}
                            title={isPanMode ? 'Crop mode' : 'Pan canvas (or hold Space)'}
                        >
                            <Hand size={15} />
                        </button>
                        <div className="w-px h-3.5 bg-zinc-800 mx-0.5" />
                        <button
                            type="button"
                            onClick={() => setZoom(z => Math.max(0.1, z - 0.2))}
                            className="p-2 rounded-full text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            aria-label="Zoom out"
                            title="Zoom out"
                        >
                            <ZoomOut size={15} />
                        </button>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-300 w-11 text-center">{Math.round(zoom * 100)}%</span>
                        <button
                            type="button"
                            onClick={() => setZoom(z => Math.min(5, z + 0.2))}
                            className="p-2 rounded-full text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            aria-label="Zoom in"
                            title="Zoom in"
                        >
                            <ZoomIn size={15} />
                        </button>
                        <div className="w-px h-3.5 bg-zinc-800 mx-0.5" />
                        <button
                            type="button"
                            onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
                            className="p-2 rounded-full text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            aria-label="Reset zoom and pan"
                            title="Reset view"
                        >
                            <Undo2 size={15} />
                        </button>
                    </div>

                    <div
                        className="origin-center transition-transform duration-75 ease-out will-change-transform"
                        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
                    >
                        <div
                            ref={containerRef}
                            className="relative shadow-2xl origin-center transition-transform duration-200 border border-dashed border-zinc-700/60"
                            style={{ transform: `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1}) rotate(${rotation}deg)` }}
                        >
                            {imageDimensions.w > 0 && (
                                <div className="absolute -top-6 left-0 text-[11px] font-mono tabular-nums text-zinc-400 font-medium pointer-events-none">
                                    {imageDimensions.w} × {imageDimensions.h}px
                                </div>
                            )}
                            <img
                                ref={imageRef}
                                src={file.previewUrl}
                                alt="Crop target"
                                className="max-w-[90vw] max-h-[70vh] block object-contain pointer-events-none"
                                draggable={false}
                                onLoad={(e) => {
                                    if (viewportRef.current) {
                                        const img = e.currentTarget;
                                        setImageDimensions({ w: img.naturalWidth, h: img.naturalHeight });
                                        const vw = viewportRef.current.offsetWidth * 0.85;
                                        const vh = viewportRef.current.offsetHeight * 0.85;
                                        const scale = Math.min(vw / img.naturalWidth, vh / img.naturalHeight, 1);
                                        setZoom(scale);
                                    }
                                }}
                            />

                            <div className="absolute inset-0 bg-black/60">
                                <div
                                    className={`absolute shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] touch-none ${isHand ? '' : 'cursor-move'}`}
                                    style={{
                                        left: `${crop.x}%`, top: `${crop.y}%`, width: `${crop.width}%`, height: `${crop.height}%`,
                                        pointerEvents: isHand ? 'none' : 'auto', borderWidth: `${borderW}px`, borderColor: 'white', borderStyle: 'solid',
                                    }}
                                    onPointerDown={(e) => !isHand && handlePointerDown(e, 'move')}
                                >
                                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-30">
                                        {[...Array(4)].map((_, i) => (
                                            <div key={i} className={`${i < 2 ? 'border-r' : 'border-t col-span-3'}`} style={{ borderColor: 'rgba(255,255,255,0.5)', borderWidth: `${0.5 * uiScale}px` }} />
                                        ))}
                                    </div>
                                    {!isHand && (
                                        <>
                                            <div className="cursor-nw-resize shadow-lg touch-none" style={handleStyle({ top: '0%', left: '0%' })} onPointerDown={(e) => handlePointerDown(e, 'nw')} />
                                            <div className="cursor-ne-resize shadow-lg touch-none" style={handleStyle({ top: '0%', left: '100%' })} onPointerDown={(e) => handlePointerDown(e, 'ne')} />
                                            <div className="cursor-sw-resize shadow-lg touch-none" style={handleStyle({ top: '100%', left: '0%' })} onPointerDown={(e) => handlePointerDown(e, 'sw')} />
                                            <div className="cursor-se-resize shadow-lg touch-none" style={handleStyle({ top: '100%', left: '100%' })} onPointerDown={(e) => handlePointerDown(e, 'se')} />
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </ToolStage>
        </ToolWorkspace>
    );
};