import React, { useState } from 'react';
import { MobileNavbar } from './MobileNavbar';
import { CategoryDropdown } from './CategoryDropdown';
import { ToolCategory } from '../types';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useFocusedMode } from '../contexts/FocusedMode';

interface MobileLayoutProps {
    children: React.ReactNode;
    activeCategory: string;
    setActiveCategory: (cat: string) => void;
}

export const MobileLayout: React.FC<MobileLayoutProps> = ({
    children,
    activeCategory,
    setActiveCategory
}) => {
    const [activeTab, setActiveTab] = useState<'home' | 'search' | 'media'>('home');
    const navigate = useNavigate();
    const location = useLocation();
    const { focused } = useFocusedMode();

    const categories = ['All', ...Object.values(ToolCategory)];
    const isDashboard = location.pathname === '/';

    const handleTabChange = (tab: 'home' | 'search' | 'media') => {
        setActiveTab(tab);
        if (tab === 'home') {
            setActiveCategory('All');
            navigate('/');
        } else if (tab === 'media') {
            setActiveCategory('Media');
            navigate('/');
        } else if (tab === 'search') {
            navigate('/');
            // Small delay to ensure we are on dashboard and element is rendered
            setTimeout(() => {
                const searchInput = document.getElementById('mobile-tool-search');
                if (searchInput) {
                    searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    searchInput.focus();
                }
            }, 100);
        }
    };

    return (
        <div className="flex flex-col h-screen overflow-hidden bg-background">
            {/* Small Mobile Header — hidden in fullscreen focus mode */}
            {!focused && (
            <header className="h-14 border-b border-white/[0.08] flex items-center justify-between px-4 bg-zinc-950/90 backdrop-blur-md z-40 shrink-0">
                <Link
                    to="/"
                    className="flex items-center gap-2.5 rounded-xl px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <img src="/adopecanva-v2.svg" alt="AdopeCanva" width={28} height={28} className="w-7 h-7 rounded-lg" style={{ filter: 'drop-shadow(0 4px 12px rgba(79, 70, 229, 0.35))' }} />
                    <span className="text-lg font-semibold text-white tracking-tight font-unbounded">
                        adopecanva
                    </span>
                </Link>
                <button
                    type="button"
                    onClick={() => {
                        try { localStorage.setItem('adopecanva_ui_version', 'v1'); } catch { /* ignore */ }
                        const v1Path = location.pathname === '/canvas' ? '/studio' : (location.pathname || '/');
                        window.location.href = `${v1Path}${location.search}`;
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-900 border border-white/10 text-zinc-300"
                >
                    V2 · Classic V1
                </button>
            </header>
            )}

            {/* Main Scroll Area */}
            <main className="flex-1 overflow-y-auto pb-32 no-scrollbar">
                <div className="p-4">
                    {children}
                </div>
            </main>

            {/* Controls Layer (Floating above Navbar) */}
            {isDashboard && (
                <div className="fixed bottom-24 right-4 z-40">
                    <CategoryDropdown
                        activeCategory={activeCategory}
                        onCategoryChange={setActiveCategory}
                        categories={categories}
                    />
                </div>
            )}

            <MobileNavbar
                activeTab={activeTab}
                onTabChange={handleTabChange}
                hidden={focused}
            />
        </div>
    );
};
