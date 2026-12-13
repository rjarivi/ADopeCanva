import { getFFmpeg, writeFileToFFmpeg } from './ffmpeg';
import type {
    AudioMixNodeData,
    ConvertNodeData,
    ConvertResolution,
    MediaArtifact,
    SocketType,
    VideoTrimNodeData,
} from '../types/pipeline';

/**
 * Deterministic FNV-1a hash over arbitrary serializable parts.
 * Used for the hash-based node cache so unchanged upstream configs
 * reuse cached Blobs without re-running FFmpeg.
 */
export function computeHash(parts: unknown[]): string {
    const str = JSON.stringify(parts);
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}

export function formatBytes(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatTimecode(sec: number): string {
    if (!Number.isFinite(sec) || sec < 0) return '0:00.0';
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const secs = Math.floor(rem);
    const tenths = Math.floor((rem - secs) * 10);
    return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export function detectSocketType(file: File): SocketType {
    const type = file.type.toLowerCase();
    const name = file.name.toLowerCase();
    if (type.startsWith('audio/') || /\.(mp3|wav|ogg|aac|flac|m4a)$/.test(name)) return 'audio';
    if (type.startsWith('image/') || /\.(png|jpg|jpeg|webp|gif|bmp)$/.test(name)) return 'image';
    return 'video';
}

export async function probeMediaFile(file: File): Promise<MediaArtifact> {
    const mediaType = detectSocketType(file);
    const url = URL.createObjectURL(file);
    const hash = computeHash([file.name, file.size, file.lastModified, file.type]);

    let duration: number | undefined;
    let width: number | undefined;
    let height: number | undefined;

    try {
        if (mediaType === 'video') {
            await new Promise<void>((resolve) => {
                const video = document.createElement('video');
                video.preload = 'metadata';
                video.muted = true;
                video.onloadedmetadata = () => {
                    duration = Number.isFinite(video.duration) ? video.duration : undefined;
                    width = video.videoWidth || undefined;
                    height = video.videoHeight || undefined;
                    resolve();
                };
                video.onerror = () => resolve();
                video.src = url;
            });
        } else if (mediaType === 'audio') {
            await new Promise<void>((resolve) => {
                const audio = document.createElement('audio');
                audio.preload = 'metadata';
                audio.onloadedmetadata = () => {
                    duration = Number.isFinite(audio.duration) ? audio.duration : undefined;
                    resolve();
                };
                audio.onerror = () => resolve();
                audio.src = url;
            });
        } else if (mediaType === 'image') {
            await new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => {
                    width = img.naturalWidth || undefined;
                    height = img.naturalHeight || undefined;
                    resolve();
                };
                img.onerror = () => resolve();
                img.src = url;
            });
        }
    } catch {
        // Metadata probe is best-effort; fallback gracefully
    }

    return {
        blob: file,
        url,
        mimeType: file.type || (mediaType === 'video' ? 'video/mp4' : mediaType === 'audio' ? 'audio/mpeg' : 'image/png'),
        fileName: file.name,
        size: file.size,
        mediaType,
        duration,
        width,
        height,
        hash,
    };
}

function getExtFromName(name: string, fallback: string): string {
    const m = name.match(/\.([a-zA-Z0-9]+)$/);
    return m ? m[1].toLowerCase() : fallback;
}

function stripExt(name: string): string {
    return name.replace(/\.[^/.]+$/, '');
}

async function runFFmpegWithProgress(
    args: string[],
    onProgress: (pct: number) => void
): Promise<void> {
    onProgress(2);
    const ffmpeg = await getFFmpeg();
    const logs: string[] = [];
    const onLog = ({ message }: { message: string }) => {
        if (message) {
            logs.push(message);
            if (logs.length > 20) logs.shift();
        }
    };
    const handler = ({ progress }: { progress: number }) => {
        if (Number.isFinite(progress)) {
            onProgress(Math.max(5, Math.min(99, Math.round(progress * 100))));
        }
    };
    ffmpeg.on('log', onLog);
    ffmpeg.on('progress', handler);
    try {
        onProgress(5);
        const exitCode = await ffmpeg.exec(args);
        if (exitCode !== 0) {
            const tail = logs.slice(-3).join(' | ');
            throw new Error(`FFmpeg failed (code ${exitCode})${tail ? `: ${tail}` : ''}`);
        }
        onProgress(100);
    } finally {
        ffmpeg.off('log', onLog);
        ffmpeg.off('progress', handler);
    }
}

async function safeDelete(files: string[]) {
    try {
        const ffmpeg = await getFFmpeg();
        for (const f of files) {
            try {
                await ffmpeg.deleteFile(f);
            } catch {
                // ignore missing temp file
            }
        }
    } catch {
        // ignore
    }
}

export async function executeVideoTrim(
    input: MediaArtifact,
    config: VideoTrimNodeData,
    onProgress: (pct: number) => void
): Promise<MediaArtifact> {
    if (input.mediaType !== 'video') {
        throw new Error(`Expected a video stream, received ${input.mediaType}`);
    }
    const ffmpeg = await getFFmpeg();
    const uid = Math.random().toString(36).slice(2, 8);
    const inExt = getExtFromName(input.fileName, 'mp4');
    const inName = `trim_in_${uid}.${inExt}`;
    const outName = `trim_out_${uid}.mp4`;

    const start = Math.max(0, config.startTime);
    const end = Math.max(start + 0.1, config.endTime || input.duration || start + 1);
    const trimDuration = Math.max(0.1, end - start);

    try {
        await writeFileToFFmpeg(ffmpeg, inName, input.blob);
        try {
            await runFFmpegWithProgress(
                [
                    '-y',
                    '-ss', start.toFixed(3),
                    '-i', inName,
                    '-t', trimDuration.toFixed(3),
                    '-c:v', 'libx264',
                    '-preset', 'ultrafast',
                    '-crf', '22',
                    '-pix_fmt', 'yuv420p',
                    '-c:a', 'aac',
                    '-movflags', '+faststart',
                    outName,
                ],
                onProgress
            );
        } catch {
            // Fallback to mpeg4 if libx264 is unavailable or fails on input codec
            await runFFmpegWithProgress(
                [
                    '-y',
                    '-ss', start.toFixed(3),
                    '-i', inName,
                    '-t', trimDuration.toFixed(3),
                    '-c:v', 'mpeg4',
                    '-b:v', '2M',
                    '-c:a', 'aac',
                    outName,
                ],
                onProgress
            );
        }

        const data = await ffmpeg.readFile(outName);
        const blob = new Blob([data as BlobPart], { type: 'video/mp4' });
        if (blob.size === 0) {
            throw new Error('FFmpeg produced an empty video file');
        }
        const url = URL.createObjectURL(blob);
        const hash = computeHash(['trim', input.hash, start, end]);

        return {
            blob,
            url,
            mimeType: 'video/mp4',
            fileName: `${stripExt(input.fileName)}_trimmed.mp4`,
            size: blob.size,
            mediaType: 'video',
            duration: trimDuration,
            width: input.width,
            height: input.height,
            hash,
        };
    } finally {
        await safeDelete([inName, outName]);
    }
}

export async function executeAudioMix(
    videoInput: MediaArtifact,
    audioInput: MediaArtifact | undefined,
    config: AudioMixNodeData,
    onProgress: (pct: number) => void
): Promise<MediaArtifact> {
    if (videoInput.mediaType !== 'video') {
        throw new Error(`Expected a video stream, received ${videoInput.mediaType}`);
    }
    if (audioInput && audioInput.mediaType !== 'audio') {
        throw new Error(`Expected an audio track, received ${audioInput.mediaType}`);
    }
    const ffmpeg = await getFFmpeg();
    const uid = Math.random().toString(36).slice(2, 8);
    const vExt = getExtFromName(videoInput.fileName, 'mp4');
    const vIn = `mix_v_${uid}.${vExt}`;
    const outName = `mix_out_${uid}.mp4`;
    const tempFiles = [vIn, outName];

    try {
        await writeFileToFFmpeg(ffmpeg, vIn, videoInput.blob);

        if (!audioInput) {
            // Single video input: mute or adjust original audio volume
            if (config.muteOriginal || config.originalVolume === 0) {
                await runFFmpegWithProgress(
                    ['-y', '-i', vIn, '-c:v', 'copy', '-an', '-movflags', '+faststart', outName],
                    onProgress
                );
            } else {
                const vol = (config.originalVolume / 100).toFixed(2);
                await runFFmpegWithProgress(
                    ['-y', '-i', vIn, '-c:v', 'copy', '-af', `volume=${vol}`, '-c:a', 'aac', '-movflags', '+faststart', outName],
                    onProgress
                );
            }
        } else {
            const aExt = getExtFromName(audioInput.fileName, 'mp3');
            const aIn = `mix_a_${uid}.${aExt}`;
            tempFiles.push(aIn);
            await writeFileToFFmpeg(ffmpeg, aIn, audioInput.blob);

            const musicVol = (config.musicVolume / 100).toFixed(2);
            const origVol = (config.originalVolume / 100).toFixed(2);
            const dur = videoInput.duration || 0;

            const audioInputArgs = config.loopMusic ? ['-stream_loop', '-1', '-i', aIn] : ['-i', aIn];
            const fadeFilter = config.fadeOut && dur > 2
                ? `,afade=t=out:st=${Math.max(0, dur - 1.5).toFixed(2)}:d=1.5`
                : '';

            let filterComplex: string;
            if (config.muteOriginal || config.originalVolume === 0) {
                filterComplex = `[1:a]volume=${musicVol}${fadeFilter}[aout]`;
            } else {
                filterComplex = `[0:a]volume=${origVol}[a0];[1:a]volume=${musicVol}${fadeFilter}[a1];[a0][a1]amix=inputs=2:duration=first:dropout_transition=2[aout]`;
            }

            try {
                await runFFmpegWithProgress(
                    [
                        '-y',
                        '-i', vIn,
                        ...audioInputArgs,
                        '-filter_complex', filterComplex,
                        '-map', '0:v:0',
                        '-map', '[aout]',
                        '-c:v', 'copy',
                        '-c:a', 'aac',
                        '-shortest',
                        '-movflags', '+faststart',
                        outName,
                    ],
                    onProgress
                );
            } catch {
                // Fallback if source video has no audio stream [0:a]
                const fallbackFilter = `[1:a]volume=${musicVol}${fadeFilter}[aout]`;
                await runFFmpegWithProgress(
                    [
                        '-y',
                        '-i', vIn,
                        ...audioInputArgs,
                        '-filter_complex', fallbackFilter,
                        '-map', '0:v:0',
                        '-map', '[aout]',
                        '-c:v', 'copy',
                        '-c:a', 'aac',
                        '-shortest',
                        '-movflags', '+faststart',
                        outName,
                    ],
                    onProgress
                );
            }
        }

        const data = await ffmpeg.readFile(outName);
        const blob = new Blob([data as BlobPart], { type: 'video/mp4' });
        if (blob.size === 0) {
            throw new Error('FFmpeg produced an empty merged video');
        }
        const url = URL.createObjectURL(blob);
        const hash = computeHash([
            'audioMix',
            videoInput.hash,
            audioInput?.hash ?? 'none',
            config.muteOriginal,
            config.originalVolume,
            config.musicVolume,
            config.loopMusic,
            config.fadeOut,
        ]);

        return {
            blob,
            url,
            mimeType: 'video/mp4',
            fileName: `${stripExt(videoInput.fileName)}_mixed.mp4`,
            size: blob.size,
            mediaType: 'video',
            duration: videoInput.duration,
            width: videoInput.width,
            height: videoInput.height,
            hash,
        };
    } finally {
        await safeDelete(tempFiles);
    }
}

function getScaleFilter(resolution: ConvertResolution): string | null {
    switch (resolution) {
        case '1080p': return 'scale=-2:1080';
        case '720p': return 'scale=-2:720';
        case '480p': return 'scale=-2:480';
        default: return null;
    }
}

export async function executeConvert(
    input: MediaArtifact,
    config: ConvertNodeData,
    onProgress: (pct: number) => void
): Promise<MediaArtifact> {
    const hash = computeHash([
        'convert',
        input.hash,
        config.targetFormat,
        config.resolution,
        config.quality,
    ]);

    // Fast Canvas path for Image -> WebP
    if (input.mediaType === 'image' && config.targetFormat === 'webp') {
        onProgress(20);
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Failed to load image for conversion'));
            el.src = input.url;
        });

        let targetW = img.naturalWidth;
        let targetH = img.naturalHeight;
        const maxH = config.resolution === '1080p' ? 1080 : config.resolution === '720p' ? 720 : config.resolution === '480p' ? 480 : 0;
        if (maxH > 0 && targetH > maxH) {
            targetW = Math.round((targetW * maxH) / targetH);
            targetH = maxH;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (b) => (b ? resolve(b) : reject(new Error('WebP encoding failed'))),
                'image/webp',
                Math.max(0.1, Math.min(1, config.quality / 100))
            );
        });
        onProgress(100);
        return {
            blob,
            url: URL.createObjectURL(blob),
            mimeType: 'image/webp',
            fileName: `${stripExt(input.fileName)}.webp`,
            size: blob.size,
            mediaType: 'image',
            width: targetW,
            height: targetH,
            hash,
        };
    }

    const ffmpeg = await getFFmpeg();
    const uid = Math.random().toString(36).slice(2, 8);
    const inExt = getExtFromName(input.fileName, input.mediaType === 'image' ? 'png' : 'mp4');
    const inName = `conv_in_${uid}.${inExt}`;
    const outExt = config.targetFormat;
    const outName = `conv_out_${uid}.${outExt}`;

    const scale = getScaleFilter(config.resolution);
    // Map quality (1..100) to CRF (38..16)
    const crf = Math.round(38 - (config.quality / 100) * 22);

    try {
        await writeFileToFFmpeg(ffmpeg, inName, input.blob);

        let args: string[] = [];
        let mimeType = 'video/mp4';
        let outMediaType: SocketType = 'video';

        if (config.targetFormat === 'mp4') {
            mimeType = 'video/mp4';
            outMediaType = 'video';
            args = ['-y'];
            if (input.mediaType === 'image') {
                args.push('-loop', '1', '-t', '3');
            }
            args.push('-i', inName);
            if (scale) args.push('-vf', `${scale},format=yuv420p`);
            else args.push('-pix_fmt', 'yuv420p');
            args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-c:a', 'aac', '-movflags', '+faststart', outName);
        } else if (config.targetFormat === 'webm') {
            mimeType = 'video/webm';
            outMediaType = 'video';
            args = ['-y', '-i', inName];
            if (scale) args.push('-vf', scale);
            args.push('-c:v', 'libvpx', '-crf', String(crf), '-b:v', '1M', '-c:a', 'libvorbis', outName);
        } else if (config.targetFormat === 'gif') {
            mimeType = 'image/gif';
            outMediaType = 'image';
            const gifScale = scale ? `${scale}:flags=lanczos` : 'scale=iw:ih:flags=lanczos';
            args = [
                '-y', '-i', inName,
                '-vf', `fps=12,${gifScale},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
                outName,
            ];
        } else if (config.targetFormat === 'mp3') {
            mimeType = 'audio/mpeg';
            outMediaType = 'audio';
            const qScale = Math.max(0, Math.min(9, Math.round(9 - (config.quality / 100) * 9)));
            args = ['-y', '-i', inName, '-vn', '-c:a', 'libmp3lame', '-q:a', String(qScale), outName];
        } else if (config.targetFormat === 'webp') {
            mimeType = 'image/webp';
            outMediaType = 'image';
            args = ['-y', '-i', inName];
            if (scale) args.push('-vf', scale);
            args.push('-vcodec', 'libwebp', '-lossless', '0', '-q:v', String(config.quality), '-loop', '0', outName);
        }

        await runFFmpegWithProgress(args, onProgress);
        const data = await ffmpeg.readFile(outName);
        const blob = new Blob([data as BlobPart], { type: mimeType });
        if (blob.size === 0) {
            throw new Error(`FFmpeg produced an empty ${outExt.toUpperCase()} file`);
        }
        const url = URL.createObjectURL(blob);

        return {
            blob,
            url,
            mimeType,
            fileName: `${stripExt(input.fileName)}.${outExt}`,
            size: blob.size,
            mediaType: outMediaType,
            duration: outMediaType === 'image' ? undefined : input.duration,
            hash,
        };
    } finally {
        await safeDelete([inName, outName]);
    }
}
