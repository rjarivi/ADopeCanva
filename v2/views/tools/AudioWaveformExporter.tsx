import React, { useState, useRef, useCallback, useMemo } from 'react';
import { ToolShell } from '../../components/ToolShell';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import { useToolFile } from '../../hooks/useToolFile';
import {
    AudioWaveform, Download, BarChart3, Palette, Ruler,
    Image as ImageIcon, RefreshCcw, Loader2, Zap, Copy, Check,
    Shuffle, Play, Pause,
} from 'lucide-react';
import { useObjectUrlState } from '../../hooks/useObjectUrl';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SectionLabel, SliderControl } from '../../components/EditorControls';

type WaveStyle = 'bars' | 'sharp' | 'smooth' | 'dotted' | 'circular' | 'bubbles' | 'stacked' | 'radiating';
type ColorMode = 'solid' | 'gradient-h' | 'gradient-v' | 'gradient-r' | 'image';
type FillMode = 'fill' | 'stroke' | 'both';
type SideTab = 'style' | 'size' | 'color';

const STYLES: { id: WaveStyle; label: string }[] = [
    { id: 'bars',      label: 'Bars'     },
    { id: 'dotted',    label: 'Dotted'   },
    { id: 'stacked',   label: 'Stacked'  },
    { id: 'sharp',     label: 'Sharp'    },
    { id: 'smooth',    label: 'Smooth'   },
    { id: 'circular',  label: 'Circular' },
    { id: 'bubbles',   label: 'Bubbles'  },
    { id: 'radiating', label: 'Radiate'  },
];

const PRESETS = [
    { c1: '#6366f1', c2: '#ec4899' },
    { c1: '#06b6d4', c2: '#3b82f6' },
    { c1: '#f59e0b', c2: '#ef4444' },
    { c1: '#10b981', c2: '#14b8a6' },
    { c1: '#ffffff', c2: '#71717a' },
    { c1: '#f43f5e', c2: '#8b5cf6' },
    { c1: '#fbbf24', c2: '#84cc16' },
    { c1: '#e879f9', c2: '#22d3ee' },
];

const VIBRANT = ['#6366f1','#ec4899','#06b6d4','#10b981','#f59e0b','#ef4444','#8b5cf6','#f43f5e','#14b8a6','#3b82f6','#a855f7','#22c55e','#f97316','#0ea5e9'];
const rndColor = () => VIBRANT[Math.floor(Math.random() * VIBRANT.length)];

// ── UI helpers ──────────────────────────────────────────────────────────────

function formatTime(s: number) {
    if (!s || isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
}

function ColorInput({ id, label, value, onChange }: { id: string; label?: string; value: string; onChange: (v: string) => void }) {
    return (
        <div>
            {label && <label htmlFor={id} className="text-[11px] text-zinc-400 font-medium block mb-1.5">{label}</label>}
            <div className="flex items-center gap-2">
                <input
                    type="color"
                    aria-label={label ? `${label} picker` : 'Color picker'}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    className="w-8 h-8 rounded-lg cursor-pointer border border-white/10 p-0 bg-transparent shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
                <input
                    id={id}
                    type="text"
                    aria-label={label || 'Hex color value'}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    className="flex-1 min-w-0 bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                />
                <button
                    type="button"
                    aria-label={label ? `Random ${label}` : 'Random color'}
                    onClick={() => onChange(rndColor())}
                    title="Random color"
                    className="p-2 rounded-lg bg-zinc-900 border border-white/10 text-zinc-400 hover:text-indigo-400 hover:border-indigo-500/40 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                >
                    <Shuffle size={12} aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}

// ── SVG path helpers ────────────────────────────────────────────────────────

function smoothPath(pts: [number, number][], smoothing = 0.18): string {
    if (pts.length < 2) return '';
    let d = `M ${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = i > 0 ? pts[i - 1] : pts[0];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = i < pts.length - 2 ? pts[i + 2] : p2;
        
        const cp1x = p1[0] + (p2[0] - p0[0]) * smoothing;
        const cp1y = p1[1] + (p2[1] - p0[1]) * smoothing;
        
        const cp2x = p2[0] - (p3[0] - p1[0]) * smoothing;
        const cp2y = p2[1] - (p3[1] - p1[1]) * smoothing;
        
        d += ` C ${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
    }
    return d;
}

function circularPath(pts: [number, number][]): string {
    const n = pts.length;
    if (n < 3) return '';
    const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0]+b[0])/2, (a[1]+b[1])/2];
    const m0 = mid(pts[n-1], pts[0]);
    let d = `M ${m0[0].toFixed(2)},${m0[1].toFixed(2)}`;
    for (let i = 0; i < n; i++) {
        const m1 = mid(pts[i], pts[(i+1) % n]);
        d += ` Q ${pts[i][0].toFixed(2)},${pts[i][1].toFixed(2)} ${m1[0].toFixed(2)},${m1[1].toFixed(2)}`;
    }
    return d + ' Z';
}

// ── Main component ──────────────────────────────────────────────────────────

export const AudioWaveformExporter: React.FC = () => {

    // Core state
    const { file, select, clear } = useToolFile();
    const [waveData, setWaveData] = useState<number[]>([]);
    const [rawAudioData, setRawAudioData] = useState<Float32Array | null>(null);
    const [isDecoding, setIsDecoding] = useState(false);
    const [error, setError]       = useState('');
    const [copied, setCopied]     = useState(false);
    const [activeTab, setActiveTab] = useState<SideTab>('style');

    // Playback state
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [audioUrl, setAudioUrl] = useObjectUrlState();
    const audioRef = useRef<HTMLAudioElement>(null);

    // Style
    const [waveStyle, setWaveStyle]         = useState<WaveStyle>('bars');
    const [mirror, setMirror]               = useState(true);
    const [invertWave, setInvertWave]       = useState(false);
    const [showCenterLine, setShowCenterLine] = useState(false);
    const [centerLineColor, setCenterLineColor] = useState('#ffffff');

    // Size
    const [svgWidth, setSvgWidth]   = useState(800);
    const [svgHeight, setSvgHeight] = useState(200);
    const [samples, setSamples]     = useState(120);
    const [amplitude, setAmplitude] = useState(0.9);
    const [panY, setPanY]           = useState(0);   // -40 to +40 % of H

    // Bar/line options
    const [barWidthPct, setBarWidthPct] = useState(60);
    const [rounded, setRounded]         = useState(true);
    const [strokeWidth, setStrokeWidth] = useState(2);
    const [fillMode, setFillMode]       = useState<FillMode>('fill');

    // Color
    const [colorMode, setColorMode]     = useState<ColorMode>('gradient-h');
    const [color1, setColor1]           = useState('#6366f1');
    const [color2, setColor2]           = useState('#ec4899');
    const [bgTransparent, setBgTransparent] = useState(true);
    const [bgColor, setBgColor]         = useState('#09090b');
    const [maskImageSrc, setMaskImageSrc] = useState<string | null>(null);
    const maskInputRef = useRef<HTMLInputElement>(null);

    // Export
    const [pngScale, setPngScale] = useState(1);
    const [isRasterizing, setIsRasterizing] = useState(false);
    const [exportError, setExportError] = useState('');

    const samplesRef = useRef(samples);
    samplesRef.current = samples;

    // ── Audio decode ──────────────────────────────────────────────────────────
    const computeWaveData = useCallback((ch: Float32Array, sampleCount: number) => {
        const chunk = Math.floor(ch.length / sampleCount);
        const peaks = new Float32Array(sampleCount);
        let max = 0.001;
        for (let i = 0; i < sampleCount; i++) {
            const start = i * chunk; 
            let peak = 0;
            const end = start + chunk > ch.length ? ch.length : start + chunk;
            for (let j = start; j < end; j++) {
                const val = ch[j];
                const abs = val < 0 ? -val : val; 
                if (abs > peak) peak = abs;
            }
            peaks[i] = peak;
            if (peak > max) max = peak;
        }
        const finalData = new Array(sampleCount);
        for (let i = 0; i < sampleCount; i++) finalData[i] = peaks[i] / max;
        setWaveData(finalData);
    }, []);

    const decodeAudio = useCallback(async (fileData: FileData, sampleCount = samplesRef.current) => {
        setIsDecoding(true); setError(''); setWaveData([]); setRawAudioData(null);
        let ctx: AudioContext | null = null;
        try {
            ctx = new AudioContext();
            const buf = await fileData.file.arrayBuffer();
            const audio = await ctx.decodeAudioData(buf);
            const ch = audio.getChannelData(0);
            setRawAudioData(ch);
            computeWaveData(ch, sampleCount);
        } catch { setError('Could not decode audio. Try MP3, WAV, OGG, or FLAC.'); }
        finally { 
            if (ctx && ctx.state !== 'closed') await ctx.close();
            setIsDecoding(false); 
        }
    }, [computeWaveData]);

    React.useEffect(() => {
        if (rawAudioData) {
            computeWaveData(rawAudioData, samples);
        }
    }, [samples, rawAudioData, computeWaveData]);

    const handleFile  = useCallback((fd: FileData | FileData[]) => {
        const selected = Array.isArray(fd) ? fd[0] : fd;
        if (!selected) return;
        select(selected); decodeAudio(selected);
        const url = URL.createObjectURL(selected.file);
        setAudioUrl(url);
    }, [decodeAudio, select]);
    const reset       = useCallback(() => {
        clear(); setWaveData([]); setRawAudioData(null); setError('');
        setAudioUrl(null); // useObjectUrlState revokes the previous URL
        setIsPlaying(false);
        setCurrentTime(0);
        setExportError('');
    }, []);

    // ── SVG generation ────────────────────────────────────────────────────────
    const svgString = useMemo(() => {
        if (waveData.length === 0) return '';
        const W = svgWidth, H = svgHeight;
        const cy = H / 2 + (panY / 100) * H;
        const data = invertWave ? waveData.map(v => 1 - v) : waveData;
        const n = data.length;
        const gradId = 'wg', clipId = 'wc', patId = 'wp';

        let defsInner = '';
        if (colorMode === 'gradient-h') {
            defsInner += `<linearGradient id="${gradId}" x1="0" y1="0" x2="${W}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${color1}"/><stop offset="100%" stop-color="${color2}"/></linearGradient>`;
        } else if (colorMode === 'gradient-v') {
            defsInner += `<linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="${H}" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${color1}"/><stop offset="100%" stop-color="${color2}"/></linearGradient>`;
        } else if (colorMode === 'gradient-r') {
            defsInner += `<radialGradient id="${gradId}" cx="${W/2}" cy="${H/2}" r="${Math.max(W,H)/2}" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${color1}"/><stop offset="100%" stop-color="${color2}"/></radialGradient>`;
        } else if (colorMode === 'image' && maskImageSrc) {
            defsInner += `<pattern id="${patId}" x="0" y="0" width="${W}" height="${H}" patternUnits="userSpaceOnUse"><image href="${maskImageSrc}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/></pattern>`;
        }
        const fillVal = colorMode === 'solid' ? color1
            : colorMode === 'image' && maskImageSrc ? `url(#${patId})`
            : `url(#${gradId})`;

        const bgEl = bgTransparent ? '' : `<rect x="0" y="0" width="${W}" height="${H}" fill="${bgColor}"/>`;
        const clEl = showCenterLine
            ? `<line x1="0" y1="${cy.toFixed(1)}" x2="${W}" y2="${cy.toFixed(1)}" stroke="${centerLineColor}" stroke-width="1" stroke-dasharray="4 4" opacity="0.4"/>`
            : '';

        let waveEl = '';

        // ── BARS ─────────────────────────────────────────────────────────────────
        if (waveStyle === 'bars') {
            const slotW = W / n;
            const bW = Math.max(1, slotW * (barWidthPct / 100));
            const rx = rounded ? Math.min(bW / 2, 4) : 0;
            let clips = '';
            data.forEach((v, i) => {
                const pH = v * amplitude * (mirror ? cy : H - cy) * 0.97;
                const x  = i * slotW + (slotW - bW) / 2;
                const y  = mirror ? cy - pH : H - pH;
                const bH = Math.max(1, mirror ? pH * 2 : pH);
                clips += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bW.toFixed(1)}" height="${bH.toFixed(1)}" rx="${rx.toFixed(1)}"/>`;
            });
            defsInner += `<clipPath id="${clipId}">${clips}</clipPath>`;
            waveEl = `<rect x="0" y="0" width="${W}" height="${H}" fill="${fillVal}" clip-path="url(#${clipId})"/>`;
        }

        // ── DOTTED ───────────────────────────────────────────────────────────────
        else if (waveStyle === 'dotted') {
            const slotW   = W / n;
            const dotR    = Math.max(1.5, slotW * (barWidthPct / 200));
            const spacing = dotR * 2 + Math.max(1, dotR * 0.6);
            const maxDots = Math.max(1, Math.floor((cy * 0.95) / spacing));
            let clips = '';
            data.forEach((v, i) => {
                const x = i * slotW + slotW / 2;
                const numDots = Math.max(1, Math.round(v * amplitude * maxDots));
                for (let j = 0; j < numDots; j++) {
                    const yT = cy - spacing * j - dotR;
                    clips += `<circle cx="${x.toFixed(1)}" cy="${yT.toFixed(1)}" r="${dotR.toFixed(1)}"/>`;
                    if (mirror) clips += `<circle cx="${x.toFixed(1)}" cy="${(2*cy - yT).toFixed(1)}" r="${dotR.toFixed(1)}"/>`;
                }
            });
            defsInner += `<clipPath id="${clipId}">${clips}</clipPath>`;
            waveEl = `<rect x="0" y="0" width="${W}" height="${H}" fill="${fillVal}" clip-path="url(#${clipId})"/>`;
        }

        // ── STACKED ──────────────────────────────────────────────────────────────
        else if (waveStyle === 'stacked') {
            const slotW = W / n;
            const bW = Math.max(1, slotW * (barWidthPct / 100));
            const rx = rounded ? Math.min(bW / 2, 4) : 0;
            const layers = [
                { scale: 1.0, opacity: 0.18 },
                { scale: 0.68, opacity: 0.42 },
                { scale: 0.38, opacity: 1.0 },
            ];
            layers.forEach(({ scale, opacity }, li) => {
                const cid = `${clipId}${li}`;
                let clips = '';
                data.forEach((v, i) => {
                    const pH = v * amplitude * scale * (mirror ? cy : H - cy) * 0.97;
                    const x  = i * slotW + (slotW - bW) / 2;
                    const y  = mirror ? cy - pH : H - pH;
                    const bH = Math.max(1, mirror ? pH * 2 : pH);
                    clips += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bW.toFixed(1)}" height="${bH.toFixed(1)}" rx="${rx.toFixed(1)}"/>`;
                });
                defsInner += `<clipPath id="${cid}">${clips}</clipPath>`;
                waveEl   += `<rect x="0" y="0" width="${W}" height="${H}" fill="${fillVal}" opacity="${opacity}" clip-path="url(#${cid})"/>`;
            });
        }

        // ── SHARP ────────────────────────────────────────────────────────────────
        else if (waveStyle === 'sharp') {
            const pts: [number, number][] = data.map((v, i) => [
                n === 1 ? W/2 : (i/(n-1)) * W,
                cy - v * amplitude * cy * 0.97,
            ]);
            const topLine = pts.map(([x, y], i) => `${i===0?'M':'L'} ${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
            let pathD: string;
            if (mirror) {
                const botLine = [...pts].reverse().map(([x, y]) => `L ${x.toFixed(2)},${(2*cy-y).toFixed(2)}`).join(' ');
                pathD = `${topLine} ${botLine} Z`;
            } else {
                pathD = `${topLine} L ${W},${H} L 0,${H} Z`;
            }
            const fa = fillMode !== 'stroke' ? `fill="${fillVal}"` : 'fill="none"';
            const sa = fillMode !== 'fill' ? `stroke="${fillVal}" stroke-width="${strokeWidth}" stroke-linejoin="round"` : 'stroke="none"';
            waveEl = `<path d="${pathD}" ${fa} ${sa}/>`;
        }

        // ── SMOOTH ───────────────────────────────────────────────────────────────
        else if (waveStyle === 'smooth') {
            const pts: [number, number][] = data.map((v, i) => [
                n === 1 ? W/2 : (i/(n-1)) * W,
                cy - v * amplitude * cy * 0.97,
            ]);
            const topPath = smoothPath(pts);
            let pathD: string;
            if (mirror) {
                const botPts: [number, number][] = [...pts].reverse().map(([x, y]) => [x, 2*cy-y]);
                pathD = `${topPath} L ${pts[pts.length-1][0].toFixed(2)},${cy.toFixed(2)} ${smoothPath(botPts).replace(/^M/, 'L')} Z`;
            } else {
                pathD = `${topPath} L ${W},${H} L 0,${H} Z`;
            }
            const fa = fillMode !== 'stroke' ? `fill="${fillVal}"` : 'fill="none"';
            const sa = fillMode !== 'fill' ? `stroke="${fillVal}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round"` : 'stroke="none"';
            waveEl = `<path d="${pathD}" ${fa} ${sa}/>`;
        }

        // ── CIRCULAR ─────────────────────────────────────────────────────────────
        else if (waveStyle === 'circular') {
            const cx2 = W / 2, cy2 = H / 2;
            const baseR   = Math.min(W, H) * 0.28;
            const maxSpike = Math.min(W, H) * 0.22 * amplitude;
            const outer: [number, number][] = data.map((v, i) => {
                const a = (i / n) * 2 * Math.PI - Math.PI / 2;
                const r = baseR + v * maxSpike;
                return [cx2 + Math.cos(a) * r, cy2 + Math.sin(a) * r];
            });
            let clipPath: string;
            if (mirror) {
                const inner: [number, number][] = data.map((v, i) => {
                    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
                    const r = Math.max(10, baseR * 0.55 - v * maxSpike * 0.45);
                    return [cx2 + Math.cos(a) * r, cy2 + Math.sin(a) * r];
                });
                clipPath = `<path d="${circularPath(outer)} ${circularPath(inner)}" fill-rule="evenodd"/>`;
            } else {
                clipPath = `<path d="${circularPath(outer)}"/>`;
            }
            defsInner += `<clipPath id="${clipId}">${clipPath}</clipPath>`;
            waveEl = `<rect x="0" y="0" width="${W}" height="${H}" fill="${fillVal}" clip-path="url(#${clipId})"/>`;
        }

        // ── BUBBLES ──────────────────────────────────────────────────────────────
        else if (waveStyle === 'bubbles') {
            const slotW = W / n;
            const maxR  = Math.min(slotW * 1.2, cy * amplitude * 0.9);
            let clips = '';
            data.forEach((v, i) => {
                const x  = i * slotW + slotW / 2;
                const r  = Math.max(2, v * maxR);
                const yT = cy - r * 0.6;
                clips += `<circle cx="${x.toFixed(1)}" cy="${yT.toFixed(1)}" r="${r.toFixed(1)}"/>`;
                if (mirror) clips += `<circle cx="${x.toFixed(1)}" cy="${(2*cy-yT).toFixed(1)}" r="${r.toFixed(1)}"/>`;
            });
            defsInner += `<clipPath id="${clipId}">${clips}</clipPath>`;
            waveEl = `<rect x="0" y="0" width="${W}" height="${H}" fill="${fillVal}" clip-path="url(#${clipId})"/>`;
        }

        // ── RADIATING ────────────────────────────────────────────────────────────
        else if (waveStyle === 'radiating') {
            const slotW = W / n;
            const maxR  = Math.min(slotW * 3, cy * 0.92) * amplitude;
            let clips = '';
            data.forEach((v, i) => {
                const x = i * slotW + slotW / 2;
                const r = Math.max(2, v * maxR);
                clips += `<circle cx="${x.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"/>`;
            });
            defsInner += `<clipPath id="${clipId}">${clips}</clipPath>`;
            waveEl = `<rect x="0" y="0" width="${W}" height="${H}" fill="${fillVal}" clip-path="url(#${clipId})"/>`;
        }

        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defsInner}</defs>${bgEl}${waveEl}${clEl}</svg>`;
    }, [waveData, svgWidth, svgHeight, waveStyle, mirror, invertWave, amplitude, panY,
        barWidthPct, rounded, strokeWidth, fillMode, colorMode, color1, color2,
        bgTransparent, bgColor, maskImageSrc, showCenterLine, centerLineColor]);

    const handleDownload = useCallback(() => {
        if (!svgString) return;
        const blob = new Blob([svgString], { type: 'image/svg+xml' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href = url;
        a.download = `waveform-${waveStyle}.svg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, [svgString, waveStyle]);

    const handleCopy = useCallback(async () => {
        if (!svgString) return;
        await navigator.clipboard.writeText(svgString);
        setCopied(true); setTimeout(() => setCopied(false), 2000);
    }, [svgString]);

    // Rasterize the generated SVG to a transparent PNG at ×pngScale resolution
    const handleDownloadPng = useCallback(async () => {
        if (!svgString) return;
        setIsRasterizing(true); setExportError('');
        try {
            const blobUrl = URL.createObjectURL(new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }));
            const img = new Image();
            await new Promise<void>((resolve, reject) => {
                img.onload = () => resolve();
                img.onerror = () => reject(new Error('Failed to rasterize SVG'));
                img.src = blobUrl;
            });
            const canvas = document.createElement('canvas');
            canvas.width = svgWidth * pngScale;
            canvas.height = svgHeight * pngScale;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas unavailable in this browser');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(blobUrl);
            const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'));
            if (!blob) throw new Error('PNG encoding failed');
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `waveform-${waveStyle}-${svgWidth * pngScale}x${svgHeight * pngScale}.png`;
            a.click();
            URL.revokeObjectURL(url);
        } catch (e) {
            setExportError((e as Error).message || 'PNG export failed');
        } finally {
            setIsRasterizing(false);
        }
    }, [svgString, svgWidth, svgHeight, pngScale, waveStyle]);

    const handleMaskImage = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]; if (!f) return;
        const reader = new FileReader();
        reader.onload = ev => setMaskImageSrc(ev.target?.result as string);
        reader.readAsDataURL(f);
    };

    // ── Pre-upload landing ────────────────────────────────────────────────────
    if (!waveData.length && !isDecoding) {
        return (
            <ToolShell
                icon={AudioWaveform}
                title="Waveform SVG"
                description="Turn any audio file into an infinitely-scalable SVG waveform."
                file={null}
                accept="audio/*"
                uploadLabel="Drop an audio file to visualize"
                uploadDescription="MP3, WAV, OGG, FLAC, M4A, AAC — processed entirely in your browser"
                error={error}
                onFileSelect={(f) => {
                    const selected = Array.isArray(f) ? f[0] : f;
                    if (selected) handleFile(selected);
                }}
                features={[
                    { icon: BarChart3, label: '8 Waveform Styles', desc: 'Bars, Circular, Stacked & more' },
                    { icon: Palette, label: 'Gradients & Image Mask', desc: 'Solid, linear, radial, photo-fill' },
                    { icon: Ruler, label: 'Any Dimensions', desc: 'Up to 4000 × 1000 px' },
                    { icon: Zap, label: 'Pure SVG Output', desc: 'Infinitely scalable vector' },
                ]}
            >
                <></>
            </ToolShell>
        );
    }

    if (isDecoding) {
        return (
            <div className="h-full flex flex-col items-center justify-center gap-4 text-zinc-400">
                <Loader2 size={32} className="animate-spin text-indigo-400" />
                <p className="text-sm">Decoding audio waveform…</p>
            </div>
        );
    }

    // ── Post-upload workspace ─────────────────────────────────────────────────

    const barStyles = ['bars', 'dotted', 'stacked'] as WaveStyle[];
    const lineStyles = ['sharp', 'smooth'] as WaveStyle[];

    const TABS = [
        { id: 'style' as SideTab, label: 'Style', icon: BarChart3 },
        { id: 'size'  as SideTab, label: 'Size',  icon: Ruler     },
        { id: 'color' as SideTab, label: 'Color', icon: Palette   },
    ];

    const COLOR_MODES: { value: ColorMode; label: string; description: string }[] = [
        { value: 'solid', label: 'Solid Color', description: 'Single uniform fill color' },
        { value: 'gradient-h', label: 'Horizontal Gradient', description: 'Left-to-right dual color blend' },
        { value: 'gradient-v', label: 'Vertical Gradient', description: 'Top-to-bottom dual color blend' },
        { value: 'gradient-r', label: 'Radial Gradient', description: 'Center-outward circular blend' },
        { value: 'image', label: 'Image Mask', description: 'Fill waveform using a custom image' },
    ];

    return (
        <ToolWorkspace maxWidth="max-w-7xl">

            {/* ── Sidebar ──────────────────────────────────────────────────────── */}
            <ToolSidebar side="left">
                <ToolSidebarHeader
                    icon={AudioWaveform}
                    title="Waveform SVG"
                    onReset={reset}
                    resetTitle="New file"
                />

                {/* Tab bar */}
                <div className="px-4 py-2.5 border-b border-white/[0.08] shrink-0">
                    <SegmentedControl<SideTab>
                        ariaLabel="Settings section"
                        value={activeTab}
                        onChange={setActiveTab}
                        className="w-full grid grid-cols-3"
                        options={TABS}
                    />
                </div>

                {/* Tab content */}
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">

                    {/* ── STYLE TAB ─────────────────────────────────────────── */}
                    {activeTab === 'style' && (
                        <div className="p-4 space-y-5 animate-fade-in">
                            {/* Style grid */}
                            <div className="space-y-2">
                                <SectionLabel className="mb-0">Waveform Style</SectionLabel>
                                <div className="grid grid-cols-2 gap-1.5">
                                    {STYLES.map(s => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            aria-pressed={waveStyle === s.id}
                                            onClick={() => setWaveStyle(s.id)}
                                            className={`py-2 px-2.5 rounded-xl text-xs font-medium border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                                                waveStyle === s.id
                                                    ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200 font-semibold'
                                                    : 'bg-zinc-900/70 border-white/[0.08] text-zinc-400 hover:text-zinc-100 hover:border-white/15'
                                            }`}
                                        >
                                            {s.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Options */}
                            <div className="space-y-2.5">
                                <SectionLabel className="mb-0">Options</SectionLabel>
                                <div className="p-3 bg-zinc-900/50 border border-white/[0.08] rounded-xl space-y-2.5">
                                    <Toggle enabled={mirror} onChange={setMirror} label="Mirror Vertically" />
                                    <Toggle enabled={invertWave} onChange={setInvertWave} label="Invert Peaks" />
                                    <Toggle enabled={showCenterLine} onChange={setShowCenterLine} label="Show Guide Line" />
                                </div>
                                {showCenterLine && (
                                    <div className="pt-1">
                                        <ColorInput id="wave-guide-color" label="Guide color" value={centerLineColor} onChange={setCenterLineColor} />
                                    </div>
                                )}
                            </div>

                            {/* Bar-type options */}
                            {barStyles.includes(waveStyle) && (
                                <div className="space-y-3 pt-3 border-t border-white/[0.08]">
                                    <SliderControl label="Bar Fill" value={barWidthPct} min={10} max={95} unit="%" onChange={setBarWidthPct} />
                                    <div className="p-3 bg-zinc-900/50 border border-white/[0.08] rounded-xl">
                                        <Toggle enabled={rounded} onChange={setRounded} label="Rounded Caps" />
                                    </div>
                                </div>
                            )}

                            {/* Line-type options */}
                            {lineStyles.includes(waveStyle) && (
                                <div className="space-y-3 pt-3 border-t border-white/[0.08]">
                                    <SliderControl label="Stroke Width" value={strokeWidth} min={1} max={12} unit="px" onChange={setStrokeWidth} />
                                    <div className="space-y-2">
                                        <SectionLabel className="mb-0">Fill Mode</SectionLabel>
                                        <SegmentedControl<FillMode>
                                            ariaLabel="Fill mode"
                                            value={fillMode}
                                            onChange={setFillMode}
                                            className="w-full grid grid-cols-3"
                                            options={[
                                                { id: 'fill', label: 'Fill' },
                                                { id: 'stroke', label: 'Stroke' },
                                                { id: 'both', label: 'Both' },
                                            ]}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── SIZE TAB ──────────────────────────────────────────── */}
                    {activeTab === 'size' && (
                        <div className="p-4 space-y-5 animate-fade-in">
                            <div className="grid grid-cols-2 gap-2.5">
                                {([
                                    { id: 'wave-svg-width', label: 'Width (px)',  v: svgWidth,  set: setSvgWidth,  min: 100, max: 4000 },
                                    { id: 'wave-svg-height', label: 'Height (px)', v: svgHeight, set: setSvgHeight, min: 40,  max: 1000 },
                                ] as const).map(({ id, label, v, set, min, max }) => (
                                    <div key={id}>
                                        <label htmlFor={id} className="text-[11px] text-zinc-400 font-medium block mb-1">{label}</label>
                                        <input
                                            id={id}
                                            type="number"
                                            value={v}
                                            onChange={e => (set as (n: number) => void)(Math.max(min, Math.min(max, Number(e.target.value))))}
                                            className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        />
                                    </div>
                                ))}
                            </div>
                            <div className="space-y-1">
                                <SliderControl label="Resolution (Samples)" value={samples} min={20} max={500} onChange={setSamples} />
                                <p className="text-[11px] text-zinc-400">Higher samples produce finer waveform detail.</p>
                            </div>
                            <SliderControl label="Amplitude" value={amplitude} min={0.1} max={2.0} step={0.05} unit="×" onChange={setAmplitude} />
                            <div className="space-y-1">
                                <SliderControl label="Vertical Pan" value={panY} min={-40} max={40} unit="%" onChange={setPanY} />
                                <p className="text-[11px] text-zinc-400">Move waveform vertically within canvas.</p>
                            </div>
                        </div>
                    )}

                    {/* ── COLOR TAB ─────────────────────────────────────────── */}
                    {activeTab === 'color' && (
                        <div className="p-4 space-y-4 animate-fade-in">
                            <div className="space-y-1.5">
                                <SectionLabel className="mb-0">Color Mode</SectionLabel>
                                <Select<ColorMode>
                                    size="sm"
                                    value={colorMode}
                                    onChange={setColorMode}
                                    options={COLOR_MODES}
                                />
                            </div>

                            {/* Color inputs */}
                            <ColorInput id="wave-color-1" label={colorMode === 'solid' ? 'Color' : 'Start color'} value={color1} onChange={setColor1} />

                            {colorMode !== 'solid' && colorMode !== 'image' && (
                                <ColorInput id="wave-color-2" label="End color" value={color2} onChange={setColor2} />
                            )}

                            {/* Presets + random both */}
                            {colorMode !== 'solid' && colorMode !== 'image' && (
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] text-zinc-400 uppercase tracking-wider font-semibold">Presets</span>
                                        <button
                                            type="button"
                                            onClick={() => { setColor1(rndColor()); setColor2(rndColor()); }}
                                            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-indigo-400 transition-colors rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <Shuffle size={11} aria-hidden="true" /> Random both
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-4 gap-1.5">
                                        {PRESETS.map((p, i) => (
                                            <button
                                                key={i}
                                                type="button"
                                                aria-label={`Apply gradient preset ${i + 1}`}
                                                onClick={() => { setColor1(p.c1); setColor2(p.c2); }}
                                                className="h-8 rounded-lg border border-white/10 hover:border-white/30 hover:scale-105 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                style={{ background: `linear-gradient(to right, ${p.c1}, ${p.c2})` }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Image mask */}
                            {colorMode === 'image' && (
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => maskInputRef.current?.click()}
                                        className="flex items-center justify-center gap-2 px-3 py-2.5 w-full rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    >
                                        <ImageIcon size={14} aria-hidden="true" /> {maskImageSrc ? 'Change mask image' : 'Add mask image'}
                                    </button>
                                    <input ref={maskInputRef} type="file" accept="image/*" aria-label="Select mask image" onChange={handleMaskImage} className="hidden" />
                                    {maskImageSrc && (
                                        <img src={maskImageSrc} alt="Mask preview" className="mt-2 w-full h-14 object-cover rounded-lg opacity-75 border border-white/10" />
                                    )}
                                </div>
                            )}

                            {/* Background */}
                            <div className="pt-3 border-t border-white/[0.08] space-y-3">
                                <Toggle enabled={bgTransparent} onChange={setBgTransparent} label="Transparent Background" />
                                {!bgTransparent && <ColorInput id="wave-bg-color" label="Background color" value={bgColor} onChange={setBgColor} />}
                            </div>
                        </div>
                    )}
                </div>
            </ToolSidebar>

            {/* ── Main preview ──────────────────────────────────────────────────── */}
            <ToolStage side="right" className="flex-col items-stretch justify-between p-0 md:p-0">
                <div
                    className={`flex-1 min-h-0 flex items-center justify-center p-6 overflow-hidden ${bgTransparent ? 'bg-checkerboard' : ''}`}
                    style={bgTransparent ? undefined : { backgroundColor: bgColor }}
                    dangerouslySetInnerHTML={{ __html: svgString }}
                />
                <div className="min-h-14 border-t border-white/[0.08] px-4 py-2 flex flex-wrap items-center gap-2.5 shrink-0 bg-zinc-950/95">
                    {audioUrl && (
                        <>
                            <audio
                                ref={audioRef}
                                src={audioUrl}
                                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                                onEnded={() => setIsPlaying(false)}
                            />
                            <button
                                type="button"
                                aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                                onClick={() => {
                                    if (!audioRef.current) return;
                                    if (isPlaying) audioRef.current.pause();
                                    else audioRef.current.play();
                                    setIsPlaying(!isPlaying);
                                }}
                                className="w-8 h-8 flex items-center justify-center rounded-full bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                {isPlaying ? <Pause size={13} fill="currentColor" aria-hidden="true" /> : <Play size={13} fill="currentColor" className="ml-0.5" aria-hidden="true" />}
                            </button>
                            <div className="text-[11px] text-zinc-300 font-mono tabular-nums text-center shrink-0">
                                {formatTime(currentTime)} / {formatTime(duration)}
                            </div>
                            <div className="h-4 w-px bg-white/10 mx-1 shrink-0" />
                        </>
                    )}
                    <span className="text-xs text-zinc-400 font-mono truncate flex-1 min-w-[80px]">{file?.file.name}</span>
                    {exportError && (
                        <span className="hidden md:inline text-[11px] text-red-400 max-w-[180px] truncate" title={exportError}>{exportError}</span>
                    )}
                    <div className="hidden md:flex items-center shrink-0">
                        <SegmentedControl<string>
                            ariaLabel="PNG export scale"
                            value={String(pngScale)}
                            onChange={(v) => setPngScale(Number(v))}
                            options={[1, 2, 4].map(s => ({ id: String(s), label: `${s}×` }))}
                        />
                    </div>
                    <Button type="button" onClick={handleCopy} variant="secondary" size="sm" className="shrink-0">
                        {copied ? <Check size={13} className="text-emerald-400" aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                        {copied ? 'Copied!' : 'Copy SVG'}
                    </Button>
                    <Button type="button" onClick={handleDownloadPng} disabled={isRasterizing} variant="secondary" size="sm" className="shrink-0">
                        <ImageIcon size={13} aria-hidden="true" />
                        {isRasterizing ? 'Rendering…' : 'PNG'}
                    </Button>
                    <Button type="button" onClick={handleDownload} variant="primary" size="sm" className="shrink-0">
                        <Download size={13} aria-hidden="true" /> Export SVG
                    </Button>
                </div>
            </ToolStage>
        </ToolWorkspace>
    );
};
