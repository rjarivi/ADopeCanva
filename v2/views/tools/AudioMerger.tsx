/// <reference lib="dom" />
import React, { useState, useRef, useEffect } from 'react';
import { useObjectUrlState } from '../../hooks/useObjectUrl';
import { FileUploader } from '../../components/FileUploader';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import {
    ListMusic, Trash2, Download, AlertCircle,
    Play, Pause, ArrowUp, ArrowDown, Volume2, Sliders, RotateCcw,
    Layers, Loader2, Check, Disc, ArrowRight
} from 'lucide-react';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';

type ExportFormat = 'mp3' | 'wav' | 'aac' | 'm4a' | 'ogg';
type BitrateOption = '128k' | '192k' | '256k' | '320k';

interface TrackItem {
    id: string;
    fileData: FileData;
    audioUrl: string;
    duration: number;
    peaks: Float32Array | null;
    volume: number;
    trimStart: number;
    trimEnd: number;
}

function formatDuration(sec: number): string {
    if (!sec || isNaN(sec) || sec < 0) return '00:00.0';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 10);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms}`;
}

export const AudioMerger: React.FC = () => {

    // Tracks List State
    const [tracks, setTracks] = useState<TrackItem[]>([]);
    const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
    const previewAudioRef = useRef<HTMLAudioElement | null>(null);

    // Merge & Transition Settings
    const [gapDuration, setGapDuration] = useState(0);
    const [crossfade, setCrossfade] = useState(0);
    const [exportFormat, setExportFormat] = useState<ExportFormat>('mp3');
    const [exportBitrate, setExportBitrate] = useState<BitrateOption>('256k');
    const [masterVolume, setMasterVolume] = useState(100);
    const [channelLayout, setChannelLayout] = useState<'stereo' | 'mono'>('stereo');
    const [sampleRate, setSampleRate] = useState<'44100' | '48000' | '22050'>('44100');

    // Drag reorder
    const dragIndexRef = useRef<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

    // Processing & Output
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [statusText, setStatusText] = useState('');
    const [mergedUrl, setMergedUrl] = useObjectUrlState();
    const [mergedDuration, setMergedDuration] = useState<number>(0);
    const [mergedSize, setMergedSize] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Engine
    const ffmpegRef = useRef<FFmpeg | null>(null);
    const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');

    // Master Preview
    const masterAudioRef = useRef<HTMLAudioElement | null>(null);
    const [isMasterPlaying, setIsMasterPlaying] = useState(false);
    const [masterCurrentTime, setMasterCurrentTime] = useState(0);

    useEffect(() => {
        getFFmpeg()
            .then(ff => {
                ffmpegRef.current = ff;
                setEngineStatus('ready');
            })
            .catch((e) => {
                console.error('AudioMerger FFmpeg init error:', e);
                setEngineStatus('error');
            });
    }, []);

    // Decode track peaks
    const decodeTrack = async (fileData: FileData): Promise<TrackItem> => {
        const id = `track_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const url = URL.createObjectURL(fileData.file);
        let duration = 0;
        let peaks: Float32Array | null = null;

        let ctx: AudioContext | null = null;
        try {
            ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const buffer = await fileData.file.arrayBuffer();
            const audioBuffer = await ctx.decodeAudioData(buffer);
            duration = audioBuffer.duration;

            const channel = audioBuffer.getChannelData(0);
            const sampleCount = 120;
            const blockSize = Math.max(1, Math.floor(channel.length / sampleCount));
            peaks = new Float32Array(sampleCount);

            let max = 0.001;
            for (let i = 0; i < sampleCount; i++) {
                let p = 0;
                const start = i * blockSize;
                const end = Math.min(start + blockSize, channel.length);
                for (let j = start; j < end; j++) {
                    const abs = Math.abs(channel[j]);
                    if (abs > p) p = abs;
                }
                peaks[i] = p;
                if (p > max) max = p;
            }

            for (let i = 0; i < sampleCount; i++) {
                peaks[i] /= max;
            }
        } catch {
            duration = 10;
        } finally {
            if (ctx && ctx.state !== 'closed') await ctx.close();
        }

        return {
            id,
            fileData,
            audioUrl: url,
            duration,
            peaks,
            volume: 100,
            trimStart: 0,
            trimEnd: duration
        };
    };

    const handleFilesSelect = async (newFiles: FileData | FileData[]) => {
        const arr = Array.isArray(newFiles) ? newFiles : [newFiles];
        setError(null);
        setMergedUrl(null);
        const decodedTracks = await Promise.all(arr.map(decodeTrack));
        setTracks(prev => [...prev, ...decodedTracks]);
    };

    const removeTrack = (index: number) => {
        const removed = tracks[index];
        if (removed) {
            URL.revokeObjectURL(removed.audioUrl);
            if (activePreviewId === removed.id && previewAudioRef.current) {
                previewAudioRef.current.pause();
                setActivePreviewId(null);
            }
        }
        setTracks(prev => prev.filter((_, i) => i !== index));
        setMergedUrl(null);
    };

    const moveTrack = (from: number, to: number) => {
        if (to < 0 || to >= tracks.length) return;
        setTracks(prev => {
            const copy = [...prev];
            const [item] = copy.splice(from, 1);
            copy.splice(to, 0, item);
            return copy;
        });
        setMergedUrl(null);
    };

    const updateTrackVolume = (index: number, vol: number) => {
        setTracks(prev => prev.map((t, i) => i === index ? { ...t, volume: vol } : t));
        setMergedUrl(null);
    };

    const updateTrackTrim = (index: number, field: 'trimStart' | 'trimEnd', value: number) => {
        setTracks(prev => prev.map((t, i) => {
            if (i !== index) return t;
            const dur = t.duration || 0;
            let v = value;
            if (field === 'trimStart') {
                v = Math.max(0, Math.min(v, t.trimEnd - 0.1, dur - 0.1));
            } else {
                v = Math.min(dur, Math.max(v, t.trimStart + 0.1));
            }
            return { ...t, [field]: v };
        }));
        setMergedUrl(null);
    };

    const togglePreview = (track: TrackItem) => {
        if (activePreviewId === track.id) {
            if (previewAudioRef.current) {
                previewAudioRef.current.pause();
            }
            setActivePreviewId(null);
        } else {
            if (previewAudioRef.current) {
                previewAudioRef.current.pause();
                previewAudioRef.current.src = track.audioUrl;
                previewAudioRef.current.volume = Math.min(1, Math.max(0, (track.volume / 100) * (masterVolume / 100)));
                previewAudioRef.current.play().then(() => setActivePreviewId(track.id)).catch(console.error);
            }
        }
    };

    const estimatedTotalDuration = crossfade > 0
        ? Math.max(0.05, tracks.reduce((acc, t) => acc + (t.trimEnd - t.trimStart), 0) - (Math.max(0, tracks.length - 1) * crossfade))
        : tracks.reduce((acc, t) => acc + (t.trimEnd - t.trimStart), 0) + Math.max(0, tracks.length - 1) * gapDuration;

    const handleMerge = async () => {
        if (tracks.length < 2) {
            setError('Please add at least 2 audio tracks to merge.');
            return;
        }

        setIsProcessing(true);
        setProgress(0);
        setStatusText('Preparing audio buffers...');
        setError(null);
        setMergedUrl(null);

        const ffmpeg = ffmpegRef.current;
        if (!ffmpeg) {
            setError('Audio processing engine is not ready.');
            setIsProcessing(false);
            return;
        }

        const onProgress = ({ progress }: { progress: number }) => {
            if (progress >= 0 && progress <= 1) {
                setProgress(Math.round(progress * 100));
            }
        };
        ffmpeg.on('progress', onProgress);

        const tempInputFiles: string[] = [];
        const outputName = `merged_${Date.now()}.${exportFormat}`;

        try {
            // Effective trimmed duration of each track (clamped by decode duration fallback)
            const trackDur = (t: TrackItem) => Math.max(0.05, t.trimEnd - t.trimStart);

            for (let i = 0; i < tracks.length; i++) {
                const trk = tracks[i];
                const ext = trk.fileData.file.name.substring(trk.fileData.file.name.lastIndexOf('.')) || '.mp3';
                const inputName = `input_${i}${ext}`;
                await writeFileToFFmpeg(ffmpeg, inputName, trk.fileData.file);
                tempInputFiles.push(inputName);
            }

            setStatusText('Executing multi-track audio join...');

            const threads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
                ? Math.min(navigator.hardwareConcurrency, 4).toString()
                : '2';

            const args: string[] = ['-y'];

            // Per-input trim (-ss/-t), clamped to track duration
            for (let i = 0; i < tracks.length; i++) {
                const trk = tracks[i];
                const ts = Math.max(0, Math.min(trk.trimStart, trk.duration || 0));
                args.push('-ss', ts.toFixed(3), '-t', trackDur(trk).toFixed(3));
                args.push('-i', tempInputFiles[i]);
            }

            let filterText = `sample_rates=${sampleRate}:channel_layouts=${channelLayout}`;
            const filterChains: string[] = [];
            for (let i = 0; i < tracks.length; i++) {
                const vol = (tracks[i].volume / 100) * (masterVolume / 100);
                filterChains.push(`[${i}:a]aformat=${filterText},volume=${vol.toFixed(2)}[a${i}]`);
            }

            if (crossfade > 0) {
                // Chain acrossfade between consecutive track pairs with exact offset math
                let prev = `[a0]`;
                let leftLen = trackDur(tracks[0]);
                for (let i = 1; i < tracks.length; i++) {
                    const rightLen = trackDur(tracks[i]);
                    const d = Math.min(crossfade, leftLen, rightLen, (leftLen + rightLen) / 2);
                    const outLabel = i === tracks.length - 1 ? 'aout' : `xf${i}`;
                    filterChains.push(`${prev}[a${i}]acrossfade=d=${d.toFixed(2)}:c1=tri:c2=tri[${outLabel}]`);
                    prev = `[${outLabel}]`;
                    leftLen = leftLen + rightLen - d;
                }
            } else {
                // Honest gap: real silence padding between segments via apad
                for (let i = 0; i < tracks.length; i++) {
                    if (gapDuration > 0 && i < tracks.length - 1) {
                        filterChains.push(`[a${i}]apad=pad_dur=${gapDuration.toFixed(2)}[p${i}]`);
                    }
                }
                const streamInputs = tracks.map((_, i) => (gapDuration > 0 && i < tracks.length - 1) ? `[p${i}]` : `[a${i}]`).join('');
                filterChains.push(`${streamInputs}concat=n=${tracks.length}:v=0:a=1[aout]`);
            }

            args.push('-filter_complex', filterChains.join(';'));
            args.push('-map', '[aout]');
            args.push('-threads', threads);

            switch (exportFormat) {
                case 'mp3':
                    args.push('-c:a', 'libmp3lame', '-b:a', exportBitrate);
                    break;
                case 'wav':
                    args.push('-c:a', 'pcm_s16le');
                    break;
                case 'aac':
                case 'm4a':
                    args.push('-c:a', 'aac', '-b:a', exportBitrate);
                    break;
                case 'ogg':
                    args.push('-c:a', 'libvorbis', '-b:a', exportBitrate);
                    break;
            }

            args.push(outputName);

            const ret = await ffmpeg.exec(args);
            if (ret !== 0) {
                throw new Error(`FFmpeg returned code ${ret}`);
            }

            const mimeTypes: Record<ExportFormat, string> = {
                mp3: 'audio/mpeg',
                wav: 'audio/wav',
                aac: 'audio/aac',
                m4a: 'audio/mp4',
                ogg: 'audio/ogg'
            };

            const url = await readFileFromFFmpeg(ffmpeg, outputName, mimeTypes[exportFormat]);
            setMergedUrl(url);
            setMergedDuration(Math.max(1, estimatedTotalDuration));

            try {
                const resp = await fetch(url);
                const blob = await resp.blob();
                const kb = blob.size / 1024;
                setMergedSize(kb > 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb.toFixed(0)} KB`);
            } catch {
                setMergedSize(null);
            }

            for (const input of tempInputFiles) {
                await ffmpeg.deleteFile(input);
            }
            await ffmpeg.deleteFile(outputName);

        } catch (err) {
            console.error('Audio merge failed:', err);
            setError('Failed to merge tracks. Please verify file formats and try again.');
        } finally {
            ffmpeg.off('progress', onProgress);
            setIsProcessing(false);
            setProgress(100);
        }
    };

    const downloadMerged = () => {
        if (!mergedUrl) return;
        const a = document.createElement('a');
        a.href = mergedUrl;
        a.download = `merged_audio_${Date.now()}.${exportFormat}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    // Clean Golden Standard Landing View (Matches AudioConverter & AudioTrimmer)
    if (tracks.length === 0) {
        return (
            <ToolShell
                icon={ListMusic}
                title="Audio Merger"
                description="Combine multiple audio tracks into a single seamless stereo master."
                features={[
                    { icon: Layers, label: 'True Stereo', desc: 'Retains dual-channel depth' },
                    { icon: ArrowRight, label: 'Track Ordering', desc: 'Drag or move sequence' },
                    { icon: Volume2, label: 'Volume Balance', desc: 'Per-track gain controls' },
                    { icon: Download, label: 'High Bitrate', desc: 'Lossless WAV & 320k MP3' },
                ]}
                file={[]}
                accept="audio/*"
                multiple
                uploadLabel="Drop 2 or more audio files here"
                uploadDescription="Select multiple MP3, WAV, AAC, OGG files to begin"
                onFileSelect={handleFilesSelect}
                error={error || null}
            >
                <></>
            </ToolShell>
        );
    }

    return (
        <div className="w-full min-h-[calc(100dvh-160px)] md:h-full max-w-7xl mx-auto rounded-2xl border border-white/[0.08] bg-zinc-950 text-zinc-200 flex flex-col font-sans selection:bg-indigo-500/30 overflow-hidden">

            {/* Hidden Track Preview Player */}
            <audio
                ref={previewAudioRef}
                onEnded={() => setActivePreviewId(null)}
                onPause={() => setActivePreviewId(null)}
            />

            {/* Header / Brand Strip */}
            <div className="h-16 px-5 md:px-6 border-b border-white/[0.08] flex items-center justify-between bg-zinc-950/90 backdrop-blur-md shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 shrink-0">
                        <ListMusic size={18} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="font-semibold text-sm text-white tracking-tight truncate">
                            Audio Merger Studio
                        </h2>
                        <p className="text-[11px] text-zinc-400 truncate">Multi-track stereo sequencing &amp; lossless joining</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                            tracks.forEach(t => URL.revokeObjectURL(t.audioUrl));
                            setTracks([]);
                            setMergedUrl(null);
                        }}
                    >
                        Clear All
                    </Button>
                </div>
            </div>

            {/* Studio Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 flex-1 min-h-0">

                {/* Left: Tracks Sequencer (8 cols) */}
                <div className="lg:col-span-8 p-5 md:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-white/[0.08] overflow-y-auto custom-scrollbar">

                    {/* Timeline Strip Header */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">
                                Sequenced Tracks ({tracks.length})
                            </span>
                            <span className="text-[11px] font-mono tabular-nums px-2.5 py-0.5 rounded-full bg-zinc-900 border border-white/10 text-zinc-300">
                                Est. Total: {formatDuration(estimatedTotalDuration)}
                            </span>
                        </div>
                        <span className="text-[11px] text-zinc-400 hidden sm:inline">Drag rows or use arrows to reorder</span>
                    </div>

                    {/* Interactive Track Cards */}
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
                        {tracks.map((track, index) => (
                            <div
                                key={track.id}
                                draggable
                                onDragStart={(e) => {
                                    dragIndexRef.current = index;
                                    e.dataTransfer.effectAllowed = 'move';
                                    try { e.dataTransfer.setData('text/plain', String(index)); } catch { /* IE */ }
                                }}
                                onDragEnd={() => { dragIndexRef.current = null; setDragOverIndex(null); }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    if (dragOverIndex !== index) setDragOverIndex(index);
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    const from = dragIndexRef.current;
                                    if (from !== null && from !== index) moveTrack(from, index);
                                    dragIndexRef.current = null;
                                    setDragOverIndex(null);
                                }}
                                className={`p-4 rounded-2xl border transition-all cursor-grab active:cursor-grabbing ${activePreviewId === track.id ? 'bg-indigo-500/10 border-indigo-500/40 shadow-[0_8px_24px_rgba(79,70,229,0.12)]' : dragOverIndex === index && dragIndexRef.current !== null ? 'border-indigo-500/50 bg-indigo-500/5' : 'bg-zinc-900/60 border-white/[0.08] hover:border-white/15'}`}
                            >
                                <div className="flex items-center gap-3">

                                    {/* Reorder Buttons & Index */}
                                    <div className="flex flex-col items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            aria-label={`Move track ${index + 1} up`}
                                            disabled={index === 0}
                                            onClick={() => moveTrack(index, index - 1)}
                                            className="p-1 rounded-md bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            title="Move Track Up"
                                        >
                                            <ArrowUp size={12} aria-hidden="true" />
                                        </button>
                                        <span className="text-[11px] font-mono tabular-nums font-bold text-indigo-400 px-1">
                                            {index + 1}
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={`Move track ${index + 1} down`}
                                            disabled={index === tracks.length - 1}
                                            onClick={() => moveTrack(index, index + 1)}
                                            className="p-1 rounded-md bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            title="Move Track Down"
                                        >
                                            <ArrowDown size={12} aria-hidden="true" />
                                        </button>
                                    </div>

                                    {/* Preview Play Button */}
                                    <button
                                        type="button"
                                        aria-label={activePreviewId === track.id ? `Pause ${track.fileData.file.name}` : `Play ${track.fileData.file.name}`}
                                        onClick={() => togglePreview(track)}
                                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${activePreviewId === track.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'}`}
                                        title={activePreviewId === track.id ? 'Pause Preview' : 'Play Preview'}
                                    >
                                        {activePreviewId === track.id ? <Pause size={16} fill="white" aria-hidden="true" /> : <Play size={16} fill="currentColor" className="ml-0.5" aria-hidden="true" />}
                                    </button>

                                    {/* Track Info & Mini Waveform */}
                                    <div className="flex-1 min-w-0 space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-semibold text-white truncate max-w-xs md:max-w-sm">
                                                {track.fileData.file.name}
                                            </p>
                                            <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                                                {formatDuration(track.duration)}
                                            </span>
                                        </div>

                                        {/* Mini Peak Waveform Visual */}
                                        <div className="h-6 w-full bg-zinc-950/80 rounded-lg flex items-center px-1.5 gap-0.5 overflow-hidden border border-white/[0.04]">
                                            {track.peaks ? (
                                                Array.from(track.peaks.slice(0, 48)).map((p, pIdx) => (
                                                    <div
                                                        key={pIdx}
                                                        className="flex-1 bg-indigo-500/65 rounded-full"
                                                        style={{ height: `${Math.max(15, p * 100)}%` }}
                                                    />
                                                ))
                                            ) : (
                                                <div className="w-full h-0.5 bg-zinc-800" />
                                            )}
                                        </div>

                                        {/* Per-track trim (start / end seconds) */}
                                        <div className="flex items-center gap-2.5 text-[11px] font-mono text-zinc-400 pt-0.5 flex-wrap">
                                            <span className="uppercase tracking-wider font-semibold shrink-0">Trim</span>
                                            <label htmlFor={`track-${track.id}-in`} className="flex items-center gap-1.5">
                                                <span className="text-indigo-400 font-semibold">IN</span>
                                                <input
                                                    id={`track-${track.id}-in`}
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    max={Math.max(0, track.trimEnd - 0.1)}
                                                    value={track.trimStart.toFixed(1)}
                                                    onChange={(e) => updateTrackTrim(index, 'trimStart', Number(e.target.value))}
                                                    className="w-16 bg-zinc-950 border border-white/10 rounded-md px-1.5 py-0.5 text-right text-white tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-50"
                                                    disabled={track.duration <= 0}
                                                />
                                            </label>
                                            <label htmlFor={`track-${track.id}-out`} className="flex items-center gap-1.5">
                                                <span className="text-indigo-400 font-semibold">OUT</span>
                                                <input
                                                    id={`track-${track.id}-out`}
                                                    type="number"
                                                    step="0.1"
                                                    min={track.trimStart + 0.1}
                                                    max={track.duration || 999}
                                                    value={track.trimEnd.toFixed(1)}
                                                    onChange={(e) => updateTrackTrim(index, 'trimEnd', Number(e.target.value))}
                                                    className="w-16 bg-zinc-950 border border-white/10 rounded-md px-1.5 py-0.5 text-right text-white tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-50"
                                                    disabled={track.duration <= 0}
                                                />
                                            </label>
                                        </div>
                                    </div>

                                    {/* Track Volume */}
                                    <div className="w-44 hidden md:block shrink-0 px-2">
                                        <SliderControl
                                            label="Vol"
                                            value={track.volume}
                                            min={0}
                                            max={150}
                                            step={5}
                                            unit="%"
                                            onChange={(v) => updateTrackVolume(index, v)}
                                        />
                                    </div>

                                    {/* Remove Track */}
                                    <button
                                        type="button"
                                        aria-label={`Remove track ${track.fileData.file.name}`}
                                        onClick={() => removeTrack(index)}
                                        className="p-2 text-zinc-400 hover:text-red-400 hover:bg-zinc-800 rounded-xl transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        title="Remove Track"
                                    >
                                        <Trash2 size={16} aria-hidden="true" />
                                    </button>

                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Append Tracks Dropper */}
                    <div className="pt-1">
                        <FileUploader
                            onFilesSelect={handleFilesSelect}
                            label="Append More Tracks"
                            description="Drag & drop, browse, or paste files to add them to the sequence"
                            multiple={true}
                            className="w-full py-4 border-2 border-dashed border-white/10 hover:border-indigo-500/40 bg-zinc-900/30 rounded-2xl transition-all"
                        />
                    </div>

                </div>

                {/* Right: Master Output Settings (4 cols) */}
                <div className="lg:col-span-4 p-5 md:p-6 bg-zinc-950/60 space-y-5 overflow-y-auto custom-scrollbar">

                    <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                        <Sliders size={15} aria-hidden="true" /> Master Output
                    </h3>

                    {error && (
                        <div className="bg-red-500/10 border border-red-500/25 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2 animate-fade-in">
                            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Transitions & Sequencing */}
                    <section className="space-y-4">
                        <SectionLabel className="mb-0">Transitions</SectionLabel>
                        <SliderControl
                            label="Crossfade"
                            value={crossfade}
                            min={0}
                            max={10}
                            step={0.5}
                            onChange={(v) => { setCrossfade(v); setMergedUrl(null); }}
                            unit="s"
                        />
                        {crossfade > 0 ? (
                            <p className="text-[11px] text-zinc-400 border border-white/[0.08] bg-zinc-900/50 rounded-xl px-3 py-2 leading-relaxed">
                                Track gap is disabled while crossfade is active (crossfade blends adjacent tracks).
                            </p>
                        ) : (
                            <SliderControl
                                label="Track Gap"
                                value={gapDuration}
                                min={0}
                                max={5}
                                step={0.25}
                                onChange={(v) => { setGapDuration(v); setMergedUrl(null); }}
                                unit="s"
                            />
                        )}
                    </section>

                    {/* Master Volume */}
                    <section className="space-y-3">
                        <SliderControl
                            label="Master Gain Level"
                            value={masterVolume}
                            min={0}
                            max={200}
                            step={5}
                            onChange={setMasterVolume}
                            unit="%"
                        />
                    </section>

                    {/* Format Selection */}
                    <section className="space-y-3">
                        <SectionLabel className="mb-0">Export Format</SectionLabel>
                        <Select<ExportFormat>
                            size="sm"
                            value={exportFormat}
                            onChange={(fmt) => {
                                setExportFormat(fmt);
                                setMergedUrl(null);
                            }}
                            options={[
                                { value: 'mp3', label: 'MP3', description: 'Universal audio compatibility' },
                                { value: 'wav', label: 'WAV', description: 'Uncompressed studio quality' },
                                { value: 'aac', label: 'AAC', description: 'High efficiency mobile audio' },
                                { value: 'm4a', label: 'M4A', description: 'Modern AAC container' },
                                { value: 'ogg', label: 'OGG', description: 'Open Vorbis format' },
                            ]}
                        />

                        {exportFormat !== 'wav' && (
                            <div className="space-y-1.5 pt-1">
                                <span className="text-xs text-zinc-400 block">Bitrate</span>
                                <SegmentedControl<BitrateOption>
                                    ariaLabel="Bitrate"
                                    value={exportBitrate}
                                    onChange={(b) => {
                                        setExportBitrate(b);
                                        setMergedUrl(null);
                                    }}
                                    className="w-full grid grid-cols-4"
                                    options={[
                                        { id: '128k', label: '128k' },
                                        { id: '192k', label: '192k' },
                                        { id: '256k', label: '256k' },
                                        { id: '320k', label: '320k' },
                                    ]}
                                />
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <div className="space-y-1">
                                <span className="text-xs text-zinc-400 block">Channels</span>
                                <Select
                                    size="sm"
                                    value={channelLayout}
                                    onChange={(val) => { setChannelLayout(val as typeof channelLayout); setMergedUrl(null); }}
                                    disabled={isProcessing}
                                    options={[
                                        { value: 'stereo', label: 'Stereo (2 ch)' },
                                        { value: 'mono', label: 'Mono (1 ch)' }
                                    ]}
                                />
                            </div>
                            <div className="space-y-1">
                                <span className="text-xs text-zinc-400 block">Sample Rate</span>
                                <Select
                                    size="sm"
                                    value={sampleRate}
                                    onChange={(val) => { setSampleRate(val as typeof sampleRate); setMergedUrl(null); }}
                                    disabled={isProcessing}
                                    options={[
                                        { value: '44100', label: '44100 Hz' },
                                        { value: '48000', label: '48000 Hz' },
                                        { value: '22050', label: '22050 Hz' }
                                    ]}
                                />
                            </div>
                        </div>
                    </section>

                    {/* Summary Box */}
                    <div className="bg-zinc-900/50 border border-white/[0.08] rounded-xl p-4 space-y-2 text-xs">
                        <div className="flex justify-between text-zinc-400">
                            <span>Total Tracks:</span>
                            <span className="text-white font-mono tabular-nums">{tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}</span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                            <span>Channels:</span>
                            <span className="text-indigo-300 font-mono tabular-nums">{channelLayout === 'stereo' ? 'Stereo (2 Ch)' : 'Mono (1 Ch)'} • {sampleRate} Hz</span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                            <span>Est. Duration:</span>
                            <span className="text-white font-mono tabular-nums">{formatDuration(estimatedTotalDuration)}</span>
                        </div>
                    </div>

                    {/* Merge Actions */}
                    <div className="pt-1 space-y-3">
                        {!mergedUrl ? (
                            <Button
                                type="button"
                                className="w-full h-12"
                                onClick={handleMerge}
                                isLoading={isProcessing}
                                disabled={tracks.length < 2 || isProcessing}
                            >
                                {isProcessing ? (
                                    <span className="flex items-center gap-2 tabular-nums">
                                        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                                        {statusText || `Merging (${progress}%)…`}
                                    </span>
                                ) : (
                                    <span className="flex items-center gap-2">
                                        <Disc size={16} aria-hidden="true" />
                                        <span>Merge {tracks.length} Tracks</span>
                                    </span>
                                )}
                            </Button>
                        ) : (
                            <div className="space-y-3 animate-slide-up">
                                <div className="p-3 bg-emerald-950/35 border border-emerald-500/35 rounded-xl flex items-center justify-between text-xs">
                                    <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                                        <Check size={15} className="text-emerald-400" aria-hidden="true" />
                                        <span>Merge Complete</span>
                                    </div>
                                    {mergedSize && (
                                        <span className="font-mono tabular-nums text-zinc-300">{mergedSize}</span>
                                    )}
                                </div>

                                {/* Merged Audio Preview Player */}
                                <div className="p-3 bg-zinc-900/60 border border-white/[0.08] rounded-xl space-y-2">
                                    <div className="flex items-center justify-between text-xs text-zinc-400">
                                        <span>Master Preview</span>
                                        <span className="font-mono tabular-nums text-indigo-300">{formatDuration(masterCurrentTime)}</span>
                                    </div>
                                    <audio
                                        ref={masterAudioRef}
                                        src={mergedUrl}
                                        controls
                                        className="w-full h-8"
                                        onTimeUpdate={(e) => setMasterCurrentTime(e.currentTarget.currentTime)}
                                        onPlay={() => setIsMasterPlaying(true)}
                                        onPause={() => setIsMasterPlaying(false)}
                                    />
                                </div>

                                <Button
                                    type="button"
                                    className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white border-none shadow-lg shadow-emerald-600/25"
                                    onClick={downloadMerged}
                                >
                                    <Download size={16} aria-hidden="true" /> Download Merged Audio
                                </Button>

                                <Button
                                    type="button"
                                    variant="secondary"
                                    className="w-full h-10 text-xs"
                                    onClick={() => setMergedUrl(null)}
                                >
                                    <RotateCcw size={14} aria-hidden="true" /> Re-adjust Tracks
                                </Button>
                            </div>
                        )}
                    </div>

                </div>

            </div>

        </div>
    );
};