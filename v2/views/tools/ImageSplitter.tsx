/// <reference lib="dom" />
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { Button } from '../../components/ui/Button';
import { SliderControl, SectionLabel } from '../../components/EditorControls';
import {
    ToolWorkspace,
    ToolSidebar,
    ToolSidebarHeader,
    ToolSidebarFooter,
    ToolStage,
} from '../../components/WorkspaceLayout';
import {
    Scissors, Download, LayoutGrid, Instagram, RefreshCw,
    ZoomIn, ChevronRight, Zap, SplitSquareHorizontal, SplitSquareVertical,
    ImageIcon, Settings2, Package, Eye, X, Check
} from 'lucide-react';
import JSZip from 'jszip';
import { preprocessImageFileData } from '../../utils/imagePreprocess';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Preset {
    id: string;
    label: string;
    icon: React.ElementType;
    sliceWidth: number;
    sliceHeight: number;
    description: string;
    direction: 'horizontal' | 'vertical';
}

interface SliceResult {
    index: number;
    dataUrl: string;
    width: number;
    height: number;
    label: string;
}

// ─── Constants ─────────────────────────────────────────────────────────────────
const PRESETS: Preset[] = [
    {
        id: 'ig-carousel-h',
        label: 'IG Carousel (Wide)',
        icon: Instagram,
        sliceWidth: 1080,
        sliceHeight: 1350,
        description: '1080×1350 per slice · Horizontal split',
        direction: 'horizontal',
    },
    {
        id: 'ig-carousel-sq',
        label: 'IG Square Carousel',
        icon: Instagram,
        sliceWidth: 1080,
        sliceHeight: 1080,
        description: '1080×1080 per slice · Horizontal split',
        direction: 'horizontal',
    },
    {
        id: 'ig-story-v',
        label: 'IG Story (Tall)',
        icon: Instagram,
        sliceWidth: 1080,
        sliceHeight: 1920,
        description: '1080×1920 per slice · Vertical split',
        direction: 'vertical',
    },
    {
        id: 'custom',
        label: 'Custom',
        icon: Settings2,
        sliceWidth: 1080,
        sliceHeight: 1080,
        description: 'Set your own pixel dimensions',
        direction: 'horizontal',
    },
    {
        id: 'grid',
        label: 'Custom Grid',
        icon: LayoutGrid,
        sliceWidth: 0,
        sliceHeight: 0,
        description: 'Split into rows × columns cells',
        direction: 'horizontal',
    },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatSize(w: number, h: number) {
    return `${w} × ${h}px`;
}

const EXT_BY_MIME: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
};

// ─── Main Component ──────────────────────────────────────────────────────────
export const ImageSplitter: React.FC = () => {
    const { file, select, clear } = useToolFile();
    const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);

    const handleFileSelect = async (selectedFile: FileData | FileData[]) => {
        const first = Array.isArray(selectedFile) ? selectedFile[0] : selectedFile;
        if (!first) return;
        setProcessing(true);
        const processed = await preprocessImageFileData(first);
        select(processed);
        setProcessing(false);
    };
    const [selectedPreset, setSelectedPreset] = useState<string>('ig-carousel-h');
    const [customW, setCustomW] = useState(1080);
    const [customH, setCustomH] = useState(1080);
    const [customDir, setCustomDir] = useState<'horizontal' | 'vertical'>('horizontal');
    const [customRows, setCustomRows] = useState(3);
    const [customCols, setCustomCols] = useState(2);
    const [outputFormat, setOutputFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
    const [outputQuality, setOutputQuality] = useState(90);
    const [slices, setSlices] = useState<SliceResult[]>([]);
    const [processing, setProcessing] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);
    const [splitDone, setSplitDone] = useState(false);
    const [stageTab, setStageTab] = useState<'guide' | 'slices'>('guide');

    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Active preset config
    const activePreset = PRESETS.find(p => p.id === selectedPreset)!;
    const isGridMode = selectedPreset === 'grid';
    const sliceW = isGridMode
        ? (imageEl ? Math.ceil(imageEl.naturalWidth / customCols) : 0)
        : (selectedPreset === 'custom' ? customW : activePreset.sliceWidth);
    const sliceH = isGridMode
        ? (imageEl ? Math.ceil(imageEl.naturalHeight / customRows) : 0)
        : (selectedPreset === 'custom' ? customH : activePreset.sliceHeight);
    const direction = selectedPreset === 'custom' ? customDir : activePreset.direction;

    // Load image from FileData
    useEffect(() => {
        if (!file) {
            setImageEl(null);
            setSlices([]);
            setSplitDone(false);
            return;
        }
        const img = new Image();
        img.onload = () => setImageEl(img);
        img.src = file.previewUrl;
    }, [file]);

    // Reset slices when options change
    useEffect(() => {
        setSlices([]);
        setSplitDone(false);
    }, [selectedPreset, customW, customH, customDir, customRows, customCols, outputFormat, outputQuality]);

    // ── Compute exact source-space slice segments so preview count, cut guide, and export match 100% ──
    const sliceSegments = React.useMemo(() => {
        if (!imageEl || isGridMode || sliceW <= 0 || sliceH <= 0) return [];
        const natW = imageEl.naturalWidth;
        const natH = imageEl.naturalHeight;

        if (direction === 'horizontal') {
            const scale = sliceH / natH;
            const srcSliceW = sliceW / scale;
            const count = Math.max(1, Math.ceil(natW / srcSliceW));
            return Array.from({ length: count }, (_, i) => {
                const sx = i * srcSliceW;
                const sw = Math.min(srcSliceW, natW - sx);
                const dw = Math.max(1, Math.min(sliceW, Math.round(sw * scale)));
                return {
                    sx,
                    sy: 0,
                    sw,
                    sh: natH,
                    dw,
                    dh: sliceH,
                    pct: (sw / natW) * 100,
                };
            });
        }

        const scale = sliceW / natW;
        const srcSliceH = sliceH / scale;
        const count = Math.max(1, Math.ceil(natH / srcSliceH));
        return Array.from({ length: count }, (_, i) => {
            const sy = i * srcSliceH;
            const sh = Math.min(srcSliceH, natH - sy);
            const dh = Math.max(1, Math.min(sliceH, Math.round(sh * scale)));
            return {
                sx: 0,
                sy,
                sw: natW,
                sh,
                dw: sliceW,
                dh,
                pct: (sh / natH) * 100,
            };
        });
    }, [imageEl, isGridMode, sliceW, sliceH, direction]);

    const sliceCount = !imageEl
        ? 0
        : isGridMode
            ? customRows * customCols
            : sliceSegments.length;

    // ── Split Logic ──────────────────────────────────────────────────────────
    const handleSplit = useCallback(async () => {
        if (!imageEl) return;
        setProcessing(true);
        setSplitDone(false);
        setSlices([]);

        await new Promise<void>(resolve => setTimeout(resolve, 50));

        const results: SliceResult[] = [];
        const canvas = canvasRef.current ?? document.createElement('canvas');
        const encodeSlice = (
            sx: number,
            sy: number,
            sw: number,
            sh: number,
            dw: number,
            dh: number,
            cw: number,
            ch: number,
            i: number,
            label: string,
        ) => {
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext('2d')!;
            ctx.clearRect(0, 0, cw, ch);
            if (sw > 0 && sh > 0) {
                ctx.drawImage(imageEl, sx, sy, sw, sh, 0, 0, dw, dh);
            }
            const dataUrl = canvas.toDataURL(outputFormat, outputFormat === 'image/png' ? undefined : outputQuality / 100);
            results.push({
                index: i,
                dataUrl,
                width: cw,
                height: ch,
                label: `${label}_${String(i + 1).padStart(2, '0')}`,
            });
        };

        if (isGridMode) {
            // Even partitions into rows × cols cells
            const cellW = Math.floor(imageEl.naturalWidth / customCols);
            const cellH = Math.floor(imageEl.naturalHeight / customRows);
            let idx = 0;
            for (let r = 0; r < customRows; r++) {
                for (let c = 0; c < customCols; c++) {
                    const sx = c * cellW;
                    const sy = r * cellH;
                    const sw = c === customCols - 1 ? imageEl.naturalWidth - sx : cellW;
                    const sh = r === customRows - 1 ? imageEl.naturalHeight - sy : cellH;
                    encodeSlice(sx, sy, sw, sh, sw, sh, sw, sh, idx, 'cell');
                    idx++;
                }
            }
        } else {
            sliceSegments.forEach((seg, i) => {
                encodeSlice(seg.sx, seg.sy, seg.sw, seg.sh, seg.dw, seg.dh, sliceW, sliceH, i, 'slide');
            });
        }

        setSlices(results);
        setSplitDone(true);
        setStageTab('slices');
        setProcessing(false);
    }, [imageEl, sliceW, sliceH, isGridMode, customRows, customCols, sliceSegments, outputFormat, outputQuality]);

    // ── Download Single ──────────────────────────────────────────────────────
    const downloadSingle = (slice: SliceResult) => {
        const a = document.createElement('a');
        a.href = slice.dataUrl;
        a.download = `${slice.label}.${EXT_BY_MIME[outputFormat]}`;
        a.click();
    };

    // ── Download All as ZIP ──────────────────────────────────────────────────
    const downloadAll = useCallback(async () => {
        if (!slices.length) return;
        setDownloading(true);
        try {
            const zip = new JSZip();
            const folder = zip.folder('image-slices')!;
            const ext = EXT_BY_MIME[outputFormat];
            for (const s of slices) {
                const base64 = s.dataUrl.split(',')[1];
                folder.file(`${s.label}.${ext}`, base64, { base64: true });
            }
            const blob = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'image-slices.zip';
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setDownloading(false);
        }
    }, [slices, outputFormat]);

    // ─── Upload / Empty State ─────────────────────────────────────────────────
    if (!file) {
        return (
            <ToolShell
                icon={Scissors}
                title="Image Splitter"
                description="Split wide or tall images into perfectly-sized slices for seamless Instagram carousels & stories."
                features={[
                    { icon: Instagram, label: 'IG Carousel', desc: '1080×1350 seamless presets' },
                    { icon: Zap, label: 'Instant Split', desc: 'No server · 100% local' },
                    { icon: Package, label: 'ZIP Download', desc: 'All slices in one click' },
                    { icon: Eye, label: 'Live Preview', desc: 'See every slice before export' },
                ]}
                file={file}
                accept="image/*, .heic, .heif, .avif"
                uploadLabel="Drop your image here"
                uploadDescription="Supports JPG, PNG, WEBP, AVIF, HEIC"
                onFileSelect={handleFileSelect}
            >
                <></>
            </ToolShell>
        );
    }

    // ─── Tool View ────────────────────────────────────────────────────────────
    return (
        <ToolWorkspace maxWidth="max-w-7xl">
            <canvas ref={canvasRef} className="hidden" />

            <ToolSidebar side="left">
                <ToolSidebarHeader
                    icon={Scissors}
                    title="Image Splitter"
                    onReset={() => { clear(); setSlices([]); setSplitDone(false); setStageTab('guide'); }}
                    resetTitle="Change image"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    <section className="space-y-2">
                        <SectionLabel>Split Preset</SectionLabel>
                        <div className="space-y-1.5">
                            {PRESETS.map(preset => (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => setSelectedPreset(preset.id)}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                        selectedPreset === preset.id
                                            ? 'border-indigo-500/40 bg-indigo-500/15 text-white'
                                            : 'border-white/[0.06] bg-zinc-900/50 text-zinc-400 hover:text-zinc-100 hover:border-white/15'
                                    }`}
                                >
                                    <span className={`p-1.5 rounded-lg border shrink-0 ${selectedPreset === preset.id ? 'bg-indigo-500/20 border-indigo-500/35 text-indigo-300' : 'bg-zinc-800/80 border-white/[0.06] text-zinc-400'}`}>
                                        <preset.icon size={13} aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs font-semibold truncate">{preset.label}</div>
                                        <div className="text-[11px] text-zinc-400 truncate tabular-nums">{preset.description}</div>
                                    </div>
                                    {selectedPreset === preset.id && <Check size={13} className="text-indigo-400 shrink-0" aria-hidden="true" />}
                                </button>
                            ))}
                        </div>
                    </section>

                    {selectedPreset === 'custom' && (
                        <section className="p-3.5 rounded-xl bg-zinc-900/50 border border-white/[0.08] space-y-3 animate-fade-in">
                            <SectionLabel className="mb-0">Custom Slice Size</SectionLabel>
                            <SegmentedControl
                                ariaLabel="Split direction"
                                size="sm"
                                value={customDir}
                                onChange={setCustomDir}
                                className="w-full grid grid-cols-2"
                                options={[
                                    { id: 'horizontal', label: 'Horizontal', icon: SplitSquareHorizontal },
                                    { id: 'vertical', label: 'Vertical', icon: SplitSquareVertical },
                                ]}
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label htmlFor="splitter-width" className="text-[11px] text-zinc-400 mb-1 block">Width (px)</label>
                                    <input
                                        id="splitter-width"
                                        type="number"
                                        value={customW}
                                        min={100}
                                        max={10000}
                                        onChange={e => setCustomW(Math.max(100, Number(e.target.value)))}
                                        className="w-full h-9 bg-zinc-950 border border-white/10 rounded-lg px-2.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="splitter-height" className="text-[11px] text-zinc-400 mb-1 block">Height (px)</label>
                                    <input
                                        id="splitter-height"
                                        type="number"
                                        value={customH}
                                        min={100}
                                        max={10000}
                                        onChange={e => setCustomH(Math.max(100, Number(e.target.value)))}
                                        className="w-full h-9 bg-zinc-950 border border-white/10 rounded-lg px-2.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                                    />
                                </div>
                            </div>
                        </section>
                    )}

                    {isGridMode && (
                        <section className="p-3.5 rounded-xl bg-zinc-900/50 border border-white/[0.08] space-y-2.5 animate-fade-in">
                            <SectionLabel className="mb-0">Grid Layout</SectionLabel>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label htmlFor="splitter-rows" className="text-[11px] text-zinc-400 mb-1 block">Rows</label>
                                    <input
                                        id="splitter-rows"
                                        type="number"
                                        value={customRows}
                                        min={1}
                                        max={20}
                                        onChange={e => setCustomRows(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                                        className="w-full h-9 bg-zinc-950 border border-white/10 rounded-lg px-2.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="splitter-cols" className="text-[11px] text-zinc-400 mb-1 block">Columns</label>
                                    <input
                                        id="splitter-cols"
                                        type="number"
                                        value={customCols}
                                        min={1}
                                        max={20}
                                        onChange={e => setCustomCols(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                                        className="w-full h-9 bg-zinc-950 border border-white/10 rounded-lg px-2.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                                    />
                                </div>
                            </div>
                        </section>
                    )}

                    <section className="space-y-2.5">
                        <SectionLabel>Output Format</SectionLabel>
                        <SegmentedControl
                            ariaLabel="Output format"
                            size="sm"
                            value={outputFormat}
                            onChange={setOutputFormat}
                            className="w-full grid grid-cols-3"
                            options={[
                                { id: 'image/png', label: 'PNG' },
                                { id: 'image/jpeg', label: 'JPG' },
                                { id: 'image/webp', label: 'WEBP' },
                            ]}
                        />
                        {outputFormat !== 'image/png' && (
                            <SliderControl
                                label="Quality"
                                value={outputQuality}
                                min={10}
                                max={100}
                                unit="%"
                                onChange={setOutputQuality}
                            />
                        )}
                    </section>

                    {imageEl && (
                        <div className="rounded-xl bg-zinc-900/45 border border-white/[0.06] p-3 space-y-1.5 text-xs">
                            <div className="flex justify-between text-zinc-400">
                                <span>Source</span>
                                <span className="font-mono tabular-nums text-zinc-200">{imageEl.naturalWidth}×{imageEl.naturalHeight}px</span>
                            </div>
                            <div className="flex justify-between text-zinc-400">
                                <span>Per Slice</span>
                                <span className="font-mono tabular-nums text-zinc-200">{formatSize(sliceW, sliceH)}</span>
                            </div>
                            <div className="flex justify-between text-zinc-400">
                                <span>Total Output</span>
                                <span className="font-mono tabular-nums text-indigo-300 font-semibold">{sliceCount} {sliceCount === 1 ? 'slice' : 'slices'}</span>
                            </div>
                        </div>
                    )}
                </div>

                <ToolSidebarFooter>
                    {splitDone && slices.length > 0 ? (
                        <div className="space-y-2">
                            <Button onClick={downloadAll} isLoading={downloading} disabled={downloading} className="w-full h-11">
                                <Package size={15} aria-hidden="true" />
                                {downloading ? 'Zipping…' : `Download All (${slices.length} ZIP)`}
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => { setSplitDone(false); setSlices([]); setStageTab('guide'); }}
                                className="w-full h-9 text-xs"
                            >
                                Adjust Split Settings
                            </Button>
                        </div>
                    ) : (
                        <Button onClick={handleSplit} isLoading={processing} disabled={processing || !imageEl} className="w-full h-11">
                            <Scissors size={15} aria-hidden="true" />
                            {processing ? 'Splitting…' : `Split Image (${sliceCount})`}
                        </Button>
                    )}
                </ToolSidebarFooter>
            </ToolSidebar>

            <ToolStage side="right" className="flex-col items-stretch justify-between p-0 md:p-0">
                <div className="h-12 px-4 border-b border-white/[0.08] bg-zinc-950/90 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <ImageIcon size={14} className="text-indigo-400" aria-hidden="true" />
                        <span className="truncate max-w-[200px] font-medium text-zinc-200">{file.file.name}</span>
                        {imageEl && (
                            <span className="hidden sm:inline font-mono tabular-nums text-zinc-500">
                                · {imageEl.naturalWidth}×{imageEl.naturalHeight}
                            </span>
                        )}
                    </div>
                    {splitDone && slices.length > 0 && (
                        <SegmentedControl<'guide' | 'slices'>
                            ariaLabel="Preview mode"
                            size="sm"
                            value={stageTab}
                            onChange={setStageTab}
                            options={[
                                { id: 'guide', label: 'Cut Guide' },
                                { id: 'slices', label: `Slices (${slices.length})` },
                            ]}
                        />
                    )}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-5 md:p-7 flex flex-col items-center justify-center custom-scrollbar">
                    {imageEl && (!splitDone || stageTab === 'guide') && (
                        <div className="flex flex-col items-center gap-3 max-w-full max-h-full">
                            {/* Pixel-exact wrapper hugging the image so slice cut guides match real pixels */}
                            <div className="relative inline-block rounded-xl overflow-hidden border border-white/15 shadow-2xl bg-checkerboard">
                                <img
                                    src={file.previewUrl}
                                    alt="Source slice guide"
                                    className="max-w-full max-h-[62vh] w-auto h-auto block select-none"
                                />
                                <div className="absolute inset-0 pointer-events-none">
                                    {isGridMode ? (
                                        <div className="w-full h-full flex flex-col">
                                            {Array.from({ length: customRows }).map((_, r) => (
                                                <div key={r} className="flex-1 flex">
                                                    {Array.from({ length: customCols }).map((_, c) => (
                                                        <div
                                                            key={c}
                                                            className="flex-1 relative flex items-center justify-center"
                                                            style={{
                                                                borderBottom: r < customRows - 1 ? '1.5px dashed rgba(99,102,241,0.85)' : undefined,
                                                                borderRight: c < customCols - 1 ? '1.5px dashed rgba(99,102,241,0.85)' : undefined,
                                                                boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.2)',
                                                            }}
                                                        >
                                                            <span className="px-1.5 py-0.5 rounded bg-zinc-950/75 text-[10px] font-mono tabular-nums text-white border border-white/15">
                                                                #{r * customCols + c + 1}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>
                                    ) : direction === 'horizontal' ? (
                                        <div className="w-full h-full flex">
                                            {sliceSegments.map((seg, i) => (
                                                <div
                                                    key={i}
                                                    className="flex items-center justify-center shrink-0"
                                                    style={{
                                                        width: `${seg.pct}%`,
                                                        borderRight: i < sliceSegments.length - 1 ? '1.5px dashed rgba(99,102,241,0.85)' : undefined,
                                                    }}
                                                >
                                                    <span className="px-1.5 py-0.5 rounded bg-zinc-950/75 text-[10px] font-mono tabular-nums text-white border border-white/15">
                                                        #{i + 1}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="w-full h-full flex flex-col">
                                            {sliceSegments.map((seg, i) => (
                                                <div
                                                    key={i}
                                                    className="flex items-center justify-center shrink-0"
                                                    style={{
                                                        height: `${seg.pct}%`,
                                                        borderBottom: i < sliceSegments.length - 1 ? '1.5px dashed rgba(99,102,241,0.85)' : undefined,
                                                    }}
                                                >
                                                    <span className="px-1.5 py-0.5 rounded bg-zinc-950/75 text-[10px] font-mono tabular-nums text-white border border-white/15">
                                                        #{i + 1}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <p className="text-xs text-zinc-400">
                                Dashed lines show exact <span className="text-indigo-300 font-medium tabular-nums">{sliceCount}</span>-slice cut boundaries on the image
                            </p>
                        </div>
                    )}

                    {splitDone && stageTab === 'slices' && slices.length > 0 && (
                        <div className="w-full max-w-4xl space-y-4 my-auto animate-fade-in">
                            <div className={`grid gap-3 ${slices.length <= 3 ? 'grid-cols-2 sm:grid-cols-3' : slices.length <= 6 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                                {slices.map((slice, i) => (
                                    <div
                                        key={i}
                                        className="group relative rounded-xl overflow-hidden border border-white/[0.08] bg-zinc-900/60 hover:border-indigo-500/40 transition-all hover:-translate-y-0.5 hover:shadow-xl"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setPreviewIndex(i)}
                                            aria-label={`Preview slice ${i + 1}`}
                                            className="w-full block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                        >
                                            <img
                                                src={slice.dataUrl}
                                                alt={slice.label}
                                                className="w-full object-contain bg-checkerboard block max-h-48"
                                                style={{ aspectRatio: `${slice.width}/${slice.height}` }}
                                            />
                                        </button>
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/45 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 pointer-events-none">
                                            <button
                                                type="button"
                                                aria-label={`Preview slice ${i + 1}`}
                                                onClick={() => setPreviewIndex(i)}
                                                className="pointer-events-auto p-2 rounded-full bg-zinc-900/90 hover:bg-zinc-800 text-white border border-white/15 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                                title="Preview"
                                            >
                                                <ZoomIn size={14} aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Download slice ${i + 1}`}
                                                onClick={() => downloadSingle(slice)}
                                                className="pointer-events-auto p-2 rounded-full bg-indigo-600/90 hover:bg-indigo-500 text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                                title="Download"
                                            >
                                                <Download size={14} aria-hidden="true" />
                                            </button>
                                        </div>
                                        <div className="px-2.5 py-1.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono tabular-nums bg-zinc-950/90">
                                            <span className="font-semibold text-zinc-200">#{i + 1}</span>
                                            <span className="text-zinc-400">{slice.width}×{slice.height}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {!isGridMode && (
                                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-indigo-500/5 border border-indigo-500/20">
                                    <Instagram size={15} className="text-indigo-400 shrink-0" aria-hidden="true" />
                                    <p className="text-xs text-zinc-400">
                                        <span className="text-zinc-200 font-semibold">Carousel tip:</span> Select slides right-to-left or follow `#1 → #{slices.length}` order in your post picker.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

            {/* ── Lightbox Preview Modal ── */}
            {previewIndex !== null && slices[previewIndex] && (
                <div
                    className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center animate-fade-in"
                    onClick={() => setPreviewIndex(null)}
                >
                    <div
                        className="relative max-w-[90vw] max-h-[90vh] bg-zinc-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.08]">
                            <span className="text-sm font-semibold text-zinc-200 tabular-nums">
                                Slice #{previewIndex + 1} — {slices[previewIndex].width} × {slices[previewIndex].height}px
                            </span>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => downloadSingle(slices[previewIndex])}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-500/35 text-indigo-300 hover:bg-indigo-500/30 transition-all text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    <Download size={13} aria-hidden="true" /> Download
                                </button>
                                <button
                                    type="button"
                                    aria-label="Close preview"
                                    onClick={() => setPreviewIndex(null)}
                                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    <X size={16} aria-hidden="true" />
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center">
                            {previewIndex > 0 && (
                                <button
                                    type="button"
                                    aria-label="Previous slice"
                                    onClick={() => setPreviewIndex(i => i! - 1)}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700 transition-all z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    <ChevronRight size={20} className="rotate-180" aria-hidden="true" />
                                </button>
                            )}
                            <img
                                src={slices[previewIndex].dataUrl}
                                alt={`Slice ${previewIndex + 1}`}
                                className="max-w-full max-h-[75vh] object-contain"
                            />
                            {previewIndex < slices.length - 1 && (
                                <button
                                    type="button"
                                    aria-label="Next slice"
                                    onClick={() => setPreviewIndex(i => i! + 1)}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700 transition-all z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    <ChevronRight size={20} aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        <div className="flex gap-1.5 px-4 py-3 border-t border-white/[0.08] overflow-x-auto">
                            {slices.map((s, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    aria-label={`Select slice ${i + 1}`}
                                    onClick={() => setPreviewIndex(i)}
                                    className={`shrink-0 rounded-md overflow-hidden border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${i === previewIndex ? 'border-indigo-500' : 'border-transparent opacity-50 hover:opacity-80'}`}
                                >
                                    <img src={s.dataUrl} alt={`thumb ${i + 1}`} className="h-10 object-cover" style={{ width: 40 * (s.width / s.height) }} />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
            </ToolStage>
        </ToolWorkspace>
    );
};
