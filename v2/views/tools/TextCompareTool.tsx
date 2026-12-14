import React, { useState, useMemo } from 'react';
import { Button } from '../../components/ui/Button';
import { GitCompare, Copy, Check, Trash2, ArrowLeftRight, AlignLeft, AlignRight, Columns2, Maximize2 } from 'lucide-react';

type DiffType = 'equal' | 'add' | 'remove';
type ViewMode = 'split' | 'diff';

interface WordTok {
    text: string;
    changed: boolean;
}

interface DiffLine {
    type: DiffType;
    leftLine: string | null;
    rightLine: string | null;
    leftNum: number | null;
    rightNum: number | null;
    leftWords?: WordTok[];
    rightWords?: WordTok[];
}

interface DiffOptions {
    ignoreCase: boolean;
    ignoreSpaces: boolean;
    ignoreBlankLines: boolean;
    wordDiff: boolean;
}

function computeDiff(left: string, right: string, opts: DiffOptions): DiffLine[] {
    const MAX_LINES = 2000;
    const rawLeft = left ? left.split('\n') : [];
    const rawRight = right ? right.split('\n') : [];
    if (rawLeft.length > MAX_LINES || rawRight.length > MAX_LINES) {
        return [{
            type: 'equal',
            leftLine: `[Files too large to diff — limit is ${MAX_LINES} lines]`,
            rightLine: `[Files too large to diff — limit is ${MAX_LINES} lines]`,
            leftNum: 1,
            rightNum: 1,
        }];
    }

    const leftEntries = rawLeft
        .map((line, i) => ({ line, num: i + 1 }))
        .filter((e) => !opts.ignoreBlankLines || e.line.trim().length > 0);
    const rightEntries = rawRight
        .map((line, i) => ({ line, num: i + 1 }))
        .filter((e) => !opts.ignoreBlankLines || e.line.trim().length > 0);

    const m = leftEntries.length;
    const n = rightEntries.length;

    const norm = (s: string) => {
        let out = s;
        if (opts.ignoreSpaces) out = out.trim().replace(/\s+/g, ' ');
        if (opts.ignoreCase) out = out.toLowerCase();
        return out;
    };
    const leftNorm = leftEntries.map((e) => norm(e.line));
    const rightNorm = rightEntries.map((e) => norm(e.line));

    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            dp[i][j] = leftNorm[i] === rightNorm[j]
                ? dp[i + 1][j + 1] + 1
                : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }

    const result: DiffLine[] = [];
    let li = 0, ri = 0;

    while (li < m || ri < n) {
        if (li < m && ri < n && leftNorm[li] === rightNorm[ri]) {
            result.push({
                type: 'equal',
                leftLine: leftEntries[li].line,
                rightLine: rightEntries[ri].line,
                leftNum: leftEntries[li].num,
                rightNum: rightEntries[ri].num,
            });
            li++; ri++;
        } else if (ri < n && (li >= m || dp[li][ri + 1] >= dp[li + 1][ri])) {
            result.push({
                type: 'add',
                leftLine: null,
                rightLine: rightEntries[ri].line,
                leftNum: null,
                rightNum: rightEntries[ri].num,
            });
            ri++;
        } else {
            result.push({
                type: 'remove',
                leftLine: leftEntries[li].line,
                rightLine: null,
                leftNum: leftEntries[li].num,
                rightNum: null,
            });
            li++;
        }
    }

    return result;
}

function computeWordDiff(a: string, b: string): { left: WordTok[]; right: WordTok[] } {
    const aTok = a.split(/(\s+)/).filter((t) => t !== '');
    const bTok = b.split(/(\s+)/).filter((t) => t !== '');
    const m = aTok.length, n = bTok.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            dp[i][j] = aTok[i] === bTok[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }
    const left: WordTok[] = aTok.map((t) => ({ text: t, changed: true }));
    const right: WordTok[] = bTok.map((t) => ({ text: t, changed: true }));
    let i = 0, j = 0;
    while (i < m || j < n) {
        if (i < m && j < n && aTok[i] === bTok[j]) {
            left[i].changed = false;
            right[j].changed = false;
            i++; j++;
        } else if (j < n && (i >= m || dp[i][j + 1] >= dp[i + 1][j])) {
            j++;
        } else {
            i++;
        }
    }
    return { left, right };
}

function markWordPairs(diff: DiffLine[]): DiffLine[] {
    for (let k = 0; k < diff.length - 1; k++) {
        if (diff[k].type === 'remove' && diff[k + 1].type === 'add') {
            const pair = computeWordDiff(diff[k].leftLine ?? '', diff[k + 1].rightLine ?? '');
            diff[k].leftWords = pair.left;
            diff[k + 1].rightWords = pair.right;
        }
    }
    return diff;
}

const WordTokens: React.FC<{ toks: WordTok[]; add: boolean }> = ({ toks, add }) => (
    <>
        {toks.map((t, i) =>
            t.changed ? (
                <span key={i} className={`rounded px-0.5 ${add ? 'bg-emerald-500/30 text-emerald-100' : 'bg-red-500/30 text-red-100'}`}>{t.text}</span>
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
    const [viewMode, setViewMode] = useState<ViewMode>('split');
    const [diffOpts, setDiffOpts] = useState<DiffOptions>({
        ignoreCase: false,
        ignoreSpaces: false,
        ignoreBlankLines: false,
        wordDiff: true,
    });

    const diff = useMemo(() => {
        if (!leftText && !rightText) return [];
        const rows = computeDiff(leftText, rightText, diffOpts);
        return diffOpts.wordDiff ? markWordPairs(rows) : rows;
    }, [leftText, rightText, diffOpts]);

    const stats = useMemo(() => {
        const added = diff.filter((d) => d.type === 'add').length;
        const removed = diff.filter((d) => d.type === 'remove').length;
        const equal = diff.filter((d) => d.type === 'equal').length;
        return { added, removed, equal };
    }, [diff]);

    const handleCopy = (side: 'left' | 'right') => {
        navigator.clipboard.writeText(side === 'left' ? leftText : rightText);
        setCopied(side);
        setTimeout(() => setCopied(null), 2000);
    };

    const handleSwap = () => {
        setLeftText(rightText);
        setRightText(leftText);
    };

    return (
        <div className="max-w-7xl mx-auto min-h-[calc(100dvh-140px)] lg:h-[calc(100dvh-140px)] flex flex-col animate-slide-up gap-3">
            {/* Compact Horizontal Header & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 bg-zinc-900/70 border border-white/[0.08] rounded-2xl px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                            <GitCompare size={20} aria-hidden="true" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-white font-unbounded leading-tight">Text Compare</h2>
                            <p className="text-[11px] text-zinc-400">Live side-by-side diff</p>
                        </div>
                    </div>

                    <div className="hidden sm:block h-6 w-px bg-white/[0.08]" />

                    {/* Left-aligned Checkboxes */}
                    <div className="flex flex-wrap items-center gap-3.5">
                        {([
                            { key: 'ignoreCase' as const, label: 'Ignore Case' },
                            { key: 'ignoreSpaces' as const, label: 'Ignore Spaces' },
                            { key: 'ignoreBlankLines' as const, label: 'Ignore Blank Lines' },
                            { key: 'wordDiff' as const, label: 'Word Diff' },
                        ]).map((o) => {
                            const checked = diffOpts[o.key];
                            return (
                                <label
                                    key={o.key}
                                    className="inline-flex items-center gap-2 text-xs text-zinc-300 hover:text-white cursor-pointer select-none whitespace-nowrap"
                                >
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => setDiffOpts((prev) => ({ ...prev, [o.key]: !prev[o.key] }))}
                                        className="sr-only"
                                    />
                                    <span
                                        className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                                            checked
                                                ? 'bg-indigo-600 border-indigo-500 text-white'
                                                : 'bg-zinc-950 border-zinc-700 hover:border-zinc-500'
                                        }`}
                                    >
                                        {checked && <Check size={11} strokeWidth={3} aria-hidden="true" />}
                                    </span>
                                    <span>{o.label}</span>
                                </label>
                            );
                        })}
                    </div>
                </div>

                {/* Stats & Actions */}
                <div className="flex flex-wrap items-center gap-2">
                    {(leftText || rightText) && (
                        <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
                            <span className="text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg">+{stats.added}</span>
                            <span className="text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded-lg">−{stats.removed}</span>
                            <span className="text-zinc-400 bg-zinc-950 border border-white/[0.08] px-2 py-1 rounded-lg">{stats.equal} same</span>
                        </div>
                    )}
                    <div className="flex items-center p-0.5 rounded-lg bg-zinc-950 border border-white/[0.08]">
                        <button
                            type="button"
                            onClick={() => setViewMode('split')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                                viewMode === 'split' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
                            }`}
                            title="Edit inputs + Live Diff"
                        >
                            <Columns2 size={12} /> Live Split
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('diff')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                                viewMode === 'diff' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
                            }`}
                            title="Full-height Diff View"
                        >
                            <Maximize2 size={12} /> Diff Only
                        </button>
                    </div>
                    <Button variant="secondary" size="sm" onClick={handleSwap}>
                        <ArrowLeftRight size={13} className="mr-1" aria-hidden="true" /> Swap
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => { setLeftText(''); setRightText(''); }}>
                        <Trash2 size={13} className="mr-1" aria-hidden="true" /> Clear
                    </Button>
                </div>
            </div>

            {/* Editable Inputs (shown in Live Split mode) */}
            {viewMode === 'split' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 shrink-0">
                    <div className="flex flex-col h-44 bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/[0.08] shrink-0">
                            <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-bold uppercase tracking-widest">
                                <AlignLeft size={12} aria-hidden="true" /> Original
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                                    {leftText ? leftText.split('\n').length : 0} lines
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleCopy('left')}
                                    aria-label="Copy original text"
                                    className="text-xs flex items-center gap-1 text-zinc-400 hover:text-white transition-colors"
                                >
                                    {copied === 'left' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                    {copied === 'left' ? 'Copied' : 'Copy'}
                                </button>
                            </div>
                        </div>
                        <textarea
                            aria-label="Original text"
                            value={leftText}
                            onChange={(e) => setLeftText(e.target.value)}
                            placeholder="Paste original text here..."
                            className="flex-1 w-full bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-zinc-300 resize-none outline-none focus-visible:ring-1 focus-visible:ring-indigo-500/60 custom-scrollbar leading-relaxed"
                            spellCheck={false}
                        />
                    </div>

                    <div className="flex flex-col h-44 bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/[0.08] shrink-0">
                            <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-bold uppercase tracking-widest">
                                <AlignRight size={12} aria-hidden="true" /> Modified
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                                    {rightText ? rightText.split('\n').length : 0} lines
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleCopy('right')}
                                    aria-label="Copy modified text"
                                    className="text-xs flex items-center gap-1 text-zinc-400 hover:text-white transition-colors"
                                >
                                    {copied === 'right' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                    {copied === 'right' ? 'Copied' : 'Copy'}
                                </button>
                            </div>
                        </div>
                        <textarea
                            aria-label="Modified text"
                            value={rightText}
                            onChange={(e) => setRightText(e.target.value)}
                            placeholder="Paste modified text here..."
                            className="flex-1 w-full bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-zinc-300 resize-none outline-none focus-visible:ring-1 focus-visible:ring-indigo-500/60 custom-scrollbar leading-relaxed"
                            spellCheck={false}
                        />
                    </div>
                </div>
            )}

            {/* Live Side-by-Side Diff Output */}
            <div className="flex-1 flex flex-col rounded-2xl border border-white/[0.08] bg-zinc-950 overflow-hidden min-h-[220px]">
                <div className="grid grid-cols-2 bg-zinc-900 border-b border-white/[0.08] shrink-0">
                    <div className="flex items-center gap-2 px-4 py-2 border-r border-white/[0.08] text-[11px] text-zinc-400 font-bold uppercase tracking-widest">
                        <AlignLeft size={12} aria-hidden="true" /> Original Diff
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2 text-[11px] text-zinc-400 font-bold uppercase tracking-widest">
                        <AlignRight size={12} aria-hidden="true" /> Modified Diff
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {!leftText && !rightText ? (
                        <div className="flex items-center justify-center h-full min-h-[160px] text-zinc-600 text-xs">
                            Start typing or pasting in Original &amp; Modified above to see live differences.
                        </div>
                    ) : stats.added === 0 && stats.removed === 0 ? (
                        <div className="flex items-center justify-center h-full min-h-[160px] text-emerald-400/80 text-xs font-medium">
                            No differences — both texts are identical.
                        </div>
                    ) : (
                        <div className="font-mono text-xs">
                            {diff.map((row, idx) => (
                                <div key={idx} className="grid grid-cols-2 border-b border-white/[0.05]">
                                    <div className={`flex gap-3 px-3 py-1 border-r border-white/[0.06] ${row.type === 'remove' ? 'bg-red-500/10' : row.type === 'add' ? 'bg-zinc-900/30' : ''}`}>
                                        <span className="text-zinc-600 select-none w-7 shrink-0 text-right tabular-nums">{row.leftNum ?? ''}</span>
                                        <span className={`whitespace-pre-wrap break-all ${row.type === 'remove' ? 'text-red-300' : 'text-zinc-400'}`}>
                                            {row.type === 'remove' && <span className="text-red-500 mr-1 select-none">−</span>}
                                            {row.leftWords ? <WordTokens toks={row.leftWords} add={false} /> : row.leftLine ?? ''}
                                        </span>
                                    </div>
                                    <div className={`flex gap-3 px-3 py-1 ${row.type === 'add' ? 'bg-emerald-500/10' : row.type === 'remove' ? 'bg-zinc-900/30' : ''}`}>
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
        </div>
    );
};
