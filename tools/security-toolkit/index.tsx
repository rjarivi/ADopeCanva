import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, KeyRound, FileKey2, Hash, Copy, Check, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

type Tab = 'password' | 'jwt' | 'hash';

const WORDS = [
    'amber', 'anchor', 'atlas', 'aurora', 'beacon', 'breeze', 'canyon', 'cedar',
    'cipher', 'cobalt', 'comet', 'coral', 'cosmos', 'crisp', 'delta', 'ember',
    'falcon', 'fjord', 'flint', 'forest', 'frost', 'galaxy', 'glacier', 'harbor',
    'horizon', 'indigo', 'ivory', 'jasper', 'kestrel', 'lantern', 'linen', 'lunar',
    'marble', 'meadow', 'meteor', 'nebula', 'nectar', 'nimbus', 'oak', 'obsidian',
    'onyx', 'orbit', 'osprey', 'prism', 'quartz', 'raven', 'ridge', 'river',
    'saffron', 'sequoia', 'shadow', 'signal', 'silver', 'solstice', 'spark', 'spruce',
    'summit', 'timber', 'topaz', 'trident', 'tundra', 'velvet', 'vertex', 'zenith',
];

function randomInt(max: number): number {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    let val = 0;
    do {
        crypto.getRandomValues(arr);
        val = arr[0];
    } while (val >= limit);
    return val % max;
}

function createSampleJwt(): string {
    const encode = (value: Record<string, string | number>): string =>
        btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const iat = Math.floor(Date.now() / 1000);
    const header = encode({ alg: 'none', typ: 'JWT' });
    const payload = encode({ sub: 'demo', name: 'Demo User', iat, exp: iat + 3600 });
    return `${header}.${payload}.`;
}

function decodeBase64Url(str: string): string {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

function bufToHex(buf: ArrayBuffer): string {
    return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

export default function SecurityToolkit() {
    const [tab, setTab] = useState<Tab>('password');
    const [copied, setCopied] = useState<string | null>(null);

    // Password state
    const [pwMode, setPwMode] = useState<'chars' | 'phrase'>('chars');
    const [length, setLength] = useState(20);
    const [wordCount, setWordCount] = useState(5);
    const [useUpper, setUseUpper] = useState(true);
    const [useLower, setUseLower] = useState(true);
    const [useDigits, setUseDigits] = useState(true);
    const [useSymbols, setUseSymbols] = useState(true);
    const [password, setPassword] = useState('');
    const [entropy, setEntropy] = useState(0);

    // JWT state
    const [jwtInput, setJwtInput] = useState('');
    const [jwtParsed, setJwtParsed] = useState<{ header: Record<string, unknown>; payload: Record<string, unknown>; signature: string } | null>(null);
    const [jwtError, setJwtError] = useState<string | null>(null);

    // Hash state
    const [hashInput, setHashInput] = useState('');
    const [hmacKey, setHmacKey] = useState('');
    const [hashes, setHashes] = useState<Record<string, string>>({});
    const [hashedFileName, setHashedFileName] = useState<string | null>(null);

    const copyText = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopied(id);
        setTimeout(() => setCopied(null), 1500);
    };

    const generatePassword = useCallback(() => {
        if (pwMode === 'phrase') {
            const picked: string[] = [];
            for (let i = 0; i < wordCount; i++) {
                picked.push(WORDS[randomInt(WORDS.length)]);
            }
            setPassword(picked.join('-'));
            setEntropy(Math.round(wordCount * Math.log2(WORDS.length)));
            return;
        }
        let charset = '';
        if (useUpper) charset += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        if (useLower) charset += 'abcdefghijklmnopqrstuvwxyz';
        if (useDigits) charset += '0123456789';
        if (useSymbols) charset += '!@#$%^&*()-_=+[]{};:,.<>?';
        if (!charset) charset = 'abcdefghijklmnopqrstuvwxyz0123456789';

        let out = '';
        for (let i = 0; i < length; i++) {
            out += charset[randomInt(charset.length)];
        }
        setPassword(out);
        setEntropy(Math.round(length * Math.log2(charset.length)));
    }, [pwMode, length, wordCount, useUpper, useLower, useDigits, useSymbols]);

    useEffect(() => {
        generatePassword();
    }, [generatePassword]);

    useEffect(() => {
        const trimmed = jwtInput.trim();
        if (!trimmed) {
            setJwtParsed(null);
            setJwtError(null);
            return;
        }
        const parts = trimmed.split('.');
        if (parts.length !== 3) {
            setJwtParsed(null);
            setJwtError('JWT must have 3 dot-separated parts (header.payload.signature).');
            return;
        }
        try {
            const header = JSON.parse(decodeBase64Url(parts[0]));
            const payload = JSON.parse(decodeBase64Url(parts[1]));
            setJwtParsed({ header, payload, signature: parts[2] });
            setJwtError(null);
        } catch {
            setJwtParsed(null);
            setJwtError('Invalid Base64Url or JSON inside JWT.');
        }
    }, [jwtInput]);

    const computeBufferHashes = useCallback(async (buf: ArrayBuffer, keyText: string) => {
        const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;
        const out: Record<string, string> = {};
        for (const alg of algos) {
            const digest = await crypto.subtle.digest(alg, buf);
            out[alg] = bufToHex(digest);
        }
        if (keyText) {
            const keyBytes = new TextEncoder().encode(keyText);
            const cryptoKey = await crypto.subtle.importKey(
                'raw',
                keyBytes,
                { name: 'HMAC', hash: 'SHA-256' },
                false,
                ['sign']
            );
            const sig = await crypto.subtle.sign('HMAC', cryptoKey, buf);
            out['HMAC-SHA256'] = bufToHex(sig);
        }
        setHashes(out);
    }, []);

    useEffect(() => {
        if (hashedFileName) return;
        const bytes = new TextEncoder().encode(hashInput);
        computeBufferHashes(bytes.buffer, hmacKey);
    }, [hashInput, hmacKey, hashedFileName, computeBufferHashes]);

    const handleHashFile = async (f: File) => {
        setHashedFileName(f.name);
        const buf = await f.arrayBuffer();
        await computeBufferHashes(buf, hmacKey);
    };

    const expInfo = (() => {
        if (!jwtParsed?.payload || typeof jwtParsed.payload.exp !== 'number') return null;
        const expMs = jwtParsed.payload.exp * 1000;
        const expired = Date.now() > expMs;
        return { expired, date: new Date(expMs).toLocaleString() };
    })();

    return (
        <div className="h-full min-h-0 flex flex-col gap-4 p-4 md:p-6 max-w-6xl mx-auto">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <ShieldCheck size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-unbounded text-white">Security Toolkit</h1>
                        <p className="text-xs text-zinc-400">Cryptographic passwords, JWT inspection, and SHA/HMAC hashing — 100% offline WebCrypto.</p>
                    </div>
                </div>

                <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                    {([
                        { id: 'password', label: 'Passwords', icon: KeyRound },
                        { id: 'jwt', label: 'JWT Decoder', icon: FileKey2 },
                        { id: 'hash', label: 'Hash / HMAC', icon: Hash },
                    ] as const).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                                tab === t.id ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                            }`}
                        >
                            <t.icon size={14} />
                            <span>{t.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto">
                {tab === 'password' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-7 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6 space-y-5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">Generated Secret</span>
                                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                                    entropy >= 80 ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25' :
                                    entropy >= 50 ? 'bg-amber-500/10 text-amber-300 border-amber-500/25' :
                                    'bg-red-500/10 text-red-300 border-red-500/25'
                                }`}>
                                    ~{entropy} bits entropy
                                </span>
                            </div>

                            <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-lg text-white break-all select-all">
                                {password}
                            </div>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={generatePassword}
                                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 transition-all"
                                >
                                    <RefreshCw size={14} />
                                    <span>Regenerate</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => copyText(password, 'pw')}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white transition-all"
                                >
                                    {copied === 'pw' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                                    <span>{copied === 'pw' ? 'Copied' : 'Copy'}</span>
                                </button>
                            </div>
                        </div>

                        <div className="lg:col-span-5 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6 space-y-4">
                            <div className="flex gap-2 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                                <button
                                    type="button"
                                    onClick={() => setPwMode('chars')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${pwMode === 'chars' ? 'bg-zinc-800 text-white' : 'text-zinc-400'}`}
                                >
                                    Random Characters
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPwMode('phrase')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${pwMode === 'phrase' ? 'bg-zinc-800 text-white' : 'text-zinc-400'}`}
                                >
                                    Passphrase
                                </button>
                            </div>

                            {pwMode === 'chars' ? (
                                <>
                                    <div>
                                        <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
                                            <span>Length</span>
                                            <strong className="text-white">{length} chars</strong>
                                        </div>
                                        <input type="range" min={8} max={64} value={length} onChange={(e) => setLength(Number(e.target.value))} className="w-full accent-indigo-500" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2.5 pt-2">
                                        {[
                                            { label: 'Uppercase (A-Z)', val: useUpper, set: setUseUpper },
                                            { label: 'Lowercase (a-z)', val: useLower, set: setUseLower },
                                            { label: 'Numbers (0-9)', val: useDigits, set: setUseDigits },
                                            { label: 'Symbols (!@#)', val: useSymbols, set: setUseSymbols },
                                        ].map((opt) => (
                                            <label key={opt.label} className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 cursor-pointer">
                                                <input type="checkbox" checked={opt.val} onChange={(e) => opt.set(e.target.checked)} className="rounded" />
                                                <span>{opt.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div>
                                    <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
                                        <span>Word Count</span>
                                        <strong className="text-white">{wordCount} words</strong>
                                    </div>
                                    <input type="range" min={3} max={10} value={wordCount} onChange={(e) => setWordCount(Number(e.target.value))} className="w-full accent-indigo-500" />
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {tab === 'jwt' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-5 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">Encoded JWT</span>
                                <button
                                    type="button"
                                    onClick={() => setJwtInput(createSampleJwt())}
                                    className="text-[11px] text-indigo-400 hover:text-indigo-300"
                                >
                                    Load Unsigned Sample
                                </button>
                            </div>
                            <textarea
                                value={jwtInput}
                                onChange={(e) => setJwtInput(e.target.value)}
                                placeholder="Paste a JWT token (eyJ...) — decoded 100% locally"
                                className="w-full h-64 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 resize-none"
                            />
                            {jwtError && (
                                <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                                    <AlertCircle size={14} className="shrink-0" />
                                    <span>{jwtError}</span>
                                </div>
                            )}
                        </div>

                        <div className="lg:col-span-7 space-y-4">
                            {expInfo && (
                                <div className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium ${
                                    expInfo.expired ? 'bg-red-500/10 border-red-500/25 text-red-300' : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                                }`}>
                                    {expInfo.expired ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
                                    <span>{expInfo.expired ? 'Token Expired' : 'Token Valid (by exp)'} — {expInfo.date}</span>
                                </div>
                            )}

                            <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-2">
                                <span className="text-[11px] font-bold uppercase tracking-widest text-indigo-400">Header</span>
                                <pre className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto">
                                    {jwtParsed ? JSON.stringify(jwtParsed.header, null, 2) : '// Header will appear here'}
                                </pre>
                            </div>

                            <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-2">
                                <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">Payload</span>
                                <pre className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto">
                                    {jwtParsed ? JSON.stringify(jwtParsed.payload, null, 2) : '// Payload claims will appear here'}
                                </pre>
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'hash' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-5 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">Input Text or File</span>
                                <label className="text-[11px] text-indigo-400 hover:text-indigo-300 cursor-pointer font-semibold">
                                    Add File
                                    <input
                                        type="file"
                                        className="hidden"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) handleHashFile(f);
                                            e.target.value = '';
                                        }}
                                    />
                                </label>
                            </div>
                            {hashedFileName ? (
                                <div className="p-4 rounded-xl bg-zinc-950 border border-indigo-500/30 flex items-center justify-between">
                                    <span className="text-xs font-medium text-white truncate">{hashedFileName}</span>
                                    <button type="button" onClick={() => setHashedFileName(null)} className="text-xs text-zinc-400 hover:text-white">
                                        Switch to text
                                    </button>
                                </div>
                            ) : (
                                <textarea
                                    value={hashInput}
                                    onChange={(e) => setHashInput(e.target.value)}
                                    placeholder="Type or paste text to hash..."
                                    className="w-full h-44 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50 resize-none"
                                />
                            )}
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">Optional HMAC-SHA256 Secret Key</label>
                                <input
                                    type="text"
                                    value={hmacKey}
                                    onChange={(e) => setHmacKey(e.target.value)}
                                    placeholder="Leave blank for standard digests"
                                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-white placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50"
                                />
                            </div>
                        </div>

                        <div className="lg:col-span-7 space-y-2.5">
                            {Object.entries(hashes).map(([alg, hex]) => (
                                <div key={alg} className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 flex items-center justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-400 mb-1">{alg}</div>
                                        <div className="text-xs font-mono text-zinc-200 break-all">{hex}</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => copyText(hex, alg)}
                                        className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-white shrink-0"
                                        title={`Copy ${alg}`}
                                    >
                                        {copied === alg ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
