import React, { useState, useEffect } from 'react';
import { Clock, Key, CalendarClock, Copy, Check, RefreshCw } from 'lucide-react';

type Tab = 'timestamp' | 'uuid' | 'cron';

const NANO_ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';

function genNanoId(len = 21): string {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => NANO_ALPHA[b & 63]).join('');
}

function explainCron(expr: string): string {
    const parts = expr.trim().split(/\s+/);
    if (parts.length !== 5) return 'Enter a standard 5-field cron expression: minute hour day-of-month month day-of-week.';
    const [min, hr, dom, mon, dow] = parts;
    const pieces: string[] = [];
    pieces.push(min === '*' ? 'Every minute' : min.startsWith('*/') ? `Every ${min.slice(2)} minutes` : `At minute ${min}`);
    pieces.push(hr === '*' ? 'of every hour' : hr.startsWith('*/') ? `every ${hr.slice(2)} hours` : `at hour ${hr}`);
    if (dom !== '*') pieces.push(`on day ${dom} of the month`);
    if (mon !== '*') pieces.push(`in month ${mon}`);
    if (dow !== '*') pieces.push(`on weekday ${dow} (0=Sun)`);
    return pieces.join(', ') + '.';
}

export default function TimestampUuid() {
    const [tab, setTab] = useState<Tab>('timestamp');
    const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
    const [epochInput, setEpochInput] = useState(() => String(Math.floor(Date.now() / 1000)));
    const [copied, setCopied] = useState<string | null>(null);

    // UUID state
    const [idType, setIdType] = useState<'uuid' | 'nanoid'>('uuid');
    const [idCount, setIdCount] = useState(10);
    const [ids, setIds] = useState<string[]>([]);

    // Cron state
    const [cronExpr, setCronExpr] = useState('*/15 9-17 * * 1-5');

    useEffect(() => {
        const t = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
        return () => clearInterval(t);
    }, []);

    const generateIds = () => {
        const list: string[] = [];
        for (let i = 0; i < idCount; i++) {
            list.push(idType === 'uuid' ? crypto.randomUUID() : genNanoId(21));
        }
        setIds(list);
    };

    useEffect(() => {
        generateIds();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idType, idCount]);

    const parsedDate = (() => {
        const n = Number(epochInput.trim());
        if (!Number.isFinite(n) || epochInput.trim() === '') return null;
        const ms = Math.abs(n) > 1e11 ? n : n * 1000;
        const d = new Date(ms);
        return Number.isNaN(d.getTime()) ? null : d;
    })();

    const copy = (val: string, key: string) => {
        navigator.clipboard.writeText(val);
        setCopied(key);
        setTimeout(() => setCopied(null), 1400);
    };

    return (
        <div className="h-full min-h-0 flex flex-col gap-4 p-4 md:p-6 max-w-5xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <Clock size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-unbounded text-white">Timestamp &amp; UUID Suite</h1>
                        <p className="text-xs text-zinc-400">Epoch converter, cryptographic UUID/NanoID generator, and cron explainer.</p>
                    </div>
                </div>

                <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                    {([
                        { id: 'timestamp', label: 'Timestamp', icon: Clock },
                        { id: 'uuid', label: 'UUID / NanoID', icon: Key },
                        { id: 'cron', label: 'Cron Explainer', icon: CalendarClock },
                    ] as const).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                                tab === t.id ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                            }`}
                        >
                            <t.icon size={13} />
                            <span>{t.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
                {tab === 'timestamp' && (
                    <div className="space-y-4">
                        <div className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Current Unix Epoch (Seconds)</div>
                                <div className="text-3xl font-mono font-bold text-white mt-1">{nowSec}</div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEpochInput(String(nowSec))}
                                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
                            >
                                Use Current Time
                            </button>
                        </div>

                        <div className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-4">
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                                Enter Unix Timestamp (seconds or milliseconds)
                            </label>
                            <input
                                value={epochInput}
                                onChange={(e) => setEpochInput(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-sm text-white focus:outline-none focus:border-indigo-500/50"
                            />

                            {parsedDate ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                                    {[
                                        { label: 'ISO 8601 (UTC)', value: parsedDate.toISOString() },
                                        { label: 'UTC String', value: parsedDate.toUTCString() },
                                        { label: 'Local Time', value: parsedDate.toLocaleString() },
                                        { label: 'Milliseconds', value: String(parsedDate.getTime()) },
                                    ].map((row) => (
                                        <div key={row.label} className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">{row.label}</div>
                                                <div className="text-xs font-mono text-zinc-200 truncate mt-0.5">{row.value}</div>
                                            </div>
                                            <button type="button" onClick={() => copy(row.value, row.label)} className="p-1.5 rounded-lg text-zinc-400 hover:text-white">
                                                {copied === row.label ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-red-400">Invalid timestamp.</p>
                            )}
                        </div>
                    </div>
                )}

                {tab === 'uuid' && (
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <select value={idType} onChange={(e) => setIdType(e.target.value as 'uuid' | 'nanoid')} className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white">
                                    <option value="uuid">UUID v4</option>
                                    <option value="nanoid">NanoID (21 chars)</option>
                                </select>
                                <select value={idCount} onChange={(e) => setIdCount(Number(e.target.value))} className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white">
                                    {[1, 5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} IDs</option>)}
                                </select>
                            </div>
                            <div className="flex items-center gap-2">
                                <button type="button" onClick={generateIds} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white">
                                    <RefreshCw size={13} /> Regenerate
                                </button>
                                <button type="button" onClick={() => copy(ids.join('\n'), 'all-ids')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-200">
                                    {copied === 'all-ids' ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />} Copy All
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                            {ids.map((id, i) => (
                                <div key={i} className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-200">
                                    <span>{id}</span>
                                    <button type="button" onClick={() => copy(id, String(i))} className="text-zinc-500 hover:text-white">
                                        {copied === String(i) ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {tab === 'cron' && (
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6 space-y-4">
                        <div className="flex flex-wrap gap-2">
                            {['* * * * *', '0 * * * *', '0 9 * * 1-5', '*/15 9-17 * * 1-5', '0 0 1 * *'].map((preset) => (
                                <button key={preset} type="button" onClick={() => setCronExpr(preset)} className="px-3 py-1 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-300 hover:border-indigo-500/40">
                                    {preset}
                                </button>
                            ))}
                        </div>
                        <input
                            value={cronExpr}
                            onChange={(e) => setCronExpr(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-base text-white focus:outline-none focus:border-indigo-500/50"
                        />
                        <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-sm text-indigo-200">
                            {explainCron(cronExpr)}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
