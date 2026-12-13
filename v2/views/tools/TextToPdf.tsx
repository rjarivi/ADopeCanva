/// <reference lib="dom" />
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { FileText, Download, Type, Zap, Copy, Check, Trash2, ArrowLeft } from 'lucide-react';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolSidebarFooter, ToolStage } from '../../components/WorkspaceLayout';
import { jsPDF } from 'jspdf';
import { setupPdfWorker, getPdfDocument } from '../../utils/pdfWorker';

setupPdfWorker();

export const TextToPdf: React.FC = () => {
    const [text, setText] = useState<string>('');
    const [fontSize, setFontSize] = useState(12);
    const [lineSpacing, setLineSpacing] = useState(1.5);
    const [marginSize, setMarginSize] = useState(20);
    const [paperSize, setPaperSize] = useState<'a4' | 'letter' | 'legal'>('a4');
    const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
    const [fontFamily, setFontFamily] = useState<'helvetica' | 'times' | 'courier'>('helvetica');
    const [pageNumbers, setPageNumbers] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [pdfPreviewPages, setPdfPreviewPages] = useState<string[]>([]);
    const [hasPreview, setHasPreview] = useState(false);
    const [charCount, setCharCount] = useState(0);
    const [wordCount, setWordCount] = useState(0);
    const [editorFontSize, setEditorFontSize] = useState<number>(14);
    const [copied, setCopied] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        setCharCount(text.length);
        setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
    }, [text]);

    // Many non-Latin characters → warn: jsPDF built-in fonts embed only Latin-1
    const nonLatinRatio = useMemo(() => {
        if (!text) return 0;
        const nonLatin = (text.match(/[^\u0000-\u024F\u2000-\u206F]/g) || []).length;
        return nonLatin / text.length;
    }, [text]);
    const showNonLatinWarning = nonLatinRatio > 0.15;

    // Shared PDF builder for both preview and download
    const buildPdf = useCallback(() => {
        const doc = new jsPDF({ orientation, unit: 'mm', format: paperSize });

        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        // Landscape pages get bigger widths — clamp the textbox to the printable area
        const maxWidth = Math.max(20, Math.min(pageWidth - (marginSize * 2), pageWidth * 0.85));

        doc.setFontSize(fontSize);
        doc.setFont(fontFamily, 'normal');

        const lines = doc.splitTextToSize(text, maxWidth);
        const lineHeight = fontSize * 0.352778 * lineSpacing; // Convert pt to mm

        let y = marginSize;

        for (const line of lines) {
            if (y + lineHeight > pageHeight - marginSize) {
                doc.addPage();
                y = marginSize;
            }
            doc.text(line, marginSize, y);
            y += lineHeight;
        }

        if (pageNumbers) {
            const total = doc.getNumberOfPages();
            for (let i = 1; i <= total; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(110);
                doc.text(`${i} / ${total}`, pageWidth - marginSize - 2, pageHeight - (marginSize / 2));
            }
        }

        return doc;
    }, [text, fontSize, lineSpacing, marginSize, paperSize, orientation, fontFamily, pageNumbers]);

    const generatePdf = useCallback(async () => {
        if (!text.trim()) return;

        setIsProcessing(true);

        try {
            const doc = buildPdf();
            const pdfBytes = doc.output('arraybuffer');
            const pdfDoc = await getPdfDocument(new Uint8Array(pdfBytes), 'text-to-pdf');
            const rendered: string[] = [];
            for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
                const page = await pdfDoc.getPage(pageNum);
                const viewport = page.getViewport({ scale: 1.5 });
                const canvas = document.createElement('canvas');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                const ctx = canvas.getContext('2d');
                if (!ctx) continue;
                await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
                rendered.push(canvas.toDataURL('image/png'));
            }
            setPdfPreviewPages(rendered);
            setHasPreview(true);
        } catch (err) {
            console.error('PDF generation error:', err);
        } finally {
            setIsProcessing(false);
        }
    }, [text, buildPdf]);

    const handleDownload = useCallback(() => {
        if (!text.trim()) return;

        buildPdf().save('document.pdf');
    }, [text, buildPdf]);

    const handleCopyText = useCallback(() => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }, [text]);

    const handleClearText = useCallback(() => {
        setText('');
        setPdfPreviewPages([]);
        setHasPreview(false);
    }, []);

    const handleFitViewport = useCallback(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = '';
        }
    }, []);

    const handleReset = () => {
        setText('');
        setFontSize(12);
        setLineSpacing(1.5);
        setMarginSize(20);
        setPaperSize('a4');
        setOrientation('portrait');
        setFontFamily('helvetica');
        setPageNumbers(false);
        setEditorFontSize(14);
        if (textareaRef.current) {
            textareaRef.current.style.height = '';
        }
        setPdfPreviewPages([]);
        setHasPreview(false);
    };

    const hasText = text.trim().length > 0;

    return (
        <ToolWorkspace>
            {/* Settings Panel */}
            <ToolSidebar side="right">
                <ToolSidebarHeader
                    icon={FileText}
                    title="Text to PDF"
                    onReset={handleReset}
                    resetTitle="Reset all settings and text"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar">
                    <div className="space-y-5 animate-fade-in">

                        {/* Stats */}
                        <section className="bg-zinc-900/50 p-3.5 rounded-xl border border-white/[0.06] space-y-2">
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-zinc-400 font-medium">Characters</span>
                                <span className="text-xs text-zinc-200 font-mono tabular-nums">{charCount.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-zinc-400 font-medium">Words</span>
                                <span className="text-xs text-indigo-400 font-mono font-semibold tabular-nums">{wordCount.toLocaleString()}</span>
                            </div>
                        </section>

                        {/* Page Setup */}
                        <section className="space-y-3">
                            <SectionLabel>Page Setup</SectionLabel>

                            <div className="space-y-1.5">
                                <span className="text-xs text-zinc-400 block">Paper Size</span>
                                <Select
                                    value={paperSize}
                                    onChange={(val) => setPaperSize(val as 'a4' | 'letter' | 'legal')}
                                    title="Paper Size"
                                    options={[
                                        { value: 'a4', label: 'A4 (210 × 297 mm)' },
                                        { value: 'letter', label: 'Letter (8.5 × 11 in)' },
                                        { value: 'legal', label: 'Legal (8.5 × 14 in)' }
                                    ]}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-xs text-zinc-400 block">Orientation</span>
                                <SegmentedControl
                                    ariaLabel="Page orientation"
                                    value={orientation}
                                    onChange={setOrientation}
                                    className="w-full grid grid-cols-2"
                                    options={[
                                        { id: 'portrait', label: 'Portrait' },
                                        { id: 'landscape', label: 'Landscape' },
                                    ]}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-xs text-zinc-400 block">Font Family</span>
                                <Select
                                    value={fontFamily}
                                    onChange={(val) => setFontFamily(val as 'helvetica' | 'times' | 'courier')}
                                    title="Font Family"
                                    options={[
                                        { value: 'helvetica', label: 'Helvetica (Sans)' },
                                        { value: 'times', label: 'Times (Serif)' },
                                        { value: 'courier', label: 'Courier (Mono)' }
                                    ]}
                                />
                            </div>

                            <div className="pt-1">
                                <Toggle
                                    enabled={pageNumbers}
                                    onChange={setPageNumbers}
                                    label="Print page numbers"
                                />
                            </div>

                            {showNonLatinWarning && (
                                <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 leading-relaxed">
                                    Default PDF fonts may not render non-Latin text correctly — characters like that may appear garbled. Use a Latin transcription or a dedicated Unicode font loader.
                                </p>
                            )}
                        </section>

                        {/* Typography Settings */}
                        <section className="space-y-3">
                            <SectionLabel>Typography</SectionLabel>

                            <SliderControl
                                label="Font Size"
                                value={fontSize}
                                min={8}
                                max={24}
                                onChange={setFontSize}
                                unit="pt"
                            />

                            <div className="space-y-1.5">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-zinc-400">Line Spacing</span>
                                    <span className="text-[11px] font-mono tabular-nums text-zinc-300 bg-zinc-900 border border-white/[0.08] px-1.5 py-0.5 rounded-md">{lineSpacing}×</span>
                                </div>
                                <Select
                                    value={lineSpacing}
                                    onChange={(val) => setLineSpacing(val)}
                                    title="Line Spacing"
                                    options={[
                                        { value: 1, label: 'Single (1×)' },
                                        { value: 1.15, label: 'Compact (1.15×)' },
                                        { value: 1.5, label: 'Normal (1.5×)' },
                                        { value: 2, label: 'Double (2×)' },
                                        { value: 2.5, label: 'Wide (2.5×)' }
                                    ]}
                                />
                            </div>

                            <SliderControl
                                label="Margin"
                                value={marginSize}
                                min={10}
                                max={40}
                                onChange={setMarginSize}
                                unit="mm"
                            />
                        </section>

                        {/* Info */}
                        <section className="bg-zinc-900/35 p-3.5 rounded-xl border border-white/[0.06]">
                            <SectionLabel className="mb-1.5">About</SectionLabel>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Creates multi-page PDFs with automatic page breaks and customizable typography locally in your browser.
                            </p>
                        </section>
                    </div>
                </div>

                <ToolSidebarFooter>
                    <Button className="w-full h-11" onClick={generatePdf} isLoading={isProcessing} disabled={isProcessing || !hasText}>
                        <Zap size={16} aria-hidden="true" />
                        {isProcessing ? 'Generating...' : hasPreview ? 'Refresh Preview' : 'Preview PDF'}
                    </Button>

                    {hasPreview && (
                        <Button variant="secondary" className="w-full h-10" onClick={handleDownload}>
                            <Download size={16} aria-hidden="true" /> Download PDF
                        </Button>
                    )}
                </ToolSidebarFooter>
            </ToolSidebar>

            {/* Editor Area */}
            <ToolStage side="left" className="flex-col items-stretch justify-start border-b md:border-b-0 border-white/[0.08]">
                {!hasPreview ? (
                    <div className="relative flex-1 min-h-0 flex flex-col">
                        {/* Editor Header Bar with Resizable Text controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-white/[0.08]">
                            <div className="flex items-center gap-2">
                                <Type size={16} className="text-indigo-400" aria-hidden="true" />
                                <label htmlFor="text-to-pdf-editor" className="text-xs text-zinc-200 font-semibold uppercase tracking-wider font-unbounded">
                                    Document Text
                                </label>
                                <span className="hidden sm:inline-block text-xs text-zinc-500 font-mono tabular-nums">
                                    ({charCount.toLocaleString()} chars · {wordCount.toLocaleString()} words)
                                </span>
                            </div>

                            {/* Resizable Text Controls & Actions */}
                            <div className="flex items-center gap-1.5 bg-zinc-900/90 border border-white/[0.08] rounded-xl p-1">
                                <span className="text-[11px] text-zinc-400 font-medium px-1.5 hidden sm:inline">Text Size</span>
                                <button
                                    type="button"
                                    onClick={() => setEditorFontSize(prev => Math.max(11, prev - 1))}
                                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    title="Decrease text size (A-)"
                                    aria-label="Decrease editor text size"
                                >
                                    A-
                                </button>
                                <span className="text-xs font-mono font-semibold tabular-nums text-indigo-400 px-1 min-w-[34px] text-center">
                                    {editorFontSize}px
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setEditorFontSize(prev => Math.min(24, prev + 1))}
                                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    title="Increase text size (A+)"
                                    aria-label="Increase editor text size"
                                >
                                    A+
                                </button>

                                <div className="w-px h-4 bg-white/10 mx-1" />

                                <button
                                    type="button"
                                    onClick={handleFitViewport}
                                    className="px-2.5 h-7 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 hover:text-white text-[11px] font-medium flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    title="Reset textarea height to fit viewport"
                                >
                                    Fit Viewport
                                </button>

                                {hasText && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={handleCopyText}
                                            className="w-7 h-7 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 hover:text-indigo-400 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            title="Copy text to clipboard"
                                            aria-label="Copy text to clipboard"
                                        >
                                            {copied ? <Check size={13} className="text-emerald-400" aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleClearText}
                                            className="w-7 h-7 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 hover:text-red-400 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                            title="Clear text"
                                            aria-label="Clear text"
                                        >
                                            <Trash2 size={13} aria-hidden="true" />
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Resizable Textarea fitting viewport by default */}
                        <div className="relative flex-1 min-h-0 flex flex-col">
                            <textarea
                                id="text-to-pdf-editor"
                                ref={textareaRef}
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                style={{ fontSize: `${editorFontSize}px` }}
                                className="flex-1 min-h-[160px] w-full bg-zinc-900/50 border border-white/[0.08] rounded-2xl text-zinc-200 font-mono p-5 md:p-6 resize-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus:border-indigo-500/40 transition-colors custom-scrollbar leading-relaxed placeholder:text-zinc-600"
                                placeholder="Type or paste your text here...

Your text will be converted to a professional PDF document with customizable font size, line spacing, and margins.

Supports multi-page documents with automatic page breaks."
                            />
                        </div>

                        {/* Subtle helper bar */}
                        <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-2 px-1">
                            <span>Default layout fits into viewport · Drag bottom-right corner to resize</span>
                            <span className="font-mono tabular-nums">{charCount.toLocaleString()} chars · {wordCount.toLocaleString()} words</span>
                        </div>
                    </div>
                ) : (
                    <div className="relative flex-1 min-h-0 flex flex-col">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <FileText size={16} className="text-indigo-400" aria-hidden="true" />
                                <span className="text-xs text-indigo-400 font-semibold uppercase tracking-widest font-unbounded">PDF Preview</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setPdfPreviewPages([]);
                                    setHasPreview(false);
                                }}
                                className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-zinc-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                <ArrowLeft size={14} aria-hidden="true" />
                                Back to Editor
                            </button>
                        </div>
                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-4 pr-1">
                            {pdfPreviewPages.map((src, idx) => (
                                <div key={idx} className="bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-3 flex flex-col items-center gap-2">
                                    <img
                                        src={src}
                                        alt={`PDF Page ${idx + 1}`}
                                        className="max-w-full max-h-[58vh] object-contain rounded-lg bg-white shadow-xl"
                                    />
                                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                                        Page {idx + 1} of {pdfPreviewPages.length}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </ToolStage>
        </ToolWorkspace>
    );
};
