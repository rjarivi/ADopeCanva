/// <reference lib="dom" />
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolSidebarFooter, ToolStage } from '../../components/WorkspaceLayout';
import { useToolFile } from '../../hooks/useToolFile';
import { Settings, Download, RefreshCcw, Film, Scissors, Type, Loader2, AlertCircle } from 'lucide-react';
import { SectionLabel } from '../../components/EditorControls';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import { useObjectUrlState } from '../../hooks/useObjectUrl';

const FRAME_RATES = [10, 15, 20, 24, 30];
const WIDTHS = [320, 480, 640, 800];

interface VideoToGifProps {
  outputFormat?: 'gif' | 'apng' | 'webp';
}

export const VideoToGif: React.FC<VideoToGifProps> = ({ outputFormat = 'gif' }) => {
  const { file, select, clear } = useToolFile();
  const [fps, setFps] = useState(15);
  const [progress, setProgress] = useState(0);
  const [width, setWidth] = useState(480);
  const [quality, setQuality] = useState<'high' | 'standard'>('high');
  const [loopCount, setLoopCount] = useState(0); // 0 = infinite
  const [reverse, setReverse] = useState(false);
  const [cropAspect, setCropAspect] = useState<'none' | '1:1' | '4:3' | '16:9' | '9:16'>('none');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [gifUrl, setGifUrl] = useObjectUrlState();
  const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Trimming State
  const [duration, setDuration] = useState(0);
  const [trimRange, setTrimRange] = useState<[number, number]>([0, 10]);

  // Text Overlay State
  const [text, setText] = useState('');
  const [textColor, setTextColor] = useState('#ffffff');
  const [textSize, setTextSize] = useState(24);
  const [textY, setTextY] = useState(10); // % from bottom

  // Logger state
  const [logs, setLogs] = useState<string[]>([]);

  const ffmpegRef = useRef<FFmpeg | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Persistence State
  const [isSourceReady, setIsSourceReady] = useState(false);
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    let ffInstance: FFmpeg | null = null;
    const logCallback = ({ message }: { message: string }) => {
      console.log(message);
      if (isMounted) setLogs(prev => [...prev.slice(-5), message]);
    };

    const load = async () => {
      try {
        const ff = await getFFmpeg();
        if (!isMounted) return;
        ffInstance = ff;
        ff.on('log', logCallback);
        ffmpegRef.current = ff;
        setEngineStatus('ready');
      } catch (e) {
        if (!isMounted) return;
        console.error("Failed to load FFmpeg", e);
        setErrorMessage(e instanceof Error ? e.message : 'Unknown error occurred');
        setEngineStatus('error');
      }
    };
    load();

    return () => {
      isMounted = false;
      if (ffInstance) {
        ffInstance.off('log', logCallback);
      }
    };
  }, []);

  useEffect(() => {
    if (file && engineStatus === 'ready') {
      // Pre-load file for stability
      const preload = async () => {
        const ff = ffmpegRef.current;
        if (!ff) return;
        const rawExt = file.file.name.split('.').pop()?.toLowerCase() || 'mp4';
        const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
        const name = `video_source.${ext}`;

        try {
          await writeFileToFFmpeg(ff, name, file.file);
          setSourceFileName(name);
          setIsSourceReady(true);
        } catch (e) {
          console.error("Failed to preload video", e);
        }
      };
      preload();
    } else if (!file) {
      setIsSourceReady(false);
      setSourceFileName(null);
    }
  }, [file, engineStatus]);

  const handleMetadata = () => {
    if (videoRef.current) {
      const dur = videoRef.current.duration;
      setDuration(dur);
      setTrimRange([0, Math.min(dur, 10)]);
    }
  };

  const loadFont = async (ffmpeg: FFmpeg) => {
    try {
      // Load a basic font for text overlay
      // Use a reliable URL for Roboto-Bold
      const fontUrl = 'https://cdn.jsdelivr.net/gh/google/fonts@main/apache/roboto/Roboto-Bold.ttf';
      const fontBlob = await fetch(fontUrl).then(r => {
        if (!r.ok) throw new Error(`Font fetch failed: ${r.statusText} `);
        return r.blob();
      });
      const fontData = await fontBlob.arrayBuffer();
      await ffmpeg.writeFile('font.ttf', new Uint8Array(fontData));
      return true;
    } catch (e) {
      console.error("Failed to load font", e);
      // Don't fail the whole process, just return false so text isn't added
      return false;
    }
  };

  const handleConvert = async () => {
    if (!file || !ffmpegRef.current) return;
    setIsProcessing(true);
    setProgress(0);
    setLogs([]);
    const ffmpeg = ffmpegRef.current;
    const inputName = 'input.mp4';
    const outputName = `output.${outputFormat}`;

    // Progress Handler
    const onProgress = ({ progress }: { progress: number }) => {
      if (progress >= 0 && progress <= 1) {
        setProgress(Math.round(progress * 100));
      }
    };
    ffmpeg.on('progress', onProgress);

    try {
      let inputName = sourceFileName;

      if (!isSourceReady || !inputName) {
        const rawExt = file.file.name.split('.').pop()?.toLowerCase() || 'mp4';
        const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
        inputName = `video_source.${ext}`;
        await writeFileToFFmpeg(ffmpeg, inputName, file.file);
        setSourceFileName(inputName);
        setIsSourceReady(true);
      }

      // Final check
      try {
        await ffmpeg.readFile(inputName);
      } catch (e) {
        await writeFileToFFmpeg(ffmpeg, inputName, file.file);
      }

      let filters = [];

      // Trimming
      filters.push(`trim=start=${trimRange[0]}:end=${trimRange[1]}`);
      filters.push('setpts=PTS-STARTPTS');

      // Center-crop to an aspect ratio preset (commas escaped inside expressions)
      if (cropAspect !== 'none') {
        const a: Record<string, number> = { '1:1': 1, '4:3': 4 / 3, '16:9': 16 / 9, '9:16': 9 / 16 };
        const ar = a[cropAspect];
        filters.push(
          `crop=min(iw\\,ih*${ar.toFixed(4)}):min(ih\\,iw/${ar.toFixed(4)}):(iw-min(iw\\,ih*${ar.toFixed(4)}))/2:(ih-min(ih\\,iw/${ar.toFixed(4)}))/2`
        );
      }

      // Scaling
      filters.push(`fps=${fps},scale=${width}:-2:flags=lanczos`);

      // Reverse frame order (applied last so it reverses the final frame set)
      if (reverse) filters.push('reverse');

      // Text Overlay
      if (text) {
        const fontLoaded = await loadFont(ffmpeg);
        if (fontLoaded) {
          const sanitizedText = text.replace(/:/g, '\\:').replace(/'/g, '');
          const yPos = `h - h * ${textY}/100`;
          filters.push(`drawtext=fontfile=font.ttf:text='${sanitizedText}':fontcolor=${textColor}:fontsize=${textSize}:x=(w-text_w)/2:y=${yPos}`);
        }
      }

      // Split for Palette (High Quality)
      const args = [
        '-y',
        '-i', inputName
      ];

      // Optimize for speed
      const threads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? Math.min(navigator.hardwareConcurrency, 4).toString()
        : '2';
      args.push('-threads', threads);

      if (outputFormat === 'gif') {
        // PaletteGen for GIF
        let filterGraph = '';
        if (quality === 'high') {
          const filterChain = filters.join(',');
          filterGraph = `[0:v]${filterChain},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;
        } else {
          filterGraph = filters.join(',');
        }
        args.push('-vf', filterGraph);
        args.push('-f', 'gif');
        args.push('-loop', String(loopCount)); // 0 = infinite
      } else if (outputFormat === 'apng') {
        // APNG
        args.push('-vf', filters.join(','));
        args.push('-f', 'apng');
        args.push('-plays', String(loopCount)); // 0 = infinite
      } else {
        // WebP
        args.push('-vf', filters.join(','));
        args.push('-c:v', 'libwebp');
        args.push('-lossless', '0');
        args.push('-loop', String(loopCount));
        args.push('-preset', 'default');
      }

      args.push(outputName);

      await ffmpeg.exec(args);

      const mimeType = outputFormat === 'gif' ? 'image/gif' : (outputFormat === 'apng' ? 'image/apng' : 'image/webp');
      const url = await readFileFromFFmpeg(ffmpeg, outputName, mimeType);
      setGifUrl(url);
      setIsDone(true);

      // await ffmpeg.deleteFile(inputName); // Keep source for stability
      await ffmpeg.deleteFile(outputName);
      try { await ffmpeg.deleteFile('font.ttf'); } catch (e) { }

    } catch (e) {
      console.error(e);
      alert("Failed to create GIF. Check console for FFmpeg logs.");
    } finally {
      ffmpeg.off('progress', onProgress);
      setIsProcessing(false);
      setProgress(100);
    }
  };

  const handleDownload = () => {
    if (!gifUrl) return;
    const a = document.createElement('a');
    a.href = gifUrl;
    const nameWithoutExt = file?.file.name.substring(0, file.file.name.lastIndexOf('.')) || 'video';
    a.download = `${nameWithoutExt}.${outputFormat}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatTime = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    const ms = Math.floor((s % 1) * 10);
    return `${min}:${sec.toString().padStart(2, '0')}.${ms}`;
  };

  if (engineStatus === 'error') {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center space-y-4 animate-fade-in">
        <div className="bg-red-500/10 p-4 rounded-full text-red-500">
          <AlertCircle size={32} />
        </div>
        <h3 className="text-xl font-bold text-white">Engine Failed</h3>
        <p className="text-zinc-400 max-w-md">The video engine could not load.</p>
        {errorMessage && (
          <p className="text-red-400 text-sm font-mono bg-black/50 p-2 rounded max-w-lg mx-auto">
            {errorMessage}
          </p>
        )}
        <Button onClick={() => window.location.reload()} variant="secondary">Reload Page</Button>
      </div>
    );
  }

  if (engineStatus === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center space-y-4 animate-fade-in">
        <Loader2 size={32} className="animate-spin text-indigo-500" />
        <p className="text-zinc-400">Loading {outputFormat.toUpperCase()} Engine...</p>
      </div>
    );
  }

  const handleFileSelect = (f: FileData | FileData[]) => {
    const selected = Array.isArray(f) ? f[0] : f;
    if (!selected) return;
    select(selected);
  };

  if (!file) {
    return (
      <ToolShell
        icon={Film}
        title={`${outputFormat.toUpperCase()} Generator`}
        description={`Convert videos to high-quality ${outputFormat.toUpperCase()}s with trim and text capabilities.`}
        features={[
          { icon: Film, label: 'Any Format', desc: 'MP4, MOV, AVI support' },
          { icon: Scissors, label: 'Smart Trim', desc: 'Select perfect moments' },
          { icon: Type, label: 'Text Overlay', desc: 'Add captions easily' },
          { icon: Settings, label: 'Optimize', desc: 'Control size and FPS' },
        ]}
        file={file}
        accept="video/*"
        uploadLabel="Add Video"
        uploadDescription="MP4, MOV, AVI"
        onFileSelect={handleFileSelect}
        error={errorMessage || null}
      >
        <></>
      </ToolShell>
    );
  }

  return (
    <ToolWorkspace>
      <ToolSidebar>
        <ToolSidebarHeader
          icon={Film}
          title={`${outputFormat.toUpperCase()} Generator`}
          onReset={() => { clear(); setIsDone(false); setGifUrl(null); }}
          resetTitle="Change video"
        />

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 md:p-5">
          <div className="space-y-4 animate-fade-in">
            {/* Trimming */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400 flex items-center gap-1.5">
                  <Scissors size={14} aria-hidden="true" /> Trim Range
                </span>
                <span className="text-xs font-mono tabular-nums text-indigo-300">
                  {formatTime(trimRange[0])} – {formatTime(trimRange[1])}
                </span>
              </div>

              <div className="px-2 py-2.5">
                <Slider
                  range min={0} max={duration || 10} step={0.1} value={trimRange}
                  onChange={(val) => { setTrimRange(val as [number, number]); setIsDone(false); setGifUrl(null); }}
                  trackStyle={[{ backgroundColor: '#4f46e5', height: 4 }]}
                  handleStyle={[
                    { borderColor: '#4f46e5', backgroundColor: '#ffffff', width: 14, height: 14, marginTop: -5, opacity: 1 },
                    { borderColor: '#4f46e5', backgroundColor: '#ffffff', width: 14, height: 14, marginTop: -5, opacity: 1 }
                  ]}
                  railStyle={{ backgroundColor: '#27272a', height: 4 }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label htmlFor="v2g-start" className="text-[11px] text-zinc-400 font-medium">Start (s)</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          setTrimRange([videoRef.current.currentTime, trimRange[1]]);
                          setIsDone(false);
                          setGifUrl(null);
                        }
                      }}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      Set Current
                    </button>
                  </div>
                  <input
                    id="v2g-start"
                    type="number"
                    step="0.1"
                    value={trimRange[0].toFixed(2)}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(Number(e.target.value), trimRange[1] - 0.1));
                      setTrimRange([val, trimRange[1]]);
                    }}
                    className="w-full h-9 bg-zinc-900 border border-white/10 rounded-lg px-3 text-white text-xs font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label htmlFor="v2g-end" className="text-[11px] text-zinc-400 font-medium">End (s)</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          setTrimRange([trimRange[0], videoRef.current.currentTime]);
                          setIsDone(false);
                          setGifUrl(null);
                        }
                      }}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      Set Current
                    </button>
                  </div>
                  <input
                    id="v2g-end"
                    type="number"
                    step="0.1"
                    value={trimRange[1].toFixed(2)}
                    onChange={(e) => {
                      const val = Math.min(duration || 10, Math.max(Number(e.target.value), trimRange[0] + 0.1));
                      setTrimRange([trimRange[0], val]);
                    }}
                    className="w-full h-9 bg-zinc-900 border border-white/10 rounded-lg px-3 text-white text-xs font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                </div>
              </div>
            </div>

            {/* Quality & Size */}
            <div className="space-y-4 pt-4 border-t border-white/[0.08]">
              <div className="space-y-2">
                <SectionLabel>Quality Mode</SectionLabel>
                <SegmentedControl
                  size="sm"
                  ariaLabel="Output quality mode"
                  value={quality}
                  onChange={(q) => { setQuality(q); setIsDone(false); setGifUrl(null); }}
                  className="w-full grid grid-cols-2"
                  options={[
                    { id: 'standard', label: 'Standard' },
                    { id: 'high', label: 'High Quality' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <SectionLabel>Frame Rate</SectionLabel>
                  <Select
                    size="sm"
                    value={fps}
                    onChange={(val) => { setFps(Number(val)); setIsDone(false); setGifUrl(null); }}
                    options={FRAME_RATES.map(f => ({ value: f, label: `${f} fps` }))}
                  />
                </div>
                <div>
                  <SectionLabel>Width</SectionLabel>
                  <Select
                    size="sm"
                    value={width}
                    onChange={(val) => { setWidth(Number(val)); setIsDone(false); setGifUrl(null); }}
                    options={WIDTHS.map(w => ({ value: w, label: `${w}px` }))}
                  />
                </div>
              </div>
            </div>

            {/* Loop / Reverse / Crop */}
            <div className="space-y-3 pt-4 border-t border-white/[0.08]">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <SectionLabel>Loop</SectionLabel>
                  <Select
                    size="sm"
                    value={loopCount}
                    onChange={(val) => { setLoopCount(Number(val)); setIsDone(false); setGifUrl(null); }}
                    options={[
                      { value: 0, label: 'Infinite' },
                      ...[1, 2, 3, 5].map(n => ({ value: n, label: `${n} play${n > 1 ? 's' : ''}` }))
                    ]}
                  />
                </div>
                <div>
                  <SectionLabel>Crop Aspect</SectionLabel>
                  <Select
                    size="sm"
                    value={cropAspect}
                    onChange={(val) => { setCropAspect(val as typeof cropAspect); setIsDone(false); setGifUrl(null); }}
                    options={[
                      { value: 'none', label: 'None' },
                      ...(['1:1', '4:3', '16:9', '9:16'] as const).map(a => ({ value: a, label: a }))
                    ]}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/40 border border-white/[0.06]">
                <div>
                  <div className="text-xs font-medium text-zinc-200">Reverse Frames</div>
                  <div className="text-[11px] text-zinc-500">Play animation backwards</div>
                </div>
                <Toggle
                  enabled={reverse}
                  onChange={(v) => { setReverse(v); setIsDone(false); setGifUrl(null); }}
                />
              </div>
            </div>

            {/* Text Overlay */}
            <div className="space-y-2 pt-4 border-t border-white/[0.08]">
              <SectionLabel className="mb-2 flex items-center gap-1.5"><Type size={13} aria-hidden="true" /> Caption Overlay</SectionLabel>
              <input
                type="text"
                aria-label="Caption overlay text"
                placeholder="Enter caption…"
                value={text}
                onChange={(e) => { setText(e.target.value); setIsDone(false); setGifUrl(null); }}
                className="w-full h-10 bg-zinc-900 border border-white/10 rounded-xl px-3 text-xs text-white placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              />
            </div>
          </div>
        </div>

        <ToolSidebarFooter>
          {!isDone ? (
            <Button onClick={handleConvert} className="w-full h-11" isLoading={isProcessing} disabled={isProcessing} >
              {isProcessing ? (
                <span className="flex items-center gap-2 tabular-nums">
                  <Loader2 size={16} className="animate-spin" />
                  Converting {progress}%
                </span>
              ) : 'Run Conversion'}
            </Button>
          ) : (
            <div className="space-y-2.5 animate-slide-up">
              <Button onClick={handleDownload} className="w-full h-11" >
                <Download size={16} /> Download {outputFormat.toUpperCase()}
              </Button>
              <Button variant="secondary" className="w-full h-11" onClick={() => {
                  setIsDone(false);
                  setGifUrl(null);
                  setProgress(0);
                }}
              >
                <RefreshCcw size={15} /> Start Over
              </Button>
            </div>
          )}
        </ToolSidebarFooter>
      </ToolSidebar>

      <ToolStage>
        <div className="relative z-10 border border-white/10 bg-black/60 rounded-2xl overflow-hidden shadow-2xl max-w-full max-h-full flex items-center justify-center">
          {!isProcessing && !isDone && (
            <video
              ref={videoRef}
              src={file.previewUrl}
              controls
              className="max-h-[70vh] max-w-full block"
              onLoadedMetadata={handleMetadata}
            />
          )}
          {(isProcessing || isDone) && (
            <div className="relative w-full min-w-[280px] min-h-[260px] flex items-center justify-center bg-black/60 p-4">
              {gifUrl ? (
                <img src={gifUrl} alt="Converted preview" className="max-h-[68vh] max-w-full object-contain rounded-lg" />
              ) : (
                <div className="text-center space-y-3 animate-fade-in py-8">
                  <div className="relative w-14 h-14 flex items-center justify-center mx-auto">
                    <div className="absolute inset-0 border-2 border-indigo-500/20 rounded-full" />
                    <div
                      className="absolute inset-0 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"
                      style={{ animationDuration: '0.8s' }}
                    />
                    <span className="text-xs font-semibold tabular-nums text-white font-mono">{progress}%</span>
                  </div>
                  <p className="text-xs text-indigo-300 font-medium">
                    {progress < 100 ? 'Encoding frames…' : 'Finalizing…'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </ToolStage>
    </ToolWorkspace>
  );
};
