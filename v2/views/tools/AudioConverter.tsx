/// <reference lib="dom" />
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { FileData } from '../../types';
import { Music, Mic2, Download, CheckCircle, RefreshCcw, Settings2, AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { SectionLabel } from '../../components/EditorControls';
import { getFFmpeg, writeFileToFFmpeg, readFileFromFFmpeg } from '../../utils/ffmpeg';
import { FFmpeg } from '@ffmpeg/ffmpeg';

import { Toggle } from '../../components/ui/Toggle';
import { useObjectUrlState } from '../../hooks/useObjectUrl';

const AUDIO_FORMATS = ['MP3', 'WAV', 'AAC', 'FLAC', 'M4A', 'OGG'];
const BITRATES = ['128k', '192k', '256k', '320k'];

// Lightweight input-file waveform peaks for the visualizer panel
async function decodePeaks(file: File, sampleCount = 64): Promise<{ peaks: number[]; duration: number }> {
    const ctx = new AudioContext();
    try {
        const buf = await file.arrayBuffer();
        const audio = await ctx.decodeAudioData(buf);
        const ch = audio.getChannelData(0);
        const chunk = Math.max(1, Math.floor(ch.length / sampleCount));
        const peaks: number[] = [];
        let max = 0.001;
        for (let i = 0; i < sampleCount; i++) {
            let peak = 0;
            const end = Math.min(i * chunk + chunk, ch.length);
            for (let j = i * chunk; j < end; j++) {
                const abs = Math.abs(ch[j]);
                if (abs > peak) peak = abs;
            }
            peaks.push(peak);
            if (peak > max) max = peak;
        }
        return { peaks: peaks.map(p => p / max), duration: audio.duration };
    } finally {
        if (ctx.state !== 'closed') await ctx.close();
    }
}

export const AudioConverter: React.FC = () => {
  const { file, select, clear } = useToolFile();
  const [format, setFormat] = useState('MP3');
  const [bitrate, setBitrate] = useState('192k');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [progress, setProgress] = useState(0);
  const [convertedUrl, setConvertedUrl] = useObjectUrlState();
  const [logs, setLogs] = useState<string>('');
  const [engineStatus, setEngineStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [convertError, setConvertError] = useState<string>('');
  const [inputUrl, setInputUrl] = useState<string | null>(null);
  const [normalize, setNormalize] = useState(false);
  const [channelMode, setChannelMode] = useState<'auto' | 'stereo' | 'mono'>('auto');
  const [sampleRate, setSampleRate] = useState<'original' | '44100' | '48000' | '22050'>('original');
  const [peaks, setPeaks] = useState<number[]>([]);
  const [sourceDuration, setSourceDuration] = useState(0);

  const ffmpegRef = useRef<FFmpeg | null>(null);

  // Decode lightweight peaks for the input file
  useEffect(() => {
    if (!file) { setInputUrl(null); setPeaks([]); setSourceDuration(0); return; }
    const url = URL.createObjectURL(file.file);
    setInputUrl(url);
    setPeaks([]);
    setSourceDuration(0);
    let cancelled = false;
    decodePeaks(file.file)
      .then(({ peaks, duration }) => {
        if (cancelled) return;
        setPeaks(peaks);
        setSourceDuration(duration);
      })
      .catch(() => { /* waveform is decorative; conversion still works */ });
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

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

  const handleConvert = async () => {
    if (!file || !ffmpegRef.current) return;
    setIsProcessing(true);
    setProgress(0);
    setIsDone(false);
    setConvertError('');
    setLogs('Starting audio conversion...');

    const ffmpeg = ffmpegRef.current;
    // Handle files with spaces or special chars by using a safe name
    const ext = file.file.name.split('.').pop() || 'mp3';
    const inputName = `input.${ext}`;
    const outputName = `output.${format.toLowerCase()}`;
    setConvertedUrl(null);

    const onProgress = ({ progress }: { progress: number }) => setProgress(Math.round(progress * 100));
    const onLog = ({ message }: { message: string }) => setLogs(prev => prev + '\n' + message);

    try {
      ffmpeg.on('progress', onProgress);
      ffmpeg.on('log', onLog);

      await writeFileToFFmpeg(ffmpeg, inputName, file.file);

      const threads = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? Math.min(navigator.hardwareConcurrency, 4).toString()
        : '2';
      const args = ['-y', '-i', inputName, '-threads', threads];
      const filters: string[] = [];
      if (normalize) filters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
      if (filters.length > 0) args.push('-af', filters.join(','));
      if (channelMode === 'stereo') args.push('-ac', '2');
      else if (channelMode === 'mono') args.push('-ac', '1');
      if (sampleRate !== 'original') args.push('-ar', sampleRate);

      // Audio Codec Logic
      switch (format) {
        case 'MP3':
          args.push('-c:a', 'libmp3lame', '-b:a', bitrate);
          break;
        case 'AAC':
        case 'M4A':
          args.push('-c:a', 'aac', '-b:a', bitrate);
          break;
        case 'OGG':
          args.push('-c:a', 'libvorbis', '-b:a', bitrate);
          break;
        case 'FLAC':
          args.push('-c:a', 'flac');
          break;
        case 'WAV':
          args.push('-c:a', 'pcm_s16le');
          break;
      }

      args.push('-vn'); // strip video/image streams (album art, video sources)
      args.push(outputName);

      setLogs(prev => prev + `\nRunning: ffmpeg ${args.join(' ')} `);
      const ret = await ffmpeg.exec(args);
      if (ret !== 0) {
        throw new Error(`FFmpeg processing failed with code ${ret}. Check logs for details.`);
      }

      const mimeMap: Record<string, string> = {
        'MP3': 'audio/mpeg',
        'WAV': 'audio/wav',
        'AAC': 'audio/aac',
        'FLAC': 'audio/flac',
        'M4A': 'audio/mp4',
        'OGG': 'audio/ogg'
      };

      const url = await readFileFromFFmpeg(ffmpeg, outputName, mimeMap[format]);
      setConvertedUrl(url);

      setIsDone(true);
      setProgress(100);

      // Cleanup
      await ffmpeg.deleteFile(inputName);
      await ffmpeg.deleteFile(outputName);

    } catch (e) {
      console.error(e);
      const msg = (e as Error).message || 'Audio conversion failed';
      setConvertError(msg);
      setLogs(prev => prev + `\nError: ${msg}`);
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
    const nameWithoutExt = file?.file.name.substring(0, file.file.name.lastIndexOf('.')) || 'audio';
    a.download = `${nameWithoutExt}.${format.toLowerCase()}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleFileSelect = (f: FileData | FileData[]) => {
    const selected = Array.isArray(f) ? f[0] : f;
    if (!selected) return;
    select(selected);
  };

  const handleReset = () => {
    clear();
    setIsDone(false);
    setProgress(0);
    setIsProcessing(false);
    setConvertedUrl(null);
    setLogs('');
    setConvertError('');
  };

  if (engineStatus === 'error') {
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-4 animate-fade-in text-center">
        <AlertCircle size={32} className="text-red-500" />
        <h3 className="text-xl font-bold text-white">Engine Failed</h3>
        <p className="text-zinc-400">Failed to load audio engine.</p>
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
      <div className="flex flex-col items-center justify-center p-12 space-y-4 animate-fade-in text-center">
        <Loader2 size={32} className="text-indigo-500 animate-spin" />
        <p className="text-zinc-400">Loading Audio Engine...</p>
      </div>
    );
  }

  if (!file) {
    return (
      <ToolShell
        icon={Music}
        title="Audio Converter"
        description="Convert music and voice recordings to any format."
        features={[
          { icon: Music, label: 'All Formats', desc: 'MP3, WAV, AAC & more' },
          { icon: Mic2, label: 'Extract Audio', desc: 'Convert video to sound' },
          { icon: Settings2, label: 'Quality Control', desc: 'Adjust bitrate & size' },
          { icon: Download, label: 'Fast Process', desc: 'Local in-browser engine' },
        ]}
        file={file}
        accept="audio/*,video/*"
        uploadLabel="Add Audio or Video"
        uploadDescription="Extract audio from video or convert audio files"
        onFileSelect={handleFileSelect}
        error={errorMessage || null}
      >
        <></>
      </ToolShell>
    );
  }

  return (
    <div className="h-full overflow-y-auto no-scrollbar py-2">
    <div className="max-w-4xl mx-auto animate-slide-up">
      <div className="bg-zinc-950 rounded-2xl border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-zinc-900/40 gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 shrink-0">
              <Music size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-base text-zinc-100 truncate">{file.file.name}</h3>
              <p className="text-xs text-zinc-400 tabular-nums">{file.size}{file.type ? ` · ${file.type}` : ''}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleReset} disabled={isProcessing}>
            <RefreshCcw size={14} aria-hidden="true" /> Change File
          </Button>
        </div>

        <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Controls */}
          <div className="space-y-6">
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Settings2 size={16} className="text-indigo-400" aria-hidden="true" /> Output Settings
              </h2>

              <div>
                <SectionLabel>Format</SectionLabel>
                <div className="grid grid-cols-3 gap-2">
                  {AUDIO_FORMATS.map(fmt => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setFormat(fmt)}
                      disabled={isProcessing || isDone}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${format === fmt
                          ? 'bg-indigo-500/15 text-white border-indigo-500/40'
                          : 'bg-zinc-900/60 text-zinc-400 border-white/[0.08] hover:text-white hover:border-white/20'
                        }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>Quality (Bitrate)</SectionLabel>
                <Select
                  value={bitrate}
                  onChange={(val) => setBitrate(val)}
                  disabled={isProcessing || isDone || format === 'WAV' || format === 'FLAC'}
                  options={BITRATES.map(br => ({ value: br, label: br.replace('k', ' kbps') }))}
                />
                {(format === 'WAV' || format === 'FLAC') && <p className="text-xs text-zinc-400 mt-1.5">Bitrate selection is not applicable for lossless formats.</p>}
              </div>

              <div>
                <SectionLabel>Channels &amp; Sample Rate</SectionLabel>
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={channelMode}
                    onChange={(val) => { setChannelMode(val as typeof channelMode); setIsDone(false); setConvertedUrl(null); }}
                    disabled={isProcessing}
                    options={[
                      { value: 'auto', label: 'Original Channels' },
                      { value: 'stereo', label: 'Stereo' },
                      { value: 'mono', label: 'Mono' }
                    ]}
                  />
                  <Select
                    value={sampleRate}
                    onChange={(val) => { setSampleRate(val as typeof sampleRate); setIsDone(false); setConvertedUrl(null); }}
                    disabled={isProcessing}
                    options={[
                      { value: 'original', label: 'Original Rate' },
                      { value: '44100', label: '44100 Hz' },
                      { value: '48000', label: '48000 Hz' },
                      { value: '22050', label: '22050 Hz' }
                    ]}
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-900/50 border border-white/[0.08] flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-300 flex items-center gap-2">
                  <Sparkles size={14} className="text-indigo-400" aria-hidden="true" />
                  Normalize Loudness
                </span>
                <Toggle
                  enabled={normalize}
                  onChange={(v) => { setNormalize(v); setIsDone(false); setConvertedUrl(null); }}
                />
              </div>
            </div>

            {convertError && (
              <div role="alert" className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl text-xs text-red-400 flex items-start gap-2 animate-fade-in">
                <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span className="break-all">{convertError}</span>
              </div>
            )}

            {isProcessing && (
              <div className="h-24 bg-zinc-900/80 rounded-xl p-3 overflow-y-auto text-xs font-mono text-zinc-400 border border-white/[0.08]">
                <pre>{logs}</pre>
              </div>
            )}

            {!isDone ? (
              <Button onClick={handleConvert} isLoading={isProcessing} size="lg" className="w-full h-12" >
                Convert Audio
              </Button>
            ) : (
              <div className="space-y-3 animate-fade-in">
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl text-emerald-300 text-xs flex items-center justify-center gap-2 font-medium">
                  <CheckCircle size={16} aria-hidden="true" /> Conversion Complete
                </div>
                <Button size="lg" className="w-full h-12" onClick={handleDownload}>
                  <Download size={18} aria-hidden="true" /> Download {format}
                </Button>
              </div>
            )}
          </div>

          {/* Visualizer & A/B Preview */}
          <div className="relative aspect-square md:aspect-[4/3] rounded-2xl bg-zinc-900/40 border border-white/[0.08] flex flex-col items-center justify-center p-6 text-center overflow-hidden">
            {/* Real input waveform (static, lightweight) */}
            <div className="absolute inset-x-6 flex items-center justify-center gap-0.5 opacity-20 h-1/2 pointer-events-none">
              {peaks.length > 0 ? peaks.map((p, i) => (
                <div key={i} className="flex-1 bg-indigo-500 rounded-full" style={{ height: `${Math.max(4, p * 100)}%` }} />
              )) : (
                Array.from({ length: 20 }).map((_, i) => (
                  <div key={i} className="w-2 bg-indigo-500 rounded-full" style={{ height: '30%' }} />
                ))
              )}
            </div>

            {isProcessing ? (
              <div className="z-10 w-full max-w-[200px] space-y-4">
                <div className="w-14 h-14 mx-auto border-2 border-indigo-500/25 border-t-indigo-500 rounded-full animate-spin" />
                <div className="space-y-1.5">
                  <p className="text-white font-semibold text-sm">Converting…</p>
                  <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 transition-[width] duration-150 ease-resolve" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              </div>
            ) : isDone ? (
              <div className="z-10 space-y-3.5 animate-slide-up w-full max-w-xs">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/25">
                  <CheckCircle size={24} aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-white">A/B Preview</h3>

                {/* Original preview */}
                {inputUrl && (
                  <div className="text-left space-y-1">
                    <div className="flex items-center justify-between text-xs text-zinc-400 font-medium">
                      <span>Original</span>
                      {sourceDuration > 0 && <span className="font-mono tabular-nums">{sourceDuration.toFixed(1)}s</span>}
                    </div>
                    <audio src={inputUrl} controls className="w-full h-8" />
                  </div>
                )}

                {/* Converted preview */}
                {convertedUrl && (
                  <div className="text-left space-y-1">
                    <span className="text-xs text-indigo-300 font-medium">Converted ({format})</span>
                    <audio src={convertedUrl} controls className="w-full h-8" />
                  </div>
                )}

                <p className="text-xs text-zinc-400 font-mono truncate">
                  {file?.file.name.split('.')[0] || 'audio'}_converted.{format.toLowerCase()}
                </p>
              </div>
            ) : (
              <div className="z-10 space-y-2">
                <Mic2 size={40} className="mx-auto text-zinc-500" aria-hidden="true" />
                <p className="text-sm text-zinc-400 tabular-nums">
                  {sourceDuration > 0 ? `Ready to convert · ${sourceDuration.toFixed(1)}s source` : 'Ready to convert'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </div>
  );
};
