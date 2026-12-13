/// <reference lib="dom" />
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SliderControl, SectionLabel } from '../../components/EditorControls';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { FileData } from '../../types';
import { 
  Download, 
  Eye, 
  ShieldCheck, 
  ChevronLeft, 
  ChevronRight, 
  Loader2, 
  Hash,
  Stamp
} from 'lucide-react';
import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { setupPdfWorker, getPdfDocument, validatePdfFile, classifyPdfError } from '../../utils/pdfWorker';
import { logToolFailure } from '../../utils/toolHealth';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

// Shared PDF.js worker (local-first with CDN fallback) — see utils/pdfWorker.ts
setupPdfWorker();

type ToolMode = 'watermark' | 'numbering';
type NumberPosition = 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';

const WATERMARK_PRESETS = ['CONFIDENTIAL', 'DRAFT', 'SAMPLE', 'COPY', 'RESTRICTED'];
const COLOR_PRESETS = [
  { label: 'Crimson', hex: '#EF4444', rgb: { r: 239, g: 68, b: 68 } },
  { label: 'Indigo', hex: '#6366F1', rgb: { r: 99, g: 102, b: 241 } },
  { label: 'Slate Gray', hex: '#71717A', rgb: { r: 113, g: 113, b: 122 } },
  { label: 'Deep Black', hex: '#000000', rgb: { r: 0, g: 0, b: 0 } },
];

export const PdfWatermark: React.FC = () => {
  const { file, select, clear } = useToolFile();
  const [activeTab, setActiveTab] = useState<ToolMode>('watermark');
  const [pageCount, setPageCount] = useState<number>(0);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);

  // Watermark state
  const [watermarkText, setWatermarkText] = useState<string>('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(30); // 10-100%
  const [watermarkAngle, setWatermarkAngle] = useState<number>(45); // 0, 45, 90
  const [watermarkFontSize, setWatermarkFontSize] = useState<number>(54);
  const [watermarkColor, setWatermarkColor] = useState(COLOR_PRESETS[0]);
  const [watermarkPages, setWatermarkPages] = useState<'all' | 'first' | 'odd' | 'even'>('all');

  // Page numbering state
  const [enableNumbering, setEnableNumbering] = useState<boolean>(false);
  const [numberFormat, setNumberFormat] = useState<string>('Page {n} of {total}');
  const [numberPosition, setNumberPosition] = useState<NumberPosition>('bottom-center');
  const [numberFontSize, setNumberFontSize] = useState<number>(11);
  const [numberStartAt, setNumberStartAt] = useState<number>(1);
  const [numberMargin, setNumberMargin] = useState<number>(24);

  // Status
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pdfJsDoc, setPdfJsDoc] = useState<any>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Load PDF when file is selected
  useEffect(() => {
    if (!file) {
      setPageCount(0);
      setCurrentPageIndex(0);
      setPdfJsDoc(null);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const validationError = await validatePdfFile(file.file);
        if (validationError) { if (!cancelled) { setLoadError(validationError); } return; }
        const buf = await file.file.arrayBuffer();
        if (cancelled) return;
        const doc = await getPdfDocument(buf, 'pdf-watermark');
        if (cancelled) { try { await doc.destroy(); } catch { /* ignore */ } return; }
        // Destroy previous doc to avoid worker leaks
        setPdfJsDoc((prev: any) => { if (prev) { try { prev.destroy(); } catch { /* ignore */ } } return doc; });
        setPageCount(doc.numPages);
        setCurrentPageIndex(0);
      } catch (err) {
        if (!cancelled) {
          logToolFailure('pdf-watermark', err, { stage: 'pdf-preview-load' });
          setLoadError(classifyPdfError(err));
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [file]);

  // Destroy PDF.js doc on unmount
  useEffect(() => {
    return () => { setPdfJsDoc((prev: any) => { if (prev) { try { prev.destroy(); } catch { /* ignore */ } } return null; }); };
  }, []);

  // Render preview canvas with watermark and page numbers
  useEffect(() => {
    if (!pdfJsDoc || !previewCanvasRef.current) return;

    let isCurrent = true;
    const renderPreview = async () => {
      setPreviewLoading(true);
      try {
        const page = await pdfJsDoc.getPage(currentPageIndex + 1);
        if (!isCurrent) return;

        const canvas = previewCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const viewport = page.getViewport({ scale: 1.2 });
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        // Render base PDF page
        await page.render({ canvasContext: ctx, viewport } as any).promise;
        if (!isCurrent) return;

        // Render watermark preview overlay if enabled for this page
        const shouldWatermark = 
          watermarkPages === 'all' ||
          (watermarkPages === 'first' && currentPageIndex === 0) ||
          (watermarkPages === 'odd' && currentPageIndex % 2 === 0) ||
          (watermarkPages === 'even' && currentPageIndex % 2 === 1);

        if (shouldWatermark && watermarkText.trim()) {
          ctx.save();
          ctx.translate(viewport.width / 2, viewport.height / 2);
          ctx.rotate((-watermarkAngle * Math.PI) / 180);
          ctx.globalAlpha = watermarkOpacity / 100;
          ctx.fillStyle = watermarkColor.hex;
          ctx.font = `bold ${watermarkFontSize * 1.2}px Helvetica, Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(watermarkText, 0, 0);
          ctx.restore();
        }

        // Render page numbering preview overlay
        if (enableNumbering || activeTab === 'numbering') {
          const num = currentPageIndex + numberStartAt;
          const label = numberFormat
            .replace('{n}', num.toString())
            .replace('{total}', pageCount.toString());

          ctx.save();
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = '#18181b';
          ctx.font = `${numberFontSize * 1.2}px Helvetica, Arial, sans-serif`;

          const margin = numberMargin * 1.2;
          let x = viewport.width / 2;
          let y = viewport.height - margin;
          let textAlign: CanvasTextAlign = 'center';

          if (numberPosition.includes('left')) {
            x = margin;
            textAlign = 'left';
          } else if (numberPosition.includes('right')) {
            x = viewport.width - margin;
            textAlign = 'right';
          }

          if (numberPosition.includes('top')) {
            y = margin + (numberFontSize * 1.2);
          }

          ctx.textAlign = textAlign;
          ctx.fillText(label, x, y);
          ctx.restore();
        }
      } catch (err) {
        console.error('Failed to render preview canvas:', err);
      } finally {
        if (isCurrent) setPreviewLoading(false);
      }
    };

    renderPreview();

    return () => {
      isCurrent = false;
    };
  }, [
    pdfJsDoc,
    currentPageIndex,
    watermarkText,
    watermarkOpacity,
    watermarkAngle,
    watermarkFontSize,
    watermarkColor,
    watermarkPages,
    enableNumbering,
    activeTab,
    numberFormat,
    numberPosition,
    numberFontSize,
    numberStartAt,
    numberMargin
  ]);

  // Process and Stamp PDF using pdf-lib
  const handleStampAndDownload = async () => {
    if (!file) return;
    setIsProcessing(true);
    setLoadError(null);

    try {
      const buffer = await file.file.arrayBuffer();
      let pdfDoc;
      try {
        pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
      } catch (loadErr) {
        logToolFailure('pdf-watermark', loadErr, { stage: 'pdf-lib-load' });
        setLoadError(classifyPdfError(loadErr));
        return;
      }
      const pages = pdfDoc.getPages();
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const { width, height } = page.getSize();

        // 1. Watermark Stamp
        const shouldWatermark = 
          watermarkPages === 'all' ||
          (watermarkPages === 'first' && i === 0) ||
          (watermarkPages === 'odd' && i % 2 === 0) ||
          (watermarkPages === 'even' && i % 2 === 1);

        if (shouldWatermark && watermarkText.trim()) {
          const textWidth = font.widthOfTextAtSize(watermarkText, watermarkFontSize);
          const rad = (watermarkAngle * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);

          // Center coordinate
          const x = (width / 2) - (textWidth / 2) * cos;
          const y = (height / 2) - (textWidth / 2) * sin;

          page.drawText(watermarkText, {
            x,
            y,
            size: watermarkFontSize,
            font: font,
            color: rgb(
              watermarkColor.rgb.r / 255, 
              watermarkColor.rgb.g / 255, 
              watermarkColor.rgb.b / 255
            ),
            opacity: watermarkOpacity / 100,
            rotate: degrees(watermarkAngle)
          });
        }

        // 2. Page Numbering
        if (enableNumbering || activeTab === 'numbering') {
          const num = i + numberStartAt;
          const label = numberFormat
            .replace('{n}', num.toString())
            .replace('{total}', pages.length.toString());

          const textWidth = regularFont.widthOfTextAtSize(label, numberFontSize);
          let x = (width / 2) - (textWidth / 2);
          let y = numberMargin;

          if (numberPosition.includes('left')) {
            x = numberMargin;
          } else if (numberPosition.includes('right')) {
            x = width - textWidth - numberMargin;
          }

          if (numberPosition.includes('top')) {
            y = height - numberMargin - numberFontSize;
          }

          page.drawText(label, {
            x,
            y,
            size: numberFontSize,
            font: regularFont,
            color: rgb(0.15, 0.15, 0.15),
            opacity: 0.85
          });
        }
      }

      const stampedPdfBytes = await pdfDoc.save();
      const blob = new Blob([stampedPdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      const baseName = file.file.name.replace(/\.[^/.]+$/, '');
      const link = document.createElement('a');
      link.href = url;
      link.download = `${baseName}_stamped.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      logToolFailure('pdf-watermark', err, { stage: 'pdf-stamp' });
      setLoadError('Export failed. If the PDF is password-protected, unlock it first and try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileSelect = (f: FileData | FileData[]) => {
    const selected = Array.isArray(f) ? f[0] : f;
    if (!selected) return;
    setLoadError(null);
    select(selected);
  };

  const handleReset = () => {
    clear();
    setLoadError(null);
  };

  if (!file) {
    return (
      <ToolShell
        icon={Stamp}
        title="PDF Watermark"
        description="Stamp confidential watermarks, custom branding, and page numbers onto any PDF document."
        features={[
          { icon: Stamp, label: 'Custom Watermarks', desc: 'CONFIDENTIAL, DRAFT & More' },
          { icon: Hash, label: 'Page Numbers', desc: 'Custom Headers & Footers' },
          { icon: Eye, label: 'Live Page Preview', desc: 'Interactive Visual Check' },
          { icon: ShieldCheck, label: '100% Client-Side', desc: 'No Server Uploads' },
        ]}
        file={file}
        accept=".pdf,application/pdf"
        uploadLabel="Add PDF Document"
        uploadDescription="Supports multi-page PDF documents of any size"
        onFileSelect={handleFileSelect}
        error={loadError}
      >
        <></>
      </ToolShell>
    );
  }

  return (
    <ToolShell
      icon={Stamp}
      title="PDF Watermark"
      description="Stamp confidential watermarks, custom branding, and page numbers onto any PDF document."
      features={[
        { icon: Stamp, label: 'Custom Watermarks', desc: 'CONFIDENTIAL, DRAFT & More' },
        { icon: Hash, label: 'Page Numbers', desc: 'Custom Headers & Footers' },
        { icon: Eye, label: 'Live Page Preview', desc: 'Interactive Visual Check' },
        { icon: ShieldCheck, label: '100% Client-Side', desc: 'No Server Uploads' },
      ]}
      file={file}
      accept=".pdf,application/pdf"
      uploadLabel="Add PDF Document"
      uploadDescription="Supports multi-page PDF documents of any size"
      onFileSelect={handleFileSelect}
      error={loadError}
    >
      <ToolWorkspace maxWidth="max-w-7xl">
        {/* Left Stage: Live PDF Page Canvas Preview */}
        <ToolStage side="left" className="flex-col items-stretch justify-between gap-3 border-b md:border-b-0 border-white/[0.08]">
          <div className="flex items-center justify-between gap-3 text-xs text-zinc-400 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Eye size={14} className="text-indigo-400 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-zinc-200 truncate">{file.file.name}</span>
            </div>
            <span className="font-mono tabular-nums text-indigo-400 shrink-0">{pageCount} Pages</span>
          </div>

          {/* Canvas Container */}
          <div className="relative flex-1 min-h-0 rounded-2xl overflow-hidden bg-zinc-950/90 border border-white/[0.08] flex items-center justify-center p-3">
            {previewLoading && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-10">
                <Loader2 size={28} className="animate-spin text-indigo-400" aria-hidden="true" />
              </div>
            )}
            {loadError && !previewLoading && (
              <div role="alert" className="absolute inset-0 flex items-center justify-center p-6 z-10">
                <div className="bg-red-500/10 border border-red-500/25 rounded-xl p-4 max-w-sm text-center">
                  <p className="text-xs text-red-400">{loadError}</p>
                </div>
              </div>
            )}
            <canvas
              ref={previewCanvasRef}
              className="max-w-full max-h-full object-contain shadow-2xl rounded-md"
            />
          </div>

          {/* Page Navigation */}
          <div className="flex items-center justify-between pt-1 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={currentPageIndex === 0}
              onClick={() => setCurrentPageIndex(prev => Math.max(0, prev - 1))}
              className="text-xs"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              Prev Page
            </Button>

            <span className="text-xs font-mono tabular-nums text-zinc-400">
              Page <span className="text-white font-semibold">{currentPageIndex + 1}</span> of {pageCount}
            </span>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={currentPageIndex >= pageCount - 1}
              onClick={() => setCurrentPageIndex(prev => Math.min(pageCount - 1, prev + 1))}
              className="text-xs"
            >
              Next Page
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </ToolStage>

        {/* Right Sidebar: Controls & Stamp Action */}
        <ToolSidebar side="right">
          <ToolSidebarHeader
            icon={Stamp}
            title="Watermark & Numbers"
            onReset={handleReset}
            resetTitle="Load another document"
          />

          <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar space-y-5">
            {/* Mode Switcher Tabs */}
            <SegmentedControl
              ariaLabel="Stamp tool mode"
              value={activeTab}
              onChange={setActiveTab}
              className="w-full grid grid-cols-2"
              options={[
                { id: 'watermark', label: 'Watermark', icon: Stamp },
                { id: 'numbering', label: 'Page Numbers', icon: Hash },
              ]}
            />

            {/* TAB 1: WATERMARK SETTINGS */}
            {activeTab === 'watermark' && (
              <div className="space-y-4 animate-fade-in">
                {/* Text input & Presets */}
                <div className="space-y-2">
                  <label htmlFor="pdf-watermark-text" className="text-xs font-medium text-zinc-400 tracking-tight block">
                    Watermark Text
                  </label>
                  <input
                    id="pdf-watermark-text"
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="Enter watermark text..."
                    className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 font-semibold"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {WATERMARK_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={watermarkText === preset}
                        onClick={() => setWatermarkText(preset)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                          watermarkText === preset
                            ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-200'
                            : 'bg-zinc-900/70 border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/15'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Opacity & Font Size Sliders */}
                <SliderControl
                  label="Opacity"
                  value={watermarkOpacity}
                  min={10}
                  max={90}
                  onChange={setWatermarkOpacity}
                  unit="%"
                />

                <SliderControl
                  label="Font Size"
                  value={watermarkFontSize}
                  min={24}
                  max={96}
                  onChange={setWatermarkFontSize}
                  unit="px"
                />

                {/* Angle */}
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-zinc-400 block">Angle</span>
                  <SegmentedControl
                    ariaLabel="Watermark angle"
                    value={String(watermarkAngle) as '0' | '45' | '90'}
                    onChange={(v) => setWatermarkAngle(Number(v))}
                    className="w-full grid grid-cols-3"
                    options={[
                      { id: '0', label: '0°' },
                      { id: '45', label: '45°' },
                      { id: '90', label: '90°' },
                    ]}
                  />
                </div>

                {/* Color Selection */}
                <div className="space-y-2">
                  <span className="text-xs font-medium text-zinc-400 block">Color</span>
                  <div className="flex gap-2.5">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        aria-label={c.label}
                        aria-pressed={watermarkColor.label === c.label}
                        onClick={() => setWatermarkColor(c)}
                        className={`w-7 h-7 rounded-lg border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                          watermarkColor.label === c.label ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-zinc-950 scale-105 border-white/40' : 'border-white/15'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.label}
                      />
                    ))}
                  </div>
                </div>

                {/* Target Pages */}
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-zinc-400 block">Apply To Pages</span>
                  <SegmentedControl
                    ariaLabel="Apply watermark to pages"
                    value={watermarkPages}
                    onChange={setWatermarkPages}
                    className="w-full grid grid-cols-4"
                    options={[
                      { id: 'all', label: 'All' },
                      { id: 'first', label: 'First' },
                      { id: 'odd', label: 'Odd' },
                      { id: 'even', label: 'Even' },
                    ]}
                  />
                </div>
              </div>
            )}

            {/* TAB 2: PAGE NUMBERING SETTINGS */}
            {activeTab === 'numbering' && (
              <div className="space-y-4 animate-fade-in">
                <div className="pt-0.5">
                  <Toggle
                    enabled={enableNumbering}
                    onChange={setEnableNumbering}
                    label="Keep page numbers active across tabs"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-zinc-400 block">Format Template</span>
                  <Select<string>
                    value={numberFormat}
                    onChange={setNumberFormat}
                    title="Page number format template"
                    options={[
                      { value: 'Page {n} of {total}', label: 'Page {n} of {total}' },
                      { value: '{n} / {total}', label: '{n} / {total}' },
                      { value: 'Page {n}', label: 'Page {n}' },
                      { value: '{n}', label: '{n}' },
                    ]}
                  />
                </div>

                {/* Position Grid */}
                <div className="space-y-2">
                  <SectionLabel className="mb-1">Placement</SectionLabel>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { key: 'top-left', label: 'Top Left' },
                      { key: 'top-center', label: 'Top Center' },
                      { key: 'top-right', label: 'Top Right' },
                      { key: 'bottom-left', label: 'Bottom Left' },
                      { key: 'bottom-center', label: 'Bottom Center' },
                      { key: 'bottom-right', label: 'Bottom Right' }
                    ].map((pos) => (
                      <button
                        key={pos.key}
                        type="button"
                        aria-pressed={numberPosition === pos.key}
                        onClick={() => setNumberPosition(pos.key as NumberPosition)}
                        className={`py-2 px-1 text-[11px] font-medium rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
                          numberPosition === pos.key
                            ? 'bg-indigo-500/15 border-indigo-500/35 text-white'
                            : 'bg-zinc-900/60 border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/15'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Start Number & Margin */}
                <div className="space-y-1.5">
                  <label htmlFor="pdf-number-start" className="text-xs font-medium text-zinc-400 block">
                    Start Number
                  </label>
                  <input
                    id="pdf-number-start"
                    type="number"
                    min={1}
                    value={numberStartAt}
                    onChange={(e) => setNumberStartAt(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                </div>

                <SliderControl
                  label="Margin"
                  value={numberMargin}
                  min={12}
                  max={48}
                  onChange={setNumberMargin}
                  unit="px"
                />

                <SliderControl
                  label="Font Size"
                  value={numberFontSize}
                  min={8}
                  max={24}
                  onChange={setNumberFontSize}
                  unit="pt"
                />
              </div>
            )}

            {/* Stamp & Download CTA */}
            <div className="pt-2">
              <Button
                type="button"
                onClick={handleStampAndDownload}
                disabled={isProcessing}
                isLoading={isProcessing}
                className="w-full h-11"
              >
                <Download size={16} aria-hidden="true" />
                Stamp & Download PDF
              </Button>
            </div>
          </div>
        </ToolSidebar>
      </ToolWorkspace>
    </ToolShell>
  );
};
