/// <reference lib="dom" />
import React, { useState, useEffect, useRef } from 'react';
import { FileUploader } from '../../components/FileUploader';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { useObjectUrlState } from '../../hooks/useObjectUrl';
import { Music, Video, Volume2, Download, CheckCircle, RefreshCcw, Trash2, ArrowRight, AlertCircle, Loader2, Settings } from 'lucide-react';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SectionLabel, SliderControl } from '../../components/EditorControls';

export const AudioReplacer: React.FC = () => {
    const video = useToolFile();
    const audio = useToolFile();
    const videoFile = video.file;
    const audioFile = audio.file;
    const [outputFormat, setOutputFormat] = useState('MP4');
    const [offsetMs, setOffsetMs] = useState(0);
    const [gainDb, setGainDb] = useState(0);
    const [keepVideoLength, setKeepVideoLength] = useState(true);
    const [mixOriginal, setMixOriginal] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isDone, setIsDone] = useState(false);
    const [progress, setProgress] = useState(0);
    const [processingError, setProcessingError] = useState<string>('');
    const [resultUrl, setResultUrl] = useObjectUrlState();
    const [sourceVideoUrl, setSourceVideoUrl] = useState<string | null>(null);
    const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [errorMessage, setErrorMessage] = useState<string>('');
    const ffmpegRef = useRef<FFmpeg | null>(null);

    // Object URL for source video preview
    useEffect(() => {
        if (!videoFile) { setSourceVideoUrl(null); return; }
        const url = URL.createObjectURL(videoFile.file);
        setSourceVideoUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [videoFile]);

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

    const handleProcess = async () => {
        if (!videoFile || !audioFile || !ffmpegRef.current) return;

        setIsProcessing(true);
        setIsDone(false);
        setResultUrl(null);
        setProcessingError('');
        setProgress(0);
        const ffmpeg = ffmpegRef.current;

        // Extensions
        const vExt = videoFile.file.name.split('.').pop() || 'mp4';
        const aExt = audioFile.file.name.split('.').pop() || 'mp3';

        const vName = `input_v.${vExt}`;
        const aName = `input_a.${aExt}`;
        const outName = `output.${outputFormat.toLowerCase()}`;

        const onProgress = ({ progress }: { progress: number }) => {
            if (progress >= 0 && progress <= 1) {
                setProgress(Math.round(progress * 100));
            }
        };
        ffmpeg.on('progress', onProgress);

        try {
            await writeFileToFFmpeg(ffmpeg, vName, videoFile.file);
            await writeFileToFFmpeg(ffmpeg, aName, audioFile.file);

            // AVI containers need a compatible audio codec
            const usePcm = outputFormat.toUpperCase() === 'AVI';
            const audioCodec = usePcm ? 'libmp3lame' : 'aac';

            // Filters applied to the NEW audio track
            const aFilters: string[] = [];
            if (gainDb !== 0) aFilters.push(`volume=${gainDb.toFixed(1)}dB`);
            if (offsetMs > 0) aFilters.push(`adelay=${Math.round(offsetMs)}:all=1`);

            let args: string[] = ['-y', '-i', vName, '-i', aName];

            if (mixOriginal) {
                // Blend original + new; duration follows the ORIGINAL audio (≈ video length)
                const filterComplex = `[1:a]${aFilters.length > 0 ? aFilters.join(',') + ',' : ''}anull[nw];[0:a][nw]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[aout]`;
                args = args.concat('-filter_complex', filterComplex, '-map', '0:v:0', '-map', '[aout]');
            } else {
                // Padded replacement keeps the video length: apad makes audio endless, -shortest caps at video
                if (keepVideoLength) aFilters.push('apad');
                if (aFilters.length > 0) args = args.concat('-af', aFilters.join(','));
                args = args.concat('-map', '0:v:0', '-map', '1:a:0');
            }

            args = args.concat('-c:v', 'copy', '-c:a', audioCodec, '-shortest', outName);

            const exitCode = await ffmpeg.exec(args);
            if (exitCode !== 0) throw new Error(`Audio replacement failed with FFmpeg code ${exitCode}`);

            const url = await readFileFromFFmpeg(ffmpeg, outName, `video/${outputFormat.toLowerCase()}`);
            setResultUrl(url);
            setIsDone(true);

        } catch (e) {
            console.error(e);
            setProcessingError((e as Error).message || 'Processing failed. Check formats and retry.');
        } finally {
            ffmpeg.off('progress', onProgress);
            try {
                await ffmpeg.deleteFile(vName);
                await ffmpeg.deleteFile(aName);
                await ffmpeg.deleteFile(outName);
            } catch (err) {
                // Ignore cleanup errors
            }
            setIsProcessing(false);
        }
    };

    const handleDownload = () => {
        if (!resultUrl) return;
        const a = document.createElement('a');
        a.href = resultUrl;
        const nameWithoutExt = videoFile?.file.name.substring(0, videoFile.file.name.lastIndexOf('.')) || 'video';
        a.download = `${nameWithoutExt}_newaudio.${outputFormat.toLowerCase()}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    const resetAll = () => {
        video.clear();
        audio.clear();
        setIsDone(false);
        setResultUrl(null);
        setProgress(0);
        setProcessingError('');
        setKeepVideoLength(true);
        setMixOriginal(false);
        setOffsetMs(0);
        setGainDb(0);
    };

    if (engineStatus === 'error') {
        return (
            <div className="flex flex-col items-center justify-center h-64 text-center space-y-4 animate-fade-in">
                <div className="bg-red-500/10 p-4 rounded-full text-red-500">
                    <AlertCircle size={32} />
                </div>
                <h3 className="text-xl font-bold text-white">Engine Failed</h3>
                <p className="text-zinc-400 max-w-md">The audio/video engine could not load.</p>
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
            <div className="flex flex-col items-center justify-center h-64 text-center space-y-4 animate-fade-in">
                <Loader2 size={32} className="animate-spin text-indigo-500" />
                <p className="text-zinc-400">Loading Engine...</p>
            </div>
        );
    }

    const handleVideoSelect = (f: FileData | FileData[]) => {
        const selected = Array.isArray(f) ? f[0] : f;
        if (!selected) return;
        video.select(selected);
    };

    const handleAudioSelect = (f: FileData | FileData[]) => {
        const selected = Array.isArray(f) ? f[0] : f;
        if (!selected) return;
        audio.select(selected);
    };

    // Step 1: Upload Video
    if (!videoFile) {
        return (
            <ToolShell
                icon={RefreshCcw}
                title="Audio Replacer"
                description="Swap audio tracks in any video instantly."
                features={[
                    { icon: Video, label: 'Video Source', desc: 'Any video format' },
                    { icon: Music, label: 'New Audio', desc: 'Replace track' },
                    { icon: Volume2, label: 'Clear Sound', desc: 'High fidelity output' },
                    { icon: RefreshCcw, label: 'Fast Merge', desc: 'Instant swap' },
                ]}
                file={videoFile}
                accept="video/*"
                uploadLabel="Add Source Video"
                uploadDescription="Select the video you want to edit (MP4, MOV, AVI)"
                onFileSelect={handleVideoSelect}
                error={errorMessage || processingError || null}
            >
                <></>
            </ToolShell>
        );
    }

    // Step 2: Add Audio
    if (!audioFile) {
        return (
            <div className="max-w-3xl mx-auto space-y-6 animate-slide-up">
                <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold text-white flex items-center gap-3 font-unbounded">
                        <Music size={24} className="text-indigo-400" aria-hidden="true" /> Select Audio
                    </h2>
                    <Button type="button" variant="ghost" size="sm" onClick={() => video.clear()}>
                        Back to Video
                    </Button>
                </div>

                {/* Video Summary Card */}
                <div className="bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-4 flex items-center gap-4">
                    <div className="w-12 h-12 bg-zinc-800 rounded-xl flex items-center justify-center text-zinc-300 shrink-0">
                        <Video size={22} aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Selected Video</p>
                        <h3 className="text-white font-medium truncate">{videoFile.file.name}</h3>
                    </div>
                    <button
                        type="button"
                        aria-label="Remove video"
                        onClick={() => video.clear()}
                        className="p-2 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-red-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    >
                        <Trash2 size={18} aria-hidden="true" />
                    </button>
                </div>

                <div className="p-6 md:p-8 bg-zinc-900/60 rounded-2xl border border-white/[0.08]">
                    <FileUploader
                        onFileSelect={handleAudioSelect}
                        accept="audio/*"
                        label="Add New Audio Track"
                        description="Select the audio to insert (MP3, WAV, AAC)"
                    />
                </div>
            </div>
        );
    }

    // Step 3: Configure & Process
    return (
        <ToolWorkspace maxWidth="max-w-6xl" className="animate-slide-up">
            {/* Configuration Panel */}
            <ToolSidebar side="left" className="lg:w-96">
                <ToolSidebarHeader
                    icon={Settings}
                    title="Configuration"
                    onReset={isProcessing ? undefined : resetAll}
                    resetTitle="Reset All"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 space-y-5 custom-scrollbar">
                    {/* File List */}
                    <div className="space-y-2.5">
                        <div className="flex items-center gap-3 p-3 bg-zinc-900/60 rounded-xl border border-white/[0.08]">
                            <Video className="text-indigo-400 shrink-0" size={18} aria-hidden="true" />
                            <div className="flex-1 min-w-0">
                                <p className="text-[11px] text-zinc-400">Video Source</p>
                                <p className="text-xs font-medium text-zinc-200 truncate">{videoFile.file.name}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-3 bg-zinc-900/60 rounded-xl border border-white/[0.08]">
                            <Music className="text-indigo-400 shrink-0" size={18} aria-hidden="true" />
                            <div className="flex-1 min-w-0">
                                <p className="text-[11px] text-zinc-400">New Audio Track</p>
                                <p className="text-xs font-medium text-zinc-200 truncate">{audioFile.file.name}</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Change audio track"
                                onClick={() => audio.clear()}
                                disabled={isProcessing}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                title="Change Audio"
                            >
                                <RefreshCcw size={14} aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    <div className="h-px bg-white/[0.08]" />

                    {/* Output Format */}
                    <div className="space-y-2">
                        <SectionLabel className="mb-0">Output Format</SectionLabel>
                        <SegmentedControl<string>
                            ariaLabel="Output Format"
                            value={outputFormat}
                            onChange={(fmt) => {
                                if (!isProcessing && !isDone) setOutputFormat(fmt);
                            }}
                            className="w-full grid grid-cols-4"
                            options={[
                                { id: 'MP4', label: 'MP4' },
                                { id: 'MOV', label: 'MOV' },
                                { id: 'AVI', label: 'AVI' },
                                { id: 'MKV', label: 'MKV' },
                            ]}
                        />
                    </div>

                    <div className="h-px bg-white/[0.08]" />

                    {/* New Audio Processing */}
                    <div className="space-y-4">
                        <SectionLabel className="mb-0 flex items-center gap-2">
                            <Volume2 size={14} className="text-indigo-400" aria-hidden="true" /> New Audio
                        </SectionLabel>

                        <div className="space-y-1">
                            <SliderControl
                                label="Start Offset"
                                value={Number((offsetMs / 1000).toFixed(1))}
                                min={0}
                                max={10}
                                step={0.1}
                                unit="s"
                                onChange={(sec) => {
                                    if (!isProcessing) setOffsetMs(Math.round(sec * 1000));
                                }}
                            />
                            <p className="text-[11px] text-zinc-400">Delays the new audio track relative to the video start.</p>
                        </div>

                        <SliderControl
                            label="Volume Gain"
                            value={gainDb}
                            min={-24}
                            max={24}
                            step={0.5}
                            unit=" dB"
                            onChange={(v) => {
                                if (!isProcessing) setGainDb(v);
                            }}
                        />

                        <div className="space-y-2.5">
                            <div className="p-3 bg-zinc-900/60 border border-white/[0.08] rounded-xl space-y-1.5">
                                <Toggle
                                    enabled={keepVideoLength}
                                    onChange={(val) => { if (!isProcessing) setKeepVideoLength(val); }}
                                    label="Keep Video Length"
                                />
                                <p className="text-[11px] text-zinc-400 leading-relaxed">
                                    {keepVideoLength
                                        ? 'Audio is padded so output always matches the full video duration.'
                                        : 'Output ends when either stream ends (shorter audio truncates video).'}
                                </p>
                            </div>

                            <div className="p-3 bg-zinc-900/60 border border-white/[0.08] rounded-xl space-y-1.5">
                                <Toggle
                                    enabled={mixOriginal}
                                    onChange={(val) => { if (!isProcessing) setMixOriginal(val); }}
                                    label="Mix With Original"
                                />
                                {mixOriginal && (
                                    <p className="text-[11px] text-zinc-400">
                                        Requires the source video to contain an audio stream.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {processingError && (
                        <div className="bg-red-500/10 border border-red-500/25 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2 animate-fade-in">
                            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                            <span className="break-all">{processingError}</span>
                        </div>
                    )}
                </div>

                <div className="p-4 border-t border-white/[0.08] bg-zinc-950 shrink-0">
                    <Button type="button" className="w-full h-12" onClick={handleProcess} isLoading={isProcessing} disabled={isDone}>
                        {isDone ? 'Completed' : 'Replace Audio'}
                    </Button>
                </div>
            </ToolSidebar>

            {/* Preview/Result Panel */}
            <ToolStage side="right" className="flex-col">
                {isProcessing ? (
                    <div className="text-center space-y-4 z-10 animate-fade-in p-8 w-full max-w-xs">
                        <div className="relative w-20 h-20 mx-auto">
                            <div className="absolute inset-0 border-4 border-zinc-800 rounded-full" />
                            <div className="absolute inset-0 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                        <p className="text-zinc-200 font-medium">Merging tracks…</p>
                        <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${progress}%` }} />
                        </div>
                        <p className="text-xs text-zinc-400 font-mono tabular-nums">{Math.max(progress, 1)}%</p>
                    </div>
                ) : isDone ? (
                    <div className="text-center space-y-5 z-10 animate-slide-up p-4 md:p-6 w-full max-w-2xl">
                        <div className="w-14 h-14 bg-emerald-500/15 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                            <CheckCircle size={28} aria-hidden="true" />
                        </div>
                        <video
                            src={resultUrl ?? undefined}
                            controls
                            className="w-full rounded-2xl border border-white/10 bg-black max-h-[360px]"
                        />
                        <div className="flex gap-3 justify-center">
                            <Button type="button" variant="secondary" onClick={resetAll}>Edit Another</Button>
                            <Button type="button" onClick={handleDownload}>
                                <Download size={16} aria-hidden="true" /> Download
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="text-center z-10 space-y-4 p-4 md:p-8 w-full max-w-md">
                        {sourceVideoUrl && (
                            <video
                                src={sourceVideoUrl}
                                controls
                                className="w-full rounded-2xl border border-white/10 bg-black max-h-[300px]"
                            />
                        )}
                        <div className={`flex items-center justify-center gap-4 text-zinc-500 ${sourceVideoUrl ? 'opacity-70' : ''}`}>
                            <Video size={36} aria-hidden="true" />
                            <ArrowRight size={18} aria-hidden="true" />
                            <Music size={36} aria-hidden="true" />
                        </div>
                        <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                            Ready to merge. Review your settings and click &ldquo;Replace Audio&rdquo; to start.
                        </p>
                    </div>
                )}
            </ToolStage>
        </ToolWorkspace>
    );
};
