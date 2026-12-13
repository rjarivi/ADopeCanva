import React, { useState, useCallback } from 'react';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import {
    FileCode2, Copy, Check, Download, Code2, Eye, Upload,
    FileSearch, Braces, ArrowLeftRight, Maximize2, Wand2
} from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';

// ─── Compact SVG optimizer (regex-based SVGO-lite) ───────────────────────────

function optimizeSvg(source: string): string {
    let out = source;
    // Remove XML comments
    out = out.replace(/<!--[\s\S]*?-->/g, '');
    // Remove editor namespace declarations (sodipodi / inkscape)
    out = out.replace(/\s+xmlns:(?:sodipodi|inkscape|figma|sketch|Adobe)x??="[^"]*"/gi, '');
    // Figma-specific xmlns="sodipodi style" leftovers: e.g. xmlns:openxmlstandard | any custom
    out = out.replace(/\s+xmlns:[\w-]+="[^"]*"\s*(?=\/?>|<)/g, (m) => {
        // Keep four standard SVG namespaces, drop editor junk
        return /xmlns:[\w-]+="http:\/\/(www\.w3\.org\/2000\/svg|www\.w3\.org\/1999\/xlink|www\.w3\.org\/2001\/xmlEvents|www\.w3\.org\/XML\/1998\/namespace)"/i.test(m)
            ? m
            : '';
    });
    // Remove namespaced editor attributes: sodipodi:*, inkscape:* (incl. other junk like stroke-dasharray="..." kept)
    out = out.replace(/\s+(?:sodipodi|inkscape|sketch|figma|serif):[\w-]+="[^"]*"/gi, '');
    // Remove common editor-only standard attributes (keep ids — url(#…) refs depend on them)
    out = out.replace(/\s+(?:baseProfile)="[^"]*"/gi, '');
    // Collapse whitespace between tags
    out = out.replace(/>\s+</g, '><');
    // Collapse leading / trailing whitespace per line → single-line copy
    out = out.replace(/\s+/g, ' ').trim();
    return out;
}

export const SvgToCode: React.FC = () => {
    const [code, setCode] = useState('');
    const [fileName, setFileName] = useState('');
    const [copied, setCopied] = useState(false);
    const [previewVisible, setPreviewVisible] = useState(true);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    React.useEffect(() => {
        if (code) {
            const blob = new Blob([code], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(blob);
            setPreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        }
    }, [code]);

    const handleFile = useCallback((fileData: FileData | FileData[]) => {
        const first = Array.isArray(fileData) ? fileData[0] : fileData;
        if (!first) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            setCode(text);
            setFileName(first.file.name.replace(/\.svg$/i, ''));
        };
        reader.readAsText(first.file);
    }, []);

    const handleCopy = () => {
        navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        if (!code) return;
        const blob = new Blob([code], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName || 'output'}.svg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleOptimize = () => {
        if (!code) return;
        const optimized = optimizeSvg(code);
        setCode(optimized);
    };

    if (!code) {
        return (
            <ToolShell
                icon={FileSearch}
                title="SVG to Code"
                description="Add an SVG file and instantly extract its raw source markup."
                features={[
                    { icon: Upload, label: 'Drop & Extract', desc: 'SVG file input' },
                    { icon: Code2, label: 'Raw Markup', desc: 'Full source code' },
                    { icon: Copy, label: 'One-click Copy', desc: 'Clipboard ready' },
                    { icon: Maximize2, label: 'Any SVG', desc: 'Icons, illustrations' },
                ]}
                file={null}
                accept="image/svg+xml,.svg"
                uploadLabel="Add SVG File"
                uploadDescription=".svg files only"
                onFileSelect={handleFile}
            >
                <></>
            </ToolShell>
        );
    }

    return (
        <div className="max-w-7xl mx-auto min-h-[calc(100dvh-140px)] lg:h-[calc(100dvh-140px)] flex flex-col animate-slide-up">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                        <FileSearch size={24} aria-hidden="true" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-white font-unbounded">SVG to Code</h2>
                        <p className="text-xs text-zinc-400">{fileName ? `${fileName}.svg` : 'SVG source extractor'}</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => { setCode(''); setFileName(''); }}
                        aria-label="Add another SVG file"
                    >
                        <Upload size={14} className="md:mr-2" aria-hidden="true" />
                        <span className="hidden md:inline">Add New</span>
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setPreviewVisible(v => !v)} aria-label={previewVisible ? 'Hide preview' : 'Show preview'}>
                        <Eye size={14} className="md:mr-2" aria-hidden="true" />
                        <span className="hidden md:inline">{previewVisible ? 'Hide' : 'Show'} Preview</span>
                    </Button>
                    <Button variant="secondary" size="sm" onClick={handleOptimize} disabled={!code} aria-label="Optimize SVG">
                        <Wand2 size={14} className="md:mr-2" aria-hidden="true" />
                        <span className="hidden md:inline">Optimize</span>
                    </Button>
                    <Button variant="secondary" size="sm" onClick={handleCopy} aria-label="Copy SVG code">
                        {copied
                            ? <><Check size={14} className="md:mr-2 text-emerald-400" aria-hidden="true" /><span className="hidden md:inline">Copied!</span></>
                            : <><Copy size={14} className="md:mr-2" aria-hidden="true" /><span className="hidden md:inline">Copy Code</span></>}
                    </Button>
                    <Button
                        onClick={handleDownload}
                        size="sm"
                        className="bg-indigo-600 hover:bg-indigo-500 text-white border-none"
                    >
                        <Download size={14} className="mr-2" aria-hidden="true" /> Download SVG
                    </Button>
                </div>
            </div>

            {/* Split: code + preview */}
            <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0">
                {/* Code Panel */}
                <div className="flex-1 min-h-[260px] flex flex-col bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden shadow-xl">
                    <div className="bg-zinc-900/80 border-b border-white/[0.08] px-4 py-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Braces size={14} className="text-zinc-500" aria-hidden="true" />
                            <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">SVG Source</span>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                            {code.length.toLocaleString()} chars · {code.split('\n').length} lines
                        </span>
                    </div>
                    <div className="flex-1 relative min-h-0">
                        <textarea
                            aria-label="SVG source code"
                            className="w-full h-full bg-zinc-950 p-5 font-mono text-sm text-zinc-300 resize-none outline-none leading-relaxed custom-scrollbar focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            value={code}
                            onChange={e => setCode(e.target.value)}
                            spellCheck={false}
                        />
                    </div>
                </div>

                {/* Preview Panel */}
                {previewVisible && (
                    <div className="flex-1 min-h-[260px] flex flex-col bg-zinc-900 rounded-2xl border border-white/[0.08] overflow-hidden shadow-xl">
                        <div className="bg-zinc-900/80 border-b border-white/[0.08] px-4 py-2.5 flex items-center gap-2">
                            <Eye size={14} className="text-zinc-500" aria-hidden="true" />
                            <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">Preview</span>
                        </div>
                        <div className="flex-1 flex items-center justify-center p-6 bg-zinc-950 min-h-0">
                            {previewUrl && <img src={previewUrl} className="max-w-full max-h-full object-contain" alt="SVG Preview" />}
                        </div>
                    </div>
                )}
            </div>

            {/* Feature highlights */}
            <div className="flex-none w-full grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                {[
                    { icon: FileSearch, label: 'SVG → Code', desc: 'Extract markup' },
                    { icon: Code2, label: 'Editable', desc: 'Modify inline' },
                    { icon: ArrowLeftRight, label: 'Swap Tool', desc: 'Code → SVG' },
                    { icon: Maximize2, label: 'Scalable', desc: 'Vector source' },
                ].map((feat, i) => (
                    <div key={i} className="flex flex-col items-center text-center space-y-2 p-4 rounded-xl bg-zinc-900/30 border border-white/[0.06] backdrop-blur-sm hover:bg-zinc-900/50 transition-colors cursor-default group">
                        <div className="p-2 bg-indigo-500/10 rounded-full text-indigo-400 group-hover:scale-110 group-hover:bg-indigo-500/20 transition-all">
                            <feat.icon size={18} aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-zinc-200">{feat.label}</h3>
                            <p className="text-[10px] text-zinc-500 uppercase tracking-wide font-bold mt-1 group-hover:text-zinc-400 transition-colors">{feat.desc}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
