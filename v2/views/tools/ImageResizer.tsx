/// <reference lib="dom" />
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import { Download, RefreshCcw, Maximize2, Lock, Unlock, Image as ImageIcon, Zap, Crop, Monitor, Package, Trash2, Percent } from 'lucide-react';
import JSZip from 'jszip';
import { ToolShell } from '../../components/ToolShell';
import {
    ToolWorkspace,
    ToolSidebar,
    ToolSidebarHeader,
    ToolSidebarFooter,
    ToolStage,
    BeforeAfterSlider,
} from '../../components/WorkspaceLayout';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { preprocessImageFileData } from '../../utils/imagePreprocess';

const PRESETS = [
    { name: 'Instagram Post', width: 1080, height: 1080, icon: '📸' },
    { name: 'Instagram Story', width: 1080, height: 1920, icon: '📱' },
    { name: 'Facebook Cover', width: 820, height: 312, icon: '📘' },
    { name: 'Twitter Header', width: 1500, height: 500, icon: '🐦' },
    { name: 'LinkedIn Banner', width: 1584, height: 396, icon: '💼' },
    { name: 'YouTube Thumbnail', width: 1280, height: 720, icon: '▶️' },
    { name: 'HD 1080p', width: 1920, height: 1080, icon: '🖥️' },
    { name: '4K UHD', width: 3840, height: 2160, icon: '📺' },
];

const SCALES = [25, 50, 75, 100, 150, 200];

const FORMATS = [
    { id: 'image/png', label: 'PNG', ext: 'png' },
    { id: 'image/jpeg', label: 'JPG', ext: 'jpg' },
    { id: 'image/webp', label: 'WEBP', ext: 'webp' },
];

interface BatchResult {
    name: string;      // output filename
    dataUrl: string;
    width: number;
    height: number;
}

type SharedMode = 'scale' | 'preset' | 'custom';
// Per-file target mode:
// 'relative' → scaled relative to that file's own dimensions (scale %, or contain-fit into shared dims)
// 'absolute' → exact shared dimensions
type TargetMode = 'relative' | 'absolute';

interface ResizedFile {
    file: FileData;
    targetMode: TargetMode;
}

const getExt = (mime: string) => FORMATS.find(f => f.id === mime)?.ext ?? 'png';

export const ImageResizer: React.FC = () => {
    const [files, setFiles] = useState<ResizedFile[]>([]);
    const [activeIndex, setActiveIndex] = useState(0);
    const [originalDimensions, setOriginalDimensions] = useState({ width: 0, height: 0 });
    const [sharedWidth, setSharedWidth] = useState(0);
    const [sharedHeight, setSharedHeight] = useState(0);
    const [sharedMode, setSharedMode] = useState<SharedMode>('scale');
    const [scalePct, setScalePct] = useState(100);
    const [aspectLocked, setAspectLocked] = useState(true);
    const [aspectRatio, setAspectRatio] = useState(1);
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState<number | null>(null);
    const [results, setResults] = useState<BatchResult[]>([]);
    const [exportFormat, setExportFormat] = useState('image/png');
    const [exportQuality, setExportQuality] = useState(92);
    const [sliderPosition, setSliderPosition] = useState(50);
    const [originals, setOriginals] = useState<HTMLImageElement[]>([]);
    const originalImageSrc = files[activeIndex]?.file.previewUrl ?? '';
    const file = files[activeIndex]?.file ?? null;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFilesSelect = async (selectedFiles: FileData[]) => {
        if (!selectedFiles.length) return;
        setIsProcessing(true);
        const processed = await Promise.all(selectedFiles.map(f => preprocessImageFileData(f)));
        setFiles(prev => [
            ...prev,
            ...processed.map(f => ({ file: f, targetMode: (sharedMode === 'scale' ? 'relative' : 'absolute') as TargetMode }))
        ]);
        setIsProcessing(false);
    };

    const handleFileSelect = async (selectedFile: FileData) => {
        await handleFilesSelect([selectedFile]);
    };

    // Load image elements for all files (for processing + dims)
    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            const imgs = await Promise.all(files.map(rf => new Promise<HTMLImageElement>((resolve) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => resolve(img);
                img.src = rf.file.previewUrl ?? URL.createObjectURL(rf.file.file);
            })));
            if (cancelled) return;
            setOriginals(imgs);
            const active = imgs[activeIndex];
            if (active) {
                setOriginalDimensions({ width: active.width, height: active.height });
                if (sharedMode === 'scale' && activeIndex === 0 && files.length > 0 && sharedWidth === 0) {
                    setSharedWidth(active.width);
                    setSharedHeight(active.height);
                    setAspectRatio(active.width / active.height);
                }
            }
        };
        load();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [files]);

    const handleWidthChange = useCallback((value: number) => {
        setSharedMode('custom');
        setSharedWidth(value);
        if (aspectLocked && aspectRatio) setSharedHeight(Math.round(value / aspectRatio));
    }, [aspectLocked, aspectRatio]);

    const handleHeightChange = useCallback((value: number) => {
        setSharedMode('custom');
        setSharedHeight(value);
        if (aspectLocked && aspectRatio) setSharedWidth(Math.round(value * aspectRatio));
    }, [aspectLocked, aspectRatio]);

    const targetFor = useCallback((img: HTMLImageElement, targetMode: TargetMode): { w: number; h: number } => {
        if (sharedMode === 'scale') {
            return { w: Math.round(img.width * (scalePct / 100)), h: Math.round(img.height * (scalePct / 100)) };
        }
        if (targetMode === 'absolute') {
            return { w: sharedWidth, h: sharedHeight };
        }
        // relative: contain-fit into shared dimensions, preserving own aspect
        const scale = Math.min(sharedWidth / img.width, sharedHeight / img.height);
        return { w: Math.max(1, Math.round(img.width * scale)), h: Math.max(1, Math.round(img.height * scale)) };
    }, [sharedMode, scalePct, sharedWidth, sharedHeight]);

    const applyScale = useCallback((scale: number) => {
        setSharedMode('scale');
        setScalePct(scale);
    }, []);

    const applyPreset = useCallback((preset: typeof PRESETS[0]) => {
        setSharedMode('preset');
        setSharedWidth(preset.width);
        setSharedHeight(preset.height);
    }, []);

    const handleBatchResize = useCallback(async () => {
        if (!files.length || !originals.length) return;

        setIsProcessing(true);
        setProgress(0);
        setResults([]);

        try {
            const outResults: BatchResult[] = [];
            for (let i = 0; i < files.length; i++) {
                const img = originals[i];
                if (!img) continue;
                const { w, h } = targetFor(img, files[i].targetMode);

                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('Could not get canvas context');

                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, w, h);

                const mime = exportFormat;
                const dataUrl = canvas.toDataURL(mime, mime === 'image/png' ? undefined : exportQuality / 100);

                const srcName = files[i].file.file.name.replace(/\.[^.]+$/, '') || 'image';
                outResults.push({
                    name: `resized-${srcName}-${w}x${h}.${getExt(mime)}`,
                    dataUrl,
                    width: w,
                    height: h,
                });
                setProgress(i + 1);
            }
            setResults(outResults);
        } catch (err) {
            console.error('Resize error:', err);
        } finally {
            setIsProcessing(false);
            setProgress(null);
        }
    }, [files, originals, targetFor, exportFormat, exportQuality]);

    const downloadOne = useCallback((result: BatchResult) => {
        const link = document.createElement('a');
        link.href = result.dataUrl;
        link.download = result.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, []);

    const handleDownload = useCallback(() => {
        const result = results[activeIndex];
        if (result) downloadOne(result);
    }, [results, activeIndex, downloadOne]);

    const handleDownloadAllZip = useCallback(async () => {
        if (!results.length) return;
        const zip = new JSZip();
        const folder = zip.folder('resized-images')!;
        for (const r of results) {
            const base64 = r.dataUrl.split(',')[1];
            folder.file(r.name, base64, { base64: true });
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'resized-images.zip';
        a.click();
        URL.revokeObjectURL(url);
    }, [results]);

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        setActiveIndex(prev => Math.max(0, prev > index ? prev - 1 : (prev === index ? Math.max(0, prev - 1) : prev)));
        setResults([]);
        setOriginals([]);
    };

    const handleReset = () => {
        setFiles([]);
        setResults([]);
        setOriginals([]);
        setSharedWidth(0);
        setSharedHeight(0);
        setScalePct(100);
        setAspectLocked(true);
        setActiveIndex(0);
        setSliderPosition(50);
    };

    if (!files.length) {
        return (
            <ToolShell
                icon={Maximize2}
                title="Image Resizer"
                description="Resize images with precise dimension control. Batch supported."
                features={[
                    { icon: Maximize2, label: 'Precise Control', desc: 'Exact dimensions' },
                    { icon: Lock, label: 'Aspect Lock', desc: 'Keep proportions' },
                    { icon: Crop, label: 'Presets', desc: 'Social media sizes' },
                    { icon: Package, label: 'Batch & ZIP', desc: 'Resize many at once' },
                ]}
                file={files.map(rf => rf.file)}
                multiple={true}
                accept="image/*, .heic, .heif, .avif"
                uploadLabel="Add Images"
                uploadDescription="Supports JPG, PNG, WEBP, GIF, AVIF, HEIC · paste or drop multiple"
                onFileSelect={handleFilesSelect}
            >
                <></>
            </ToolShell>
        );
    }

    const activeResult = results.length === files.length ? results[activeIndex] : undefined;

    return (
        <ToolWorkspace>
            <ToolSidebar>
                <ToolSidebarHeader
                    icon={Maximize2}
                    title="Image Resizer"
                    onReset={handleReset}
                    resetTitle="Reset files and dimensions"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar">
                    <div className="space-y-5 animate-fade-in">
                        <section className="space-y-2">
                            <SectionLabel>Files ({files.length})</SectionLabel>
                            <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-1.5">
                                {files.map((rf, i) => (
                                    <div
                                        key={i}
                                        className={`flex items-center gap-1 rounded-lg border pr-1.5 transition-colors ${i === activeIndex ? 'bg-indigo-500/15 border-indigo-500/40' : 'bg-zinc-900/50 border-white/[0.06] hover:border-zinc-700'}`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setActiveIndex(i)}
                                            className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <img src={rf.file.previewUrl} alt="" className="w-7 h-7 rounded object-cover border border-zinc-800 shrink-0" />
                                            <span className="text-xs text-zinc-200 truncate flex-1">{rf.file.file.name}</span>
                                        </button>
                                        {sharedMode !== 'scale' && (
                                            <button
                                                type="button"
                                                onClick={() => setFiles(prev => prev.map((f, j) => j === i ? { ...f, targetMode: f.targetMode === 'relative' ? 'absolute' : 'relative' } : f))}
                                                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded border shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${rf.targetMode === 'absolute' ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-800/60 border-zinc-700 text-zinc-400 hover:text-zinc-200'}`}
                                                title={rf.targetMode === 'absolute' ? 'Exact shared dimensions' : 'Scale from own dimensions'}
                                            >
                                                <Percent size={10} className="inline -mt-0.5" /> {rf.targetMode === 'absolute' ? 'Abs' : 'Rel'}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => removeFile(i)}
                                            className="p-1.5 rounded-md text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            aria-label={`Remove ${rf.file.file.name}`}
                                            title="Remove file"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="space-y-2.5">
                            <SectionLabel>Resize Mode</SectionLabel>
                            <SegmentedControl<SharedMode>
                                ariaLabel="Resize mode"
                                value={sharedMode}
                                onChange={setSharedMode}
                                className="w-full grid grid-cols-3"
                                options={[
                                    { id: 'scale', label: 'Scale %' },
                                    { id: 'preset', label: 'Preset' },
                                    { id: 'custom', label: 'Custom' },
                                ]}
                            />
                        </section>

                        {sharedMode === 'scale' ? (
                            <section className="space-y-2.5">
                                <SectionLabel>Quick Scale (per file)</SectionLabel>
                                <div className="grid grid-cols-3 gap-2">
                                    {SCALES.map((scale) => (
                                        <button
                                            key={scale}
                                            type="button"
                                            onClick={() => applyScale(scale)}
                                            className={`border rounded-lg px-3 py-2 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${sharedMode === 'scale' && scalePct === scale ? 'border-indigo-500/40 text-indigo-300 bg-indigo-500/15' : 'bg-zinc-900 border-zinc-800 hover:border-indigo-500/40 text-zinc-300'}`}
                                        >
                                            {scale}%
                                        </button>
                                    ))}
                                </div>
                            </section>
                        ) : (
                            <section className="space-y-3.5">
                                <SectionLabel>{sharedMode === 'preset' ? 'Target Dimensions' : 'Custom Dimensions'}</SectionLabel>
                                <div className="flex items-center gap-2.5">
                                    <div className="flex-1">
                                        <label htmlFor="resize-width" className="text-[11px] text-zinc-400 font-medium mb-1 block">Width</label>
                                        <input
                                            id="resize-width"
                                            type="number"
                                            value={sharedWidth}
                                            onChange={(e) => handleWidthChange(parseInt(e.target.value) || 0)}
                                            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-zinc-100 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-none"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setAspectLocked(!aspectLocked)}
                                        className={`mt-5 p-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${aspectLocked ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'}`}
                                        aria-label={aspectLocked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                                        title={aspectLocked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                                    >
                                        {aspectLocked ? <Lock size={15} /> : <Unlock size={15} />}
                                    </button>
                                    <div className="flex-1">
                                        <label htmlFor="resize-height" className="text-[11px] text-zinc-400 font-medium mb-1 block">Height</label>
                                        <input
                                            id="resize-height"
                                            type="number"
                                            value={sharedHeight}
                                            onChange={(e) => handleHeightChange(parseInt(e.target.value) || 0)}
                                            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-zinc-100 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-none"
                                        />
                                    </div>
                                </div>

                                {sharedMode === 'preset' && (
                                    <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-0.5">
                                        {PRESETS.map((preset) => (
                                            <button
                                                key={preset.name}
                                                type="button"
                                                onClick={() => applyPreset(preset)}
                                                className={`flex items-center justify-between border rounded-lg px-3 py-2 text-xs transition-colors group shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${sharedWidth === preset.width && sharedHeight === preset.height ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200' : 'bg-zinc-900 hover:bg-zinc-800/80 border-white/[0.06] hover:border-indigo-500/40'}`}
                                            >
                                                <span className="font-medium text-zinc-200">{preset.name}</span>
                                                <span className="text-zinc-400 group-hover:text-indigo-300 font-mono tabular-nums text-[11px]">
                                                    {preset.width}×{preset.height}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        <section className="space-y-3">
                            <SectionLabel>Output Format</SectionLabel>
                            <div className="grid grid-cols-3 gap-2">
                                {FORMATS.map(f => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() => setExportFormat(f.id)}
                                        className={`py-2 rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${exportFormat === f.id ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'}`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                            {exportFormat !== 'image/png' && (
                                <SliderControl
                                    label="Quality"
                                    value={exportQuality}
                                    min={10}
                                    max={100}
                                    onChange={setExportQuality}
                                    unit="%"
                                />
                            )}
                        </section>

                    </div>
                </div>

                <ToolSidebarFooter>
                    {!results.length || results.length !== files.length ? (
                        <Button
                            className="w-full h-11"
                            onClick={handleBatchResize}
                            isLoading={isProcessing}
                            disabled={isProcessing}
                        >
                            <Zap size={16} className="mr-2" />
                            {isProcessing ? `Resizing ${progress}/${files.length}…` : files.length > 1 ? `Resize ${files.length} Images` : 'Resize Image'}
                        </Button>
                    ) : (
                        <div className="space-y-2.5 animate-slide-up">
                            <Button className="w-full h-11" onClick={handleDownload}>
                                <Download size={16} className="mr-2" /> Download Current
                            </Button>
                            {files.length > 1 && (
                                <Button variant="secondary" className="w-full h-11" onClick={handleDownloadAllZip}>
                                    <Package size={16} className="mr-2" /> Download All (ZIP)
                                </Button>
                            )}
                            <Button variant="secondary" className="w-full h-10" onClick={() => { setResults([]); setSliderPosition(50); }}>
                                <RefreshCcw size={15} className="mr-2" /> Resize Again
                            </Button>
                        </div>
                    )}
                </ToolSidebarFooter>
            </ToolSidebar>

            <ToolStage>
                <div className="relative w-full h-full max-w-3xl max-h-full aspect-square shadow-2xl border border-white/[0.08] bg-black/40 rounded-2xl overflow-hidden flex items-center justify-center">
                    {activeResult && originalImageSrc ? (
                        <BeforeAfterSlider
                            beforeSrc={originalImageSrc}
                            afterSrc={activeResult.dataUrl}
                            beforeAlt="Original"
                            afterAlt="Resized"
                            beforeLabel={`Before · ${originalDimensions.width}×${originalDimensions.height}`}
                            afterLabel={`${activeResult.width} × ${activeResult.height}`}
                            value={sliderPosition}
                            onChange={setSliderPosition}
                        />
                    ) : originalImageSrc ? (
                        <div className="relative w-full h-full flex items-center justify-center">
                            <img
                                src={originalImageSrc}
                                alt="Original"
                                className="w-full h-full object-contain p-3"
                            />
                            <div className="absolute top-3 left-3 bg-black/65 backdrop-blur-md text-[11px] text-zinc-100 px-2.5 py-1 rounded-md border border-white/10 font-medium tabular-nums">
                                Original{originalDimensions.width > 0 ? ` · ${originalDimensions.width}×${originalDimensions.height}` : ''}
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center text-zinc-500">
                            <ImageIcon size={40} className="mb-3 opacity-50" />
                            <p className="text-sm">Add an image to start</p>
                        </div>
                    )}
                </div>
                <canvas ref={canvasRef} className="hidden" />
            </ToolStage>
        </ToolWorkspace>
    );
};
