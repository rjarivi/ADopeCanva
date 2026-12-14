/// <reference lib="dom" />
import React, { useRef, useState, useEffect } from 'react';
import { Upload, X, File as FileIcon, Check } from 'lucide-react';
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
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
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
  };

  // Paste-from-clipboard support: route matching files pasted anywhere
  // (while this component is mounted) through the same onSelect flow.
  useEffect(() => {
    const matchesAccept = (file: File): boolean => {
      if (!accept || accept === '*' || accept === '*/*') return true;
      const tokens = accept.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
      const mime = file.type.toLowerCase();
      const name = file.name.toLowerCase();
      return tokens.some((tok) => {
        if (tok.startsWith('.')) return name.endsWith(tok);
        if (tok.endsWith('/*')) return mime.startsWith(tok.slice(0, -1));
        return mime === tok;
      });
    };

    const handlePaste = (e: ClipboardEvent) => {
      // Don't hijack paste inside focused text inputs
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f && matchesAccept(f)) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        handleFiles(pastedFiles);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accept, multiple, onFileSelect, onFilesSelect]);

  const handleFiles = (files: File[]) => {
    if (!multiple && files.length > 1) {
      files = [files[0]];
    }

    setIsUploading(true);
    setUploadProgress(0);

    // Simulate upload progress
    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      setUploadProgress(progress);

      if (progress >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          processFiles(files);
          setIsUploading(false);
          setUploadProgress(0);
        }, 200);
      }
    }, 50);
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
      className={`relative w-full overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-300 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${isDragging
        ? 'border-indigo-500 bg-indigo-500/10'
        : 'border-zinc-700 bg-surface hover:border-indigo-500 hover:bg-indigo-500/5 hover:shadow-[0_0_25px_rgba(99,102,241,0.15)]'
        } ${className}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => !isUploading && fileInputRef.current?.click()}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !isUploading) { e.preventDefault(); fileInputRef.current?.click(); } }}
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

      {isUploading ? (
        <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
          <div className="w-full max-w-xs space-y-2">
            <div className="flex justify-between text-xs text-zinc-400">
              <span>Reading file...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-100 ease-out"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className={`flex flex-col items-center justify-center ${compact ? 'py-4 px-4' : 'py-12 px-4'} text-center cursor-pointer h-full`}>
          <div className={`${compact ? 'p-2 mb-2' : 'p-4 mb-4'} rounded-full transition-all duration-300 border border-transparent ${isDragging ? 'bg-indigo-500/20 text-indigo-500 border-indigo-500' : 'bg-zinc-800 text-zinc-400 group-hover:bg-indigo-500/10 group-hover:text-indigo-400 group-hover:border-indigo-500/50 group-hover:shadow-[0_0_15px_rgba(99,102,241,0.3)] group-hover:scale-110'}`}>
            <Icon size={compact ? 20 : 32} />
          </div>
          <h3 className={`${compact ? 'text-base' : 'text-lg'} font-semibold text-zinc-100 mb-1`}>{label}</h3>
          {!compact && <p className="text-sm text-zinc-400 max-w-xs">{description}</p>}
          {!compact && (
            <div className="mt-3 flex items-center gap-2 flex-wrap justify-center">
              {multiple && <span className="text-xs bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded border border-zinc-700">Multi-file</span>}
              <span className="text-xs text-zinc-600">or press <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-zinc-500 font-mono">space</kbd> to browse</span>
            </div>
          )}

          {isDragging && (
            <div className="absolute inset-0 flex items-center justify-center bg-indigo-600/80 backdrop-blur-sm transition-opacity">
              <p className="text-white font-bold text-xl tracking-tight">Drop to add</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};