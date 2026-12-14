import React, { useState, useEffect, useRef } from 'react';
import { pipeline } from '@huggingface/transformers';
import { configureLocalAiRuntime } from '../../utils/localAi';
configureLocalAiRuntime();
import { AudioLines, Play, Square, Download, Loader2, Cpu, Volume2, ShieldCheck } from 'lucide-react';

const NEURAL_VOICES = [
    { id: 'cmu_us_slt', label: 'Studio Female (US - SLT)', url: 'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/speaker_embeddings.bin' },
    { id: 'warm_male', label: 'Deep Narrator (Synthetic)', seed: 0.42 },
    { id: 'crisp_alt', label: 'Bright Studio (Synthetic)', seed: -0.35 },
];

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeStr = (offset: number, s: string) => {
        for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
        const s = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Blob([buffer], { type: 'audio/wav' });
}

function buildSeededEmbedding(seed: number): Float32Array {
    const emb = new Float32Array(512);
    for (let i = 0; i < 512; i++) {
        emb[i] = Math.sin((i + 1) * (seed * 13.37 + 1.1)) * 0.08;
    }
    return emb;
}

export default function LocalTts() {
    const [engine, setEngine] = useState<'neural' | 'system'>('neural');
    const [text, setText] = useState('Welcome to AdopeCanva. Everything here runs one hundred percent locally in your browser with zero uploads.');
    const [neuralVoice, setNeuralVoice] = useState(NEURAL_VOICES[0].id);
    const [status, setStatus] = useState<'idle' | 'loading' | 'generating' | 'done' | 'error'>('idle');
    const [progress, setProgress] = useState(0);
    const [progressLabel, setProgressLabel] = useState('');
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // System voices state
    const [sysVoices, setSysVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [sysVoiceUri, setSysVoiceUri] = useState('');
    const [rate, setRate] = useState(1);
    const [pitch, setPitch] = useState(1);

    const pipeRef = useRef<unknown>(null);
    const embCacheRef = useRef<Float32Array | null>(null);

    useEffect(() => {
        const loadVoices = () => {
            const list = window.speechSynthesis?.getVoices() ?? [];
            setSysVoices(list);
            if (!sysVoiceUri && list.length > 0) setSysVoiceUri(list[0].voiceURI);
        };
        loadVoices();
        window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);
        return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', loadVoices);
    }, [sysVoiceUri]);

    const generateNeural = async () => {
        if (!text.trim()) return;
        setErrorMsg(null);
        setStatus('loading');
        setProgress(0);
        setProgressLabel('Loading SpeechT5 ONNX model (cached after first run)…');

        try {
            if (!pipeRef.current) {
                pipeRef.current = await pipeline('text-to-speech', 'Xenova/speecht5_tts', {
                    progress_callback: (ev) => {
                        if ('progress' in ev && typeof ev.progress === 'number') {
                            setProgress(Math.round(ev.progress));
                            setProgressLabel('file' in ev && typeof ev.file === 'string' ? `Caching ${ev.file}` : 'Downloading model…');
                        }
                    },
                });
            }

            setStatus('generating');
            setProgressLabel('Synthesizing speech on-device…');

            const chosen = NEURAL_VOICES.find((v) => v.id === neuralVoice) ?? NEURAL_VOICES[0];
            let speakerEmbeddings: Float32Array;
            if ('url' in chosen && chosen.url) {
                if (!embCacheRef.current) {
                    const buf = await fetch(chosen.url).then((r) => r.arrayBuffer());
                    embCacheRef.current = new Float32Array(buf);
                }
                speakerEmbeddings = embCacheRef.current;
            } else {
                speakerEmbeddings = buildSeededEmbedding(('seed' in chosen ? chosen.seed : 0.25) ?? 0.25);
            }

            const synthesizer = pipeRef.current as (
                t: string,
                opts: { speaker_embeddings: Float32Array }
            ) => Promise<{ audio: Float32Array; sampling_rate: number }>;

            const out = await synthesizer(text.trim(), { speaker_embeddings: speakerEmbeddings });
            const wav = encodeWav(out.audio, out.sampling_rate || 16000);
            if (audioUrl) URL.revokeObjectURL(audioUrl);
            setAudioUrl(URL.createObjectURL(wav));
            setStatus('done');
        } catch (err) {
            setErrorMsg((err as Error)?.message || 'Failed to synthesize locally.');
            setStatus('error');
        }
    };

    const speakSystem = () => {
        if (!window.speechSynthesis || !text.trim()) return;
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        const v = sysVoices.find((x) => x.voiceURI === sysVoiceUri);
        if (v) utt.voice = v;
        utt.rate = rate;
        utt.pitch = pitch;
        window.speechSynthesis.speak(utt);
    };

    return (
        <div className="h-full min-h-0 flex flex-col gap-5 p-4 md:p-6 max-w-5xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <AudioLines size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-unbounded text-white">Local Text to Speech</h1>
                        <p className="text-xs text-zinc-400">Synthesize speech &amp; export WAV locally with SpeechT5 ONNX or system voices.</p>
                    </div>
                </div>

                <div className="flex bg-zinc-900 p-1 rounded-xl border border-white/[0.08]">
                    <button
                        type="button"
                        onClick={() => setEngine('neural')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                            engine === 'neural' ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                        }`}
                    >
                        <Cpu size={13} />
                        <span>Neural ONNX (WAV)</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setEngine('system')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                            engine === 'system' ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                        }`}
                    >
                        <Volume2 size={13} />
                        <span>Instant System Voices</span>
                    </button>
                </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 flex flex-col bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-5 gap-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-300">Script</span>
                        <span className="text-[11px] text-zinc-500">{text.length} chars</span>
                    </div>
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Enter text to synthesize locally..."
                        className="flex-1 min-h-[220px] p-4 rounded-xl bg-zinc-950 border border-white/[0.08] text-sm text-white leading-relaxed resize-none focus:outline-none focus:border-indigo-500/50"
                    />
                    <div className="flex items-center gap-2 text-[11px] text-emerald-400">
                        <ShieldCheck size={13} />
                        <span>0 server bytes — your script stays on your device</span>
                    </div>
                </div>

                <div className="lg:col-span-5 flex flex-col bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-5 gap-4">
                    {engine === 'neural' ? (
                        <>
                            <div className="space-y-2">
                                <label className="block text-xs font-semibold text-zinc-300">Voice Model (SpeechT5 ONNX)</label>
                                <select
                                    value={neuralVoice}
                                    onChange={(e) => setNeuralVoice(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs text-white"
                                >
                                    {NEURAL_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                                </select>
                            </div>

                            <button
                                type="button"
                                onClick={generateNeural}
                                disabled={status === 'loading' || status === 'generating' || !text.trim()}
                                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white disabled:opacity-50"
                            >
                                {(status === 'loading' || status === 'generating') && <Loader2 size={14} className="animate-spin" />}
                                <span>{status === 'loading' ? `Downloading (${progress}%)` : status === 'generating' ? 'Synthesizing…' : 'Generate Local WAV'}</span>
                            </button>

                            {(status === 'loading' || status === 'generating') && (
                                <div className="space-y-1.5">
                                    <div className="text-[11px] text-indigo-300">{progressLabel}</div>
                                    <div className="h-1.5 rounded-full bg-zinc-950 overflow-hidden">
                                        <div className="h-full bg-indigo-500 transition-all" style={{ width: status === 'generating' ? '100%' : `${progress}%` }} />
                                    </div>
                                </div>
                            )}

                            {errorMsg && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">{errorMsg}</div>}

                            {audioUrl && (
                                <div className="p-4 rounded-xl bg-zinc-950 border border-white/[0.08] space-y-3 mt-auto">
                                    <audio src={audioUrl} controls className="w-full" />
                                    <a
                                        href={audioUrl}
                                        download="speech-local.wav"
                                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
                                    >
                                        <Download size={14} /> Download WAV
                                    </a>
                                </div>
                            )}
                        </>
                    ) : (
                        <>
                            <div className="space-y-2">
                                <label className="block text-xs font-semibold text-zinc-300">Offline Browser Voice ({sysVoices.length})</label>
                                <select
                                    value={sysVoiceUri}
                                    onChange={(e) => setSysVoiceUri(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs text-white"
                                >
                                    {sysVoices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
                                </select>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs text-zinc-400 mb-1"><span>Speed</span><span className="font-mono text-white">{rate}×</span></div>
                                <input type="range" min={0.5} max={2} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full accent-indigo-500" />
                            </div>
                            <div>
                                <div className="flex justify-between text-xs text-zinc-400 mb-1"><span>Pitch</span><span className="font-mono text-white">{pitch}</span></div>
                                <input type="range" min={0.5} max={2} step={0.1} value={pitch} onChange={(e) => setPitch(Number(e.target.value))} className="w-full accent-indigo-500" />
                            </div>
                            <div className="grid grid-cols-2 gap-2 mt-auto">
                                <button type="button" onClick={speakSystem} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white">
                                    <Play size={14} /> Speak
                                </button>
                                <button type="button" onClick={() => window.speechSynthesis?.cancel()} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs font-semibold text-zinc-300">
                                    <Square size={14} /> Stop
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
