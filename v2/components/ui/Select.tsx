import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption<T extends string | number = string> {
    value: T;
    label: string;
    description?: string;
    icon?: React.ElementType;
    disabled?: boolean;
}

export interface SelectProps<T extends string | number = string> {
    value: T;
    onChange: (value: T) => void;
    options: (SelectOption<T> | string)[];
    className?: string;
    menuClassName?: string;
    placeholder?: string;
    disabled?: boolean;
    size?: 'sm' | 'md';
    title?: string;
}

export function Select<T extends string | number = string>({
    value,
    onChange,
    options,
    className = '',
    menuClassName = '',
    placeholder = 'Select option',
    disabled = false,
    size = 'md',
    title
}: SelectProps<T>) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    // Normalize options
    const normalizedOptions: SelectOption<T>[] = options.map(opt => {
        if (typeof opt === 'string' || typeof opt === 'number') {
            return { value: opt as unknown as T, label: String(opt) };
        }
        return opt;
    });

    const selectedOption = normalizedOptions.find(opt => opt.value === value);

    const close = useCallback(() => setIsOpen(false), []);

    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                close();
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                close();
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, close]);

    const sizeClasses = size === 'sm'
        ? 'h-9 px-2.5 text-xs rounded-lg'
        : 'h-10 px-3.5 text-xs rounded-xl';

    return (
        <div className="relative w-full" ref={containerRef}>
            <button
                type="button"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                disabled={disabled}
                title={title}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between gap-2 bg-zinc-900 border border-white/10 text-zinc-200 transition-[background-color,border-color,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 hover:border-white/20 active:border-indigo-500/50 disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${isOpen ? 'border-indigo-500/50 ring-1 ring-indigo-500/30' : ''} ${className}`}
            >
                <div className="flex items-center gap-2 truncate min-w-0">
                    {selectedOption?.icon && (
                        <selectedOption.icon size={14} className="text-zinc-400 shrink-0" />
                    )}
                    <span className="truncate font-medium">
                        {selectedOption ? selectedOption.label : placeholder}
                    </span>
                </div>
                <ChevronDown
                    size={14}
                    className={`text-zinc-400 shrink-0 transition-transform duration-150 ease-out ${isOpen ? 'rotate-180 text-indigo-400' : ''}`}
                />
            </button>

            {isOpen && (
                <div
                    ref={menuRef}
                    role="listbox"
                    className={`absolute left-0 right-0 z-50 mt-1.5 bg-zinc-900/95 backdrop-blur-md border border-white/10 rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.6)] overflow-hidden animate-scale-in origin-top ${menuClassName}`}
                >
                    <div className="max-h-60 overflow-y-auto overscroll-contain p-1 space-y-0.5">
                        {normalizedOptions.map((option) => {
                            const isSelected = option.value === value;
                            const Icon = option.icon;

                            return (
                                <button
                                    key={String(option.value)}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    disabled={option.disabled}
                                    onClick={() => {
                                        if (option.disabled) return;
                                        onChange(option.value);
                                        close();
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-lg border transition-[background-color,color,border-color] duration-150 ease-out text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed ${
                                        isSelected
                                            ? 'bg-indigo-500/15 text-indigo-200 font-semibold border-indigo-500/30'
                                            : 'border-transparent text-zinc-300 hover:bg-zinc-800/80 hover:text-white'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 truncate min-w-0">
                                        {Icon && <Icon size={14} className="text-zinc-400 shrink-0" />}
                                        <div className="truncate min-w-0">
                                            <div className="truncate">{option.label}</div>
                                            {option.description && (
                                                <div className="text-[11px] text-zinc-400 font-normal truncate mt-0.5">
                                                    {option.description}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {isSelected && (
                                        <Check size={14} className="text-indigo-400 shrink-0 ml-1.5" />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Select;
