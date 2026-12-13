import React from 'react';
import { Home, Search, Library } from 'lucide-react';

interface MobileNavbarProps {
    activeTab: 'home' | 'search' | 'media';
    onTabChange: (tab: 'home' | 'search' | 'media') => void;
    hidden?: boolean;
}

export const MobileNavbar: React.FC<MobileNavbarProps> = ({
    activeTab,
    onTabChange,
    hidden = false
}) => {
    if (hidden) return null;
    return (
        <nav aria-label="Mobile navigation" className="fixed bottom-0 left-0 right-0 h-20 bg-zinc-950/90 backdrop-blur-xl border-t border-white/[0.08] px-10 flex items-center justify-between z-50 pb-[env(safe-area-inset-bottom)]">
            {/* Home Link */}
            <button
                type="button"
                onClick={() => onTabChange('home')}
                className={`min-w-[48px] h-14 flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${activeTab === 'home' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
            >
                <div className={`p-1.5 rounded-xl transition-colors ${activeTab === 'home' ? 'bg-indigo-500/15 text-indigo-300' : ''}`}>
                    <Home size={20} aria-hidden="true" />
                </div>
                <span className={`text-[11px] font-medium tracking-tight transition-colors ${activeTab === 'home' ? 'text-indigo-300' : ''}`}>Home</span>
            </button>

            {/* Circular Search Button */}
            <div className="absolute left-1/2 -translate-x-1/2 -top-6">
                <button
                    type="button"
                    aria-label="Search tools"
                    onClick={() => onTabChange('search')}
                    className={`w-14 h-14 rounded-full flex items-center justify-center active:scale-[0.96] transition-[transform,border-color,box-shadow] duration-150 border-4 border-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${activeTab === 'search'
                        ? 'bg-indigo-600 border-indigo-500/30 shadow-[0_0_24px_rgba(79,70,229,0.45)]'
                        : 'bg-zinc-800 border-background shadow-[0_8px_16px_rgba(0,0,0,0.5)]'
                        }`}
                >
                    <Search className="text-white" size={22} aria-hidden="true" />
                </button>
            </div>

            {/* Media Link */}
            <button
                type="button"
                onClick={() => onTabChange('media')}
                className={`min-w-[48px] h-14 flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${activeTab === 'media' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
            >
                <div className={`p-1.5 rounded-xl transition-colors ${activeTab === 'media' ? 'bg-indigo-500/15 text-indigo-300' : ''}`}>
                    <Library size={20} aria-hidden="true" />
                </div>
                <span className={`text-[11px] font-medium tracking-tight transition-colors ${activeTab === 'media' ? 'text-indigo-300' : ''}`}>Media</span>
            </button>
        </nav>
    );
};
