import React, { useState } from 'react';
import { Contrast, ArrowLeftRight, CheckCircle2, XCircle } from 'lucide-react';

function hexToRgb(hex: string): [number, number, number] {
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [255, 255, 255];
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: [number, number, number]): number {
    const [rs, gs, bs] = [r, g, b].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(hex1: string, hex2: string): number {
    const l1 = luminance(hexToRgb(hex1));
    const l2 = luminance(hexToRgb(hex2));
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export default function WcagContrastChecker() {
    const [fg, setFg] = useState('#f4f4f5');
    const [bg, setBg] = useState('#4f46e5');

    const ratio = contrastRatio(fg, bg);
    const checks = [
        { label: 'AA Normal Text (4.5:1)', pass: ratio >= 4.5 },
        { label: 'AA Large Text (3.0:1)', pass: ratio >= 3.0 },
        { label: 'AAA Normal Text (7.0:1)', pass: ratio >= 7.0 },
        { label: 'AAA Large Text (4.5:1)', pass: ratio >= 4.5 },
    ];

    return (
        <div className="h-full min-h-0 flex flex-col gap-5 p-4 md:p-6 max-w-5xl mx-auto">
            <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                    <Contrast size={24} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold font-unbounded text-white">WCAG Contrast Checker</h1>
                    <p className="text-xs text-zinc-400">Verify foreground &amp; background contrast against WCAG 2.1 AA/AAA rules.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-end gap-2">
                        <div className="flex-1 space-y-1.5">
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-400">Foreground</label>
                            <div className="flex items-center gap-2 p-2 rounded-xl bg-zinc-950 border border-zinc-800">
                                <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="w-8 h-8 rounded cursor-pointer bg-transparent border-0" />
                                <input value={fg} onChange={(e) => setFg(e.target.value)} className="flex-1 bg-transparent font-mono text-xs text-white focus:outline-none" />
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => { const tmp = fg; setFg(bg); setBg(tmp); }}
                            className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white mb-0.5"
                            title="Swap colors"
                        >
                            <ArrowLeftRight size={15} />
                        </button>
                        <div className="flex-1 space-y-1.5">
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-400">Background</label>
                            <div className="flex items-center gap-2 p-2 rounded-xl bg-zinc-950 border border-zinc-800">
                                <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="w-8 h-8 rounded cursor-pointer bg-transparent border-0" />
                                <input value={bg} onChange={(e) => setBg(e.target.value)} className="flex-1 bg-transparent font-mono text-xs text-white focus:outline-none" />
                            </div>
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-center">
                        <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Contrast Ratio</div>
                        <div className="text-4xl font-unbounded font-bold text-white mt-1">{ratio.toFixed(2)}:1</div>
                    </div>

                    <div className="space-y-2">
                        {checks.map((c) => (
                            <div key={c.label} className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                                c.pass ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300' : 'bg-red-500/10 border-red-500/25 text-red-300'
                            }`}>
                                <span>{c.label}</span>
                                <span className="inline-flex items-center gap-1">
                                    {c.pass ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                                    {c.pass ? 'PASS' : 'FAIL'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-zinc-800 p-8 flex flex-col justify-center gap-6" style={{ backgroundColor: bg, color: fg }}>
                    <div>
                        <span className="text-xs uppercase tracking-widest font-bold opacity-80">Live Typography Preview</span>
                        <h2 className="text-3xl font-bold mt-2">Accessible design starts with clear contrast.</h2>
                    </div>
                    <p className="text-sm leading-relaxed opacity-90">
                        Normal body text (14px–16px) requires at least a 4.5:1 ratio for WCAG AA compliance and 7.0:1 for AAA. Large headings (18pt+ or 14pt+ bold) require 3.0:1 for AA.
                    </p>
                    <div className="flex flex-wrap gap-3">
                        <span className="px-4 py-2 rounded-xl text-xs font-bold border" style={{ borderColor: fg }}>
                            Outlined Button
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
