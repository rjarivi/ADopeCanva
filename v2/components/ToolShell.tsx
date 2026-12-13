import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { FileUploader } from './FileUploader';
import type { FileData } from '../types';

export interface ToolFeature {
    icon: LucideIcon;
    label: string;
    desc: string;
}

interface ToolShellProps {
    icon: LucideIcon;
    title: string;
    description: string;
    /** Exactly 4 features for the standard upload grid (AGENTS.md §3). */
    features: ToolFeature[];
    /** Current file state — when set, the workspace (`children`) renders. */
    file: FileData | FileData[] | null;
    accept?: string;
    multiple?: boolean;
    uploadLabel?: string;
    uploadDescription?: string;
    onFileSelect: (file: FileData | FileData[]) => void;
    error?: string | null;
    /** Optional line under the feature grid (credits, attributions). */
    footer?: React.ReactNode;
    /** Optional block between the header and the upload area (e.g. model pickers). */
    headerExtra?: React.ReactNode;
    children: React.ReactNode;
}

/**
 * Standard tool frame. Empty state follows the mandated upload layout
 * (header + FileUploader + 4-column feature grid); once a file is present
 * the tool's workspace renders. Use for every new tool.
 */
export const ToolShell: React.FC<ToolShellProps> = ({
    icon: Icon,
    title,
    description,
    features,
    file,
    accept = '*',
    multiple = false,
    uploadLabel,
    uploadDescription,
    onFileSelect,
    error,
    footer,
    headerExtra,
    children,
}) => {
    const hasFile = Array.isArray(file) ? file.length > 0 : !!file;

    if (!hasFile) {
        return (
            <div className="w-full h-full overflow-y-auto no-scrollbar">
                <div className="w-full max-w-5xl mx-auto min-h-full px-4 md:px-6 py-5 md:py-8 flex flex-col justify-center items-center text-center animate-fade-in">
                    {/* 1. Header */}
                    <div className="flex-none w-full max-w-3xl mx-auto space-y-2.5 mb-6 md:mb-7">
                        <div className="inline-flex items-center justify-center gap-3.5 max-w-full">
                            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
                                <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
                            </span>
                            <h1 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] font-unbounded text-white text-left sm:text-center">
                                {title}
                            </h1>
                        </div>
                        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-2xl mx-auto">
                            {description}
                        </p>
                        {error && (
                            <p role="alert" className="text-red-400 text-xs sm:text-sm font-medium bg-red-500/10 border border-red-500/20 inline-block px-3 py-1 rounded-lg">
                                {error}
                            </p>
                        )}
                    </div>

                    {headerExtra && (
                        <div className="flex-none w-full mb-5">
                            {headerExtra}
                        </div>
                    )}

                    {/* 2. Upload Stage — generous, flush concentric dropzone */}
                    <div className="flex-1 min-h-[260px] sm:min-h-[320px] max-h-[480px] w-full bg-zinc-900/50 border border-white/[0.08] rounded-3xl p-2 flex flex-col relative overflow-hidden group hover:border-indigo-500/35 transition-[border-color,box-shadow] duration-150 ease-out">
                        <FileUploader
                            onFileSelect={onFileSelect as (file: FileData) => void}
                            onFilesSelect={multiple ? (onFileSelect as (files: FileData[]) => void) : undefined}
                            accept={accept}
                            multiple={multiple}
                            label={uploadLabel ?? 'Add a file to start'}
                            description={uploadDescription ?? 'Drag & drop, browse, or paste — processed in your browser'}
                            className="rounded-2xl"
                        />
                    </div>

                    {/* 3. Feature Highlights (4-column grid aligned to dropzone edges) */}
                    <div className="flex-none w-full grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-6">
                        {features.map((f, i) => (
                            <div key={i} className="flex flex-col items-center text-center gap-2.5 p-4 rounded-2xl bg-zinc-900/45 border border-white/[0.07] hover:border-white/15 hover:bg-zinc-900/70 transition-[background-color,border-color] duration-150 group">
                                <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400 group-hover:text-indigo-300 flex items-center justify-center transition-colors">
                                    <f.icon size={18} strokeWidth={1.75} aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-semibold text-zinc-100 tracking-tight">{f.label}</h3>
                                    <p className="text-xs text-zinc-400 mt-0.5 leading-snug">{f.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {footer && (
                        <div className="flex-none w-full mt-5 text-center">
                            {footer}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return <>{children}</>;
};
