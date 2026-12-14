import React, { useState } from 'react';
import { Binary, Copy, Check, ArrowLeftRight, FileUp } from 'lucide-react';

type Mode = 'base64' | 'url' | 'html';

function encodeB64Utf8(str: string): string {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
}

function decodeB64Utf8(b64: string): string {
    const bin = atob(b64.trim());
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

function encodeHtml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function decodeHtml(str: string): string {
    const doc = new DOMParser().parseFromString(str, 'text/html');
    return doc.documentElement.textContent ?? '';
}

export default function Base64UrlToolkit() {
    const [mode, setMode] = useState<Mode>('base64');
    const [direction, setDirection] = useState<'encode' | 'decode'>('encode');
    const [input, setInput] = useState('Hello AdopeCanva! 100% On-Device.');
    const [copied, setCopied] = useState(false);

    const { output, error } = (() => {
        if (!input) return { output: '', error: null };
        try {
            if (mode === 'base64') {
                return { output: direction === 'encode' ? encodeB64Utf8(input) : decodeB64Utf8(input), error: null };
            }
            if (mode === 'url') {
                return { output: direction === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input), error: null };
            }
            return { output: direction === 'encode' ? encodeHtml(input) : decodeHtml(input), error: null };
        } catch {
            return { output: '', error: `Invalid ${mode.toUpperCase()} input for decoding.` };
        }
    })();

    const handleFileToDataUri = (f: File) => {
        const reader = new FileReader();
        reader.onload = () => {
            setMode('base64');
            setDirection('decode');
            const res = String(reader.result || '');
            const rawB64 = res.split(',')[1] || '';
            setInput(rawB64);
        };
        reader.readAsDataURL(f);
    };

    const copyOut = () => {
        navigator.clipboard.writeText(output);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    return (
        <div className="h-full min-h-0 flex flex-col gap-4 p-4 md:p-6 max-w-6xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <Binary size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-unbounded text-white">Base64 &amp; URL Toolkit</h1>
                        <p className="text-xs text-zinc-400">Encode and decode Base64, URLs, and HTML entities locally.</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                        {([
                            { id: 'base64', label: 'Base64' },
                            { id: 'url', label: 'URL' },
                            { id: 'html', label: 'HTML Entities' },
                        ] as const).map((m) => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => setMode(m.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                    mode === m.id ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                                }`}
                            >
                                {m.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() => setDirection((d) => (d === 'encode' ? 'decode' : 'encode'))}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-indigo-500/40 text-xs font-semibold text-white"
                    >
                        <ArrowLeftRight size={13} className="text-indigo-400" />
                        <span>{direction === 'encode' ? 'Encode →' : '← Decode'}</span>
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-indigo-500/40 text-xs font-semibold text-zinc-200 cursor-pointer">
                        <FileUp size={13} className="text-indigo-400" />
                        <span>File → Base64</span>
                        <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileToDataUri(f); e.target.value = ''; }} />
                    </label>
                </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 gap-2 min-h-0">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Input</span>
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Paste text or encoded string..."
                        className="flex-1 min-h-[200px] p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 focus:outline-none focus:border-indigo-500/50 resize-none"
                    />
                </div>

                <div className="flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 gap-2 min-h-0">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">Output</span>
                        <button
                            type="button"
                            onClick={copyOut}
                            disabled={!output}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 hover:text-white disabled:opacity-40"
                        >
                            {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                    </div>
                    {error ? (
                        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300">{error}</div>
                    ) : (
                        <textarea
                            readOnly
                            value={output}
                            className="flex-1 min-h-[200px] p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-emerald-300 focus:outline-none resize-none"
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
