import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight, X, File as FileIcon, FolderInput } from 'lucide-react';
import type { FileData } from '../types';
import { TOOLS } from '../views/Dashboard';
import { usePendingFile } from '../contexts/PendingFileContext';

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getSuggestedToolIds(file: File): { kind: string; ids: string[] } {
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();

    if (type.startsWith('image/svg') || name.endsWith('.svg')) {
        return { kind: 'SVG Vector', ids: ['svg-converter', 'svg-to-code', 'image-converter', 'image-editor'] };
    }
    if (type.startsWith('image/') || /\.(png|jpe?g|webp|avif|gif|ico|bmp|heic)$/i.test(name)) {
        if (name.endsWith('.gif')) {
            return { kind: 'Animated GIF', ids: ['gif-compressor', 'gif-editor', 'gif-to-webp', 'gif-to-apng'] };
        }
        return {
            kind: 'Image',
            ids: ['image-compressor', 'image-editor', 'bg-remover', 'image-converter', 'images-to-pdf', 'image-cropper', 'image-resizer'],
        };
    }
    if (type === 'application/pdf' || name.endsWith('.pdf')) {
        return { kind: 'PDF Document', ids: ['pdf-editor', 'pdf-tools', 'pdf-redact', 'pdf-to-jpg', 'pdf-to-text', 'pdf-watermark'] };
    }
    if (type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(name)) {
        return { kind: 'Video', ids: ['video-frame-extractor', 'local-transcribe', 'video-compressor', 'video-trimmer', 'video-to-gif', 'video-converter', 'audio-extractor'] };
    }
    if (type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(name)) {
        return { kind: 'Audio', ids: ['local-transcribe', 'audio-trimmer', 'audio-converter', 'audio-waveform', 'audio-merger'] };
    }
    if (/\.(csv|tsv)$/i.test(name)) {
        return { kind: 'Tabular Data', ids: ['csv-studio', 'spreadsheet-tools', 'file-to-markdown', 'universal-doc-converter'] };
    }
    if (/\.(xlsx|xls|ods)$/i.test(name)) {
        return { kind: 'Spreadsheet', ids: ['spreadsheet-tools', 'file-to-markdown', 'universal-doc-converter'] };
    }
    if (type === 'application/json' || name.endsWith('.json')) {
        return { kind: 'JSON Data', ids: ['json-formatter', 'code-formatter', 'file-inspector', 'text-compare'] };
    }
    if (name.endsWith('.zip')) {
        return { kind: 'ZIP Archive', ids: ['zip-studio', 'file-inspector'] };
    }
    if (/\.(md|txt|log|html|css|js|ts|tsx|py|sql|ya?ml|xml)$/i.test(name) || type.startsWith('text/')) {
        return { kind: 'Text / Code', ids: ['text-cleaner', 'code-formatter', 'markdown-creator', 'text-to-pdf', 'file-inspector'] };
    }
    return { kind: 'File', ids: ['file-inspector', 'zip-studio', 'universal-converter', 'file-to-markdown'] };
}

export const UniversalDrop: React.FC = () => {
    const navigate = useNavigate();
    const { setPendingFile } = usePendingFile();
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [detected, setDetected] = useState<{ fileData: FileData; kind: string; ids: string[] } | null>(null);

    const processFile = useCallback((file: File) => {
        const previewUrl = URL.createObjectURL(file);
        const fileData: FileData = {
            file,
            previewUrl,
            type: file.type || 'application/octet-stream',
            size: formatBytes(file.size),
        };
        const { kind, ids } = getSuggestedToolIds(file);
        setDetected((prev) => {
            if (prev?.fileData.previewUrl?.startsWith('blob:')) {
                URL.revokeObjectURL(prev.fileData.previewUrl);
            }
            return { fileData, kind, ids };
        });
    }, []);

    useEffect(() => {
        const onPaste = (e: ClipboardEvent) => {
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
            const items = e.clipboardData?.items;
            if (!items) return;
            for (let i = 0; i < items.length; i++) {
                if (items[i].kind === 'file') {
                    const f = items[i].getAsFile();
                    if (f) {
                        e.preventDefault();
                        processFile(f);
                        return;
                    }
                }
            }
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, [processFile]);

    const openWithTool = (toolId: string) => {
        if (!detected) return;
        setPendingFile(detected.fileData);
        setDetected(null);
        navigate(`/${toolId}`);
    };

    const clearDetected = () => {
        if (detected?.fileData.previewUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(detected.fileData.previewUrl);
        }
        setDetected(null);
    };

    const matchedTools = detected
        ? detected.ids
              .map((id) => TOOLS.find((t) => t.id === id && !t.comingSoon))
              .filter((t): t is NonNullable<typeof t> => !!t)
        : [];

    return (
        <div
            onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) processFile(f);
            }}
            className={`relative rounded-2xl border transition-all duration-300 overflow-hidden ${
                dragging
                    ? 'bg-indigo-500/10 border-indigo-500/60 shadow-[0_8px_32px_rgba(79,70,229,0.2)]'
                    : 'bg-zinc-900/70 border-zinc-800/70 hover:border-indigo-500/35'
            }`}
        >
            <input
                ref={inputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) processFile(f);
                    e.target.value = '';
                }}
            />

            {!detected ? (
                <div
                    onClick={() => inputRef.current?.click()}
                    className="flex flex-col md:flex-row items-center justify-between gap-4 px-6 py-5 cursor-pointer group"
                >
                    <div className="flex items-center gap-4 min-w-0">
                        <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 group-hover:scale-105 transition-transform shrink-0">
                            <FolderInput size={22} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white">Drop any file, browse, or Ctrl+V paste</span>
                                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                    0 Server Bytes
                                </span>
                            </div>
                            <p className="text-xs text-zinc-400 mt-0.5 truncate">
                                Instant auto-routing for images, PDFs, video, audio, CSV, JSON, and ZIP archives — runs right in your tab.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            inputRef.current?.click();
                        }}
                        className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-950 hover:bg-white transition-all shadow-md"
                    >
                        <Sparkles size={14} className="text-indigo-600" />
                        <span>Add File</span>
                    </button>
                </div>
            ) : (
                <div className="px-6 py-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 shrink-0">
                                <FileIcon size={18} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold text-white truncate">{detected.fileData.file.name}</span>
                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 shrink-0">
                                        {detected.kind}
                                    </span>
                                    <span className="text-xs text-zinc-500 shrink-0">{detected.fileData.size}</span>
                                </div>
                                <p className="text-xs text-zinc-400">Choose where to open this file:</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={clearDetected}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors shrink-0"
                            aria-label="Clear selected file"
                        >
                            <X size={16} />
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {matchedTools.map((tool, i) => {
                            const Icon = tool.icon;
                            return (
                                <button
                                    key={tool.id}
                                    type="button"
                                    onClick={() => openWithTool(tool.id)}
                                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                                        i === 0
                                            ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500 shadow-lg shadow-indigo-500/20'
                                            : 'bg-zinc-950/70 hover:bg-zinc-800 text-zinc-200 border-zinc-800 hover:border-indigo-500/40'
                                    }`}
                                >
                                    <Icon size={14} />
                                    <span>{tool.title}</span>
                                    <ArrowRight size={12} className="opacity-70" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};
