/// <reference lib="dom" />
import React, { useState, useRef, useEffect } from 'react';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useObjectUrlState } from '../../hooks/useObjectUrl';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { Settings, Download, RefreshCcw, Scissors, Crop, RotateCw, Play, Type, Grid, AlertCircle, Loader2, ArrowLeft, FlipHorizontal, FlipVertical, Film } from 'lucide-react';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import ReactCrop, { Crop as CropType } from 'react-image-crop';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import 'react-image-crop/dist/ReactCrop.css';
import { ToolWorkspace, ToolSidebarHeader } from '../../components/WorkspaceLayout';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SectionLabel, SliderControl } from '../../components/EditorControls';

export const GifEditor: React.FC = () => {
    const isMobile = useIsMobile();
    const { file, select, clear } = useToolFile();
    const [isProcessing, setIsProcessing] = useState(false);
    const [resultUrl, setResultUrl] = useObjectUrlState();
    const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [errorMessage, setErrorMessage] = useState<string>('');

    // Tools
    const [activeTool, setActiveTool] = useState<'crop' | 'transform' | 'text' | 'trim' | 'sprite'>('transform');

    // State
    const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
    const [flipH, setFlipH] = useState(false);
    const [flipV, setFlipV] = useState(false);
    const [speed, setSpeed] = useState(1);
    const [reverse, setReverse] = useState(false);
    const [crop, setCrop] = useState<CropType>();

    // Text State
    const [text, setText] = useState('');
    const [textColor, setTextColor] = useState('#ffffff');
    const [textSize, setTextSize] = useState(24);
    const [textY, setTextY] = useState(10); // % from bottom

    // Sprite State
    const [isSpriteWorker, setIsSpriteWorker] = useState(false);

    // GIF output options (all wired into ffmpeg args)
    const [loopCount, setLoopCount] = useState(0); // 0 = infinite
    const [gifFps, setGifFps] = useState(0); // 0 = keep source timing
    const [paletteQuality, setPaletteQuality] = useState(true);

    // Trim State
    const [duration, setDuration] = useState<number>(0);
    const [trimRange, setTrimRange] = useState<[number, number]>([0, 0]); // [start, end]
    const [isProbing, setIsProbing] = useState(false);

    const ffmpegRef = useRef<FFmpeg | null>(null);
    const imgRef = useRef<HTMLImageElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const sourceImgRef = useRef<HTMLImageElement>(null);
    const previewCanvasRef = useRef<HTMLCanvasElement>(null);

    // Persistence State
    const [isSourceReady, setIsSourceReady] = useState(false);
    const [sourceFileName, setSourceFileName] = useState<string | null>(null);



    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = speed;
        }
    }, [speed]);

    useEffect(() => {
        getFFmpeg()
            .then(ff => {
                ffmpegRef.current = ff;
                setEngineStatus('ready');
            })
            .catch(e => {
                console.error("Failed to load FFmpeg", e);
                setErrorMessage(e instanceof Error ? e.message : 'Unknown error occurred');
                setEngineStatus('error');
            });
    }, []);

    useEffect(() => {
        if (file && engineStatus === 'ready') {
            handleProbeDuration(file.file);
        } else if (!file) {
            setIsSourceReady(false);
            setSourceFileName(null);
        }
    }, [file, engineStatus]);

    const loadFont = async (ffmpeg: FFmpeg) => {
        try {
            const fontUrl = 'https://cdn.jsdelivr.net/gh/google/fonts@main/apache/roboto/Roboto-Bold.ttf';
            const fontBlob = await fetch(fontUrl).then(r => r.blob());
            const fontData = await fontBlob.arrayBuffer();
            await ffmpeg.writeFile('font.ttf', new Uint8Array(fontData));
            return true;
        } catch (e) {
            console.error("Failed to load font", e);
            return false;
        }
    };

    const handleProbeDuration = async (fileToProbe: File) => {
        if (!ffmpegRef.current) return;
        setIsProbing(true);
        setIsSourceReady(false);

        try {
            const ffmpeg = ffmpegRef.current;
            const rawExt = fileToProbe.name.split('.').pop()?.toLowerCase() || 'gif';
            const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
            const name = `input_source.${ext}`;

            // Cleanup previous if exists
            if (sourceFileName && sourceFileName !== name) {
                try { await ffmpeg.deleteFile(sourceFileName); } catch (e) { }
            }

            console.log("[GifEditor] Pre-loading source file to memory...");
            await writeFileToFFmpeg(ffmpeg, name, fileToProbe);
            setSourceFileName(name);
            setIsSourceReady(true);

            // Log callback to catch Duration
            let dur = 0;
            const logCb = ({ message }: { message: string }) => {
                const match = message.match(/Duration: (\d{2}):(\d{2}):(\d{2}\.\d{2})/);
                if (match) {
                    const hrs = parseFloat(match[1]);
                    const mins = parseFloat(match[2]);
                    const secs = parseFloat(match[3]);
                    dur = hrs * 3600 + mins * 60 + secs;
                }
            };

            ffmpeg.on('log', logCb);
            await ffmpeg.exec(['-i', name]);
            ffmpeg.off('log', logCb);

            if (dur > 0) {
                setDuration(dur);
                setTrimRange([0, dur]);
                console.log("Detected Duration:", dur);
            }
        } catch (e) {
            console.error("Probe/Load failed", e);
            setErrorMessage("Failed to read file. Mobile browsers often restrict file access if the page is inactive. Please try adding it again.");
        } finally {
            setIsProbing(false);
        }
    };

    const handleProcess = async (mode: 'gif' | 'sprite' = 'gif', shouldDownload = true) => {
        if (!file || !ffmpegRef.current) return;
        setIsProcessing(true);
        if (mode === 'sprite') setIsSpriteWorker(true);

        const ffmpeg = ffmpegRef.current;

        // Detect extension
        const rawExt = file.file.name.split('.').pop()?.toLowerCase() || 'gif';
        // Normalize common extensions to prevent ffmpeg confusion if mimetype mismatch
        const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;

        const inputName = `edit_input.${ext}`;
        const outputName = mode === 'sprite' ? 'edit_output.png' : 'edit_output.gif';

        console.log(`[GifEditor] Processing ${file.file.name} (${file.file.type}, ${file.file.size} bytes) as ${inputName}`);

        if (file.file.size === 0) {
            setErrorMessage("Input file is empty (0 bytes).");
            setIsProcessing(false);
            return;
        }

        try {
            let inputName = sourceFileName;

            if (!isSourceReady || !inputName) {
                const rawExt = file.file.name.split('.').pop()?.toLowerCase() || 'gif';
                const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
                inputName = `input_source.${ext}`;
                await writeFileToFFmpeg(ffmpeg, inputName, file.file);
                setSourceFileName(inputName);
                setIsSourceReady(true);
            }

            // Validation: Check if file exists in FS
            try {
                await ffmpeg.readFile(inputName);
            } catch (e) {
                // If missing, try one last time to write it
                await writeFileToFFmpeg(ffmpeg, inputName, file.file);
            }

            // Build Filter Chain
            let filters = [];

            // 1. Crop
            // Use sourceImgRef (hidden full res) or imgRef (visible preview) or videoRef for dimensions
            const refImg = sourceImgRef.current || imgRef.current;
            const refVideo = videoRef.current;

            if (crop && crop.width && crop.height && (refImg || refVideo)) {
                // Crop is in %
                const natW = refImg ? refImg.naturalWidth : (refVideo?.videoWidth || 0);
                const natH = refImg ? refImg.naturalHeight : (refVideo?.videoHeight || 0);

                if (natW > 0 && natH > 0) {
                    const scaleX = natW / 100;
                    const scaleY = natH / 100;

                    const realX = Math.round(crop.x * scaleX);
                    const realY = Math.round(crop.y * scaleY);
                    const realW = Math.round(crop.width * scaleX);
                    const realH = Math.round(crop.height * scaleY);

                    const clampedW = Math.min(realW, natW - realX);
                    const clampedH = Math.min(realH, natH - realY);

                    filters.push(`crop=${clampedW}:${clampedH}:${realX}:${realY}`);
                }
            }

            // 2. Transform (Flip/Rotate)
            if (rotation === 90) filters.push('transpose=1');
            else if (rotation === 180) filters.push('transpose=1,transpose=1');
            else if (rotation === 270) filters.push('transpose=2');

            if (flipH) filters.push('hflip');
            if (flipV) filters.push('vflip');

            // 3. Speed / Reverse
            if (reverse) filters.push('reverse');
            if (speed !== 1) filters.push(`setpts=${1 / speed}*PTS`);

            // 3b. GIF output fps cap (applied after speed so timing stays consistent)
            if (mode === 'gif' && gifFps > 0) filters.push(`fps=${gifFps}`);

            // 4. Text
            if (text) {
                const fontLoaded = await loadFont(ffmpeg);
                if (fontLoaded) {
                    // Escape colons and single quotes
                    const sanitizedText = text
                        .replace(/\\/g, '\\\\')
                        .replace(/'/g, "'\\\\\\''")
                        .replace(/:/g, '\\\\:')
                        .replace(/,/g, '\\\\,')
                        .replace(/%/g, '\\\\%');
                    const yPos = `h-text_h-h*${textY}/100`;
                    // Simple drawtext without shadow for stability
                    filters.push(`drawtext=fontfile=font.ttf:text='${sanitizedText}':fontcolor=${textColor}:fontsize=${textSize}:x=(w-text_w)/2:y=${yPos}`);
                }
            }

            // 5. Trim (Time-based handled in args construction)

            // 5. Sprite Sheet
            if (mode === 'sprite') {
                setIsProcessing(true); // Ensure loading state

                // PASS 1: Detect Frame Count
                console.log("[GifEditor] Detecting frame count...");
                let detectedFrames = 0;

                const frameDetectLog = ({ message }: { message: string }) => {
                    // Look for "frame=  23" typical output during processing
                    const match = message.match(/frame=\s*(\d+)/);
                    if (match && match[1]) {
                        const val = parseInt(match[1]);
                        if (val > detectedFrames) detectedFrames = val;
                    }
                };

                ffmpeg.on('log', frameDetectLog);

                // Run a fast pass to count frames (scan file)
                await ffmpeg.exec(['-i', inputName, '-f', 'null', '-']);

                ffmpeg.off('log', frameDetectLog);

                // Fallback if detection failed (e.g. short file/cached logs), assume 100 to be safe or 10 if very small
                if (detectedFrames === 0) detectedFrames = 100;

                console.log(`[GifEditor] Detected ${detectedFrames} frames.`);

                // Calculate Grid
                const limit = 100;
                const processingFrames = Math.min(detectedFrames, limit);

                // Columns: Up to 10. If fewer frames than 10, just use N columns (1 row).
                const cols = Math.min(processingFrames, 10);

                // Rows: Calculate based on columns
                const rows = Math.ceil(processingFrames / 10);

                console.log(`[GifEditor] Adaptive Grid: ${cols}x${rows}`);

                // Resize frames to manageable size
                filters.push('scale=240:-1:flags=lanczos');
                // Limit to 100 frames max
                filters.push(`select='lt(n,${limit})'`);
                // Adaptive Tile
                filters.push(`tile=${cols}x${rows}:padding=2:margin=2:color=black`);
            }

            // Join
            const filterGraph = filters.length > 0 ? filters.join(',') : 'null';

            // Logs for debugging
            const logCallback = ({ message }: { message: string }) => console.log(`[FFmpeg-Sprite]: ${message}`);
            ffmpeg.on('log', logCallback);

            // Cleanup previous output if exists (prevent stale file issues)
            try { await ffmpeg.deleteFile(outputName); } catch (e) { }

            // Build Args
            const args = ['-y'];
            args.push('-i', inputName);
            if (trimRange[0] > 0 || trimRange[1] < (duration || 999)) {
                args.push('-ss', trimRange[0].toString(), '-to', trimRange[1].toString());
            }

            // CRITICAL FIX: Force single-threading for Sprite Sheet to prevent WASM heap corruption/deadlocks with 'tile' filter
            if (mode === 'sprite') {
                args.push('-threads', '1');
            } else {
                // For normal GIF, limit to 4 to be safe
                args.push('-threads', '4');
            }

            if (filters.length > 0) {
                // High-quality palette path for GIF output (palettegen + paletteuse with dither)
                if (mode === 'gif' && paletteQuality) {
                    const chain = filters.length > 0 ? filters.join(',') : 'null';
                    args.push('-vf', `[0:v]${chain},split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=2`);
                } else {
                    args.push('-vf', filterGraph);
                }
            }
            // Explicit format for safety
            if (mode === 'gif') {
                args.push('-f', 'gif');
                args.push('-loop', String(loopCount)); // 0 = infinite
            }
            args.push(outputName);

            console.log("Running FFmpeg:", args.join(' '));
            const ret = await ffmpeg.exec(args);

            ffmpeg.off('log', logCallback); // Cleanup listener

            if (ret !== 0) {
                throw new Error("FFmpeg encounted an error. Code: " + ret);
            }

            // Verify output exists
            try {
                const data = await ffmpeg.readFile(outputName);
                if (data.length === 0) throw new Error("Output file is empty");
            } catch (e) {
                if (mode === 'sprite') {
                    throw new Error("Failed to generate sprite sheet. The video/GIF might be too long (>100 frames) or too large. check console logs.");
                }
                throw e;
            }

            const mime = mode === 'sprite' ? 'image/png' : 'image/gif';
            const url = await readFileFromFFmpeg(ffmpeg, outputName, mime);
            setResultUrl(url);

            // Auto-download for "Realtime" feel
            if (shouldDownload) {
                if (mode === 'gif') {
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `edited_${Date.now()}.gif`;
                    a.click();
                } else if (mode === 'sprite') {
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `sprite_${Date.now()}.png`;
                    a.click();
                }
            }

            // Do NOT delete inputName (sourceFileName) to allow multi-preview without re-reading from File object
            // await ffmpeg.deleteFile(inputName);
            // await ffmpeg.deleteFile(outputName); // Keep strictly if we want to preview it too, but we auto-downloaded. 
            // Actually let's keep it for the preview URL to work.
            try { await ffmpeg.deleteFile('font.ttf'); } catch (e) { }

        } catch (e) {
            console.error(e);
            setErrorMessage(e instanceof Error ? e.message : "Unknown error occurred during processing");
        } finally {
            setIsProcessing(false);
            setIsSpriteWorker(false);
        }
    };

    if (engineStatus === 'error') {
        return (
            <div className="flex flex-col items-center justify-center p-8 space-y-4 animate-fade-in text-center">
                <AlertCircle size={32} className="text-red-500" />
                <h3 className="text-xl font-bold text-white">Engine Failed</h3>
                <p className="text-zinc-400">Failed to load GIF editor engine.</p>
                {errorMessage && (
                    <p className="text-red-400 text-sm font-mono bg-black/50 p-2 rounded max-w-lg mx-auto">
                        {errorMessage}
                    </p>
                )}
                <Button onClick={() => window.location.reload()} variant="secondary">Reload Page</Button>
            </div>
        );
    }

    if (engineStatus === 'loading') {
        return (
            <div className="flex flex-col items-center justify-center p-12 space-y-4 animate-fade-in text-center">
                <Loader2 size={32} className="text-indigo-500 animate-spin" />
                <p className="text-zinc-400">Loading GIF Editor Engine...</p>
            </div>
        );
    }

    const handleFileSelect = (f: FileData | FileData[]) => {
        const selected = Array.isArray(f) ? f[0] : f;
        if (!selected) return;
        select(selected);
    };

    if (!file) {
        return (
            <ToolShell
                icon={Film}
                title="GIF Editor"
                description="Add a GIF or Video to start editing."
                features={[
                    { icon: Crop, label: 'Crop & Resize', desc: 'Custom aspect ratios' },
                    { icon: RotateCw, label: 'Transform', desc: 'Rotate and flip' },
                    { icon: Type, label: 'Text Overlay', desc: 'Add captions' },
                    { icon: Grid, label: 'Sprite Sheet', desc: 'Convert to grid' },
                ]}
                file={file}
                accept="image/gif,video/*"
                uploadLabel="Add GIF/Video"
                onFileSelect={handleFileSelect}
                error={errorMessage || null}
            >
                <></>
            </ToolShell>
        );
    }

    const toolMeta = {
        crop: { icon: Crop, label: 'Crop Settings' },
        transform: { icon: RotateCw, label: 'Transform Settings' },
        text: { icon: Type, label: 'Text Settings' },
        trim: { icon: Scissors, label: 'Trim Settings' },
        sprite: { icon: Grid, label: 'Sprite Sheet' },
    }[activeTool];

    return (
        <ToolWorkspace maxWidth="max-w-7xl" className="animate-slide-up relative">
            {/* Tool Sidebar Rail */}
            <nav aria-label="Editor tools" className={`${isMobile ? 'order-3 w-full border-t flex-row justify-around py-2.5 px-2 overflow-x-auto' : 'order-1 w-16 border-r flex-col items-center py-5'} border-white/[0.08] flex gap-3 bg-zinc-950 shrink-0 custom-scrollbar`}>
                {([
                    { id: 'crop', icon: Crop, label: 'Crop' },
                    { id: 'transform', icon: RotateCw, label: 'Transform' },
                    { id: 'text', icon: Type, label: 'Text' },
                    { id: 'trim', icon: Scissors, label: 'Trim' },
                    { id: 'sprite', icon: Grid, label: 'Sprite Sheet' },
                ] as const).map(({ id, icon: ToolIcon, label }) => (
                    <button
                        key={id}
                        type="button"
                        aria-label={label}
                        aria-pressed={activeTool === id}
                        onClick={() => setActiveTool(id)}
                        className={`p-3 rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${activeTool === id ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 shadow-[0_4px_16px_rgba(79,70,229,0.15)]' : 'border border-transparent text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'}`}
                        title={label}
                    >
                        <ToolIcon size={20} aria-hidden="true" />
                    </button>
                ))}

                {!isMobile && (
                    <div className="mt-auto flex flex-col gap-3 items-center">
                        <button
                            type="button"
                            aria-label="Reset project"
                            onClick={() => { clear(); setResultUrl(null); }}
                            className="p-3 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-zinc-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            title="Reset"
                        >
                            <RefreshCcw size={18} aria-hidden="true" />
                        </button>
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400 mb-1">
                            <Settings size={18} aria-hidden="true" />
                        </div>
                    </div>
                )}
            </nav>

            {/* Settings Side Panel */}
            <aside className={`${isMobile ? 'order-2 w-full border-t max-h-[420px]' : 'order-2 w-80 lg:w-84 border-r h-full min-h-0'} border-white/[0.08] flex flex-col bg-zinc-950 shrink-0`}>
                <ToolSidebarHeader
                    icon={toolMeta.icon}
                    title={toolMeta.label}
                    onReset={isMobile ? () => { clear(); setResultUrl(null); } : undefined}
                    resetTitle="Reset"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-5 flex flex-col custom-scrollbar">
                    <div className="flex-1 space-y-6">
                        {activeTool === 'crop' && (
                            <div className="space-y-5 animate-fade-in">
                                <div className="space-y-2.5">
                                    <SectionLabel className="mb-0">Aspect Presets</SectionLabel>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const img = sourceImgRef.current || imgRef.current;
                                                if (!img) return;
                                                const width = img.naturalWidth || img.width;
                                                const height = img.naturalHeight || img.height;
                                                const size = Math.min(width, height) * 0.9;
                                                setCrop({ unit: '%', width: (size / width) * 100, height: (size / height) * 100, x: ((width - size) / 2 / width) * 100, y: ((height - size) / 2 / height) * 100 });
                                            }}
                                            className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 py-2.5 px-3 rounded-xl text-xs font-medium border border-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            Square (1:1)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const img = sourceImgRef.current || imgRef.current;
                                                if (!img) return;
                                                const width = img.naturalWidth || img.width;
                                                const height = img.naturalHeight || img.height;
                                                const targetRatio = 16 / 9;
                                                let w = width * 0.9;
                                                let h = w / targetRatio;
                                                if (h > height) { h = height * 0.9; w = h * targetRatio; }
                                                setCrop({ unit: '%', width: (w / width) * 100, height: (h / height) * 100, x: ((width - w) / 2 / width) * 100, y: ((height - h) / 2 / height) * 100 });
                                            }}
                                            className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 py-2.5 px-3 rounded-xl text-xs font-medium border border-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            Cinema (16:9)
                                        </button>
                                    </div>
                                </div>
                                <Button type="button" variant="secondary" onClick={() => setCrop(undefined)} className="w-full">
                                    Reset Crop
                                </Button>
                            </div>
                        )}

                        {activeTool === 'transform' && (
                            <div className="space-y-6 animate-fade-in">
                                <div className="space-y-2.5">
                                    <SectionLabel className="mb-0">Orientation</SectionLabel>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setRotation((r) => (r + 90) % 360)}
                                            className="bg-zinc-900 hover:bg-zinc-800 text-zinc-100 py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 border border-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <RotateCw size={15} aria-hidden="true" />
                                            <span className="text-xs font-medium">Rotate 90°</span>
                                        </button>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                aria-label="Flip horizontal"
                                                aria-pressed={flipH}
                                                onClick={() => setFlipH(!flipH)}
                                                className={`py-2.5 rounded-xl border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${flipH ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'}`}
                                            >
                                                <FlipHorizontal size={15} aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label="Flip vertical"
                                                aria-pressed={flipV}
                                                onClick={() => setFlipV(!flipV)}
                                                className={`py-2.5 rounded-xl border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${flipV ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'}`}
                                            >
                                                <FlipVertical size={15} aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <SectionLabel className="mb-0">Playback Speed</SectionLabel>
                                    <SegmentedControl<string>
                                        ariaLabel="Playback Speed"
                                        value={String(speed)}
                                        onChange={(v) => setSpeed(Number(v))}
                                        className="w-full grid grid-cols-3"
                                        options={[
                                            { id: '0.5', label: '0.5×' },
                                            { id: '1', label: '1×' },
                                            { id: '2', label: '2×' },
                                        ]}
                                    />
                                    <div className="p-3 bg-zinc-900/60 border border-white/[0.08] rounded-xl">
                                        <Toggle
                                            enabled={reverse}
                                            onChange={setReverse}
                                            label="Reverse Playback"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTool === 'text' && (
                            <div className="space-y-5 animate-fade-in">
                                <div className="space-y-2">
                                    <label htmlFor="gif-overlay-text" className="text-xs font-medium text-zinc-400 block">Overlay Text</label>
                                    <input
                                        id="gif-overlay-text"
                                        type="text"
                                        value={text}
                                        onChange={(e) => setText(e.target.value)}
                                        placeholder="Add caption..."
                                        className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-white text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <label htmlFor="gif-text-color" className="text-xs font-medium text-zinc-400 block">Color</label>
                                        <input
                                            id="gif-text-color"
                                            type="color"
                                            value={textColor}
                                            onChange={(e) => setTextColor(e.target.value)}
                                            className="w-full h-11 bg-zinc-900 border border-white/10 rounded-xl p-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="gif-text-size" className="text-xs font-medium text-zinc-400 block">Size (px)</label>
                                        <input
                                            id="gif-text-size"
                                            type="number"
                                            value={textSize}
                                            onChange={(e) => setTextSize(Number(e.target.value))}
                                            className="w-full h-11 bg-zinc-900 border border-white/10 rounded-xl px-3 text-white text-sm font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        />
                                    </div>
                                </div>
                                <SliderControl
                                    label="Vertical Position"
                                    value={textY}
                                    min={0}
                                    max={90}
                                    unit="%"
                                    onChange={setTextY}
                                />
                            </div>
                        )}

                        {activeTool === 'trim' && (
                            <div className="space-y-5 animate-fade-in">
                                <div className="flex justify-between items-center bg-zinc-900/60 p-3 rounded-xl border border-white/[0.08]">
                                    <span className="text-xs font-medium text-zinc-400">Selected Duration</span>
                                    <span className="text-xs text-white font-mono tabular-nums bg-zinc-950 border border-white/10 px-2.5 py-1 rounded-md">
                                        {(trimRange[1] - trimRange[0]).toFixed(1)}s
                                    </span>
                                </div>

                                {isProbing ? (
                                    <div className="flex flex-col items-center py-10 gap-3">
                                        <Loader2 className="animate-spin text-indigo-500" aria-hidden="true" />
                                        <span className="text-xs text-zinc-400">Detecting sequence…</span>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        <div className="px-1 pt-2">
                                            <Slider
                                                range min={0} max={duration} step={0.1} value={trimRange}
                                                onChange={(val) => setTrimRange(val as [number, number])}
                                                trackStyle={[{ backgroundColor: '#4f46e5' }]}
                                                handleStyle={[
                                                    { backgroundColor: '#ffffff', borderColor: '#4f46e5', borderWidth: 2, boxShadow: '0 0 10px rgba(79, 70, 229, 0.35)' },
                                                    { backgroundColor: '#ffffff', borderColor: '#4f46e5', borderWidth: 2, boxShadow: '0 0 10px rgba(79, 70, 229, 0.35)' }
                                                ]}
                                                railStyle={{ backgroundColor: '#27272a', height: 6 }}
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <div className="flex justify-between items-center">
                                                    <label htmlFor="gif-trim-start" className="text-[11px] font-medium text-zinc-400">Start (s)</label>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (videoRef.current) {
                                                                setTrimRange([videoRef.current.currentTime, trimRange[1]]);
                                                            }
                                                        }}
                                                        className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                    >
                                                        Set Current
                                                    </button>
                                                </div>
                                                <input
                                                    id="gif-trim-start"
                                                    type="number"
                                                    step="0.1"
                                                    value={trimRange[0].toFixed(1)}
                                                    onChange={(e) => setTrimRange([Number(e.target.value), trimRange[1]])}
                                                    className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <div className="flex justify-between items-center">
                                                    <label htmlFor="gif-trim-end" className="text-[11px] font-medium text-zinc-400">End (s)</label>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (videoRef.current) {
                                                                setTrimRange([trimRange[0], videoRef.current.currentTime]);
                                                            }
                                                        }}
                                                        className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                    >
                                                        Set Current
                                                    </button>
                                                </div>
                                                <input
                                                    id="gif-trim-end"
                                                    type="number"
                                                    step="0.1"
                                                    value={trimRange[1].toFixed(1)}
                                                    onChange={(e) => setTrimRange([trimRange[0], Number(e.target.value)])}
                                                    className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTool === 'sprite' && (
                            <div className="space-y-5 animate-fade-in text-center p-2">
                                <div className="w-14 h-14 bg-indigo-500/15 rounded-2xl flex items-center justify-center text-indigo-400 mx-auto border border-indigo-500/25">
                                    <Grid size={28} aria-hidden="true" />
                                </div>
                                <h4 className="text-white font-semibold text-sm">Convert to Sprite Sheet</h4>
                                <p className="text-xs text-zinc-400 leading-relaxed">
                                    Stitches up to 100 frames into a single PNG grid for game development and web animations.
                                </p>
                                <Button
                                    type="button"
                                    onClick={() => handleProcess('sprite', true)}
                                    disabled={isProcessing}
                                    className="w-full h-12"
                                >
                                    <Grid size={16} aria-hidden="true" />
                                    {isProcessing && isSpriteWorker ? 'Generating…' : 'Export Sprite Sheet'}
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* GIF Output options (apply to all tools) */}
                    <div className="space-y-3.5 pt-5 mt-5 border-t border-white/[0.08]">
                        <SectionLabel className="mb-0 flex items-center gap-2">
                            <Settings size={13} aria-hidden="true" /> GIF Output
                        </SectionLabel>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <span className="text-[11px] text-zinc-400 font-medium block">Loop</span>
                                <Select
                                    size="sm"
                                    value={loopCount}
                                    onChange={(val) => setLoopCount(Number(val))}
                                    options={[
                                        { value: 0, label: 'Infinite' },
                                        ...[1, 2, 3, 5].map(n => ({ value: n, label: `${n} play${n > 1 ? 's' : ''}` }))
                                    ]}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <span className="text-[11px] text-zinc-400 font-medium block">FPS</span>
                                <Select
                                    size="sm"
                                    value={gifFps}
                                    onChange={(val) => setGifFps(Number(val))}
                                    options={[
                                        { value: 0, label: 'Auto' },
                                        ...[5, 10, 12, 15, 20, 24].map(f => ({ value: f, label: `${f} fps` }))
                                    ]}
                                />
                            </div>
                        </div>
                        <div className="p-3 bg-zinc-900/60 border border-white/[0.08] rounded-xl" title="Higher quality GIF via palettegen + paletteuse with dithering">
                            <Toggle
                                enabled={paletteQuality}
                                onChange={setPaletteQuality}
                                label="High-Quality Palette"
                            />
                        </div>
                    </div>

                    <div className="mt-5 pt-5 border-t border-white/[0.08] space-y-2.5">
                        {errorMessage && (
                            <div className="p-3 bg-red-500/10 border border-red-500/25 rounded-xl text-xs text-red-400 font-mono text-center">
                                {errorMessage}
                            </div>
                        )}
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => handleProcess('gif', false)}
                            disabled={isProcessing}
                            className="w-full h-11"
                        >
                            <Play size={15} aria-hidden="true" />
                            Preview Changes
                        </Button>
                        <Button
                            type="button"
                            onClick={() => handleProcess('gif', true)}
                            disabled={isProcessing}
                            isLoading={isProcessing && !isSpriteWorker}
                            className="w-full h-12"
                        >
                            <Download size={16} aria-hidden="true" />
                            {isProcessing && !isSpriteWorker ? 'Processing…' : 'Download GIF'}
                        </Button>
                    </div>
                </div>
            </aside>

            {/* Main Preview Area */}
            <div role="region" aria-label="GIF editor stage" className={`${isMobile ? 'order-1 h-[42dvh] min-h-[240px] w-full' : 'order-3 flex-1 h-full min-h-0 p-8 md:p-10'} bg-[#09090b] dot-grid relative overflow-hidden flex items-center justify-center p-4`}>
                {!resultUrl ? (
                    <div className="relative z-10 max-w-full max-h-full drop-shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
                        {file.type.startsWith('video') ? (
                            <div className="relative group">
                                <video ref={videoRef} src={file.previewUrl} controls className="max-w-full max-h-[600px] rounded-2xl relative z-10" />
                                <div className="absolute inset-0 border border-white/10 rounded-2xl pointer-events-none z-20" />
                            </div>
                        ) : (
                            <div className="relative inline-block border border-white/10 rounded-2xl overflow-hidden bg-black group">
                                {text && (
                                    <div
                                        className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap pointer-events-none z-20 font-bold drop-shadow-lg"
                                        style={{
                                            bottom: `${textY}%`,
                                            color: textColor,
                                            fontSize: `${textSize}px`,
                                            textShadow: '0 2px 4px rgba(0,0,0,0.8), 0 0 20px rgba(0,0,0,0.4)',
                                            fontFamily: 'Unbounded, sans-serif'
                                        }}
                                    >
                                        {text}
                                    </div>
                                )}

                                <img ref={sourceImgRef} src={file.previewUrl} className="hidden" alt="" />

                                {activeTool === 'crop' ? (
                                    <ReactCrop crop={crop} onChange={(_, percentCrop) => setCrop(percentCrop)}>
                                        <img ref={imgRef} src={file.previewUrl} className="max-w-full max-h-[600px]" alt="Crop preview" />
                                    </ReactCrop>
                                ) : (
                                    crop && crop.width && crop.height ? (
                                        <div className="overflow-hidden relative max-h-[600px] inline-block">
                                            <div style={{
                                                width: `${100 / crop.width * 100}%`,
                                                height: `${100 / crop.height * 100}%`,
                                                marginLeft: `-${crop.x / crop.width * 100}%`,
                                                marginTop: `-${crop.y / crop.height * 100}%`,
                                                display: 'flex'
                                            }}>
                                                <img
                                                    src={file.previewUrl}
                                                    alt="Cropped preview"
                                                    className="w-full h-full object-contain"
                                                    style={{ transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})` }}
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <img
                                            src={file.previewUrl}
                                            alt="GIF preview"
                                            className="max-w-full max-h-[600px] transition-transform duration-300"
                                            style={{ transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})` }}
                                        />
                                    )
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="relative z-10 text-center space-y-6 animate-fade-in flex flex-col items-center max-w-4xl">
                        <div className="bg-indigo-500/15 text-indigo-300 px-4 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-wider border border-indigo-500/30">
                            Process Complete
                        </div>
                        <div className="relative group">
                            <div className="absolute -inset-2 bg-indigo-500/15 rounded-3xl blur-xl opacity-60 pointer-events-none" />
                            <img src={resultUrl} alt="Edited result" className="relative max-w-full max-h-[520px] rounded-2xl shadow-2xl bg-black border border-white/10" />
                        </div>
                        <div className="flex gap-3">
                            <Button type="button" variant="secondary" onClick={() => setResultUrl(null)} className="px-6 h-12">
                                <ArrowLeft size={16} aria-hidden="true" />
                                Edit More
                            </Button>
                            <Button
                                type="button"
                                className="px-6 h-12"
                                onClick={() => {
                                    const a = document.createElement('a');
                                    a.href = resultUrl;
                                    a.download = activeTool === 'sprite' ? 'sprite.png' : 'edited.gif';
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                }}
                            >
                                <Download size={16} aria-hidden="true" />
                                Download Final
                            </Button>
                        </div>
                    </div>
                )}

                {isProcessing && (
                    <div className="absolute inset-0 bg-zinc-950/85 backdrop-blur-md flex flex-col items-center justify-center z-50 animate-fade-in">
                        <div className="relative w-16 h-16">
                            <div className="w-16 h-16 border-4 border-indigo-500/20 rounded-full" />
                            <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin absolute top-0 left-0" />
                        </div>
                        <p className="mt-5 text-white font-semibold tracking-wider uppercase text-xs">
                            {isSpriteWorker ? 'Generating Grid…' : 'Processing GIF…'}
                        </p>
                    </div>
                )}
            </div>
        </ToolWorkspace>
    );
};
