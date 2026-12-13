import React, { useState } from 'react';
import { MobileNavbar } from './MobileNavbar';
import { CategoryDropdown } from './CategoryDropdown';
import { ToolCategory } from '../types';
import { Dashboard } from '../views/Dashboard';
import { Search, X, Sparkles } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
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
        <div className="flex flex-col h-screen overflow-hidden bg-background dot-grid">
            {/* Small Mobile Header — hidden in fullscreen focus mode */}
            {!focused && (
            <header className="h-16 border-b border-zinc-800 flex items-center justify-between px-4 bg-background/95 backdrop-blur-md z-40 shrink-0">
                <div
                    className="flex items-center gap-3 cursor-pointer"
                    onClick={() => navigate('/')}
                >
                    <img src="/adopecanva.svg" alt="AdopeCanva" className="w-8 h-8 rounded-lg" style={{ filter: 'drop-shadow(0 4px 12px rgba(121, 95, 244, 0.4))' }} />
                    <span className="text-xl font-bold text-white tracking-tight" style={{ fontFamily: '"Comfortaa", sans-serif' }}>
                        adopecanva
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        try { localStorage.setItem('adopecanva_ui_version', 'v2'); } catch { /* ignore */ }
                        const v2Path = location.pathname === '/studio' ? '/canvas' : (location.pathname === '/' ? '' : location.pathname);
                        window.location.href = `/v2${v2Path}${location.search}`;
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-indigo-200 border border-indigo-500/35 bg-indigo-500/15"
                >
                    <Sparkles size={12} /> Try V2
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
