import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '../../components/ui/Button';
import { Toggle } from '../../components/ui/Toggle';
import { FileData } from '../../types';
import {
    EyeOff, Download, Loader2, Trash2, Undo2, ShieldCheck,
    ChevronLeft, ChevronRight, RefreshCcw, Lock, Shield, Layers, X,
} from 'lucide-react';
import { useIsMobile } from '../../hooks/useIsMobile';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';
import { PDFDocument, rgb } from 'pdf-lib';
import { setupPdfWorker, getPdfDocument, validatePdfFile, classifyPdfError } from '../../utils/pdfWorker';
import { logToolFailure } from '../../utils/toolHealth';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

setupPdfWorker();

interface Rect { x: number; y: number; w: number; h: number }
interface PageData { dataUrl: string; width: number; height: number }
interface Pt { x: number; y: number }

type ResizeHandle = 'nw'|'n'|'ne'|'e'|'se'|'s'|'sw'|'w';
type DragOp =
    | { kind: 'draw';   start: Pt }
    | { kind: 'move';   idx: number; origRect: Rect; start: Pt }
    | { kind: 'resize'; idx: number; handle: ResizeHandle; origRect: Rect; start: Pt };

const RENDER_SCALE = 2;

const HANDLES: ResizeHandle[] = ['nw','n','ne','e','se','s','sw','w'];
const HANDLE_CURSORS: Record<ResizeHandle, string> = {
    nw:'nw-resize', n:'n-resize', ne:'ne-resize', e:'e-resize',
    se:'se-resize', s:'s-resize', sw:'sw-resize', w:'w-resize',
};

function getHandleCenter(r: Rect, h: ResizeHandle): Pt {
    const mx = r.x + r.w / 2, my = r.y + r.h / 2;
    const m: Record<ResizeHandle, Pt> = {
        nw:{x:r.x,y:r.y},       n:{x:mx,y:r.y},        ne:{x:r.x+r.w,y:r.y},
        e:{x:r.x+r.w,y:my},     se:{x:r.x+r.w,y:r.y+r.h},
        s:{x:mx,y:r.y+r.h},     sw:{x:r.x,y:r.y+r.h},  w:{x:r.x,y:my},
    };
    return m[h];
}

function hitTestHandle(r: Rect, pt: Pt, hitR: number): ResizeHandle | null {
    for (const h of HANDLES) {
        const c = getHandleCenter(r, h);
        if (Math.abs(pt.x - c.x) <= hitR && Math.abs(pt.y - c.y) <= hitR) return h;
    }
    return null;
}

function applyResize(orig: Rect, handle: ResizeHandle, dx: number, dy: number): Rect {
    let { x, y, w, h } = orig;
    if (handle.includes('w')) { x += dx; w -= dx; }
    if (handle.includes('e')) { w += dx; }
    if (handle.includes('n')) { y += dy; h -= dy; }
    if (handle.includes('s')) { h += dy; }
    if (w < 10) { w = 10; if (handle.includes('w')) x = orig.x + orig.w - 10; }
    if (h < 10) { h = 10; if (handle.includes('n')) y = orig.y + orig.h - 10; }
    return { x, y, w, h };
}

export const PdfRedact: React.FC = () => {
    const isMobile = useIsMobile();

    // PDF state
    const { file, select, clear } = useToolFile();
    const [rawBytes, setRawBytes]         = useState<ArrayBuffer | null>(null);
    const [pageCount, setPageCount]       = useState(0);
    const [currentPage, setCurrentPage]   = useState(1);
    const [pages, setPages]               = useState<Map<number, PageData>>(new Map());
    const [isLoading, setIsLoading]       = useState(false);
    const [loadProgress, setLoadProgress] = useState(0);
    const [isExporting, setIsExporting]   = useState(false);
    const [error, setError]               = useState('');

    // Redaction mode
    const [trueRedact, setTrueRedact] = useState(false);

    // Redactions: pageNum → Rect[] in canvas pixel coordinates
    const [redactions, setRedactions] = useState<Map<number, Rect[]>>(new Map());

    // Interaction state
    const [previewRect, setPreviewRect]       = useState<Rect | null>(null);
    const [selectedRectIdx, setSelectedRectIdx] = useState<number | null>(null);
    const [hoveredRectIdx, setHoveredRectIdx]   = useState<number | null>(null);
    const [hoveredHandle, setHoveredHandle]     = useState<ResizeHandle | null>(null);
    const [dragMode, setDragMode]               = useState<'draw'|'move'|'resize'|null>(null);
    const dragRef = useRef<DragOp | null>(null);

    const canvasRef  = useRef<HTMLCanvasElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);

    // ── Load PDF ──────────────────────────────────────────────────────────────
    const handleFile = useCallback(async (fd: FileData) => {
        select(fd); setIsLoading(true); setError('');
        setPages(new Map()); setRedactions(new Map());
        setCurrentPage(1); setLoadProgress(0); setRawBytes(null);
        let doc: pdfjsLib.PDFDocumentProxy | null = null;
        try {
            const validationError = await validatePdfFile(fd.file);
            if (validationError) { setError(validationError); return; }
            const buf = await fd.file.arrayBuffer();
            setRawBytes(buf.slice(0));
            doc = await getPdfDocument(buf, 'pdf-redactor');
            setPageCount(doc.numPages);
            const pagesMap = new Map<number, PageData>();
            for (let i = 1; i <= doc.numPages; i++) {
                const page = await doc.getPage(i);
                try {
                    const vp   = page.getViewport({ scale: RENDER_SCALE });
                    const off  = document.createElement('canvas');
                    off.width = vp.width; off.height = vp.height;
                    const ctx = off.getContext('2d');
                    if (!ctx) throw new Error('Canvas 2D context unavailable');
                    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, vp.width, vp.height);
                    await page.render({ canvasContext: ctx, viewport: vp, canvas: off } as any).promise;
                    pagesMap.set(i, { dataUrl: off.toDataURL('image/png'), width: vp.width, height: vp.height });
                    setLoadProgress(Math.round((i / doc.numPages) * 100));
                } finally {
                    page.cleanup();
                }
            }
            setPages(pagesMap);
        } catch (err) {
            logToolFailure('pdf-redactor', err, { stage: 'pdf-open' });
            setError(classifyPdfError(err));
        } finally {
            if (doc) { try { await doc.destroy(); } catch { /* ignore */ } }
            setIsLoading(false);
        }
    }, [select]);

    // ── Redraw visible canvas ─────────────────────────────────────────────────
    const pageImgCache = useRef<HTMLImageElement | null>(null);

    useEffect(() => {
        const pageData = pages.get(currentPage);
        if (!pageData?.dataUrl) return;
        const img = new Image();
        img.onload = () => { pageImgCache.current = img; redrawCanvas(); };
        img.src = pageData.dataUrl;
    }, [pages, currentPage]);

    const redrawCanvas = useCallback(() => {
        const canvas   = canvasRef.current;
        const pageData = pages.get(currentPage);
        if (!canvas || !pageData || !pageImgCache.current) return;
        canvas.width = pageData.width; canvas.height = pageData.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(pageImgCache.current, 0, 0);
        ctx.fillStyle = '#000';
        for (const r of redactions.get(currentPage) ?? []) ctx.fillRect(r.x, r.y, r.w, r.h);
    }, [pages, currentPage, redactions]);

    useEffect(() => { redrawCanvas(); }, [redrawCanvas]);

    // Reset interaction state on page change
    useEffect(() => {
        setSelectedRectIdx(null); setHoveredRectIdx(null);
        setHoveredHandle(null); dragRef.current = null; setDragMode(null);
    }, [currentPage]);

    // ── Coordinate + hit helpers ──────────────────────────────────────────────
    const toCanvas = (clientX: number, clientY: number): Pt => {
        const canvas = canvasRef.current!;
        const br = canvas.getBoundingClientRect();
        return {
            x: (clientX - br.left) * (canvas.width  / br.width),
            y: (clientY - br.top)  * (canvas.height / br.height),
        };
    };

    const getHitR = (): number => {
        const canvas = canvasRef.current;
        if (!canvas) return 20;
        const br = canvas.getBoundingClientRect();
        return 10 * (canvas.width / br.width);
    };

    const findRectAt = (pt: Pt): number => {
        const rects = redactions.get(currentPage) ?? [];
        for (let i = rects.length - 1; i >= 0; i--) {
            const r = rects[i];
            if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) return i;
        }
        return -1;
    };

    const deleteRect = useCallback((idx: number) => {
        setRedactions(prev => {
            const next  = new Map(prev);
            const rects = [...(prev.get(currentPage) ?? [])];
            rects.splice(idx, 1);
            next.set(currentPage, rects);
            return next;
        });
        setSelectedRectIdx(prev => prev === null ? null : prev === idx ? null : prev > idx ? prev - 1 : prev);
        setHoveredRectIdx(null);
    }, [currentPage]);

    // Keyboard shortcuts
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedRectIdx !== null) deleteRect(selectedRectIdx);
            if (e.key === 'Escape') setSelectedRectIdx(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [selectedRectIdx, deleteRect]);

    // ── Mouse handlers ────────────────────────────────────────────────────────
    const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        e.preventDefault();
        const pt   = toCanvas(e.clientX, e.clientY);
        const hitR = getHitR();

        // 1. Check resize handles on selected rect
        if (selectedRectIdx !== null) {
            const selR = (redactions.get(currentPage) ?? [])[selectedRectIdx];
            if (selR) {
                const handle = hitTestHandle(selR, pt, hitR);
                if (handle) {
                    dragRef.current = { kind: 'resize', idx: selectedRectIdx, handle, origRect: { ...selR }, start: pt };
                    setDragMode('resize');
                    return;
                }
                // Body of selected rect → move
                if (pt.x >= selR.x && pt.x <= selR.x + selR.w && pt.y >= selR.y && pt.y <= selR.y + selR.h) {
                    dragRef.current = { kind: 'move', idx: selectedRectIdx, origRect: { ...selR }, start: pt };
                    setDragMode('move');
                    return;
                }
            }
        }

        // 2. Click another rect → select + start move
        const hitIdx = findRectAt(pt);
        if (hitIdx >= 0) {
            const r = (redactions.get(currentPage) ?? [])[hitIdx];
            setSelectedRectIdx(hitIdx);
            dragRef.current = { kind: 'move', idx: hitIdx, origRect: { ...r }, start: pt };
            setDragMode('move');
            return;
        }

        // 3. Empty area → deselect + draw
        setSelectedRectIdx(null);
        dragRef.current = { kind: 'draw', start: pt };
        setDragMode('draw');
        setPreviewRect(null);
    };

    const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const pt  = toCanvas(e.clientX, e.clientY);
        const op  = dragRef.current;

        if (!op) {
            // Update hover
            const hitR = getHitR();
            if (selectedRectIdx !== null) {
                const selR = (redactions.get(currentPage) ?? [])[selectedRectIdx];
                if (selR) {
                    const h = hitTestHandle(selR, pt, hitR);
                    if (h) { setHoveredHandle(h); setHoveredRectIdx(selectedRectIdx); return; }
                }
            }
            setHoveredHandle(null);
            const hitIdx = findRectAt(pt);
            setHoveredRectIdx(hitIdx >= 0 ? hitIdx : null);
            return;
        }

        if (op.kind === 'draw') {
            setPreviewRect({ x: Math.min(pt.x, op.start.x), y: Math.min(pt.y, op.start.y), w: Math.abs(pt.x - op.start.x), h: Math.abs(pt.y - op.start.y) });
            return;
        }

        const dx = pt.x - op.start.x, dy = pt.y - op.start.y;
        setRedactions(prev => {
            const next  = new Map(prev);
            const rects = [...(prev.get(currentPage) ?? [])];
            if (op.kind === 'move')   rects[op.idx] = { x: op.origRect.x + dx, y: op.origRect.y + dy, w: op.origRect.w, h: op.origRect.h };
            if (op.kind === 'resize') rects[op.idx] = applyResize(op.origRect, op.handle, dx, dy);
            next.set(currentPage, rects);
            return next;
        });
    };

    const onMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
        const op = dragRef.current;
        if (op?.kind === 'draw') {
            const pt = toCanvas(e.clientX, e.clientY);
            const r: Rect = { x: Math.min(pt.x, op.start.x), y: Math.min(pt.y, op.start.y), w: Math.abs(pt.x - op.start.x), h: Math.abs(pt.y - op.start.y) };
            if (r.w > 5 && r.h > 5) {
                setRedactions(prev => { const n = new Map(prev); n.set(currentPage, [...(prev.get(currentPage) ?? []), r]); return n; });
            }
            setPreviewRect(null);
        }
        dragRef.current = null;
        setDragMode(null);
    };

    const onMouseLeave = () => {
        if (dragRef.current?.kind === 'draw') { setPreviewRect(null); dragRef.current = null; setDragMode(null); }
        setHoveredRectIdx(null); setHoveredHandle(null);
    };

    const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
        e.preventDefault();
        const pt = toCanvas(e.touches[0].clientX, e.touches[0].clientY);
        const hitIdx = findRectAt(pt);
        if (hitIdx >= 0) {
            const r = (redactions.get(currentPage) ?? [])[hitIdx];
            setSelectedRectIdx(hitIdx);
            dragRef.current = { kind: 'move', idx: hitIdx, origRect: { ...r }, start: pt };
            setDragMode('move');
            return;
        }
        setSelectedRectIdx(null);
        dragRef.current = { kind: 'draw', start: pt };
        setDragMode('draw');
    };
    const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
        const pt = toCanvas(e.touches[0].clientX, e.touches[0].clientY);
        const op = dragRef.current;
        if (!op) return;
        if (op.kind === 'draw') {
            setPreviewRect({ x: Math.min(pt.x, op.start.x), y: Math.min(pt.y, op.start.y), w: Math.abs(pt.x - op.start.x), h: Math.abs(pt.y - op.start.y) });
        } else if (op.kind === 'move') {
            const dx = pt.x - op.start.x, dy = pt.y - op.start.y;
            setRedactions(prev => {
                const next = new Map(prev); const rects = [...(prev.get(currentPage) ?? [])];
                rects[op.idx] = { x: op.origRect.x + dx, y: op.origRect.y + dy, w: op.origRect.w, h: op.origRect.h };
                next.set(currentPage, rects); return next;
            });
        }
    };
    const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
        const t = e.changedTouches[0];
        const op = dragRef.current;
        if (op?.kind === 'draw') {
            const pt = toCanvas(t.clientX, t.clientY);
            const r: Rect = { x: Math.min(pt.x, op.start.x), y: Math.min(pt.y, op.start.y), w: Math.abs(pt.x - op.start.x), h: Math.abs(pt.y - op.start.y) };
            if (r.w > 5 && r.h > 5) {
                setRedactions(prev => { const n = new Map(prev); n.set(currentPage, [...(prev.get(currentPage) ?? []), r]); return n; });
            }
            setPreviewRect(null);
        }
        dragRef.current = null; setDragMode(null);
    };

    // ── Page actions ──────────────────────────────────────────────────────────
    const undoLast = () => setRedactions(prev => {
        const next = new Map(prev);
        next.set(currentPage, (prev.get(currentPage) ?? []).slice(0, -1));
        return next;
    });
    const clearPage = () => setRedactions(prev => { const n = new Map(prev); n.set(currentPage, []); return n; });

    const applyToAllPages = () => {
        const src = redactions.get(currentPage) ?? [];
        if (!src.length) return;
        setRedactions(prev => {
            const next = new Map(prev);
            for (let p = 1; p <= pageCount; p++) {
                if (p === currentPage) continue;
                next.set(p, [...(prev.get(p) ?? []), ...src]);
            }
            return next;
        });
    };

    const repeatLastOnAllPages = () => {
        const src = redactions.get(currentPage) ?? [];
        if (!src.length) return;
        const last = src[src.length - 1];
        setRedactions(prev => {
            const next = new Map(prev);
            for (let p = 1; p <= pageCount; p++) {
                if (p === currentPage) continue;
                next.set(p, [...(prev.get(p) ?? []), last]);
            }
            return next;
        });
    };

    const reset = () => {
        clear(); setRawBytes(null); setPageCount(0); setPages(new Map());
        setRedactions(new Map()); setCurrentPage(1); setError('');
    };

    // ── Derived values ────────────────────────────────────────────────────────
    const totalRedactions = [...redactions.values()].reduce((s, r) => s + r.length, 0);
    const pageRects = redactions.get(currentPage) ?? [];
    const pageData  = pages.get(currentPage);

    const cursor = dragMode === 'move'   ? 'grabbing'
                 : dragMode === 'resize' ? HANDLE_CURSORS[(dragRef.current as Extract<DragOp, {kind:'resize'}>)?.handle ?? 'se']
                 : hoveredHandle         ? HANDLE_CURSORS[hoveredHandle]
                 : hoveredRectIdx !== null && hoveredRectIdx === selectedRectIdx ? 'move'
                 : hoveredRectIdx !== null ? 'pointer'
                 : 'crosshair';

    // ── Export ────────────────────────────────────────────────────────────────
    const exportNormal = async () => {
        if (!rawBytes) { setError('No PDF loaded — please add the file again.'); return; }
        const pdfDoc = await PDFDocument.load(rawBytes);
        const pdfPages = pdfDoc.getPages();
        for (const [pageNum, rects] of redactions) {
            if (!rects.length) continue;
            const page = pdfPages[pageNum - 1];
            const { height: pdfH } = page.getSize();
            for (const r of rects) {
                page.drawRectangle({ x: r.x / RENDER_SCALE, y: pdfH - (r.y + r.h) / RENDER_SCALE, width: r.w / RENDER_SCALE, height: r.h / RENDER_SCALE, color: rgb(0, 0, 0), opacity: 1 });
            }
        }
        const bytes = await pdfDoc.save();
        const blob  = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        const url   = URL.createObjectURL(blob);
        const a     = document.createElement('a');
        a.href = url; a.download = `redacted-${file?.file.name ?? 'document.pdf'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const exportTrue = async () => {
        const first = pages.get(1);
        if (!first) throw new Error('Page 1 could not be re-rendered — try reloading the file.');
        const pdf   = new jsPDF({ orientation: first.width >= first.height ? 'landscape' : 'portrait', unit: 'px', format: [first.width / RENDER_SCALE, first.height / RENDER_SCALE] });
        for (let i = 1; i <= pageCount; i++) {
            const pd = pages.get(i);
            if (!pd) throw new Error('Some pages are not yet rendered — please wait for loading to finish, then export again.');
            if (i > 1) { pdf.addPage([pd.width / RENDER_SCALE, pd.height / RENDER_SCALE], pd.width >= pd.height ? 'landscape' : 'portrait'); }
            const rects = redactions.get(i) ?? [];
            const off = document.createElement('canvas'); off.width = pd.width; off.height = pd.height;
            const ctx = off.getContext('2d')!;
            await new Promise<void>((resolve, reject) => { const img = new Image(); img.onload = () => { ctx.drawImage(img, 0, 0); ctx.fillStyle = '#000'; rects.forEach(r => ctx.fillRect(r.x, r.y, r.w, r.h)); resolve(); }; img.onerror = () => reject(new Error('Failed to load page image for PDF export')); img.src = pd.dataUrl; });
            pdf.addImage(off.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pd.width / RENDER_SCALE, pd.height / RENDER_SCALE);
        }
        pdf.save(`true-redacted-${file?.file.name ?? 'document.pdf'}`);
    };

    const handleExport = async () => {
        if (!pages.size) return;
        setIsExporting(true); setError('');
        try { if (trueRedact) await exportTrue(); else await exportNormal(); }
        catch (err) { logToolFailure('pdf-redactor', err, { stage: 'pdf-export' }); setError(err instanceof Error && err.message ? err.message : 'Export failed. Please try again.'); }
        finally { setIsExporting(false); }
    };

    // ── Pre-upload landing (standard ToolShell) ─────────────────────────────
    if (!file && !isLoading) {
        return (
            <ToolShell
                icon={EyeOff}
                title="PDF Redactor"
                description="Draw black bars over sensitive information. Choose normal or true permanent redaction."
                features={[
                    { icon: EyeOff, label: 'Draw Redactions', desc: 'Drag to cover any area' },
                    { icon: Shield, label: 'Normal Mode', desc: 'Keeps PDF quality & size' },
                    { icon: Lock, label: 'True Redact', desc: 'Text permanently destroyed' },
                    { icon: ShieldCheck, label: 'AI-proof', desc: 'No text layer in output' },
                ]}
                file={file}
                accept=".pdf,application/pdf"
                uploadLabel="Add a PDF to start redacting"
                uploadDescription="All processing happens in your browser — nothing is uploaded"
                onFileSelect={handleFile}
                error={error || null}
            >
                <></>
            </ToolShell>
        );
    }

    if (isLoading) {
        return (
            <div className="h-full flex flex-col items-center justify-center gap-4 text-zinc-400">
                <Loader2 size={32} className="animate-spin text-indigo-400" />
                <p className="text-sm">Rendering pages… {loadProgress}%</p>
                <div className="w-48 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${loadProgress}%` }} />
                </div>
            </div>
        );
    }

    // ── Editor workspace ──────────────────────────────────────────────────────
    return (
        <div className={`w-full bg-zinc-950 text-zinc-200 flex overflow-hidden selection:bg-indigo-500/30 ${
            isMobile ? 'flex-col min-h-[calc(100dvh-160px)] rounded-2xl border border-white/[0.08]' : 'flex-row max-w-7xl mx-auto rounded-2xl border border-white/[0.08] h-full'
        }`}>

            {/* Page sidebar */}
            <aside className={`${isMobile ? 'h-24 flex-row overflow-x-auto border-b' : 'w-[92px] flex-col overflow-y-auto border-r'} bg-zinc-950 border-white/[0.08] flex shrink-0 gap-1.5 p-2 custom-scrollbar`}>
                {Array.from({ length: pageCount }, (_, i) => {
                    const pg = i + 1, cnt = (redactions.get(pg) ?? []).length, pd = pages.get(pg);
                    return (
                        <button key={pg} type="button" onClick={() => setCurrentPage(pg)}
                            aria-label={`Page ${pg}${cnt > 0 ? `, ${cnt} redactions` : ''}`}
                            aria-current={currentPage === pg ? 'page' : undefined}
                            className={`shrink-0 ${isMobile ? 'w-16' : 'w-full'} flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                                currentPage === pg ? 'border-indigo-500/50 bg-indigo-500/15' : 'border-transparent hover:border-white/15 hover:bg-zinc-900'
                            }`}>
                            <div className="w-full aspect-[3/4] rounded-lg overflow-hidden bg-zinc-800 relative">
                                {pd ? <img src={pd.dataUrl} alt={`Page ${pg}`} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-zinc-800 animate-pulse" />}
                                {cnt > 0 && <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 bg-indigo-600 text-white text-[11px] leading-none font-bold tabular-nums rounded-full flex items-center justify-center">{cnt}</span>}
                            </div>
                            <span className={`text-[11px] font-semibold tabular-nums ${currentPage === pg ? 'text-indigo-300' : 'text-zinc-500'}`}>{pg}</span>
                        </button>
                    );
                })}
            </aside>

            {/* Main area */}
            <div role="region" aria-label="PDF redaction stage" className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">

                {/* Toolbar */}
                <div className="min-h-12 px-3 py-1.5 border-b border-white/[0.08] flex flex-wrap items-center gap-2 shrink-0 bg-zinc-950/90 backdrop-blur-md">
                    <button type="button" onClick={reset} title="Close file" aria-label="Close file" className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                        <RefreshCcw size={14} aria-hidden="true" />
                    </button>
                    <span className="text-xs text-zinc-400 font-mono truncate max-w-[120px]">{file?.file.name}</span>

                    <div className="flex items-center gap-0.5 ml-1">
                        <button type="button" aria-label="Previous page" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage <= 1}
                            className="p-1.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30 hover:bg-zinc-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"><ChevronLeft size={14} aria-hidden="true" /></button>
                        <span className="text-xs text-zinc-300 font-mono tabular-nums w-14 text-center">{currentPage}/{pageCount}</span>
                        <button type="button" aria-label="Next page" onClick={() => setCurrentPage(p => Math.min(pageCount, p + 1))} disabled={currentPage >= pageCount}
                            className="p-1.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30 hover:bg-zinc-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"><ChevronRight size={14} aria-hidden="true" /></button>
                    </div>

                    <div className="w-px h-5 bg-white/10" />

                    <button type="button" onClick={undoLast} disabled={pageRects.length === 0}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-white/10 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                        <Undo2 size={12} aria-hidden="true" /> Undo
                    </button>
                    <button type="button" onClick={clearPage} disabled={pageRects.length === 0}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-white/10 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                        <Trash2 size={12} aria-hidden="true" /> Clear
                    </button>

                    {pageCount > 1 && pageRects.length > 0 && (
                        <>
                            <div className="w-px h-5 bg-white/10" />
                            <button type="button" onClick={repeatLastOnAllPages} title="Copy the last drawn bar to all pages"
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                                <Layers size={12} aria-hidden="true" /> Last → All
                            </button>
                            <button type="button" onClick={applyToAllPages} title="Copy all bars on this page to every other page"
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60">
                                <Layers size={12} aria-hidden="true" /> Page → All
                            </button>
                        </>
                    )}

                    {totalRedactions > 0 && (
                        <span className="px-2 py-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold tabular-nums">
                            {totalRedactions} bar{totalRedactions !== 1 ? 's' : ''}
                        </span>
                    )}

                    <div className="flex-1" />

                    {/* True Redact toggle */}
                    <div className="flex items-center gap-2" title={trueRedact ? 'True Redact ON — pages rasterized, text permanently destroyed.' : 'Normal mode — click to enable True Redact.'}>
                        {trueRedact ? <Lock size={13} className="text-rose-400" aria-hidden="true" /> : <Shield size={13} className="text-zinc-400" aria-hidden="true" />}
                        <Toggle enabled={trueRedact} onChange={setTrueRedact} label="True Redact" />
                    </div>

                    <Button type="button" size="sm" onClick={handleExport} disabled={isExporting || totalRedactions === 0} variant="primary" className="text-xs font-semibold">
                        {isExporting ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Download size={13} aria-hidden="true" />}
                        {isExporting ? 'Exporting…' : 'Export PDF'}
                    </Button>
                </div>

                {/* Mode strip */}
                <div className={`min-h-8 px-4 py-1 flex items-center gap-2 border-b shrink-0 ${trueRedact ? 'bg-rose-950/30 border-rose-900/30' : 'bg-zinc-900/40 border-white/[0.06]'}`}>
                    {trueRedact ? (
                        <><Lock size={12} className="text-rose-400 shrink-0" aria-hidden="true" /><span className="text-[11px] text-rose-200/80"><strong>True Redact ON</strong> — pages rendered as images; text permanently destroyed, unrecoverable by AI.</span></>
                    ) : (
                        <><EyeOff size={12} className="text-zinc-400 shrink-0" aria-hidden="true" /><span className="text-[11px] text-zinc-400"><strong className="text-zinc-200">Normal mode</strong> — black bars on PDF layer. Enable <strong>True Redact</strong> for maximum security.</span></>
                    )}
                </div>

                {/* Canvas area */}
                <div className="flex-1 min-h-0 overflow-auto bg-[#09090b] dot-grid flex items-start justify-center p-4">
                    <div
                        ref={wrapperRef}
                        className="relative select-none"
                        style={{ cursor, maxWidth: '100%' }}
                        onMouseDown={onMouseDown}
                        onMouseMove={onMouseMove}
                        onMouseUp={onMouseUp}
                        onMouseLeave={onMouseLeave}
                        onTouchStart={onTouchStart}
                        onTouchMove={onTouchMove}
                        onTouchEnd={onTouchEnd}
                    >
                        <canvas ref={canvasRef} className="block shadow-2xl" style={{ maxWidth: '100%', height: 'auto', display: 'block' }} />

                        {/* SVG overlay — borders only (pointer-events-none) */}
                        {pageData && (pageRects.length > 0 || previewRect) && (
                            <svg className="absolute inset-0 w-full h-full pointer-events-none"
                                viewBox={`0 0 ${pageData.width} ${pageData.height}`} preserveAspectRatio="none">
                                {pageRects.map((r, idx) => (
                                    <rect key={idx} x={r.x} y={r.y} width={r.w} height={r.h} fill="transparent"
                                        stroke={selectedRectIdx === idx ? '#f43f5e' : hoveredRectIdx === idx ? 'rgba(255,255,255,0.25)' : 'transparent'}
                                        strokeWidth={selectedRectIdx === idx ? 3 : 1.5} />
                                ))}
                                {previewRect && (
                                    <rect x={previewRect.x} y={previewRect.y} width={previewRect.w} height={previewRect.h}
                                        fill="rgba(0,0,0,0.85)" stroke="#ef4444" strokeWidth={3} strokeDasharray="12 6" />
                                )}
                            </svg>
                        )}

                        {/* X delete button — appears on hover */}
                        {hoveredRectIdx !== null && dragMode === null && pageData && pageRects[hoveredRectIdx] && (() => {
                            const r = pageRects[hoveredRectIdx];
                            return (
                                <button
                                    type="button"
                                    aria-label="Delete redaction bar"
                                    style={{ position: 'absolute', left: `${((r.x + r.w) / pageData.width) * 100}%`, top: `${(r.y / pageData.height) * 100}%`, transform: 'translate(-50%, -50%)', width: 22, height: 22, borderRadius: '50%', background: '#f43f5e', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', pointerEvents: 'auto', zIndex: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.6)' }}
                                    className="text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => { e.stopPropagation(); deleteRect(hoveredRectIdx); }}
                                >
                                    <X size={12} strokeWidth={2.5} aria-hidden="true" />
                                </button>
                            );
                        })()}

                        {/* Resize handles — appear on selection */}
                        {selectedRectIdx !== null && pageData && pageRects[selectedRectIdx] && (() => {
                            const r = pageRects[selectedRectIdx];
                            return HANDLES.map(handle => {
                                const c = getHandleCenter(r, handle);
                                const isEdge = handle === 'n' || handle === 's' || handle === 'e' || handle === 'w';
                                return (
                                    <div
                                        key={handle}
                                        style={{ position: 'absolute', left: `${(c.x / pageData.width) * 100}%`, top: `${(c.y / pageData.height) * 100}%`, transform: 'translate(-50%, -50%)', width: 10, height: 10, borderRadius: isEdge ? '50%' : '2px', background: 'white', border: '2px solid #f43f5e', cursor: HANDLE_CURSORS[handle], pointerEvents: 'auto', zIndex: 15 }}
                                        onMouseDown={(e) => {
                                            e.stopPropagation(); e.preventDefault();
                                            dragRef.current = { kind: 'resize', idx: selectedRectIdx, handle, origRect: { ...r }, start: toCanvas(e.clientX, e.clientY) };
                                            setDragMode('resize');
                                        }}
                                    />
                                );
                            });
                        })()}

                        {/* Empty hint */}
                        {pages.size > 0 && pageRects.length === 0 && dragMode !== 'draw' && (
                            <div className="absolute inset-0 flex items-end justify-center pb-6 pointer-events-none">
                                <div className="flex items-center gap-2 bg-black/60 backdrop-blur-sm text-zinc-300 text-xs px-4 py-2 rounded-full border border-white/10">
                                    <EyeOff size={12} aria-hidden="true" /> Drag to draw · hover a bar to delete · click to move &amp; resize
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {error && (
                    <div role="alert" className="min-h-8 px-4 py-1 flex items-center gap-2 bg-red-950/30 border-t border-red-900/30 shrink-0">
                        <span className="text-xs text-red-400">{error}</span>
                    </div>
                )}
            </div>
        </div>
    );
};
