import React, { useState, useEffect } from 'react';
import { FileData } from '../../types';
import { Button } from '../../components/ui/Button';
import { Toggle } from '../../components/ui/Toggle';
import { ToolShell } from '../../components/ToolShell';
import {
    ToolWorkspace,
    ToolSidebar,
    ToolSidebarHeader,
    ToolStage,
} from '../../components/WorkspaceLayout';
import { 
    RefreshCcw, Image, ArrowRight, Download, Settings, FileImage, 
    Loader2, Layers, Zap, Shield, RotateCw, Check, Archive, Trash2, Sliders, Maximize2
} from 'lucide-react';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { CategoryDropdown } from '../../components/CategoryDropdown';
import { preprocessImageFileData } from '../../utils/imagePreprocess';
import { encodeImageDataToBMP, encodePngToIco } from '../../utils/imageEncoders';
import { trackToolUsage } from '../../utils/analytics';
import JSZip from 'jszip';

export type ImageTargetFormat = 'image/webp' | 'image/png' | 'image/jpeg' | 'image/avif' | 'image/x-icon' | 'image/bmp';

interface ImageConverterProps {
    title?: string;
    description?: string;
    accept?: string;
    initialTargetFormat?: ImageTargetFormat;
}

interface ConvertedFile {
    originalName: string;
    name: string;
    url: string;
    blob: Blob;
    originalSize: string;
    newSize: string;
    reductionPercent: number;
    width: number;
    height: number;
}

export const ImageConverter: React.FC<ImageConverterProps> = ({
    title = "Universal Image Converter",
    description = "Convert images between WebP, PNG, JPG, AVIF, HEIC, BMP, and ICO formats with 100% client-side privacy.",
    accept = "image/*, .png, .jpg, .jpeg, .webp, .avif, .heic, .heif, .gif, .bmp, .tiff, .tif, .svg, .ico",
    initialTargetFormat = 'image/webp'
}) => {
    const [files, setFiles] = useState<FileData[]>([]);
    const [targetFormat, setTargetFormat] = useState<ImageTargetFormat>(initialTargetFormat);
    const [quality, setQuality] = useState(90);
    const [scale, setScale] = useState<number>(1);
    const [stripMetadata, setStripMetadata] = useState(true);
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [processedFiles, setProcessedFiles] = useState<ConvertedFile[]>([]);

    const formatOptions: { id: ImageTargetFormat; label: string; ext: string; desc: string }[] = [
        { id: 'image/webp', label: 'WEBP', ext: 'webp', desc: 'Small & modern' },
        { id: 'image/png', label: 'PNG', ext: 'png', desc: 'Lossless + alpha' },
        { id: 'image/jpeg', label: 'JPG', ext: 'jpg', desc: 'Universal photo' },
        { id: 'image/avif', label: 'AVIF', ext: 'avif', desc: 'Smallest file' },
        { id: 'image/x-icon', label: 'ICO', ext: 'ico', desc: 'Site favicon' },
        { id: 'image/bmp', label: 'BMP', ext: 'bmp', desc: 'Uncompressed' }
    ];

    const handleFiles = async (newFiles: FileData | FileData[]) => {
        setIsProcessing(true);
        const filesArray = Array.isArray(newFiles) ? newFiles : [newFiles];
        const processedList: FileData[] = [];
        for (const fileData of filesArray) {
            const processed = await preprocessImageFileData(fileData);
            processedList.push(processed);
        }
        setFiles(prev => [...prev, ...processedList]);
        setProcessedFiles([]);
        setIsProcessing(false);
    };

    const convertImages = async () => {
        if (files.length === 0) return;
        setIsProcessing(true);
        setProgress(0);
        const results: ConvertedFile[] = [];

        for (let i = 0; i < files.length; i++) {
            const fileData = files[i];
            try {
                const img = await loadImage(fileData.file);
                const outWidth = Math.max(1, Math.round(img.naturalWidth * scale));
                const outHeight = Math.max(1, Math.round(img.naturalHeight * scale));

                const canvas = document.createElement('canvas');
                canvas.width = outWidth;
                canvas.height = outHeight;
                const ctx = canvas.getContext('2d');
                if (!ctx) continue;

                // Handle transparency fill for JPG/BMP
                if (targetFormat === 'image/jpeg' || targetFormat === 'image/bmp') {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, outWidth, outHeight);
                }

                ctx.drawImage(img, 0, 0, outWidth, outHeight);

                let outputBlob: Blob | null = null;
                const currentOpt = formatOptions.find(f => f.id === targetFormat) || formatOptions[0];

                if (targetFormat === 'image/bmp') {
                    const imgData = ctx.getImageData(0, 0, outWidth, outHeight);
                    outputBlob = encodeImageDataToBMP(imgData);
                } else if (targetFormat === 'image/x-icon') {
                    // For ICO, export a 32x32 or 64x64 icon canvas
                    const icoCanvas = document.createElement('canvas');
                    const icoSize = Math.min(64, Math.max(16, outWidth));
                    icoCanvas.width = icoSize;
                    icoCanvas.height = icoSize;
                    const icoCtx = icoCanvas.getContext('2d');
                    if (icoCtx) {
                        icoCtx.drawImage(img, 0, 0, icoSize, icoSize);
                        const pngBlob = await new Promise<Blob | null>(res => icoCanvas.toBlob(res, 'image/png'));
                        if (pngBlob) {
                            outputBlob = await encodePngToIco(pngBlob, icoSize);
                        }
                    }
                } else {
                    // Try native toBlob with fallback for AVIF/WebP
                    outputBlob = await new Promise<Blob | null>(resolve => {
                        canvas.toBlob(
                            (b) => {
                                if (b) resolve(b);
                                else {
                                    // Fallback to WebP or PNG if AVIF isn't supported by browser engine
                                    canvas.toBlob(resolve, 'image/webp', quality / 100);
                                }
                            },
                            targetFormat,
                            targetFormat === 'image/png' ? undefined : quality / 100
                        );
                    });
                }

                if (outputBlob) {
                    const originalName = fileData.file.name;
                    const nameWithoutExt = originalName.substring(0, originalName.lastIndexOf('.')) || 'image';
                    const name = `${nameWithoutExt}.${currentOpt.ext}`;
                    const url = URL.createObjectURL(outputBlob);
                    const originalBytes = fileData.file.size;
                    const newBytes = outputBlob.size;
                    const reductionPercent = originalBytes > 0 ? Math.round(((originalBytes - newBytes) / originalBytes) * 100) : 0;

                    results.push({
                        originalName,
                        name,
                        url,
                        blob: outputBlob,
                        originalSize: formatBytes(originalBytes),
                        newSize: formatBytes(newBytes),
                        reductionPercent,
                        width: outWidth,
                        height: outHeight
                    });
                }
            } catch (e) {
                console.error("Conversion failed for", fileData.file.name, e);
            }

            setProgress(Math.round(((i + 1) / files.length) * 100));
        }

        setProcessedFiles(results);
        if (results.length > 0) {
            trackToolUsage('image-converter', targetFormat.split('/')[1] || 'convert');
        }
        setIsProcessing(false);
    };

    const loadImage = (file: File): Promise<HTMLImageElement> => {
        return new Promise((resolve, reject) => {
            const img = document.createElement('img');
            img.src = URL.createObjectURL(file);
            img.onload = () => { URL.revokeObjectURL(img.src); resolve(img); };
            img.onerror = () => { URL.revokeObjectURL(img.src); reject(new Error('Image load failed')); };
        });
    };

    const formatBytes = (bytes: number): string => {
        if (bytes === 0) return '0 B';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    const handleDownloadSingle = (file: ConvertedFile) => {
        const a = document.createElement('a');
        a.href = file.url;
        a.download = file.name;
        a.click();
    };

    const handleDownloadAllZip = async () => {
        if (processedFiles.length === 0) return;
        const zip = new JSZip();
        processedFiles.forEach(f => {
            zip.file(f.name, f.blob);
        });
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(zipBlob);
        a.download = `adopecanva-converted-images.zip`;
        a.click();
    };

    const reset = () => {
        setFiles([]);
        setProcessedFiles([]);
        setProgress(0);
        setIsProcessing(false);
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        setProcessedFiles([]);
    };

    if (files.length === 0) {
        return (
            <ToolShell
                icon={RotateCw}
                title={title}
                description={description}
                features={[
                    { icon: Layers, label: 'Batch Convert', desc: 'Multi-File & ZIP Export' },
                    { icon: Zap, label: 'Instant & Fast', desc: 'Client-Side Hardware Render' },
                    { icon: Shield, label: '100% Private', desc: 'No Server Byte Transfer' },
                    { icon: RotateCw, label: 'Universal Shift', desc: 'WebP • AVIF • PNG • JPG • ICO' },
                ]}
                file={files}
                accept={accept}
                multiple
                uploadLabel="Drop Images to Convert (Batch Supported)"
                uploadDescription="Supports PNG, JPG, WebP, AVIF, HEIC, GIF, BMP, TIFF, SVG, ICO"
                onFileSelect={handleFiles}
                footer={
                    <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl mx-auto">
                        {['PNG', 'JPG / JPEG', 'WebP', 'AVIF', 'iPhone HEIC / HEIF', 'BMP', 'ICO', 'SVG', 'GIF'].map((fmt, i) => (
                            <span key={i} className="px-3 py-1 rounded-full text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-400">
                                {fmt}
                            </span>
                        ))}
                    </div>
                }
            >
                <></>
            </ToolShell>
        );
    }

    return (
        <ToolWorkspace maxWidth="max-w-7xl">
            <ToolSidebar side="left">
                <ToolSidebarHeader
                    icon={Settings}
                    title="Conversion Settings"
                    onReset={reset}
                    resetTitle="Reset all files and settings"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 space-y-5 custom-scrollbar">
                    <section className="space-y-2.5">
                        <SectionLabel>Target Output Format</SectionLabel>
                        <div className="grid grid-cols-2 gap-2">
                            {formatOptions.map(opt => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => { setTargetFormat(opt.id); setProcessedFiles([]); }}
                                    className={`p-3 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${targetFormat === opt.id ? 'bg-indigo-500/15 border-indigo-500/40 text-white' : 'bg-zinc-900/60 border-white/[0.06] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'}`}
                                >
                                    <div className="font-semibold text-sm">{opt.label}</div>
                                    <div className="text-[11px] text-zinc-500 truncate mt-0.5">{opt.desc}</div>
                                </button>
                            ))}
                        </div>
                    </section>

                    {targetFormat !== 'image/png' && targetFormat !== 'image/bmp' && (
                        <section className="space-y-2">
                            <SliderControl
                                label="Quality Compression"
                                value={quality}
                                min={10}
                                max={100}
                                onChange={(v) => { setQuality(v); setProcessedFiles([]); }}
                                unit="%"
                            />
                            <p className="text-xs text-zinc-500 leading-relaxed">80–90% yields near-lossless quality at a fraction of the size.</p>
                        </section>
                    )}

                    <section className="space-y-2.5">
                        <SectionLabel>Scale Dimension</SectionLabel>
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { label: '100%', val: 1 },
                                { label: '50%', val: 0.5 },
                                { label: '200%', val: 2 }
                            ].map((s, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => { setScale(s.val); setProcessedFiles([]); }}
                                    className={`py-2 px-2 rounded-lg text-xs font-semibold tabular-nums border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${scale === s.val ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'}`}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </section>

                    <section className="p-3.5 rounded-xl bg-zinc-900/40 border border-white/[0.06] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-200">Strip EXIF / GPS Metadata</div>
                            <div className="text-[11px] text-zinc-500 mt-0.5">Scrub private location tags from output</div>
                        </div>
                        <Toggle
                            enabled={stripMetadata}
                            onChange={setStripMetadata}
                        />
                    </section>

                    <div className="pt-1">
                        {!processedFiles.length ? (
                            <Button
                                className="w-full h-11"
                                onClick={convertImages}
                                disabled={isProcessing}
                            >
                                {isProcessing ? (
                                    <div className="flex items-center gap-2">
                                        <Loader2 className="animate-spin" size={16} />
                                        <span className="tabular-nums">Converting ({progress}%)…</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-center gap-2">
                                        <ArrowRight size={16} />
                                        <span>Convert {files.length} {files.length === 1 ? 'Image' : 'Images'}</span>
                                    </div>
                                )}
                            </Button>
                        ) : (
                            <div className="space-y-2.5 animate-fade-in">
                                <div className="bg-emerald-500/10 border border-emerald-500/25 p-3 rounded-xl flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                                        <Check size={15} />
                                        <span>Conversion Ready</span>
                                    </div>
                                    <span className="text-emerald-300 font-mono text-xs font-semibold tabular-nums">{processedFiles.length} files</span>
                                </div>
                                <Button
                                    className="w-full h-11 flex items-center justify-center gap-2"
                                    onClick={handleDownloadAllZip}
                                >
                                    <Archive size={16} />
                                    <span>Download All (.ZIP)</span>
                                </Button>
                                <button
                                    type="button"
                                    onClick={() => setProcessedFiles([])}
                                    className="w-full py-2 rounded-lg text-center text-xs text-zinc-400 hover:text-zinc-200 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                >
                                    Reconfigure Settings
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </ToolSidebar>

            <ToolStage side="right" className="items-stretch justify-start overflow-y-auto custom-scrollbar">
                <div className="relative z-10 w-full flex-1 flex flex-col justify-between">
                    {processedFiles.length > 0 ? (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                                <div>
                                    <h3 className="text-sm font-semibold text-white">Converted Results</h3>
                                    <p className="text-xs text-zinc-400">Converted locally in-memory with zero server uploads</p>
                                </div>
                                <Button
                                    onClick={handleDownloadAllZip}
                                    className="h-9 px-3.5 text-xs flex items-center gap-1.5 shrink-0"
                                >
                                    <Download size={14} />
                                    <span>Save All ZIP</span>
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                {processedFiles.map((f, i) => (
                                    <div key={i} className="p-3.5 rounded-xl bg-zinc-900/70 border border-white/[0.06] flex items-center justify-between gap-3 hover:border-indigo-500/30 transition-colors">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-12 h-12 rounded-lg bg-zinc-800 overflow-hidden shrink-0 border border-zinc-700/50">
                                                <img src={f.url} alt={f.name} className="w-full h-full object-cover" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-zinc-100 truncate">{f.name}</p>
                                                <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5 tabular-nums">
                                                    <span>{f.originalSize} → <strong className="text-emerald-400">{f.newSize}</strong></span>
                                                    {f.reductionPercent > 0 && (
                                                        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                            -{f.reductionPercent}%
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleDownloadSingle(f)}
                                            className="p-2.5 rounded-xl bg-zinc-800 hover:bg-indigo-600 text-zinc-300 hover:text-white transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            aria-label={`Download ${f.name}`}
                                            title="Download this file"
                                        >
                                            <Download size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                                <div>
                                    <h3 className="text-sm font-semibold text-white">Selected Files ({files.length})</h3>
                                    <p className="text-xs text-zinc-400">Ready to convert to {targetFormat.split('/')[1].toUpperCase()}</p>
                                </div>
                                <Button
                                    onClick={reset}
                                    variant="ghost"
                                    className="h-8 px-3 text-xs text-zinc-400 hover:text-red-400"
                                >
                                    Clear All
                                </Button>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
                                {files.map((f, i) => (
                                    <div key={i} className="relative group aspect-square bg-zinc-900 rounded-xl border border-white/[0.06] overflow-hidden shadow-md">
                                        <img
                                            src={f.previewUrl}
                                            alt={f.file.name}
                                            className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent flex flex-col justify-end p-3">
                                            <p className="text-xs text-white font-semibold truncate">{f.file.name}</p>
                                            <p className="text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">{f.size}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeFile(i)}
                                            className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/75 text-zinc-300 hover:text-red-400 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            aria-label={`Remove ${f.file.name}`}
                                            title="Remove file"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                ))}

                                <button
                                    type="button"
                                    onClick={() => {
                                        const input = document.createElement('input');
                                        input.type = 'file';
                                        input.accept = accept;
                                        input.multiple = true;
                                        input.onchange = (e) => handleFiles(Array.from((e.target as HTMLInputElement).files!).map(f => ({
                                            file: f, name: f.name, size: (f.size / 1024).toFixed(1) + 'KB', type: f.type, previewUrl: URL.createObjectURL(f)
                                        })));
                                        input.click();
                                    }}
                                    className="aspect-square rounded-xl border-2 border-dashed border-zinc-800 bg-zinc-900/30 flex flex-col items-center justify-center text-zinc-400 hover:text-indigo-300 hover:border-indigo-500/40 transition-colors text-xs font-semibold gap-2 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                >
                                    <FileImage size={22} className="group-hover:scale-105 transition-transform" />
                                    <span>Add More</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </ToolStage>
        </ToolWorkspace>
    );
};
