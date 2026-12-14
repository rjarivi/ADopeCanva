import React, { useState, useEffect } from 'react';
import JSZip from 'jszip';
import { FileArchive, Zap, ShieldCheck, FolderOpen, Download, RotateCcw, Plus, File as FileIcon, Layers } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

interface ZipEntryItem {
    name: string;
    dir: boolean;
    size: number;
    entry: JSZip.JSZipObject;
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ZipStudio() {
    const { files, select, clear } = useToolFile({ multiple: true });
    const [mode, setMode] = useState<'extract' | 'create'>('create');
    const [entries, setEntries] = useState<ZipEntryItem[]>([]);
    const [archiveName, setArchiveName] = useState('archive.zip');
    const [compressionLevel, setCompressionLevel] = useState(6);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (files.length === 0) {
            setEntries([]);
            setError(null);
            return;
        }
        if (files.length === 1 && files[0].file.name.toLowerCase().endsWith('.zip')) {
            setMode('extract');
            setBusy(true);
            setError(null);
            JSZip.loadAsync(files[0].file)
                .then((zip) => {
                    const list: ZipEntryItem[] = [];
                    zip.forEach((relativePath, entry) => {
                        const meta = (entry as unknown as { _data?: { uncompressedSize?: number } })._data;
                        list.push({
                            name: relativePath,
                            dir: entry.dir,
                            size: meta?.uncompressedSize ?? 0,
                            entry,
                        });
                    });
                    setEntries(list);
                })
                .catch(() => setError('Could not read ZIP archive. It may be corrupted or encrypted.'))
                .finally(() => setBusy(false));
        } else {
            setMode('create');
            setError(null);
        }
    }, [files]);

    const downloadEntry = async (item: ZipEntryItem) => {
        const blob = await item.entry.async('blob');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.name.split('/').pop() || 'file';
        a.click();
        URL.revokeObjectURL(url);
    };

    const createAndDownloadZip = async () => {
        if (files.length === 0) return;
        setBusy(true);
        try {
            const zip = new JSZip();
            for (const f of files) {
                zip.file(f.file.name, f.file);
            }
            const blob = await zip.generateAsync({
                type: 'blob',
                compression: compressionLevel > 0 ? 'DEFLATE' : 'STORE',
                compressionOptions: { level: compressionLevel },
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`;
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setBusy(false);
        }
    };

    const addMoreFiles = (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        const added = Array.from(fileList).map((f) => ({
            file: f,
            previewUrl: '',
            type: f.type || 'application/octet-stream',
            size: formatBytes(f.size),
        }));
        select([...files, ...added]);
    };

    const fileEntries = entries.filter((e) => !e.dir);

    return (
        <ToolShell
            icon={FileArchive}
            title="ZIP Studio"
            description="Browse and extract ZIP archives, or bundle multiple files into a compressed ZIP."
            file={files}
            multiple
            uploadLabel="Add a .zip archive or multiple files"
            uploadDescription="Drop a .zip to extract, or drop files to pack — 0 server bytes"
            onFileSelect={select}
            error={error}
            features={[
                { icon: FolderOpen, label: 'Instant Inspect', desc: 'Browse Archive Tree' },
                { icon: Layers, label: 'Pack Multiple', desc: 'Adjustable Deflate' },
                { icon: Zap, label: 'Zero Wait', desc: 'In-Memory JSZip' },
                { icon: ShieldCheck, label: 'On-Device', desc: '0 Server Uploads' },
            ]}
        >
            <div className="h-full min-h-0 flex flex-col gap-4 max-w-5xl mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl px-5 py-3.5 shrink-0">
                    <div>
                        <h2 className="text-sm font-bold text-white">
                            {mode === 'extract' ? `Archive: ${files[0]?.file.name}` : `Creating ZIP (${files.length} file${files.length !== 1 ? 's' : ''})`}
                        </h2>
                        <p className="text-xs text-zinc-400">
                            {mode === 'extract'
                                ? `${fileEntries.length} file${fileEntries.length !== 1 ? 's' : ''} inside archive`
                                : `Total uncompressed size: ${formatBytes(files.reduce((s, f) => s + f.file.size, 0))}`}
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        {mode === 'create' && (
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40 text-zinc-200 cursor-pointer">
                                <Plus size={14} />
                                <span>Add Files</span>
                                <input type="file" multiple className="hidden" onChange={(e) => addMoreFiles(e.target.files)} />
                            </label>
                        )}
                        <button
                            type="button"
                            onClick={clear}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                        >
                            <RotateCcw size={13} />
                            <span>Start Over</span>
                        </button>
                    </div>
                </div>

                {mode === 'extract' ? (
                    <div className="flex-1 min-h-0 overflow-y-auto bg-zinc-900/70 border border-zinc-800 rounded-2xl divide-y divide-zinc-800/60">
                        {busy && <div className="p-8 text-center text-xs text-zinc-400">Reading archive...</div>}
                        {!busy && fileEntries.length === 0 && (
                            <div className="p-8 text-center text-xs text-zinc-500">No files found in archive.</div>
                        )}
                        {fileEntries.map((item) => (
                            <div key={item.name} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-zinc-800/30">
                                <div className="flex items-center gap-3 min-w-0">
                                    <FileIcon size={16} className="text-indigo-400 shrink-0" />
                                    <span className="text-xs font-mono text-zinc-200 truncate">{item.name}</span>
                                </div>
                                <div className="flex items-center gap-4 shrink-0">
                                    <span className="text-xs text-zinc-500">{item.size > 0 ? formatBytes(item.size) : ''}</span>
                                    <button
                                        type="button"
                                        onClick={() => downloadEntry(item)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-semibold transition-all"
                                    >
                                        <Download size={12} />
                                        <span>Extract</span>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-8 min-h-0 overflow-y-auto bg-zinc-900/70 border border-zinc-800 rounded-2xl divide-y divide-zinc-800/60">
                            {files.map((f, i) => (
                                <div key={`${f.file.name}-${i}`} className="flex items-center justify-between gap-4 px-5 py-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <FileIcon size={16} className="text-indigo-400 shrink-0" />
                                        <span className="text-xs font-medium text-zinc-200 truncate">{f.file.name}</span>
                                    </div>
                                    <span className="text-xs text-zinc-500 shrink-0">{formatBytes(f.file.size)}</span>
                                </div>
                            ))}
                        </div>

                        <div className="lg:col-span-4 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-4 h-fit">
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-1.5">Archive Filename</label>
                                <input
                                    type="text"
                                    value={archiveName}
                                    onChange={(e) => setArchiveName(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-indigo-500/50"
                                />
                            </div>

                            <div>
                                <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
                                    <span>Compression Level</span>
                                    <strong className="text-white">{compressionLevel === 0 ? 'Store (0)' : `Deflate (${compressionLevel})`}</strong>
                                </div>
                                <input
                                    type="range"
                                    min={0}
                                    max={9}
                                    value={compressionLevel}
                                    onChange={(e) => setCompressionLevel(Number(e.target.value))}
                                    className="w-full accent-indigo-500"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={createAndDownloadZip}
                                disabled={busy}
                                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 disabled:opacity-50 transition-all"
                            >
                                <Download size={14} />
                                <span>{busy ? 'Compressing...' : 'Download ZIP'}</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </ToolShell>
    );
}
