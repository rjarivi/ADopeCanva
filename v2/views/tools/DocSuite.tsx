/// <reference lib="dom" />
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useIsMobile } from '../../hooks/useIsMobile';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { FileData } from '../../types';
import {
    FileText, Layers, Scissors, RotateCw, RotateCcw, Download, Trash2, CheckCircle, Plus,
    Loader2, Settings, LayoutGrid, FilePlus, Zap, Shrink,
    ChevronLeft, ChevronRight, X, Maximize2, CheckSquare, Square, ToggleLeft,
    GripVertical
} from 'lucide-react';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { setupPdfWorker, getPdfDocument, classifyPdfError } from '../../utils/pdfWorker';
import { logToolFailure } from '../../utils/toolHealth';
import { ToolShell } from '../../components/ToolShell';

// Shared PDF.js worker (local-first with CDN fallback) — see utils/pdfWorker.ts
setupPdfWorker();

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Note: 'secure' (password) mode was removed deliberately — pdf-lib cannot encrypt
// PDFs in the browser, so any password field here was silently discarded (placebo).
type Mode = 'merge' | 'split' | 'rotate' | 'reorder' | 'remove' | 'compress';

// Renders a PDF page to a canvas data URL. Accepts the original File or
// processed output bytes (so previews never show stale pre-rotate state).
async function renderPageToDataUrl(source: File | Uint8Array, pageIndex: number, scale = 0.4): Promise<string> {
    const data = source instanceof Uint8Array ? source : new Uint8Array(await source.arrayBuffer());
    const pdf = await getPdfDocument(data, 'pdf-suite');
    try {
        const page = await pdf.getPage(pageIndex + 1);
        try {
            const viewport = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return '';
            await page.render({ canvasContext: ctx, viewport } as any).promise;
            return canvas.toDataURL('image/jpeg', 0.75);
        } finally {
            page.cleanup();
        }
    } finally {
        await pdf.destroy();
    }
}

// Parse range string like "1-3,5,7-9" into 0-based indices
function parsePageRanges(rangeStr: string, maxPages: number): number[] {
    const indices = new Set<number>();
    const parts = rangeStr.split(',');
    for (const part of parts) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        const rangeMatch = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
        if (rangeMatch) {
            const start = parseInt(rangeMatch[1], 10);
            const end = parseInt(rangeMatch[2], 10);
            for (let i = start; i <= end; i++) {
                if (i >= 1 && i <= maxPages) indices.add(i - 1);
            }
        } else {
            const num = parseInt(trimmed, 10);
            if (!isNaN(num) && num >= 1 && num <= maxPages) indices.add(num - 1);
        }
    }
    return Array.from(indices).sort((a, b) => a - b);
}

export const PdfSuite: React.FC = () => {
    const isMobile = useIsMobile();
    const [mode, setMode] = useState<Mode>('merge');
    const [files, setFiles] = useState<FileData[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isDone, setIsDone] = useState(false);
    const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);

    // Page state
    const [pageCount, setPageCount] = useState<number>(0);
    const [selectedPages, setSelectedPages] = useState<number[]>([]);
    const [rotation, setRotation] = useState<number>(0);
    const [reorderOrder, setReorderOrder] = useState<number[]>([]);

    // Per-page committed rotation (degrees, multiples of 90). Applied at
    // process time via pdf-lib; thumbnails preview it instantly with CSS.
    const [pageRotations, setPageRotations] = useState<Map<number, number>>(new Map());
    // After a successful rotate process, thumbs + preview render from the
    // OUTPUT bytes so what you see is what the download contains.
    const [showingResult, setShowingResult] = useState(false);

    // Thumbnails: array of data URLs indexed by page
    const [thumbnails, setThumbnails] = useState<string[]>([]);
    const [thumbnailsLoading, setThumbnailsLoading] = useState(false);

    // Merge mode per-file metadata (page count + page-1 thumbnail)
    const [mergeFileMeta, setMergeFileMeta] = useState<Record<string, { thumb: string; pageCount: number }>>({});
    const mergeMetaKeysRef = useRef<Set<string>>(new Set());

    // Full-page preview
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewPage, setPreviewPage] = useState(0);
    const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
    const [previewLoading, setPreviewLoading] = useState(false);

    // Page range input
    const [rangeInput, setRangeInput] = useState('');
    const [rangeError, setRangeError] = useState('');

    // Compression
    const [compressionQuality, setCompressionQuality] = useState<number>(70);
    const [qualityLevel, setQualityLevel] = useState<number>(92);
    const [smartCompress, setSmartCompress] = useState(false);
    const [compressionProgress, setCompressionProgress] = useState<{ current: number; total: number } | null>(null);

    // Drag-and-drop reorder
    const dragSrcIndex = useRef<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

    // ── Thumbnail generation ──────────────────────────────────────────────────

    const generateThumbnails = useCallback(async (source: File | Uint8Array, count: number) => {
        setThumbnailsLoading(true);
        const thumbs: string[] = new Array(count).fill('');
        setThumbnails([...thumbs]);

        const data = source instanceof Uint8Array ? source : new Uint8Array(await source.arrayBuffer());
        const pdf = await getPdfDocument(data, 'pdf-suite');
        try {
            for (let i = 0; i < count; i++) {
                try {
                    const page = await pdf.getPage(i + 1);
                    const viewport = page.getViewport({ scale: 0.35 });
                    const canvas = document.createElement('canvas');
                    canvas.width = viewport.width;
                    canvas.height = viewport.height;
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                        await page.render({ canvasContext: ctx, viewport } as any).promise;
                        thumbs[i] = canvas.toDataURL('image/jpeg', 0.75);
                        setThumbnails([...thumbs]);
                    }
                    page.cleanup();
                } catch {
                    // keep empty string on failure
                }
            }
        } finally {
            await pdf.destroy();
        }
        setThumbnailsLoading(false);
    }, []);

    // ── PDF info loading ──────────────────────────────────────────────────────

    const loadPdfInfo = useCallback(async (file: File) => {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdfDoc = await PDFDocument.load(arrayBuffer);
            const count = pdfDoc.getPageCount();
            setPageCount(count);
            setSelectedPages([]);
            setReorderOrder(Array.from({ length: count }, (_, i) => i));
            setRangeInput('');
            setRangeError('');
            await generateThumbnails(file, count);
        } catch (e) {
            logToolFailure('pdf-suite', e, { stage: 'pdf-info-load' });
            setRangeError(classifyPdfError(e));
        }
    }, [generateThumbnails]);

    const handleModeChange = (newMode: Mode) => {
        setMode(newMode);
        setIsDone(false);
        setIsProcessing(false);
        setResultBytes(null);
        setRotation(0);
        setPageRotations(new Map());
        setShowingResult(false);
        setRangeInput('');
        setRangeError('');
        if (newMode !== 'merge' && files.length > 1) {
            files.slice(1).forEach((fd) => { if (fd.previewUrl) { try { URL.revokeObjectURL(fd.previewUrl); } catch { /* ignore */ } } });
            setFiles([files[0]]);
            loadPdfInfo(files[0].file);
        } else if (files.length > 0 && newMode !== 'merge') {
            loadPdfInfo(files[0].file);
        }
    };

    const handleFileSelect = async (newFiles: FileData | FileData[]) => {
        const fileArray = Array.isArray(newFiles) ? newFiles : [newFiles];
        setFiles(prev => mode === 'merge' ? [...prev, ...fileArray] : fileArray);
        setPageRotations(new Map());
        setShowingResult(false);
        if (mode !== 'merge') {
            const firstFile = fileArray[0];
            if (firstFile) await loadPdfInfo(firstFile.file);
        }
    };

    const triggerAddMergePdfs = useCallback(() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.pdf';
        input.multiple = true;
        input.onchange = (e) => {
            const fs = (e.target as HTMLInputElement).files;
            if (fs && fs.length > 0) {
                const fileDataArray = Array.from(fs).map(f => ({
                    file: f,
                    name: f.name,
                    size: (f.size / 1024).toFixed(1) + ' KB',
                    type: f.type,
                    previewUrl: URL.createObjectURL(f)
                }));
                handleFileSelect(fileDataArray);
            }
        };
        input.click();
    }, [handleFileSelect]);

    // Render page-1 thumbnails & page counts automatically for Merge mode cards
    useEffect(() => {
        if (mode !== 'merge' || files.length === 0) return;
        let cancelled = false;

        const hydrateMergeMeta = async () => {
            for (const fd of files) {
                const key = fd.previewUrl || `${fd.file.name}-${fd.file.size}-${fd.file.lastModified}`;
                if (mergeMetaKeysRef.current.has(key)) continue;
                mergeMetaKeysRef.current.add(key);
                try {
                    const data = new Uint8Array(await fd.file.arrayBuffer());
                    const pdf = await getPdfDocument(data, 'pdf-suite-merge');
                    try {
                        const page = await pdf.getPage(1);
                        const viewport = page.getViewport({ scale: 0.45 });
                        const canvas = document.createElement('canvas');
                        canvas.width = viewport.width;
                        canvas.height = viewport.height;
                        const ctx = canvas.getContext('2d');
                        let thumb = '';
                        if (ctx) {
                            await page.render({ canvasContext: ctx, viewport } as any).promise;
                            thumb = canvas.toDataURL('image/jpeg', 0.8);
                        }
                        page.cleanup();
                        if (!cancelled) {
                            setMergeFileMeta(prev => ({
                                ...prev,
                                [key]: { thumb, pageCount: pdf.numPages },
                            }));
                        }
                    } finally {
                        await pdf.destroy();
                    }
                } catch {
                    if (!cancelled) {
                        setMergeFileMeta(prev => ({
                            ...prev,
                            [key]: { thumb: '', pageCount: 0 },
                        }));
                    }
                }
            }
        };

        hydrateMergeMeta();
        return () => { cancelled = true; };
    }, [mode, files]);

    // ── Selection helpers ─────────────────────────────────────────────────────

    const togglePageSelection = (pageIndex: number) => {
        setSelectedPages(prev =>
            prev.includes(pageIndex)
                ? prev.filter(p => p !== pageIndex)
                : [...prev, pageIndex]
        );
    };

    const selectAll = () => setSelectedPages(Array.from({ length: pageCount }, (_, i) => i));
    const deselectAll = () => setSelectedPages([]);
    const invertSelection = () =>
        setSelectedPages(
            Array.from({ length: pageCount }, (_, i) => i).filter(i => !selectedPages.includes(i))
        );

    // Apply range string
    const applyRange = () => {
        if (!rangeInput.trim()) { setRangeError(''); return; }
        const indices = parsePageRanges(rangeInput, pageCount);
        if (indices.length === 0) {
            setRangeError('No valid pages found for this range.');
            return;
        }
        setRangeError('');
        setSelectedPages(indices);
    };

    // ── Rotation helpers ────────────────────────────────────────────────────

    /** Normalize any angle to [0, 360). */
    const normDeg = (deg: number): number => ((deg % 360) + 360) % 360;

    /**
     * Total preview angle for a thumbnail = committed per-page rotation +
     * the pending sidebar value for currently-selected pages (rotate mode).
     */
    const previewAngle = useCallback((pageIndex: number): number => {
        const committed = pageRotations.get(pageIndex) ?? 0;
        const pending = mode === 'rotate' && selectedPages.includes(pageIndex) ? rotation : 0;
        return normDeg(committed + pending);
    }, [pageRotations, mode, selectedPages, rotation]);

    /** Single-page quick rotate (hover buttons + preview modal). */
    const rotateSinglePage = useCallback((pageIndex: number, delta: number) => {
        setPageRotations(prev => {
            const next = new Map(prev);
            next.set(pageIndex, normDeg((prev.get(pageIndex) ?? 0) + delta));
            return next;
        });
        // NOTE: intentionally stays on the current source (original or last
        // result) so tweaks stack — Process always applies on top of it.
    }, []);

    /** Bytes the full-page preview should render from (output when available). */
    const previewSource = useCallback((): File | Uint8Array | null => {
        if (showingResult && resultBytes) return resultBytes;
        return files[0]?.file ?? null;
    }, [showingResult, resultBytes, files]);

    // ── Full-page preview ─────────────────────────────────────────────────────

    const openPreview = async (pageIndex: number) => {
        setPreviewPage(pageIndex);
        setPreviewOpen(true);
        setPreviewLoading(true);
        setPreviewDataUrl('');
        try {
            const src = previewSource();
            if (!src) return;
            const url = await renderPageToDataUrl(src, pageIndex, 1.5);
            setPreviewDataUrl(url);
        } catch {
            // ignore
        } finally {
            setPreviewLoading(false);
        }
    };

    const navigatePreview = useCallback(async (delta: number) => {
        const next = Math.max(0, Math.min(pageCount - 1, previewPage + delta));
        if (next === previewPage) return;
        setPreviewPage(next);
        setPreviewLoading(true);
        setPreviewDataUrl('');
        try {
            const src = previewSource();
            if (!src) return;
            const url = await renderPageToDataUrl(src, next, 1.5);
            setPreviewDataUrl(url);
        } catch {
            // ignore
        } finally {
            setPreviewLoading(false);
        }
    }, [previewPage, pageCount, previewSource]);

    // Keyboard navigation for preview
    useEffect(() => {
        if (!previewOpen) return;
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') navigatePreview(-1);
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') navigatePreview(1);
            if (e.key === 'Escape') setPreviewOpen(false);
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [previewOpen, navigatePreview]);

    // ── Drag-and-drop reorder ─────────────────────────────────────────────────

    const handleDragStart = (e: React.DragEvent, index: number) => {
        dragSrcIndex.current = index;
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent, index: number) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setDragOverIndex(index);
    };

    const handleDrop = (e: React.DragEvent, dropIndex: number) => {
        e.preventDefault();
        const srcIndex = dragSrcIndex.current;
        if (srcIndex === null || srcIndex === dropIndex) {
            setDragOverIndex(null);
            return;
        }
        if (mode === 'merge') {
            setFiles(prev => {
                const next = [...prev];
                const [removed] = next.splice(srcIndex, 1);
                next.splice(dropIndex, 0, removed);
                return next;
            });
        } else {
            setReorderOrder(prev => {
                const next = [...prev];
                const [removed] = next.splice(srcIndex, 1);
                next.splice(dropIndex, 0, removed);
                return next;
            });
            setSelectedPages([]);
        }
        dragSrcIndex.current = null;
        setDragOverIndex(null);
    };

    const handleDragEnd = () => {
        dragSrcIndex.current = null;
        setDragOverIndex(null);
    };

    // ── Processing ────────────────────────────────────────────────────────────

    const handleProcess = async () => {
        if (files.length === 0) return;
        setIsProcessing(true);

        try {
            const resultDoc = await PDFDocument.create();

            if (mode === 'merge') {
                for (const fileData of files) {
                    const arrayBuffer = await fileData.file.arrayBuffer();
                    const srcDoc = await PDFDocument.load(arrayBuffer);
                    const copiedPages = await resultDoc.copyPages(srcDoc, srcDoc.getPageIndices());
                    copiedPages.forEach((page) => resultDoc.addPage(page));
                }
            } else if (mode === 'split') {
                const srcFile = files[0].file;
                const arrayBuffer = await srcFile.arrayBuffer();
                const srcDoc = await PDFDocument.load(arrayBuffer);
                const indicesToExtract = selectedPages.length > 0
                    ? [...selectedPages].sort((a, b) => a - b)
                    : srcDoc.getPageIndices();
                const copiedPages = await resultDoc.copyPages(srcDoc, indicesToExtract);
                copiedPages.forEach((page) => resultDoc.addPage(page));
            } else if (mode === 'remove') {
                const srcFile = files[0].file;
                const arrayBuffer = await srcFile.arrayBuffer();
                const srcDoc = await PDFDocument.load(arrayBuffer);
                const allIndices = srcDoc.getPageIndices();
                const indicesToKeep = allIndices.filter(idx => !selectedPages.includes(idx));
                if (indicesToKeep.length === 0) throw new Error('Cannot remove all pages.');
                const copiedPages = await resultDoc.copyPages(srcDoc, indicesToKeep);
                copiedPages.forEach((page) => resultDoc.addPage(page));
            } else if (mode === 'reorder') {
                const srcFile = files[0].file;
                const arrayBuffer = await srcFile.arrayBuffer();
                const srcDoc = await PDFDocument.load(arrayBuffer);
                const copiedPages = await resultDoc.copyPages(srcDoc, reorderOrder);
                copiedPages.forEach((page) => resultDoc.addPage(page));
            } else if (mode === 'rotate') {
                const srcFile = files[0].file;
                // Iterative workflow: rotate → process → rotate more keeps
                // building on the last output instead of restarting.
                const srcBytes = showingResult && resultBytes
                    ? resultBytes
                    : new Uint8Array(await srcFile.arrayBuffer());
                const srcDoc = await PDFDocument.load(srcBytes);
                const pages = srcDoc.getPages();
                const hasSelection = selectedPages.length > 0;
                const indices = hasSelection ? selectedPages : srcDoc.getPageIndices();
                indices.forEach(idx => {
                    // Committed single-page tweaks + pending sidebar value
                    // (pending applies to selected pages, or all when none selected).
                    const committed = pageRotations.get(idx) ?? 0;
                    const total = normDeg(committed + rotation);
                    if (total === 0) return;
                    const page = pages[idx];
                    const currentRot = page.getRotation().angle;
                    page.setRotation(degrees(currentRot + total));
                });
                const bytes = await srcDoc.save();
                setResultBytes(bytes);
                // Bake rotations in: thumbs + preview now render the OUTPUT so
                // the workspace always matches the download. Pending state resets
                // so a second Process click can't double-apply.
                setPageRotations(new Map());
                setRotation(0);
                setShowingResult(true);
                setIsDone(true);
                setIsProcessing(false);
                try {
                    await generateThumbnails(bytes, srcDoc.getPageCount());
                } catch (thumbErr) {
                    logToolFailure('pdf-suite', thumbErr, { stage: 'rotate-thumb-refresh' });
                }
                return;
            } else if (mode === 'compress') {
                const srcFile = files[0].file;
                const arrayBuffer = await srcFile.arrayBuffer();
                const original = new Uint8Array(arrayBuffer);
                setCompressionProgress(null);

                if (smartCompress) {
                    // Quality mode: render each page at a quality-driven DPI then
                    // overlay invisible selectable text so copy/search still works.
                    // The quality slider maps to JPEG quality (high = gentle,
                    // near-original size) while scale tracks it so fine reductions
                    // like 12 MB → 10 MB stay possible.
                    const jpegQuality = qualityLevel / 100;
                    const renderScale = 1.2 + (qualityLevel - 50) / 50 * 0.8;
                    const pdf = await getPdfDocument(new Uint8Array(arrayBuffer.slice(0)), 'pdf-suite');
                    const outDoc = await PDFDocument.create();
                    const helvetica = await outDoc.embedFont(StandardFonts.Helvetica);
                    const totalPages = pdf.numPages;
                    setCompressionProgress({ current: 0, total: totalPages });

                    for (let i = 1; i <= totalPages; i++) {
                        const page = await pdf.getPage(i);

                        // Render at quality-driven scale for crisp, high-quality output
                        const hiResViewport = page.getViewport({ scale: renderScale });
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.round(hiResViewport.width);
                        canvas.height = Math.round(hiResViewport.height);
                        const ctx = canvas.getContext('2d');
                        if (!ctx) throw new Error('Canvas context not available');
                        await page.render({ canvasContext: ctx, viewport: hiResViewport } as any).promise;

                        const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
                        const base64 = dataUrl.split(',')[1];
                        const jpegBytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
                        const jpegImage = await outDoc.embedJpg(jpegBytes);

                        // Page at original PDF dimensions
                        const origViewport = page.getViewport({ scale: 1.0 });
                        const pdfPage = outDoc.addPage([origViewport.width, origViewport.height]);
                        pdfPage.drawImage(jpegImage, { x: 0, y: 0, width: pdfPage.getWidth(), height: pdfPage.getHeight() });

                        // Invisible text layer — keeps text copyable/searchable
                        const textContent = await page.getTextContent();
                        for (const item of textContent.items as any[]) {
                            if (!item.str?.trim()) continue;
                            const [a, b, , d, e, f] = item.transform as number[];
                            const fontSize = Math.max(1, Math.sqrt(a * a + b * b) || Math.abs(d));
                            try {
                                pdfPage.drawText(item.str, {
                                    x: e,
                                    y: f,
                                    size: fontSize,
                                    font: helvetica,
                                    color: rgb(1, 1, 1),
                                    opacity: 0.001,
                                });
                            } catch {
                                // Skip characters Helvetica can't encode (non-Latin scripts)
                            }
                        }

                        setCompressionProgress({ current: i, total: totalPages });
                    }

                    const compressed = await outDoc.save();
                    setResultBytes(compressed.length < original.length ? compressed : original);
                } else {
                    // Image compression: rasterise each page to JPEG.
                    // Achieves maximum size reduction; text is not selectable in output.
                    const pdf = await getPdfDocument(new Uint8Array(arrayBuffer.slice(0)), 'pdf-suite');
                    const outDoc = await PDFDocument.create();
                    const scale = Math.max(0.3, compressionQuality / 100);
                    const jpegQuality = compressionQuality / 100;
                    const totalPages = pdf.numPages;
                    setCompressionProgress({ current: 0, total: totalPages });
                    for (let i = 1; i <= totalPages; i++) {
                        const page = await pdf.getPage(i);
                        const viewport = page.getViewport({ scale });
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.round(viewport.width);
                        canvas.height = Math.round(viewport.height);
                        const ctx = canvas.getContext('2d');
                        if (!ctx) throw new Error('Canvas context not available');
                        await page.render({ canvasContext: ctx, viewport } as any).promise;
                        const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
                        const base64 = dataUrl.split(',')[1];
                        const jpegBytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
                        const jpegImage = await outDoc.embedJpg(jpegBytes);
                        const origVp = page.getViewport({ scale: 1.0 });
                        const pdfPage = outDoc.addPage([origVp.width, origVp.height]);
                        pdfPage.drawImage(jpegImage, { x: 0, y: 0, width: pdfPage.getWidth(), height: pdfPage.getHeight() });
                        setCompressionProgress({ current: i, total: totalPages });
                    }
                    const compressed = await outDoc.save();
                    setResultBytes(compressed.length < original.length ? compressed : original);
                }
                setCompressionProgress(null);
                setIsDone(true);
                setIsProcessing(false);
                return;
            }

            const bytes = await resultDoc.save();
            setResultBytes(bytes);
            setIsDone(true);
        } catch (e) {
            logToolFailure('pdf-suite', e, { stage: 'pdf-process', mode });
            setRangeError(classifyPdfError(e));
            setIsProcessing(false);
            setCompressionProgress(null);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDownload = () => {
        if (!resultBytes) return;
        const blob = new Blob([resultBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const name = (files[0]?.file.name ?? 'document').replace(/\.pdf$/i, '') || 'document';
        const suffix = mode === 'merge' ? 'merged' : mode === 'split' ? 'extracted' : mode === 'compress' ? 'compressed' : mode === 'reorder' ? 'reordered' : mode === 'remove' ? 'trimmed' : 'rotated';
        a.download = `${name}_${suffix}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const isSingleFileMode = mode !== 'merge';
    const showSelectionTools = mode === 'split' || mode === 'remove' || mode === 'rotate';

    // ── Upload screen (standard ToolShell) ──────────────────────────────────

    if (files.length === 0) {
        return (
            <ToolShell
                icon={FileText}
                title="PDF Studio"
                description="Professional toolkit to merge, split, rotate and reorder PDF documents."
                features={[
                    { icon: Layers, label: 'Merge', desc: 'Combine Files' },
                    { icon: Scissors, label: 'Split', desc: 'Extract Pages' },
                    { icon: RotateCw, label: 'Rotate', desc: 'Fix Orientation' },
                    { icon: Download, label: 'Export', desc: 'High Quality' },
                ]}
                file={files}
                accept=".pdf"
                multiple={mode === 'merge'}
                uploadLabel={`Add PDF${mode === 'merge' ? 's' : ''}`}
                uploadDescription={mode === 'merge' ? 'Select multiple documents to combine' : 'Select a document to process pages'}
                onFileSelect={handleFileSelect}
                error={rangeError || null}
            >
                <></>
            </ToolShell>
        );
    }

    // ── Main editor layout ────────────────────────────────────────────────────

    return (
        <>
            {/* Full-page preview modal (Adobe-style: left page rail + stage) */}
            {previewOpen && (
                <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center" onClick={() => setPreviewOpen(false)}>
                    <div className="relative w-full h-full flex items-stretch justify-center gap-3 p-4 md:p-8" onClick={e => e.stopPropagation()}>
                        {/* Left page rail */}
                        <div className="hidden md:flex flex-col w-28 shrink-0 rounded-2xl bg-zinc-950/90 border border-white/[0.08] overflow-hidden">
                            <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-widest text-zinc-400 font-unbounded border-b border-white/[0.08] shrink-0">
                                Pages
                            </div>
                            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-2">
                                {thumbnails.map((t, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        onClick={() => openPreview(i)}
                                        title={`Go to page ${i + 1}`}
                                        aria-label={`Go to page ${i + 1}`}
                                        className={`relative w-full aspect-[3/4] rounded-lg overflow-hidden border-2 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                                            i === previewPage
                                                ? 'border-indigo-500 shadow-[0_0_16px_rgba(99,102,241,0.35)]'
                                                : 'border-zinc-800 hover:border-zinc-600'
                                        }`}
                                    >
                                        {t ? (
                                            <img src={t} alt={`Page ${i + 1}`} className="w-full h-full object-cover" draggable={false} />
                                        ) : (
                                            <div className="w-full h-full bg-zinc-900 flex items-center justify-center">
                                                <FileText size={18} className="text-zinc-700" aria-hidden="true" />
                                            </div>
                                        )}
                                        <span className={`absolute bottom-0.5 right-1 text-[11px] font-semibold font-mono tabular-nums px-1 rounded ${i === previewPage ? 'bg-indigo-600 text-white' : 'bg-black/75 text-zinc-300'}`}>
                                            {i + 1}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Stage */}
                        <div className="relative flex-1 flex items-center justify-center min-w-0">
                            {/* Close */}
                            <button
                                type="button"
                                aria-label="Close preview"
                                onClick={() => setPreviewOpen(false)}
                                className="absolute top-0 right-0 z-10 p-2 rounded-xl bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white hover:border-indigo-500/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                <X size={20} aria-hidden="true" />
                            </button>

                            {/* Page counter */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-zinc-900/90 border border-white/10 rounded-xl px-4 py-2 text-xs font-semibold text-zinc-200 font-unbounded tracking-wider tabular-nums whitespace-nowrap">
                                PAGE {previewPage + 1} / {pageCount}
                                {showingResult && resultBytes && (
                                    <span className="ml-2 text-indigo-400">· OUTPUT</span>
                                )}
                            </div>

                            {/* Prev */}
                            <button
                                type="button"
                                aria-label="Previous page"
                                onClick={() => navigatePreview(-1)}
                                disabled={previewPage === 0}
                                className="absolute left-0 md:left-2 z-10 p-3 rounded-xl bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white hover:border-indigo-500/50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                <ChevronLeft size={24} aria-hidden="true" />
                            </button>

                            {/* Image */}
                            <div className="max-w-[70vw] max-h-[80vh] flex items-center justify-center">
                                {previewLoading ? (
                                    <div className="flex flex-col items-center gap-4 text-zinc-400">
                                        <Loader2 size={40} className="animate-spin text-indigo-400" aria-hidden="true" />
                                        <span className="text-xs font-semibold uppercase tracking-widest font-unbounded">Rendering Page...</span>
                                    </div>
                                ) : previewDataUrl ? (
                                    <img
                                        src={previewDataUrl}
                                        alt={`Page ${previewPage + 1}`}
                                        className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl border border-white/10 transition-transform duration-300"
                                        style={mode === 'rotate' && !showingResult && previewAngle(previewPage) !== 0
                                            ? { transform: `rotate(${previewAngle(previewPage)}deg)` }
                                            : undefined}
                                    />
                                ) : (
                                    <div className="text-zinc-500 text-sm">Failed to render page.</div>
                                )}
                            </div>

                            {/* Next */}
                            <button
                                type="button"
                                aria-label="Next page"
                                onClick={() => navigatePreview(1)}
                                disabled={previewPage === pageCount - 1}
                                className="absolute right-0 md:right-2 z-10 p-3 rounded-xl bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white hover:border-indigo-500/50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                <ChevronRight size={24} aria-hidden="true" />
                            </button>

                            {/* Footer: key hints + quick rotate */}
                            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex items-center gap-3 text-zinc-400 text-[11px] font-semibold uppercase tracking-wider font-unbounded whitespace-nowrap">
                                {mode === 'rotate' && !showingResult ? (
                                    <>
                                        <button
                                            type="button"
                                            aria-label="Rotate this page 90 degrees left"
                                            onClick={() => rotateSinglePage(previewPage, -90)}
                                            title="Rotate this page 90° left"
                                            className="p-2 rounded-xl bg-zinc-900 border border-white/15 text-zinc-200 hover:text-white hover:border-indigo-500/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <RotateCcw size={16} aria-hidden="true" />
                                        </button>
                                        <span className="px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-indigo-300 font-mono tabular-nums">
                                            {previewAngle(previewPage)}°
                                        </span>
                                        <button
                                            type="button"
                                            aria-label="Rotate this page 90 degrees right"
                                            onClick={() => rotateSinglePage(previewPage, 90)}
                                            title="Rotate this page 90° right"
                                            className="p-2 rounded-xl bg-zinc-900 border border-white/15 text-zinc-200 hover:text-white hover:border-indigo-500/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <RotateCw size={16} aria-hidden="true" />
                                        </button>
                                        <span className="hidden sm:inline text-zinc-600">·</span>
                                        <span className="hidden sm:inline">ESC Close</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="px-2 py-1 bg-zinc-900/90 rounded border border-white/10">A / ←</span>
                                        <span>Prev</span>
                                        <span className="px-2 py-1 bg-zinc-900/90 rounded border border-white/10">D / →</span>
                                        <span>Next</span>
                                        <span className="px-2 py-1 bg-zinc-900/90 rounded border border-white/10">ESC</span>
                                        <span>Close</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <ToolWorkspace maxWidth="max-w-7xl">

                {/* ── Sidebar ── */}
                <ToolSidebar side="right">
                    <ToolSidebarHeader
                        icon={Settings}
                        title="PDF Studio"
                        resetTitle="Reset Project"
                        onReset={() => {
                            setFiles((prev) => {
                                prev.forEach((fd) => { if (fd.previewUrl) { try { URL.revokeObjectURL(fd.previewUrl); } catch { /* ignore */ } } });
                                return [];
                            });
                            setIsDone(false);
                            setIsProcessing(false);
                            setResultBytes(null);
                            setThumbnails([]);
                            setPageCount(0);
                            setSelectedPages([]);
                            setReorderOrder([]);
                            setRangeInput('');
                            setPageRotations(new Map());
                            setShowingResult(false);
                        }}
                    />

                    <div className="flex-1 min-h-0 overflow-y-auto p-5 custom-scrollbar space-y-6">

                        {/* Mode selector */}
                        <section className="space-y-3">
                            <SectionLabel>Utility Mode</SectionLabel>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'merge', icon: Layers, label: 'Merge' },
                                    { id: 'split', icon: Scissors, label: 'Split' },
                                    { id: 'remove', icon: Trash2, label: 'Remove' },
                                    { id: 'reorder', icon: LayoutGrid, label: 'Order' },
                                    { id: 'rotate', icon: RotateCw, label: 'Rotate' },
                                    { id: 'compress', icon: Shrink, label: 'Size' }
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        aria-pressed={mode === m.id}
                                        onClick={() => handleModeChange(m.id as Mode)}
                                        className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-colors gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${mode === m.id
                                            ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300'
                                            : 'bg-zinc-900/60 border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                                            }`}
                                    >
                                        <m.icon size={16} aria-hidden="true" className={mode === m.id ? 'text-indigo-400' : 'opacity-80'} />
                                        <span className="font-semibold text-[11px]">{m.label}</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        {/* Mode-specific controls */}
                        <section className="space-y-4 pt-1">

                            {mode === 'merge' && (
                                <>
                                    <div className="flex items-center justify-between">
                                        <SectionLabel className="mb-0">Merge Queue</SectionLabel>
                                        <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">{files.length} files</span>
                                    </div>
                                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                                        {files.map((file, i) => (
                                            <div key={i} className="bg-zinc-900/60 border border-white/[0.08] p-3 rounded-xl flex items-center gap-3 group hover:border-indigo-500/30 transition-colors">
                                                <div className="w-9 h-9 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-lg flex items-center justify-center shrink-0">
                                                    <FileText size={18} aria-hidden="true" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs text-zinc-200 font-medium truncate">{file.file.name}</p>
                                                    <p className="text-[11px] text-zinc-400 font-mono tabular-nums">{file.size}</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    aria-label={`Remove ${file.file.name}`}
                                                    onClick={() => setFiles(f => {
                                                        const removed = f[i];
                                                        if (removed?.previewUrl) { try { URL.revokeObjectURL(removed.previewUrl); } catch { /* ignore */ } }
                                                        return f.filter((_, idx) => idx !== i);
                                                    })}
                                                    className="text-zinc-500 hover:text-red-400 p-1.5 hover:bg-red-500/10 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                >
                                                    <Trash2 size={14} aria-hidden="true" />
                                                </button>
                                            </div>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={triggerAddMergePdfs}
                                            className="w-full flex items-center justify-center gap-2 p-3 border border-white/10 border-dashed rounded-xl text-zinc-400 hover:text-indigo-300 hover:border-indigo-500/35 hover:bg-indigo-500/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <Plus size={16} aria-hidden="true" />
                                            <span className="text-xs font-semibold">Add More PDFs</span>
                                        </button>
                                    </div>
                                </>
                            )}

                            {mode === 'rotate' && (
                                <>
                                    <SectionLabel>Global Orientation</SectionLabel>
                                    <SegmentedControl
                                        ariaLabel="Global rotation angle"
                                        value={String(rotation) as '0' | '90' | '180' | '270'}
                                        onChange={(v) => setRotation(Number(v))}
                                        className="w-full grid grid-cols-4"
                                        options={[
                                            { id: '0', label: '0°' },
                                            { id: '90', label: '90°' },
                                            { id: '180', label: '180°' },
                                            { id: '270', label: '270°' },
                                        ]}
                                    />
                                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                                        Applies to <span className="text-zinc-200">selected pages</span> (or all, if none selected) on Process. Hover any page for single-page rotate.
                                    </p>
                                </>
                            )}

                            {mode === 'compress' && (
                                <>
                                    <SectionLabel>Compression Mode</SectionLabel>
                                    <div className="bg-zinc-900/50 border border-white/[0.08] p-4 rounded-2xl space-y-4">
                                        {/* Mode toggle */}
                                        <SegmentedControl
                                            ariaLabel="Compression mode"
                                            value={smartCompress ? 'quality' : 'max-size'}
                                            onChange={(v) => setSmartCompress(v === 'quality')}
                                            className="w-full grid grid-cols-2"
                                            options={[
                                                { id: 'max-size', label: 'Max Size' },
                                                { id: 'quality', label: 'Quality' },
                                            ]}
                                        />

                                        {!smartCompress ? (
                                            <>
                                                <SliderControl
                                                    label="Image Quality"
                                                    value={compressionQuality}
                                                    min={10}
                                                    max={100}
                                                    onChange={setCompressionQuality}
                                                    unit="%"
                                                />
                                                <p className="text-[11px] text-zinc-400 leading-relaxed">
                                                    Rasterizes pages to JPEG. Maximum size reduction — text will not be selectable.
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <SliderControl
                                                    label="Quality"
                                                    value={qualityLevel}
                                                    min={50}
                                                    max={100}
                                                    onChange={setQualityLevel}
                                                    unit="%"
                                                />
                                                <p className="text-[11px] text-zinc-400 leading-relaxed">
                                                    Preserves text, vectors &amp; image quality. Text stays copyable. Higher quality = gentler reduction; lower = smaller file.
                                                </p>
                                            </>
                                        )}
                                    </div>
                                </>
                            )}

                            {mode === 'reorder' && (
                                <>
                                    <SectionLabel>Page Sequencing</SectionLabel>
                                    <div className="bg-zinc-900/50 border border-white/[0.08] p-4 rounded-2xl flex flex-col gap-3">
                                        <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400">
                                            <span>Current Sequence</span>
                                            <button
                                                type="button"
                                                onClick={() => setReorderOrder(Array.from({ length: pageCount }, (_, i) => i))}
                                                className="text-indigo-400 hover:text-indigo-300 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            >
                                                Reset
                                            </button>
                                        </div>
                                        <div className="max-h-32 overflow-y-auto custom-scrollbar flex flex-wrap gap-1.5">
                                            {reorderOrder.map((idx, i) => (
                                                <span key={i} className="px-2 py-0.5 bg-zinc-900 border border-white/[0.08] rounded text-[11px] font-mono font-semibold tabular-nums text-zinc-300">
                                                    {idx + 1}
                                                </span>
                                            ))}
                                        </div>
                                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                                            Drag pages in the workspace to reorder. Changes reflected above.
                                        </p>
                                    </div>
                                </>
                            )}

                            {/* Selection tools for split/remove/rotate */}
                            {showSelectionTools && pageCount > 0 && (
                                <>
                                    <SectionLabel>Selection</SectionLabel>

                                    {/* Select all / Invert / Clear */}
                                    <div className="grid grid-cols-3 gap-2">
                                        <button
                                            type="button"
                                            onClick={selectAll}
                                            className="flex flex-col items-center gap-1 p-2 rounded-xl border border-white/[0.08] bg-zinc-900/60 text-zinc-400 hover:text-indigo-300 hover:border-indigo-500/35 transition-colors text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <CheckSquare size={14} aria-hidden="true" />
                                            All
                                        </button>
                                        <button
                                            type="button"
                                            onClick={invertSelection}
                                            className="flex flex-col items-center gap-1 p-2 rounded-xl border border-white/[0.08] bg-zinc-900/60 text-zinc-400 hover:text-indigo-300 hover:border-indigo-500/35 transition-colors text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <ToggleLeft size={14} aria-hidden="true" />
                                            Invert
                                        </button>
                                        <button
                                            type="button"
                                            onClick={deselectAll}
                                            className="flex flex-col items-center gap-1 p-2 rounded-xl border border-white/[0.08] bg-zinc-900/60 text-zinc-400 hover:text-red-400 hover:border-red-500/35 transition-colors text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                        >
                                            <Square size={14} aria-hidden="true" />
                                            Clear
                                        </button>
                                    </div>

                                    {/* Page range input */}
                                    <div className="space-y-1.5">
                                        <label htmlFor="docsuite-page-ranges" className="text-xs font-medium text-zinc-400 block">Page Ranges</label>
                                        <div className="flex gap-2">
                                            <input
                                                id="docsuite-page-ranges"
                                                type="text"
                                                placeholder="e.g. 1-3, 5, 7-9"
                                                value={rangeInput}
                                                onChange={(e) => setRangeInput(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && applyRange()}
                                                className="flex-1 bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 text-zinc-200 placeholder:text-zinc-600 font-mono"
                                            />
                                            <button
                                                type="button"
                                                onClick={applyRange}
                                                className="px-3 py-2 bg-indigo-500/15 border border-indigo-500/30 rounded-xl text-indigo-300 text-xs font-semibold hover:bg-indigo-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            >
                                                Apply
                                            </button>
                                        </div>
                                        {rangeError && <p className="text-xs text-red-400 font-medium">{rangeError}</p>}
                                        <p className="text-[11px] text-zinc-400 leading-relaxed">Combine ranges: <span className="text-zinc-300 font-mono">1-3, 5, 8-10</span></p>
                                    </div>

                                    {/* Stats */}
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="bg-zinc-900/60 p-3.5 rounded-xl border border-white/[0.08] flex flex-col items-center justify-center">
                                            <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider mb-1">Total</span>
                                            <span className="text-xl font-bold text-zinc-100 font-unbounded tabular-nums">{pageCount}</span>
                                        </div>
                                        <div className="bg-zinc-900/60 p-3.5 rounded-xl border border-white/[0.08] flex flex-col items-center justify-center">
                                            <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider mb-1">Active</span>
                                            <span className="text-xl font-bold text-indigo-400 font-unbounded tabular-nums">{selectedPages.length || 'ALL'}</span>
                                        </div>
                                    </div>
                                </>
                            )}

                        </section>

                        {/* Process / Download */}
                        <section className="pt-2 space-y-3">
                            {isDone ? (
                                <div className="space-y-3 animate-slide-up">
                                    <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3.5 flex items-center gap-3">
                                        <div className="w-9 h-9 bg-emerald-500/15 text-emerald-400 rounded-lg flex items-center justify-center shrink-0">
                                            <CheckCircle size={18} aria-hidden="true" />
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="text-xs font-semibold text-emerald-300">Process Ready</h4>
                                            <p className="text-[11px] text-zinc-400 mt-0.5">High quality output generated</p>
                                        </div>
                                    </div>

                                    {/* Before / after size — shown for compress mode */}
                                    {mode === 'compress' && resultBytes && files[0] && (() => {
                                        const origSize = files[0].file.size;
                                        const newSize = resultBytes.length;
                                        const savedPct = Math.round((1 - newSize / origSize) * 100);
                                        return (
                                            <div className="flex items-center justify-center gap-2.5 bg-zinc-900/60 border border-white/[0.08] rounded-xl px-3.5 py-2.5 tabular-nums">
                                                <span className="text-zinc-500 line-through text-xs font-mono">
                                                    {formatBytes(origSize)}
                                                </span>
                                                <span className="text-indigo-400 font-semibold">→</span>
                                                <span className="text-white font-semibold text-xs font-mono">
                                                    {formatBytes(newSize)}
                                                </span>
                                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${savedPct > 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}>
                                                    {savedPct > 0 ? `−${savedPct}%` : 'same size'}
                                                </span>
                                            </div>
                                        );
                                    })()}

                                    <Button type="button" className="w-full h-11" onClick={handleDownload}>
                                        <Download size={16} aria-hidden="true" /> Download PDF
                                    </Button>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            setIsDone(false);
                                            setShowingResult(false);
                                            const f = files[0]?.file;
                                            if (f && pageCount > 0) {
                                                try { await generateThumbnails(f, pageCount); } catch { /* ignore */ }
                                            }
                                        }}
                                        className="w-full py-2.5 text-zinc-400 hover:text-zinc-100 text-xs font-medium rounded-xl hover:bg-zinc-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    >
                                        Re-configure Settings
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {isProcessing && mode === 'compress' && compressionProgress ? (
                                        // Progress bar button for page-by-page image compression
                                        <div className="w-full h-12 bg-indigo-950 border border-indigo-500/40 rounded-xl overflow-hidden relative flex flex-col items-center justify-center gap-0.5 tabular-nums">
                                            <div
                                                className="absolute inset-0 bg-indigo-600 transition-all duration-200 origin-left"
                                                style={{ transform: `scaleX(${compressionProgress.current / compressionProgress.total})` }}
                                            />
                                            <span className="relative z-10 text-xs font-semibold text-white">
                                                Page {compressionProgress.current} / {compressionProgress.total}
                                            </span>
                                            <span className="relative z-10 text-[11px] text-indigo-100 opacity-90">
                                                {Math.round((compressionProgress.current / compressionProgress.total) * 100)}% complete
                                            </span>
                                        </div>
                                    ) : (
                                        <Button
                                            type="button"
                                            className="w-full h-11"
                                            onClick={handleProcess}
                                            disabled={isProcessing || files.length === 0}
                                            isLoading={isProcessing}
                                        >
                                            <Zap size={16} aria-hidden="true" /> Process Studio
                                        </Button>
                                    )}
                                    {isProcessing && (
                                        <div className="text-center">
                                            <p className="text-[11px] text-zinc-400 font-medium animate-pulse">
                                                {mode === 'compress' && compressionProgress
                                                    ? 'Compressing Pages...'
                                                    : 'Compiling Document Data...'}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </section>
                    </div>
                </ToolSidebar>

                {/* ── Main Workspace ── */}
                <ToolStage side="left" className="flex-col items-stretch justify-start p-0 md:p-0">
                    {/* Workspace toolbar */}
                    {(isSingleFileMode && pageCount > 0) || mode === 'merge' ? (
                        <div className="relative z-10 flex flex-wrap items-center gap-3 px-4 py-3 border-b border-white/[0.08] bg-zinc-950/75 backdrop-blur-sm shrink-0">
                            {mode === 'merge' ? (
                                <>
                                    <span className="text-xs font-semibold text-zinc-300 tabular-nums">
                                        {files.length} {files.length === 1 ? 'PDF queued' : 'PDFs queued'}
                                    </span>
                                    {(() => {
                                        const totalP = files.reduce((acc, fd) => {
                                            const key = fd.previewUrl || `${fd.file.name}-${fd.file.size}-${fd.file.lastModified}`;
                                            return acc + (mergeFileMeta[key]?.pageCount || 0);
                                        }, 0);
                                        return totalP > 0 ? (
                                            <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-white/[0.08] text-zinc-400 text-[11px] font-mono tabular-nums">
                                                {totalP} total pages
                                            </span>
                                        ) : null;
                                    })()}
                                    <div className="flex-1" />
                                    <span className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                                        <GripVertical size={13} aria-hidden="true" /> Drag cards to set merge order
                                    </span>
                                </>
                            ) : (
                                <>
                                    <span className="text-xs font-semibold text-zinc-300 tabular-nums">{pageCount} pages</span>
                                    {showingResult && resultBytes && (
                                        <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-medium">
                                            Output preview — matches download
                                        </span>
                                    )}
                                    {thumbnailsLoading && (
                                        <span className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-medium">
                                            <Loader2 size={12} className="animate-spin" aria-hidden="true" /> Loading previews...
                                        </span>
                                    )}
                                    <div className="flex-1" />
                                    {mode === 'reorder' && (
                                        <span className="text-[11px] text-indigo-300 font-medium flex items-center gap-1.5">
                                            <GripVertical size={13} aria-hidden="true" /> Drag to reorder
                                        </span>
                                    )}
                                    {showSelectionTools && (
                                        <span className="text-[11px] text-zinc-400">
                                            Click to select · double-click to preview{mode === 'rotate' ? ' · hover to rotate' : ''}
                                        </span>
                                    )}
                                    {!showSelectionTools && mode !== 'reorder' && (
                                        <span className="text-[11px] text-zinc-400">
                                            Double-click to preview
                                        </span>
                                    )}
                                </>
                            )}
                        </div>
                    ) : null}

                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
                        <div className="p-4 md:p-8 flex flex-wrap content-start justify-center gap-6">

                            {mode === 'merge' ? (
                                files.map((fileData, i) => {
                                    const metaKey = fileData.previewUrl || `${fileData.file.name}-${fileData.file.size}-${fileData.file.lastModified}`;
                                    const meta = mergeFileMeta[metaKey];
                                    const isDragOver = dragOverIndex === i;

                                    return (
                                        <div
                                            key={metaKey}
                                            draggable
                                            onDragStart={(e) => handleDragStart(e, i)}
                                            onDragOver={(e) => handleDragOver(e, i)}
                                            onDrop={(e) => handleDrop(e, i)}
                                            onDragEnd={handleDragEnd}
                                            className={`relative group transition-all duration-300 transform ${isMobile ? 'w-28' : 'w-44'} aspect-[3/4.5] rounded-2xl border-2 bg-zinc-900/60 backdrop-blur-xl shadow-xl overflow-hidden select-none cursor-grab active:cursor-grabbing ${isDragOver ? 'border-indigo-400 scale-105 shadow-indigo-500/20' : 'border-white/[0.08] hover:border-indigo-500/40 hover:-translate-y-1'}`}
                                        >
                                            <div className="absolute inset-0 p-2.5 pb-12 bg-zinc-950/75 flex items-center justify-center">
                                                {meta?.thumb ? (
                                                    <img
                                                        src={meta.thumb}
                                                        alt={`${fileData.file.name} cover`}
                                                        className="w-full h-full object-contain rounded-lg shadow-md"
                                                        draggable={false}
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center">
                                                        {!meta ? (
                                                            <Loader2 size={28} className="animate-spin text-indigo-400/70" aria-hidden="true" />
                                                        ) : (
                                                            <FileText size={isMobile ? 36 : 48} className="text-zinc-700" aria-hidden="true" />
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Top index badge + remove button */}
                                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-zinc-950/85 backdrop-blur-sm border border-white/10 text-[11px] font-mono font-bold text-indigo-300 z-10 pointer-events-none">
                                                #{i + 1}
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Remove ${fileData.file.name}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setFiles(f => {
                                                        const removed = f[i];
                                                        if (removed?.previewUrl) { try { URL.revokeObjectURL(removed.previewUrl); } catch { /* ignore */ } }
                                                        return f.filter((_, idx) => idx !== i);
                                                    });
                                                }}
                                                className={`absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-black/75 border border-white/15 text-zinc-300 hover:text-red-400 hover:border-red-500/40 transition-all ${isMobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                                            >
                                                <Trash2 size={12} aria-hidden="true" />
                                            </button>

                                            {/* Bottom file caption */}
                                            <div className="absolute bottom-0 left-0 right-0 py-2.5 px-3 bg-gradient-to-t from-black/95 via-black/80 to-transparent">
                                                <p className="text-xs font-semibold text-zinc-100 truncate" title={fileData.file.name}>
                                                    {fileData.file.name}
                                                </p>
                                                <p className="text-[10px] font-mono tabular-nums text-zinc-400 mt-0.5">
                                                    {meta?.pageCount ? `${meta.pageCount}p · ` : ''}{fileData.size}
                                                </p>
                                            </div>

                                            {isDragOver && (
                                                <div className="absolute inset-0 border-2 border-indigo-400 rounded-2xl pointer-events-none z-20" />
                                            )}
                                        </div>
                                    );
                                })
                            ) : Array.from({ length: mode === 'reorder' ? reorderOrder.length : (pageCount || files.length) }).map((_, i) => {
                                const originalIndex = mode === 'reorder' ? reorderOrder[i] : i;
                                const isSelected = selectedPages.includes(originalIndex);
                                const thumbSrc = thumbnails[originalIndex] || '';
                                const isDragOver = dragOverIndex === i;

                                return (
                                    <div
                                        key={`${mode}-${i}-${originalIndex}`}
                                        draggable={mode === 'reorder'}
                                        onDragStart={mode === 'reorder' ? (e) => handleDragStart(e, i) : undefined}
                                        onDragOver={mode === 'reorder' ? (e) => handleDragOver(e, i) : undefined}
                                        onDrop={mode === 'reorder' ? (e) => handleDrop(e, i) : undefined}
                                        onDragEnd={mode === 'reorder' ? handleDragEnd : undefined}
                                        className={`
                                            relative group transition-all duration-300 transform
                                            ${isMobile ? 'w-28' : 'w-44'} aspect-[3/4.5]
                                            rounded-2xl border-2 bg-zinc-900/60 backdrop-blur-xl shadow-xl overflow-hidden select-none
                                            ${isDragOver ? 'border-indigo-400 scale-105 shadow-indigo-500/20' : ''}
                                            ${isSelected && !isDragOver
                                                ? 'border-indigo-500 -translate-y-1.5 scale-[1.02] ring-4 ring-indigo-500/10 shadow-indigo-500/20'
                                                : !isDragOver ? 'border-white/[0.08] hover:border-indigo-500/40 hover:-translate-y-1' : ''
                                            }
                                            ${mode === 'reorder' ? 'cursor-grab active:cursor-grabbing' : ''}
                                        `}
                                    >
                                        {/* Full-card semantic button for selection/preview */}
                                        <button
                                            type="button"
                                            aria-label={mode === 'reorder' ? `Page ${originalIndex + 1} (drag to reorder, double-click to preview)` : `Page ${originalIndex + 1}${isSelected ? ' (selected)' : ''}`}
                                            aria-pressed={mode !== 'reorder' ? isSelected : undefined}
                                            onClick={() => {
                                                if (mode === 'reorder') return;
                                                togglePageSelection(originalIndex);
                                            }}
                                            onDoubleClick={() => {
                                                if (files[0]?.file && pageCount > 0) openPreview(originalIndex);
                                            }}
                                            className="absolute inset-0 w-full h-full z-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/80"
                                        >
                                            {/* Thumbnail or placeholder */}
                                            <div className="absolute inset-0">
                                                {thumbSrc ? (
                                                    <img
                                                        src={thumbSrc}
                                                        alt={`Page ${originalIndex + 1}`}
                                                        className={`w-full h-full object-cover transition-all duration-300 ${isSelected ? 'opacity-80' : 'opacity-100'}`}
                                                        style={previewAngle(originalIndex) !== 0 ? { transform: `rotate(${previewAngle(originalIndex)}deg) scale(${previewAngle(originalIndex) % 180 !== 0 ? 0.72 : 1})`, transformOrigin: 'center' } : undefined}
                                                        draggable={false}
                                                    />
                                                ) : (
                                                    <div className={`w-full h-full flex items-center justify-center ${isSelected ? 'bg-indigo-500/5' : 'bg-zinc-900/40'}`}>
                                                        <FileText
                                                            size={isMobile ? 36 : 48}
                                                            aria-hidden="true"
                                                            className={`transition-all duration-300 ${isSelected ? 'text-indigo-400' : 'text-zinc-700'}`}
                                                        />
                                                    </div>
                                                )}
                                            </div>

                                            {/* Overlay on selected */}
                                            {isSelected && (
                                                <div className="absolute inset-0 bg-indigo-500/10 pointer-events-none" />
                                            )}

                                            {/* Page number label */}
                                            <div className={`absolute bottom-0 left-0 right-0 py-2 px-2 flex flex-col items-center gap-0.5
                                                ${thumbSrc ? 'bg-gradient-to-t from-black/85 to-transparent' : ''}`}>
                                                <span className={`text-[11px] font-semibold uppercase tracking-wider ${isSelected ? 'text-indigo-300' : 'text-zinc-400'}`}>Page</span>
                                                <span className={`text-sm font-bold font-unbounded tabular-nums leading-none ${isSelected ? 'text-white' : 'text-zinc-300'}`}>{originalIndex + 1}</span>
                                            </div>
                                        </button>

                                        {/* Checkmark badge */}
                                        {isSelected && (
                                            <div className="absolute top-2 right-2 bg-indigo-500 text-white rounded-full p-1 shadow-[0_0_12px_rgba(99,102,241,0.5)] animate-scale-in pointer-events-none z-10">
                                                <CheckCircle size={12} strokeWidth={3} aria-hidden="true" />
                                            </div>
                                        )}

                                        {/* Drag handle indicator for reorder */}
                                        {mode === 'reorder' && (
                                            <div className="absolute top-2 left-2 text-zinc-500 group-hover:text-zinc-300 transition-colors pointer-events-none z-10">
                                                <GripVertical size={14} aria-hidden="true" />
                                            </div>
                                        )}

                                        {/* Preview button on hover — top-LEFT so it never covers the selection checkmark (top-right) */}
                                        {files[0]?.file && pageCount > 0 && mode !== 'reorder' && (
                                            <button
                                                type="button"
                                                aria-label={`Preview page ${originalIndex + 1}`}
                                                onClick={(e) => { e.stopPropagation(); openPreview(originalIndex); }}
                                                className={`absolute top-2 left-2 z-10 p-1.5 rounded-lg backdrop-blur-sm border transition-opacity duration-200 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${isMobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} ${isSelected ? 'bg-indigo-500/20 border-indigo-500/35 text-indigo-200' : 'bg-black/60 border-white/15 text-zinc-300 hover:text-white'}`}
                                            >
                                                <Maximize2 size={12} aria-hidden="true" />
                                            </button>
                                        )}

                                        {/* Single-page quick rotate (rotate mode, on hover) */}
                                        {mode === 'rotate' && (
                                            <div
                                                className={`absolute bottom-14 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 transition-opacity duration-200 ${isMobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <button
                                                    type="button"
                                                    aria-label={`Rotate page ${originalIndex + 1} 90 degrees left`}
                                                    onClick={() => rotateSinglePage(originalIndex, -90)}
                                                    title="Rotate this page 90° left"
                                                    className="p-1.5 rounded-lg bg-black/70 backdrop-blur-sm border border-white/15 text-zinc-200 hover:text-white hover:border-indigo-500/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                >
                                                    <RotateCcw size={12} aria-hidden="true" />
                                                </button>
                                                <span className="px-1.5 py-1 rounded-md bg-black/70 backdrop-blur-sm border border-white/15 text-[11px] font-semibold font-mono tabular-nums text-indigo-300 min-w-[38px] text-center">
                                                    {previewAngle(originalIndex)}°
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label={`Rotate page ${originalIndex + 1} 90 degrees right`}
                                                    onClick={() => rotateSinglePage(originalIndex, 90)}
                                                    title="Rotate this page 90° right"
                                                    className="p-1.5 rounded-lg bg-black/70 backdrop-blur-sm border border-white/15 text-zinc-200 hover:text-white hover:border-indigo-500/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                                >
                                                    <RotateCw size={12} aria-hidden="true" />
                                                </button>
                                            </div>
                                        )}

                                        {/* Drag-over indicator */}
                                        {isDragOver && (
                                            <div className="absolute inset-0 border-2 border-indigo-400 rounded-2xl pointer-events-none z-20" />
                                        )}
                                    </div>
                                );
                            })}

                            {/* Add document button for merge mode */}
                            {mode === 'merge' && (
                                <button
                                    type="button"
                                    onClick={triggerAddMergePdfs}
                                    className={`${isMobile ? 'w-28' : 'w-44'} aspect-[3/4.5] rounded-2xl border-2 border-dashed border-white/10 hover:border-indigo-500/40 hover:bg-indigo-500/5 flex flex-col items-center justify-center text-zinc-500 hover:text-indigo-300 transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60`}
                                >
                                    <div className="p-3.5 rounded-xl bg-zinc-900/70 mb-2.5 group-hover:scale-105 group-hover:bg-indigo-500/10 transition-all">
                                        <FilePlus size={28} aria-hidden="true" />
                                    </div>
                                    <div className="flex flex-col items-center gap-0.5">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider">Add</span>
                                        <span className="text-xs font-bold font-unbounded">Document</span>
                                    </div>
                                </button>
                            )}
                        </div>
                    </div>
                </ToolStage>
            </ToolWorkspace>
        </>
    );
};
