
import React, { useState, useMemo } from 'react';
import { Copy, Check, Download, Sparkles, RefreshCcw, Eraser } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Toggle } from '../../components/ui/Toggle';

interface CleanerOptions {
    removeString: string;
    removeEmptyLines: boolean;
    trimLines: boolean;
    removeDuplicateLines: boolean;
    removeLineBreaks: boolean;
    smartQuotes: boolean;
    collapseSpaces: boolean;
}

function applyCleaning(text: string, opts: CleanerOptions): string {
    let res = text;

    if (opts.removeString) {
        res = res.split(opts.removeString).join('');
    }

    if (opts.smartQuotes) {
        res = res
            .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
            .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
            .replace(/[\u2013\u2014]/g, '-')
            .replace(/\u2026/g, '...');
    }

    res = res.split('\n').map(line => {
        let l = line;
        if (opts.collapseSpaces) l = l.replace(/[ \t]+/g, ' ');
        if (opts.trimLines) l = l.trim();
        return l;
    }).join('\n');

    if (opts.removeDuplicateLines) {
        const seen = new Set<string>();
        res = res.split('\n').filter(line => {
            const key = line.trim();
            if (key === '') return true; // blank handling is separate
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        }).join('\n');
    }

    if (opts.removeEmptyLines) {
        res = res.split('\n').filter(line => line.trim() !== '').join('\n');
    }

    if (opts.removeLineBreaks) {
        res = res.split('\n').filter(line => line.trim() !== '').join(' ');
    }

    return res;
}

type ToggleKey = 'removeEmptyLines' | 'trimLines' | 'removeDuplicateLines' | 'removeLineBreaks' | 'smartQuotes' | 'collapseSpaces';

const TOGGLES: { key: ToggleKey; label: string }[] = [
    { key: 'trimLines', label: 'Trim lines (leading/trailing)' },
    { key: 'removeDuplicateLines', label: 'Remove duplicate lines' },
    { key: 'removeEmptyLines', label: 'Remove extra blank lines' },
    { key: 'removeLineBreaks', label: 'Remove line-breaks (single paragraph)' },
    { key: 'smartQuotes', label: 'Normalize smart quotes & dashes' },
    { key: 'collapseSpaces', label: 'Collapse multiple spaces' },
];

export const TextCleaner: React.FC = () => {
    const [cleanerInput, setCleanerInput] = useState('');
    const [removeString, setRemoveString] = useState('');
    const [opts, setOpts] = useState<CleanerOptions>({
        removeString: '',
        removeEmptyLines: true,
        trimLines: false,
        removeDuplicateLines: false,
        removeLineBreaks: false,
        smartQuotes: false,
        collapseSpaces: false,
    });
    const [copied, setCopied] = useState(false);

    const setRemoveStringLocal = (value: string) => {
        setRemoveString(value);
        setOpts(prev => ({ ...prev, removeString: value }));
    };

    const cleanedText = useMemo(() => {
        if (!cleanerInput) return '';
        return applyCleaning(cleanerInput, { ...opts, removeString });
    }, [cleanerInput, opts, removeString]);

    // Live stats: what cleaning did
    const stats = useMemo(() => {
        const inputLines = cleanerInput ? cleanerInput.split('\n').length : 0;
        const outputLines = cleanedText ? cleanedText.split('\n').length : 0;
        return {
            linesDelta: inputLines - outputLines,
            charsDelta: cleanerInput.length - cleanedText.length,
            outputLines,
        };
    }, [cleanerInput, cleanedText]);

    const handleCopy = () => {
        navigator.clipboard.writeText(cleanedText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        if (!cleanedText) return;
        const blob = new Blob([cleanedText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'cleaned-text.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleReset = () => {
        setCleanerInput('');
        setRemoveString('');
        setOpts(prev => ({ ...prev, removeString: '' }));
    };

    return (
        <div className="max-w-[1800px] mx-auto p-4 lg:p-6 animate-fade-in min-h-[calc(100dvh-120px)] lg:h-[calc(100dvh-120px)] flex flex-col">
            <div className="flex flex-col flex-1 min-h-0 bg-zinc-950/30 rounded-3xl border border-white/[0.08] overflow-hidden shadow-2xl p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
                    <div>
                        <h2 className="text-2xl font-black text-white mb-1 flex items-center gap-2.5 font-unbounded uppercase tracking-wider">
                            <span className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                                <RefreshCcw size={20} aria-hidden="true" />
                            </span>
                            Text Cleaner
                        </h2>
                        <p className="text-zinc-400 text-sm">Remove specific phrases, repetitive text, and clean up formatting artifacts.</p>
                    </div>
                    {(cleanerInput || removeString) && (
                        <Button variant="secondary" size="sm" onClick={handleReset}>
                            <RefreshCcw size={14} className="mr-1.5" aria-hidden="true" /> Reset
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">
                    {/* Input Column */}
                    <div className="flex flex-col gap-4 min-h-0">
                        <div className="flex-1 min-h-[140px] flex flex-col gap-2">
                            <label htmlFor="tc-raw-input" className="text-sm font-medium text-zinc-400">Raw Text Input</label>
                            <textarea
                                id="tc-raw-input"
                                value={cleanerInput}
                                onChange={(e) => setCleanerInput(e.target.value)}
                                placeholder="Paste your messy text here..."
                                className="flex-1 w-full bg-zinc-900/50 border border-white/[0.08] rounded-xl p-4 text-zinc-300 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 resize-none font-mono text-sm leading-relaxed custom-scrollbar"
                            />
                        </div>
                        <div className="h-32 lg:h-2/5 min-h-[100px] flex flex-col gap-2">
                            <label htmlFor="tc-remove-string" className="text-sm font-medium text-zinc-400">Phrase to Remove (Exact Match)</label>
                            <textarea
                                id="tc-remove-string"
                                value={removeString}
                                onChange={(e) => setRemoveStringLocal(e.target.value)}
                                placeholder={'e.g. Copy\nAdd to Design'}
                                className="flex-1 w-full bg-red-900/10 border border-red-500/20 rounded-xl p-4 text-zinc-300 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-red-500/50 resize-none font-mono text-sm custom-scrollbar"
                            />
                        </div>

                        {/* Operations */}
                        <div className="bg-zinc-900/40 border border-white/[0.08] rounded-xl p-4 space-y-3 shrink-0">
                            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                                <Eraser size={12} className="text-indigo-400" aria-hidden="true" /> Operations
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {TOGGLES.map(t => (
                                    <div key={t.key} className="min-w-0 flex items-center px-3 py-2 rounded-lg bg-zinc-950/50 border border-white/[0.06]">
                                        <Toggle
                                            enabled={opts[t.key]}
                                            onChange={(val) => setOpts(prev => ({ ...prev, [t.key]: val }))}
                                            label={t.label}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Output Column */}
                    <div className="flex flex-col gap-2 min-h-[240px]">
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-zinc-400">Cleaned Result</span>
                            <div className="flex items-center gap-2">
                                <Button size="sm" variant="secondary" onClick={handleDownload} disabled={!cleanedText}>
                                    <Download size={14} className="mr-2" aria-hidden="true" /> Download .txt
                                </Button>
                                <Button size="sm" variant="secondary" onClick={handleCopy} disabled={!cleanedText}>
                                    {copied ? <Check size={14} className="mr-2 text-emerald-400" aria-hidden="true" /> : <Copy size={14} className="mr-2" aria-hidden="true" />}
                                    {copied ? 'Copied' : 'Copy Result'}
                                </Button>
                            </div>
                        </div>
                        <div className="flex-1 bg-zinc-950 border border-white/[0.08] rounded-xl p-4 relative group overflow-hidden min-h-0">
                            <div className="absolute inset-0 overflow-auto custom-scrollbar p-4">
                                {cleanedText ? (
                                    <pre className="font-mono text-sm text-zinc-200 whitespace-pre-wrap break-all">{cleanedText}</pre>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-zinc-500 gap-2">
                                        <Sparkles size={24} className="opacity-30" aria-hidden="true" />
                                        <p className="text-sm">Cleaned text will appear here</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Live stats */}
                        {cleanerInput && (
                            <div className="grid grid-cols-3 gap-2 text-center shrink-0">
                                <Stat label="Lines Removed" value={stats.linesDelta > 0 ? stats.linesDelta : 0} />
                                <Stat label="Chars Removed" value={stats.charsDelta > 0 ? stats.charsDelta : 0} />
                                <Stat label="Lines Out" value={stats.outputLines} />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

const Stat = ({ label, value }: { label: string; value: number }) => (
    <div className="bg-zinc-900/50 border border-white/[0.08] rounded-lg py-2 px-3">
        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">{label}</p>
        <p className="text-sm font-black font-unbounded tabular-nums text-indigo-400">{value.toLocaleString()}</p>
    </div>
);
