import React from 'react';
import { Minus, Plus, Pipette } from 'lucide-react';
import { twMerge } from 'tailwind-merge';

export const SectionLabel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <label className={twMerge('text-xs font-medium text-zinc-400 tracking-tight mb-2.5 block', className)}>
        {children}
    </label>
);

export const ColorPicker: React.FC<{
    activeColor: string;
    onChange: (color: string) => void;
    colors: { id: string; value: string; label: string }[];
    allowCustom?: boolean;
}> = ({ activeColor, onChange, colors, allowCustom = true }) => (
    <div className="flex items-center justify-between bg-zinc-900/60 p-2 rounded-xl border border-white/[0.08] hover:border-white/15 transition-colors duration-150">
        <div className="flex gap-2 flex-wrap">
            {colors.map((c) => (
                <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    aria-pressed={activeColor === c.id}
                    onClick={() => onChange(c.id)}
                    className={`w-6 h-6 rounded-full relative flex items-center justify-center transition-transform duration-150 ease-press active:scale-[0.94] hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        activeColor === c.id ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-zinc-950' : ''
                    }`}
                    style={{
                        background: c.value === 'transparent'
                            ? 'conic-gradient(#3f3f46 0 25%, #27272a 0 50%, #3f3f46 0 75%, #27272a 0)'
                            : c.value,
                        backgroundSize: '8px 8px',
                        border: c.id === 'black' ? '1px solid rgba(255,255,255,0.18)' : '1px solid rgba(255,255,255,0.08)'
                    }}
                    title={c.label}
                >
                    {activeColor === c.id && (
                        <div className={`w-1.5 h-1.5 rounded-full ${['white', 'transparent'].includes(c.id) ? 'bg-zinc-950' : 'bg-white'}`} />
                    )}
                </button>
            ))}
        </div>

        {allowCustom && (
            <>
                <div className="h-6 w-px bg-white/10 mx-2" />
                <button
                    type="button"
                    aria-label="Custom color"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <Pipette size={14} aria-hidden="true" />
                </button>
            </>
        )}
    </div>
);

export const SliderControl: React.FC<{
    value: number;
    min: number;
    max: number;
    step?: number;
    onChange: (val: number) => void;
    label: string;
    unit?: string;
}> = ({ value, min, max, step = 1, onChange, label, unit = '' }) => {
    const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

    return (
        <div className="group">
            <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs font-medium text-zinc-300">{label}</span>
                <span className="text-[11px] font-mono tabular-nums text-zinc-300 bg-zinc-950/80 border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                    {value}{unit}
                </span>
            </div>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    aria-label={`Decrease ${label}`}
                    onClick={() => onChange(Math.max(min, Number((value - step).toFixed(4))))}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800/80 rounded-lg transition-[background-color,color,transform] duration-100 ease-press active:scale-[0.94] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <Minus size={12} aria-hidden="true" />
                </button>
                <div className="relative flex-1 h-7 flex items-center">
                    <input
                        type="range"
                        aria-label={label}
                        min={min}
                        max={max}
                        step={step}
                        value={value}
                        onChange={(e) => onChange(parseFloat(e.target.value))}
                        style={{
                            background: `linear-gradient(to right, #4f46e5 0%, #4f46e5 ${pct}%, #27272a ${pct}%, #27272a 100%)`
                        }}
                        className="w-full h-1.5 rounded-full appearance-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:bg-zinc-100 [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-indigo-500/40 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:transition-[transform,background-color] [&::-webkit-slider-thumb]:duration-150 [&::-webkit-slider-thumb]:hover:scale-110 [&::-webkit-slider-thumb]:hover:bg-white [&::-webkit-slider-thumb]:active:scale-95"
                    />
                </div>
                <button
                    type="button"
                    aria-label={`Increase ${label}`}
                    onClick={() => onChange(Math.min(max, Number((value + step).toFixed(4))))}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800/80 rounded-lg transition-[background-color,color,transform] duration-100 ease-press active:scale-[0.94] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <Plus size={12} aria-hidden="true" />
                </button>
            </div>
        </div>
    );
};
