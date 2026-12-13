import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import {
    FileCode2, Copy, Check, Trash2, Download, Eye, EyeOff,
    AlertTriangle, Code2, Maximize2, RefreshCw, Image as ImageIcon
} from 'lucide-react';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#6366f1;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#8b5cf6;stop-opacity:1" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="45" fill="url(#grad)" />
  <text x="50" y="55" font-family="sans-serif" font-size="12" font-weight="bold"
    fill="white" text-anchor="middle">SVG</text>
</svg>`;

export const SvgConverter: React.FC = () => {
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [showPreview, setShowPreview] = useState(true);
    const [previewBg, setPreviewBg] = useState<'dark' | 'light' | 'transparent'>('dark');
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const previewRef = useRef<HTMLDivElement>(null);

    // Raster export state
    const [rasterFormat, setRasterFormat] = useState<'png' | 'jpeg'>('png');
    const [rasterWidth, setRasterWidth] = useState('512');
    const [rasterScale, setRasterScale] = useState(1);
    const [isRasterizing, setIsRasterizing] = useState(false);
    const [rasterError, setRasterError] = useState<string | null>(null);

    useEffect(() => {
        if (code) {
            const blob = new Blob([code], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(blob);
            setPreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        }
    }, [code]);

    // Validate SVG on code change
    useEffect(() => {
        if (!code.trim()) {
            setError(null);
            return;
        }
        try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(code, 'image/svg+xml');
            const parserError = doc.querySelector('parsererror');
            if (parserError) {
                setError('Invalid SVG: ' + (parserError.textContent?.split('\n')[0] ?? 'Parse error'));
            } else if (doc.documentElement.tagName.toLowerCase() !== 'svg') {
                setError('Invalid SVG: root element must be <svg>');
            } else {
                setError(null);
            }
        } catch {
            setError('Failed to parse SVG');
        }
    }, [code]);

    const handleCopy = () => {
        navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        if (!code.trim() || error) return;
        const blob = new Blob([code], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'output.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    // --- Raster export (SVG → PNG / JPG) ---
    const handleRasterExport = () => {
        if (!code.trim() || error) {
            setRasterError('Fix the SVG errors before exporting.');
            return;
        }
        const outWidth = parseInt(rasterWidth, 10) * rasterScale;
        if (!outWidth || outWidth < 1 || outWidth > 8192) {
            setRasterError('Enter an output width between 1 and 8192 px.');
            return;
        }
        setIsRasterizing(true);
        setRasterError(null);

        const blob = new Blob([code], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const img = new Image();

        img.onload = () => {
            try {
                const inW = img.naturalWidth || img.width || outWidth;
                const inH = img.naturalHeight || img.height || outWidth;
                const ratio = inH / inW;
                const outH = Math.max(1, Math.round(outWidth * ratio));

                const canvas = document.createElement('canvas');
                canvas.width = outWidth;
                canvas.height = outH;
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('Canvas not supported in this browser.');

                if (rasterFormat === 'jpeg') {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, outWidth, outH);
                }
                ctx.drawImage(img, 0, 0, outWidth, outH);

                canvas.toBlob(outBlob => {
                    URL.revokeObjectURL(url);
                    if (!outBlob) {
                        setRasterError('Rasterization failed — try a smaller width.');
                        setIsRasterizing(false);
                        return;
                    }
                    const outUrl = URL.createObjectURL(outBlob);
                    const a = document.createElement('a');
                    a.href = outUrl;
                    a.download = `output-${outWidth}x${outH}.${rasterFormat}`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(outUrl);
                    setRasterError(null);
                    setIsRasterizing(false);
                }, rasterFormat === 'png' ? 'image/png' : 'image/jpeg', rasterFormat === 'jpeg' ? 0.92 : undefined);
            } catch (e) {
                URL.revokeObjectURL(url);
                setRasterError(e instanceof Error ? e.message : 'Rasterization failed.');
                setIsRasterizing(false);
            }
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            setRasterError('Could not render this SVG into an image.');
            setIsRasterizing(false);
        };
        img.src = url;
    };

    const handleLoadSample = () => {
        setCode(SAMPLE_SVG);
    };

    const bgClasses: Record<typeof previewBg, string> = {
        dark: 'bg-zinc-950',
        light: 'bg-white',
        transparent: 'bg-transparent checkerboard',
    };

    const isValid = code.trim() && !error;

    return (
        <div className="max-w-7xl mx-auto min-h-[calc(100dvh-140px)] lg:h-[calc(100dvh-140px)] flex flex-col animate-slide-up">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                        <FileCode2 size={24} aria-hidden="true" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-white font-unbounded">SVG Code Studio</h2>
                        <p className="text-xs text-zinc-400">Paste SVG markup, preview and export as .svg, PNG or JPG</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Preview Background Toggle */}
                    <SegmentedControl<'dark' | 'light' | 'transparent'>
                        ariaLabel="Preview background"
                        value={previewBg}
                        onChange={setPreviewBg}
                        options={[
                            { id: 'dark', label: 'Dark' },
                            { id: 'light', label: 'Light' },
                            { id: 'transparent', label: 'Grid' },
                        ]}
                    />

                    <Button variant="secondary" onClick={handleLoadSample} size="sm" aria-label="Load sample SVG">
                        <RefreshCw size={14} className="md:mr-2" aria-hidden="true" />
                        <span className="hidden md:inline">Sample</span>
                    </Button>
                    <Button variant="secondary" onClick={() => setCode('')} size="sm" disabled={!code} aria-label="Clear SVG code">
                        <Trash2 size={14} className="md:mr-2" aria-hidden="true" />
                        <span className="hidden md:inline">Clear</span>
                    </Button>
                    <Button variant="secondary" onClick={handleCopy} size="sm" disabled={!code} aria-label="Copy SVG code">
                        {copied ? <Check size={14} className="md:mr-2 text-emerald-400" aria-hidden="true" /> : <Copy size={14} className="md:mr-2" aria-hidden="true" />}
                        <span className="hidden md:inline">{copied ? 'Copied!' : 'Copy'}</span>
                    </Button>
                    <Button
                        onClick={handleDownload}
                        size="sm"
                        disabled={!isValid}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white border-none disabled:opacity-40"
                    >
                        <Download size={14} className="mr-2" aria-hidden="true" /> Download SVG
                    </Button>
                </div>
            </div>

            {/* Main Editor + Preview */}
            <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0">
                {/* Code Editor */}
                <div className="flex-1 min-h-[260px] flex flex-col bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden shadow-xl">
                    <div className="bg-zinc-900/80 border-b border-white/[0.08] px-4 py-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Code2 size={14} className="text-zinc-500" aria-hidden="true" />
                            <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">SVG Code</span>
                        </div>
                        <div className="flex items-center gap-3">
                            {code && (
                                <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                                    {code.length.toLocaleString()} chars
                                </span>
                            )}
                            {error && (
                                <span className="flex items-center gap-1 text-[10px] text-red-400 font-mono">
                                    <AlertTriangle size={10} aria-hidden="true" /> Invalid SVG
                                </span>
                            )}
                            {isValid && (
                                <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                                    <Check size={10} aria-hidden="true" /> Valid SVG
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 relative min-h-0">
                        <textarea
                            aria-label="SVG markup editor"
                            className="w-full h-full bg-zinc-950 p-5 font-mono text-sm text-zinc-300 resize-none outline-none leading-relaxed custom-scrollbar focus-visible:bg-black focus-visible:ring-2 focus-visible:ring-indigo-500/60 transition-colors"
                            placeholder={`Paste your SVG code here...\n\nExample:\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n  <circle cx="50" cy="50" r="40" fill="#6366f1" />\n</svg>`}
                            value={code}
                            onChange={e => setCode(e.target.value)}
                            spellCheck={false}
                        />

                        {/* Error Overlay */}
                        {error && code && (
                            <div className="absolute bottom-4 left-4 right-4 bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl backdrop-blur-md text-xs font-mono flex items-start gap-2 shadow-2xl animate-fade-in">
                                <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                                <span className="break-words">{error}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Preview Panel */}
                <div className="flex-1 min-h-[260px] flex flex-col bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden shadow-xl">
                    <div className="bg-zinc-900/80 border-b border-white/[0.08] px-4 py-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Eye size={14} className="text-zinc-500" aria-hidden="true" />
                            <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">Live Preview</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowPreview(v => !v)}
                            className="text-xs flex items-center gap-1.5 text-zinc-400 hover:text-zinc-200 transition-colors rounded-lg px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                        >
                            {showPreview ? <EyeOff size={12} aria-hidden="true" /> : <Eye size={12} aria-hidden="true" />}
                            {showPreview ? 'Hide' : 'Show'}
                        </button>
                    </div>

                    <div
                        ref={previewRef}
                        className={`flex-1 flex items-center justify-center p-6 transition-colors duration-300 min-h-0 ${
                            previewBg === 'transparent'
                                ? 'bg-[length:16px_16px] bg-[position:0_0,8px_8px]'
                                : bgClasses[previewBg]
                        }`}
                        style={
                            previewBg === 'transparent'
                                ? {
                                    backgroundImage:
                                        'linear-gradient(45deg,#3f3f46 25%,transparent 25%),' +
                                        'linear-gradient(-45deg,#3f3f46 25%,transparent 25%),' +
                                        'linear-gradient(45deg,transparent 75%,#3f3f46 75%),' +
                                        'linear-gradient(-45deg,transparent 75%,#3f3f46 75%)',
                                    backgroundSize: '16px 16px',
                                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                                }
                                : undefined
                        }
                    >
                        {showPreview ? (
                            isValid ? (
                                <img src={previewUrl || ''} className="max-w-full max-h-full object-contain" alt="SVG Preview" />
                            ) : (
                                <div className="text-center space-y-3">
                                    <FileCode2 size={48} className="text-zinc-700 mx-auto" aria-hidden="true" />
                                    <p className="text-zinc-500 text-sm">
                                        {code.trim()
                                            ? 'Fix the SVG errors to see a preview'
                                            : 'Paste SVG code to see a live preview'}
                                    </p>
                                </div>
                            )
                        ) : (
                            <div className="text-center space-y-3">
                                <EyeOff size={48} className="text-zinc-700 mx-auto" aria-hidden="true" />
                                <p className="text-zinc-500 text-sm">Preview hidden</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Raster Export Strip */}
            <div className="flex-none mt-4 bg-zinc-900 rounded-2xl border border-white/[0.08] p-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 shrink-0">
                    <ImageIcon size={14} className="text-indigo-400" aria-hidden="true" />
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Raster Export</span>
                </div>

                {/* Format toggle */}
                <SegmentedControl<'png' | 'jpeg'>
                    ariaLabel="Raster export format"
                    value={rasterFormat}
                    onChange={setRasterFormat}
                    options={[
                        { id: 'png', label: 'PNG' },
                        { id: 'jpeg', label: 'JPEG' },
                    ]}
                />

                {/* Width input */}
                <div className="flex items-center gap-2">
                    <label htmlFor="svg-raster-width" className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Width</label>
                    <input
                        id="svg-raster-width"
                        type="number"
                        min={1}
                        max={8192}
                        value={rasterWidth}
                        onChange={e => setRasterWidth(e.target.value)}
                        className="w-24 bg-zinc-950 border border-white/[0.08] rounded-lg px-3 py-1.5 text-xs font-mono tabular-nums text-zinc-200 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    />
                    <span className="text-[10px] font-mono text-zinc-500">px</span>
                </div>

                {/* Scale presets */}
                <SegmentedControl
                    ariaLabel="Raster export scale"
                    value={String(rasterScale)}
                    onChange={(val) => setRasterScale(parseFloat(val))}
                    options={[
                        { id: '0.5', label: '0.5×' },
                        { id: '1', label: '1×' },
                        { id: '2', label: '2×' },
                        { id: '4', label: '4×' },
                    ]}
                />

                <div className="md:ml-auto flex items-center gap-3">
                    <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                        out: {Math.max(1, (parseInt(rasterWidth, 10) || 0) * rasterScale)}px · {rasterFormat === 'jpeg' ? 'white bg' : 'transparent'}
                    </span>
                    <Button
                        onClick={handleRasterExport}
                        size="sm"
                        disabled={!isValid || isRasterizing}
                        className="bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30"
                    >
                        <ImageIcon size={14} className="mr-2" aria-hidden="true" />
                        {isRasterizing ? 'Exporting…' : `Download ${rasterFormat.toUpperCase()}`}
                    </Button>
                </div>
            </div>

            {rasterError && (
                <div className="flex-none mt-2 bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-2.5 rounded-xl text-xs font-mono flex items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                    <span className="break-words">{rasterError}</span>
                </div>
            )}

            {/* Feature Highlights */}
            <div className="flex-none max-w-full w-full grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                {[
                    { icon: Eye, label: 'Live Preview', desc: 'Instant rendering' },
                    { icon: AlertTriangle, label: 'Validation', desc: 'Real-time error check' },
                    { icon: Download, label: 'SVG Export', desc: 'Clean .svg file' },
                    { icon: ImageIcon, label: 'PNG / JPG', desc: 'Custom width & scale' },
                ].map((feat, i) => (
                    <div
                        key={i}
                        className="flex flex-col items-center text-center space-y-2 p-4 rounded-xl bg-zinc-900/30 border border-white/[0.06] backdrop-blur-sm hover:bg-zinc-900/50 transition-colors cursor-default group"
                    >
                        <div className="p-2 bg-indigo-500/10 rounded-full text-indigo-400 group-hover:scale-110 group-hover:bg-indigo-500/20 transition-all">
                            <feat.icon size={18} aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-zinc-200">{feat.label}</h3>
                            <p className="text-[10px] text-zinc-500 uppercase tracking-wide font-bold mt-1 group-hover:text-zinc-400 transition-colors">
                                {feat.desc}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
