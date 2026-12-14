import React, { useState, useRef } from 'react';
import { pipeline } from '@huggingface/transformers';
import { configureLocalAiRuntime } from '../../utils/localAi';
configureLocalAiRuntime();
import { Captions, Zap, ShieldCheck, Download, Copy, Check, Loader2, RotateCcw, Cpu } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

interface Chunk {
    timestamp: [number, number | null];
    text: string;
}

const MODELS = [
    { id: 'Xenova/whisper-tiny.en', label: 'Whisper Tiny (English · ~40 MB · Fastest)' },
    { id: 'Xenova/whisper-base.en', label: 'Whisper Base (English · ~75 MB · More Accurate)' },
    { id: 'Xenova/whisper-tiny', label: 'Whisper Tiny (Multilingual · ~45 MB)' },
];

function fmtSrtTime(sec: number): string {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function fmtVttTime(sec: number): string {
    return fmtSrtTime(sec).replace(',', '.');
}

async function decodeAudioTo16kMono(file: File): Promise<Float32Array> {
    const buf = await file.arrayBuffer();
    const ctx = new AudioContext({ sampleRate: 16000 });
    try {
        const decoded = await ctx.decodeAudioData(buf);
        const len = decoded.length;
        if (decoded.numberOfChannels === 1 && decoded.sampleRate === 16000) {
            return decoded.getChannelData(0);
        }
        const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
        const src = offline.createBufferSource();
        src.buffer = decoded;
        src.connect(offline.destination);
        src.start(0);
        const rendered = await offline.startRendering();
        return rendered.getChannelData(0).slice(0, Math.max(len, rendered.length));
    } finally {
        await ctx.close();
    }
}

export default function LocalTranscribe() {
    const { file, select, clear } = useToolFile();
    const [modelId, setModelId] = useState(MODELS[0].id);
    const [status, setStatus] = useState<'idle' | 'loading-model' | 'transcribing' | 'done' | 'error'>('idle');
    const [progress, setProgress] = useState<number>(0);
    const [progressLabel, setProgressLabel] = useState('');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [chunks, setChunks] = useState<Chunk[]>([]);
    const [fullText, setFullText] = useState('');
    const [copied, setCopied] = useState(false);

    const pipeRef = useRef<{ model: string; fn: unknown } | null>(null);

    const runTranscribe = async () => {
        if (!file) return;
        setErrorMsg(null);
        setStatus('loading-model');
        setProgress(0);
        setProgressLabel('Checking browser cache / downloading Whisper model…');

        try {
            let transcriber = pipeRef.current?.model === modelId ? pipeRef.current.fn : null;
            if (!transcriber) {
                transcriber = await pipeline('automatic-speech-recognition', modelId, {
                    progress_callback: (ev) => {
                        if ('progress' in ev && typeof ev.progress === 'number') {
                            setProgress(Math.round(ev.progress));
                            setProgressLabel('file' in ev && typeof ev.file === 'string' ? `Caching ${ev.file}` : 'Downloading model…');
                        }
                    },
                });
                pipeRef.current = { model: modelId, fn: transcriber };
            }

            setStatus('transcribing');
            setProgressLabel('Decoding audio & transcribing on-device…');
            const audio = await decodeAudioTo16kMono(file.file);

            const fn = transcriber as (
                audio: Float32Array,
                opts: { chunk_length_s: number; stride_length_s: number; return_timestamps: boolean }
            ) => Promise<{ text: string; chunks?: Chunk[] }>;

            const result = await fn(audio, {
                chunk_length_s: 30,
                stride_length_s: 5,
                return_timestamps: true,
            });

            setFullText((result.text || '').trim());
            setChunks(result.chunks ?? []);
            setStatus('done');
        } catch (err) {
            setErrorMsg((err as Error)?.message || 'Failed to transcribe audio locally.');
            setStatus('error');
        }
    };

    const downloadFormat = (fmt: 'txt' | 'srt' | 'vtt') => {
        const base = (file?.file.name || 'transcript').replace(/\.[^.]+$/, '');
        let out = fullText;
        if (fmt === 'srt' && chunks.length > 0) {
            out = chunks
                .map((c, i) => `${i + 1}\n${fmtSrtTime(c.timestamp[0])} --> ${fmtSrtTime(c.timestamp[1] ?? c.timestamp[0] + 2)}\n${c.text.trim()}\n`)
                .join('\n');
        } else if (fmt === 'vtt' && chunks.length > 0) {
            out = 'WEBVTT\n\n' + chunks
                .map((c) => `${fmtVttTime(c.timestamp[0])} --> ${fmtVttTime(c.timestamp[1] ?? c.timestamp[0] + 2)}\n${c.text.trim()}\n`)
                .join('\n');
        }
        const blob = new Blob([out], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${base}.${fmt}`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <ToolShell
            icon={Captions}
            title="Local Transcribe"
            description="Transcribe audio and video to text, SRT, and VTT using open-source Whisper locally in your browser."
            file={file}
            accept="audio/*,video/*"
            uploadLabel="Add audio or video to transcribe"
            uploadDescription="MP3, WAV, M4A, MP4, WebM — audio never leaves your device"
            onFileSelect={select}
            features={[
                { icon: Cpu, label: 'OpenAI Whisper', desc: 'Cached in Browser' },
                { icon: Captions, label: 'SRT & VTT', desc: 'Timestamped Subtitles' },
                { icon: Zap, label: 'Offline Ready', desc: 'Runs in WebAssembly' },
                { icon: ShieldCheck, label: '0 Server Uploads', desc: '100% On-Device' },
            ]}
        >
            <div className="h-full min-h-0 flex flex-col gap-4 max-w-5xl mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-white/[0.08] rounded-2xl px-5 py-3.5 shrink-0">
                    <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{file?.file.name}</div>
                        <div className="text-xs text-zinc-400">Runs locally via @huggingface/transformers (cached in browser)</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={modelId}
                            onChange={(e) => setModelId(e.target.value)}
                            disabled={status === 'loading-model' || status === 'transcribing'}
                            className="bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                        >
                            {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                        </select>

                        <button
                            type="button"
                            onClick={runTranscribe}
                            disabled={status === 'loading-model' || status === 'transcribing'}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white disabled:opacity-50"
                        >
                            {(status === 'loading-model' || status === 'transcribing') && <Loader2 size={14} className="animate-spin" />}
                            <span>{status === 'loading-model' ? `Downloading (${progress}%)` : status === 'transcribing' ? 'Transcribing…' : 'Transcribe Locally'}</span>
                        </button>

                        <button type="button" onClick={() => { clear(); setFullText(''); setChunks([]); setStatus('idle'); }} className="p-2 rounded-xl bg-zinc-950 border border-white/10 text-zinc-400 hover:text-white" title="New file">
                            <RotateCcw size={14} />
                        </button>
                    </div>
                </div>

                {(status === 'loading-model' || status === 'transcribing') && (
                    <div className="p-4 rounded-2xl bg-zinc-900/70 border border-indigo-500/30 space-y-2 shrink-0">
                        <div className="flex justify-between text-xs text-indigo-200">
                            <span>{progressLabel}</span>
                            {status === 'loading-model' && <span className="font-mono">{progress}%</span>}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-950 overflow-hidden">
                            <div className="h-full bg-indigo-500 transition-all" style={{ width: status === 'transcribing' ? '100%' : `${progress}%` }} />
                        </div>
                    </div>
                )}

                {errorMsg && (
                    <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 shrink-0">{errorMsg}</div>
                )}

                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-7 min-h-0 flex flex-col bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-4 gap-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-zinc-300">Full Transcript</span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => { navigator.clipboard.writeText(fullText); setCopied(true); setTimeout(() => setCopied(false), 1400); }}
                                    disabled={!fullText}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-300 disabled:opacity-40"
                                >
                                    {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                    <span>{copied ? 'Copied' : 'Copy'}</span>
                                </button>
                                <button type="button" onClick={() => downloadFormat('txt')} disabled={!fullText} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-300 disabled:opacity-40">
                                    <Download size={12} /> TXT
                                </button>
                                <button type="button" onClick={() => downloadFormat('srt')} disabled={chunks.length === 0} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/20 border border-indigo-500/35 text-xs text-indigo-200 disabled:opacity-40">
                                    <Download size={12} /> SRT
                                </button>
                                <button type="button" onClick={() => downloadFormat('vtt')} disabled={chunks.length === 0} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/20 border border-indigo-500/35 text-xs text-indigo-200 disabled:opacity-40">
                                    <Download size={12} /> VTT
                                </button>
                            </div>
                        </div>
                        <textarea
                            value={fullText}
                            onChange={(e) => setFullText(e.target.value)}
                            placeholder="Click 'Transcribe Locally' to generate your transcript..."
                            className="flex-1 min-h-[200px] p-3 rounded-xl bg-zinc-950 border border-white/[0.08] text-sm text-zinc-100 leading-relaxed resize-none focus:outline-none"
                        />
                    </div>

                    <div className="lg:col-span-5 min-h-0 flex flex-col bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-4 gap-3">
                        <span className="text-xs font-semibold text-zinc-300">Timestamped Segments ({chunks.length})</span>
                        <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
                            {chunks.length === 0 ? (
                                <p className="text-xs text-zinc-500">Segments will appear here with start/end timestamps.</p>
                            ) : (
                                chunks.map((c, i) => (
                                    <div key={i} className="p-3 rounded-xl bg-zinc-950 border border-white/[0.07] space-y-1">
                                        <div className="text-[11px] font-mono text-indigo-400">
                                            {fmtVttTime(c.timestamp[0])} → {fmtVttTime(c.timestamp[1] ?? c.timestamp[0] + 2)}
                                        </div>
                                        <div className="text-xs text-zinc-200">{c.text.trim()}</div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </ToolShell>
    );
}
