import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
    Folder, Type, Monitor, Sliders, Scissors, Copy, Volume2, VolumeX,
    Trash2, Play, Pause, SkipBack, SkipForward, Undo2, Redo2, Download,
    Plus, RotateCw, FlipHorizontal2, FlipVertical2, Maximize2, Minimize2,
    ZoomIn, ZoomOut, Film, Music, CheckCircle2, Loader2, X, ChevronRight,
    PanelLeft, PanelRight, Magnet
} from 'lucide-react';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../utils/ffmpeg';

type RailTab = 'files' | 'text' | 'canvas' | 'zoom' | 'clip';
type ClipSubTab = 'video' | 'audio';
type ExportFormat = 'mp4' | 'gif' | 'mp3';
type ExportRes = '480p' | '720p' | '1080p';

interface ZoomRegion {
    id: string;
    start: number;
    duration: number;
    scale: number;
    x: number;
    y: number;
}

const BG_PRESETS = [
    { label: 'Pure Black', value: '#000000' },
    { label: 'Indigo Dusk', value: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #09090b 100%)' },
    { label: 'Midnight Slate', value: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #020617 100%)' },
    { label: 'Emerald Night', value: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)' },
    { label: 'Crimson Studio', value: 'linear-gradient(135deg, #4c0519 0%, #18181b 100%)' },
];

interface Clip {
    id: string;
    trackId: string;
    type: 'video' | 'audio';
    file: File;
    url: string;
    name: string;
    start: number;
    duration: number;
    sourceDuration: number;
    offset: number;
    muted: boolean;
    volume: number;
    speed: number;
    opacity: number;
    scale: number;
    rotation: number;
    flipH: boolean;
    flipV: boolean;
    thumbnails?: string[];
}

interface TextLayer {
    enabled: boolean;
    text: string;
    font: string;
    size: number;
    color: string;
    x: number;
    y: number;
}

interface SubtitleItem {
    id: string;
    start: number;
    end: number;
    text: string;
}

function parseSrtTime(ts: string): number {
    const clean = ts.trim().replace(',', '.');
    const parts = clean.split(':').map(Number);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return 0;
}

function parseSrtOrVtt(raw: string): SubtitleItem[] {
    const blocks = raw.replace(/\r/g, '').split(/\n\n+/);
    const out: SubtitleItem[] = [];
    for (const b of blocks) {
        const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
        const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
        if (timeLineIdx === -1) continue;
        const [a, bStr] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
        const text = lines.slice(timeLineIdx + 1).join(' ');
        if (!text) continue;
        out.push({
            id: `sub-${Date.now()}-${out.length}`,
            start: parseSrtTime(a),
            end: Math.max(parseSrtTime(a) + 0.5, parseSrtTime(bStr)),
            text,
        });
    }
    return out;
}

const extractVideoThumbnails = (url: string, duration: number, count = 16): Promise<string[]> =>
    new Promise((resolve) => {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        const thumbs: string[] = [];
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 72;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            resolve([]);
            return;
        }
        let finished = false;
        const cleanup = () => {
            if (finished) return;
            finished = true;
            video.onloadeddata = null;
            video.onseeked = null;
            video.onerror = null;
            video.removeAttribute('src');
            video.load();
            resolve(thumbs);
        };
        const safeDur = Number.isFinite(duration) && duration > 0 ? duration : 10;
        let idx = 0;
        const seekNext = () => {
            if (idx >= count) {
                cleanup();
                return;
            }
            const t = Math.min(safeDur - 0.05, Math.max(0.05, ((idx + 0.5) / count) * safeDur));
            video.currentTime = t;
        };
        const timer = window.setTimeout(cleanup, 12000);
        video.onseeked = () => {
            try {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                thumbs.push(canvas.toDataURL('image/jpeg', 0.6));
            } catch {
                // ignore frame draw failure
            }
            idx += 1;
            if (idx >= count) {
                window.clearTimeout(timer);
                cleanup();
            } else {
                seekNext();
            }
        };
        video.onloadeddata = () => {
            seekNext();
        };
        video.onerror = () => {
            window.clearTimeout(timer);
            cleanup();
        };
        video.src = url;
    });

function fmtTime(sec: number): string {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const rem = Math.floor(s % 60);
    const cs = Math.floor((s % 1) * 100);
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function packTrackClips(list: Clip[], trackId: string): Clip[] {
    const sorted = list
        .filter((c) => c.trackId === trackId)
        .sort((a, b) => a.start - b.start);
    let cursor = 0;
    const packed = new Map<string, number>();
    for (const c of sorted) {
        packed.set(c.id, cursor);
        cursor += c.duration;
    }
    return list.map((c) => (packed.has(c.id) ? { ...c, start: packed.get(c.id)! } : c));
}

export const VideoEditor: React.FC = () => {
    const [headerTarget, setHeaderTarget] = useState<HTMLElement | null>(null);
    useEffect(() => {
        setHeaderTarget(document.getElementById('studio-header-target'));
    }, []);

    const [projectTitle, setProjectTitle] = useState('Untitled Video Project');
    const [sidebarSide, setSidebarSide] = useState<'left' | 'right'>(() => {
        try { return localStorage.getItem('adopecanva_video_sidebar_side') === 'right' ? 'right' : 'left'; } catch { return 'left'; }
    });
    const [railTab, setRailTab] = useState<RailTab>('files');
    const [clipSubTab, setClipSubTab] = useState<ClipSubTab>('video');
    const [activeSection, setActiveSection] = useState<'trim' | 'speed' | 'adjust'>('trim');
    const [rippleMode, setRippleMode] = useState(true);

    const [clips, setClips] = useState<Clip[]>([]);
    const [zoomRegions, setZoomRegions] = useState<ZoomRegion[]>([]);
    const [selectedZoomId, setSelectedZoomId] = useState<string | null>(null);
    const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
    const [history, setHistory] = useState<Clip[][]>([]);
    const [redoStack, setRedoStack] = useState<Clip[][]>([]);

    const [canvasW, setCanvasW] = useState(1920);
    const [canvasH, setCanvasH] = useState(1080);
    const [bgColor, setBgColor] = useState('#000000');
    const [framePadding, setFramePadding] = useState(0);
    const [cornerRadius, setCornerRadius] = useState(0);
    const [frameShadow, setFrameShadow] = useState<'none' | 'soft' | 'deep'>('soft');
    const [brightness, setBrightness] = useState(0);
    const [contrast, setContrast] = useState(1);
    const [saturation, setSaturation] = useState(1);

    const toggleSidebarSide = () => {
        setSidebarSide((prev) => {
            const next = prev === 'left' ? 'right' : 'left';
            try { localStorage.setItem('adopecanva_video_sidebar_side', next); } catch { /* ignore */ }
            return next;
        });
    };

    const [textLayer, setTextLayer] = useState<TextLayer>({
        enabled: false,
        text: 'Sample Title',
        font: 'Inter, sans-serif',
        size: 48,
        color: '#ffffff',
        x: 50,
        y: 82,
    });
    const [textSubTab, setTextSubTab] = useState<'subtitles' | 'style'>('subtitles');
    const [subtitles, setSubtitles] = useState<SubtitleItem[]>([]);
    const subFileRef = useRef<HTMLInputElement>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [zoom, setZoom] = useState(28); // px per second
    const [dragging, setDragging] = useState<{ id: string; mode: 'playhead' | 'start' | 'end' | 'move'; startX: number; origStart: number; origDur: number; origOffset: number; snapshot?: Clip[] } | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; clipId: string } | null>(null);

    // Export popover
    const [exportOpen, setExportOpen] = useState(false);
    const [exportFormat, setExportFormat] = useState<ExportFormat>('mp4');
    const [exportRes, setExportRes] = useState<ExportRes>('720p');
    const [rendering, setRendering] = useState(false);
    const [resultUrl, setResultUrl] = useState<string | null>(null);

    const videoRef = useRef<HTMLVideoElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const timelineRef = useRef<HTMLDivElement>(null);

    const totalDuration = Math.max(10, ...clips.map((c) => c.start + c.duration));
    const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;

    const commit = useCallback((next: Clip[]) => {
        setHistory((h) => [...h.slice(-19), clips]);
        setRedoStack([]);
        setClips(next);
    }, [clips]);

    const undo = () => {
        if (history.length === 0) return;
        const prev = history[history.length - 1];
        setRedoStack((r) => [...r, clips]);
        setHistory((h) => h.slice(0, -1));
        setClips(prev);
    };

    const redo = () => {
        if (redoStack.length === 0) return;
        const next = redoStack[redoStack.length - 1];
        setHistory((h) => [...h, clips]);
        setRedoStack((r) => r.slice(0, -1));
        setClips(next);
    };

    const addMediaFiles = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        const newClips: Clip[] = [];
        let cursor = clips.filter((c) => c.type === 'video').reduce((m, c) => Math.max(m, c.start + c.duration), 0);

        for (const f of Array.from(fileList)) {
            const url = URL.createObjectURL(f);
            const isAudio = f.type.startsWith('audio/');
            const mediaDur = await new Promise<number>((resolve) => {
                const el = document.createElement(isAudio ? 'audio' : 'video');
                el.preload = 'metadata';
                el.onloadedmetadata = () => resolve(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 10);
                el.onerror = () => resolve(10);
                el.src = url;
            });
            const id = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            newClips.push({
                id,
                trackId: isAudio ? 'audio-1' : 'video-1',
                type: isAudio ? 'audio' : 'video',
                file: f,
                url,
                name: f.name,
                start: isAudio ? 0 : cursor,
                duration: mediaDur,
                sourceDuration: mediaDur,
                offset: 0,
                muted: false,
                volume: 100,
                speed: 1,
                opacity: 1,
                scale: 1,
                rotation: 0,
                flipH: false,
                flipV: false,
            });
            if (!isAudio) {
                cursor += mediaDur;
                extractVideoThumbnails(url, mediaDur).then((thumbs) => {
                    if (thumbs.length > 0) {
                        setClips((prev) => prev.map((c) => (c.id === id ? { ...c, thumbnails: thumbs } : c)));
                    }
                });
            }
        }
        commit([...clips, ...newClips]);
        if (newClips[0]) {
            setSelectedClipId(newClips[0].id);
            setRailTab('clip');
        }
    };

    // Active video clip at playhead
    const activeVideoClip = clips.find((c) => c.type === 'video' && currentTime >= c.start && currentTime < c.start + c.duration) ?? clips.find((c) => c.type === 'video') ?? null;

    // Sync HTMLVideoElement with activeVideoClip & currentTime
    useEffect(() => {
        const v = videoRef.current;
        if (!v || !activeVideoClip) return;
        if (v.src !== activeVideoClip.url) {
            v.src = activeVideoClip.url;
        }
        v.muted = activeVideoClip.muted;
        v.volume = Math.min(1, activeVideoClip.volume / 100);
        v.playbackRate = activeVideoClip.speed;
        const localTime = Math.max(0, currentTime - activeVideoClip.start + activeVideoClip.offset);
        const seekThreshold = dragging ? 0.03 : 0.25;
        if (Math.abs(v.currentTime - localTime) > seekThreshold) {
            v.currentTime = localTime;
        }
    }, [activeVideoClip, currentTime, dragging]);

    useEffect(() => {
        const v = videoRef.current;
        if (!v) return;
        if (isPlaying) {
            v.play().catch(() => setIsPlaying(false));
        } else {
            v.pause();
        }
    }, [isPlaying]);

    // Playback RAF
    useEffect(() => {
        if (!isPlaying) return;
        let last = performance.now();
        let raf = 0;
        const tick = (now: number) => {
            const dt = (now - last) / 1000;
            last = now;
            setCurrentTime((t) => {
                const next = t + dt;
                if (next >= totalDuration) {
                    setIsPlaying(false);
                    return 0;
                }
                return next;
            });
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [isPlaying, totalDuration]);

    // Dragging playhead / trim handles / clip move
    useEffect(() => {
        if (!dragging) return;
        const onMove = (e: MouseEvent) => {
            const dx = e.clientX - dragging.startX;
            const dt = dx / zoom;
            if (dragging.mode === 'playhead') {
                const rect = timelineRef.current?.getBoundingClientRect();
                if (!rect) return;
                const x = e.clientX - rect.left + (timelineRef.current?.scrollLeft ?? 0);
                setCurrentTime(Math.max(0, Math.min(totalDuration, x / zoom)));
                return;
            }
            setClips((prev) =>
                prev.map((c) => {
                    if (c.id !== dragging.id) return c;
                    if (dragging.mode === 'move') {
                        return { ...c, start: Math.max(0, dragging.origStart + dt) };
                    }
                    if (dragging.mode === 'start') {
                        const maxDelta = dragging.origDur - 0.3;
                        const clamped = Math.max(-dragging.origStart, Math.min(maxDelta, dt));
                        const nextStart = dragging.origStart + clamped;
                        setCurrentTime(nextStart);
                        return {
                            ...c,
                            start: nextStart,
                            duration: dragging.origDur - clamped,
                            offset: Math.max(0, dragging.origOffset + clamped),
                        };
                    }
                    if (dragging.mode === 'end') {
                        const nextDur = Math.max(0.3, Math.min(c.sourceDuration - c.offset, dragging.origDur + dt));
                        setCurrentTime(c.start + nextDur);
                        return { ...c, duration: nextDur };
                    }
                    return c;
                })
            );
        };
        const onUp = () => {
            if (dragging.snapshot && dragging.mode !== 'playhead') {
                if (rippleMode && (dragging.mode === 'start' || dragging.mode === 'end') && dragging.id) {
                    setClips((prev) => {
                        const target = prev.find((c) => c.id === dragging.id);
                        return target ? packTrackClips(prev, target.trackId) : prev;
                    });
                }
                setHistory((h) => [...h.slice(-19), dragging.snapshot!]);
                setRedoStack([]);
            }
            setDragging(null);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [dragging, zoom, totalDuration, rippleMode]);

    // Close context menu on click
    useEffect(() => {
        if (!contextMenu) return;
        const close = () => setContextMenu(null);
        window.addEventListener('click', close);
        return () => window.removeEventListener('click', close);
    }, [contextMenu]);

    const splitClip = (id = selectedClipId) => {
        if (!id) return;
        const target = clips.find((c) => c.id === id);
        if (!target || currentTime <= target.start + 0.1 || currentTime >= target.start + target.duration - 0.1) return;
        const splitOffset = currentTime - target.start;
        const left: Clip = { ...target, duration: splitOffset };
        const right: Clip = {
            ...target,
            id: `clip-${Date.now()}`,
            start: currentTime,
            duration: target.duration - splitOffset,
            offset: target.offset + splitOffset,
        };
        commit(clips.flatMap((c) => (c.id === id ? [left, right] : [c])));
        setSelectedClipId(right.id);
    };

    const duplicateClip = (id = selectedClipId) => {
        if (!id) return;
        const src = clips.find((c) => c.id === id);
        if (!src) return;
        const copy: Clip = { ...src, id: `clip-${Date.now()}`, start: src.start + src.duration };
        commit([...clips, copy]);
        setSelectedClipId(copy.id);
    };

    const toggleMuteClip = (id = selectedClipId) => {
        if (!id) return;
        commit(clips.map((c) => (c.id === id ? { ...c, muted: !c.muted } : c)));
    };

    const deleteClip = (id = selectedClipId, forceRipple?: boolean) => {
        if (!id) return;
        const target = clips.find((c) => c.id === id);
        if (!target) return;
        const remaining = clips.filter((c) => c.id !== id);
        const shouldRipple = forceRipple ?? rippleMode;
        const next = shouldRipple ? packTrackClips(remaining, target.trackId) : remaining;
        commit(next);
        if (shouldRipple && currentTime > target.start) {
            setCurrentTime(Math.max(0, currentTime > target.start + target.duration ? currentTime - target.duration : target.start));
        }
        if (selectedClipId === id) setSelectedClipId(null);
    };

    const closeAllGaps = () => {
        commit(packTrackClips(clips, 'video-1'));
    };

    const updateSelected = (patch: Partial<Clip>) => {
        if (!selectedClipId) return;
        setClips((prev) => prev.map((c) => (c.id === selectedClipId ? { ...c, ...patch } : c)));
    };

    const handleExport = async () => {
        const mainClip = clips.find((c) => c.type === 'video') ?? clips[0];
        if (!mainClip) return;
        setExportOpen(false);
        setRendering(true);
        try {
            const ff = await getFFmpeg();
            const inName = `input_${Date.now()}_${mainClip.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
            const outExt = exportFormat;
            const outName = `export_${Date.now()}.${outExt}`;
            await writeFileToFFmpeg(ff, inName, mainClip.file);

            const scaleH = exportRes === '1080p' ? 1080 : exportRes === '720p' ? 720 : 480;
            const args: string[] = [
                '-ss', String(mainClip.offset),
                '-t', String(mainClip.duration),
                '-i', inName,
            ];

            if (exportFormat === 'mp3') {
                args.push('-vn', '-acodec', 'libmp3lame', '-q:a', '2', outName);
            } else if (exportFormat === 'gif') {
                args.push('-vf', `fps=15,scale=-2:${Math.min(480, scaleH)}:flags=lanczos`, outName);
            } else {
                const vfParts: string[] = [`scale=-2:${scaleH}`];
                if (brightness !== 0 || contrast !== 1 || saturation !== 1) {
                    vfParts.push(`eq=brightness=${brightness}:contrast=${contrast}:saturation=${saturation}`);
                }
                if (mainClip.speed !== 1) {
                    vfParts.push(`setpts=${(1 / mainClip.speed).toFixed(3)}*PTS`);
                }
                args.push('-vf', vfParts.join(','), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23');
                if (mainClip.muted) args.push('-an');
                else args.push('-c:a', 'aac');
                args.push(outName);
            }

            await ff.exec(args);
            const mime = exportFormat === 'mp3' ? 'audio/mpeg' : exportFormat === 'gif' ? 'image/gif' : 'video/mp4';
            const outUrl = await readFileFromFFmpeg(ff, outName, mime);
            setResultUrl(outUrl);
        } finally {
            setRendering(false);
        }
    };

    const videoTracks = clips.filter((c) => c.type === 'video');
    const audioTracks = clips.filter((c) => c.type === 'audio');
    const activeZoom = zoomRegions.find((z) => currentTime >= z.start && currentTime < z.start + z.duration) ?? null;
    const selectedZoom = zoomRegions.find((z) => z.id === selectedZoomId) ?? null;

    const addZoomAtPlayhead = () => {
        const z: ZoomRegion = {
            id: `zoom-${Date.now()}`,
            start: currentTime,
            duration: 2.5,
            scale: 1.6,
            x: 50,
            y: 50,
        };
        setZoomRegions((prev) => [...prev, z]);
        setSelectedZoomId(z.id);
        setRailTab('zoom');
    };

    return (
        <div className="h-full flex flex-col bg-[#0c0c0e] text-zinc-200 overflow-hidden select-none">
            {/* Top Bar Portal */}
            {headerTarget && createPortal(
                <div className="flex items-center justify-between w-full h-full px-2">
                    <div className="flex items-center gap-3">
                        <input
                            value={projectTitle}
                            onChange={(e) => setProjectTitle(e.target.value)}
                            className="bg-transparent text-sm font-semibold text-white px-2 py-1 rounded-lg hover:bg-white/[0.04] focus:bg-zinc-900 focus:outline-none border border-transparent focus:border-white/10 w-44 md:w-56 truncate"
                        />
                        <div className="flex items-center gap-1 border-l border-white/[0.08] pl-3">
                            <button type="button" onClick={undo} disabled={history.length === 0} title="Undo" className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30">
                                <Undo2 size={15} />
                            </button>
                            <button type="button" onClick={redo} disabled={redoStack.length === 0} title="Redo" className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30">
                                <Redo2 size={15} />
                            </button>
                        </div>
                    </div>

                    <div className="relative flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setExportOpen((v) => !v)}
                            disabled={clips.length === 0 || rendering}
                            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs disabled:opacity-40 transition-colors shadow-lg shadow-indigo-500/20"
                        >
                            <Download size={14} />
                            <span>{rendering ? 'Rendering…' : 'Export'}</span>
                        </button>

                        {exportOpen && (
                            <div className="absolute right-0 top-11 w-72 rounded-2xl bg-[#16161a] border border-white/10 shadow-2xl p-4 z-50 space-y-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-white">Export Settings</span>
                                    <button type="button" onClick={() => setExportOpen(false)} className="text-zinc-500 hover:text-white"><X size={14} /></button>
                                </div>
                                <div className="space-y-1.5">
                                    <span className="text-[11px] text-zinc-400">Format</span>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {(['mp4', 'gif', 'mp3'] as ExportFormat[]).map((f) => (
                                            <button key={f} type="button" onClick={() => setExportFormat(f)} className={`py-1.5 rounded-lg text-xs font-semibold uppercase border ${exportFormat === f ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300' : 'bg-zinc-950 border-white/[0.08] text-zinc-400'}`}>
                                                {f}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                {exportFormat !== 'mp3' && (
                                    <div className="space-y-1.5">
                                        <span className="text-[11px] text-zinc-400">Resolution</span>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            {(['480p', '720p', '1080p'] as ExportRes[]).map((r) => (
                                                <button key={r} type="button" onClick={() => setExportRes(r)} className={`py-1.5 rounded-lg text-xs font-semibold border ${exportRes === r ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300' : 'bg-zinc-950 border-white/[0.08] text-zinc-400'}`}>
                                                    {r}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                <button type="button" onClick={handleExport} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs">
                                    Export {exportFormat.toUpperCase()}
                                </button>
                            </div>
                        )}
                    </div>
                </div>,
                headerTarget
            )}

            {/* Middle Workspace: Left/Right Rail + Contextual Panel + Center Canvas */}
            <div className={`flex-1 min-h-0 flex overflow-hidden ${sidebarSide === 'right' ? 'flex-row-reverse' : 'flex-row'}`}>
                {/* Vertical Icon Rail */}
                <div className={`w-[72px] shrink-0 bg-[#111114] ${sidebarSide === 'right' ? 'border-l' : 'border-r'} border-white/[0.07] flex flex-col items-center py-3 gap-1.5`}>
                    {([
                        { id: 'files', icon: Folder, label: 'My Files' },
                        { id: 'text', icon: Type, label: 'Text' },
                        { id: 'canvas', icon: Monitor, label: 'Canvas' },
                        { id: 'zoom', icon: ZoomIn, label: 'Zoom' },
                        { id: 'clip', icon: Sliders, label: 'Edit', disabled: !selectedClip },
                    ] as const).map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            disabled={'disabled' in item && item.disabled}
                            onClick={() => setRailTab(item.id)}
                            className={`w-14 py-2.5 rounded-xl flex flex-col items-center gap-1 text-[11px] font-medium transition-colors border ${
                                railTab === item.id
                                    ? 'bg-white/[0.08] border-white/15 text-white'
                                    : 'border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.04] disabled:opacity-30 disabled:pointer-events-none'
                            }`}
                        >
                            <item.icon size={18} strokeWidth={1.75} />
                            <span>{item.label}</span>
                        </button>
                    ))}

                    <button
                        type="button"
                        onClick={toggleSidebarSide}
                        title={sidebarSide === 'left' ? 'Move sidebar to right' : 'Move sidebar to left'}
                        className="mt-auto w-12 h-10 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.05] border border-transparent hover:border-white/10 transition-colors"
                    >
                        {sidebarSide === 'left' ? <PanelRight size={17} /> : <PanelLeft size={17} />}
                    </button>
                </div>

                {/* Expandable Drawer / Contextual Inspector */}
                <div className={`w-[280px] shrink-0 bg-[#141418] ${sidebarSide === 'right' ? 'border-l' : 'border-r'} border-white/[0.07] flex flex-col overflow-hidden`}>
                    <div className="h-11 px-4 border-b border-white/[0.07] flex items-center justify-between shrink-0">
                        <span className="text-xs font-semibold text-white capitalize">
                            {railTab === 'files' ? 'My Files' : railTab === 'clip' ? 'Clip Settings' : railTab}
                        </span>
                        {railTab === 'clip' && selectedClip && (
                            <div className="flex bg-zinc-950 p-0.5 rounded-lg border border-white/[0.08]">
                                {(['video', 'audio'] as ClipSubTab[]).map((st) => (
                                    <button key={st} type="button" onClick={() => setClipSubTab(st)} className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize ${clipSubTab === st ? 'bg-white/10 text-white' : 'text-zinc-400'}`}>
                                        {st}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                        {railTab === 'files' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full py-6 px-4 rounded-xl border border-dashed border-white/15 bg-white/[0.02] hover:bg-indigo-500/5 hover:border-indigo-500/45 flex flex-col items-center gap-2 transition-colors"
                                >
                                    <Plus size={20} className="text-indigo-400" />
                                    <span className="text-xs font-semibold text-white">Add Files</span>
                                    <span className="text-[11px] text-zinc-500">MP4, WebM, MOV, MP3, WAV</span>
                                </button>
                                <div className="space-y-2">
                                    {clips.map((c) => (
                                        <div
                                            key={c.id}
                                            onClick={() => { setSelectedClipId(c.id); setRailTab('clip'); }}
                                            className={`p-2.5 rounded-xl border cursor-pointer flex items-center gap-3 ${selectedClipId === c.id ? 'bg-indigo-500/15 border-indigo-500/45' : 'bg-zinc-950/60 border-white/[0.07] hover:border-white/20'}`}
                                        >
                                            <div className="p-2 rounded-lg bg-zinc-900 text-zinc-400">
                                                {c.type === 'video' ? <Film size={14} /> : <Music size={14} />}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="text-xs font-medium text-zinc-200 truncate">{c.name}</div>
                                                <div className="text-[11px] text-zinc-500 font-mono">{fmtTime(c.duration)}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {railTab === 'text' && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 bg-zinc-950 p-1 rounded-xl border border-white/[0.08]">
                                    <button type="button" onClick={() => setTextSubTab('subtitles')} className={`py-1.5 rounded-lg text-xs font-semibold ${textSubTab === 'subtitles' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}>Subtitles ({subtitles.length})</button>
                                    <button type="button" onClick={() => setTextSubTab('style')} className={`py-1.5 rounded-lg text-xs font-semibold ${textSubTab === 'style' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}>Design Style</button>
                                </div>

                                {textSubTab === 'subtitles' ? (
                                    <div className="space-y-3">
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setSubtitles((s) => [...s, { id: `sub-${Date.now()}`, start: Number(currentTime.toFixed(2)), end: Number((currentTime + 3).toFixed(2)), text: 'Subtitle text' }])}
                                                className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                                            >
                                                + Add Subtitle
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => subFileRef.current?.click()}
                                                className="py-2 rounded-xl bg-zinc-950 border border-white/10 hover:border-indigo-500/40 text-zinc-200 text-xs font-semibold"
                                            >
                                                Import SRT/VTT
                                            </button>
                                        </div>

                                        {subtitles.length === 0 ? (
                                            <p className="text-xs text-zinc-500">Add timed subtitles or import an .srt/.vtt file from Local Transcribe.</p>
                                        ) : (
                                            <div className="space-y-2.5">
                                                {subtitles.map((sub) => (
                                                    <div key={sub.id} className="p-3 rounded-xl bg-zinc-950 border border-white/[0.08] space-y-2">
                                                        <div className="flex items-center justify-between text-[11px] text-zinc-400">
                                                            <span className="font-mono">{(sub.end - sub.start).toFixed(1)}s</span>
                                                            <button type="button" onClick={() => setSubtitles((prev) => prev.filter((x) => x.id !== sub.id))} className="text-red-400 hover:text-red-300">Delete</button>
                                                        </div>
                                                        <textarea
                                                            value={sub.text}
                                                            onChange={(e) => setSubtitles((prev) => prev.map((x) => x.id === sub.id ? { ...x, text: e.target.value } : x))}
                                                            rows={2}
                                                            className="w-full p-2 rounded-lg bg-zinc-900 border border-white/10 text-xs text-white resize-none focus:outline-none"
                                                        />
                                                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                                            <div className="flex items-center gap-1 bg-zinc-900 border border-white/10 rounded-lg px-2 py-1">
                                                                <span className="text-zinc-500">IN</span>
                                                                <input type="number" step={0.1} min={0} value={sub.start} onChange={(e) => setSubtitles((prev) => prev.map((x) => x.id === sub.id ? { ...x, start: Math.max(0, Number(e.target.value) || 0) } : x))} className="w-full bg-transparent font-mono text-white focus:outline-none" />
                                                                <button type="button" onClick={() => setSubtitles((prev) => prev.map((x) => x.id === sub.id ? { ...x, start: Number(currentTime.toFixed(2)) } : x))} className="text-indigo-400 hover:text-indigo-300 font-semibold">Set</button>
                                                            </div>
                                                            <div className="flex items-center gap-1 bg-zinc-900 border border-white/10 rounded-lg px-2 py-1">
                                                                <span className="text-zinc-500">OUT</span>
                                                                <input type="number" step={0.1} min={0} value={sub.end} onChange={(e) => setSubtitles((prev) => prev.map((x) => x.id === sub.id ? { ...x, end: Math.max(x.start + 0.2, Number(e.target.value) || 0) } : x))} className="w-full bg-transparent font-mono text-white focus:outline-none" />
                                                                <button type="button" onClick={() => setSubtitles((prev) => prev.map((x) => x.id === sub.id ? { ...x, end: Number(Math.max(x.start + 0.2, currentTime).toFixed(2)) } : x))} className="text-indigo-400 hover:text-indigo-300 font-semibold">Set</button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <button
                                            type="button"
                                            onClick={() => setTextLayer((t) => ({ ...t, enabled: !t.enabled }))}
                                            className={`w-full py-2.5 rounded-xl text-xs font-semibold border ${textLayer.enabled ? 'bg-indigo-500/15 border-indigo-500 text-indigo-300' : 'bg-zinc-950 border-white/10 text-white'}`}
                                        >
                                            {textLayer.enabled ? 'Hide Static Title' : '+ Show Static Title'}
                                        </button>
                                        <textarea
                                            value={textLayer.text}
                                            onChange={(e) => setTextLayer((t) => ({ ...t, enabled: true, text: e.target.value }))}
                                            rows={2}
                                            className="w-full p-3 rounded-xl bg-zinc-950 border border-white/10 text-xs text-white resize-none focus:outline-none focus:border-indigo-500/50"
                                        />
                                        <div className="grid grid-cols-2 gap-2">
                                            {['Inter, sans-serif', 'Georgia, serif', 'monospace', 'Impact, sans-serif'].map((font) => (
                                                <button key={font} type="button" onClick={() => setTextLayer((t) => ({ ...t, font, enabled: true }))} className={`py-2 px-2 rounded-lg border text-xs truncate ${textLayer.font === font ? 'border-indigo-500 bg-indigo-500/15 text-white' : 'border-white/[0.08] bg-zinc-950 text-zinc-400'}`} style={{ fontFamily: font }}>
                                                    {font.split(',')[0]}
                                                </button>
                                            ))}
                                        </div>
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-xs text-zinc-400"><span>Size</span><span className="font-mono text-white">{textLayer.size}px</span></div>
                                            <input type="range" min={16} max={120} value={textLayer.size} onChange={(e) => setTextLayer((t) => ({ ...t, size: Number(e.target.value) }))} className="w-full accent-indigo-500" />
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs text-zinc-400">Color</span>
                                            <input type="color" value={textLayer.color} onChange={(e) => setTextLayer((t) => ({ ...t, color: e.target.value }))} className="w-9 h-7 bg-transparent border-0 cursor-pointer" />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {railTab === 'canvas' && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        { label: 'Horizontal 16:9', w: 1920, h: 1080 },
                                        { label: 'Vertical 9:16', w: 1080, h: 1920 },
                                        { label: 'Square 1:1', w: 1080, h: 1080 },
                                        { label: 'Portrait 4:5', w: 1080, h: 1350 },
                                    ].map((p) => (
                                        <button
                                            key={p.label}
                                            type="button"
                                            onClick={() => { setCanvasW(p.w); setCanvasH(p.h); }}
                                            className={`p-3 rounded-xl border text-xs font-medium text-left ${canvasW === p.w && canvasH === p.h ? 'border-indigo-500 bg-indigo-500/15 text-white' : 'border-white/[0.08] bg-zinc-950 text-zinc-400 hover:text-white'}`}
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="space-y-3 pt-3 border-t border-white/[0.07]">
                                    <div>
                                        <div className="flex justify-between text-xs text-zinc-400 mb-1"><span>Frame Padding</span><span className="font-mono text-white">{framePadding}px</span></div>
                                        <input type="range" min={0} max={64} value={framePadding} onChange={(e) => setFramePadding(Number(e.target.value))} className="w-full accent-indigo-500" />
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-xs text-zinc-400 mb-1"><span>Rounded Corners</span><span className="font-mono text-white">{cornerRadius}px</span></div>
                                        <input type="range" min={0} max={32} value={cornerRadius} onChange={(e) => setCornerRadius(Number(e.target.value))} className="w-full accent-indigo-500" />
                                    </div>
                                    <div>
                                        <span className="block text-xs text-zinc-400 mb-1.5">Frame Shadow</span>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            {(['none', 'soft', 'deep'] as const).map((s) => (
                                                <button key={s} type="button" onClick={() => setFrameShadow(s)} className={`py-1.5 rounded-lg text-xs capitalize border ${frameShadow === s ? 'border-indigo-500 bg-indigo-500/15 text-white' : 'border-white/[0.08] bg-zinc-950 text-zinc-400'}`}>
                                                    {s}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-2 pt-3 border-t border-white/[0.07]">
                                    <span className="block text-xs text-zinc-400">Studio Background</span>
                                    <div className="flex flex-wrap gap-2">
                                        {BG_PRESETS.map((bg) => (
                                            <button
                                                key={bg.label}
                                                type="button"
                                                title={bg.label}
                                                onClick={() => setBgColor(bg.value)}
                                                className={`w-7 h-7 rounded-lg border-2 ${bgColor === bg.value ? 'border-indigo-400 scale-110' : 'border-white/15'}`}
                                                style={{ background: bg.value }}
                                            />
                                        ))}
                                        <input type="color" value={bgColor.startsWith('#') ? bgColor : '#000000'} onChange={(e) => setBgColor(e.target.value)} className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer" title="Custom solid color" />
                                    </div>
                                </div>
                            </div>
                        )}

                        {railTab === 'zoom' && (
                            <div className="space-y-4">
                                <button
                                    type="button"
                                    onClick={addZoomAtPlayhead}
                                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                                >
                                    + Add Zoom at {fmtTime(currentTime)}
                                </button>
                                {selectedZoom ? (
                                    <div className="space-y-3 p-3 rounded-xl bg-zinc-950 border border-white/[0.08]">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-white">Zoom Region</span>
                                            <button type="button" onClick={() => { setZoomRegions((prev) => prev.filter((z) => z.id !== selectedZoom.id)); setSelectedZoomId(null); }} className="text-xs text-red-400 hover:text-red-300">Delete</button>
                                        </div>
                                        <div>
                                            <div className="flex justify-between text-xs text-zinc-400 mb-1"><span>Scale</span><span className="font-mono text-white">{selectedZoom.scale}×</span></div>
                                            <input type="range" min={1.1} max={2.5} step={0.1} value={selectedZoom.scale} onChange={(e) => setZoomRegions((prev) => prev.map((z) => z.id === selectedZoom.id ? { ...z, scale: Number(e.target.value) } : z))} className="w-full accent-indigo-500" />
                                        </div>
                                        <div>
                                            <div className="flex justify-between text-xs text-zinc-400 mb-1"><span>Duration</span><span className="font-mono text-white">{selectedZoom.duration.toFixed(1)}s</span></div>
                                            <input type="range" min={0.5} max={10} step={0.5} value={selectedZoom.duration} onChange={(e) => setZoomRegions((prev) => prev.map((z) => z.id === selectedZoom.id ? { ...z, duration: Number(e.target.value) } : z))} className="w-full accent-indigo-500" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs text-zinc-400">
                                                <span>Center Point</span>
                                                <button type="button" onClick={() => setZoomRegions((prev) => prev.map((z) => z.id === selectedZoom.id ? { ...z, x: 50, y: 50 } : z))} className="text-[11px] text-indigo-400 hover:text-indigo-300">Reset</button>
                                            </div>
                                            <div
                                                onClick={(e) => {
                                                    const r = e.currentTarget.getBoundingClientRect();
                                                    const nx = Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
                                                    const ny = Math.round(Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)));
                                                    setZoomRegions((prev) => prev.map((z) => z.id === selectedZoom.id ? { ...z, x: nx, y: ny } : z));
                                                }}
                                                className="relative aspect-video w-full rounded-xl bg-zinc-900 border border-white/10 cursor-crosshair overflow-hidden"
                                            >
                                                <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
                                                <div className="absolute inset-y-0 left-1/2 w-px bg-white/10" />
                                                <div
                                                    className="absolute w-3.5 h-3.5 rounded-full bg-indigo-500 border-2 border-white shadow -translate-x-1/2 -translate-y-1/2"
                                                    style={{ left: `${selectedZoom.x}%`, top: `${selectedZoom.y}%` }}
                                                />
                                            </div>
                                            <p className="text-[11px] text-zinc-500 text-center">Click anywhere to set zoom focus ({selectedZoom.x}%, {selectedZoom.y}%)</p>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-xs text-zinc-500">Add a zoom region to smoothly punch in and pan during playback.</p>
                                )}
                            </div>
                        )}

                        {railTab === 'clip' && selectedClip && (
                            clipSubTab === 'video' ? (
                                <div className="space-y-4">
                                    {/* 5 Quick Transform Icons */}
                                    <div className="grid grid-cols-5 gap-1.5">
                                        {[
                                            { icon: Maximize2, title: 'Fit to canvas', fn: () => updateSelected({ scale: 1 }) },
                                            { icon: Minimize2, title: 'Fill canvas', fn: () => updateSelected({ scale: 1.25 }) },
                                            { icon: RotateCw, title: 'Rotate 90°', fn: () => updateSelected({ rotation: (selectedClip.rotation + 90) % 360 }) },
                                            { icon: FlipHorizontal2, title: 'Flip horizontal', fn: () => updateSelected({ flipH: !selectedClip.flipH }) },
                                            { icon: FlipVertical2, title: 'Flip vertical', fn: () => updateSelected({ flipV: !selectedClip.flipV }) },
                                        ].map((btn) => (
                                            <button key={btn.title} type="button" title={btn.title} onClick={btn.fn} className="p-2.5 rounded-xl bg-zinc-950 border border-white/[0.08] hover:border-indigo-500/50 text-zinc-300 hover:text-white flex justify-center">
                                                <btn.icon size={15} />
                                            </button>
                                        ))}
                                    </div>

                                    {/* Expandable Tool Rows */}
                                    {(['trim', 'speed', 'adjust'] as const).map((sec) => (
                                        <div key={sec} className="rounded-xl bg-zinc-950/70 border border-white/[0.07] overflow-hidden">
                                            <button
                                                type="button"
                                                onClick={() => setActiveSection(sec)}
                                                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-zinc-200 hover:bg-white/[0.03]"
                                            >
                                                <span className="capitalize">{sec === 'adjust' ? 'Color & Opacity' : sec}</span>
                                                <ChevronRight size={14} className={`text-zinc-500 transition-transform ${activeSection === sec ? 'rotate-90' : ''}`} />
                                            </button>
                                            {activeSection === sec && (
                                                <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-white/[0.06]">
                                                    {sec === 'trim' && (
                                                        <div className="grid grid-cols-2 gap-2 pt-2">
                                                            <div>
                                                                <label className="block text-[11px] text-zinc-400 mb-1">Start (s)</label>
                                                                <input type="number" step={0.1} min={0} value={Number(selectedClip.start.toFixed(2))} onChange={(e) => updateSelected({ start: Math.max(0, Number(e.target.value) || 0) })} className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs font-mono text-white" />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[11px] text-zinc-400 mb-1">Duration (s)</label>
                                                                <input type="number" step={0.1} min={0.2} value={Number(selectedClip.duration.toFixed(2))} onChange={(e) => updateSelected({ duration: Math.max(0.2, Number(e.target.value) || 0.2) })} className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs font-mono text-white" />
                                                            </div>
                                                        </div>
                                                    )}
                                                    {sec === 'speed' && (
                                                        <div className="pt-2 space-y-1.5">
                                                            <div className="flex justify-between text-xs text-zinc-400"><span>Speed</span><span className="font-mono text-white">{selectedClip.speed}×</span></div>
                                                            <input type="range" min={0.25} max={3} step={0.25} value={selectedClip.speed} onChange={(e) => updateSelected({ speed: Number(e.target.value) })} className="w-full accent-indigo-500" />
                                                        </div>
                                                    )}
                                                    {sec === 'adjust' && (
                                                        <div className="pt-2 space-y-2.5">
                                                            <div>
                                                                <div className="flex justify-between text-xs text-zinc-400"><span>Opacity</span><span className="font-mono text-white">{Math.round(selectedClip.opacity * 100)}%</span></div>
                                                                <input type="range" min={0} max={1} step={0.05} value={selectedClip.opacity} onChange={(e) => updateSelected({ opacity: Number(e.target.value) })} className="w-full accent-indigo-500" />
                                                            </div>
                                                            <div>
                                                                <div className="flex justify-between text-xs text-zinc-400"><span>Brightness</span><span className="font-mono text-white">{brightness}</span></div>
                                                                <input type="range" min={-0.5} max={0.5} step={0.05} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-indigo-500" />
                                                            </div>
                                                            <div>
                                                                <div className="flex justify-between text-xs text-zinc-400"><span>Contrast</span><span className="font-mono text-white">{contrast}</span></div>
                                                                <input type="range" min={0.5} max={2} step={0.05} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-indigo-500" />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <div className="flex justify-between text-xs text-zinc-400"><span>Volume</span><span className="font-mono text-white">{selectedClip.volume}%</span></div>
                                        <input type="range" min={0} max={200} value={selectedClip.volume} onChange={(e) => updateSelected({ volume: Number(e.target.value) })} className="w-full accent-indigo-500" />
                                    </div>
                                    <button type="button" onClick={() => toggleMuteClip()} className="w-full py-2 rounded-xl bg-zinc-950 border border-white/10 text-xs font-semibold text-white">
                                        {selectedClip.muted ? 'Unmute Audio' : 'Mute Audio'}
                                    </button>
                                </div>
                            )
                        )}
                    </div>
                </div>

                {/* Center Video Canvas */}
                <div className="flex-1 min-w-0 bg-[#0a0a0c] flex items-center justify-center p-6 relative overflow-hidden">
                    {clips.length === 0 ? (
                        <div className="text-center space-y-4 max-w-sm">
                            <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                                <Film size={26} />
                            </div>
                            <h2 className="text-lg font-semibold text-white">Drop video or audio to start</h2>
                            <p className="text-xs text-zinc-400">Trim, split, add text, adjust speed, and export — 100% in your browser.</p>
                            <button type="button" onClick={() => fileInputRef.current?.click()} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-500/20">
                                Add Media
                            </button>
                        </div>
                    ) : (
                        <div
                            className="relative max-w-full max-h-full shadow-2xl overflow-hidden border border-white/10 flex items-center justify-center transition-all"
                            style={{ aspectRatio: `${canvasW} / ${canvasH}`, background: bgColor, padding: `${framePadding}px`, height: '100%' }}
                        >
                            {activeVideoClip && (
                                <video
                                    ref={videoRef}
                                    className="w-full h-full object-contain transition-transform duration-300"
                                    style={{
                                        borderRadius: `${cornerRadius}px`,
                                        boxShadow: frameShadow === 'deep' ? '0 24px 60px rgba(0,0,0,0.75)' : frameShadow === 'soft' ? '0 12px 32px rgba(0,0,0,0.45)' : 'none',
                                        opacity: activeVideoClip.opacity,
                                        filter: `brightness(${1 + brightness}) contrast(${contrast}) saturate(${saturation})`,
                                        transformOrigin: activeZoom ? `${activeZoom.x}% ${activeZoom.y}%` : 'center center',
                                        transform: `scale(${activeVideoClip.scale * (activeZoom ? activeZoom.scale : 1)}) rotate(${activeVideoClip.rotation}deg) scaleX(${activeVideoClip.flipH ? -1 : 1}) scaleY(${activeVideoClip.flipV ? -1 : 1})`,
                                    }}
                                />
                            )}
                            {(textLayer.enabled || subtitles.some((s) => currentTime >= s.start && currentTime <= s.end)) && (
                                <div
                                    className="absolute pointer-events-none font-bold text-center px-4"
                                    style={{
                                        left: `${textLayer.x}%`,
                                        top: `${textLayer.y}%`,
                                        transform: 'translate(-50%, -50%)',
                                        fontFamily: textLayer.font,
                                        fontSize: `${Math.max(14, textLayer.size * 0.5)}px`,
                                        color: textLayer.color,
                                        textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                                    }}
                                >
                                    {subtitles.find((s) => currentTime >= s.start && currentTime <= s.end)?.text ?? textLayer.text}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Multi-Track Timeline */}
            <div className="h-[250px] shrink-0 bg-[#121215] border-t border-white/[0.08] flex flex-col">
                {/* Timeline Toolbar */}
                <div className="h-11 px-4 border-b border-white/[0.07] flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => splitClip()} disabled={!selectedClip} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] hover:border-white/20 text-xs text-zinc-200 disabled:opacity-35">
                            <Scissors size={13} /> <span>Split</span>
                        </button>
                        <button type="button" onClick={() => duplicateClip()} disabled={!selectedClip} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] hover:border-white/20 text-xs text-zinc-200 disabled:opacity-35">
                            <Copy size={13} /> <span>Duplicate</span>
                        </button>
                        <button type="button" onClick={() => toggleMuteClip()} disabled={!selectedClip} className="p-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] hover:border-white/20 text-zinc-300 disabled:opacity-35" title="Mute / Unmute">
                            {selectedClip?.muted ? <VolumeX size={14} className="text-red-400" /> : <Volume2 size={14} />}
                        </button>
                        <button type="button" onClick={() => deleteClip()} disabled={!selectedClip} className="p-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] hover:border-red-500/40 text-zinc-400 hover:text-red-300 disabled:opacity-35" title={rippleMode ? 'Ripple Delete' : 'Delete'}>
                            <Trash2 size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setRippleMode((r) => !r)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                                rippleMode
                                    ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                                    : 'bg-zinc-900 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                            }`}
                            title="Ripple Edit — automatically close gaps when deleting or trimming"
                        >
                            <Magnet size={13} />
                            <span className="hidden sm:inline">Ripple</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-zinc-400 tabular-nums hidden sm:inline">{fmtTime(currentTime)}</span>
                        <button type="button" onClick={() => setCurrentTime((t) => Math.max(0, t - 5))} className="text-zinc-400 hover:text-white"><SkipBack size={15} /></button>
                        <button type="button" onClick={() => setIsPlaying((p) => !p)} className="w-8 h-8 rounded-full bg-white text-zinc-950 flex items-center justify-center hover:bg-zinc-200">
                            {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                        </button>
                        <button type="button" onClick={() => setCurrentTime((t) => Math.min(totalDuration, t + 5))} className="text-zinc-400 hover:text-white"><SkipForward size={15} /></button>
                        <span className="text-xs font-mono text-zinc-500 tabular-nums hidden sm:inline">{fmtTime(totalDuration)}</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setZoom((z) => Math.max(8, z - 6))} className="text-zinc-400 hover:text-white"><ZoomOut size={14} /></button>
                        <input type="range" min={8} max={100} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-20 accent-indigo-500" />
                        <button type="button" onClick={() => setZoom((z) => Math.min(100, z + 6))} className="text-zinc-400 hover:text-white"><ZoomIn size={14} /></button>
                        <button type="button" onClick={() => setZoom(28)} className="px-2 py-1 rounded bg-zinc-900 border border-white/[0.08] text-[11px] text-zinc-300 hover:text-white">Fit</button>
                    </div>
                </div>

                {/* Ruler + Tracks */}
                <div ref={timelineRef} className="flex-1 overflow-auto relative">
                    <div style={{ width: Math.max(900, totalDuration * zoom + 120) }} className="min-w-full min-h-full relative">
                        {/* Ruler */}
                        <div
                            className="h-7 border-b border-white/[0.07] bg-[#16161a] sticky top-0 z-20 cursor-pointer relative"
                            onMouseDown={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const x = e.clientX - rect.left;
                                setIsPlaying(false);
                                setCurrentTime(Math.max(0, Math.min(totalDuration, x / zoom)));
                                setDragging({ id: 'playhead', mode: 'playhead', startX: e.clientX, origStart: 0, origDur: 0, origOffset: 0 });
                            }}
                        >
                            {Array.from({ length: Math.ceil(totalDuration) + 1 }).map((_, sec) => (
                                <div key={sec} className="absolute bottom-0 flex flex-col items-start" style={{ left: sec * zoom }}>
                                    {sec % 5 === 0 && <span className="text-[10px] font-mono text-zinc-500 ml-1 mb-0.5">{fmtTime(sec).split('.')[0]}</span>}
                                    <div className={`w-px ${sec % 5 === 0 ? 'h-2.5 bg-zinc-600' : 'h-1.5 bg-zinc-800'}`} />
                                </div>
                            ))}
                        </div>

                        {/* Video Track */}
                        <div className="h-16 border-b border-white/[0.05] relative bg-white/[0.01]">
                            {(() => {
                                const sorted = [...videoTracks].sort((a, b) => a.start - b.start);
                                const gaps: { start: number; dur: number }[] = [];
                                let cursor = 0;
                                for (const vc of sorted) {
                                    if (vc.start - cursor > 0.08) {
                                        gaps.push({ start: cursor, dur: vc.start - cursor });
                                    }
                                    cursor = Math.max(cursor, vc.start + vc.duration);
                                }
                                return gaps.map((g, gi) => (
                                    <button
                                        key={`gap-${gi}`}
                                        type="button"
                                        onClick={closeAllGaps}
                                        style={{ left: g.start * zoom + 2, width: Math.max(20, g.dur * zoom - 4) }}
                                        className="absolute top-2 bottom-2 rounded-lg border border-dashed border-zinc-700/80 hover:border-indigo-400/70 bg-zinc-900/30 hover:bg-indigo-500/10 flex items-center justify-center text-[10px] font-medium text-zinc-500 hover:text-indigo-300 transition-colors z-[1]"
                                        title="Click to close gap (Ripple)"
                                    >
                                        {g.dur * zoom > 64 ? 'Close Gap' : '×'}
                                    </button>
                                ));
                            })()}
                            {videoTracks.map((c) => {
                                const sel = c.id === selectedClipId;
                                const trimmingStart = dragging?.id === c.id && dragging.mode === 'start';
                                const trimmingEnd = dragging?.id === c.id && dragging.mode === 'end';
                                const clipW = Math.max(24, c.duration * zoom);
                                const fullW = Math.max(clipW, c.sourceDuration * zoom);
                                return (
                                    <div
                                        key={c.id}
                                        onMouseDown={(e) => {
                                            e.stopPropagation();
                                            setSelectedClipId(c.id);
                                            setRailTab('clip');
                                            setDragging({ id: c.id, mode: 'move', startX: e.clientX, origStart: c.start, origDur: c.duration, origOffset: c.offset, snapshot: clips });
                                        }}
                                        onContextMenu={(e) => {
                                            e.preventDefault();
                                            setSelectedClipId(c.id);
                                            setContextMenu({ x: e.clientX, y: e.clientY, clipId: c.id });
                                        }}
                                        style={{ left: c.start * zoom, width: clipW }}
                                        className={`group/clip absolute top-1.5 bottom-1.5 rounded-[10px] flex items-end cursor-grab active:cursor-grabbing border transition-colors ${
                                            sel ? 'border-indigo-500 bg-zinc-900 z-10' : 'border-white/15 bg-zinc-900/90 hover:border-white/30'
                                        }`}
                                    >
                                        {/* Filmstrip Thumbnails */}
                                        <div className="absolute inset-0 overflow-hidden rounded-[9px] pointer-events-none">
                                            {c.thumbnails && c.thumbnails.length > 0 ? (
                                                <div
                                                    className="h-full flex"
                                                    style={{ width: fullW, transform: `translateX(-${c.offset * zoom}px)` }}
                                                >
                                                    {c.thumbnails.map((src, ti) => (
                                                        <img
                                                            key={ti}
                                                            src={src}
                                                            alt=""
                                                            draggable={false}
                                                            className="h-full flex-1 min-w-0 object-cover opacity-85"
                                                        />
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="w-full h-full bg-gradient-to-r from-indigo-500/10 via-zinc-800/40 to-indigo-500/10" />
                                            )}
                                            <div className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/80 to-transparent" />
                                        </div>

                                        <span className="relative z-[1] px-2.5 pb-1 text-[10px] font-medium text-white/90 truncate pointer-events-none drop-shadow">
                                            {c.name}
                                        </span>

                                        {sel && (
                                            <>
                                                <div
                                                    onMouseDown={(e) => { e.stopPropagation(); setDragging({ id: c.id, mode: 'start', startX: e.clientX, origStart: c.start, origDur: c.duration, origOffset: c.offset, snapshot: clips }); }}
                                                    className={`absolute left-0 cursor-ew-resize flex items-center justify-center transition-all z-20 ${
                                                        trimmingStart
                                                            ? 'w-[2px] -top-1.5 -bottom-1.5 bg-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.95)]'
                                                            : 'w-1.5 inset-y-0 bg-indigo-500/90 hover:w-2 hover:bg-indigo-400 rounded-l-[9px]'
                                                    }`}
                                                    title="Drag to trim start"
                                                >
                                                    {!trimmingStart && <div className="w-[1.5px] h-4 bg-white/80 rounded-full" />}
                                                    {trimmingStart && (
                                                        <span className="absolute -top-6 left-0 px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-mono whitespace-nowrap shadow">
                                                            {fmtTime(c.start)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div
                                                    onMouseDown={(e) => { e.stopPropagation(); setDragging({ id: c.id, mode: 'end', startX: e.clientX, origStart: c.start, origDur: c.duration, origOffset: c.offset, snapshot: clips }); }}
                                                    className={`absolute right-0 cursor-ew-resize flex items-center justify-center transition-all z-20 ${
                                                        trimmingEnd
                                                            ? 'w-[2px] -top-1.5 -bottom-1.5 bg-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.95)]'
                                                            : 'w-1.5 inset-y-0 bg-indigo-500/90 hover:w-2 hover:bg-indigo-400 rounded-r-[9px]'
                                                    }`}
                                                    title="Drag to trim end"
                                                >
                                                    {!trimmingEnd && <div className="w-[1.5px] h-4 bg-white/80 rounded-full" />}
                                                    {trimmingEnd && (
                                                        <span className="absolute -top-6 right-0 px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-mono whitespace-nowrap shadow">
                                                            {fmtTime(c.start + c.duration)}
                                                        </span>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Audio Track */}
                        {audioTracks.length > 0 && (
                            <div className="h-12 border-b border-white/[0.05] relative bg-emerald-500/[0.02]">
                                {audioTracks.map((c) => {
                                    const sel = c.id === selectedClipId;
                                    return (
                                        <div
                                            key={c.id}
                                            onMouseDown={(e) => {
                                                e.stopPropagation();
                                                setSelectedClipId(c.id);
                                                setRailTab('clip');
                                                setClipSubTab('audio');
                                                setDragging({ id: c.id, mode: 'move', startX: e.clientX, origStart: c.start, origDur: c.duration, origOffset: c.offset });
                                            }}
                                            style={{ left: c.start * zoom, width: Math.max(24, c.duration * zoom) }}
                                            className={`absolute top-1.5 bottom-1.5 rounded-xl flex items-center px-3 cursor-grab border-2 ${sel ? 'border-indigo-500 bg-emerald-500/20' : 'border-emerald-500/30 bg-emerald-500/10'}`}
                                        >
                                            <Music size={12} className="text-emerald-400 mr-2 shrink-0" />
                                            <span className="text-xs text-emerald-200 truncate">{c.name}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Zoom Regions Track */}
                        {zoomRegions.length > 0 && (
                            <div className="h-10 border-b border-white/[0.05] relative bg-indigo-500/[0.03]">
                                {zoomRegions.map((z) => (
                                    <div
                                        key={z.id}
                                        onClick={() => { setSelectedZoomId(z.id); setRailTab('zoom'); }}
                                        style={{ left: z.start * zoom, width: Math.max(24, z.duration * zoom) }}
                                        className={`absolute top-1.5 bottom-1.5 rounded-lg px-2.5 flex items-center gap-1.5 cursor-pointer border text-[11px] font-medium ${
                                            selectedZoomId === z.id ? 'border-indigo-400 bg-indigo-500/30 text-white' : 'border-indigo-500/35 bg-indigo-500/15 text-indigo-200'
                                        }`}
                                    >
                                        <ZoomIn size={11} />
                                        <span>{z.scale}×</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Drop/Add Lane */}
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="h-11 m-2 rounded-xl border border-dashed border-white/10 hover:border-indigo-500/45 hover:bg-white/[0.02] flex items-center justify-center gap-2 text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer transition-colors"
                        >
                            <Plus size={14} />
                            <span>Drop files here or click to add media</span>
                        </div>

                        {/* Indigo Playhead */}
                        <div
                            className="absolute top-0 bottom-0 w-[1.5px] bg-indigo-400 z-30 pointer-events-none"
                            style={{ left: currentTime * zoom }}
                        >
                            <div className="w-3 h-3.5 bg-indigo-400 -translate-x-1/2 rounded-b-sm" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Right-Click Context Menu */}
            {contextMenu && (
                <div
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                    className="fixed z-50 w-44 rounded-xl bg-[#18181c] border border-white/10 shadow-2xl p-1.5 text-xs"
                >
                    <button type="button" onClick={() => splitClip(contextMenu.clipId)} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-200">Split</button>
                    <button type="button" onClick={() => duplicateClip(contextMenu.clipId)} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-200">Duplicate</button>
                    <button type="button" onClick={() => toggleMuteClip(contextMenu.clipId)} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-200">Mute / Unmute</button>
                    <button type="button" onClick={() => deleteClip(contextMenu.clipId, true)} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-red-500/15 text-red-400">Ripple Delete</button>
                    <button type="button" onClick={() => deleteClip(contextMenu.clipId, false)} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-300">Delete (Leave Gap)</button>
                </div>
            )}

            {/* Rendering & Export Result Overlays */}
            {rendering && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                    <Loader2 size={32} className="animate-spin text-indigo-400" />
                    <p className="text-sm font-semibold text-white">Exporting {exportFormat.toUpperCase()} ({exportRes})…</p>
                </div>
            )}

            {resultUrl && (
                <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-6">
                    <div className="w-full max-w-lg rounded-2xl bg-[#16161a] border border-white/10 p-6 space-y-4 text-center">
                        <CheckCircle2 size={32} className="mx-auto text-emerald-400" />
                        <h3 className="text-lg font-bold text-white">Export Ready</h3>
                        {exportFormat !== 'mp3' && <video src={resultUrl} controls className="w-full rounded-xl bg-black max-h-64" />}
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setResultUrl(null)} className="flex-1 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs font-semibold text-zinc-300">Continue Editing</button>
                            <a href={resultUrl} download={`${projectTitle || 'video'}.${exportFormat}`} className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5">
                                <Download size={14} /> Download
                            </a>
                        </div>
                    </div>
                </div>
            )}

            <input
                ref={subFileRef}
                type="file"
                accept=".srt,.vtt,text/plain"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) f.text().then((raw) => setSubtitles(parseSrtOrVtt(raw)));
                    e.target.value = '';
                }}
            />

            <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="video/*,audio/*"
                className="hidden"
                onChange={(e) => { addMediaFiles(e.target.files); e.target.value = ''; }}
            />
        </div>
    );
};
