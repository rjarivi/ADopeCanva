import React, { useState, useMemo } from 'react';
import { Regex, AlertCircle, Sparkles } from 'lucide-react';

const PRESETS = [
    { label: 'Email', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', flags: 'g' },
    { label: 'URL', pattern: 'https?://[^\\s/$.?#].[^\\s]*', flags: 'gi' },
    { label: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: 'g' },
    { label: 'ISO Date', pattern: '(\\d{4})-(\\d{2})-(\\d{2})', flags: 'g' },
    { label: 'Hex Color', pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b', flags: 'g' },
];

export default function RegexTester() {
    const [pattern, setPattern] = useState('([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
    const [flags, setFlags] = useState('gm');
    const [text, setText] = useState(
        'Contact support@adopecanva.com or hello@example.org for details.\nBackup: admin@studio.dev (2026-12-14).'
    );
    const [replaceWith, setReplaceWith] = useState('$1 [at] $2');

    const toggleFlag = (f: string) => {
        setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f));
    };

    const { matches, error, replaced } = useMemo(() => {
        if (!pattern) return { matches: [], error: null, replaced: text };
        try {
            const safeFlags = flags.includes('g') ? flags : `${flags}g`;
            const re = new RegExp(pattern, safeFlags);
            const list: { index: number; match: string; groups: string[] }[] = [];
            let m: RegExpExecArray | null;
            let guard = 0;
            while ((m = re.exec(text)) !== null && guard < 500) {
                list.push({ index: m.index, match: m[0], groups: m.slice(1) });
                if (m[0] === '') re.lastIndex++;
                guard++;
                if (!flags.includes('g')) break;
            }
            const rep = text.replace(new RegExp(pattern, flags), replaceWith);
            return { matches: list, error: null, replaced: rep };
        } catch (err) {
            return { matches: [], error: (err as Error).message, replaced: text };
        }
    }, [pattern, flags, text, replaceWith]);

    const highlightedSegments = useMemo(() => {
        if (error || matches.length === 0) return [{ text, hit: false }];
        const segs: { text: string; hit: boolean }[] = [];
        let cursor = 0;
        for (const m of matches) {
            if (m.index > cursor) segs.push({ text: text.slice(cursor, m.index), hit: false });
            if (m.match.length > 0) segs.push({ text: m.match, hit: true });
            cursor = m.index + m.match.length;
        }
        if (cursor < text.length) segs.push({ text: text.slice(cursor), hit: false });
        return segs;
    }, [text, matches, error]);

    return (
        <div className="h-full min-h-0 flex flex-col gap-4 p-4 md:p-6 max-w-7xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <Regex size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-unbounded text-white">Regex Tester</h1>
                        <p className="text-xs text-zinc-400">Live match highlighting, capture groups, flags, and replacement preview.</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 mr-1 inline-flex items-center gap-1"><Sparkles size={12} /> Presets:</span>
                    {PRESETS.map((p) => (
                        <button
                            key={p.label}
                            type="button"
                            onClick={() => { setPattern(p.pattern); setFlags(p.flags); }}
                            className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-indigo-500/40 text-xs text-zinc-300 hover:text-white"
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Pattern & Flags */}
            <div className="flex flex-wrap items-center gap-3 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-3 shrink-0">
                <div className="flex-1 min-w-[240px] flex items-center bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 font-mono text-sm">
                    <span className="text-zinc-500 mr-1">/</span>
                    <input
                        value={pattern}
                        onChange={(e) => setPattern(e.target.value)}
                        placeholder="Enter regular expression..."
                        className="flex-1 bg-transparent text-white focus:outline-none"
                    />
                    <span className="text-zinc-500 ml-1">/{flags}</span>
                </div>

                <div className="flex items-center gap-1">
                    {['g', 'i', 'm', 's', 'u'].map((f) => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => toggleFlag(f)}
                            className={`w-8 h-8 rounded-lg font-mono text-xs font-bold border transition-all ${
                                flags.includes(f)
                                    ? 'bg-indigo-600 border-indigo-500 text-white'
                                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>

                <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
                    {matches.length} match{matches.length !== 1 ? 'es' : ''}
                </span>
            </div>

            {error && (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 shrink-0">
                    <AlertCircle size={14} />
                    <span>{error}</span>
                </div>
            )}

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Test String & Highlight */}
                <div className="lg:col-span-7 min-h-0 flex flex-col gap-3">
                    <div className="flex-1 min-h-0 flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Test String</span>
                        <textarea
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            className="flex-1 min-h-[120px] p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 focus:outline-none focus:border-indigo-500/50 resize-none"
                        />
                    </div>
                    <div className="flex-1 min-h-0 flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">Live Highlight</span>
                        <div className="flex-1 overflow-auto p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-300 whitespace-pre-wrap break-words">
                            {highlightedSegments.map((s, i) =>
                                s.hit ? (
                                    <mark key={i} className="bg-indigo-500/35 text-white rounded px-0.5 border border-indigo-400/50">
                                        {s.text}
                                    </mark>
                                ) : (
                                    <span key={i}>{s.text}</span>
                                )
                            )}
                        </div>
                    </div>
                </div>

                {/* Matches & Replace */}
                <div className="lg:col-span-5 min-h-0 flex flex-col gap-3">
                    <div className="flex-1 min-h-0 flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Match &amp; Capture Groups</span>
                        <div className="flex-1 overflow-y-auto space-y-2">
                            {matches.length === 0 ? (
                                <p className="text-xs text-zinc-500">No matches found.</p>
                            ) : (
                                matches.map((m, i) => (
                                    <div key={i} className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono space-y-1">
                                        <div className="flex justify-between text-zinc-400">
                                            <span>Match #{i + 1}</span>
                                            <span>index {m.index}</span>
                                        </div>
                                        <div className="text-emerald-300 break-all">{m.match}</div>
                                        {m.groups.length > 0 && (
                                            <div className="pt-1 border-t border-zinc-800/70 text-[11px] text-zinc-400 space-y-0.5">
                                                {m.groups.map((g, gi) => (
                                                    <div key={gi}>Group {gi + 1}: <span className="text-indigo-300">{g ?? '(undefined)'}</span></div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-2 shrink-0">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Replace Preview</span>
                        <input
                            value={replaceWith}
                            onChange={(e) => setReplaceWith(e.target.value)}
                            placeholder="Replacement pattern ($1, $2...)"
                            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-white"
                        />
                        <pre className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-300 max-h-28 overflow-auto whitespace-pre-wrap">
                            {replaced}
                        </pre>
                    </div>
                </div>
            </div>
        </div>
    );
}
