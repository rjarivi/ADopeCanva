import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Images, Zap, ShieldCheck, Layers, ArrowUp, ArrowDown, Trash2, Plus, Download, RotateCcw } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

type PageSizeMode = 'a4' | 'letter' | 'fit';

async function toPngBytes(file: File): Promise<{ bytes: Uint8Array; isJpg: boolean }> {
    if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) {
        return { bytes: new Uint8Array(await file.arrayBuffer()), isJpg: true };
    }
    if (file.type === 'image/png' || /\.png$/i.test(file.name)) {
        return { bytes: new Uint8Array(await file.arrayBuffer()), isJpg: false };
    }
    // Convert WebP/other browser-decodable images to PNG via canvas
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext('2d')!.drawImage(img, 0, 0);
        const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
        return { bytes: new Uint8Array(await blob.arrayBuffer()), isJpg: false };
    } finally {
        URL.revokeObjectURL(url);
    }
}

export default function ImagesToPdf() {
    const { files, select, clear } = useToolFile({ multiple: true });
    const [pageSize, setPageSize] = useState<PageSizeMode>('a4');
    const [margin, setMargin] = useState(24);
    const [busy, setBusy] = useState(false);

    const move = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= files.length) return;
        const copy = [...files];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        select(copy);
    };

    const removeAt = (idx: number) => {
        const next = files.filter((_, i) => i !== idx);
        if (next.length === 0) clear();
        else select(next);
    };

    const addMore = (list: FileList | null) => {
        if (!list || list.length === 0) return;
        const added = Array.from(list).map((f) => ({
            file: f,
            previewUrl: URL.createObjectURL(f),
            type: f.type,
            size: `${(f.size / 1024).toFixed(1)} KB`,
        }));
        select([...files, ...added]);
    };

    const exportPdf = async () => {
        if (files.length === 0) return;
        setBusy(true);
        try {
            const doc = await PDFDocument.create();
            for (const f of files) {
                const { bytes, isJpg } = await toPngBytes(f.file);
                const img = isJpg ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
                const { width: iw, height: ih } = img.scale(1);

                if (pageSize === 'fit') {
                    const page = doc.addPage([iw + margin * 2, ih + margin * 2]);
                    page.drawImage(img, { x: margin, y: margin, width: iw, height: ih });
                } else {
                    const [pw, ph] = pageSize === 'a4' ? [595.28, 841.89] : [612, 792];
                    const page = doc.addPage([pw, ph]);
                    const maxW = Math.max(10, pw - margin * 2);
                    const maxH = Math.max(10, ph - margin * 2);
                    const scale = Math.min(maxW / iw, maxH / ih);
                    const dw = iw * scale;
                    const dh = ih * scale;
                    page.drawImage(img, {
                        x: (pw - dw) / 2,
                        y: (ph - dh) / 2,
                        width: dw,
                        height: dh,
                    });
                }
            }
            const out = await doc.save();
            const blob = new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'images.pdf';
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setBusy(false);
        }
    };

    return (
        <ToolShell
            icon={Images}
            title="Images to PDF"
            description="Combine PNG, JPG, and WebP images into a multi-page PDF right in your browser."
            file={files}
            accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
            multiple
            uploadLabel="Add images to combine"
            uploadDescription="Drag & drop, browse, or Ctrl+V paste — 0 server bytes"
            onFileSelect={select}
            features={[
                { icon: Layers, label: 'Multi-Page', desc: 'Reorder Anytime' },
                { icon: Zap, label: 'Page Presets', desc: 'A4, Letter & Fit' },
                { icon: Download, label: 'Zero Watermark', desc: 'Clean PDF Export' },
                { icon: ShieldCheck, label: 'On-Device', desc: '0 Server Uploads' },
            ]}
        >
            <div className="h-full min-h-0 flex flex-col gap-4 max-w-6xl mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl px-5 py-3.5 shrink-0">
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-white">{files.length} image{files.length !== 1 ? 's' : ''}</span>
                        <select
                            value={pageSize}
                            onChange={(e) => setPageSize(e.target.value as PageSizeMode)}
                            className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                        >
                            <option value="a4">A4 (Portrait)</option>
                            <option value="letter">US Letter</option>
                            <option value="fit">Fit to Image</option>
                        </select>
                        <label className="hidden sm:flex items-center gap-2 text-xs text-zinc-400">
                            <span>Margin: {margin}pt</span>
                            <input type="range" min={0} max={64} value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="w-24 accent-indigo-500" />
                        </label>
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 hover:border-indigo-500/40 text-zinc-200 cursor-pointer">
                            <Plus size={14} />
                            <span>Add More</span>
                            <input type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => addMore(e.target.files)} />
                        </label>
                        <button type="button" onClick={clear} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white">
                            <RotateCcw size={13} />
                            <span>Clear</span>
                        </button>
                        <button
                            type="button"
                            onClick={exportPdf}
                            disabled={busy}
                            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 disabled:opacity-50"
                        >
                            <Download size={14} />
                            <span>{busy ? 'Building PDF...' : 'Download PDF'}</span>
                        </button>
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 content-start">
                    {files.map((f, idx) => (
                        <div key={`${f.file.name}-${idx}`} className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-3 flex flex-col gap-2">
                            <div className="aspect-[3/4] rounded-xl bg-zinc-950 overflow-hidden flex items-center justify-center border border-zinc-800/60">
                                <img src={f.previewUrl} alt={f.file.name} className="max-w-full max-h-full object-contain" />
                            </div>
                            <div className="text-xs font-medium text-zinc-200 truncate">{idx + 1}. {f.file.name}</div>
                            <div className="flex items-center gap-1">
                                <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30"><ArrowUp size={12} /></button>
                                <button type="button" onClick={() => move(idx, 1)} disabled={idx === files.length - 1} className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30"><ArrowDown size={12} /></button>
                                <button type="button" onClick={() => removeAt(idx)} className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-red-400 hover:bg-red-500/15 ml-auto"><Trash2 size={12} /></button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </ToolShell>
    );
}
