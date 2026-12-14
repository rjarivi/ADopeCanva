import React, { useState, useMemo, useEffect, useRef } from 'react';
import Papa from 'papaparse';
import {
    Table2, Zap, ShieldCheck, BarChart3, Sparkles, Search, Trash2,
    Undo2, Download, RotateCcw, Columns3, CheckCircle2, AlertTriangle
} from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

type TabMode = 'table' | 'columns' | 'chart';
type ChartType = 'bar' | 'line' | 'pie';
type AggType = 'count' | 'sum' | 'avg';

interface Dataset {
    headers: string[];
    rows: string[][];
}

const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#f43f5e', '#84cc16'];

function inferColumnType(values: string[]): 'number' | 'text' | 'empty' {
    const nonEmpty = values.map((v) => v.trim()).filter(Boolean);
    if (nonEmpty.length === 0) return 'empty';
    const allNum = nonEmpty.every((v) => !Number.isNaN(Number(v.replace(/,/g, ''))));
    return allNum ? 'number' : 'text';
}

export default function CsvStudio() {
    const { file, select, clear } = useToolFile();
    const [dataset, setDataset] = useState<Dataset | null>(null);
    const [history, setHistory] = useState<Dataset[]>([]);
    const [delimiter, setDelimiter] = useState<string>(',');
    const [parseError, setParseError] = useState<string | null>(null);

    const [tab, setTab] = useState<TabMode>('table');
    const [search, setSearch] = useState('');
    const [findText, setFindText] = useState('');
    const [replaceText, setReplaceText] = useState('');
    const [useRegex, setUseRegex] = useState(false);

    // Chart state
    const [chartType, setChartType] = useState<ChartType>('bar');
    const [xCol, setXCol] = useState(0);
    const [yCol, setYCol] = useState(1);
    const [agg, setAgg] = useState<AggType>('count');
    const svgRef = useRef<SVGSVGElement>(null);

    useEffect(() => {
        if (!file) {
            setDataset(null);
            setHistory([]);
            setParseError(null);
            return;
        }
        let cancelled = false;
        file.file.text().then((text) => {
            if (cancelled) return;
            const parsed = Papa.parse<string[]>(text, { skipEmptyLines: false });
            if (parsed.errors.length && parsed.data.length === 0) {
                setParseError(parsed.errors[0].message);
                return;
            }
            const raw = parsed.data.filter((r) => r.length > 1 || (r.length === 1 && r[0] !== ''));
            if (raw.length === 0) {
                setParseError('File appears to be empty.');
                return;
            }
            const headers = raw[0].map((h, i) => (h?.trim() ? h.trim() : `Column ${i + 1}`));
            const rows = raw.slice(1).map((r) => headers.map((_, i) => r[i] ?? ''));
            setDelimiter(parsed.meta.delimiter || ',');
            setDataset({ headers, rows });
            setHistory([]);
            setParseError(null);
            setXCol(0);
            setYCol(headers.length > 1 ? 1 : 0);
        }).catch(() => {
            if (!cancelled) setParseError('Could not read file as text.');
        });
        return () => { cancelled = true; };
    }, [file]);

    const commit = (next: Dataset) => {
        if (dataset) setHistory((h) => [...h.slice(-9), dataset]);
        setDataset(next);
    };

    const undo = () => {
        if (history.length === 0) return;
        const prev = history[history.length - 1];
        setHistory((h) => h.slice(0, -1));
        setDataset(prev);
    };

    const stats = useMemo(() => {
        if (!dataset) return null;
        const totalCells = dataset.rows.length * dataset.headers.length;
        let missing = 0;
        const seen = new Set<string>();
        let duplicates = 0;
        for (const row of dataset.rows) {
            const key = JSON.stringify(row);
            if (seen.has(key)) duplicates++;
            else seen.add(key);
            for (const cell of row) {
                if (!cell || !cell.trim()) missing++;
            }
        }
        return {
            rows: dataset.rows.length,
            cols: dataset.headers.length,
            missingPct: totalCells > 0 ? ((missing / totalCells) * 100).toFixed(1) : '0.0',
            duplicates,
        };
    }, [dataset]);

    const filteredRows = useMemo(() => {
        if (!dataset) return [];
        const q = search.trim().toLowerCase();
        if (!q) return dataset.rows;
        return dataset.rows.filter((r) => r.some((c) => c.toLowerCase().includes(q)));
    }, [dataset, search]);

    const columnProfiles = useMemo(() => {
        if (!dataset) return [];
        return dataset.headers.map((name, idx) => {
            const values = dataset.rows.map((r) => r[idx] ?? '');
            const missing = values.filter((v) => !v.trim()).length;
            const unique = new Set(values.map((v) => v.trim()).filter(Boolean)).size;
            return {
                index: idx,
                name,
                type: inferColumnType(values),
                missing,
                unique,
            };
        });
    }, [dataset]);

    const chartData = useMemo(() => {
        if (!dataset || dataset.headers.length === 0) return [];
        const groups = new Map<string, number[]>();
        for (const row of filteredRows) {
            const label = (row[xCol] ?? '').trim() || '(empty)';
            const rawY = (row[yCol] ?? '').replace(/,/g, '').trim();
            const num = Number(rawY);
            if (!groups.has(label)) groups.set(label, []);
            groups.get(label)!.push(Number.isFinite(num) && rawY !== '' ? num : 0);
        }
        return Array.from(groups.entries())
            .map(([label, nums]) => {
                let value = nums.length;
                if (agg === 'sum') value = nums.reduce((a, b) => a + b, 0);
                else if (agg === 'avg') value = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
                return { label, value: Math.round(value * 100) / 100 };
            })
            .sort((a, b) => b.value - a.value)
            .slice(0, 12);
    }, [dataset, filteredRows, xCol, yCol, agg]);

    // Cleaning actions
    const trimWhitespace = () => {
        if (!dataset) return;
        commit({
            headers: dataset.headers.map((h) => h.trim()),
            rows: dataset.rows.map((r) => r.map((c) => c.trim())),
        });
    };

    const removeDuplicates = () => {
        if (!dataset) return;
        const seen = new Set<string>();
        const rows = dataset.rows.filter((r) => {
            const k = JSON.stringify(r);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
        });
        commit({ headers: dataset.headers, rows });
    };

    const dropEmptyRows = () => {
        if (!dataset) return;
        const rows = dataset.rows.filter((r) => r.some((c) => c.trim() !== ''));
        commit({ headers: dataset.headers, rows });
    };

    const applyFindReplace = () => {
        if (!dataset || !findText) return;
        let matcher: RegExp | null = null;
        if (useRegex) {
            try {
                matcher = new RegExp(findText, 'g');
            } catch {
                return;
            }
        }
        const rows = dataset.rows.map((r) =>
            r.map((cell) => (matcher ? cell.replace(matcher, replaceText) : cell.split(findText).join(replaceText)))
        );
        commit({ headers: dataset.headers, rows });
    };

    const downloadData = (format: 'csv' | 'tsv' | 'json') => {
        if (!dataset) return;
        const base = (file?.file.name || 'data').replace(/\.[^.]+$/, '');
        let content = '';
        let mime = 'text/csv;charset=utf-8;';
        if (format === 'json') {
            const objs = filteredRows.map((r) => {
                const o: Record<string, string> = {};
                dataset.headers.forEach((h, i) => { o[h] = r[i] ?? ''; });
                return o;
            });
            content = JSON.stringify(objs, null, 2);
            mime = 'application/json;charset=utf-8;';
        } else {
            const delim = format === 'tsv' ? '\t' : ',';
            content = '\uFEFF' + Papa.unparse({ fields: dataset.headers, data: filteredRows }, { delimiter: delim });
        }
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${base}-cleaned.${format}`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const exportChartSvg = () => {
        if (!svgRef.current) return;
        const serializer = new XMLSerializer();
        const svgStr = serializer.serializeToString(svgRef.current);
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'chart.svg';
        a.click();
        URL.revokeObjectURL(url);
    };

    const loadSample = () => {
        const sample = `Product,Region,Quarter,Revenue,Units\nPro Plan,North America,Q1,12400,124\nStarter,Europe,Q1,4200,210\nPro Plan,Europe,Q2,15800,158\nEnterprise,North America,Q2,32000,16\nStarter,APAC,Q2,3100,155\nStarter,APAC,Q2,3100,155\nPro Plan,APAC,Q3,11200,112`;
        const f = new File([sample], 'sample-sales.csv', { type: 'text/csv' });
        select({
            file: f,
            previewUrl: '',
            type: 'text/csv',
            size: `${(f.size / 1024).toFixed(1)} KB`,
        });
    };

    return (
        <ToolShell
            icon={Table2}
            title="CSV Studio"
            description="Profile, clean, deduplicate, and chart CSV/TSV datasets entirely in your browser."
            file={file}
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
            uploadLabel="Add CSV or TSV file"
            uploadDescription="Drag & drop, browse, or Ctrl+V paste — 0 server bytes"
            onFileSelect={select}
            error={parseError}
            headerExtra={
                <button
                    type="button"
                    onClick={loadSample}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 hover:border-indigo-500/40 text-zinc-300 hover:text-white transition-all"
                >
                    <Sparkles size={14} className="text-indigo-400" />
                    <span>Load Sample Dataset</span>
                </button>
            }
            features={[
                { icon: Zap, label: 'Instant Profile', desc: 'Types, Missing & Dupes' },
                { icon: Sparkles, label: '1-Click Clean', desc: 'Trim, Dedupe & Regex' },
                { icon: BarChart3, label: 'Visual Charts', desc: 'Bar, Line & Pie SVG' },
                { icon: ShieldCheck, label: 'On-Device', desc: '0 Server Uploads' },
            ]}
        >
            <div className="h-full min-h-0 flex flex-col gap-3">
                {/* Top Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl px-4 py-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="text-sm font-bold text-white truncate">{file?.file.name}</span>
                        {stats && (
                            <div className="hidden md:flex items-center gap-2 text-xs">
                                <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300">{stats.rows} rows</span>
                                <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300">{stats.cols} cols</span>
                                <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-400">Delim: {delimiter === '\t' ? 'TAB' : delimiter}</span>
                                <span className={`px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${stats.duplicates > 0 ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/10 text-emerald-400'}`}>
                                    {stats.duplicates > 0 ? <AlertTriangle size={11} /> : <CheckCircle2 size={11} />}
                                    {stats.duplicates} dupes
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-400">{stats.missingPct}% empty</span>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                            {([
                                { id: 'table', label: 'Table', icon: Table2 },
                                { id: 'columns', label: 'Columns', icon: Columns3 },
                                { id: 'chart', label: 'Chart', icon: BarChart3 },
                            ] as const).map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setTab(t.id)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                                        tab === t.id ? 'bg-indigo-500/20 text-white border border-indigo-500/30' : 'text-zinc-400 hover:text-white border border-transparent'
                                    }`}
                                >
                                    <t.icon size={13} />
                                    <span>{t.label}</span>
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={undo}
                            disabled={history.length === 0}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white disabled:opacity-40"
                        >
                            <Undo2 size={13} />
                            <span>Undo</span>
                        </button>
                        <button
                            type="button"
                            onClick={clear}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                        >
                            <RotateCcw size={13} />
                            <span>New</span>
                        </button>
                    </div>
                </div>

                {/* Main Split Workspace */}
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
                    {/* Left: Data / Columns / Chart */}
                    <div className="lg:col-span-9 min-h-0 flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl overflow-hidden">
                        {/* Search bar */}
                        <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center gap-3 bg-zinc-950/40 shrink-0">
                            <Search size={14} className="text-zinc-500" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Filter rows across all columns..."
                                className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
                            />
                            <span className="text-[11px] text-zinc-500">
                                Showing {filteredRows.length} of {dataset?.rows.length ?? 0} rows
                            </span>
                        </div>

                        {tab === 'table' && dataset && (
                            <div className="flex-1 min-h-0 overflow-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead className="sticky top-0 bg-zinc-950 z-10 border-b border-zinc-800">
                                        <tr>
                                            <th className="px-3 py-2.5 text-zinc-500 font-mono w-12 border-r border-zinc-800/60">#</th>
                                            {dataset.headers.map((h, i) => (
                                                <th key={i} className="px-3 py-2.5 font-semibold text-zinc-200 whitespace-nowrap border-r border-zinc-800/60">
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-800/40">
                                        {filteredRows.slice(0, 500).map((row, rIdx) => (
                                            <tr key={rIdx} className="hover:bg-zinc-800/30">
                                                <td className="px-3 py-2 text-zinc-600 font-mono border-r border-zinc-800/40">{rIdx + 1}</td>
                                                {dataset.headers.map((_, cIdx) => (
                                                    <td key={cIdx} className="px-3 py-2 text-zinc-300 whitespace-nowrap max-w-[240px] truncate border-r border-zinc-800/40">
                                                        {row[cIdx] || <span className="text-zinc-700 italic">empty</span>}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {tab === 'columns' && (
                            <div className="flex-1 min-h-0 overflow-auto p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 content-start">
                                {columnProfiles.map((col) => (
                                    <div key={col.index} className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-sm font-bold text-white truncate">{col.name}</span>
                                            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                                                {col.type}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-zinc-400 pt-1 border-t border-zinc-800/60">
                                            <span>Unique: <strong className="text-zinc-200">{col.unique}</strong></span>
                                            <span>Missing: <strong className={col.missing > 0 ? 'text-amber-400' : 'text-emerald-400'}>{col.missing}</strong></span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {tab === 'chart' && dataset && (
                            <div className="flex-1 min-h-0 flex flex-col p-4 gap-4 overflow-auto">
                                <div className="flex flex-wrap items-center gap-3">
                                    <select
                                        value={chartType}
                                        onChange={(e) => setChartType(e.target.value as ChartType)}
                                        className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                                    >
                                        <option value="bar">Bar Chart</option>
                                        <option value="line">Line Chart</option>
                                        <option value="pie">Pie Chart</option>
                                    </select>
                                    <select
                                        value={xCol}
                                        onChange={(e) => setXCol(Number(e.target.value))}
                                        className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                                    >
                                        {dataset.headers.map((h, i) => (
                                            <option key={i} value={i}>Group by: {h}</option>
                                        ))}
                                    </select>
                                    <select
                                        value={agg}
                                        onChange={(e) => setAgg(e.target.value as AggType)}
                                        className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                                    >
                                        <option value="count">Count rows</option>
                                        <option value="sum">Sum column</option>
                                        <option value="avg">Average column</option>
                                    </select>
                                    {agg !== 'count' && (
                                        <select
                                            value={yCol}
                                            onChange={(e) => setYCol(Number(e.target.value))}
                                            className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                                        >
                                            {dataset.headers.map((h, i) => (
                                                <option key={i} value={i}>Value: {h}</option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        type="button"
                                        onClick={exportChartSvg}
                                        className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                                    >
                                        <Download size={13} />
                                        <span>Export SVG</span>
                                    </button>
                                </div>

                                <div className="flex-1 min-h-[260px] flex items-center justify-center bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4">
                                    {chartData.length === 0 ? (
                                        <p className="text-xs text-zinc-500">No data to chart.</p>
                                    ) : chartType === 'bar' ? (
                                        <svg ref={svgRef} viewBox="0 0 640 300" className="w-full h-full max-h-[340px]">
                                            {(() => {
                                                const maxVal = Math.max(...chartData.map((d) => d.value), 1);
                                                const barW = Math.max(18, Math.floor(540 / chartData.length) - 10);
                                                return chartData.map((d, i) => {
                                                    const h = Math.max(4, (d.value / maxVal) * 210);
                                                    const x = 50 + i * (560 / chartData.length);
                                                    const y = 240 - h;
                                                    return (
                                                        <g key={i}>
                                                            <rect x={x} y={y} width={barW} height={h} rx="4" fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                                            <text x={x + barW / 2} y={y - 6} textAnchor="middle" fill="#d4d4d8" fontSize="10">{d.value}</text>
                                                            <text x={x + barW / 2} y={260} textAnchor="middle" fill="#71717a" fontSize="10">
                                                                {d.label.slice(0, 10)}
                                                            </text>
                                                        </g>
                                                    );
                                                });
                                            })()}
                                        </svg>
                                    ) : chartType === 'line' ? (
                                        <svg ref={svgRef} viewBox="0 0 640 300" className="w-full h-full max-h-[340px]">
                                            {(() => {
                                                const maxVal = Math.max(...chartData.map((d) => d.value), 1);
                                                const pts = chartData.map((d, i) => {
                                                    const x = 50 + (i * 540) / Math.max(chartData.length - 1, 1);
                                                    const y = 240 - (d.value / maxVal) * 200;
                                                    return { x, y, ...d };
                                                });
                                                const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
                                                return (
                                                    <g>
                                                        <polyline fill="none" stroke="#6366f1" strokeWidth="3" points={poly} />
                                                        {pts.map((p, i) => (
                                                            <g key={i}>
                                                                <circle cx={p.x} cy={p.y} r="5" fill="#818cf8" />
                                                                <text x={p.x} y={p.y - 10} textAnchor="middle" fill="#d4d4d8" fontSize="10">{p.value}</text>
                                                                <text x={p.x} y={265} textAnchor="middle" fill="#71717a" fontSize="10">{p.label.slice(0, 9)}</text>
                                                            </g>
                                                        ))}
                                                    </g>
                                                );
                                            })()}
                                        </svg>
                                    ) : (
                                        <svg ref={svgRef} viewBox="0 0 640 300" className="w-full h-full max-h-[340px]">
                                            {(() => {
                                                const total = chartData.reduce((s, d) => s + Math.max(d.value, 0), 0) || 1;
                                                let acc = 0;
                                                return chartData.map((d, i) => {
                                                    const frac = Math.max(d.value, 0) / total;
                                                    const start = acc * Math.PI * 2 - Math.PI / 2;
                                                    acc += frac;
                                                    const end = acc * Math.PI * 2 - Math.PI / 2;
                                                    const r = 100;
                                                    const cx = 180;
                                                    const cy = 150;
                                                    const x1 = cx + r * Math.cos(start);
                                                    const y1 = cy + r * Math.sin(start);
                                                    const x2 = cx + r * Math.cos(end);
                                                    const y2 = cy + r * Math.sin(end);
                                                    const large = frac > 0.5 ? 1 : 0;
                                                    const path = frac >= 0.999
                                                        ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.1} ${cy - r} Z`
                                                        : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
                                                    return (
                                                        <g key={i}>
                                                            <path d={path} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                                            <rect x="330" y={30 + i * 22} width="12" height="12" rx="3" fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                                            <text x="350" y={40 + i * 22} fill="#d4d4d8" fontSize="11">
                                                                {d.label.slice(0, 18)} ({d.value})
                                                            </text>
                                                        </g>
                                                    );
                                                });
                                            })()}
                                        </svg>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Sidebar: Clean & Export */}
                    <div className="lg:col-span-3 min-h-0 overflow-y-auto bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-5">
                        <div className="space-y-2">
                            <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Quick Clean</h3>
                            <button
                                type="button"
                                onClick={trimWhitespace}
                                className="w-full text-left px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40 text-xs font-medium text-zinc-200 transition-all"
                            >
                                Trim Whitespace
                            </button>
                            <button
                                type="button"
                                onClick={removeDuplicates}
                                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40 text-xs font-medium text-zinc-200 transition-all"
                            >
                                <span>Remove Duplicates</span>
                                {stats && stats.duplicates > 0 && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">{stats.duplicates}</span>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={dropEmptyRows}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40 text-xs font-medium text-zinc-200 transition-all"
                            >
                                <Trash2 size={13} className="text-zinc-400" />
                                <span>Drop Empty Rows</span>
                            </button>
                        </div>

                        <div className="space-y-2 pt-3 border-t border-zinc-800">
                            <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Find &amp; Replace</h3>
                            <input
                                type="text"
                                value={findText}
                                onChange={(e) => setFindText(e.target.value)}
                                placeholder="Find text or regex..."
                                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50"
                            />
                            <input
                                type="text"
                                value={replaceText}
                                onChange={(e) => setReplaceText(e.target.value)}
                                placeholder="Replace with..."
                                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-indigo-500/50"
                            />
                            <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
                                <input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} className="rounded" />
                                <span>Use Regular Expression</span>
                            </label>
                            <button
                                type="button"
                                onClick={applyFindReplace}
                                disabled={!findText}
                                className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white disabled:opacity-40 transition-all"
                            >
                                Replace All
                            </button>
                        </div>

                        <div className="space-y-2 pt-3 border-t border-zinc-800">
                            <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Export</h3>
                            <button
                                type="button"
                                onClick={() => downloadData('csv')}
                                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 transition-all"
                            >
                                <Download size={14} />
                                <span>Download CSV</span>
                            </button>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => downloadData('tsv')}
                                    className="py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-300"
                                >
                                    TSV (Excel)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => downloadData('json')}
                                    className="py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-300"
                                >
                                    JSON
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </ToolShell>
    );
}
