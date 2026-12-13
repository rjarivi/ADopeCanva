/// <reference lib="dom" />
import React, { useState, useRef, useEffect } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { FileData } from '../../types';
import { Minimize2, Download, RefreshCcw, Zap, AlertCircle, Loader2 } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { getFFmpeg, writeFileToFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { SectionLabel, SliderControl } from '../../components/EditorControls';

export const GifCompressor: React.FC = () => {
    const { file, select, clear } = useToolFile();
    const [isProcessing, setIsProcessing] = useState(false);
    const [resultUrl, setResultUrl] = useState<string | null>(null);
    const [resultSize, setResultSize] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [errorMessage, setErrorMessage] = useState<string>('');

    // Compression Settings
    const [level, setLevel] = useState(50); // 0 (None) to 100 (Max)
    const [resizeWidth, setResizeWidth] = useState(480); // 0 = keep source width
    const [fps, setFps] = useState(15); // 0 = keep source frame rate

    const ffmpegRef = useRef<FFmpeg | null>(null);

    // Persistence State
    const [isSourceReady, setIsSourceReady] = useState(false);
    const [sourceFileName, setSourceFileName] = useState<string | null>(null);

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
            const preload = async () => {
                const ff = ffmpegRef.current;
                if (!ff) return;
                const name = 'compress_source.gif';
                try {
                    await writeFileToFFmpeg(ff, name, file.file);
                    setSourceFileName(name);
                    setIsSourceReady(true);
                } catch (e) {
                    console.error("Failed to preload gif", e);
                }
            };
            preload();
        } else if (!file) {
            setIsSourceReady(false);
            setSourceFileName(null);
        }
    }, [file, engineStatus]);

    const handleCompress = async () => {
        if (!file || !ffmpegRef.current) return;
        setIsProcessing(true);
        setProgress(0);
        const ffmpeg = ffmpegRef.current;
        const outputName = 'compress_output.gif';
        setResultUrl(null);

        // Progress Handler
        const onProgress = ({ progress }: { progress: number }) => {
            if (progress >= 0 && progress <= 1) {
                setProgress(Math.round(progress * 100));
            }
        };
        ffmpeg.on('progress', onProgress);

        try {
            // Single source name — the preloaded file is reused across
            // re-compress runs (rewritten on file change, same MEMFS slot).
            let activeInput = sourceFileName;

            if (!isSourceReady || !activeInput) {
                activeInput = 'compress_source.gif';
                await writeFileToFFmpeg(ffmpeg, activeInput, file.file);
                setSourceFileName(activeInput);
                setIsSourceReady(true);
            }

            // Final check
            try {
                await ffmpeg.readFile(activeInput);
            } catch (e) {
                await writeFileToFFmpeg(ffmpeg, activeInput, file.file);
            }

            // Level 0: 256 colors, 1.0 scale
            // Level 100: 16 colors, 0.3 scale
            const maxColors = Math.max(8, Math.round(256 - (level / 100) * 240));
            const scaleFactor = Math.max(0.3, 1 - (level / 100) * 0.7);

            // Build filter chain: optional fps cap + explicit width (independent controls) or proportional scale
            const filterParts: string[] = [];
            if (fps > 0) filterParts.push(`fps=${fps}`);
            if (resizeWidth > 0) {
                filterParts.push(`scale=${resizeWidth}:-2:flags=lanczos`);
            } else {
                filterParts.push(`scale=iw*${scaleFactor}:-1:flags=lanczos`);
            }
            filterParts.push('split[s0][s1];[s0]palettegen=max_colors=' + maxColors + ':stats_mode=full[p];[s1][p]paletteuse=dither=bayer:bayer_scale=1');
            const filter = filterParts.join(',');

            const threads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
                ? Math.min(navigator.hardwareConcurrency, 4).toString()
                : '2';

            await ffmpeg.exec([
                '-y',
                '-i', activeInput,
                '-threads', threads,
                '-vf', filter,
                '-loop', '0',
                outputName
            ]);

            const data = await ffmpeg.readFile(outputName);
            const blob = new Blob([data as any], { type: 'image/gif' });

            // Final check: if the output is somehow larger (rare with these settings), 
            // the user at least sees the comparison.

            const url = URL.createObjectURL(blob);
            setResultUrl(url);
            setResultSize((blob.size / 1024 / 1024).toFixed(2) + ' MB');

        } catch (e) {
            console.error(e);
            setErrorMessage(`Compression failed: ${e instanceof Error ? e.message : 'Unknown error'}`);
        } finally {
            ffmpeg.off('progress', onProgress);
            // Delete the output only. The preloaded source is intentionally
            // cached under a constant name for re-compress runs (overwritten
            // on file change, so MEMFS cannot accumulate).
            try { await ffmpeg.deleteFile(outputName); } catch (e) {}
            setIsProcessing(false);
            setProgress(0);
        }
    };

    if (engineStatus === 'error') {
        return (
            <div className="flex flex-col items-center justify-center p-8 space-y-4 animate-fade-in text-center">
                <AlertCircle size={32} className="text-red-500" />
                <h3 className="text-xl font-bold text-white">Engine Failed</h3>
                <p className="text-zinc-400">Failed to load GIF engine.</p>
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
                <p className="text-zinc-400">Loading GIF Engine...</p>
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
                icon={Minimize2}
                title="GIF Compressor"
                description="Reduce GIF file size efficiently without losing quality."
                features={[
                    { icon: Minimize2, label: 'Smart Shrink', desc: 'Optimize palette' },
                    { icon: Zap, label: 'Fast Engine', desc: 'Local processing' },
                    { icon: Download, label: 'Quick Save', desc: 'Instant download' },
                    { icon: RefreshCcw, label: 'Adjustable', desc: 'Custom compression' },
                ]}
                file={file}
                accept="image/gif"
                uploadLabel="Add GIF"
                onFileSelect={handleFileSelect}
                error={errorMessage || null}
            >
                <></>
            </ToolShell>
        );
    }

    return (
        <ToolWorkspace maxWidth="max-w-6xl">

            {/* 1. Settings Panel */}
            <ToolSidebar side="left">
                <ToolSidebarHeader
                    icon={Minimize2}
                    title="Optimize"
                    onReset={() => { clear(); setResultUrl(null); setResultSize(null); }}
                    resetTitle="Reset GIF"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar">
                    <div className="space-y-5 animate-fade-in">
                        <section className="space-y-3">
                            <SliderControl
                                label="Compression Level"
                                value={level}
                                min={0}
                                max={90}
                                step={5}
                                unit="%"
                                onChange={(lv) => {
                                    setLevel(lv);
                                    // Level doubles as a quick preset for the independent width/fps controls
                                    setResizeWidth(lv < 20 ? 640 : lv < 50 ? 480 : lv < 75 ? 360 : 240);
                                    setFps(lv < 50 ? 15 : 10);
                                    setResultUrl(null);
                                }}
                            />
                            <p className="text-[11px] text-zinc-400 leading-relaxed">
                                Higher levels reduce file size and preset Width &amp; FPS below.
                            </p>
                        </section>

                        {/* Independent resize + fps controls */}
                        <section className="space-y-4">
                            <SectionLabel className="mb-0">Fine Controls</SectionLabel>
                            <div className="space-y-1.5">
                                <span className="text-[11px] text-zinc-400 font-medium block">Resize Width</span>
                                <Select
                                    size="sm"
                                    value={resizeWidth}
                                    onChange={(val) => { setResizeWidth(Number(val)); setResultUrl(null); }}
                                    options={[
                                        { value: 0, label: 'Source Width', description: 'Keep original pixel width' },
                                        ...[160, 240, 360, 480, 640, 800].map(w => ({ value: w, label: `${w}px` }))
                                    ]}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <span className="text-[11px] text-zinc-400 font-medium block">Frame Rate (FPS)</span>
                                <Select
                                    size="sm"
                                    value={fps}
                                    onChange={(val) => { setFps(Number(val)); setResultUrl(null); }}
                                    options={[
                                        { value: 0, label: 'Source FPS', description: 'Keep original frame rate' },
                                        ...[5, 8, 10, 12, 15, 20, 24].map(f => ({ value: f, label: `${f} fps` }))
                                    ]}
                                />
                            </div>
                        </section>

                        <section className="bg-zinc-900/60 p-4 rounded-xl space-y-2.5 border border-white/[0.08]">
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-zinc-400">Source</span>
                                <span className="text-zinc-200 font-mono tabular-nums">{(file.file.size / 1024 / 1024).toFixed(2)} MB</span>
                            </div>
                            {resultSize && (
                                <div className="flex justify-between items-center text-xs pt-2 border-t border-white/[0.06]">
                                    <span className="text-zinc-400">Output</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-indigo-400 font-bold font-mono tabular-nums">{resultSize}</span>
                                        <span className="text-[11px] bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded font-semibold tabular-nums">
                                            -{Math.round((1 - parseFloat(resultSize) / (file.file.size / 1024 / 1024)) * 100)}%
                                        </span>
                                    </div>
                                </div>
                            )}
                        </section>

                        {!resultUrl ? (
                            <Button onClick={handleCompress} isLoading={isProcessing} disabled={isProcessing} className="w-full h-12">
                                {isProcessing ? (
                                    <span className="flex items-center gap-2 tabular-nums">
                                        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                                        Processing {progress}%
                                    </span>
                                ) : (
                                    <><Zap size={16} aria-hidden="true" /> Start Compression</>
                                )}
                            </Button>
                        ) : (
                            <div className="space-y-3 animate-slide-up">
                                <Button
                                    onClick={() => {
                                        const a = document.createElement('a');
                                        a.href = resultUrl!;
                                        a.download = 'compressed.gif';
                                        a.click();
                                    }}
                                    className="w-full h-12"
                                >
                                    <Download size={16} aria-hidden="true" /> Download GIF
                                </Button>
                                <Button
                                    variant="secondary"
                                    onClick={() => {
                                        clear();
                                        setResultUrl(null);
                                        setResultSize(null);
                                    }}
                                    className="w-full h-11"
                                >
                                    <RefreshCcw size={15} aria-hidden="true" /> Compress Another
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </ToolSidebar>

            {/* 3. Preview Area */}
            <ToolStage side="right">
                <div className="relative shadow-2xl transition-all duration-300 ease-out border border-white/[0.08] bg-zinc-900/40 rounded-2xl overflow-hidden w-full h-full max-w-2xl max-h-full aspect-square">
                    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-checkerboard flex items-center justify-center">
                        <img src={resultUrl || file.previewUrl} className={`max-w-full max-h-full object-contain transition-opacity duration-300 ${isProcessing ? 'opacity-30' : 'opacity-100'}`} alt="GIF Preview" />

                        {isProcessing && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/50 backdrop-blur-[2px]">
                                <div className="relative w-16 h-16 flex items-center justify-center mb-4">
                                    <div className="absolute inset-0 border-2 border-indigo-500/20 rounded-full" />
                                    <div
                                        className="absolute inset-0 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"
                                        style={{ animationDuration: '0.8s' }}
                                    />
                                    <span className="text-xs font-bold text-white font-mono tabular-nums">{progress}%</span>
                                </div>
                                <p className="text-xs text-indigo-300 font-medium">
                                    {progress < 100 ? 'Compressing…' : 'Finalizing…'}
                                </p>
                            </div>
                        )}
                        <div className="absolute top-3 left-3 flex gap-2">
                            <span className="bg-indigo-600/90 text-[11px] text-white px-2.5 py-1 rounded-lg font-semibold uppercase tracking-wider backdrop-blur-md border border-indigo-400/25">{resultUrl ? 'Compressed' : 'Original'}</span>
                            <span className="bg-zinc-950/80 text-[11px] text-zinc-300 px-2.5 py-1 rounded-lg font-semibold uppercase tracking-wider backdrop-blur-md border border-white/10">Preview</span>
                        </div>
                    </div>
                </div>
            </ToolStage>
        </ToolWorkspace>
    );
};
