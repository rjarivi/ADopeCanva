import React, { useState } from 'react';
import { Box, Copy, Check } from 'lucide-react';

export default function CssEffectsGenerator() {
    const [x, setX] = useState(0);
    const [y, setY] = useState(16);
    const [blur, setBlur] = useState(40);
    const [spread, setSpread] = useState(-8);
    const [opacity, setOpacity] = useState(0.45);
    const [radius, setRadius] = useState(24);
    const [glassBlur, setGlassBlur] = useState(14);
    const [shadowColor, setShadowColor] = useState('#4f46e5');
    const [copied, setCopied] = useState(false);

    const r = parseInt(shadowColor.slice(1, 3), 16) || 79;
    const g = parseInt(shadowColor.slice(3, 5), 16) || 70;
    const b = parseInt(shadowColor.slice(5, 7), 16) || 229;

    const shadowCss = `${x}px ${y}px ${blur}px ${spread}px rgba(${r}, ${g}, ${b}, ${opacity})`;
    const cssCode = [
        `border-radius: ${radius}px;`,
        `box-shadow: ${shadowCss};`,
        `background: rgba(24, 24, 27, 0.65);`,
        `backdrop-filter: blur(${glassBlur}px);`,
        `border: 1px solid rgba(255, 255, 255, 0.12);`,
    ].join('\n');

    return (
        <div className="h-full min-h-0 flex flex-col gap-5 p-4 md:p-6 max-w-6xl mx-auto">
            <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                    <Box size={24} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold font-unbounded text-white">CSS Shadow &amp; Glass Generator</h1>
                    <p className="text-xs text-zinc-400">Tune box-shadow, border-radius, and backdrop blur with live preview.</p>
                </div>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-4 overflow-y-auto">
                    {[
                        { label: 'Horizontal Offset (X)', val: x, set: setX, min: -60, max: 60, unit: 'px' },
                        { label: 'Vertical Offset (Y)', val: y, set: setY, min: -60, max: 60, unit: 'px' },
                        { label: 'Shadow Blur', val: blur, set: setBlur, min: 0, max: 120, unit: 'px' },
                        { label: 'Shadow Spread', val: spread, set: setSpread, min: -40, max: 40, unit: 'px' },
                        { label: 'Border Radius', val: radius, set: setRadius, min: 0, max: 64, unit: 'px' },
                        { label: 'Glass Backdrop Blur', val: glassBlur, set: setGlassBlur, min: 0, max: 32, unit: 'px' },
                    ].map((s) => (
                        <div key={s.label}>
                            <div className="flex justify-between text-xs text-zinc-400 mb-1">
                                <span>{s.label}</span>
                                <strong className="text-white">{s.val}{s.unit}</strong>
                            </div>
                            <input type="range" min={s.min} max={s.max} value={s.val} onChange={(e) => s.set(Number(e.target.value))} className="w-full accent-indigo-500" />
                        </div>
                    ))}

                    <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                            <div className="flex justify-between text-xs text-zinc-400 mb-1">
                                <span>Opacity</span>
                                <strong className="text-white">{Math.round(opacity * 100)}%</strong>
                            </div>
                            <input type="range" min={0} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full accent-indigo-500" />
                        </div>
                        <div>
                            <label className="block text-xs text-zinc-400 mb-1">Shadow Color</label>
                            <input type="color" value={shadowColor} onChange={(e) => setShadowColor(e.target.value)} className="w-full h-8 rounded-lg bg-zinc-950 border border-zinc-800 cursor-pointer" />
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-7 flex flex-col gap-4 min-h-0">
                    <div
                        className="flex-1 min-h-[240px] rounded-2xl border border-zinc-800 flex items-center justify-center p-8 relative overflow-hidden"
                        style={{ background: 'radial-gradient(circle at 30% 30%, rgba(79,70,229,0.28), #09090b 70%)' }}
                    >
                        <div
                            className="w-72 h-44 flex flex-col items-center justify-center text-center p-6"
                            style={{
                                borderRadius: `${radius}px`,
                                boxShadow: shadowCss,
                                background: 'rgba(24, 24, 27, 0.65)',
                                backdropFilter: `blur(${glassBlur}px)`,
                                border: '1px solid rgba(255, 255, 255, 0.12)',
                            }}
                        >
                            <span className="text-sm font-bold text-white">Glass Card Preview</span>
                            <span className="text-xs text-zinc-400 mt-1">Adjust sliders to customize</span>
                        </div>
                    </div>

                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-2 shrink-0">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">Generated CSS</span>
                            <button
                                type="button"
                                onClick={() => { navigator.clipboard.writeText(cssCode); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 hover:text-white"
                            >
                                {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                <span>{copied ? 'Copied' : 'Copy CSS'}</span>
                            </button>
                        </div>
                        <pre className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-emerald-300 overflow-x-auto">{cssCode}</pre>
                    </div>
                </div>
            </div>
        </div>
    );
}
