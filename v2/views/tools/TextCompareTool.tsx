import React, { useState, useMemo } from 'react';
import { Button } from '../../components/ui/Button';
import { Toggle } from '../../components/ui/Toggle';
import { GitCompare, Copy, Check, Trash2, ArrowLeftRight, AlignLeft, AlignRight, Diff } from 'lucide-react';

type DiffType = 'equal' | 'add' | 'remove';

interface DiffLine {
    type: DiffType;
    leftLine: string | null;
    rightLine: string | null;
    leftNum: number | null;
    rightNum: number | null;
    /** Word-level tokens for changed rows (word-diff mode) */
    leftWords?: WordTok[];
    rightWords?: WordTok[];
}

interface WordTok {
    text: string;
    changed: boolean;
}

interface DiffOptions {
    ignoreCase: boolean;
    ignoreWhitespace: boolean;
    wordDiff: boolean;
    onChange: (opts: Partial<DiffOptions>) => void;
}

// Simple line-by-line LCS diff (comparison uses the normalized form when options are on)
function computeDiff(left: string, right: string, ignoreCase: boolean, ignoreWhitespace: boolean): DiffLine[] {
    const MAX_LINES = 2000;
    if (left.length > MAX_LINES || right.length > MAX_LINES) {
        return [{ type: 'equal', leftLine: `[Files too large to diff — showing first ${MAX_LINES} lines]`, rightLine: `[Files too large to diff — showing first ${MAX_LINES} lines]`, leftNum: 1, rightNum: 1 }];
    }
    const leftLines = left ? left.split('\n') : [];
    const rightLines = right ? right.split('\n') : [];
    const m = leftLines.length;
    const n = rightLines.length;

    const norm = (s: string) => {
        let out = s;
        if (ignoreWhitespace) out = out.trim();
        if (ignoreCase) out = out.toLowerCase();
        return out;
    };
    const leftNorm = leftLines.map(norm);
    const rightNorm = rightLines.map(norm);

    // Build LCS table
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            if (leftNorm[i] === rightNorm[j]) {
                dp[i][j] = dp[i + 1][j + 1] + 1;
            } else {
                dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
            }
        }
    }

    // Trace back
    const result: DiffLine[] = [];
    let li = 0, ri = 0;
    let leftNum = 1, rightNum = 1;

    while (li < m || ri < n) {
        if (li < m && ri < n && leftNorm[li] === rightNorm[ri]) {
            result.push({ type: 'equal', leftLine: leftLines[li], rightLine: rightLines[ri], leftNum: leftNum++, rightNum: rightNum++ });
            li++; ri++;
        } else if (ri < n && (li >= m || dp[li][ri + 1] >= dp[li + 1][ri])) {
            result.push({ type: 'add', leftLine: null, rightLine: rightLines[ri], leftNum: null, rightNum: rightNum++ });
            ri++;
        } else {
            result.push({ type: 'remove', leftLine: leftLines[li], rightLine: null, leftNum: leftNum++, rightNum: null });
            li++;
        }
    }

    return result;
}

// Word-level LCS diff between two lines → tokens flagged as changed
function computeWordDiff(a: string, b: string): WordTok[] {
    const aTok = a.split(/(\s+)/).filter(t => t !== '');
    const bTok = b.split(/(\s+)/).filter(t => t !== '');
    const m = aTok.length, n = bTok.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            if (aTok[i] === bTok[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
            else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }
    const aOut: WordTok[] = aTok.map(t => ({ text: t, changed: true }));
    const bOut: WordTok[] = bTok.map(t => ({ text: t, changed: true }));
    let i = 0, j = 0, ai = 0, bi = 0;
    while (i < m || j < n) {
        if (i < m && j < n && aTok[i] === bTok[j]) { aOut[ai].changed = false; bOut[bi].changed = false; i++; j++; ai++; bi++; }
        else if (j < n && (i >= m || dp[i][j + 1] >= dp[i + 1][j])) { j++; bi++; }
        else { i++; ai++; }
    }
    return aOut;
}

function markWordPairs(diff: DiffLine[]): DiffLine[] {
    for (let k = 0; k < diff.length - 1; k++) {
        if (diff[k].type === 'remove' && diff[k + 1].type === 'add') {
            diff[k].leftWords = computeWordDiff(diff[k].leftLine ?? '', diff[k + 1].rightLine ?? '');
            diff[k + 1].rightWords = diff[k].leftWords;
        }
    }
    return diff;
}

const WordTokens: React.FC<{ toks: WordTok[]; add: boolean }> = ({ toks, add }) => (
    <>
        {toks.map((t, i) =>
            t.changed ? (
                <span key={i} className={`rounded px-0.5 ${add ? 'bg-green-500/30 text-green-200' : 'bg-red-500/30 text-red-200'}`}>{t.text}</span>
            ) : (
                <React.Fragment key={i}>{t.text}</React.Fragment>
            )
        )}
    </>
);

export const TextCompareTool: React.FC = () => {
    const [leftText, setLeftText] = useState('');
    const [rightText, setRightText] = useState('');
    const [copied, setCopied] = useState<'left' | 'right' | null>(null);
    const [showDiff, setShowDiff] = useState(false);
    const [diffOpts, setDiffOpts] = useState<Pick<DiffOptions, 'ignoreCase' | 'ignoreWhitespace' | 'wordDiff'>>({
        ignoreCase: false,
        ignoreWhitespace: false,
        wordDiff: true,
    });

    const diff = useMemo(() => {
        if (!showDiff || (!leftText && !rightText)) return [];
        const rows = computeDiff(leftText, rightText, diffOpts.ignoreCase, diffOpts.ignoreWhitespace);
        return diffOpts.wordDiff ? markWordPairs(rows) : rows;
    }, [leftText, rightText, showDiff, diffOpts]);

    const stats = useMemo(() => {
        const added = diff.filter(d => d.type === 'add').length;
        const removed = diff.filter(d => d.type === 'remove').length;
        const equal = diff.filter(d => d.type === 'equal').length;
        return { added, removed, equal };
    }, [diff]);

    const handleCopy = (side: 'left' | 'right') => {
        navigator.clipboard.writeText(side === 'left' ? leftText : rightText);
        setCopied(side);
        setTimeout(() => setCopied(null), 2000);
    };

    const handleSwap = () => {
        const tmp = leftText;
        setLeftText(rightText);
        setRightText(tmp);
    };

    return (
        <div className="max-w-7xl mx-auto min-h-[calc(100dvh-140px)] lg:h-[calc(100dvh-140px)] flex flex-col animate-slide-up gap-4">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                        <GitCompare size={24} aria-hidden="true" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-white font-unbounded">Text Compare</h2>
                        <p className="text-xs text-zinc-400">Side-by-side diff viewer</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex flex-wrap items-center gap-4 mr-1">
                        {([
                            { key: 'ignoreCase' as const, label: 'Ignore Case' },
                            { key: 'ignoreWhitespace' as const, label: 'Trim Lines' },
                            { key: 'wordDiff' as const, label: 'Word Diff' },
                        ]).map(o => (
                            <Toggle
                                key={o.key}
                                enabled={diffOpts[o.key]}
                                onChange={(val) => setDiffOpts(prev => ({ ...prev, [o.key]: val }))}
                                label={o.label}
                            />
                        ))}
                    </div>
                    {showDiff && (
                        <div className="flex items-center gap-2 text-xs font-mono tabular-nums mr-1">
                            <span className="text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg">+{stats.added} added</span>
                            <span className="text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded-lg">−{stats.removed} removed</span>
                            <span className="text-zinc-400 bg-zinc-800/80 border border-white/[0.08] px-2 py-1 rounded-lg">{stats.equal} unchanged</span>
                        </div>
                    )}
                    <Button variant="secondary" size="sm" onClick={handleSwap}>
                        <ArrowLeftRight size={14} className="mr-1.5" aria-hidden="true" /> Swap
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => { setLeftText(''); setRightText(''); setShowDiff(false); }}>
                        <Trash2 size={14} className="mr-1.5" aria-hidden="true" /> Clear
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => setShowDiff(v => !v)}
                        className={showDiff ? 'bg-indigo-600 hover:bg-indigo-500 border-none text-white' : ''}
                    >
                        <Diff size={14} className="mr-1.5" aria-hidden="true" />
                        {showDiff ? 'Hide Diff' : 'Compare'}
                    </Button>
                </div>
            </div>

            {/* Editor panes */}
            {!showDiff ? (
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 min-h-0">
                    {/* Left */}
                    <div className="flex flex-col min-h-[240px] bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.08] shrink-0">
                            <div className="flex items-center gap-2 text-xs text-zinc-400 font-bold uppercase tracking-widest">
                                <AlignLeft size={12} aria-hidden="true" /> Original
                            </div>
                            <button
                                type="button"
                                onClick={() => handleCopy('left')}
                                aria-label="Copy original text"
                                className="text-xs flex items-center gap-1 text-zinc-400 hover:text-white transition-colors rounded px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                {copied === 'left' ? <Check size={12} className="text-emerald-400" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                                {copied === 'left' ? 'Copied' : 'Copy'}
                            </button>
                        </div>
                        <textarea
                            aria-label="Original text"
                            value={leftText}
                            onChange={e => setLeftText(e.target.value)}
                            placeholder="Paste original text here..."
                            className="flex-1 w-full bg-zinc-950 p-4 font-mono text-sm text-zinc-300 resize-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 custom-scrollbar leading-relaxed"
                            spellCheck={false}
                        />
                        <div className="px-4 py-1.5 border-t border-white/[0.08] text-[10px] font-mono tabular-nums text-zinc-500">
                            {leftText ? leftText.split('\n').length : 0} lines · {leftText.length} chars
                        </div>
                    </div>

                    {/* Right */}
                    <div className="flex flex-col min-h-[240px] bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.08] shrink-0">
                            <div className="flex items-center gap-2 text-xs text-zinc-400 font-bold uppercase tracking-widest">
                                <AlignRight size={12} aria-hidden="true" /> Modified
                            </div>
                            <button
                                type="button"
                                onClick={() => handleCopy('right')}
                                aria-label="Copy modified text"
                                className="text-xs flex items-center gap-1 text-zinc-400 hover:text-white transition-colors rounded px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                {copied === 'right' ? <Check size={12} className="text-emerald-400" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                                {copied === 'right' ? 'Copied' : 'Copy'}
                            </button>
                        </div>
                        <textarea
                            aria-label="Modified text"
                            value={rightText}
                            onChange={e => setRightText(e.target.value)}
                            placeholder="Paste modified text here..."
                            className="flex-1 w-full bg-zinc-950 p-4 font-mono text-sm text-zinc-300 resize-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 custom-scrollbar leading-relaxed"
                            spellCheck={false}
                        />
                        <div className="px-4 py-1.5 border-t border-white/[0.08] text-[10px] font-mono tabular-nums text-zinc-500">
                            {rightText ? rightText.split('\n').length : 0} lines · {rightText.length} chars
                        </div>
                    </div>
                </div>
            ) : (
                /* Diff View */
                <div className="flex-1 grid grid-cols-2 gap-0 rounded-2xl border border-white/[0.08] overflow-hidden min-h-[280px]">
                    {/* Left column header */}
                    <div className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900 border-b border-r border-white/[0.08] text-xs text-zinc-400 font-bold uppercase tracking-widest shrink-0">
                        <AlignLeft size={12} aria-hidden="true" /> Original
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900 border-b border-white/[0.08] text-xs text-zinc-400 font-bold uppercase tracking-widest shrink-0">
                        <AlignRight size={12} aria-hidden="true" /> Modified
                    </div>

                    {/* Diff rows */}
                    <div className="col-span-2 overflow-y-auto custom-scrollbar">
                        {stats.added === 0 && stats.removed === 0 && (leftText.length > 0 || rightText.length > 0) ? (
                            <div className="flex items-center justify-center h-32 text-zinc-500 text-sm">
                                No differences — texts are identical.
                            </div>
                        ) : (
                            <div className="font-mono text-xs">
                                {diff.map((row, idx) => (
                                    <div key={idx} className="grid grid-cols-2 border-b border-white/[0.06]">
                                        {/* Left cell */}
                                        <div className={`flex gap-3 px-3 py-1 border-r border-white/[0.06] ${row.type === 'remove' ? 'bg-red-500/10' : row.type === 'add' ? 'bg-zinc-950/30' : ''}`}>
                                            <span className="text-zinc-600 select-none w-7 shrink-0 text-right tabular-nums">{row.leftNum ?? ''}</span>
                                            <span className={`whitespace-pre-wrap break-all ${row.type === 'remove' ? 'text-red-300' : 'text-zinc-400'}`}>
                                                {row.type === 'remove' && <span className="text-red-500 mr-1 select-none">−</span>}
                                                {row.leftWords ? <WordTokens toks={row.leftWords} add={false} /> : row.leftLine ?? ''}
                                            </span>
                                        </div>
                                        {/* Right cell */}
                                        <div className={`flex gap-3 px-3 py-1 ${row.type === 'add' ? 'bg-emerald-500/10' : row.type === 'remove' ? 'bg-zinc-950/30' : ''}`}>
                                            <span className="text-zinc-600 select-none w-7 shrink-0 text-right tabular-nums">{row.rightNum ?? ''}</span>
                                            <span className={`whitespace-pre-wrap break-all ${row.type === 'add' ? 'text-emerald-300' : 'text-zinc-400'}`}>
                                                {row.type === 'add' && <span className="text-emerald-500 mr-1 select-none">+</span>}
                                                {row.rightWords ? <WordTokens toks={row.rightWords} add={true} /> : row.rightLine ?? ''}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
