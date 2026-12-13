/// <reference lib="dom" />
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import { SectionLabel } from '../../components/EditorControls';
import {
  ToolWorkspace,
  ToolSidebar,
  ToolSidebarHeader,
  ToolStage,
} from '../../components/WorkspaceLayout';
import { FileData } from '../../types';
import { FileVideo, Download, CheckCircle, RefreshCcw, Loader2, AlertCircle, ChevronDown, Scissors } from 'lucide-react';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { useObjectUrlState } from '../../hooks/useObjectUrl';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';

const FORMAT_OPTIONS = [
  { value: 'MP4', label: 'MP4 (H.264 / AAC)', description: 'Universal web, mobile & social video' },
  { value: 'WEBM', label: 'WEBM (VP8 / Vorbis)', description: 'Compact open web video container' },
  { value: 'MOV', label: 'MOV (QuickTime)', description: 'Apple & pro editing workflow' },
  { value: 'MKV', label: 'MKV (Matroska)', description: 'Flexible high-compatibility container' },
  { value: 'AVI', label: 'AVI (Legacy Video)', description: 'Classic desktop media playback' },
  { value: 'APNG', label: 'APNG (Animated PNG)', description: 'Lossless 24-bit animated image' },
  { value: 'GIF', label: 'GIF (Animated Loop)', description: 'Universally shareable short loop' },
  { value: 'WEBP', label: 'WEBP (Animated)', description: 'Modern lightweight animation' },
  { value: 'PNG', label: 'PNG (Still Frame)', description: 'Lossless frame capture at 1s' },
  { value: 'JPG', label: 'JPG (Still Frame)', description: 'Compressed frame capture at 1s' },
];

const EXT_MIMES: Record<string, string> = {
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    avi: 'video/x-msvideo',
    mkv: 'video/x-matroska',
    webm: 'video/webm',
    apng: 'image/apng',
    gif: 'image/gif',
    webp: 'image/webp',
    png: 'image/png',
    jpg: 'image/jpeg',
};

const VIDEO_TARGETS = ['MP4', 'MOV', 'AVI', 'MKV', 'WEBM'];
const ANIMATED_IMAGE_TARGETS = ['APNG', 'GIF', 'WEBP'];

/** Build an atempo filter chain so effective speed stays in each filter's 0.5–2 range (0.25x–4x in sync) */
const atempoChain = (speed: number): string[] => {
    const parts: string[] = [];
    let s = speed;
    while (s > 2) { parts.push('2'); s /= 2; }
    while (s < 0.5) { parts.push('0.5'); s *= 2; }
    if (parts.length === 0 && s >= 0.5 && s <= 2 && Math.abs(s - 1) > 0.001) parts.push(s.toFixed(4));
    else if (parts.length > 0 && s !== 1) parts.push(s.toFixed(4));
    return parts.map(p => `atempo=${p}`);
};

interface VideoConverterProps {
  accept?: string;
  description?: string;
  title?: string;
  initialTargetFormat?: string;
}

export const VideoConverter: React.FC<VideoConverterProps> = ({
  accept = "video/*, .mp4, .mov, .avi, .mkv, .webm, .flv, .wmv, .3gp, .mpeg, .mpg, .m4v, .ts, .asf",
  description = "MP4, MOV, AVI, MKV, WEBM, FLV, WMV, 3GP, TS supported",
  title = "Video Converter",
  initialTargetFormat = "MP4"
}) => {
  const { file, select, clear } = useToolFile();
  const [targetFormat, setTargetFormat] = useState(initialTargetFormat);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [progress, setProgress] = useState(0);
  const [convertedUrl, setConvertedUrl] = useObjectUrlState();
  const [logs, setLogs] = useState<string>('');
  const [showLogs, setShowLogs] = useState(false);
  const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Trim / mute / speed / scale options (all wired into ffmpeg args)
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [trimEnabled, setTrimEnabled] = useState(false);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0); // 0 = end of source
  const [muteAudio, setMuteAudio] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [scalePercent, setScalePercent] = useState(100);

  const ffmpegRef = useRef<FFmpeg | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fmtTime = (s: number) => {
    if (!Number.isFinite(s) || s < 0) return '0:00.0';
    const m = Math.floor(s / 60);
    const sec = (s % 60).toFixed(1).padStart(4, '0');
    return `${m}:${sec}`;
  };

  useEffect(() => {
    getFFmpeg()
      .then(ff => {
        ffmpegRef.current = ff;
        setEngineStatus('ready');
      })
      .catch(e => {
        console.error("Failed to load FFmpeg", e);
        setErrorMessage(e instanceof Error ? e.message : 'Unknown error occurred');
        setEngineStatus('error');
      });
  }, []);

  // Probe source duration for trim inputs
  useEffect(() => {
    if (!file) { setDuration(0); setTrimStart(0); setTrimEnd(0); return; }
    const v = document.createElement('video');
    const url = URL.createObjectURL(file.file);
    v.src = url;
    v.onloadedmetadata = () => {
      setDuration(v.duration);
      setTrimStart(0);
      setTrimEnd(v.duration);
      URL.revokeObjectURL(url);
    };
    v.onerror = () => { URL.revokeObjectURL(url); };
    return () => { try { URL.revokeObjectURL(url); } catch { } };
  }, [file]);

  const handleConvert = async () => {
    if (!file || !ffmpegRef.current) return;

    setIsProcessing(true);
    setProgress(0);
    setIsDone(false);
    setLogs('Starting conversion process...');

    const ffmpeg = ffmpegRef.current;
    const inputName = `input.${file.file.name.split('.').pop()}`;
    const outputName = `output.${targetFormat.toLowerCase()}`;

    const onProgress = ({ progress }: { progress: number }) => { setProgress(Math.round(progress * 100)); };
    const onLog = ({ message }: { message: string }) => { console.log(message); };

    try {
      ffmpeg.on('progress', onProgress);
      ffmpeg.on('log', onLog);

      setLogs(prev => prev + '\nWriting file to memory...');
      await writeFileToFFmpeg(ffmpeg, inputName, file.file);

      // Trim options — before the input for fast seeking
      const trimEnabledValid = trimEnabled && (trimStart > 0 || (trimEnd > 0 && duration > 0 && trimEnd < duration));
      const args: string[] = ['-y'];
      if (trimEnabledValid) {
        if (trimStart > 0) args.push('-ss', Math.max(0, trimStart).toString());
      }
      args.push('-i', inputName);
      if (trimEnabledValid && trimEnd > 0) {
        args.push('-to', Math.max(trimStart + 0.05, Math.min(trimEnd, duration || trimEnd)).toString());
      }

      // Optimize for speed using available threads - Cap at 4 to prevent WASM deadlocks
      const threads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? Math.min(navigator.hardwareConcurrency, 4).toString()
        : '2';

      args.push('-threads', threads);

      const isVideoTarget = VIDEO_TARGETS.includes(targetFormat);
      const isAnimTarget = ANIMATED_IMAGE_TARGETS.includes(targetFormat);
      const isTimingTarget = isVideoTarget || isAnimTarget;
      const speedChanged = speed !== 1;

      // Mute audio + matching atempo for speed (audio only exists on video targets)
      if (isVideoTarget && muteAudio) args.push('-an');
      else if (isVideoTarget && speedChanged) args.push('-af', atempoChain(speed).join(','));

      // Extra video filters: speed setpts + resolution scaling
      const extraVf: string[] = [];
      if (isTimingTarget && targetFormat !== 'JPG' && targetFormat !== 'PNG' && speedChanged) {
        extraVf.push(`setpts=${(1 / speed).toFixed(4)}*PTS`);
      }
      if (isVideoTarget && scalePercent < 100) {
        extraVf.push(`scale=trunc(iw*${(scalePercent / 100).toFixed(4)}/2)*2:-2`);
      }

      if (targetFormat === 'AVI') {
        args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'libmp3lame');
        if (extraVf.length) args.push('-vf', extraVf.join(','));
      } else if (targetFormat === 'MP4' || targetFormat === 'MOV' || targetFormat === 'MKV') {
        args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac');
        if (extraVf.length) args.push('-vf', extraVf.join(','));
      } else if (targetFormat === 'WEBM') {
        if (extraVf.length) args.push('-vf', extraVf.join(','));
        args.push('-c:v', 'libvpx', '-quality', 'realtime', '-cpu-used', '5', '-b:v', '1M', '-c:a', 'libvorbis');
      } else if (targetFormat === 'APNG') {
        if (extraVf.length) args.push('-vf', extraVf.join(','));
        args.push('-f', 'apng', '-plays', '0');
      } else if (targetFormat === 'GIF') {
        const palette = 'split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse';
        args.push('-vf', extraVf.length ? `${extraVf.join(',')},${palette}` : palette);
        args.push('-f', 'gif');
      } else if (targetFormat === 'WEBP') {
        if (extraVf.length) args.push('-vf', extraVf.join(','));
        args.push('-c:v', 'libwebp', '-lossless', '0', '-compression_level', '4', '-q:v', '80', '-loop', '0');
      } else if (targetFormat === 'JPG') {
        args.splice(args.indexOf('-i'), 0, '-ss', '00:00:01');
        args.push('-vframes', '1', '-update', '1'); // For animated input, keep last frame or just process as static
      } else if (targetFormat === 'PNG') {
        args.splice(args.indexOf('-i'), 0, '-ss', '00:00:01');
        args.push('-vframes', '1', '-update', '1');
      }

      args.push(outputName);

      console.log(`Starting FFmpeg conversion with ${threads} threads...`);
      setLogs(prev => prev + `\nRunning: ffmpeg ${args.join(' ')}`);
      try {
        const exitCode = await ffmpeg.exec(args);
        if (exitCode !== 0) throw new Error(`FFmpeg conversion failed with code ${exitCode}`);
        console.log('FFmpeg exec completed successfully');
      } catch (primaryErr) {
        setLogs(prev => prev + `\nPrimary encode failed: ${(primaryErr as Error).message}`);
        if (targetFormat === 'MP4' || targetFormat === 'MOV' || targetFormat === 'MKV' || targetFormat === 'AVI') {
          const fallbackArgs = ['-y', '-i', inputName, '-c:v', 'mpeg4', '-b:v', '1M', '-c:a', 'aac', outputName];
          setLogs(prev => prev + `\nFallback: ffmpeg ${fallbackArgs.join(' ')}`);
          try {
            await ffmpeg.exec(fallbackArgs);
          } catch (fallbackErr) {
            const altArgs = ['-y', '-i', inputName, '-c:v', 'mpeg4', '-b:v', '1M', '-c:a', 'pcm_s16le', outputName];
            setLogs(prev => prev + `\nSecond fallback: ffmpeg ${altArgs.join(' ')}`);
            await ffmpeg.exec(altArgs);
          }
        } else if (targetFormat === 'WEBM') {
          const fallbackWebm = ['-y', '-i', inputName, '-c:v', 'libvpx', '-b:v', '1M', '-c:a', 'libvorbis', outputName];
          setLogs(prev => prev + `\nFallback: ffmpeg ${fallbackWebm.join(' ')}`);
          await ffmpeg.exec(fallbackWebm);
        } else if (targetFormat === 'APNG') {
          const fallbackApng = ['-y', '-i', inputName, '-f', 'apng', '-plays', '0', outputName];
          setLogs(prev => prev + `\nFallback: ffmpeg ${fallbackApng.join(' ')}`);
          await ffmpeg.exec(fallbackApng);
        } else if (targetFormat === 'WEBP') {
          const fallbackWebp = ['-y', '-i', inputName, '-c:v', 'libwebp', '-lossless', '1', outputName];
          setLogs(prev => prev + `\nFallback: ffmpeg ${fallbackWebp.join(' ')}`);
          await ffmpeg.exec(fallbackWebp);
        } else if (targetFormat === 'GIF') {
          const fallbackGif = ['-y', '-i', inputName, outputName];
          setLogs(prev => prev + `\nFallback: ffmpeg ${fallbackGif.join(' ')}`);
          await ffmpeg.exec(fallbackGif);
        }
      }

      const mimeType = EXT_MIMES[targetFormat.toLowerCase()] ?? `video/${targetFormat.toLowerCase()}`;
      const url = await readFileFromFFmpeg(ffmpeg, outputName, mimeType);
      setConvertedUrl(url);
      setIsDone(true);
      setProgress(100);

      await ffmpeg.deleteFile(inputName);
      await ffmpeg.deleteFile(outputName);

    } catch (error) {
      console.error(error);
      setLogs(prev => prev + `\nError: ${(error as Error).message}`);
    } finally {
      ffmpeg.off('progress', onProgress);
      ffmpeg.off('log', onLog);
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!convertedUrl) return;
    const a = document.createElement('a');
    a.href = convertedUrl;
    const nameWithoutExt = file?.file.name.substring(0, file.file.name.lastIndexOf('.')) || 'video';
    a.download = `${nameWithoutExt}_converted.${targetFormat.toLowerCase()}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    clear();
    setIsDone(false);
    setProgress(0);
    setIsProcessing(false);
    setConvertedUrl(null);
    setLogs('');
    setTrimEnabled(false);
    setTrimStart(0);
    setTrimEnd(0);
    setMuteAudio(false);
    setSpeed(1);
    setScalePercent(100);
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
        <p className="text-zinc-400">Loading Converter Engine...</p>
      </div>
    );
  }

  const handleFileSelect = (f: FileData | FileData[]) => {
    const selected = Array.isArray(f) ? f[0] : f;
    if (!selected) return;
    select(selected);
  };

  const isImageAccept = accept.includes('image/') || accept.includes('.mng');
  const isImageInput = file
    ? (file.file.type.startsWith('image/') || /\.(apng|gif|webp|png|jpe?g|avif|bmp|mng)$/i.test(file.file.name))
    : isImageAccept;

  if (!file) {
    return (
      <ToolShell
        icon={FileVideo}
        title={title}
        description={isImageAccept
          ? `${description}. Transform animations locally using WebAssembly — zero server uploads.`
          : 'Transform videos locally using WebAssembly. No server uploads.'}
        features={[
          { icon: FileVideo, label: 'All Formats', desc: isImageAccept ? 'APNG, WebP, GIF & MP4' : 'MP4, MOV, MKV & more' },
          { icon: CheckCircle, label: 'Offline', desc: 'Runs in browser' },
          { icon: RefreshCcw, label: 'Universal', desc: 'Convert anything' },
          { icon: Download, label: 'Fast Export', desc: 'Save instantly' },
        ]}
        file={file}
        accept={accept}
        uploadLabel={isImageAccept ? 'Add Image / Animation' : 'Add Video'}
        uploadDescription={description}
        onFileSelect={handleFileSelect}
      >
        <></>
      </ToolShell>
    );
  }

  const isVideoTarget = VIDEO_TARGETS.includes(targetFormat);
  const isImageResult = ['APNG', 'GIF', 'WEBP', 'PNG', 'JPG'].includes(targetFormat);

  return (
    <ToolWorkspace>
      <ToolSidebar side="left">
        <ToolSidebarHeader
          icon={FileVideo}
          title={title}
          onReset={handleReset}
          resetTitle={isImageAccept ? 'Change source file' : 'Change source video'}
        />

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 md:p-5 custom-scrollbar space-y-5">
          {/* Source summary */}
          <div className="p-3 rounded-xl bg-zinc-900/60 border border-white/[0.06]">
            <p className="text-xs font-semibold text-zinc-100 truncate">{file.file.name}</p>
            <p className="text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">
              {file.size}{duration > 0 ? ` · ${duration.toFixed(1)}s` : ''}
            </p>
          </div>

          {/* Output Format Dropdown */}
          <section className="space-y-2 relative z-20">
            <SectionLabel>Output Format</SectionLabel>
            <Select<string>
              value={targetFormat}
              disabled={isProcessing || isDone}
              onChange={(fmt) => setTargetFormat(fmt)}
              options={FORMAT_OPTIONS}
            />
          </section>

          {/* Conversion Options */}
          <section className="space-y-3">
            <SectionLabel>Options</SectionLabel>
            <div className="space-y-3 bg-zinc-900/40 border border-white/[0.06] rounded-xl p-3.5">
              {isVideoTarget && !isImageInput && (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-zinc-200">Mute Audio</div>
                    <div className="text-[11px] text-zinc-500">Strip audio track from video</div>
                  </div>
                  <Toggle enabled={muteAudio} onChange={setMuteAudio} />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[11px] font-medium text-zinc-400 block mb-1.5">Playback Speed</span>
                  <Select
                    size="sm"
                    value={speed}
                    disabled={isProcessing || isDone || !['MP4', 'MOV', 'AVI', 'MKV', 'WEBM', 'APNG', 'GIF', 'WEBP'].includes(targetFormat)}
                    onChange={(val) => setSpeed(Number(val))}
                    options={[0.25, 0.5, 0.75, 1, 1.5, 2, 4].map(s => ({ value: s, label: `${s}×` }))}
                  />
                </div>
                {isVideoTarget && (
                  <div>
                    <span className="text-[11px] font-medium text-zinc-400 block mb-1.5">Resolution</span>
                    <Select
                      size="sm"
                      value={scalePercent}
                      disabled={isProcessing || isDone}
                      onChange={(val) => setScalePercent(Number(val))}
                      options={[100, 75, 50, 25].map(s => ({ value: s, label: s === 100 ? 'Original' : `${s}%` }))}
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-200">Trim Clip</span>
                  <Toggle enabled={trimEnabled} onChange={(v) => { if (!isProcessing && !isDone) setTrimEnabled(v); }} />
                </div>
                {trimEnabled && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="vc-trim-start" className="text-[11px] text-zinc-500 block mb-1">Start (s)</label>
                      <input
                        id="vc-trim-start"
                        type="number"
                        step="0.1"
                        min="0"
                        max={duration || undefined}
                        value={trimStart.toFixed(1)}
                        onChange={(e) => setTrimStart(Math.max(0, Math.min(Number(e.target.value), (trimEnd || duration) - 0.1)))}
                        className="w-full h-9 bg-zinc-900 border border-white/10 rounded-lg px-2.5 text-xs font-mono tabular-nums text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      />
                    </div>
                    <div>
                      <label htmlFor="vc-trim-end" className="text-[11px] text-zinc-500 block mb-1">End (s)</label>
                      <input
                        id="vc-trim-end"
                        type="number"
                        step="0.1"
                        min="0"
                        max={duration || undefined}
                        value={trimEnd.toFixed(1)}
                        onChange={(e) => setTrimEnd(Math.max(trimStart + 0.1, Number(e.target.value)))}
                        className="w-full h-9 bg-zinc-900 border border-white/10 rounded-lg px-2.5 text-xs font-mono tabular-nums text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Optional collapsible engine log */}
          {logs && (
            <div>
              <button
                type="button"
                onClick={() => setShowLogs(v => !v)}
                className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <ChevronDown size={13} className={`transition-transform duration-150 ${showLogs ? 'rotate-180' : ''}`} />
                {showLogs ? 'Hide engine log' : 'Engine log'}
              </button>
              {showLogs && (
                <div className="mt-2 h-28 bg-black/50 rounded-xl p-3 overflow-y-auto text-[11px] font-mono text-zinc-400 border border-white/[0.06] custom-scrollbar">
                  <pre className="whitespace-pre-wrap break-all">{logs}</pre>
                </div>
              )}
            </div>
          )}

          <div className="pt-1">
            {!isDone ? (
              <Button onClick={handleConvert} isLoading={isProcessing} size="lg" className="w-full h-11">
                {isProcessing ? `Converting (${progress}%)…` : `Convert to ${targetFormat}`}
              </Button>
            ) : (
              <div className="space-y-2.5 animate-slide-up">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold justify-center p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/25">
                  <CheckCircle size={15} /> Conversion Complete
                </div>
                <Button size="lg" className="w-full h-11" onClick={handleDownload}>
                  <Download size={16} className="mr-2" /> Download {targetFormat}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full h-10"
                  onClick={() => { setIsDone(false); setConvertedUrl(null); setProgress(0); }}
                >
                  <RefreshCcw size={15} className="mr-2" /> Convert Another Format
                </Button>
              </div>
            )}
          </div>
        </div>
      </ToolSidebar>

      <ToolStage side="right">
        <div className="relative z-10 w-full h-full flex items-center justify-center">
          {isProcessing ? (
            <div className="w-full max-w-sm rounded-2xl bg-zinc-900/60 border border-white/[0.08] p-6 text-center space-y-5 shadow-2xl">
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
                <h4 className="text-base font-semibold text-white mt-2">Converting to {targetFormat}…</h4>
                <p className="text-xs text-zinc-400">Processed locally in your browser</p>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-zinc-400 font-mono tabular-nums">
                  <span>Progress</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 transition-[width] duration-200 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
          ) : isDone && convertedUrl ? (
            <div className="relative flex flex-col items-center justify-center max-w-full max-h-full gap-3 animate-fade-in">
              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black/50 shadow-2xl">
                {isImageResult ? (
                  <img src={convertedUrl} alt="Converted preview" className="max-h-[65vh] max-w-full object-contain block" />
                ) : (
                  <video src={convertedUrl} controls className="max-h-[65vh] max-w-full block" />
                )}
              </div>
              <p className="text-xs text-zinc-400 font-mono truncate max-w-full">
                {file.file.name.replace(/\.[^.]+$/, '')}_converted.{targetFormat.toLowerCase()}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-4 w-full max-w-3xl">
              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black/50 shadow-2xl max-w-full max-h-[58vh] flex items-center justify-center">
                {isImageInput ? (
                  <img
                    src={file.previewUrl}
                    alt={file.file.name}
                    className="max-h-[58vh] max-w-full object-contain block"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    src={file.previewUrl}
                    controls
                    onTimeUpdate={() => {
                      if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
                    }}
                    className="max-h-[58vh] max-w-full block"
                  />
                )}
              </div>

              {/* Interactive Timeline Trimmer */}
              {duration > 0 && (
                <div className="w-full bg-zinc-900/75 border border-white/[0.08] rounded-2xl p-4 space-y-3 shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Scissors size={14} className="text-indigo-400" />
                      <span className="font-semibold text-zinc-200">Quick Trim Timeline</span>
                      <span className="text-[11px] font-mono tabular-nums text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 rounded-md">
                        {fmtTime(trimStart)} – {fmtTime(trimEnd || duration)}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                        ({Math.max(0, (trimEnd || duration) - trimStart).toFixed(1)}s)
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const t = Math.min(currentTime, Math.max(0, (trimEnd || duration) - 0.1));
                          setTrimStart(Number(t.toFixed(1)));
                          setTrimEnabled(true);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-zinc-950 border border-white/10 text-[11px] font-medium text-zinc-300 hover:text-indigo-300 hover:border-indigo-500/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                        title="Set trim start to current playhead"
                      >
                        Set In ({fmtTime(currentTime)})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const t = Math.max(trimStart + 0.1, Math.min(currentTime, duration));
                          setTrimEnd(Number(t.toFixed(1)));
                          setTrimEnabled(true);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-zinc-950 border border-white/10 text-[11px] font-medium text-zinc-300 hover:text-indigo-300 hover:border-indigo-500/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                        title="Set trim end to current playhead"
                      >
                        Set Out
                      </button>
                    </div>
                  </div>

                  <div className="px-2 py-1">
                    <Slider
                      range
                      min={0}
                      max={duration}
                      step={0.1}
                      value={[trimStart, trimEnd || duration]}
                      onChange={(vals) => {
                        const [nextStart, nextEnd] = vals as [number, number];
                        if (nextStart !== trimStart && videoRef.current) {
                          videoRef.current.currentTime = nextStart;
                        } else if (nextEnd !== trimEnd && videoRef.current) {
                          videoRef.current.currentTime = nextEnd;
                        }
                        setTrimStart(Number(nextStart.toFixed(1)));
                        setTrimEnd(Number(nextEnd.toFixed(1)));
                        setTrimEnabled(nextStart > 0 || nextEnd < duration);
                      }}
                      trackStyle={[{ backgroundColor: '#4f46e5', height: 5 }]}
                      handleStyle={[
                        { borderColor: '#4f46e5', backgroundColor: '#ffffff', width: 14, height: 14, marginTop: -4.5, opacity: 1 },
                        { borderColor: '#4f46e5', backgroundColor: '#ffffff', width: 14, height: 14, marginTop: -4.5, opacity: 1 }
                      ]}
                      railStyle={{ backgroundColor: '#27272a', height: 5 }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </ToolStage>
    </ToolWorkspace>
  );
};
