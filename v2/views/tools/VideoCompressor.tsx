/// <reference lib="dom" />
import React, { useState, useRef, useEffect } from 'react';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import { Minimize2, Download, RefreshCcw, Zap, AlertCircle, Loader2, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { getFFmpeg, writeFileToFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { useObjectUrlState } from '../../hooks/useObjectUrl';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SectionLabel, SliderControl } from '../../components/EditorControls';

export const VideoCompressor: React.FC = () => {
    const { file, select, clear } = useToolFile();
    const [isProcessing, setIsProcessing] = useState(false);
    const [resultUrl, setResultUrl] = useObjectUrlState();
    const [resultSize, setResultSize] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [errorMessage, setErrorMessage] = useState<string>('');

    // Compression Settings
    const [crf, setCrf] = useState(28); // 18 (Best) to 51 (Worst), Default 23/28
    const [preset, setPreset] = useState('ultrafast');
    const [resizeScale, setResizeScale] = useState(100); // Percentage
    const [muteAudio, setMuteAudio] = useState(false);
    const [fpsCap, setFpsCap] = useState(0); // 0 = keep source frame rate

    const ffmpegRef = useRef<FFmpeg | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(true);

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

    const handleCompress = async () => {
        if (!file || !ffmpegRef.current) return;
        setIsProcessing(true);
        setProgress(0);
        const ffmpeg = ffmpegRef.current;
        const inputExt = file.file.name.split('.').pop() || 'mp4';
        const inputName = `input.${inputExt}`;
                const outputName = 'compressed.mp4';
                setResultUrl(null);

        // Progress Handler
        const onProgress = ({ progress }: { progress: number }) => {
            if (progress >= 0 && progress <= 1) {
                setProgress(Math.round(progress * 100));
            }
        };
        ffmpeg.on('progress', onProgress);

        try {
            await writeFileToFFmpeg(ffmpeg, inputName, file.file);

            const threads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
                ? Math.min(navigator.hardwareConcurrency, 4).toString()
                : '2';

            const args = [
                '-y',
                '-i', inputName,
                '-c:v', 'libx264',
                '-pix_fmt', 'yuv420p',
                '-crf', crf.toString(),
                '-preset', preset,
                '-threads', threads,
            ];

            // Mute audio: drop the audio stream entirely instead of re-encoding it
            if (muteAudio) {
                args.push('-an');
            } else {
                args.push('-c:a', 'aac', '-b:a', '128k');
            }

            // FPS cap option: 0 = Source frame rate (don't force -r)
            if (fpsCap > 0) {
                args.push('-r', String(fpsCap));
            }

            if (resizeScale < 100) {
                args.push('-vf', `scale=trunc(iw*${resizeScale / 100}/2)*2:-2`);
            }

            args.push(outputName);

            await ffmpeg.exec(args);

            const data = await ffmpeg.readFile(outputName);
            const blob = new Blob([data as any], { type: 'video/mp4' });

            const url = URL.createObjectURL(blob);
            setResultUrl(url);
            setResultSize((blob.size / 1024 / 1024).toFixed(2) + ' MB');

            await ffmpeg.deleteFile(inputName);
            await ffmpeg.deleteFile(outputName);

        } catch (e) {
            console.error(e);
            alert("Compression failed. Try a different preset or format.");
        } finally {
            ffmpeg.off('progress', onProgress);
            setIsProcessing(false);
            setProgress(0);
        }
    };

    const togglePlay = () => {
        if (videoRef.current) {
            if (isPlaying) videoRef.current.pause();
            else videoRef.current.play();
            setIsPlaying(!isPlaying);
        }
    };

    if (engineStatus === 'error') {
        return (
            <div className="flex flex-col items-center justify-center p-8 space-y-4 animate-fade-in text-center">
                <AlertCircle size={32} className="text-red-500" />
                <h3 className="text-xl font-bold text-white">Engine Failed</h3>
                <p className="text-zinc-400">Failed to load Video engine.</p>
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
                <p className="text-zinc-400 font-medium">Booting Video Engine (WASM)...</p>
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
                title="Video Compressor"
                description="Reduce video file size without significant quality loss. All processing happens in your browser."
                features={[
                    { icon: Minimize2, label: 'High Compression', desc: 'CRF Optimization' },
                    { icon: Zap, label: 'Fast Export', desc: 'Ultrafast encoding' },
                    { icon: RefreshCcw, label: 'Local Only', desc: '100% Privacy' },
                    { icon: Download, label: 'Universal', desc: 'MP4 (H.264) Output' },
                ]}
                file={file}
                accept="video/*"
                uploadLabel="Add Video"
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
                    title="Configuration"
                    onReset={() => { clear(); setResultUrl(null); setResultSize(null); }}
                    resetTitle="Reset Video"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar space-y-5">
                    {/* Compression Intensity */}
                    <section className="space-y-2">
                        <SliderControl
                            label={`Compression (${crf === 23 ? 'Standard' : crf > 30 ? 'High' : 'Low'})`}
                            value={crf}
                            min={18}
                            max={51}
                            unit=" CRF"
                            onChange={(v) => {
                                setCrf(v);
                                setResultUrl(null);
                            }}
                        />
                        <div className="flex justify-between px-1 text-[11px] text-zinc-500 font-medium">
                            <span>Best Quality (18)</span>
                            <span>Smallest Size (51)</span>
                        </div>
                    </section>

                    {/* Resolution Scaling */}
                    <section className="space-y-2">
                        <div className="flex justify-between items-center">
                            <SectionLabel className="mb-0">Resolution Scale</SectionLabel>
                            <span className="text-[11px] text-indigo-400 font-mono tabular-nums">{resizeScale}%</span>
                        </div>
                        <SegmentedControl<string>
                            ariaLabel="Resolution Scale"
                            value={String(resizeScale)}
                            onChange={(val) => { setResizeScale(Number(val)); setResultUrl(null); }}
                            className="w-full grid grid-cols-4"
                            options={[
                                { id: '25', label: '25%' },
                                { id: '50', label: '50%' },
                                { id: '75', label: '75%' },
                                { id: '100', label: 'Original' },
                            ]}
                        />
                    </section>

                    {/* Mute + FPS cap options */}
                    <section className="space-y-4">
                        <div className="p-3 bg-zinc-900/60 rounded-xl border border-white/[0.08]">
                            <Toggle
                                enabled={muteAudio}
                                onChange={(val) => { setMuteAudio(val); setResultUrl(null); }}
                                label="Mute Audio Track"
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between items-center">
                                <SectionLabel className="mb-0">FPS Cap</SectionLabel>
                                <span className="text-[11px] text-indigo-400 font-mono tabular-nums">{fpsCap === 0 ? 'Source' : `${fpsCap} fps`}</span>
                            </div>
                            <SegmentedControl<string>
                                ariaLabel="FPS Cap"
                                value={String(fpsCap)}
                                onChange={(val) => { setFpsCap(Number(val)); setResultUrl(null); }}
                                className="w-full grid grid-cols-4"
                                options={[
                                    { id: '0', label: 'Auto' },
                                    { id: '24', label: '24' },
                                    { id: '30', label: '30' },
                                    { id: '60', label: '60' },
                                ]}
                            />
                        </div>
                    </section>

                    {/* Preset Quality */}
                    <section className="space-y-2">
                        <SectionLabel className="mb-0">Encoding Speed</SectionLabel>
                        <SegmentedControl<'ultrafast' | 'medium' | 'veryslow'>
                            ariaLabel="Encoding Speed"
                            value={preset as 'ultrafast' | 'medium' | 'veryslow'}
                            onChange={(p) => { setPreset(p); setResultUrl(null); }}
                            className="w-full grid grid-cols-3"
                            options={[
                                { id: 'ultrafast', label: 'Fastest' },
                                { id: 'medium', label: 'Balanced' },
                                { id: 'veryslow', label: 'Compact' },
                            ]}
                        />
                        <p className="text-[11px] text-zinc-400 px-0.5 leading-relaxed">
                            Faster encoding produces slightly larger files. Balanced is recommended for better efficiency.
                        </p>
                    </section>

                    {/* Stats Display */}
                    <section className="bg-zinc-900/60 p-4 rounded-xl border border-white/[0.08] space-y-3">
                        <div className="flex justify-between items-center text-xs">
                            <span className="text-zinc-400 font-medium">Source Size</span>
                            <span className="text-zinc-200 font-mono tabular-nums">{(file.file.size / 1024 / 1024).toFixed(2)} MB</span>
                        </div>
                        {resultSize && (
                            <div className="flex justify-between items-center text-xs pt-3 border-t border-white/[0.06] animate-fade-in">
                                <span className="text-zinc-400 font-medium">Compressed</span>
                                <div className="flex items-center gap-2">
                                    <span className="text-indigo-400 font-mono font-semibold tabular-nums">{resultSize}</span>
                                    <span className="bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums">
                                        -{Math.round((1 - parseFloat(resultSize) / (file.file.size / 1024 / 1024)) * 100)}%
                                    </span>
                                </div>
                            </div>
                        )}
                    </section>
                </div>

                <div className="p-4 border-t border-white/[0.08] bg-zinc-950/80 shrink-0">
                    {!resultUrl ? (
                        <Button
                            onClick={handleCompress}
                            isLoading={isProcessing}
                            disabled={isProcessing}
                            className="w-full h-12"
                        >
                            {isProcessing ? (
                                <span className="flex items-center gap-2 tabular-nums">
                                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                                    Compressing {progress}%
                                </span>
                            ) : (
                                <span className="flex items-center gap-2">
                                    <Zap size={16} aria-hidden="true" /> Run Compression
                                </span>
                            )}
                        </Button>
                    ) : (
                        <div className="space-y-2.5 animate-slide-up">
                            <Button
                                onClick={() => {
                                    const a = document.createElement('a');
                                    a.href = resultUrl!;
                                    a.download = `compressed_${file.file.name.replace(/\.[^/.]+$/, '')}.mp4`;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                }}
                                className="w-full h-12"
                            >
                                <Download size={16} aria-hidden="true" /> Download MP4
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
            </ToolSidebar>

            {/* 3. Preview Area */}
            <ToolStage side="right" className="flex-col">
                <div className="relative group w-full max-w-3xl aspect-video max-h-full rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl">
                    <video
                        ref={videoRef}
                        src={resultUrl || file.previewUrl}
                        className={`w-full h-full object-contain transition-all duration-500 ${isProcessing ? 'scale-95 opacity-20 blur-sm' : 'scale-100 opacity-100 blur-0'}`}
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        muted={isMuted}
                        loop
                        playsInline
                    />

                    {/* Progress Overlay */}
                    {isProcessing && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center z-30">
                            <div className="relative w-24 h-24 flex items-center justify-center mb-6">
                                <svg className="w-full h-full -rotate-90" aria-hidden="true">
                                    <circle cx="48" cy="48" r="44" stroke="rgba(79, 70, 229, 0.15)" strokeWidth="4" fill="transparent" />
                                    <circle
                                        cx="48" cy="48" r="44"
                                        stroke="#6366f1" strokeWidth="4" fill="transparent"
                                        strokeDasharray={276}
                                        strokeDashoffset={276 - (276 * progress) / 100}
                                        className="transition-all duration-300 ease-out"
                                        strokeLinecap="round"
                                    />
                                </svg>
                                <span className="absolute text-xl font-bold text-white font-unbounded tabular-nums">{progress}%</span>
                            </div>
                            <h3 className="text-xs font-semibold text-indigo-300">Compressing Video…</h3>
                            <p className="text-[11px] text-zinc-400 mt-1.5 font-medium">Processed locally in your browser</p>
                        </div>
                    )}

                    {/* Controls Overlay */}
                    {!isProcessing && (
                        <div className="absolute inset-x-0 bottom-0 p-4 md:p-5 bg-gradient-to-t from-black/85 via-black/40 to-transparent md:translate-y-2 md:opacity-0 group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100 transition-all duration-200">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <button
                                        type="button"
                                        aria-label={isPlaying ? 'Pause video' : 'Play video'}
                                        onClick={togglePlay}
                                        className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center text-white transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    >
                                        {isPlaying ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" className="ml-0.5" aria-hidden="true" />}
                                    </button>
                                    <div className="min-w-0 space-y-0.5">
                                        <p className="text-xs font-semibold text-white">{resultUrl ? 'Compressed Result' : 'Original Source'}</p>
                                        <p className="text-[11px] text-zinc-300 truncate">{file.file.name}</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
                                    onClick={() => setIsMuted(!isMuted)}
                                    className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center text-white transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                >
                                    {isMuted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Status Badge */}
                    <div className="absolute top-3 left-3 flex items-center gap-2 z-20">
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase tracking-wider backdrop-blur-md border ${resultUrl ? 'bg-indigo-600/90 text-white border-indigo-400/30' : 'bg-zinc-950/80 text-zinc-200 border-white/10'}`}>
                            {resultUrl ? 'Optimized' : 'Raw'}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-950/80 text-[11px] text-zinc-300 font-semibold uppercase tracking-wider backdrop-blur-md border border-white/10">
                            Viewer
                        </span>
                    </div>
                </div>

                <div className="mt-6 hidden md:flex items-center gap-6 justify-center">
                    <div className="px-3.5 py-1.5 rounded-full bg-zinc-900/70 border border-white/[0.08] text-[11px] text-zinc-400 font-medium">
                        End-to-End Local
                    </div>
                    <div className="px-3.5 py-1.5 rounded-full bg-zinc-900/70 border border-white/[0.08] text-[11px] text-zinc-400 font-medium">
                        Multi-core SIMD
                    </div>
                </div>
            </ToolStage>
        </ToolWorkspace>
    );
};
