import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import {
    FilePenLine, MousePointer2, Pen, Highlighter, Type, Square, ArrowUpRight,
    PenTool, ImagePlus, Undo2, Redo2, Download, RotateCw, Trash2, Plus,
    ArrowUp, ArrowDown, ZoomIn, ZoomOut, ShieldCheck, Zap, Layers, FilePlus2, X, ChevronDown, ChevronRight
} from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { getPdfDocument } from '../../utils/pdfWorker';

type EditorTool = 'select' | 'pen' | 'highlighter' | 'text' | 'rect' | 'arrow' | 'signature';

interface PageState {
    id: string;
    sourceIndex: number | null; // null = blank A4 page
    rotation: number; // 0, 90, 180, 270
    width: number;  // PDF points
    height: number; // PDF points
}

interface Point { x: number; y: number; } // normalized 0..1 relative to page

type Annotation =
    | { id: string; pageId: string; type: 'pen' | 'highlighter'; points: Point[]; color: string; size: number }
    | { id: string; pageId: string; type: 'text'; x: number; y: number; text: string; color: string; fontSize: number }
    | { id: string; pageId: string; type: 'rect' | 'arrow'; x1: number; y1: number; x2: number; y2: number; color: string; size: number }
    | { id: string; pageId: string; type: 'image'; x: number; y: number; w: number; h: number; dataUrl: string };

const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#6366f1', '#111827', '#ffffff'];

function hexToRgb(hex: string) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16) || 0;
    return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function parsePageRange(spec: string, totalPages: number): Set<number> {
    const trimmed = spec.trim().toLowerCase();
    const out = new Set<number>();
    if (!trimmed || trimmed === 'all') {
        for (let i = 0; i < totalPages; i++) out.add(i);
        return out;
    }
    for (const part of trimmed.split(',')) {
        const p = part.trim();
        if (!p) continue;
        if (p.includes('-')) {
            const [aStr, bStr] = p.split('-');
            const a = Math.max(1, parseInt(aStr, 10) || 1);
            const b = Math.min(totalPages, parseInt(bStr, 10) || totalPages);
            for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
                if (i >= 1 && i <= totalPages) out.add(i - 1);
            }
        } else {
            const n = parseInt(p, 10);
            if (n >= 1 && n <= totalPages) out.add(n - 1);
        }
    }
    return out;
}

export default function PdfEditor() {
    const { file, select, clear } = useToolFile();
    const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
    const [pdfProxy, setPdfProxy] = useState<Awaited<ReturnType<typeof getPdfDocument>> | null>(null);
    const [pages, setPages] = useState<PageState[]>([]);
    const [activePageId, setActivePageId] = useState<string | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [activeTool, setActiveTool] = useState<EditorTool>('pen');
    const [color, setColor] = useState('#ef4444');
    const [strokeSize, setStrokeSize] = useState(3);
    const [fontSize, setFontSize] = useState(16);
    const [zoom, setZoom] = useState(1);

    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const [redoStack, setRedoStack] = useState<Annotation[][]>([]);
    const [undoStack, setUndoStack] = useState<Annotation[][]>([]);
    const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);

    // Drawing / placing state
    const [draftAnn, setDraftAnn] = useState<Annotation | null>(null);
    const [dragAnn, setDragAnn] = useState<{
        id: string;
        mode: 'move' | 'resize';
        startPt: Point;
        orig: Annotation;
        snapshot: Annotation[];
        moved: boolean;
    } | null>(null);
    const [pendingSignature, setPendingSignature] = useState<string | null>(null);
    const [showSignModal, setShowSignModal] = useState(false);
    const [pendingTextPt, setPendingTextPt] = useState<Point | null>(null);
    const [textModalValue, setTextModalValue] = useState('Approved');

    // Watermark
    const [watermarkOpen, setWatermarkOpen] = useState(true);
    const [wmEnabled, setWmEnabled] = useState(false);
    const [wmText, setWmText] = useState('CONFIDENTIAL');
    const [wmColor, setWmColor] = useState('#D03030');
    const [wmSize, setWmSize] = useState(64);
    const [wmOpacity, setWmOpacity] = useState(18);
    const [wmAngle, setWmAngle] = useState(-35);
    const [wmPages, setWmPages] = useState('all');

    // Metadata
    const [metaTitle, setMetaTitle] = useState('');
    const [metaAuthor, setMetaAuthor] = useState('');
    const [exporting, setExporting] = useState(false);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const overlayRef = useRef<SVGSVGElement>(null);
    const signCanvasRef = useRef<HTMLCanvasElement>(null);
    const signDrawing = useRef(false);

    // Load PDF when file is selected
    useEffect(() => {
        if (!file) {
            setPdfBytes(null);
            setPdfProxy(null);
            setPages([]);
            setActivePageId(null);
            setAnnotations([]);
            setLoadError(null);
            return;
        }
        let cancelled = false;
        file.file.arrayBuffer().then(async (buf) => {
            if (cancelled) return;
            const bytes = new Uint8Array(buf);
            setPdfBytes(bytes);
            if (file.file.name === '__blank__.pdf' && bytes.length === 0) {
                const blankPage: PageState = { id: 'p-1', sourceIndex: null, rotation: 0, width: 595, height: 842 };
                setPages([blankPage]);
                setActivePageId('p-1');
                setPdfProxy(null);
                setLoadError(null);
                return;
            }
            const doc = await getPdfDocument(bytes, 'pdf-editor');
            if (cancelled) return;
            setPdfProxy(doc);
            const loadedPages: PageState[] = [];
            for (let i = 1; i <= doc.numPages; i++) {
                const p = await doc.getPage(i);
                const vp = p.getViewport({ scale: 1 });
                loadedPages.push({
                    id: `p-${i}-${Date.now()}`,
                    sourceIndex: i - 1,
                    rotation: 0,
                    width: vp.width,
                    height: vp.height,
                });
            }
            if (!cancelled) {
                setPages(loadedPages);
                setActivePageId(loadedPages[0]?.id ?? null);
                setAnnotations([]);
                setUndoStack([]);
                setRedoStack([]);
                setLoadError(null);
            }
        }).catch(() => {
            if (!cancelled) setLoadError('Could not open this PDF. It may be corrupted or password-protected.');
        });
        return () => { cancelled = true; };
    }, [file]);

    const activePage = pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;

    // Render active page to canvas
    useEffect(() => {
        if (!activePage || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const renderScale = 1.5 * zoom;
        const isRotated = activePage.rotation % 180 !== 0;
        const baseW = isRotated ? activePage.height : activePage.width;
        const baseH = isRotated ? activePage.width : activePage.height;

        if (activePage.sourceIndex === null || !pdfProxy) {
            canvas.width = Math.round(baseW * renderScale);
            canvas.height = Math.round(baseH * renderScale);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            return;
        }

        let cancelled = false;
        let renderTask: { cancel?: () => void; promise: Promise<void> } | null = null;
        pdfProxy.getPage(activePage.sourceIndex + 1).then((page) => {
            if (cancelled) return;
            const vp = page.getViewport({ scale: renderScale, rotation: activePage.rotation });
            canvas.width = Math.round(vp.width);
            canvas.height = Math.round(vp.height);
            renderTask = page.render({ canvasContext: ctx, viewport: vp, canvas });
            return renderTask.promise;
        }).catch(() => { /* ignore cancelled render */ });

        return () => {
            cancelled = true;
            renderTask?.cancel?.();
        };
    }, [activePage, pdfProxy, zoom]);

    const pushAnnotations = useCallback((next: Annotation[]) => {
        setUndoStack((u) => [...u.slice(-24), annotations]);
        setRedoStack([]);
        setAnnotations(next);
    }, [annotations]);

    const undo = () => {
        if (undoStack.length === 0) return;
        const prev = undoStack[undoStack.length - 1];
        setUndoStack((u) => u.slice(0, -1));
        setRedoStack((r) => [...r, annotations]);
        setAnnotations(prev);
    };

    const redo = () => {
        if (redoStack.length === 0) return;
        const next = redoStack[redoStack.length - 1];
        setRedoStack((r) => r.slice(0, -1));
        setUndoStack((u) => [...u, annotations]);
        setAnnotations(next);
    };

    const getNormPoint = (e: React.PointerEvent<SVGSVGElement>): Point => {
        const rect = e.currentTarget.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
            y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
        };
    };

    const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
        if (!activePage) return;
        const pt = getNormPoint(e);

        if (activeTool === 'select') {
            setSelectedAnnId(null);
            return;
        }
        if (activeTool === 'signature' && pendingSignature) {
            const ann: Annotation = {
                id: `ann-${Date.now()}`,
                pageId: activePage.id,
                type: 'image',
                x: Math.max(0, pt.x - 0.12),
                y: Math.max(0, pt.y - 0.05),
                w: 0.24,
                h: 0.1,
                dataUrl: pendingSignature,
            };
            pushAnnotations([...annotations, ann]);
            setSelectedAnnId(ann.id);
            setActiveTool('select');
            return;
        }
        if (activeTool === 'text') {
            setTextModalValue('Approved');
            setPendingTextPt(pt);
            return;
        }
        if (activeTool === 'pen' || activeTool === 'highlighter') {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDraftAnn({
                id: `ann-${Date.now()}`,
                pageId: activePage.id,
                type: activeTool,
                points: [pt],
                color,
                size: activeTool === 'highlighter' ? Math.max(12, strokeSize * 4) : strokeSize,
            });
        } else if (activeTool === 'rect' || activeTool === 'arrow') {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDraftAnn({
                id: `ann-${Date.now()}`,
                pageId: activePage.id,
                type: activeTool,
                x1: pt.x,
                y1: pt.y,
                x2: pt.x,
                y2: pt.y,
                color,
                size: strokeSize,
            });
        }
    };

    const startDragAnn = (e: React.PointerEvent<SVGElement>, ann: Annotation, mode: 'move' | 'resize') => {
        if (activeTool !== 'select') return;
        e.stopPropagation();
        setSelectedAnnId(ann.id);
        overlayRef.current?.setPointerCapture(e.pointerId);
        const rect = overlayRef.current?.getBoundingClientRect();
        if (!rect) return;
        const startPt = {
            x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
            y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
        };
        setDragAnn({ id: ann.id, mode, startPt, orig: ann, snapshot: annotations, moved: false });
    };

    const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
        const pt = getNormPoint(e);
        if (dragAnn) {
            const dx = pt.x - dragAnn.startPt.x;
            const dy = pt.y - dragAnn.startPt.y;
            const orig = dragAnn.orig;
            setAnnotations((prev) =>
                prev.map((a) => {
                    if (a.id !== dragAnn.id) return a;
                    if (dragAnn.mode === 'resize' && orig.type === 'image') {
                        return {
                            ...orig,
                            w: Math.max(0.04, Math.min(1 - orig.x, orig.w + dx)),
                            h: Math.max(0.03, Math.min(1 - orig.y, orig.h + dy)),
                        };
                    }
                    if (orig.type === 'image') {
                        return {
                            ...orig,
                            x: Math.max(0, Math.min(1 - orig.w, orig.x + dx)),
                            y: Math.max(0, Math.min(1 - orig.h, orig.y + dy)),
                        };
                    }
                    if (orig.type === 'text') {
                        return {
                            ...orig,
                            x: Math.max(0, Math.min(0.96, orig.x + dx)),
                            y: Math.max(0.02, Math.min(0.98, orig.y + dy)),
                        };
                    }
                    if (orig.type === 'rect' || orig.type === 'arrow') {
                        return {
                            ...orig,
                            x1: orig.x1 + dx,
                            y1: orig.y1 + dy,
                            x2: orig.x2 + dx,
                            y2: orig.y2 + dy,
                        };
                    }
                    if (orig.type === 'pen' || orig.type === 'highlighter') {
                        return {
                            ...orig,
                            points: orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
                        };
                    }
                    return a;
                })
            );
            if (!dragAnn.moved && (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002)) {
                setDragAnn((d) => (d ? { ...d, moved: true } : null));
            }
            return;
        }
        if (!draftAnn) return;
        if (draftAnn.type === 'pen' || draftAnn.type === 'highlighter') {
            setDraftAnn({ ...draftAnn, points: [...draftAnn.points, pt] });
        } else if (draftAnn.type === 'rect' || draftAnn.type === 'arrow') {
            setDraftAnn({ ...draftAnn, x2: pt.x, y2: pt.y });
        }
    };

    const onPointerUp = () => {
        if (dragAnn) {
            if (dragAnn.moved) {
                setUndoStack((u) => [...u.slice(-24), dragAnn.snapshot]);
                setRedoStack([]);
            }
            setDragAnn(null);
            return;
        }
        if (!draftAnn) return;
        pushAnnotations([...annotations, draftAnn]);
        setDraftAnn(null);
    };

    const insertImageFile = (f: File) => {
        if (!activePage) return;
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = String(reader.result || '');
            const ann: Annotation = {
                id: `ann-${Date.now()}`,
                pageId: activePage.id,
                type: 'image',
                x: 0.25,
                y: 0.25,
                w: 0.35,
                h: 0.22,
                dataUrl,
            };
            pushAnnotations([...annotations, ann]);
            setSelectedAnnId(ann.id);
            setActiveTool('select');
        };
        reader.readAsDataURL(f);
    };

    const addBlankPage = () => {
        const newPage: PageState = {
            id: `p-blank-${Date.now()}`,
            sourceIndex: null,
            rotation: 0,
            width: 595,
            height: 842,
        };
        setPages((prev) => [...prev, newPage]);
        setActivePageId(newPage.id);
    };

    const rotatePage = (id: string) => {
        setPages((prev) => prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p)));
    };

    const movePage = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= pages.length) return;
        setPages((prev) => {
            const copy = [...prev];
            const [item] = copy.splice(idx, 1);
            copy.splice(target, 0, item);
            return copy;
        });
    };

    const deletePage = (id: string) => {
        if (pages.length <= 1) return;
        setPages((prev) => {
            const next = prev.filter((p) => p.id !== id);
            if (activePageId === id) setActivePageId(next[0]?.id ?? null);
            return next;
        });
    };

    const startBlankDocument = () => {
        const blank = new File([], '__blank__.pdf', { type: 'application/pdf' });
        select({ file: blank, previewUrl: '', type: 'application/pdf', size: '0 B' });
    };

    const exportPdf = async () => {
        if (pages.length === 0) return;
        setExporting(true);
        try {
            const outDoc = await PDFDocument.create();
            if (metaTitle.trim()) outDoc.setTitle(metaTitle.trim());
            if (metaAuthor.trim()) outDoc.setAuthor(metaAuthor.trim());

            const srcDoc = pdfBytes && pdfBytes.length > 0 ? await PDFDocument.load(pdfBytes, { ignoreEncryption: true }) : null;
            const helv = await outDoc.embedFont(StandardFonts.Helvetica);
            const helvBold = await outDoc.embedFont(StandardFonts.HelveticaBold);
            const wmPageSet = parsePageRange(wmPages, pages.length);

            for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
                const pState = pages[pageIdx];
                let page;
                if (srcDoc && pState.sourceIndex !== null) {
                    const [copied] = await outDoc.copyPages(srcDoc, [pState.sourceIndex]);
                    if (pState.rotation !== 0) {
                        const existing = copied.getRotation().angle;
                        copied.setRotation(degrees((existing + pState.rotation) % 360));
                    }
                    page = outDoc.addPage(copied);
                } else {
                    page = outDoc.addPage([pState.width, pState.height]);
                }

                const { width, height } = page.getSize();
                const pageAnns = annotations.filter((a) => a.pageId === pState.id);

                for (const ann of pageAnns) {
                    if (ann.type === 'pen' || ann.type === 'highlighter') {
                        const c = hexToRgb(ann.color);
                        const opacity = ann.type === 'highlighter' ? 0.35 : 1;
                        const thickness = ann.type === 'highlighter' ? Math.max(8, ann.size * 0.7) : ann.size;
                        for (let i = 1; i < ann.points.length; i++) {
                            const a = ann.points[i - 1];
                            const b = ann.points[i];
                            page.drawLine({
                                start: { x: a.x * width, y: (1 - a.y) * height },
                                end: { x: b.x * width, y: (1 - b.y) * height },
                                thickness,
                                color: c,
                                opacity,
                            });
                        }
                    } else if (ann.type === 'text') {
                        page.drawText(ann.text, {
                            x: ann.x * width,
                            y: (1 - ann.y) * height - ann.fontSize,
                            size: ann.fontSize,
                            font: helv,
                            color: hexToRgb(ann.color),
                        });
                    } else if (ann.type === 'rect') {
                        const rx = Math.min(ann.x1, ann.x2) * width;
                        const ry = (1 - Math.max(ann.y1, ann.y2)) * height;
                        const rw = Math.abs(ann.x2 - ann.x1) * width;
                        const rh = Math.abs(ann.y2 - ann.y1) * height;
                        page.drawRectangle({
                            x: rx,
                            y: ry,
                            width: rw,
                            height: rh,
                            borderColor: hexToRgb(ann.color),
                            borderWidth: ann.size,
                        });
                    } else if (ann.type === 'arrow') {
                        page.drawLine({
                            start: { x: ann.x1 * width, y: (1 - ann.y1) * height },
                            end: { x: ann.x2 * width, y: (1 - ann.y2) * height },
                            thickness: ann.size,
                            color: hexToRgb(ann.color),
                        });
                    } else if (ann.type === 'image') {
                        const base64 = ann.dataUrl.split(',')[1] ?? '';
                        const bin = atob(base64);
                        const imgBytes = new Uint8Array(bin.length);
                        for (let i = 0; i < bin.length; i++) imgBytes[i] = bin.charCodeAt(i);
                        const embedded = ann.dataUrl.startsWith('data:image/png')
                            ? await outDoc.embedPng(imgBytes)
                            : await outDoc.embedJpg(imgBytes);
                        page.drawImage(embedded, {
                            x: ann.x * width,
                            y: (1 - ann.y - ann.h) * height,
                            width: ann.w * width,
                            height: ann.h * height,
                        });
                    }
                }

                if (wmEnabled && wmText.trim() && wmPageSet.has(pageIdx)) {
                    const rad = (-wmAngle * Math.PI) / 180;
                    const tw = helvBold.widthOfTextAtSize(wmText.trim(), wmSize);
                    const th = wmSize * 0.35;
                    page.drawText(wmText.trim(), {
                        x: width / 2 - (tw / 2) * Math.cos(rad) + th * Math.sin(rad),
                        y: height / 2 - (tw / 2) * Math.sin(rad) - th * Math.cos(rad),
                        size: wmSize,
                        font: helvBold,
                        color: hexToRgb(wmColor),
                        opacity: wmOpacity / 100,
                        rotate: degrees(-wmAngle),
                    });
                }
            }

            const outBytes = await outDoc.save();
            const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const base = (file?.file.name || 'document').replace(/\.pdf$/i, '');
            a.download = base === '__blank__' ? 'document-edited.pdf' : `${base}-edited.pdf`;
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setExporting(false);
        }
    };

    const pageAnnotations = activePage ? annotations.filter((a) => a.pageId === activePage.id) : [];
    const displayAnns = draftAnn && draftAnn.pageId === activePage?.id ? [...pageAnnotations, draftAnn] : pageAnnotations;

    return (
        <ToolShell
            icon={FilePenLine}
            title="PDF Editor"
            description="Draw, highlight, add text, sign, reorder, rotate, and export PDFs locally."
            file={file}
            accept=".pdf,application/pdf"
            uploadLabel="Add a PDF to edit"
            uploadDescription="Drag & drop, browse, or Ctrl+V paste — 0 server bytes"
            onFileSelect={select}
            error={loadError}
            headerExtra={
                <button
                    type="button"
                    onClick={startBlankDocument}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 hover:border-indigo-500/40 text-zinc-200 hover:text-white transition-all"
                >
                    <FilePlus2 size={14} className="text-indigo-400" />
                    <span>Start with Blank A4 Page</span>
                </button>
            }
            features={[
                { icon: PenTool, label: 'Annotate & Sign', desc: 'Pen, Text & Signatures' },
                { icon: Layers, label: 'Page Control', desc: 'Reorder, Rotate & Add' },
                { icon: Zap, label: 'Instant Export', desc: 'Standard PDF via pdf-lib' },
                { icon: ShieldCheck, label: 'On-Device', desc: '0 Server Uploads' },
            ]}
        >
            <div className="h-full min-h-0 flex flex-col gap-3">
                {/* Top Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/80 border border-zinc-800 rounded-2xl px-3 py-2 shrink-0">
                    <div className="flex flex-wrap items-center gap-1">
                        {([
                            { id: 'select', icon: MousePointer2, label: 'Select' },
                            { id: 'pen', icon: Pen, label: 'Pen' },
                            { id: 'highlighter', icon: Highlighter, label: 'Highlight' },
                            { id: 'text', icon: Type, label: 'Text' },
                            { id: 'rect', icon: Square, label: 'Box' },
                            { id: 'arrow', icon: ArrowUpRight, label: 'Arrow' },
                        ] as const).map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setActiveTool(t.id)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                    activeTool === t.id
                                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                                }`}
                            >
                                <t.icon size={14} />
                                <span className="hidden sm:inline">{t.label}</span>
                            </button>
                        ))}

                        <button
                            type="button"
                            onClick={() => setShowSignModal(true)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                activeTool === 'signature'
                                    ? 'bg-indigo-600 text-white'
                                    : 'text-zinc-300 hover:text-white bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40'
                            }`}
                        >
                            <PenTool size={14} className="text-indigo-400" />
                            <span>Sign</span>
                        </button>

                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40 cursor-pointer">
                            <ImagePlus size={14} className="text-indigo-400" />
                            <span className="hidden md:inline">Image</span>
                            <input
                                type="file"
                                accept="image/png,image/jpeg"
                                className="hidden"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) insertImageFile(f);
                                    e.target.value = '';
                                }}
                            />
                        </label>
                    </div>

                    {/* Colors & Undo/Zoom/Export */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-zinc-950 border border-zinc-800">
                            {COLORS.map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setColor(c)}
                                    className={`w-4 h-4 rounded-full border transition-transform ${color === c ? 'scale-125 border-white' : 'border-zinc-700'}`}
                                    style={{ backgroundColor: c }}
                                    aria-label={`Color ${c}`}
                                />
                            ))}
                        </div>

                        <div className="flex items-center gap-1">
                            <button type="button" onClick={undo} disabled={undoStack.length === 0} className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 disabled:opacity-35" title="Undo"><Undo2 size={14} /></button>
                            <button type="button" onClick={redo} disabled={redoStack.length === 0} className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 disabled:opacity-35" title="Redo"><Redo2 size={14} /></button>
                        </div>

                        <div className="hidden xl:flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-xl px-2 py-1 text-xs text-zinc-300">
                            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))}><ZoomOut size={13} /></button>
                            <span className="w-10 text-center font-mono">{Math.round(zoom * 100)}%</span>
                            <button type="button" onClick={() => setZoom((z) => Math.min(2, z + 0.15))}><ZoomIn size={13} /></button>
                        </div>

                        <button
                            type="button"
                            onClick={exportPdf}
                            disabled={exporting}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 disabled:opacity-50"
                        >
                            <Download size={14} />
                            <span>{exporting ? 'Exporting...' : 'Export PDF'}</span>
                        </button>
                    </div>
                </div>

                {/* 3-Pane Workspace */}
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
                    {/* Left: Pages */}
                    <div className="lg:col-span-2 min-h-0 flex flex-col bg-zinc-900/70 border border-zinc-800 rounded-2xl overflow-hidden">
                        <div className="px-3 py-2.5 border-b border-zinc-800 flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Pages ({pages.length})</span>
                            <button type="button" onClick={addBlankPage} title="Insert blank page" className="p-1 rounded-lg bg-zinc-950 border border-zinc-800 text-indigo-400 hover:text-white">
                                <Plus size={13} />
                            </button>
                        </div>
                        <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-2">
                            {pages.map((p, idx) => (
                                <div
                                    key={p.id}
                                    onClick={() => setActivePageId(p.id)}
                                    className={`p-2.5 rounded-xl border cursor-pointer transition-all space-y-2 ${
                                        activePage?.id === p.id
                                            ? 'bg-indigo-500/15 border-indigo-500/45 text-white'
                                            : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                                    }`}
                                >
                                    <div className="flex items-center justify-between text-xs font-semibold">
                                        <span>Page {idx + 1}</span>
                                        {p.rotation > 0 && <span className="text-[10px] text-indigo-300">{p.rotation}°</span>}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button type="button" onClick={(e) => { e.stopPropagation(); movePage(idx, -1); }} disabled={idx === 0} className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30"><ArrowUp size={11} /></button>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); movePage(idx, 1); }} disabled={idx === pages.length - 1} className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30"><ArrowDown size={11} /></button>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); rotatePage(p.id); }} className="p-1 rounded bg-zinc-900 hover:bg-zinc-800"><RotateCw size={11} /></button>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); deletePage(p.id); }} disabled={pages.length <= 1} className="p-1 rounded bg-zinc-900 hover:bg-red-500/20 text-red-400 disabled:opacity-30 ml-auto"><Trash2 size={11} /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Center: Canvas + SVG Overlay */}
                    <div className="lg:col-span-8 min-h-0 overflow-auto bg-zinc-950 border border-zinc-800 rounded-2xl flex items-start justify-center p-6">
                        {activePage && (
                            <div className="relative shadow-2xl border border-zinc-800 bg-white inline-block">
                                <canvas ref={canvasRef} className="block max-w-full h-auto" />
                                <svg
                                    ref={overlayRef}
                                    viewBox="0 0 1000 1000"
                                    preserveAspectRatio="none"
                                    onPointerDown={onPointerDown}
                                    onPointerMove={onPointerMove}
                                    onPointerUp={onPointerUp}
                                    className={`absolute inset-0 w-full h-full touch-none ${
                                        activeTool === 'select' ? 'cursor-default' : 'cursor-crosshair'
                                    }`}
                                >
                                    {displayAnns.map((ann) => {
                                        const isSel = ann.id === selectedAnnId;
                                        if (ann.type === 'pen' || ann.type === 'highlighter') {
                                            const pts = ann.points.map((pt) => `${pt.x * 1000},${pt.y * 1000}`).join(' ');
                                            return (
                                                <polyline
                                                    key={ann.id}
                                                    points={pts}
                                                    fill="none"
                                                    stroke={ann.color}
                                                    strokeWidth={ann.size * 1.5}
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeOpacity={ann.type === 'highlighter' ? 0.35 : 1}
                                                    className={activeTool === 'select' ? 'cursor-move' : ''}
                                                    onPointerDown={(e) => startDragAnn(e, ann, 'move')}
                                                />
                                            );
                                        }
                                        if (ann.type === 'text') {
                                            return (
                                                <g key={ann.id} className={activeTool === 'select' ? 'cursor-move' : ''} onPointerDown={(e) => startDragAnn(e, ann, 'move')}>
                                                    <text
                                                        x={ann.x * 1000}
                                                        y={ann.y * 1000}
                                                        fill={ann.color}
                                                        fontSize={ann.fontSize * 1.4}
                                                        fontFamily="sans-serif"
                                                        className="select-none"
                                                    >
                                                        {ann.text}
                                                    </text>
                                                    {isSel && (
                                                        <circle
                                                            cx={ann.x * 1000}
                                                            cy={ann.y * 1000}
                                                            r={5}
                                                            fill="#6366f1"
                                                        />
                                                    )}
                                                </g>
                                            );
                                        }
                                        if (ann.type === 'rect') {
                                            return (
                                                <rect
                                                    key={ann.id}
                                                    x={Math.min(ann.x1, ann.x2) * 1000}
                                                    y={Math.min(ann.y1, ann.y2) * 1000}
                                                    width={Math.abs(ann.x2 - ann.x1) * 1000}
                                                    height={Math.abs(ann.y2 - ann.y1) * 1000}
                                                    fill="none"
                                                    stroke={ann.color}
                                                    strokeWidth={ann.size * 1.5}
                                                    className={activeTool === 'select' ? 'cursor-move' : ''}
                                                    onPointerDown={(e) => startDragAnn(e, ann, 'move')}
                                                />
                                            );
                                        }
                                        if (ann.type === 'arrow') {
                                            return (
                                                <line
                                                    key={ann.id}
                                                    x1={ann.x1 * 1000}
                                                    y1={ann.y1 * 1000}
                                                    x2={ann.x2 * 1000}
                                                    y2={ann.y2 * 1000}
                                                    stroke={ann.color}
                                                    strokeWidth={ann.size * 1.5}
                                                    strokeLinecap="round"
                                                    className={activeTool === 'select' ? 'cursor-move' : ''}
                                                    onPointerDown={(e) => startDragAnn(e, ann, 'move')}
                                                />
                                            );
                                        }
                                        if (ann.type === 'image') {
                                            return (
                                                <g key={ann.id} className={activeTool === 'select' ? 'cursor-move' : ''} onPointerDown={(e) => startDragAnn(e, ann, 'move')}>
                                                    <image
                                                        href={ann.dataUrl}
                                                        x={ann.x * 1000}
                                                        y={ann.y * 1000}
                                                        width={ann.w * 1000}
                                                        height={ann.h * 1000}
                                                        preserveAspectRatio="none"
                                                    />
                                                    {isSel && (
                                                        <>
                                                            <rect
                                                                x={ann.x * 1000}
                                                                y={ann.y * 1000}
                                                                width={ann.w * 1000}
                                                                height={ann.h * 1000}
                                                                fill="none"
                                                                stroke="#6366f1"
                                                                strokeWidth="2"
                                                                strokeDasharray="6 4"
                                                            />
                                                            <rect
                                                                x={(ann.x + ann.w) * 1000 - 8}
                                                                y={(ann.y + ann.h) * 1000 - 8}
                                                                width={16}
                                                                height={16}
                                                                rx={4}
                                                                fill="#4f46e5"
                                                                stroke="#ffffff"
                                                                strokeWidth={2}
                                                                className="cursor-nwse-resize"
                                                                onPointerDown={(e) => startDragAnn(e, ann, 'resize')}
                                                            />
                                                        </>
                                                    )}
                                                </g>
                                            );
                                        }
                                        return null;
                                    })}
                                    {wmEnabled && wmText.trim() && activePage && parsePageRange(wmPages, pages.length).has(pages.findIndex((p) => p.id === activePage.id)) && (
                                        <text
                                            x={500}
                                            y={500}
                                            fill={wmColor}
                                            fillOpacity={wmOpacity / 100}
                                            fontSize={wmSize * 1.4}
                                            fontWeight="bold"
                                            fontFamily="sans-serif"
                                            textAnchor="middle"
                                            dominantBaseline="central"
                                            transform={`rotate(${wmAngle} 500 500)`}
                                            className="select-none pointer-events-none"
                                        >
                                            {wmText}
                                        </text>
                                    )}
                                </svg>
                            </div>
                        )}
                    </div>

                    {/* Right: Properties & Metadata */}
                    <div className="lg:col-span-2 min-h-0 overflow-y-auto bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-5">
                        <div className="space-y-3">
                            <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Brush &amp; Text</h3>
                            <div>
                                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                                    <span>Stroke</span>
                                    <strong className="text-white">{strokeSize}px</strong>
                                </div>
                                <input type="range" min={1} max={12} value={strokeSize} onChange={(e) => setStrokeSize(Number(e.target.value))} className="w-full accent-indigo-500" />
                            </div>
                            <div>
                                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                                    <span>Text Size</span>
                                    <strong className="text-white">{fontSize}pt</strong>
                                </div>
                                <input type="range" min={10} max={42} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full accent-indigo-500" />
                            </div>
                        </div>

                        {selectedAnnId && (
                            <div className="pt-3 border-t border-zinc-800 space-y-2">
                                <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">Selection</h3>
                                <button
                                    type="button"
                                    onClick={() => {
                                        pushAnnotations(annotations.filter((a) => a.id !== selectedAnnId));
                                        setSelectedAnnId(null);
                                    }}
                                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs font-semibold text-red-300 hover:bg-red-500/25"
                                >
                                    <Trash2 size={13} />
                                    <span>Delete Selected</span>
                                </button>
                            </div>
                        )}

                        <div className="pt-3 border-t border-zinc-800 space-y-3">
                            <div className="flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => setWatermarkOpen((v) => !v)}
                                    className="flex items-center gap-1.5 text-left"
                                >
                                    {watermarkOpen ? <ChevronDown size={13} className="text-zinc-500" /> : <ChevronRight size={13} className="text-zinc-500" />}
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Stamp &amp; Watermark</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setWmEnabled((v) => !v)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-colors ${
                                        wmEnabled
                                            ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                                            : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                                    }`}
                                >
                                    {wmEnabled ? 'On' : 'Off'}
                                </button>
                            </div>
                            {watermarkOpen && (
                                <div className={`space-y-3 transition-opacity ${wmEnabled ? 'opacity-100' : 'opacity-65'}`}>
                                    <div className="flex flex-wrap gap-1">
                                        {(['CONFIDENTIAL', 'DRAFT', 'APPROVED', 'COPY'] as const).map((preset) => (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => { setWmText(preset); setWmEnabled(true); }}
                                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
                                                    wmText === preset && wmEnabled
                                                        ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                                                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                                                }`}
                                            >
                                                {preset}
                                            </button>
                                        ))}
                                    </div>
                                    <input
                                        type="text"
                                        value={wmText}
                                        onChange={(e) => { setWmText(e.target.value); if (!wmEnabled) setWmEnabled(true); }}
                                        placeholder="Custom stamp text..."
                                        className="w-full px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-indigo-500 outline-none text-xs text-white placeholder-zinc-600"
                                    />
                                    <div className="flex items-center justify-between gap-1.5">
                                        <div className="flex items-center gap-1">
                                            {COLORS.slice(0, 5).map((c) => (
                                                <button
                                                    key={c}
                                                    type="button"
                                                    onClick={() => setWmColor(c)}
                                                    className={`w-4 h-4 rounded-full border transition-transform ${
                                                        wmColor.toLowerCase() === c ? 'border-white scale-110' : 'border-zinc-700'
                                                    }`}
                                                    style={{ backgroundColor: c }}
                                                />
                                            ))}
                                        </div>
                                        <input
                                            type="color"
                                            value={wmColor}
                                            onChange={(e) => setWmColor(e.target.value)}
                                            className="w-6 h-6 rounded-md bg-transparent border border-zinc-800 cursor-pointer shrink-0"
                                            title="Custom color"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <div>
                                            <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                                                <span>Size</span>
                                                <strong className="text-white">{wmSize}pt</strong>
                                            </div>
                                            <input type="range" min={16} max={140} value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} className="w-full accent-indigo-500" />
                                        </div>
                                        <div>
                                            <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                                                <span>Opacity</span>
                                                <strong className="text-white">{wmOpacity}%</strong>
                                            </div>
                                            <input type="range" min={5} max={100} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full accent-indigo-500" />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                                            <span>Angle</span>
                                            <div className="flex items-center gap-1">
                                                {[-45, 0, 45].map((ang) => (
                                                    <button
                                                        key={ang}
                                                        type="button"
                                                        onClick={() => setWmAngle(ang)}
                                                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                                                            wmAngle === ang ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300' : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                                                        }`}
                                                    >
                                                        {ang}°
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <input type="range" min={-90} max={90} value={wmAngle} onChange={(e) => setWmAngle(Number(e.target.value))} className="w-full accent-indigo-500" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-zinc-950 border border-zinc-800">
                                            <button
                                                type="button"
                                                onClick={() => setWmPages('all')}
                                                className={`py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                                                    wmPages.trim().toLowerCase() === 'all' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
                                                }`}
                                            >
                                                All Pages
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { if (wmPages.trim().toLowerCase() === 'all') setWmPages('1'); }}
                                                className={`py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                                                    wmPages.trim().toLowerCase() !== 'all' ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
                                                }`}
                                            >
                                                Range
                                            </button>
                                        </div>
                                        {wmPages.trim().toLowerCase() !== 'all' && (
                                            <input
                                                type="text"
                                                value={wmPages}
                                                onChange={(e) => setWmPages(e.target.value)}
                                                placeholder="e.g. 1-3, 5"
                                                className="w-full px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600"
                                            />
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="pt-3 border-t border-zinc-800 space-y-2.5">
                            <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">PDF Metadata</h3>
                            <input
                                type="text"
                                value={metaTitle}
                                onChange={(e) => setMetaTitle(e.target.value)}
                                placeholder="Document Title"
                                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600"
                            />
                            <input
                                type="text"
                                value={metaAuthor}
                                onChange={(e) => setMetaAuthor(e.target.value)}
                                placeholder="Author"
                                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600"
                            />
                        </div>

                        <div className="pt-3 border-t border-zinc-800">
                            <button
                                type="button"
                                onClick={clear}
                                className="w-full py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-400 hover:text-white"
                            >
                                Close Document
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Custom Text Placement Modal (replaces native browser prompt) */}
            {pendingTextPt && activePage && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={() => setPendingTextPt(null)}>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            const trimmed = textModalValue.trim();
                            if (!trimmed) {
                                setPendingTextPt(null);
                                return;
                            }
                            const ann: Annotation = {
                                id: `ann-${Date.now()}`,
                                pageId: activePage.id,
                                type: 'text',
                                x: pendingTextPt.x,
                                y: pendingTextPt.y,
                                text: trimmed,
                                color,
                                fontSize,
                            };
                            pushAnnotations([...annotations, ann]);
                            setSelectedAnnId(ann.id);
                            setPendingTextPt(null);
                        }}
                        className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-5 space-y-4 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-white">Place Text on Page</h3>
                            <button type="button" onClick={() => setPendingTextPt(null)} className="p-1 text-zinc-500 hover:text-white"><X size={16} /></button>
                        </div>
                        <input
                            type="text"
                            autoFocus
                            value={textModalValue}
                            onChange={(e) => setTextModalValue(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Escape') setPendingTextPt(null); }}
                            placeholder="Enter text..."
                            className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-indigo-500 outline-none text-sm text-white placeholder-zinc-600"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setPendingTextPt(null)}
                                className="px-4 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
                            >
                                Place Text
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Signature Pad Modal */}
            {showSignModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={() => setShowSignModal(false)}>
                    <div className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-white">Draw Signature</h3>
                            <button type="button" onClick={() => setShowSignModal(false)} className="p-1 text-zinc-500 hover:text-white"><X size={16} /></button>
                        </div>
                        <canvas
                            ref={signCanvasRef}
                            width={400}
                            height={160}
                            onPointerDown={(e) => {
                                signDrawing.current = true;
                                const ctx = e.currentTarget.getContext('2d');
                                const r = e.currentTarget.getBoundingClientRect();
                                if (ctx) {
                                    ctx.strokeStyle = '#111827';
                                    ctx.lineWidth = 3;
                                    ctx.lineCap = 'round';
                                    ctx.beginPath();
                                    ctx.moveTo(e.clientX - r.left, e.clientY - r.top);
                                }
                            }}
                            onPointerMove={(e) => {
                                if (!signDrawing.current) return;
                                const ctx = e.currentTarget.getContext('2d');
                                const r = e.currentTarget.getBoundingClientRect();
                                if (ctx) {
                                    ctx.lineTo(e.clientX - r.left, e.clientY - r.top);
                                    ctx.stroke();
                                }
                            }}
                            onPointerUp={() => { signDrawing.current = false; }}
                            className="w-full h-40 rounded-xl bg-white cursor-crosshair touch-none"
                        />
                        <div className="flex justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    const c = signCanvasRef.current;
                                    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
                                }}
                                className="px-4 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-300"
                            >
                                Clear
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!signCanvasRef.current) return;
                                    setPendingSignature(signCanvasRef.current.toDataURL('image/png'));
                                    setActiveTool('signature');
                                    setShowSignModal(false);
                                }}
                                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
                            >
                                Click Page to Place
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ToolShell>
    );
}
