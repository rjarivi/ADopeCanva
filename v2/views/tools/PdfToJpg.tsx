/// <reference lib="dom" />
import React, { useState, useCallback } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { FileData } from '../../types';
import { FileImage, Download, RefreshCcw, Zap, Layers, Image as ImageIcon, Archive } from 'lucide-react';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { ToolShell } from '../../components/ToolShell';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { useToolFile } from '../../hooks/useToolFile';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import { setupPdfWorker, getPdfDocument, validatePdfFile, classifyPdfError } from '../../utils/pdfWorker';
import { logToolFailure } from '../../utils/toolHealth';

// Shared PDF.js worker (local-first with CDN fallback) — see utils/pdfWorker.ts
setupPdfWorker();

interface PageImage {
    pageNum: number;
    dataUrl: string;
    width: number;
    height: number;
}

export const PdfToJpg: React.FC = () => {
    const { file, select, clear } = useToolFile();
    const [pageImages, setPageImages] = useState<PageImage[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [pageCount, setPageCount] = useState(0);
    const [format, setFormat] = useState<'jpeg' | 'png'>('jpeg');
    const [quality, setQuality] = useState(90);
    const [scale, setScale] = useState(2); // 2x for better quality
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);

    const handleFileSelect = useCallback((newFile: FileData | FileData[]) => {
        const selectedFile = Array.isArray(newFile) ? newFile[0] : newFile;
        if (!selectedFile) return;
        select(selectedFile);
        setPageImages([]);
        setPageCount(0);
        setError(null);
        setProgress(0);
    }, [select]);

    const convertToImages = useCallback(async () => {
        if (!file) return;

        setIsProcessing(true);
        setError(null);
        setPageImages([]);
        setProgress(0);

        try {
            const validationError = await validatePdfFile(file.file);
            if (validationError) { setError(validationError); return; }
            const arrayBuffer = await file.file.arrayBuffer();
            const pdf = await getPdfDocument(arrayBuffer, 'pdf-to-jpg');
            try {
                setPageCount(pdf.numPages);

                const images: PageImage[] = [];

                for (let i = 1; i <= pdf.numPages; i++) {
                    setProgress(Math.round((i / pdf.numPages) * 100));

                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: scale });

                    const canvas = document.createElement('canvas');
                    canvas.width = viewport.width;
                    canvas.height = viewport.height;
                    const ctx = canvas.getContext('2d');

                    if (!ctx) {
                        throw new Error('Could not get canvas context');
                    }

                    await page.render({
                        canvasContext: ctx,
                        viewport: viewport,
                        canvas: canvas
                    } as any).promise;

                    const dataUrl = format === 'png'
                        ? canvas.toDataURL('image/png')
                        : canvas.toDataURL('image/jpeg', quality / 100);

                    images.push({
                        pageNum: i,
                        dataUrl: dataUrl,
                        width: viewport.width,
                        height: viewport.height
                    });
                    
                    page.cleanup();
                }

                setPageImages(images);
            } finally {
                await pdf.destroy();
            }
        } catch (err) {
            logToolFailure('pdf-to-jpg', err, { stage: 'pdf-convert' });
            setError(classifyPdfError(err));
        } finally {
            setIsProcessing(false);
            setProgress(100);
        }
    }, [file, quality, scale, format]);

    const ext = format === 'png' ? 'png' : 'jpg';

    const downloadSingle = useCallback((image: PageImage) => {
        const baseName = (file?.file.name ?? 'document.pdf').replace(/\.pdf$/i, '');
        const link = document.createElement('a');
        link.href = image.dataUrl;
        link.download = `${baseName}-page-${image.pageNum}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, [file, ext]);

    const downloadAll = useCallback(async () => {
        if (pageImages.length === 0) return;

        if (pageImages.length === 1) {
            downloadSingle(pageImages[0]);
            return;
        }

        const baseName = (file?.file.name ?? 'document.pdf').replace(/\.pdf$/i, '');
        try {
            const zip = new JSZip();
            const folder = zip.folder('pdf-images');

            for (const image of pageImages) {
                // Convert data URL to blob
                const response = await fetch(image.dataUrl);
                const blob = await response.blob();
                folder?.file(`page-${image.pageNum}.${ext}`, blob);
            }

            const content = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(content);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${baseName}-images.zip`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (err) {
            logToolFailure('pdf-to-jpg', err, { stage: 'zip-download' });
            setError('Failed to package images. Try downloading pages individually.');
        }
    }, [pageImages, file, downloadSingle, ext]);

    const handleReset = () => {
        clear();
        setPageImages([]);
        setPageCount(0);
        setError(null);
        setProgress(0);
    };

    if (!file) {
        return (
            <ToolShell
                icon={FileImage}
                title="PDF to JPG"
                description="Convert PDF pages to high-quality JPG images."
                features={[
                    { icon: Zap, label: 'Fast Convert', desc: 'Instant processing' },
                    { icon: Layers, label: 'All Pages', desc: 'Batch conversion' },
                    { icon: ImageIcon, label: 'High Quality', desc: 'Adjustable DPI' },
                    { icon: Archive, label: 'ZIP Download', desc: 'All at once' },
                ]}
                file={file}
                accept=".pdf"
                uploadLabel="Add PDF"
                uploadDescription="Select a PDF to convert to images"
                onFileSelect={handleFileSelect}
                error={error}
            >
                <></>
            </ToolShell>
        );
    }

    return (
        <ToolShell
            icon={FileImage}
            title="PDF to JPG"
            description="Convert PDF pages to high-quality JPG images."
            features={[
                { icon: Zap, label: 'Fast Convert', desc: 'Instant processing' },
                { icon: Layers, label: 'All Pages', desc: 'Batch conversion' },
                { icon: ImageIcon, label: 'High Quality', desc: 'Adjustable DPI' },
                { icon: Archive, label: 'ZIP Download', desc: 'All at once' },
            ]}
            file={file}
            accept=".pdf"
            uploadLabel="Add PDF"
            uploadDescription="Select a PDF to convert to images"
            onFileSelect={handleFileSelect}
            error={error}
        >
            <ToolWorkspace>
            <ToolSidebar>
                <ToolSidebarHeader
                    icon={FileImage}
                    title="PDF to JPG"
                    onReset={handleReset}
                    resetTitle="Change PDF"
                />

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 md:p-5">
                    <div className="space-y-4 animate-fade-in">
                        <section className="bg-zinc-900/50 p-3.5 rounded-xl border border-white/[0.08] space-y-2.5">
                            <div className="flex justify-between items-center gap-2">
                                <span className="text-xs text-zinc-400 font-medium">File Name</span>
                                <span className="text-xs text-zinc-200 font-mono truncate max-w-[160px]">{file.file.name}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-zinc-400 font-medium">File Size</span>
                                <span className="text-xs text-zinc-200 font-mono tabular-nums">{file.size}</span>
                            </div>
                            {pageCount > 0 && (
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-zinc-400 font-medium">Pages</span>
                                    <span className="text-xs text-indigo-300 font-mono tabular-nums font-semibold">{pageCount}</span>
                                </div>
                            )}
                        </section>

                        {/* Quality Settings */}
                        <section className="space-y-4">
                            <SectionLabel>Output Settings</SectionLabel>

                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs font-medium text-zinc-300">Image Format</span>
                                </div>
                                <div className="flex rounded-xl bg-zinc-900/70 p-1 border border-white/[0.08] gap-1 text-xs font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setFormat('jpeg')}
                                        className={`flex-1 py-1.5 rounded-lg transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${format === 'jpeg' ? 'bg-indigo-500/15 border-indigo-500/30 text-white' : 'border-transparent text-zinc-400 hover:text-white'}`}
                                    >
                                        JPG
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormat('png')}
                                        className={`flex-1 py-1.5 rounded-lg transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${format === 'png' ? 'bg-indigo-500/15 border-indigo-500/30 text-white' : 'border-transparent text-zinc-400 hover:text-white'}`}
                                    >
                                        PNG
                                    </button>
                                </div>
                                {format === 'png' && (
                                    <p className="text-[11px] text-zinc-400 mt-1.5">PNG is lossless — quality slider does not apply.</p>
                                )}
                            </div>

                            {format === 'jpeg' && (
                                <SliderControl
                                    label="Quality"
                                    value={quality}
                                    min={50}
                                    max={100}
                                    onChange={setQuality}
                                    unit="%"
                                />
                            )}

                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <span className="text-xs font-medium text-zinc-300">Resolution Scale</span>
                                    <span className="text-[11px] font-mono tabular-nums text-zinc-300 bg-zinc-950 border border-white/[0.08] px-1.5 py-0.5 rounded-md">{scale}×</span>
                                </div>
                                <Select
                                    value={scale}
                                    onChange={(val) => setScale(val)}
                                    options={[
                                        { value: 1, label: '1× (72 DPI)' },
                                        { value: 1.5, label: '1.5× (108 DPI)' },
                                        { value: 2, label: '2× (144 DPI)' },
                                        { value: 3, label: '3× (216 DPI)' },
                                        { value: 4, label: '4× (288 DPI)' }
                                    ]}
                                />
                            </div>
                        </section>

                        {error && (
                            <div role="alert" className="bg-red-500/10 border border-red-500/30 p-3 rounded-xl">
                                <p className="text-xs text-red-400">{error}</p>
                            </div>
                        )}

                        {isProcessing && (
                            <div className="space-y-1.5">
                                <div className="flex justify-between text-xs text-zinc-400">
                                    <span>Converting…</span>
                                    <span className="tabular-nums font-mono">{progress}%</span>
                                </div>
                                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-indigo-500 transition-[width] duration-150 ease-resolve"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="space-y-2.5">
                            {pageImages.length === 0 ? (
                                <Button className="w-full h-11" onClick={convertToImages} isLoading={isProcessing} disabled={isProcessing} >
                                    <FileImage size={16} aria-hidden="true" />
                                    {isProcessing ? 'Converting…' : `Convert to ${format === 'png' ? 'PNG' : 'JPG'}`}
                                </Button>
                            ) : (
                                <div className="space-y-2.5 animate-slide-up">
                                    <Button className="w-full h-11" onClick={downloadAll} >
                                        <Archive size={16} aria-hidden="true" />
                                        {pageImages.length === 1 ? `Download ${ext.toUpperCase()}` : `Download All (${pageImages.length} images)`}
                                    </Button>
                                    <Button variant="secondary" className="w-full h-11" onClick={convertToImages} isLoading={isProcessing} disabled={isProcessing} >
                                        <FileImage size={15} aria-hidden="true" />
                                        {isProcessing ? 'Converting…' : 'Re-convert with New Settings'}
                                    </Button>
                                    <Button variant="secondary" className="w-full h-11" onClick={handleReset}>
                                        <RefreshCcw size={15} aria-hidden="true" /> Start New
                                    </Button>
                                </div>
                            )}
                        </div>

                        <section className="bg-zinc-900/40 p-3.5 rounded-xl border border-white/[0.08]">
                            <SectionLabel className="mb-1.5">Browser Processing</SectionLabel>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Converts each PDF page to an image locally in your browser without server uploads.
                            </p>
                        </section>
                    </div>
                </div>
            </ToolSidebar>

            <ToolStage className="flex-col items-stretch justify-start">
                <div className="relative flex-1 min-h-0 overflow-auto overscroll-contain">
                    {pageImages.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
                            {pageImages.map((image) => (
                                <button
                                    key={image.pageNum}
                                    type="button"
                                    onClick={() => downloadSingle(image)}
                                    className="group relative bg-zinc-900/60 border border-white/[0.08] rounded-xl overflow-hidden hover:border-indigo-500/45 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    <img
                                        src={image.dataUrl}
                                        alt={`Page ${image.pageNum}`}
                                        className="w-full h-auto"
                                    />
                                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 to-transparent p-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs text-white font-semibold tabular-nums">Page {image.pageNum}</span>
                                            <Download size={14} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400">
                            <FileImage size={40} className="mb-3 text-zinc-600" aria-hidden="true" />
                            <p className="text-sm">Click “Convert” to render PDF pages</p>
                        </div>
                    )}
                </div>
            </ToolStage>
            </ToolWorkspace>
        </ToolShell>
    );
};
