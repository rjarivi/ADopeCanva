import React, { useState, useEffect } from 'react';
import { FileSearch, Zap, ShieldCheck, Hash, Binary, RotateCcw, Copy, Check } from 'lucide-react';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';

function detectSignature(bytes: Uint8Array): string {
    const hex = Array.from(bytes.slice(0, 12))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ')
        .toUpperCase();
    if (hex.startsWith('25 50 44 46')) return 'PDF Document (%PDF)';
    if (hex.startsWith('89 50 4E 47 0D 0A 1A 0A')) return 'PNG Image';
    if (hex.startsWith('FF D8 FF')) return 'JPEG Image';
    if (hex.startsWith('47 49 46 38')) return 'GIF Image';
    if (hex.startsWith('52 49 46 46') && bytes.length >= 12) {
        const tag = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
        if (tag === 'WEBP') return 'WebP Image';
        if (tag === 'WAVE') return 'WAV Audio';
        if (tag === 'AVI ') return 'AVI Video';
    }
    if (hex.startsWith('50 4B 03 04')) return 'ZIP / Office / JAR Archive (PK)';
    if (hex.startsWith('1F 8B')) return 'GZIP Compressed Archive';
    if (hex.startsWith('49 44 33') || hex.startsWith('FF FB')) return 'MP3 Audio';
    if (bytes.length >= 8 && String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp') return 'ISO Base Media (MP4 / MOV / AVIF)';
    if (hex.startsWith('7F 45 4C 46')) return 'ELF Executable';
    if (hex.startsWith('4D 5A')) return 'PE / Windows Executable (MZ)';
    return 'Unknown / Plain Text';
}

function formatHexDump(bytes: Uint8Array): { offset: string; hex: string; ascii: string }[] {
    const rows: { offset: string; hex: string; ascii: string }[] = [];
    for (let i = 0; i < bytes.length; i += 16) {
        const slice = bytes.slice(i, i + 16);
        const offset = i.toString(16).padStart(4, '0').toUpperCase();
        const hex = Array.from(slice)
            .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
            .join(' ')
            .padEnd(47, ' ');
        const ascii = Array.from(slice)
            .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
            .join('');
        rows.push({ offset, hex, ascii });
    }
    return rows;
}

export default function FileInspector() {
    const { file, select, clear } = useToolFile();
    const [headBytes, setHeadBytes] = useState<Uint8Array>(new Uint8Array());
    const [sha256, setSha256] = useState<string>('Computing...');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!file) {
            setHeadBytes(new Uint8Array());
            setSha256('');
            return;
        }
        let cancelled = false;
        file.file.slice(0, 512).arrayBuffer().then((buf) => {
            if (!cancelled) setHeadBytes(new Uint8Array(buf));
        });
        file.file.arrayBuffer().then(async (buf) => {
            const digest = await crypto.subtle.digest('SHA-256', buf);
            const hex = Array.from(new Uint8Array(digest))
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');
            if (!cancelled) setSha256(hex);
        });
        return () => { cancelled = true; };
    }, [file]);

    const signature = detectSignature(headBytes);
    const dump = formatHexDump(headBytes);

    return (
        <ToolShell
            icon={FileSearch}
            title="File Inspector"
            description="Inspect magic bytes, true binary signature, hex dump, and SHA-256 checksum locally."
            file={file}
            uploadLabel="Add any file to inspect"
            uploadDescription="Drag & drop, browse, or Ctrl+V paste — 0 server bytes"
            onFileSelect={select}
            features={[
                { icon: Binary, label: 'Magic Bytes', desc: 'True File Signature' },
                { icon: FileSearch, label: 'Hex + ASCII', desc: 'First 512 Bytes' },
                { icon: Hash, label: 'SHA-256', desc: 'WebCrypto Checksum' },
                { icon: ShieldCheck, label: 'On-Device', desc: '0 Server Uploads' },
            ]}
        >
            <div className="h-full min-h-0 flex flex-col gap-4 max-w-5xl mx-auto">
                <div className="flex items-center justify-between bg-zinc-900/80 border border-zinc-800 rounded-2xl px-5 py-3.5 shrink-0">
                    <div>
                        <h2 className="text-sm font-bold text-white">{file?.file.name}</h2>
                        <p className="text-xs text-zinc-400">
                            {file?.file.size.toLocaleString()} bytes • MIME: {file?.type || 'unknown'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={clear}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                    >
                        <RotateCcw size={13} />
                        <span>Inspect Another</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
                    <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-400 mb-1">Detected Magic Signature</div>
                        <div className="text-sm font-bold text-white">{signature}</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 mb-1">SHA-256 Fingerprint</div>
                            <div className="text-xs font-mono text-zinc-200 truncate">{sha256}</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                navigator.clipboard.writeText(sha256);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 1500);
                            }}
                            className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white shrink-0"
                        >
                            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                        </button>
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-auto bg-zinc-950 border border-zinc-800 rounded-2xl p-4 font-mono text-xs">
                    <div className="text-[10px] font-sans font-bold uppercase tracking-widest text-zinc-500 mb-3">Hex &amp; ASCII Header (First 512 Bytes)</div>
                    <div className="space-y-1">
                        {dump.map((r) => (
                            <div key={r.offset} className="flex gap-4 whitespace-pre">
                                <span className="text-indigo-400">{r.offset}</span>
                                <span className="text-zinc-300">{r.hex}</span>
                                <span className="text-zinc-500">{r.ascii}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </ToolShell>
    );
}
