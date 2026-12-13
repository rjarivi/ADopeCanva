/// <reference lib="dom" />
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { FileData } from '../../types';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { 
  FileAudio, 
  Download, 
  Zap, 
  ShieldCheck, 
  Sliders, 
  Music, 
  Loader2, 
  CheckCircle2, 
  RefreshCcw, 
  Clock, 
  Volume2, 
  AlertCircle,
  Play,
  Pause,
  Scissors
} from 'lucide-react';
import { getFFmpeg, writeFileToFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SectionLabel } from '../../components/EditorControls';

interface FormatOption {
  format: string;
  ext: string;
  mime: string;
  hasBitrate: boolean;
  desc: string;
}

const FORMAT_OPTIONS: FormatOption[] = [
  { format: 'MP3', ext: 'mp3', mime: 'audio/mpeg', hasBitrate: true, desc: 'Universal audio, high compatibility' },
  { format: 'WAV', ext: 'wav', mime: 'audio/wav', hasBitrate: false, desc: 'Uncompressed, studio quality' },
  { format: 'AAC', ext: 'aac', mime: 'audio/aac', hasBitrate: true, desc: 'High efficiency, Apple & mobile optimized' },
  { format: 'M4A', ext: 'm4a', mime: 'audio/mp4', hasBitrate: true, desc: 'Modern AAC container' },
  { format: 'FLAC', ext: 'flac', mime: 'audio/flac', hasBitrate: false, desc: 'Lossless compression' },
  { format: 'OGG', ext: 'ogg', mime: 'audio/ogg', hasBitrate: true, desc: 'Open format, web & game ready' },
];

const BITRATES = [
  { label: '320 kbps', value: '320k', badge: 'Ultra' },
  { label: '192 kbps', value: '192k', badge: 'Standard' },
  { label: '128 kbps', value: '128k', badge: 'Voice' },
  { label: '96 kbps', value: '96k', badge: 'Compact' }
];

export const AudioExtractor: React.FC = () => {
  const { file, select, clear } = useToolFile();
  // Memoized video src: FileUploader usually provides previewUrl, but when
  // it doesn't, creating the URL inline in render would leak one per render.
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  useEffect(() => {
    if (file?.previewUrl) { setVideoSrc(file.previewUrl); return; }
    if (!file) { setVideoSrc(null); return; }
    const url = URL.createObjectURL(file.file);
    setVideoSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [selectedFormat, setSelectedFormat] = useState<string>('MP3');
  const [selectedBitrate, setSelectedBitrate] = useState<string>('192k');
  const [channels, setChannels] = useState<'stereo' | 'mono'>('stereo');
  
  // Trimming
  const [isTrimMode, setIsTrimMode] = useState<boolean>(false);
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);

  // Processing state
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputSize, setOutputSize] = useState<string>('');
  const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const ffmpegRef = useRef<FFmpeg | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);

  // Initialize FFmpeg WASM
  useEffect(() => {
    let mounted = true;
    getFFmpeg()
      .then(ff => {
        if (mounted) {
          ffmpegRef.current = ff;
          setEngineStatus('ready');
        }
      })
      .catch(err => {
        if (mounted) {
          console.error('Failed to load FFmpeg engine for Audio Extractor:', err);
          setErrorMessage(err instanceof Error ? err.message : 'Failed to initialize audio engine');
          setEngineStatus('error');
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Cleanup object URLs on unmount or file reset
  useEffect(() => {
    return () => {
      if (outputUrl) {
        URL.revokeObjectURL(outputUrl);
      }
    };
  }, [outputUrl]);

  const handleVideoLoadedMetadata = () => {
    if (videoRef.current) {
      const dur = videoRef.current.duration;
      setVideoDuration(dur);
      setEndTime(Math.floor(dur));
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleExtract = async () => {
    if (!file || !ffmpegRef.current) return;

    setIsProcessing(true);
    setProgress(0);
    setStatusMessage('Preparing video for audio extraction...');
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }

    const ffmpeg = ffmpegRef.current;
    const ext = file.file.name.split('.').pop()?.toLowerCase() || 'mp4';
    const inputName = `input_${Date.now()}.${ext}`;
    const targetConfig = FORMAT_OPTIONS.find(f => f.format === selectedFormat) || FORMAT_OPTIONS[0];
    const outputName = `output_${Date.now()}.${targetConfig.ext}`;

    const onProgress = ({ progress: prog }: { progress: number }) => {
      setProgress(Math.min(99, Math.max(0, Math.round(prog * 100))));
      setStatusMessage('Extracting audio track...');
    };

    try {
      ffmpeg.on('progress', onProgress);

      setStatusMessage('Reading input video...');
      await writeFileToFFmpeg(ffmpeg, inputName, file.file);

      const threads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? Math.min(navigator.hardwareConcurrency, 4).toString()
        : '2';

      const args: string[] = ['-y'];

      // Seek / trim if trim mode is enabled
      if (isTrimMode && (startTime > 0 || (endTime > 0 && endTime < videoDuration))) {
        args.push('-ss', startTime.toString());
        if (endTime > startTime) {
          args.push('-to', endTime.toString());
        }
      }

      args.push('-i', inputName, '-threads', threads);

      // Strip video stream completely
      args.push('-vn');

      // Audio Channel configuration
      if (channels === 'mono') {
        args.push('-ac', '1');
      } else {
        args.push('-ac', '2');
      }

      // Format & Codec mapping
      switch (targetConfig.format) {
        case 'MP3':
          args.push('-c:a', 'libmp3lame', '-b:a', selectedBitrate);
          break;
        case 'AAC':
          args.push('-c:a', 'aac', '-b:a', selectedBitrate);
          break;
        case 'M4A':
          args.push('-c:a', 'aac', '-b:a', selectedBitrate);
          break;
        case 'OGG':
          args.push('-c:a', 'libvorbis', '-b:a', selectedBitrate);
          break;
        case 'FLAC':
          args.push('-c:a', 'flac');
          break;
        case 'WAV':
          args.push('-c:a', 'pcm_s16le');
          break;
      }

      args.push(outputName);

      setStatusMessage('Converting audio format...');
      const exitCode = await ffmpeg.exec(args);

      if (exitCode !== 0) {
        throw new Error(`FFmpeg exited with error code ${exitCode}`);
      }

      setStatusMessage('Finalizing audio file...');
      const data = await ffmpeg.readFile(outputName);
      const audioBlob = new Blob([data as any], { type: targetConfig.mime });
      const url = URL.createObjectURL(audioBlob);

      // Calculate human readable size
      const bytes = audioBlob.size;
      const sizeStr = bytes > 1024 * 1024 
        ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
        : `${(bytes / 1024).toFixed(1)} KB`;

      setOutputUrl(url);
      setOutputSize(sizeStr);
      setProgress(100);
      setStatusMessage('Audio extracted successfully!');

      // Virtual file cleanup
      try {
        await ffmpeg.deleteFile(inputName);
        await ffmpeg.deleteFile(outputName);
      } catch (cleanErr) {
        console.warn('Could not clean up temporary FFmpeg virtual files:', cleanErr);
      }
    } catch (err) {
      console.error('Audio extraction error:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Audio extraction failed');
    } finally {
      ffmpeg.off('progress', onProgress);
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!outputUrl || !file) return;
    const baseName = file.file.name.replace(/\.[^/.]+$/, '');
    const targetConfig = FORMAT_OPTIONS.find(f => f.format === selectedFormat) || FORMAT_OPTIONS[0];
    const link = document.createElement('a');
    link.href = outputUrl;
    link.download = `${baseName}_audio.${targetConfig.ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileSelect = (f: FileData | FileData[]) => {
    const selected = Array.isArray(f) ? f[0] : f;
    if (!selected) return;
    select(selected);
  };

  const handleReset = () => {
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
    }
    clear();
    setOutputUrl(null);
    setOutputSize('');
    setProgress(0);
    setStatusMessage('');
    setIsTrimMode(false);
    setStartTime(0);
    setEndTime(0);
    setVideoDuration(0);
    setIsPlayingAudio(false);
  };

  const togglePlayAudio = () => {
    if (!audioPreviewRef.current) return;
    if (isPlayingAudio) {
      audioPreviewRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioPreviewRef.current.play();
      setIsPlayingAudio(true);
    }
  };

  // Engine loading state
  if (engineStatus === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-4 animate-fade-in text-center min-h-[400px]">
        <div className="relative">
          <div className="w-12 h-12 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
          <FileAudio className="absolute inset-0 m-auto text-indigo-400" size={20} />
        </div>
        <h3 className="text-xl font-bold text-white font-unbounded">Loading Audio Engine</h3>
        <p className="text-sm text-zinc-400 max-w-sm">
          Preparing high-speed on-device audio processor. No files leave your browser.
        </p>
      </div>
    );
  }

  // Engine error state
  if (engineStatus === 'error') {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-4 animate-fade-in text-center min-h-[400px]">
        <AlertCircle size={36} className="text-red-500" />
        <h3 className="text-xl font-bold text-white font-unbounded">Engine Failed</h3>
        <p className="text-zinc-400 text-sm max-w-md">
          Unable to initialize WebAssembly audio engine. Please verify WebAssembly is supported in your browser.
        </p>
        {errorMessage && (
          <div className="p-3 bg-red-950/40 border border-red-800/40 rounded-xl text-red-300 text-xs font-mono max-w-lg">
            {errorMessage}
          </div>
        )}
        <Button onClick={() => window.location.reload()} variant="secondary">Reload</Button>
      </div>
    );
  }

  // Upload state (per AGENTS.md specs)
  if (!file) {
    return (
      <ToolShell
        icon={FileAudio}
        title="Audio Extractor"
        description="Extract crystal-clear sound, music, and voice tracks from any video file in seconds."
        features={[
          { icon: Zap, label: 'Instant Extraction', desc: 'No Cloud Uploads' },
          { icon: ShieldCheck, label: '100% Private', desc: 'Processed In-Browser' },
          { icon: Sliders, label: 'Studio Fidelity', desc: 'Up to 320kbps MP3' },
          { icon: Music, label: 'All Formats', desc: 'MP3, WAV, AAC, FLAC' },
        ]}
        file={file}
        accept="video/*,.mp4,.mov,.mkv,.webm,.avi,.flv,.wmv"
        uploadLabel="Drop Video File Here"
        uploadDescription="Supports MP4, MOV, MKV, WebM, AVI, and other major video formats"
        onFileSelect={handleFileSelect}
      >
        <></>
      </ToolShell>
    );
  }

  // Active Editor View
  const targetConfig = FORMAT_OPTIONS.find(f => f.format === selectedFormat) || FORMAT_OPTIONS[0];

  return (
    <ToolWorkspace maxWidth="max-w-6xl">
      {/* Left Stage: Video Preview & Extracted Audio Result */}
      <ToolStage side="left" className="flex-col items-stretch justify-start p-4 md:p-6 overflow-y-auto custom-scrollbar gap-4">
        <div className="bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-300 flex items-center justify-between gap-2">
            <span className="truncate">{file.file.name}</span>
            <span className="text-indigo-400 font-mono tabular-nums text-[11px] shrink-0">{file.size}</span>
          </div>

          <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/10 flex items-center justify-center">
            <video
              ref={videoRef}
              src={videoSrc ?? undefined}
              controls
              className="w-full h-full object-contain"
              onLoadedMetadata={handleVideoLoadedMetadata}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400 pt-0.5">
            <div className="flex items-center gap-1.5 tabular-nums">
              <Clock size={13} className="text-zinc-400" aria-hidden="true" />
              <span>Duration: {videoDuration > 0 ? formatSeconds(videoDuration) : '--:--'}</span>
            </div>
            <span className="uppercase text-[11px] tracking-wider px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 font-mono">
              {file.file.type.split('/')[1] || 'Video'}
            </span>
          </div>
        </div>

        {/* Processing Progress Bar */}
        {isProcessing && (
          <div className="bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-4 space-y-2 animate-fade-in">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>{statusMessage}</span>
              <span className="font-mono tabular-nums text-indigo-400">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden border border-white/[0.08]">
              <div
                className="h-full bg-indigo-500 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Results Card */}
        {outputUrl && (
          <div className="bg-zinc-900/80 border border-indigo-500/35 rounded-2xl p-5 space-y-4 animate-slide-up shadow-[0_8px_32px_rgba(79,70,229,0.15)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-400">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider">Audio Extracted</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-indigo-300 px-2.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30">
                {outputSize}
              </span>
            </div>

            {/* Native Audio Preview */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-white/10 flex items-center gap-3">
              <button
                type="button"
                aria-label={isPlayingAudio ? 'Pause extracted audio' : 'Play extracted audio'}
                onClick={togglePlayAudio}
                className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center transition-colors shadow-[0_0_15px_rgba(79,70,229,0.35)] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
              >
                {isPlayingAudio ? <Pause size={18} aria-hidden="true" /> : <Play size={18} className="ml-0.5" aria-hidden="true" />}
              </button>

              <audio
                ref={audioPreviewRef}
                src={outputUrl}
                onEnded={() => setIsPlayingAudio(false)}
                className="w-full h-9"
                controls
              />
            </div>

            <Button
              type="button"
              onClick={handleDownload}
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white border-none shadow-lg shadow-emerald-600/25"
            >
              <Download size={16} aria-hidden="true" />
              Download {selectedFormat} Audio
            </Button>
          </div>
        )}
      </ToolStage>

      {/* Right Sidebar: Extraction Settings */}
      <ToolSidebar side="right" className="lg:w-96">
        <ToolSidebarHeader
          icon={FileAudio}
          title="Audio Extractor"
          onReset={handleReset}
          resetTitle="New File"
        />

        <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 space-y-5 custom-scrollbar">
          {/* Format Selection */}
          <section className="space-y-2">
            <SectionLabel className="mb-0">Target Audio Format</SectionLabel>
            <Select<string>
              size="md"
              value={selectedFormat}
              onChange={setSelectedFormat}
              options={FORMAT_OPTIONS.map((fmt) => ({
                value: fmt.format,
                label: fmt.format,
                description: fmt.desc,
              }))}
            />
            <p className="text-[11px] text-zinc-400">{targetConfig.desc}</p>
          </section>

          {/* Bitrate Selector (if format supports bitrate) */}
          {targetConfig.hasBitrate && (
            <section className="space-y-2">
              <SectionLabel className="mb-0">Audio Quality &amp; Bitrate</SectionLabel>
              <SegmentedControl<string>
                ariaLabel="Audio Bitrate"
                value={selectedBitrate}
                onChange={setSelectedBitrate}
                className="w-full grid grid-cols-4"
                options={BITRATES.map((br) => ({
                  id: br.value,
                  label: br.value.replace('k', ' kbps'),
                  title: `${br.label} (${br.badge})`,
                }))}
              />
            </section>
          )}

          {/* Channel Options */}
          <section className="space-y-2">
            <SectionLabel className="mb-0">Audio Channels</SectionLabel>
            <SegmentedControl<'stereo' | 'mono'>
              ariaLabel="Audio Channels"
              value={channels}
              onChange={setChannels}
              className="w-full grid grid-cols-2"
              options={[
                { id: 'stereo', label: 'Stereo (2 ch)' },
                { id: 'mono', label: 'Mono (1 ch)' },
              ]}
            />
            <p className="text-[11px] text-zinc-400">
              {channels === 'stereo'
                ? 'Standard music & immersive dual-channel audio.'
                : 'Optimized for speech, podcasts & smaller files.'}
            </p>
          </section>

          {/* Quick Trimming Section */}
          <section className="bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scissors size={14} className="text-indigo-400" aria-hidden="true" />
                <span className="text-xs font-semibold text-zinc-200">Extract Segment</span>
              </div>
              <Toggle
                enabled={isTrimMode}
                onChange={setIsTrimMode}
              />
            </div>

            {isTrimMode ? (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="extract-start-time" className="text-[11px] text-zinc-400 font-medium">Start (s)</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) setStartTime(Math.floor(videoRef.current.currentTime));
                      }}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    >
                      Use Current
                    </button>
                  </div>
                  <input
                    id="extract-start-time"
                    type="number"
                    min={0}
                    max={endTime || videoDuration}
                    value={startTime}
                    onChange={(e) => setStartTime(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                  <p className="text-[11px] text-zinc-400 font-mono tabular-nums">{formatSeconds(startTime)}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="extract-end-time" className="text-[11px] text-zinc-400 font-medium">End (s)</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) setEndTime(Math.floor(videoRef.current.currentTime));
                      }}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                    >
                      Use Current
                    </button>
                  </div>
                  <input
                    id="extract-end-time"
                    type="number"
                    min={startTime}
                    max={Math.floor(videoDuration) || 9999}
                    value={endTime}
                    onChange={(e) => setEndTime(Math.max(startTime, parseInt(e.target.value) || 0))}
                    className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                  />
                  <p className="text-[11px] text-zinc-400 font-mono tabular-nums">{formatSeconds(endTime)}</p>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Extracts the complete audio track from start to finish. Enable above to extract a specific segment.
              </p>
            )}
          </section>
        </div>

        {/* Sticky Extraction CTA */}
        <div className="p-4 border-t border-white/[0.08] bg-zinc-950 shrink-0">
          <Button
            type="button"
            onClick={handleExtract}
            disabled={isProcessing}
            isLoading={isProcessing}
            className="w-full h-12"
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-2 tabular-nums">
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                Extracting Audio… {progress}%
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Volume2 size={16} aria-hidden="true" />
                Extract to {selectedFormat}
              </span>
            )}
          </Button>
        </div>
      </ToolSidebar>
    </ToolWorkspace>
  );
};
