import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { ToolCategory } from '../types';

interface CategoryOption {
    id: string;
    label: string;
}

interface CategoryDropdownProps {
    activeCategory: string; // The ID of the active category
    onCategoryChange: (id: string) => void;
    categories: (string | CategoryOption)[];
    direction?: 'up' | 'down';
}

export const CategoryDropdown: React.FC<CategoryDropdownProps> = ({
    activeCategory,
    onCategoryChange,
    categories,
    direction = 'up'
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const options = categories.map(cat =>
        typeof cat === 'string' ? { id: cat, label: cat } : cat
    );

    const activeLabel = options.find(c => c.id === activeCategory)?.label || activeCategory;

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/95 backdrop-blur-md border border-white/10 rounded-xl text-zinc-100 text-sm font-medium hover:bg-zinc-800 transition-[background-color,border-color] duration-150 ease-out shadow-lg min-w-[132px] justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
                <span className="truncate mr-2">{activeLabel}</span>
                <ChevronDown size={16} className={`shrink-0 transition-transform duration-150 ease-out ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div
                    role="listbox"
                    className={`absolute ${direction === 'up' ? 'bottom-full mb-2 origin-bottom-right' : 'top-full mt-2 origin-top-right'} right-0 w-56 bg-zinc-900/95 backdrop-blur-md border border-white/10 rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.65)] overflow-hidden z-50 animate-scale-in`}
                >
                    <div className="p-1 max-h-64 overflow-y-auto overscroll-contain no-scrollbar space-y-0.5">
                        {options.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                role="option"
                                aria-selected={activeCategory === cat.id}
                                onClick={() => {
                                    onCategoryChange(cat.id);
                                    setIsOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm text-left rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500 ${activeCategory === cat.id
                                    ? 'bg-indigo-500/15 text-indigo-300 font-semibold border border-indigo-500/30'
                                    : 'border border-transparent text-zinc-300 hover:text-white hover:bg-zinc-800/80'
                                    }`}
                            >
                                <span>{cat.label}</span>
                                {activeCategory === cat.id && <Check size={14} className="text-indigo-400" />}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
