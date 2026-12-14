/// <reference lib="dom" />
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { pipeline, AutoModel, AutoProcessor, RawImage } from '@huggingface/transformers';
import { configureLocalAiRuntime } from '../../utils/localAi';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { FileData } from '../../types';
import { Eraser, Download, RefreshCcw, AlertCircle, Layers, Brush, Sparkles, Paintbrush, ShieldCheck, ImagePlus, Copy, Check, HardDrive } from 'lucide-react';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { preprocessImageFileData } from '../../utils/imagePreprocess';
import { ToolShell } from '../../components/ToolShell';
import {
  ToolWorkspace,
  ToolSidebar,
  ToolSidebarHeader,
  ToolStage,
  BeforeAfterSlider,
} from '../../components/WorkspaceLayout';
import { useToolFile } from '../../hooks/useToolFile';

type BrushMode = 'erase' | 'restore' | null;
type BgMode = 'transparent' | 'color' | 'image';

const BG_MODELS = [
  { value: 'briaai/RMBG-1.4', label: 'Bria RMBG-1.4', description: 'High Quality · Universal' },
  { value: 'onnx-community/ormbg-ONNX', label: 'Open RMBG (Apache-2.0)', description: 'Free Open-Source · Sharp Cutouts' },
  { value: 'Xenova/modnet', label: 'MODNet', description: 'Fast · Portraits & People' },
];

const BG_SWATCHES = ['#ffffff', '#000000', '#4f46e5', '#10b981', '#f43f5e'];

// Cache local ONNX pipelines/models across runs by model ID
const cachedPipelines = new Map<string, Awaited<ReturnType<typeof pipeline>>>();
const cachedCustomModels = new Map<string, { model: any; processor: any }>();

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export const BackgroundRemover: React.FC = () => {
  const { file, select, clear } = useToolFile();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileSelect = async (selectedFile: FileData | FileData[]) => {
    const first = Array.isArray(selectedFile) ? selectedFile[0] : selectedFile;
    if (!first) return;
    setIsProcessing(true);
    const processed = await preprocessImageFileData(first);
    select(processed);
    setIsProcessing(false);
  };

  const [resultImage, setResultImage] = useState<string | null>(null);
  const [workingImage, setWorkingImage] = useState<string | null>(null); // current touch-up state
  const [isEdited, setIsEdited] = useState(false);
  const [brushMode, setBrushMode] = useState<BrushMode>(null);
  const [brushRadius, setBrushRadius] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [sliderPosition, setSliderPosition] = useState(50);
  const [progress, setProgress] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [modelId, setModelId] = useState(BG_MODELS[0].value);
  const [bgMode, setBgMode] = useState<BgMode>('transparent');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null);
  const [shadowBlur, setShadowBlur] = useState(0);
  const [edgeRefine, setEdgeRefine] = useState(0);
  const [composedImage, setComposedImage] = useState<string | null>(null);
  const [modelCached, setModelCached] = useState(false);
  const [elapsedSec, setElapsedSec] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const bgFileRef = useRef<HTMLInputElement>(null);

  const checkModelCache = useCallback(async (id: string) => {
    if (cachedPipelines.has(id) || cachedCustomModels.has(id)) {
      setModelCached(true);
      return;
    }
    try {
      if ('caches' in window) {
        const cache = await caches.open('transformers-cache');
        const keys = await cache.keys();
        const found = keys.some((req) => req.url.includes(id) && req.url.endsWith('.onnx'));
        setModelCached(found);
        return;
      }
    } catch { /* ignore cache API restriction */ }
    setModelCached(false);
  }, []);

  useEffect(() => {
    checkModelCache(modelId);
  }, [modelId, checkModelCache]);

  // Touch-up refs: full-resolution offscreen working canvas + brush interaction
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalImgRef = useRef<HTMLImageElement | null>(null);
  const aiResultImgRef = useRef<HTMLImageElement | null>(null);
  const viewCanvasRef = useRef<HTMLCanvasElement>(null);
  const isBrushingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  // Brush cursor preview position (CSS px over the display canvas)
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  const handleReset = () => {
    clear();
    setResultImage(null);
    setWorkingImage(null);
    setIsEdited(false);
    setBrushMode(null);
    setError(null);
    setIsProcessing(false);
    workCanvasRef.current = null;
    aiResultImgRef.current = null;
    originalImgRef.current = null;
  };

  // Sync brush display canvas with the working canvas whenever brush mode toggles on
  useEffect(() => {
    if (!brushMode || !workCanvasRef.current || !viewCanvasRef.current) return;
    const ctx = viewCanvasRef.current.getContext('2d');
    const w = workCanvasRef.current;
    if (ctx && w.width > 0) {
      viewCanvasRef.current.width = w.width;
      viewCanvasRef.current.height = w.height;
      ctx.clearRect(0, 0, w.width, w.height);
      ctx.drawImage(w, 0, 0);
    }
  }, [brushMode, workingImage]);

  const initWorkCanvas = async (aiUrl: string, originalUrl: string | undefined) => {
    const loadImg = (src: string): Promise<HTMLImageElement> => new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
    try {
      const aiImg = await loadImg(aiUrl);
      aiResultImgRef.current = aiImg;
      if (originalUrl) {
        originalImgRef.current = await loadImg(originalUrl).catch(() => null);
      }
      const c = document.createElement('canvas');
      c.width = aiImg.width;
      c.height = aiImg.height;
      const ctx = c.getContext('2d');
      if (ctx) ctx.drawImage(aiImg, 0, 0);
      workCanvasRef.current = c;
    } catch (e) {
      console.error('Failed to init touch-up canvas', e);
    }
  };

  const getBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result.split(',')[1]);
        } else {
          reject(new Error("Failed to read file"));
        }
      };
      reader.onerror = reject;
    });
  };

  const handleRemoveBackground = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setElapsedSec(null);
    setProgress(modelCached ? null : 0);
    setStatusLabel(modelCached ? 'Loading model from browser cache…' : 'Downloading local AI model…');
    const t0 = performance.now();

    try {
      configureLocalAiRuntime();
      const onProgress = (info: { status?: string; progress?: number }) => {
        if (typeof info?.progress === 'number') {
          setProgress(Math.round(info.progress));
          setStatusLabel(`Downloading local model (${Math.round(info.progress)}%)…`);
        }
      };

      let imageUrl: string;

      if (modelId === 'briaai/RMBG-1.4' || modelId === 'onnx-community/ormbg-ONNX') {
        let entry = cachedCustomModels.get(modelId);
        if (!entry) {
          const [model, processor] = await Promise.all([
            (AutoModel.from_pretrained as Function)(modelId, {
              config: { model_type: 'custom' },
              progress_callback: onProgress,
            }),
            (AutoProcessor.from_pretrained as Function)(modelId, {
              config: {
                do_normalize: true,
                do_pad: false,
                do_rescale: true,
                do_resize: true,
                image_mean: [0.5, 0.5, 0.5],
                feature_extractor_type: 'ImageFeatureExtractor',
                image_std: [1, 1, 1],
                resample: 2,
                rescale_factor: 0.00392156862745098,
                size: { width: 1024, height: 1024 },
              },
            }),
          ]);
          entry = { model, processor };
          cachedCustomModels.set(modelId, entry);
        }

        setProgress(null);
        setStatusLabel('Isolating subject locally…');

        const image = await RawImage.fromURL(file.previewUrl);
        const { pixel_values } = await entry.processor(image);
        const inputName: string =
          entry.model?.session?.inputNames?.[0] ??
          (modelId === 'onnx-community/ormbg-ONNX' ? 'pixel_values' : 'input');
        const res = await entry.model({ [inputName]: pixel_values });
        const outTensor = res.output ?? res.logits ?? Object.values(res)[0];
        const mask = await RawImage.fromTensor(outTensor[0].clamp(0, 1).mul(255).to('uint8')).resize(image.width, image.height);

        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not create output canvas.');
        ctx.drawImage(image.toCanvas() as unknown as CanvasImageSource, 0, 0);
        const pixelData = ctx.getImageData(0, 0, image.width, image.height);
        for (let i = 0; i < mask.data.length; i++) {
          pixelData.data[4 * i + 3] = mask.data[i];
        }
        ctx.putImageData(pixelData, 0, 0);
        imageUrl = canvas.toDataURL('image/png');
      } else {
        let segmenter = cachedPipelines.get(modelId);
        if (!segmenter) {
          segmenter = await (pipeline as Function)('background-removal', modelId, {
            progress_callback: onProgress,
          });
          cachedPipelines.set(modelId, segmenter);
        }

        setProgress(null);
        setStatusLabel('Isolating subject locally…');

        const out = await (segmenter as Function)(file.previewUrl);
        const raw = Array.isArray(out) ? out[0] : out;
        if (!raw) throw new Error('The local AI model could not process this image.');

        if (typeof raw.toBlob === 'function') {
          const blob: Blob = await raw.toBlob('image/png');
          imageUrl = await blobToDataUrl(blob);
        } else if (typeof raw.toCanvas === 'function') {
          const outCanvas = raw.toCanvas() as any;
          if (typeof outCanvas.toDataURL === 'function') {
            imageUrl = outCanvas.toDataURL('image/png');
          } else if (typeof outCanvas.convertToBlob === 'function') {
            const blob: Blob = await outCanvas.convertToBlob({ type: 'image/png' });
            imageUrl = await blobToDataUrl(blob);
          } else {
            throw new Error('Unsupported canvas output.');
          }
        } else {
          throw new Error('Unexpected output from local background removal model.');
        }
      }

      await initWorkCanvas(imageUrl, file.previewUrl);
      setWorkingImage(imageUrl);
      setIsEdited(false);
      setResultImage(imageUrl);
      setBrushMode(null);
      setModelCached(true);
      setElapsedSec(((performance.now() - t0) / 1000).toFixed(1));
    } catch (err) {
      console.error(err);
      setError((err as Error).message || 'An error occurred while removing the background locally.');
    } finally {
      setIsProcessing(false);
      setProgress(null);
      setStatusLabel('');
    }
  };

  // ── Touch-up brush mechanics ──────────────────────────────────────────────
  const featheredGradient = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    return g;
  };

  // Erase: remove alpha with a soft destination-out gradient stamp
  const stampErase = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = featheredGradient(ctx, x, y, r);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Restore: paint original pixels back through the same feathered brush mask
  const stampRestore = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, r: number) => {
    const size = Math.ceil(r * 2) + 2;
    const ox = Math.round(x - r - 1);
    const oy = Math.round(y - r - 1);
    const stamp = document.createElement('canvas');
    stamp.width = size;
    stamp.height = size;
    const sCtx = stamp.getContext('2d');
    if (!sCtx) return;
    // Soft mask
    sCtx.fillStyle = featheredGradient(sCtx, r + 1, r + 1, r);
    sCtx.beginPath();
    sCtx.arc(r + 1, r + 1, r, 0, Math.PI * 2);
    sCtx.fill();
    // Mask the original pixels into the stamp
    sCtx.globalCompositeOperation = 'source-in';
    sCtx.drawImage(img, -ox, -oy);
    ctx.drawImage(stamp, ox, oy);
  };

  const getContainScale = (view: HTMLCanvasElement, rect: DOMRect) =>
    Math.min(rect.width / view.width, rect.height / view.height);

  const canvasPoint = (e: React.MouseEvent | React.TouchEvent): { x: number; y: number } | null => {
    const view = viewCanvasRef.current;
    const clientPoint = 'touches' in e ? e.touches[0] : e;
    if (!view || !clientPoint || !view.width || !view.height) return null;
    const rect = view.getBoundingClientRect();
    const scale = getContainScale(view, rect);
    const offsetX = (rect.width - view.width * scale) / 2;
    const offsetY = (rect.height - view.height * scale) / 2;
    return {
      x: (clientPoint.clientX - rect.left - offsetX) / scale,
      y: (clientPoint.clientY - rect.top - offsetY) / scale,
    };
  };

  const applyStamp = (x: number, y: number) => {
    const work = workCanvasRef.current;
    const view = viewCanvasRef.current;
    const workCtx = work?.getContext('2d');
    const viewCtx = view?.getContext('2d');
    if (!workCtx || !viewCtx || !work || !view) return;
    const rect = view.getBoundingClientRect();
    const scale = rect.width && view.width ? getContainScale(view, rect) : 1;
    const r = brushRadius / Math.max(0.05, scale);
    if (brushMode === 'erase') {
      stampErase(workCtx, x, y, r);
      stampErase(viewCtx, x, y, r);
    } else if (brushMode === 'restore' && originalImgRef.current) {
      stampRestore(workCtx, originalImgRef.current, x, y, r);
      stampRestore(viewCtx, originalImgRef.current, x, y, r);
    }
  };

  const handleBrushDown = (e: React.MouseEvent) => {
    if (!brushMode) return;
    e.preventDefault();
    const p = canvasPoint(e);
    if (!p) return;
    isBrushingRef.current = true;
    lastPointRef.current = p;
    applyStamp(p.x, p.y);
  };

  const handleBrushMove = (e: React.MouseEvent) => {
    if (!brushMode) return;
    const view = viewCanvasRef.current;
    if (view) {
      const rect = view.getBoundingClientRect();
      setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
    if (!isBrushingRef.current) return;
    e.preventDefault();
    const p = canvasPoint(e);
    if (!p) return;
    // Interpolate along the drag path for a continuous stroke
    const last = lastPointRef.current ?? p;
    const dist = Math.hypot(p.x - last.x, p.y - last.y);
    const step = Math.max(brushRadius * 0.25, 1);
    const n = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= n; i++) {
      applyStamp(last.x + ((p.x - last.x) * i) / n, last.y + ((p.y - last.y) * i) / n);
    }
    lastPointRef.current = p;
  };

  const handleBrushUp = () => {
    if (!isBrushingRef.current) return;
    isBrushingRef.current = false;
    lastPointRef.current = null;
    // Persist the touched-up state as a data URL for export / preview
    const work = workCanvasRef.current;
    if (work) {
      setWorkingImage(work.toDataURL('image/png'));
      setIsEdited(true);
    }
  };

  const resetTouchUp = useCallback(() => {
    const aiImg = aiResultImgRef.current;
    const work = workCanvasRef.current;
    if (!aiImg || !work) return;
    const ctx = work.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, work.width, work.height);
    ctx.drawImage(aiImg, 0, 0);
    const view = viewCanvasRef.current;
    const viewCtx = view?.getContext('2d');
    if (view && viewCtx) {
      view.width = work.width;
      view.height = work.height;
      viewCtx.clearRect(0, 0, view.width, view.height);
      viewCtx.drawImage(work, 0, 0);
    }
    setWorkingImage(work.toDataURL('image/png'));
    setIsEdited(false);
  }, []);

  // ── Exports ───────────────────────────────────────────────────────────────
  const triggerDownload = (dataUrl: string, name: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = name;
    link.click();
  };

  const baseName = file?.file.name.replace(/\.[^.]+$/, '') || 'image';
  const exportSource = workingImage ?? resultImage;

  const renderComposite = useCallback(async (src: string, mode: BgMode, color: string, bgImgUrl: string | null, shadow: number, refine: number, forceOpaque = false): Promise<string> => {
    const fg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = src;
    });

    // Optional alpha edge cleanup (removes semi-transparent background halo like rembg alpha threshold)
    let fgSource: CanvasImageSource = fg;
    if (refine > 0) {
      const fc = document.createElement('canvas');
      fc.width = fg.width;
      fc.height = fg.height;
      const fctx = fc.getContext('2d');
      if (fctx) {
        fctx.drawImage(fg, 0, 0);
        const imgData = fctx.getImageData(0, 0, fc.width, fc.height);
        const d = imgData.data;
        const low = Math.min(200, refine * 3);
        const high = Math.min(255, low + 40);
        for (let i = 3; i < d.length; i += 4) {
          const a = d[i];
          if (a <= low) d[i] = 0;
          else if (a >= high) d[i] = 255;
          else d[i] = Math.round(((a - low) / (high - low)) * 255);
        }
        fctx.putImageData(imgData, 0, 0);
        fgSource = fc;
      }
    }

    const c = document.createElement('canvas');
    c.width = fg.width;
    c.height = fg.height;
    const ctx = c.getContext('2d');
    if (!ctx) return src;

    if (mode === 'color') {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, c.width, c.height);
    } else if (mode === 'image' && bgImgUrl) {
      try {
        const bg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.src = bgImgUrl;
        });
        const scale = Math.max(c.width / bg.width, c.height / bg.height);
        const dw = bg.width * scale;
        const dh = bg.height * scale;
        ctx.drawImage(bg, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      } catch { /* ignore backdrop load fail */ }
    } else if (forceOpaque) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
    }

    if (shadow > 0) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = shadow * (c.width / 600);
      ctx.shadowOffsetY = (shadow * 0.35) * (c.width / 600);
      ctx.drawImage(fgSource, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(fgSource, 0, 0);
    }
    return c.toDataURL('image/png');
  }, []);

  useEffect(() => {
    if (!exportSource) {
      setComposedImage(null);
      return;
    }
    if (bgMode === 'transparent' && shadowBlur === 0 && edgeRefine === 0) {
      setComposedImage(exportSource);
      return;
    }
    let cancelled = false;
    renderComposite(exportSource, bgMode, bgColor, bgImageUrl, shadowBlur, edgeRefine).then((url) => {
      if (!cancelled) setComposedImage(url);
    });
    return () => { cancelled = true; };
  }, [exportSource, bgMode, bgColor, bgImageUrl, shadowBlur, edgeRefine, renderComposite]);

  const handleDownloadPng = async () => {
    if (!exportSource) return;
    const url = await renderComposite(exportSource, bgMode, bgColor, bgImageUrl, shadowBlur, edgeRefine);
    triggerDownload(url, `no-bg-${baseName}.png`);
  };

  const handleDownloadWebp = async () => {
    if (!exportSource) return;
    const url = await renderComposite(exportSource, bgMode, bgColor, bgImageUrl, shadowBlur, edgeRefine);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      c.getContext('2d')?.drawImage(img, 0, 0);
      triggerDownload(c.toDataURL('image/webp', 0.92), `no-bg-${baseName}.webp`);
    };
    img.src = url;
  };

  const handleCopyPng = async () => {
    if (!exportSource) return;
    try {
      const url = await renderComposite(exportSource, bgMode, bgColor, bgImageUrl, shadowBlur, edgeRefine);
      const res = await fetch(url);
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 2000);
    } catch {
      setError('Clipboard image copy is not supported in this browser context.');
    }
  };

  const handleDownloadJpg = async () => {
    if (!exportSource) return;
    const url = await renderComposite(exportSource, bgMode, bgColor, bgImageUrl, shadowBlur, edgeRefine, true);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      c.getContext('2d')?.drawImage(img, 0, 0);
      triggerDownload(c.toDataURL('image/jpeg', 0.92), `no-bg-${baseName}.jpg`);
    };
    img.src = url;
  };

  if (!file) {
    return (
      <ToolShell
        icon={Eraser}
        title="Smart Background Remover"
        description="Isolate subjects locally in your browser using an on-device AI model (MODNet), then refine with an erase/restore brush."
        features={[
          { icon: ShieldCheck, label: '100% On-Device', desc: 'Zero API keys or uploads' },
          { icon: Brush, label: 'Touch-Up Brush', desc: 'Erase & restore edges' },
          { icon: Layers, label: 'Transparent', desc: 'Perfect edge detection' },
          { icon: Download, label: 'PNG & JPG', desc: 'Transparent or white bg' },
        ]}
        file={file}
        accept="image/*, .heic, .heif, .avif"
        uploadLabel="Add Image"
        uploadDescription="Supports JPG, PNG, WEBP, AVIF, HEIC"
        onFileSelect={handleFileSelect}
        error={error}
      >
        <></>
      </ToolShell>
    );
  }

  return (
    <ToolWorkspace>
      <ToolSidebar>
        <ToolSidebarHeader
          icon={Eraser}
          title="BG Remover"
          onReset={handleReset}
          resetTitle="Start over with a new image"
        />

        <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar">
          <div className="space-y-5 animate-fade-in">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck size={14} className="shrink-0" />
                  <span>100% Local AI · Zero Uploads</span>
                </span>
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/15">
                  {typeof navigator !== 'undefined' && 'gpu' in navigator ? 'WebGPU' : 'WASM'}
                </span>
              </div>

              {!resultImage ? (
                <div className="space-y-3">
                  <div>
                    <SectionLabel>Local AI Model</SectionLabel>
                    <Select<string>
                      value={modelId}
                      onChange={(v) => setModelId(v)}
                      options={BG_MODELS}
                      disabled={isProcessing}
                    />
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <HardDrive size={12} className={modelCached ? 'text-emerald-400 shrink-0' : 'text-zinc-500 shrink-0'} />
                      <span>
                        {modelCached
                          ? 'Stored in browser cache · Instant offline'
                          : 'One-time download · Cached in browser'}
                      </span>
                    </div>
                  </div>
                  <Button className="w-full h-11" onClick={handleRemoveBackground} isLoading={isProcessing} disabled={isProcessing}>
                    <Eraser size={16} className="mr-2" />
                    {isProcessing ? (statusLabel || 'Removing…') : 'Remove Background'}
                  </Button>
                  {isProcessing && progress !== null && (
                    <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div className="h-full bg-indigo-500 transition-all duration-200" style={{ width: `${progress}%` }} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 animate-slide-up">
                  <div className="flex items-center justify-between">
                    <SectionLabel>Touch-Up</SectionLabel>
                    {isEdited && (
                      <span className="text-[11px] font-semibold text-indigo-300 bg-indigo-500/10 border border-indigo-500/30 px-2 py-0.5 rounded-md">
                        Edited
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBrushMode(brushMode === 'erase' ? null : 'erase')}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${brushMode === 'erase' ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'}`}
                      title="Erase leftover background"
                    >
                      <Eraser size={14} /> Erase
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrushMode(brushMode === 'restore' ? null : 'restore')}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${brushMode === 'restore' ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'}`}
                      title="Restore the original subject"
                    >
                      <Paintbrush size={14} /> Restore
                    </button>
                  </div>

                  {brushMode && (
                    <div className="space-y-2.5 animate-fade-in">
                      <SliderControl
                        label="Brush Radius"
                        value={brushRadius}
                        min={5}
                        max={120}
                        onChange={setBrushRadius}
                        unit="px"
                      />
                      <button
                        type="button"
                        onClick={resetTouchUp}
                        className="w-full py-2 text-xs font-semibold text-zinc-300 bg-zinc-900 border border-zinc-800 rounded-xl hover:text-white hover:border-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      >
                        <RefreshCcw size={12} className="mr-1.5 inline -mt-0.5" /> Reset Touch-Up
                      </button>
                    </div>
                  )}

                  {/* Background & Shadow Controls */}
                  <div className="pt-2 border-t border-white/[0.06] space-y-3">
                    <SectionLabel>Backdrop &amp; Shadow</SectionLabel>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
                      {([
                        { id: 'transparent', label: 'None' },
                        { id: 'color', label: 'Color' },
                        { id: 'image', label: 'Image' },
                      ] as const).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setBgMode(m.id)}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                            bgMode === m.id ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    {bgMode === 'color' && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {BG_SWATCHES.map((sw) => (
                            <button
                              key={sw}
                              type="button"
                              onClick={() => setBgColor(sw)}
                              className={`w-6 h-6 rounded-full border transition-transform ${
                                bgColor.toLowerCase() === sw ? 'border-indigo-400 scale-110' : 'border-zinc-700'
                              }`}
                              style={{ backgroundColor: sw }}
                            />
                          ))}
                        </div>
                        <input
                          type="color"
                          value={bgColor}
                          onChange={(e) => setBgColor(e.target.value)}
                          className="w-7 h-7 rounded-lg bg-transparent border border-zinc-800 cursor-pointer shrink-0"
                        />
                      </div>
                    )}
                    {bgMode === 'image' && (
                      <div>
                        <input
                          ref={bgFileRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setBgImageUrl(URL.createObjectURL(f));
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => bgFileRef.current?.click()}
                          className="w-full py-2 px-3 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-indigo-500/40 text-xs text-zinc-300 flex items-center justify-center gap-2"
                        >
                          <ImagePlus size={14} className="text-indigo-400" />
                          <span>{bgImageUrl ? 'Change Backdrop' : 'Add Backdrop Image'}</span>
                        </button>
                      </div>
                    )}
                    <SliderControl
                      label="Edge Refine"
                      value={edgeRefine}
                      min={0}
                      max={50}
                      onChange={setEdgeRefine}
                      unit="%"
                    />
                    <SliderControl
                      label="Drop Shadow"
                      value={shadowBlur}
                      min={0}
                      max={40}
                      onChange={setShadowBlur}
                      unit="px"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button className="w-full h-10" onClick={handleDownloadPng}>
                      <Download size={14} className="mr-1.5" /> PNG
                    </Button>
                    <Button variant="secondary" className="w-full h-10" onClick={handleCopyPng}>
                      {copiedImg ? <Check size={14} className="mr-1.5 text-emerald-400" /> : <Copy size={14} className="mr-1.5" />}
                      {copiedImg ? 'Copied!' : 'Copy PNG'}
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" className="w-full h-10" onClick={handleDownloadWebp}>
                      <Download size={14} className="mr-1.5" /> WEBP
                    </Button>
                    <Button variant="secondary" className="w-full h-10" onClick={handleDownloadJpg}>
                      <Download size={14} className="mr-1.5" /> JPG
                    </Button>
                  </div>
                  <Button variant="secondary" className="w-full h-10" onClick={handleReset}>
                    <RefreshCcw size={15} className="mr-2" /> New Image
                  </Button>
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400 text-xs">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}
            </div>

            {!brushMode && resultImage && (
              <section>
                <SliderControl
                  label="Before / After View"
                  value={sliderPosition}
                  min={0}
                  max={100}
                  onChange={setSliderPosition}
                  unit="%"
                />
              </section>
            )}

            <section className="bg-zinc-900/40 p-3.5 rounded-xl border border-white/[0.06]">
              <SectionLabel>Subject Tips</SectionLabel>
              <ul className="text-xs text-zinc-400 space-y-1.5 leading-relaxed">
                <li className="flex items-center gap-2"><div className="w-1 h-1 rounded-full bg-indigo-400 shrink-0" /> High contrast edges work best</li>
                <li className="flex items-center gap-2"><div className="w-1 h-1 rounded-full bg-indigo-400 shrink-0" /> Avoid extremely blurry areas</li>
                <li className="flex items-center gap-2"><div className="w-1 h-1 rounded-full bg-indigo-400 shrink-0" /> Single subject produces cleaner results</li>
              </ul>
            </section>
          </div>
        </div>
      </ToolSidebar>

      <ToolStage>
        <div className="w-full max-w-3xl h-full flex flex-col gap-3 min-h-0">
          {/* Smooth Local AI Status Bar */}
          <div className="shrink-0 rounded-xl bg-zinc-900/80 border border-white/[0.08] px-4 py-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              {isProcessing ? (
                <span className="text-zinc-200 font-medium">
                  {statusLabel || 'Processing locally…'}
                </span>
              ) : resultImage ? (
                <span className="text-zinc-300">
                  <strong className="text-emerald-400 font-semibold">Ready.</strong> Removed locally via{' '}
                  {typeof navigator !== 'undefined' && 'gpu' in navigator ? 'WebGPU acceleration' : 'WebAssembly'}
                  {elapsedSec ? ` in ${elapsedSec}s` : ''}. Copy or download your PNG.
                </span>
              ) : (
                <span className="text-zinc-400">
                  {modelCached
                    ? 'Model cached locally in browser — click Remove Background to run offline.'
                    : 'First run downloads the open-source ONNX weights once into browser cache.'}
                </span>
              )}
              {resultImage && !isProcessing && (
                <button
                  type="button"
                  onClick={handleCopyPng}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25 text-[11px] font-semibold transition-colors"
                >
                  {copiedImg ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  {copiedImg ? 'Copied!' : 'Copy Image'}
                </button>
              )}
            </div>
            {isProcessing && (
              <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full bg-indigo-500 transition-all duration-200 ${progress === null ? 'w-2/3 animate-pulse' : ''}`}
                  style={progress !== null ? { width: `${progress}%` } : undefined}
                />
              </div>
            )}
          </div>

          <div className="relative flex-1 min-h-0 w-full shadow-2xl border border-white/[0.08] bg-black/40 rounded-2xl overflow-hidden">
          <div className="relative w-full h-full bg-checkerboard flex items-center justify-center">
            {resultImage && brushMode ? (
              <canvas
                ref={viewCanvasRef}
                className="absolute inset-0 w-full h-full object-contain"
                style={{ cursor: cursorPos ? 'none' : 'crosshair' }}
                onMouseDown={handleBrushDown}
                onMouseMove={handleBrushMove}
                onMouseUp={handleBrushUp}
                onMouseLeave={() => { handleBrushUp(); setCursorPos(null); }}
              />
            ) : resultImage ? (
              <BeforeAfterSlider
                beforeSrc={file.previewUrl}
                afterSrc={composedImage ?? workingImage ?? resultImage}
                beforeAlt="Original"
                afterAlt="No Background"
                beforeLabel="Original"
                afterLabel="Cutout"
                value={sliderPosition}
                onChange={setSliderPosition}
              />
            ) : (
              <div className="relative w-full h-full">
                <img src={file.previewUrl} alt="Original" className="w-full h-full object-contain p-3" />
                {isProcessing && (
                  <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center z-10 animate-fade-in">
                    <div className="w-10 h-10 relative mb-3">
                      <div className="absolute inset-0 border-2 border-zinc-700/40 rounded-full" />
                      <div className="absolute inset-0 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                    </div>
                    <p className="text-zinc-200 font-semibold text-xs">Analyzing pixels…</p>
                  </div>
                )}
              </div>
            )}

            {resultImage && brushMode && cursorPos && (
              <div
                className="absolute rounded-full border pointer-events-none z-30"
                style={{
                  left: cursorPos.x,
                  top: cursorPos.y,
                  width: brushRadius * 2,
                  height: brushRadius * 2,
                  transform: 'translate(-50%, -50%)',
                  borderColor: brushMode === 'erase' ? 'rgba(79,70,229,0.85)' : 'rgba(63,230,159,0.85)',
                  background: brushMode === 'erase' ? 'rgba(79,70,229,0.12)' : 'rgba(63,230,159,0.12)',
                }}
              />
            )}
          </div>
          </div>
        </div>
      </ToolStage>
    </ToolWorkspace>
  );
};

