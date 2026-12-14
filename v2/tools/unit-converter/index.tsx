import React, { useState } from 'react';
import { Scale, ArrowLeftRight } from 'lucide-react';

type Category = 'length' | 'weight' | 'temp' | 'data' | 'speed' | 'time';

const FACTORS: Record<Exclude<Category, 'temp'>, { unit: string; toBase: number }[]> = {
    length: [
        { unit: 'Millimeters (mm)', toBase: 0.001 },
        { unit: 'Centimeters (cm)', toBase: 0.01 },
        { unit: 'Meters (m)', toBase: 1 },
        { unit: 'Kilometers (km)', toBase: 1000 },
        { unit: 'Inches (in)', toBase: 0.0254 },
        { unit: 'Feet (ft)', toBase: 0.3048 },
        { unit: 'Miles (mi)', toBase: 1609.344 },
    ],
    weight: [
        { unit: 'Milligrams (mg)', toBase: 0.001 },
        { unit: 'Grams (g)', toBase: 1 },
        { unit: 'Kilograms (kg)', toBase: 1000 },
        { unit: 'Ounces (oz)', toBase: 28.349523 },
        { unit: 'Pounds (lb)', toBase: 453.59237 },
    ],
    data: [
        { unit: 'Bits (b)', toBase: 0.125 },
        { unit: 'Bytes (B)', toBase: 1 },
        { unit: 'Kilobytes (KB)', toBase: 1024 },
        { unit: 'Megabytes (MB)', toBase: 1024 ** 2 },
        { unit: 'Gigabytes (GB)', toBase: 1024 ** 3 },
        { unit: 'Terabytes (TB)', toBase: 1024 ** 4 },
    ],
    speed: [
        { unit: 'Meters/sec (m/s)', toBase: 1 },
        { unit: 'Kilometers/hr (km/h)', toBase: 1 / 3.6 },
        { unit: 'Miles/hr (mph)', toBase: 0.44704 },
        { unit: 'Knots (kn)', toBase: 0.514444 },
    ],
    time: [
        { unit: 'Milliseconds (ms)', toBase: 0.001 },
        { unit: 'Seconds (s)', toBase: 1 },
        { unit: 'Minutes (min)', toBase: 60 },
        { unit: 'Hours (hr)', toBase: 3600 },
        { unit: 'Days (d)', toBase: 86400 },
    ],
};

function convertTemp(val: number, from: string, to: string): number {
    let c = val;
    if (from === 'Fahrenheit (°F)') c = (val - 32) * (5 / 9);
    else if (from === 'Kelvin (K)') c = val - 273.15;
    if (to === 'Fahrenheit (°F)') return c * (9 / 5) + 32;
    if (to === 'Kelvin (K)') return c + 273.15;
    return c;
}

export default function UnitConverter() {
    const [cat, setCat] = useState<Category>('data');
    const [val, setVal] = useState('1024');
    const [fromIdx, setFromIdx] = useState(2);
    const [toIdx, setToIdx] = useState(3);

    const units = cat === 'temp'
        ? ['Celsius (°C)', 'Fahrenheit (°F)', 'Kelvin (K)']
        : FACTORS[cat].map((x) => x.unit);

    const num = Number(val) || 0;
    const safeFrom = Math.min(fromIdx, units.length - 1);
    const safeTo = Math.min(toIdx, units.length - 1);

    const result = (() => {
        if (cat === 'temp') return convertTemp(num, units[safeFrom], units[safeTo]);
        const list = FACTORS[cat];
        const base = num * list[safeFrom].toBase;
        return base / list[safeTo].toBase;
    })();

    return (
        <div className="h-full min-h-0 flex flex-col gap-5 p-4 md:p-6 max-w-4xl mx-auto">
            <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                    <Scale size={24} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold font-unbounded text-white">Unit Converter</h1>
                    <p className="text-xs text-zinc-400">Instant conversions across length, weight, temperature, data size, speed, and time.</p>
                </div>
            </div>

            <div className="flex flex-wrap gap-2">
                {(['data', 'length', 'weight', 'temp', 'speed', 'time'] as Category[]).map((c) => (
                    <button
                        key={c}
                        type="button"
                        onClick={() => { setCat(c); setFromIdx(0); setToIdx(1); }}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize border transition-all ${
                            cat === c ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                        }`}
                    >
                        {c === 'temp' ? 'Temperature' : c === 'data' ? 'Data Size' : c}
                    </button>
                ))}
            </div>

            <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
                    <div className="md:col-span-5 space-y-2">
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">From</label>
                        <input
                            type="number"
                            value={val}
                            onChange={(e) => setVal(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-lg font-mono text-white"
                        />
                        <select value={safeFrom} onChange={(e) => setFromIdx(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200">
                            {units.map((u, i) => <option key={u} value={i}>{u}</option>)}
                        </select>
                    </div>

                    <div className="md:col-span-1 flex justify-center pb-2">
                        <button
                            type="button"
                            onClick={() => { const tmp = safeFrom; setFromIdx(safeTo); setToIdx(tmp); }}
                            className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-indigo-400 hover:text-white"
                            title="Swap units"
                        >
                            <ArrowLeftRight size={16} />
                        </button>
                    </div>

                    <div className="md:col-span-5 space-y-2">
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-indigo-400">Result</label>
                        <div className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-indigo-500/30 text-lg font-mono text-emerald-300 truncate">
                            {Number.isInteger(result) ? result : Number(result.toPrecision(8))}
                        </div>
                        <select value={safeTo} onChange={(e) => setToIdx(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200">
                            {units.map((u, i) => <option key={u} value={i}>{u}</option>)}
                        </select>
                    </div>
                </div>
            </div>
        </div>
    );
}
