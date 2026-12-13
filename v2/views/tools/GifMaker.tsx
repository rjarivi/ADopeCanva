/// <reference lib="dom" />
import React, { useState, useEffect, useRef } from 'react';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useObjectUrlState } from '../../hooks/useObjectUrl';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import { Image as ImageIcon, Film, Download, Trash2, Settings, RefreshCcw, Play, Pause, SkipBack, SkipForward, Loader2, AlertCircle, Plus, Zap, ChevronDown, ChevronRight, ZoomIn, ZoomOut, Hand, Undo2, Copy } from 'lucide-react';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolSidebarFooter, ToolStage } from '../../components/WorkspaceLayout';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SectionLabel, SliderControl } from '../../components/EditorControls';

// Helper function for drawing images (used in both preview and generation)
const MAX_DIMENSION = 1920;
const MAX_FRAMES = 100;

const drawImageToCanvas = (img: HTMLImageElement, ctx: CanvasRenderingContext2D, tW: number, tH: number, mode: 'fit' | 'zoom' | 'stretch') => {
  ctx.clearRect(0, 0, tW, tH);
  if (mode === 'stretch') {
    ctx.drawImage(img, 0, 0, tW, tH);
  } else {
    const scale = mode === 'fit'
      ? Math.min(tW / img.width, tH / img.height)
      : Math.max(tW / img.width, tH / img.height);
    const x = (tW - img.width * scale) / 2;
    const y = (tH - img.height * scale) / 2;
    ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
  }
};

interface GifMakerProps {
  initialOutputFormat?: 'gif' | 'apng' | 'webp';
}

export const GifMaker: React.FC<GifMakerProps> = ({ initialOutputFormat = 'gif' }) => {
  const isMobile = useIsMobile();
  const [files, setFiles] = useState<FileData[]>([]);
  const [delay, setDelay] = useState(500); // ms per frame
  const [width, setWidth] = useState(400);
  const [height, setHeight] = useState(300);
  const [fitMode, setFitMode] = useState<'fit' | 'zoom' | 'stretch'>('fit');
  const [effect, setEffect] = useState<'none' | 'crossfade'>('none');
  const [frameRange, setFrameRange] = useState<[number, number]>([0, 0]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultGif, setResultGif] = useObjectUrlState();
  const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [outputFormat, setOutputFormat] = useState<'gif' | 'apng' | 'webp'>(initialOutputFormat);
  const [isProMode, setIsProMode] = useState(false);
  const [isFramesCollapsed, setIsFramesCollapsed] = useState(false);
  const [isProCollapsed, setIsProCollapsed] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [loopCount, setLoopCount] = useState(0); // 0 = infinite
  const [reverseFrames, setReverseFrames] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(true);
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);

  // Viewport State
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanMode, setIsPanMode] = useState(false);

  const ffmpegRef = useRef<FFmpeg | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map());
  const fileCacheRef = useRef<Map<string, boolean>>(new Map()); // Map of previewUrl -> isWrittenToFFmpeg

  useEffect(() => {
    let ffInstance: FFmpeg | null = null;
    const logCallback = ({ message }: { message: string }) => {
      console.log('[GifMaker]', message);
    };

    getFFmpeg()
      .then(ff => {
        ffInstance = ff;
        ff.on('log', logCallback);
        ffmpegRef.current = ff;
        setEngineStatus('ready');
      })
      .catch(e => {
        console.error("Failed to load FFmpeg", e);
        setErrorMessage(e instanceof Error ? e.message : 'Unknown error occurred');
        setEngineStatus('error');
      });

    return () => {
      if (ffInstance) {
        ffInstance.off('log', logCallback);
      }
    };
  }, []);

  // Preload images for smooth preview
  useEffect(() => {
    files.forEach(f => {
      if (!imageCache.current.has(f.previewUrl)) {
        const img = new Image();
        img.src = f.previewUrl;
        imageCache.current.set(f.previewUrl, img);
      }
    });
  }, [files]);

  // Real-time preview loop (supports play/pause, frame stepping, and reverse order)
  useEffect(() => {
    if (resultGif || files.length === 0) return;

    const startIdx = Math.max(0, frameRange[0]);
    const endIdx = Math.min(files.length - 1, frameRange[1]);

    const drawIdx = (idx: number) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;

      const clamped = Math.max(startIdx, Math.min(endIdx, idx));
      const file = files[clamped];
      if (!file) return;

      const img = imageCache.current.get(file.previewUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        drawImageToCanvas(img, ctx, width, height, fitMode);
      } else {
        const tempImg = new Image();
        tempImg.src = file.previewUrl;
        tempImg.onload = () => drawImageToCanvas(tempImg, ctx, width, height, fitMode);
      }
    };

    if (!isPreviewPlaying) {
      drawIdx(activeFrameIdx);
      return;
    }

    let animationFrameId: number;
    let lastFrameTime = 0;
    let currentIdx = Math.max(startIdx, Math.min(endIdx, activeFrameIdx));

    const render = (time: number) => {
      if (lastFrameTime === 0 || time - lastFrameTime > delay) {
        drawIdx(currentIdx);
        setActiveFrameIdx(currentIdx);
        lastFrameTime = time;
        if (reverseFrames) {
          currentIdx = currentIdx <= startIdx ? endIdx : currentIdx - 1;
        } else {
          currentIdx = currentIdx >= endIdx ? startIdx : currentIdx + 1;
        }
      }
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [resultGif, files, delay, width, height, fitMode, frameRange, isPreviewPlaying, reverseFrames, activeFrameIdx]);

  const handleFilesSelect = (newFiles: FileData | FileData[]) => {
    const arr = Array.isArray(newFiles) ? newFiles : [newFiles];
    let filesToAdd = arr;
    if (files.length + arr.length > MAX_FRAMES) {
      setErrorMessage(`Maximum limit of ${MAX_FRAMES} frames reached to ensure processing stability. Only the first ${MAX_FRAMES - files.length} files were added.`);
      filesToAdd = arr.slice(0, MAX_FRAMES - files.length);
    } else {
      setErrorMessage(''); // Clear error if within limits
    }

    // If it's the first upload, try to match resolution and fit viewport
    if (files.length === 0 && filesToAdd.length > 0) {
      const img = new Image();
      img.src = filesToAdd[0].previewUrl;
      img.onload = () => {
        const cappedW = Math.min(img.naturalWidth, MAX_DIMENSION);
        const cappedH = Math.min(img.naturalHeight, MAX_DIMENSION);
        setWidth(cappedW);
        setHeight(cappedH);

        // Auto fit zoom logic
        if (viewportRef.current) {
          const vw = viewportRef.current.offsetWidth * 0.8;
          const vh = viewportRef.current.offsetHeight * 0.8;
          const scale = Math.min(vw / cappedW, vh / cappedH, 1);
          setZoom(scale);
        }
      };
    }

    setFiles(prev => {
      const updated = [...prev, ...filesToAdd];
      if (prev.length === 0) {
        setFrameRange([0, updated.length - 1]);
      } else {
        setFrameRange(curr => [curr[0], updated.length - 1]);
      }



      return updated;
    });
  };

  const removeFile = (index: number) => {
    setFiles(prev => {
      const updated = prev.filter((_, i) => i !== index);
      setFrameRange([0, Math.max(0, updated.length - 1)]);
      return updated;
    });
  };

  const duplicateFile = (index: number) => {
    setFiles(prev => {
      const updated = [...prev];
      const fileToDuplicate = updated[index];
      if (fileToDuplicate) {
        updated.splice(index + 1, 0, { ...fileToDuplicate });
      }
      setFrameRange([0, Math.max(0, updated.length - 1)]);
      return updated;
    });
  };

  const handleHiddenInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files).map((file: File) => ({
        file,
        type: file.type,
        size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
        previewUrl: URL.createObjectURL(file)
      }));
      handleFilesSelect(newFiles);
      e.target.value = '';
    }
  };

  // Drag and Drop Handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    // Create a ghost image if needed, or stick to default
    e.dataTransfer.effectAllowed = 'move';
    // Hide the element being dragged slightly?
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault(); // Necessary to allow dropping
    if (draggedIndex === null || draggedIndex === index) return;

    // Optional: Reorder immediately on hover (smoother)
    // For now we'll stick to a simple swap on drop for safety, 
    // or we can implement the immediate swap here.
    // Let's do immediate swap for better UX as requested.

    setFiles(prev => {
      const newFiles = [...prev];
      const draggedItem = newFiles[draggedIndex];
      newFiles.splice(draggedIndex, 1);
      newFiles.splice(index, 0, draggedItem);
      return newFiles;
    });
    setDraggedIndex(index);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggedIndex(null);
  };

  // Interaction Handlers
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setZoom(z => Math.min(5, Math.max(0.1, z * delta)));
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isPanMode || e.button === 1) { // Middle click or pan mode
      const startX = e.clientX - pan.x;
      const startY = e.clientY - pan.y;

      const handleMouseMove = (em: MouseEvent) => {
        setPan({
          x: em.clientX - startX,
          y: em.clientY - startY
        });
      };

      const handleMouseUp = () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
  };

  const handleGenerate = async () => {
    if (isProcessing || files.length === 0 || !ffmpegRef.current) return;
    setIsProcessing(true);
    setProgress(0);
    setResultGif(null);
    setErrorMessage('');

    const ffmpeg = ffmpegRef.current;
    let frameFiles: string[] = [];

    try {
      const targetW = width;
      const targetH = height;

      const processImage = (file: File, tW: number, tH: number, mode: 'fit' | 'zoom' | 'stretch'): Promise<Blob> => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          const objectUrl = URL.createObjectURL(file);
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = tW;
            canvas.height = tH;
            const ctx = canvas.getContext('2d')!;
            drawImageToCanvas(img, ctx, tW, tH, mode);
            canvas.toBlob(blob => {
              URL.revokeObjectURL(objectUrl);
              if (blob) resolve(blob);
              else reject(new Error('Canvas blob conversion failed'));
            }, 'image/png');
          };
          img.onerror = () => { reject(new Error('Failed to load image')); };
          img.src = objectUrl;
        });
      };

      const blendImages = (blobA: Blob, blobB: Blob, alpha: number, tW: number, tH: number): Promise<Blob> => {
        return new Promise((resolve, reject) => {
          const imgA = new Image();
          const imgB = new Image();
          const urlA = URL.createObjectURL(blobA);
          const urlB = URL.createObjectURL(blobB);
          let loaded = 0;
          const check = () => {
            if (++loaded === 2) {
              const canvas = document.createElement('canvas');
              const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
              canvas.width = tW;
              canvas.height = tH;
              ctx.drawImage(imgA, 0, 0, tW, tH);
              ctx.globalAlpha = alpha;
              ctx.drawImage(imgB, 0, 0, tW, tH);
              canvas.toBlob(b => {
                URL.revokeObjectURL(urlA);
                URL.revokeObjectURL(urlB);
                resolve(b!);
              }, 'image/png');
            }
          };
          imgA.onload = check;
          imgB.onload = check;
          imgA.onerror = () => reject(new Error('Failed to load frame A for blending'));
          imgB.onerror = () => reject(new Error('Failed to load frame B for blending'));
          imgA.src = urlA;
          imgB.src = urlB;
        });
      };

      const selectedFilesAll = files.slice(frameRange[0], frameRange[1] + 1);
      const selectedFiles = reverseFrames ? [...selectedFilesAll].reverse() : selectedFilesAll;
      const framesData: { name: string, duration: number }[] = [];
      let frameCounter = 0;

      for (let i = 0; i < selectedFiles.length; i++) {
        const fileObj = selectedFiles[i];
        let currentBlob: Blob;

        try {
          currentBlob = await processImage(fileObj.file, targetW, targetH, fitMode);
        } catch (e) {
          // Fallback: If original File is dead, maybe we have it in MEMFS?
          // But processImage uses canvas which needs URL.createObjectURL or Image.src.
          // If the browser revoked permission, we are in trouble.
          // However, we can try to "re-read" the file if we wrote it earlier.
          throw new Error(`Frame ${i + 1} could not be read. Please try re-adding the images.`);
        }

        const currentName = `f_${frameCounter.toString().padStart(4, '0')}.png`;
        await writeFileToFFmpeg(ffmpeg, currentName, currentBlob);

        const mainDuration = effect === 'crossfade' && i < selectedFiles.length - 1 ? (delay / 1000) * 0.7 : (delay / 1000);
        framesData.push({ name: currentName, duration: mainDuration });
        frameFiles.push(currentName);
        frameCounter++;

        if (effect === 'crossfade' && i < selectedFiles.length - 1) {
          const nextBlob = await processImage(selectedFiles[i + 1].file, targetW, targetH, fitMode);
          const steps = 5;
          const transDuration = ((delay / 1000) * 0.3) / steps;
          for (let s = 1; s <= steps; s++) {
            const alpha = s / (steps + 1);
            const tBlob = await blendImages(currentBlob, nextBlob, alpha, targetW, targetH);
            const tName = `f_${frameCounter.toString().padStart(4, '0')}.png`;
            await writeFileToFFmpeg(ffmpeg, tName, tBlob);
            framesData.push({ name: tName, duration: transDuration });
            frameFiles.push(tName);
            frameCounter++;
          }
        }
        setProgress(Math.round(((i + 1) / selectedFiles.length) * 50));
      }

      const outputFilename = `output.${outputFormat}`;
      let totalDuration = 0;
      let concatContent = "";
      for (const fd of framesData) {
        concatContent += `file '${fd.name}'\nduration ${fd.duration.toFixed(4)}\n`;
        totalDuration += fd.duration;
      }
      // FFmpeg concat demuxer often needs the last file repeated or a trailing newline
      if (framesData.length > 0) {
        concatContent += `file '${framesData[framesData.length - 1].name}'\n`;
      }

      await ffmpeg.writeFile('list.txt', concatContent);
      console.log('[GifMaker] list.txt generated with', framesData.length, 'frames');

      let args: string[] = ['-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-fps_mode', 'vfr'];
      if (outputFormat === 'gif') {
        // High quality palette generation + force single thread for concat stability
        args.push('-vf', 'split[a][b];[a]palettegen[p];[b][p]paletteuse');
        args.push('-loop', String(loopCount)); // 0 = infinite
        args.push('-threads', '1');
      } else if (outputFormat === 'apng') {
        args.push('-f', 'apng', '-plays', String(loopCount), '-threads', '1');
      } else if (outputFormat === 'webp') {
        args.push('-c:v', 'libwebp', '-lossless', '0', '-loop', String(loopCount), '-threads', '1');
      }
      args.push(outputFilename);

      console.log('[GifMaker] Executing FFmpeg with args:', args.join(' '));
      try {
        await ffmpeg.exec(args);
      } catch (execErr) {
        console.warn('[GifMaker] FFmpeg exec reported an issue (often an Abort in WASM), checking for output file anyway...', execErr);
      }

      const mimeType = outputFormat === 'gif' ? 'image/gif' : (outputFormat === 'apng' ? 'image/apng' : 'image/webp');

      try {
        const url = await readFileFromFFmpeg(ffmpeg, outputFilename, mimeType);
        setResultGif(url);
        setProgress(100);
      } catch (readErr) {
        throw new Error(`The ${outputFormat.toUpperCase()} file could not be retrieved from the engine. It may have failed to render.`);
      }

      // Cleanup
      for (const f of frameFiles) {
        try { await ffmpeg.deleteFile(f); } catch (e) { }
      }
      try { await ffmpeg.deleteFile('list.txt'); } catch (e) { }
      try { await ffmpeg.deleteFile(outputFilename); } catch (e) { }

    } catch (e) {
      console.error(e);
      setErrorMessage(`Failed to create ${outputFormat.toUpperCase()}. Resource limits might be exceeded.`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (resultGif) {
      const a = document.createElement('a');
      a.href = resultGif;
      a.download = `created.${outputFormat}`;
      a.click();
    }
  };

  if (engineStatus === 'loading') {
    return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-indigo-500" /></div>;
  }

  if (engineStatus === 'error') {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center space-y-4 animate-fade-in">
        <div className="bg-red-500/10 p-4 rounded-full text-red-500">
          <AlertCircle size={32} />
        </div>
        <h3 className="text-xl font-bold text-white">Engine Failed</h3>
        <p className="text-zinc-400">The GIF engine could not load.</p>
        <Button onClick={() => window.location.reload()} variant="secondary">Reload Page</Button>
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <ToolShell
        icon={Film}
        title={outputFormat === 'apng' ? 'APNG Maker' : outputFormat === 'webp' ? 'WebP Maker' : 'GIF Maker'}
        description={`Create animated ${outputFormat.toUpperCase()}s from a series of images.`}
        features={[
          { icon: ImageIcon, label: 'Multi-Image', desc: 'Drag & drop sequence' },
          { icon: Film, label: 'Animation', desc: 'Smooth frame control' },
          { icon: Settings, label: 'Customize', desc: 'Delay & resize' },
          { icon: Zap, label: 'Pro Effects', desc: 'Transition modes' },
        ]}
        file={files}
        accept="image/*"
        multiple
        uploadLabel="Add Images"
        uploadDescription="Select multiple PNG, JPG files"
        onFileSelect={handleFilesSelect}
        error={errorMessage || null}
      >
        <></>
      </ToolShell>
    );
  }

  return (
    <ToolWorkspace maxWidth="max-w-7xl">
      <ToolSidebar side="right">
        <ToolSidebarHeader
          icon={Film}
          title={outputFormat === 'apng' ? 'APNG Maker' : outputFormat === 'webp' ? 'WebP Maker' : 'GIF Maker'}
          onReset={() => { setFiles([]); setResultGif(null); }}
          resetTitle="Reset Project"
        />

        <div className="flex-1 min-h-0 overflow-y-auto p-5 custom-scrollbar">
          <div className="space-y-6 animate-fade-in">

            <section className="space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
                  <span>{(1000 / Math.max(20, delay)).toFixed(1)} fps</span>
                  <span>{((files.length * delay) / 1000).toFixed(1)}s loop</span>
                </div>
                <SliderControl
                  label="Frame Delay"
                  value={delay}
                  min={20}
                  max={2000}
                  unit="ms"
                  onChange={setDelay}
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <SectionLabel className="mb-0">Dimension Config</SectionLabel>
                  <button
                    type="button"
                    onClick={() => {
                      if (files.length > 0) {
                        const img = imageCache.current.get(files[0].previewUrl);
                        if (img) {
                          setWidth(Math.min(img.naturalWidth, MAX_DIMENSION));
                          setHeight(Math.min(img.naturalHeight, MAX_DIMENSION));
                        }
                      }
                    }}
                    className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 uppercase tracking-wider rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  >
                    Match Source
                  </button>
                </div>
                <div className="flex gap-3">
                  <div className="flex-1 space-y-1.5">
                    <label htmlFor="gif-maker-width" className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider block">Width</label>
                    <input
                      id="gif-maker-width"
                      type="number"
                      value={width}
                      onChange={(e) => setWidth(Math.min(MAX_DIMENSION, parseInt(e.target.value) || 400))}
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    />
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label htmlFor="gif-maker-height" className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider block">Height</label>
                    <input
                      id="gif-maker-height"
                      type="number"
                      value={height}
                      onChange={(e) => setHeight(Math.min(MAX_DIMENSION, parseInt(e.target.value) || 300))}
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    />
                  </div>
                </div>
                {(width >= MAX_DIMENSION || height >= MAX_DIMENSION) && (
                  <p className="text-[11px] text-amber-400/90 font-medium">
                    Dimensions capped at {MAX_DIMENSION}px for engine stability.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <SectionLabel className="mb-0">Output Format</SectionLabel>
                <SegmentedControl<'gif' | 'apng' | 'webp'>
                  ariaLabel="Output Format"
                  value={outputFormat}
                  onChange={(val) => setOutputFormat(val)}
                  className="w-full grid grid-cols-3"
                  options={[
                    { id: 'gif', label: 'GIF' },
                    { id: 'apng', label: 'APNG' },
                    { id: 'webp', label: 'WebP' },
                  ]}
                />
              </div>

              <div className="pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  aria-expanded={!isProCollapsed}
                  onClick={() => setIsProCollapsed(!isProCollapsed)}
                  className="w-full flex items-center justify-between group py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                >
                  <div className="flex items-center gap-2">
                    <Zap size={14} className={isProCollapsed ? 'text-zinc-500' : 'text-amber-400'} aria-hidden="true" />
                    <span className="text-xs font-medium text-zinc-300 group-hover:text-white transition-colors">Pro Features</span>
                  </div>
                  {isProCollapsed ? <ChevronRight size={14} className="text-zinc-400" aria-hidden="true" /> : <ChevronDown size={14} className="text-zinc-400" aria-hidden="true" />}
                </button>

                {!isProCollapsed && (
                  <div className="space-y-5 pt-3 animate-slide-up">
                    <div className="space-y-2">
                      <SectionLabel className="mb-0">Transition Effect</SectionLabel>
                      <SegmentedControl<'none' | 'crossfade'>
                        ariaLabel="Transition Effect"
                        value={effect}
                        onChange={(eff) => { setEffect(eff); if (eff !== 'none') setIsProMode(true); }}
                        className="w-full grid grid-cols-2"
                        options={[
                          { id: 'none', label: 'None' },
                          { id: 'crossfade', label: 'Crossfade' },
                        ]}
                      />
                    </div>
                    <div className="space-y-2">
                      <SectionLabel className="mb-0">Image Fit Mode</SectionLabel>
                      <SegmentedControl<'fit' | 'zoom' | 'stretch'>
                        ariaLabel="Image Fit Mode"
                        value={fitMode}
                        onChange={(m) => { setFitMode(m); setIsProMode(true); }}
                        className="w-full grid grid-cols-3"
                        options={[
                          { id: 'fit', label: 'Fit' },
                          { id: 'zoom', label: 'Fill' },
                          { id: 'stretch', label: 'Stretch' },
                        ]}
                      />
                    </div>
                    <div className="space-y-2">
                      <SectionLabel className="mb-0">Loop Count</SectionLabel>
                      <SegmentedControl<string>
                        ariaLabel="Loop Count"
                        value={String(loopCount)}
                        onChange={(v) => { setLoopCount(Number(v)); setIsProMode(true); }}
                        className="w-full grid grid-cols-5"
                        options={[0, 1, 2, 3, 5].map(n => ({
                          id: String(n),
                          label: n === 0 ? '∞' : `${n}×`,
                          title: n === 0 ? 'Loop forever' : `Play ${n} time${n > 1 ? 's' : ''}`,
                        }))}
                      />
                    </div>
                    <div className="p-3 bg-zinc-900/60 border border-white/[0.08] rounded-xl flex items-center justify-between">
                      <Toggle
                        enabled={reverseFrames}
                        onChange={(val) => { setReverseFrames(val); setIsProMode(true); }}
                        label="Reverse Frame Order"
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>

          </div>
        </div>

        <ToolSidebarFooter>
          {!resultGif ? (
            <Button className="w-full h-11" onClick={handleGenerate} isLoading={isProcessing} disabled={files.length < 2 || isProcessing}>
              <Zap size={16} aria-hidden="true" />
              {isProcessing ? 'Rendering...' : 'Start Render'}
            </Button>
          ) : (
            <div className="space-y-2.5 animate-slide-up">
              <Button className="w-full h-11" onClick={handleDownload}>
                <Download size={16} aria-hidden="true" /> Download Output
              </Button>
              <div className="flex gap-2.5">
                <Button variant="secondary" className="flex-1 h-10 whitespace-nowrap" onClick={() => setResultGif(null)}>
                  <Undo2 size={15} aria-hidden="true" /> Redo
                </Button>
                <Button variant="danger" className="flex-1 h-10 whitespace-nowrap" onClick={() => { setFiles([]); setResultGif(null); }}>
                  <RefreshCcw size={15} aria-hidden="true" /> New GIF
                </Button>
              </div>
            </div>
          )}
        </ToolSidebarFooter>
      </ToolSidebar>

      <ToolStage side="left" className="flex-col items-stretch justify-between p-0 md:p-0">
        {/* Canvas Area */}
        <div className="flex-1 relative overflow-hidden flex items-center justify-center border-b border-white/[0.08] shadow-inner min-h-0">
          {/* Viewport Area */}
          <div
            ref={viewportRef}
            className={`relative w-full h-full overflow-hidden flex items-center justify-center ${isPanMode ? 'cursor-grab active:cursor-grabbing' : ''}`}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
          >
            {/* Viewport Toolbar */}
            {files.length > 0 && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 bg-zinc-900/90 backdrop-blur-md border border-white/10 p-1 rounded-full shadow-2xl animate-scale-in">
                <button
                  type="button"
                  aria-label="Pan tool"
                  aria-pressed={isPanMode}
                  onClick={() => setIsPanMode(!isPanMode)}
                  className={`p-2 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${isPanMode ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}`}
                  title="Pan Tool"
                >
                  <Hand size={15} aria-hidden="true" />
                </button>
                <div className="w-px h-3 bg-white/10 mx-1" />
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom(z => Math.max(0.1, z - 0.2))}
                  className="p-2 rounded-full text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  title="Zoom Out"
                >
                  <ZoomOut size={15} aria-hidden="true" />
                </button>
                <span className="text-[11px] font-mono tabular-nums text-zinc-300 w-11 text-center">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom(z => Math.min(5, z + 0.2))}
                  className="p-2 rounded-full text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  title="Zoom In"
                >
                  <ZoomIn size={15} aria-hidden="true" />
                </button>
                <div className="w-px h-3 bg-white/10 mx-1" />
                <button
                  type="button"
                  aria-label="Reset view"
                  onClick={() => {
                    if (viewportRef.current && files[0]) {
                      const img = imageCache.current.get(files[0].previewUrl);
                      if (img) {
                        const vw = viewportRef.current.offsetWidth * 0.8;
                        const vh = viewportRef.current.offsetHeight * 0.8;
                        const scale = Math.min(vw / img.naturalWidth, vh / img.naturalHeight, 1);
                        setZoom(scale);
                        setPan({ x: 0, y: 0 });
                      }
                    }
                  }}
                  className="p-2 rounded-full text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  title="Reset View"
                >
                  <Undo2 size={15} aria-hidden="true" />
                </button>
              </div>
            )}

            <div
              className="relative transition-all duration-75 ease-out flex items-center justify-center"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                willChange: 'transform'
              }}
            >
              <div className={`relative rounded-2xl overflow-hidden flex items-center justify-center transition-opacity duration-500 ${files.length === 0 ? 'opacity-50 scale-95' : 'opacity-100 scale-100 shadow-2xl border border-white/[0.08] bg-checkerboard'}`}>
                {files.length > 0 ? (
                  <div className="relative flex items-center justify-center">
                    {resultGif ? (
                      <img src={resultGif} className="block shadow-2xl max-w-full max-h-full rounded-lg" style={{ width: `${width}px`, height: `${height}px`, objectFit: 'contain' }} alt="Generated Result" />
                    ) : (
                      <canvas ref={previewCanvasRef} className="block shadow-2xl" />
                    )}
                    {isProcessing && (
                      <div className="absolute inset-x-4 bottom-4">
                        <div className="bg-zinc-950/85 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-2xl animate-slide-up">
                          <div className="flex items-center gap-4 mb-3">
                            <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
                              <div className="absolute inset-0 border-2 border-indigo-500/20 rounded-full" />
                              <div className="absolute inset-0 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                              <span className="text-[11px] font-bold text-white font-mono tabular-nums">{progress}%</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold uppercase tracking-wider text-white">Rendering {outputFormat.toUpperCase()}</p>
                              <p className="text-[11px] text-zinc-400 font-medium">Baking Frames…</p>
                            </div>
                          </div>
                          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 transition-all duration-150" style={{ width: `${progress}%` }} />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center p-8 max-w-xs">
                    <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-6 border border-white/[0.08]">
                      <ImageIcon size={32} className="text-zinc-600" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-zinc-400 mb-2">No Content</h3>
                    <p className="text-sm text-zinc-500 font-medium">Add some frames to begin your sequence.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Storyboard Timeline */}
        {!isMobile && (
          <div className="h-44 bg-zinc-950 border-t border-white/[0.08] flex flex-col shrink-0">
            <div className="h-11 px-5 flex items-center justify-between border-b border-white/[0.08] bg-zinc-900/35">
              <div className="flex items-center gap-3">
                <SectionLabel className="mb-0">Storyboard</SectionLabel>
                {!resultGif && files.length > 0 && (
                  <div className="flex items-center gap-1 bg-zinc-900/90 border border-white/[0.08] rounded-lg p-0.5">
                    <button
                      type="button"
                      aria-label="Previous frame"
                      onClick={() => {
                        setIsPreviewPlaying(false);
                        setActiveFrameIdx((prev) => (prev <= 0 ? files.length - 1 : prev - 1));
                      }}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                      title="Previous Frame"
                    >
                      <SkipBack size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={isPreviewPlaying ? 'Pause preview' : 'Play preview'}
                      onClick={() => setIsPreviewPlaying((p) => !p)}
                      className="p-1.5 rounded-md bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25 hover:text-white transition-colors"
                      title={isPreviewPlaying ? 'Pause Preview' : 'Play Preview'}
                    >
                      {isPreviewPlaying ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      aria-label="Next frame"
                      onClick={() => {
                        setIsPreviewPlaying(false);
                        setActiveFrameIdx((prev) => (prev >= files.length - 1 ? 0 : prev + 1));
                      }}
                      className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                      title="Next Frame"
                    >
                      <SkipForward size={12} aria-hidden="true" />
                    </button>
                  </div>
                )}
                <span className="text-[11px] text-zinc-300 font-mono tabular-nums bg-zinc-900 px-2 py-0.5 rounded-md border border-white/[0.08]">
                  Frame {Math.min(activeFrameIdx + 1, files.length)} / {files.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              >
                <Plus size={14} aria-hidden="true" /> Add Frames
              </button>
            </div>

            <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 custom-scrollbar-h flex items-center gap-3">
              {files.map((file, i) => {
                const isActive = !resultGif && i === activeFrameIdx;
                return (
                <div
                  key={`${i}-${file.previewUrl}`}
                  onClick={() => {
                    if (!resultGif) {
                      setIsPreviewPlaying(false);
                      setActiveFrameIdx(i);
                    }
                  }}
                  className={`group relative h-24 aspect-square shrink-0 bg-zinc-900 rounded-xl overflow-hidden border transition-all 
                    ${draggedIndex === i
                      ? 'opacity-50 scale-95 border-indigo-500 border-dashed border-2'
                      : isActive
                        ? 'border-indigo-400 ring-2 ring-indigo-500/30 shadow-lg shadow-indigo-500/15'
                        : 'border-white/[0.08] hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5'}
                    cursor-pointer
                  `}
                  draggable
                  onDragStart={(e) => handleDragStart(e, i)}
                  onDragOver={(e) => handleDragOver(e, i)}
                  onDrop={handleDrop}
                >
                  <img src={file.previewUrl} className="w-full h-full object-cover pointer-events-none" alt={`Frame ${i + 1}`} />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button
                      type="button"
                      aria-label={`Duplicate frame ${i + 1}`}
                      onClick={(e) => { e.stopPropagation(); duplicateFile(i); }}
                      className="bg-zinc-900/90 hover:bg-indigo-600 p-2 rounded-full text-white transition-all shadow-xl hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      title="Duplicate Frame"
                    >
                      <Copy size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete frame ${i + 1}`}
                      onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                      className="bg-zinc-900/90 hover:bg-red-600 p-2 rounded-full text-white transition-all shadow-xl hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      title="Delete Frame"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                  <div className={`absolute top-1 left-1 backdrop-blur-sm px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums border pointer-events-none ${isActive ? 'bg-indigo-600/90 text-white border-indigo-400/50' : 'bg-zinc-950/80 text-white border-white/10'}`}>
                    #{i + 1}
                  </div>
                </div>
                );
              })}
              <button
                type="button"
                aria-label="Add frames"
                onClick={() => fileInputRef.current?.click()}
                className="h-24 aspect-square shrink-0 border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center text-zinc-400 hover:text-indigo-400 hover:border-indigo-500/40 transition-all bg-zinc-900/30 hover:bg-zinc-900/60 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              >
                <Plus size={20} className="mb-1 transition-transform group-hover:scale-110" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-wider">Add</span>
              </button>
            </div>
          </div>
        )}
      </ToolStage>
      <input type="file" ref={fileInputRef} onChange={handleHiddenInputChange} className="hidden" multiple accept="image/*" aria-label="Add image frames" />
    </ToolWorkspace>
  );
};

export default GifMaker;
