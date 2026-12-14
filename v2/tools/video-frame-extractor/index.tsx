import React, { useState, useRef, useEffect } from 'react';
import { Film, Camera, LayoutGrid, Download, RotateCcw, Zap, ShieldCheck, Clock } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

type Tab = 'frame' | 'sheet';

function formatTime(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
}

export default function VideoFrameExtractor() {
    const { file, select, clear } = useToolFile();
    const videoRef = useRef<HTMLVideoElement>(null);
    const sheetCanvasRef = useRef<HTMLCanvasElement>(null);

    const [tab, setTab] = useState<Tab>('frame');
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [resolution, setResolution] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
    const [format, setFormat] = useState<'png' | 'jpeg'>('png');
    const [capturedFrames, setCapturedFrames] = useState<{ time: number; url: string }[]>([]);

    // Thumbnail sheet settings
    const [cols, setCols] = useState(4);
    const [rows, setRows] = useState(3);
    const [showTimestamps, setShowTimestamps] = useState(true);
    const [generatingSheet, setGeneratingSheet] = useState(false);
    const [sheetReady, setSheetReady] = useState(false);

    useEffect(() => {
        setCapturedFrames([]);
        setSheetReady(false);
    }, [file]);

    const grabCurrentFrame = () => {
        const v = videoRef.current;
        if (!v || !v.videoWidth) return;
        const c = document.createElement('canvas');
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
        const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
        const url = c.toDataURL(mime, 0.94);
        setCapturedFrames((prev) => [{ time: v.currentTime, url }, ...prev]);
    };

    const downloadDataUrl = (url: string, name: string) => {
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
    };

    const generateContactSheet = async () => {
        const v = videoRef.current;
        const outCanvas = sheetCanvasRef.current;
        if (!v || !outCanvas || !duration || !v.videoWidth) return;

        setGeneratingSheet(true);
        setSheetReady(false);
        const total = cols * rows;
        const thumbW = 360;
        const thumbH = Math.round((v.videoHeight / v.videoWidth) * thumbW);
        const pad = 12;
        const headerH = 44;

        outCanvas.width = cols * thumbW + (cols + 1) * pad;
        outCanvas.height = headerH + rows * thumbH + (rows + 1) * pad;
        const ctx = outCanvas.getContext('2d')!;
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

        ctx.fillStyle = '#f4f4f5';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`${file?.file.name ?? 'Video'}  •  ${v.videoWidth}×${v.videoHeight}  •  ${formatTime(duration)}`, pad, 28);

        const prevTime = v.currentTime;
        const wasPaused = v.paused;
        v.pause();

        for (let i = 0; i < total; i++) {
            const targetTime = ((i + 0.5) / total) * duration;
            await new Promise<void>((resolve) => {
                const onSeeked = () => {
                    v.removeEventListener('seeked', onSeeked);
                    resolve();
                };
                v.addEventListener('seeked', onSeeked);
                v.currentTime = targetTime;
            });

            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = pad + col * (thumbW + pad);
            const y = headerH + pad + row * (thumbH + pad);
            ctx.drawImage(v, x, y, thumbW, thumbH);

            if (showTimestamps) {
                const label = formatTime(targetTime);
                ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
                ctx.fillRect(x + 6, y + thumbH - 24, 62, 18);
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 11px monospace';
                ctx.fillText(label, x + 11, y + thumbH - 11);
            }
        }

        v.currentTime = prevTime;
        if (!wasPaused) v.play().catch(() => {});
        setGeneratingSheet(false);
        setSheetReady(true);
    };

    const downloadSheet = () => {
        const c = sheetCanvasRef.current;
        if (!c) return;
        const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
        const base = (file?.file.name || 'video').replace(/\.[^.]+$/, '');
        downloadDataUrl(c.toDataURL(mime, 0.92), `${base}-sheet.${format === 'jpeg' ? 'jpg' : 'png'}`);
    };

    return (
        <ToolShell
            icon={Film}
            title="Video Frame Extractor"
            description="Extract crisp PNG/JPG frames or generate a thumbnail contact sheet instantly."
            file={file}
            accept="video/*"
            uploadLabel="Add a video"
            uploadDescription="Drag & drop or browse MP4, WebM, or MOV — 0ms startup, 0 server bytes"
            onFileSelect={select}
            features={[
                { icon: Zap, label: '0ms Startup', desc: 'Native Browser Decode' },
                { icon: Camera, label: 'Frame Grab', desc: 'Full-Res PNG / JPG' },
                { icon: LayoutGrid, label: 'Thumbnail Sheet', desc: 'Custom Grid + Timestamps' },
                { icon: ShieldCheck, label: 'On-Device', desc: '0 Server Uploads' },
            ]}
        >
            <div className="h-full min-h-0 flex flex-col gap-3">
                {/* Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl px-4 py-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="text-sm font-bold text-white truncate">{file?.file.name}</span>
                        {resolution.w > 0 && (
                            <span className="text-xs px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300">
                                {resolution.w}×{resolution.h} • {formatTime(duration)}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                            <button
                                type="button"
                                onClick={() => setTab('frame')}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                                    tab === 'frame' ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                                }`}
                            >
                                <Camera size={13} />
                                <span>Frame Grab</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('sheet')}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                                    tab === 'sheet' ? 'bg-indigo-500/20 text-white border border-indigo-500/35' : 'text-zinc-400 hover:text-white border border-transparent'
                                }`}
                            >
                                <LayoutGrid size={13} />
                                <span>Thumbnail Sheet</span>
                            </button>
                        </div>

                        <select value={format} onChange={(e) => setFormat(e.target.value as 'png' | 'jpeg')} className="bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs text-white">
                            <option value="png">PNG</option>
                            <option value="jpeg">JPG</option>
                        </select>

                        <button type="button" onClick={clear} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white">
                            <RotateCcw size={13} />
                            <span>New</span>
                        </button>
                    </div>
                </div>

                {/* Main Content */}
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Video Player */}
                    <div className="lg:col-span-7 min-h-0 flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 gap-3">
                        <div className="flex-1 min-h-0 bg-black rounded-xl overflow-hidden flex items-center justify-center">
                            <video
                                ref={videoRef}
                                src={file?.previewUrl}
                                controls
                                onLoadedMetadata={(e) => {
                                    const v = e.currentTarget;
                                    setDuration(v.duration || 0);
                                    setResolution({ w: v.videoWidth, h: v.videoHeight });
                                }}
                                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                                className="max-w-full max-h-full"
                            />
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <Clock size={14} className="text-zinc-500 shrink-0" />
                            <input
                                type="range"
                                min={0}
                                max={duration || 1}
                                step={0.05}
                                value={currentTime}
                                onChange={(e) => {
                                    const t = Number(e.target.value);
                                    setCurrentTime(t);
                                    if (videoRef.current) videoRef.current.currentTime = t;
                                }}
                                className="flex-1 accent-indigo-500"
                            />
                            <span className="text-xs font-mono text-zinc-300 w-16 text-right">{formatTime(currentTime)}</span>
                            <button
                                type="button"
                                onClick={grabCurrentFrame}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-500/20"
                            >
                                <Camera size={14} />
                                <span>Grab Frame</span>
                            </button>
                        </div>
                    </div>

                    {/* Right Panel: Captured Frames OR Contact Sheet */}
                    <div className="lg:col-span-5 min-h-0 flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 gap-3 overflow-hidden">
                        {tab === 'frame' ? (
                            <>
                                <div className="flex items-center justify-between shrink-0">
                                    <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                                        Captured Frames ({capturedFrames.length})
                                    </span>
                                </div>
                                <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5">
                                    {capturedFrames.length === 0 ? (
                                        <div className="h-full flex items-center justify-center text-xs text-zinc-500 text-center p-6">
                                            Scrub to any timestamp and click &ldquo;Grab Frame&rdquo; to capture full-resolution stills.
                                        </div>
                                    ) : (
                                        capturedFrames.map((fr, i) => (
                                            <div key={i} className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center gap-3">
                                                <img src={fr.url} alt={`Frame at ${formatTime(fr.time)}`} className="w-24 h-14 object-cover rounded-lg border border-zinc-800" />
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-xs font-mono text-white">{formatTime(fr.time)}</div>
                                                    <div className="text-[11px] text-zinc-500">{resolution.w}×{resolution.h} {format.toUpperCase()}</div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => downloadDataUrl(fr.url, `frame-${formatTime(fr.time).replace(/[:.]/g, '-')}.${format === 'jpeg' ? 'jpg' : 'png'}`)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-semibold"
                                                >
                                                    <Download size={12} />
                                                    <span>Save</span>
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <select value={`${cols}x${rows}`} onChange={(e) => { const [c, r] = e.target.value.split('x').map(Number); setCols(c); setRows(r); }} className="bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs text-white">
                                        <option value="3x3">3×3 (9 frames)</option>
                                        <option value="4x3">4×3 (12 frames)</option>
                                        <option value="4x4">4×4 (16 frames)</option>
                                        <option value="5x4">5×4 (20 frames)</option>
                                    </select>
                                    <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                                        <input type="checkbox" checked={showTimestamps} onChange={(e) => setShowTimestamps(e.target.checked)} className="rounded" />
                                        <span>Timestamps</span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={generateContactSheet}
                                        disabled={generatingSheet || !duration}
                                        className="ml-auto px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white disabled:opacity-50"
                                    >
                                        {generatingSheet ? 'Generating...' : 'Generate Sheet'}
                                    </button>
                                </div>

                                <div className="flex-1 min-h-0 overflow-auto bg-zinc-950 border border-zinc-800 rounded-xl p-2 flex items-center justify-center">
                                    <canvas ref={sheetCanvasRef} className={`max-w-full h-auto rounded ${sheetReady ? 'block' : 'hidden'}`} />
                                    {!sheetReady && (
                                        <span className="text-xs text-zinc-500 text-center p-4">
                                            {generatingSheet ? 'Capturing frames across timeline...' : 'Click "Generate Sheet" to build a contact sheet.'}
                                        </span>
                                    )}
                                </div>

                                {sheetReady && (
                                    <button
                                        type="button"
                                        onClick={downloadSheet}
                                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shrink-0"
                                    >
                                        <Download size={14} />
                                        <span>Download Thumbnail Sheet</span>
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </ToolShell>
    );
}
