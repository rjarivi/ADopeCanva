/// <reference lib="dom" />
import React, { useRef, useState, useEffect } from 'react';
import { Upload } from 'lucide-react';
import { FileData } from '../types';

interface FileUploaderProps {
  onFileSelect?: (file: FileData) => void;
  onFilesSelect?: (files: FileData[]) => void;
  accept?: string;
  label?: string;
  description?: string;
  multiple?: boolean;
  className?: string;
  icon?: React.ElementType;
  compact?: boolean;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onFileSelect,
  onFilesSelect,
  accept = "*",
  label = "Add Files",
  description = "Drag & drop, browse, or paste — processed in your browser",
  multiple = false,
  className = "",
  icon: Icon = Upload,
  compact = false
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      handleFiles(Array.from(target.files));
    }
    target.value = '';
  };

  // Paste-from-clipboard support: route image files pasted anywhere
  // (while this component is mounted) through the same onSelect flow.
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      // Don't hijack paste inside focused text inputs
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        handleFiles(imageFiles);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multiple, onFileSelect, onFilesSelect]);

  const handleFiles = (files: File[]) => {
    if (!multiple && files.length > 1) {
      files = [files[0]];
    }
    processFiles(files);
  };

  const processFiles = (files: File[]) => {
    const processedFiles: FileData[] = files.map(file => ({
      file,
      type: file.type,
      size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
      previewUrl: (file.type.startsWith('image/') || file.type.startsWith('video/')) ? URL.createObjectURL(file) : undefined
    }));

    if (multiple && onFilesSelect) {
      onFilesSelect(processedFiles);
    } else if (onFileSelect && processedFiles.length > 0) {
      onFileSelect(processedFiles[0]);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${label}. ${description}`}
      className={`relative w-full ${compact ? '' : 'flex-1'} flex flex-col overflow-hidden rounded-xl border border-dashed transition-[border-color,background-color,box-shadow] duration-150 ease-out group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${isDragging
        ? 'border-indigo-400 bg-indigo-500/10'
        : 'border-white/15 bg-zinc-950/50 hover:border-indigo-500/50 hover:bg-indigo-500/[0.04]'
        } ${className}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click(); } }}
    >
      <input
        type="file"
        className="hidden"
        ref={fileInputRef}
        onChange={handleFileInput}
        accept={accept}
        multiple={multiple}
        aria-hidden="true"
      />

      <div className={`flex-1 flex flex-col items-center justify-center ${compact ? 'py-4 px-4' : 'py-8 px-6'} text-center`}>
        <div className={`${compact ? 'w-9 h-9 mb-2 rounded-xl' : 'w-14 h-14 mb-4 rounded-2xl'} flex items-center justify-center transition-[background-color,color,border-color,transform] duration-150 ease-press border ${isDragging ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/50' : 'bg-zinc-900 text-zinc-300 border-white/10 group-hover:bg-indigo-500/15 group-hover:text-indigo-300 group-hover:border-indigo-500/30 group-hover:scale-[1.03]'}`}>
          <Icon size={compact ? 18 : 26} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <h3 className={`${compact ? 'text-sm' : 'text-lg sm:text-xl'} font-semibold text-zinc-100 tracking-tight`}>
          {label}
        </h3>

        {!compact && (
          <p className="text-sm text-zinc-400 max-w-md mt-1.5 leading-relaxed">
            {description}
          </p>
        )}

        {!compact && (
          <div className="mt-5 flex items-center gap-3 flex-wrap justify-center">
            <span className="inline-flex items-center px-4 py-2 rounded-xl bg-zinc-800/90 group-hover:bg-indigo-600 text-zinc-100 group-hover:text-white border border-white/10 group-hover:border-indigo-400/30 text-xs sm:text-sm font-semibold transition-colors duration-150">
              {multiple ? 'Choose files' : 'Choose file'}
            </span>
            {multiple && (
              <span className="text-xs font-medium bg-zinc-900 text-zinc-300 px-2.5 py-1.5 rounded-lg border border-white/10">
                Multi-file
              </span>
            )}
            <span className="text-xs text-zinc-400 hidden sm:inline">
              or <kbd className="px-1.5 py-0.5 bg-zinc-900 border border-white/10 rounded text-zinc-300 font-mono text-[11px]">Space</kbd> · <kbd className="px-1.5 py-0.5 bg-zinc-900 border border-white/10 rounded text-zinc-300 font-mono text-[11px]">⌘V</kbd>
            </span>
          </div>
        )}

        {isDragging && (
          <div className="absolute inset-0 flex items-center justify-center bg-indigo-950/85 backdrop-blur-md transition-opacity">
            <div className="flex flex-col items-center gap-1">
              <p className="text-white font-semibold text-lg tracking-tight">Drop to add</p>
              <p className="text-xs text-indigo-200/80">Processed locally in your browser</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
