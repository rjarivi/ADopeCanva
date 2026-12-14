import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import { FocusedModeCtx } from './contexts/FocusedMode';
import { useFocusedMode } from './contexts/FocusedMode';
import { Routes, Route, useNavigate, useLocation, useParams, Navigate, Link } from 'react-router-dom';
import {
    Workflow, LayoutGrid, Search, Loader2, MoveHorizontal, Database, Star, Clapperboard,
    Video, Music, Image as ImageIcon, FileText, Code, Layers, X, Type, ArrowLeftRight, ChevronLeft
} from 'lucide-react';
import { PendingFileProvider } from './contexts/PendingFileContext';
import { LocalPrivacyBadge } from './components/LocalPrivacyBadge';
import { BuyMeCoffee } from './components/BuyMeCoffee';
import { OpenSourceToast } from './components/OpenSourceToast';
import { Settings } from './views/Settings';
import { getWideTools, setWideTools, getFavorites, PREFS_EVENT } from './utils/localPrefs';
import { preloadFFmpeg } from './utils/ffmpeg';
import { Dashboard, TOOLS } from './views/Dashboard';
import { ToolCategory } from './types';
const NodeCanvas = lazy(() => import('./views/NodeCanvas').then(m => ({ default: m.NodeCanvas })));
const Studio = lazy(() => import('./views/Studio').then(m => ({ default: m.Studio })));
const VideoEditor = lazy(() => import('./views/VideoEditor').then(m => ({ default: m.VideoEditor })));
import { Feedback } from './components/Feedback';
import { SponsorsPanel } from './components/SponsorsPanel';
import { AdvertisePanel } from './components/AdvertisePanel';
import { SEOSections } from './components/SEOSections';
import { Comparison } from './views/Comparison';
import { ToolErrorBoundary } from './components/ToolErrorBoundary';
import { SandboxedToolFrame } from './components/SandboxedToolFrame';
import { CommandPalette } from './components/CommandPalette';
import { SegmentedControl } from './components/ui/SegmentedControl';
import { recordRecentTool } from './utils/recentTools';
import { ToolHealth } from './views/ToolHealth';
import { Guides } from './views/Guides';
import { CategoryHub } from './views/CategoryHub';
import { ProgrammaticToolView } from './views/ProgrammaticToolView';
import { RemoveBgAlternativeBlog } from './views/RemoveBgAlternativeBlog';
import {
    buildToolSchema,
    updateHeadTags,
    getDefaultSteps,
    getDefaultComparisonTable,
    SITE_URL,
    SITE_NAME
} from './utils/seoHelper';
import { useIsMobile } from './hooks/useIsMobile';
import { MobileLayout } from './components/MobileLayout';
import { trackPageView } from './utils/analytics';
import { installGlobalFailureHook } from './utils/toolHealth';

const ToolRenderer = ({ setActiveCategory }: { setActiveCategory: (cat: string) => void }) => {
    const isMobile = useIsMobile();
    const { toolId } = useParams();
    const navigate = useNavigate();
    const { focused, setFocused } = useFocusedMode();
    const wrapRef = useRef<HTMLDivElement>(null);
    const tool = TOOLS.find(t => t.id === toolId);
    const [wideMode, setWideMode] = useState(() => getWideTools());

    useEffect(() => {
        const sync = () => setWideMode(getWideTools());
        window.addEventListener(PREFS_EVENT, sync);
        return () => window.removeEventListener(PREFS_EVENT, sync);
    }, []);

    if (!tool) {
        return <Navigate to="/" replace />;
    }

    const swapTool = tool.swapId ? TOOLS.find(t => t.id === tool.swapId) : null;

    // Set document title, meta tags, and structured data
    useEffect(() => {
        const canonicalUrl = `${SITE_URL}/${tool.id}`;
        const schemas = buildToolSchema(tool);

        updateHeadTags({
            title: tool.seoTitle || `${tool.title} - Free Online In-Browser Tool | A Dope Canva`,
            description: tool.metaDescription || tool.description,
            keywords: tool.keywords || [tool.title.toLowerCase(), `${tool.category.toLowerCase()} tool`, 'free in-browser tool', 'no upload converter'],
            canonicalUrl,
            schemas
        });

        // Sync active category
        setActiveCategory(tool.category);
    }, [tool, setActiveCategory]);

    // Exit focus when switching tools; record recent tool; preload FFmpeg for media tools.
    useEffect(() => {
        setFocused(false);
        recordRecentTool(tool.id);
        if ((tool.category === ToolCategory.VIDEO || tool.category === ToolCategory.AUDIO) && tool.id !== 'video-frame-extractor') {
            preloadFFmpeg();
        }
    }, [tool.id, tool.category, setFocused]);

    const steps = getDefaultSteps(tool);
    const comparisonTable = getDefaultComparisonTable(tool);

    return (
        <div ref={wrapRef} data-wide-tools={wideMode ? 'true' : undefined} className={`animate-fade-in ${focused ? 'p-0' : isMobile ? 'p-0 pb-20' : 'p-4 md:p-6'}`}>
            <div className={`${isMobile || focused || wideMode ? 'w-full' : 'max-w-7xl mx-auto'}`}>
                {/* Breadcrumb / Back navigation — hidden in fullscreen */}
                {!isMobile && !focused && (
                    <nav aria-label="Breadcrumb" className="flex items-center gap-2 mb-3 text-xs">
                        <Link
                            to="/"
                            className="flex items-center gap-1 text-zinc-400 hover:text-white transition-colors group rounded-md px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                            <ChevronLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" aria-hidden="true" />
                            <span>All tools</span>
                        </Link>
                        <span className="text-zinc-600" aria-hidden="true">/</span>
                        <Link
                            to={`/category/${tool.category === ToolCategory.DEV ? 'dev' : tool.category.toLowerCase()}`}
                            className="text-zinc-400 hover:text-white transition-colors rounded-md px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                            {tool.category} Tools
                        </Link>
                        <span className="text-zinc-600" aria-hidden="true">/</span>
                        <span className="text-zinc-100 font-medium px-1.5 py-1">{tool.title}</span>
                        <div className="flex-1" />
                        {swapTool && (
                            <Link
                                to={`/${swapTool.id}`}
                                title={`Switch to ${swapTool.title}`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/80 border border-white/[0.08] text-zinc-300 hover:text-white hover:border-indigo-500/40 hover:bg-zinc-800 transition-colors group text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                            >
                                <ArrowLeftRight size={12} className="text-indigo-400 group-hover:rotate-180 transition-transform duration-200" aria-hidden="true" />
                                <span className="max-w-[140px] truncate">{swapTool.title}</span>
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={() => setWideTools(!wideMode)}
                            title={wideMode ? 'Switch to centered layout' : 'Switch to full-width layout'}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                                wideMode
                                    ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200'
                                    : 'bg-zinc-900/80 border-white/[0.08] text-zinc-400 hover:text-white'
                            }`}
                        >
                            <MoveHorizontal size={12} aria-hidden="true" />
                            <span>{wideMode ? 'Full Width' : 'Centered'}</span>
                        </button>
                    </nav>
                )}

                {/*
                 * Fixed-height tool container — prevents layout shift when switching tabs/panels.
                 * Desktop: locked to viewport height minus header (56px) + top-padding (24px) + breadcrumb (36px) = 116px.
                 * Fullscreen: edge-to-edge viewport, zero chrome.
                 * Mobile: natural content flow.
                 */}
                <div className={focused ? 'h-[100dvh] overflow-hidden bg-zinc-950' : isMobile ? 'pb-20' : 'h-[calc(100vh-116px)] min-h-[540px] overflow-hidden'}>
                    {tool.sandbox ? (
                        <SandboxedToolFrame toolId={tool.id} toolTitle={tool.title} className="h-full" />
                    ) : (
                        <Suspense fallback={
                            <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
                                <span className="animate-pulse font-bold uppercase tracking-widest text-xs font-unbounded">Loading tool…</span>
                            </div>
                        }>
                            <ToolErrorBoundary toolId={tool.id} toolTitle={tool.title}>
                                {tool.component}
                            </ToolErrorBoundary>
                        </Suspense>
                    )}
                </div>

                {/* SEO & Guide Sections — below the fold, hidden in fullscreen */}
                {!focused && (
                    <div className="mt-8 pb-20">
                        <SEOSections
                            toolId={tool.id}
                            category={tool.category}
                            guideTitle={tool.guideTitle}
                            guideContent={tool.guideContent}
                            steps={steps}
                            comparisonTable={comparisonTable}
                            faqs={tool.faqs}
                            specs={tool.specs}
                            privacyNotes={tool.privacyNotes}
                            beforeAfterImage={tool.beforeAfterImage}
                            relatedToolIds={tool.relatedToolIds}
                        />
                    </div>
                )}
            </div>

            {/* Mobile floating fullscreen button (drives the hidden toolbar toggle) */}
            {isMobile && !focused && (
                <>
                    <div className="hidden">
                        <button
                            type="button"
                            onClick={() => setWideTools(!wideMode)}
                            title={wideMode ? 'Switch to centered layout' : 'Switch to full-width layout'}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                                wideMode
                                    ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200'
                                    : 'bg-zinc-900/80 border-white/[0.08] text-zinc-400 hover:text-white'
                            }`}
                        >
                            <MoveHorizontal size={12} aria-hidden="true" />
                            <span>{wideMode ? 'Full Width' : 'Centered'}</span>
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

const App = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const isMobile = useIsMobile();
    const [isCanvasMode, setIsCanvasMode] = useState(false);
    const [isStudioMode, setIsStudioMode] = useState(false);
    const [activeCategory, setActiveCategory] = useState<string>('All');
    const [showBanner, setShowBanner] = useState(true);
    const [toolFocused, setToolFocused] = useState(false);
    const [commandOpen, setCommandOpen] = useState(false);
    const mainRef = useRef<HTMLElement>(null);

    // Global failure safety net: unhandled rejections → tool-health log + GA4.
    useEffect(() => { installGlobalFailureHook(); }, []);

    // Global Cmd+K / Ctrl+K command palette shortcut
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setCommandOpen(prev => !prev);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // Embed Mode detection: ?embed=true
    const isEmbed = new URLSearchParams(location.search).get('embed') === 'true';

    const categories = ['All', 'Pinned', ...Object.values(ToolCategory)];
    const [favoritesCount, setFavoritesCount] = useState(() => getFavorites().length);

    useEffect(() => {
        const sync = () => setFavoritesCount(getFavorites().length);
        window.addEventListener(PREFS_EVENT, sync);
        return () => window.removeEventListener(PREFS_EVENT, sync);
    }, []);

    // Homepage Head & Structured Data Management
    useEffect(() => {
        // Track page view and AI / UTM referrals
        trackPageView(location.pathname + location.search, document.title);

        if (location.pathname === '/') {
            updateHeadTags({
                title: 'AdopeCanva | The All-in-One In-Browser Productivity Tool Suite',
                description: 'A comprehensive collection of 60+ free in-browser tools for video editing, image processing, audio conversion, and document management. 100% private, zero uploads.',
                keywords: ['all in one tools', 'in-browser video editor', 'image compressor', 'pdf redactor', 'format converter online', 'free client side tools', 'adopecanva'],
                canonicalUrl: SITE_URL,
                schemas: [
                    {
                        '@context': 'https://schema.org',
                        '@type': 'WebSite',
                        'name': SITE_NAME,
                        'url': SITE_URL,
                        'potentialAction': {
                            '@type': 'SearchAction',
                            'target': `${SITE_URL}/?q={search_term_string}`,
                            'query-input': 'required name=search_term_string'
                        }
                    },
                    {
                        '@context': 'https://schema.org',
                        '@type': 'SoftwareApplication',
                        'name': SITE_NAME,
                        'operatingSystem': 'All',
                        'applicationCategory': 'MultimediaApplication, ProductivityApplication',
                        'description': 'A comprehensive all-in-one productivity suite for video editing, image processing, and document management entirely in the browser.',
                        'offers': {
                            '@type': 'Offer',
                            'price': '0',
                            'priceCurrency': 'USD'
                        },
                        'url': SITE_URL
                    }
                ]
            });
        }
    }, [location.pathname, location.search]);

    // Sync Pro Mode & Active Category with URL; reset focused mode on navigation
    React.useLayoutEffect(() => {
        if (mainRef.current) {
            mainRef.current.scrollTo({ top: 0, behavior: 'instant' });
        }
        setToolFocused(false);

        setIsCanvasMode(location.pathname === '/canvas');
        setIsStudioMode(location.pathname === '/studio' || location.pathname === '/video-editor');

        if (location.pathname === '/') {
            setActiveCategory((prev) => (prev === 'Pinned' ? 'Pinned' : 'All'));
        } else if (location.pathname.startsWith('/category/')) {
            const catPart = location.pathname.split('/')[2]?.toLowerCase();
            if (catPart === 'dev' || catPart === 'developer') {
                setActiveCategory(ToolCategory.DEV);
            } else {
                const matched = Object.values(ToolCategory).find(c => c.toLowerCase() === catPart);
                if (matched) setActiveCategory(matched);
            }
        }
    }, [location.pathname, isMobile, navigate]);

    const handleCategoryClick = (cat: string) => {
        setActiveCategory(cat);
        if (cat === 'All' || cat === 'Pinned') {
            navigate('/');
        } else {
            const slug = cat === ToolCategory.DEV || cat.toLowerCase() === 'developer' ? 'dev' : cat.toLowerCase();
            navigate(`/category/${slug}`);
        }
    };

    const getCategoryIcon = (category: string) => {
        switch (category) {
            case 'Pinned': return Star;
            case ToolCategory.VIDEO: return Video;
            case ToolCategory.AUDIO: return Music;
            case ToolCategory.IMAGE: return ImageIcon;
            case ToolCategory.DATA: return Database;
            case ToolCategory.DOCS: return FileText;
            case ToolCategory.TEXT: return Type;
            case ToolCategory.DEV: return Code;
            default: return Layers;
        }
    };

    const content = (
        <div className={`h-full ${!isCanvasMode && location.pathname === '/' ? 'max-w-7xl mx-auto px-6 md:px-10 py-6 md:py-8' : 'w-full h-full'}`}>
            <Routes>
                <Route path="/" element={
                    <div className="space-y-6 animate-fade-in">
                        {/* Designer Workbench Welcome Banner */}
                        {showBanner && !isMobile && (
                            <div className="relative rounded-2xl overflow-hidden bg-zinc-900/70 border border-white/[0.08] flex flex-col justify-center px-8 md:px-12 py-8 animate-slide-up">
                                {/* Color leak — restrained indigo warmth */}
                                <div className="absolute right-0 top-0 w-96 h-96 rounded-full translate-x-1/3 -translate-y-1/3 blur-[80px] pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(79,70,229,0.22) 0%, transparent 70%)' }} />
                                <div className="absolute left-1/4 bottom-0 w-64 h-64 blur-[80px] rounded-full translate-y-1/2 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(79,70,229,0.08) 0%, transparent 70%)' }} />

                                <button
                                    type="button"
                                    onClick={() => setShowBanner(false)}
                                    className="absolute top-3 right-3 min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                    aria-label="Dismiss welcome banner"
                                >
                                    <X size={16} />
                                </button>

                                <div className="relative z-10 flex items-center justify-between gap-10">
                                    <div className="max-w-xl">
                                        <a
                                            href="https://github.com/rjarivi/ADopeCanva"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-[10px] font-bold uppercase tracking-widest text-indigo-300 hover:border-indigo-400/50 transition-colors mb-3"
                                        >
                                            <Code size={11} aria-hidden="true" />
                                            <span>100% Open Source · MIT</span>
                                        </a>
                                        <h1 className="text-2xl md:text-3xl font-bold font-unbounded text-white mb-2 tracking-tight">
                                            Design &amp; media workbench
                                        </h1>
                                        <p className="text-zinc-400 text-sm mb-5 leading-relaxed">
                                            Open-source layers, vector exports, local AI, color palettes, mockups, and fast format conversion — running in your browser with zero server uploads.
                                        </p>
                                        <div className="flex flex-wrap items-center gap-3">
                                            <Link
                                                to="/image-editor"
                                                className="inline-flex items-center gap-2 bg-zinc-100 text-zinc-950 px-4 py-2 rounded-xl text-sm font-semibold hover:bg-white transition-[background-color,transform,box-shadow] duration-150 ease-press active:scale-[0.97] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                                                style={{ boxShadow: '0 8px 32px rgba(79,70,229,0.22)' }}
                                            >
                                                Open Image Editor
                                            </Link>
                                            <a
                                                href="https://github.com/rjarivi/ADopeCanva"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-zinc-200 bg-zinc-950/70 border border-white/10 hover:border-indigo-500/40 hover:text-white active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ease-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                            >
                                                <Star size={14} className="text-amber-400 fill-amber-400" aria-hidden="true" />
                                                <span>Star on GitHub</span>
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => setCommandOpen(true)}
                                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-zinc-200 bg-zinc-950/70 border border-white/10 hover:border-indigo-500/40 hover:text-white active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ease-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                            >
                                                <Search size={14} className="text-indigo-400" aria-hidden="true" />
                                                <span>Quick Jump</span>
                                                <kbd className="text-[11px] font-mono text-zinc-400 bg-zinc-900 border border-white/10 px-1.5 py-0.5 rounded">⌘K</kbd>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Quick stats strip */}
                                    <div className="hidden xl:flex items-center gap-8 shrink-0 pr-4">
                                        {[
                                            { value: `${TOOLS.filter(t => !t.comingSoon).length}+`, label: 'Tools' },
                                            { value: '100%', label: 'In-browser' },
                                            { value: '0', label: 'Uploads' },
                                        ].map(stat => (
                                            <div key={stat.label} className="text-center">
                                                <div className="text-3xl font-unbounded font-bold text-white tabular-nums">{stat.value}</div>
                                                <div className="text-[11px] text-zinc-400 mt-1 uppercase tracking-widest font-medium">{stat.label}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Tool Grid */}
                        <div className="flex flex-col gap-4">
                            <Dashboard
                                activeCategory={activeCategory}
                                setActiveCategory={setActiveCategory}
                                onOpenCommandPalette={() => setCommandOpen(true)}
                            />
                        </div>

                        {!isMobile && (
                            <footer className="mt-12 text-center text-zinc-400 text-sm py-8 border-t border-white/[0.08]">
                                <p className="text-zinc-400">© 2026 AdopeCanva — Simplicity is the ultimate sophistication.</p>
                                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-zinc-400">
                                    <Link to="/guides" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">How-to Guides</Link>
                                    <a href="https://github.com/rjarivi/ADopeCanva" target="_blank" rel="noopener noreferrer" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" title="Open source under AGPL-3.0 — fork us on GitHub">Open Source</a>
                                    <Link to="/remove-bg-alternative" className="text-indigo-300 hover:text-indigo-200 hover:underline font-medium rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">Remove.bg Alternative</Link>
                                    <Link to="/category/image" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">Image Tools</Link>
                                    <Link to="/category/video" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">Video Tools</Link>
                                    <Link to="/category/docs" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">PDF &amp; Docs</Link>
                                    <Link to="/canvas" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">Node Canvas</Link>
                                    <Link to="/video-editor" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">Video Studio</Link>
                                    <Link to="/settings" className="hover:text-white hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">Settings</Link>
                                </div>
                                <div className="mt-6 flex flex-col items-center gap-4">
                                    <img src="/ADC-Footer.png" alt="AdopeCanva Logo" width={128} height={32} className="h-8 w-auto opacity-95 hover:opacity-100 hover:drop-shadow-[0_0_12px_rgba(79,70,229,0.5)] transition-all" />
                                    <div className="flex flex-wrap items-center justify-center gap-3">
                                        <BuyMeCoffee variant="footer" />
                                        <a
                                            href="https://www.producthunt.com/products/a-dope-canva-omni-toolkit-locally"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900/80 border border-white/10 text-zinc-300 hover:text-orange-300 hover:border-orange-500/30 hover:bg-orange-500/10 transition-colors duration-150 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                        >
                                            <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M13.604 8.4h-3.405V12h3.405a1.8 1.8 0 0 0 0-3.6zM12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zm1.604 14.4h-3.405V18H7.801V6h5.804a4.2 4.2 0 0 1 0 8.4z" /></svg>
                                            Find us on Product Hunt
                                        </a>
                                    </div>
                                </div>
                            </footer>
                        )}
                    </div>
                } />

                {/* Legacy /v2 redirect to / & Full Studio Video Editor */}
                <Route path="/v2" element={<Navigate to="/" replace />} />
                <Route path="/v2/*" element={<Navigate to="/" replace />} />
                <Route
                    path="/video-editor"
                    element={
                        <Suspense
                            fallback={
                                <div className="flex flex-col items-center justify-center min-h-[calc(100dvh-56px)] gap-3">
                                    <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                                    <p className="text-xs text-zinc-400 font-medium">Loading Full Video Editor…</p>
                                </div>
                            }
                        >
                            <VideoEditor />
                        </Suspense>
                    }
                />
                <Route
                    path="/studio"
                    element={
                        <Suspense
                            fallback={
                                <div className="flex flex-col items-center justify-center min-h-[calc(100dvh-56px)] gap-3">
                                    <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                                    <p className="text-xs text-zinc-400 font-medium">Loading Video Studio…</p>
                                </div>
                            }
                        >
                            <Studio />
                        </Suspense>
                    }
                />

                {/* Category Hubs & Settings */}
                <Route path="/settings" element={<Settings />} />
                <Route path="/category/:category" element={<CategoryHub />} />
                <Route path="/category/:category/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />
                <Route path="/category/:category/:toolId/:subRoute" element={<ProgrammaticToolView setActiveCategory={setActiveCategory} />} />

                {/* Direct /tools and /tool prefix aliases */}
                <Route path="/tools/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />
                <Route path="/tools/:toolId/:subRoute" element={<ProgrammaticToolView setActiveCategory={setActiveCategory} />} />
                <Route path="/tool/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />
                <Route path="/tool/:toolId/:subRoute" element={<ProgrammaticToolView setActiveCategory={setActiveCategory} />} />

                {/* Programmatic Converter Permutations */}
                <Route path="/convert/:slug" element={<ProgrammaticToolView setActiveCategory={setActiveCategory} />} />

                {/* Competitor Comparisons */}
                <Route path="/vs/:competitor" element={<Comparison />} />
                <Route
                    path="/canvas"
                    element={
                        <Suspense
                            fallback={
                                <div className="flex flex-col items-center justify-center min-h-[calc(100dvh-56px)] gap-3">
                                    <Loader2 className="text-indigo-400 animate-spin" size={24} />
                                    <p className="text-zinc-400 text-xs font-medium">Loading Infinite Canvas…</p>
                                </div>
                            }
                        >
                            <NodeCanvas />
                        </Suspense>
                    }
                />
                <Route path="/guides" element={<Guides />} />

                {/* Remove.bg Alternative Blog & Pillar */}
                <Route path="/blog/remove-bg-alternative" element={<RemoveBgAlternativeBlog />} />
                <Route path="/remove-bg-alternative" element={<RemoveBgAlternativeBlog />} />
                <Route path="/health" element={<ToolHealth />} />

                {/* Programmatic Sub-Routes (e.g. /image-converter/png-to-webp) */}
                <Route path="/:toolId/:subRoute" element={<ProgrammaticToolView setActiveCategory={setActiveCategory} />} />

                {/* Primary Tool Route */}
                <Route path="/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />

                {/* Catch-all fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </div>
    );

    // If loaded as an iframe embed (?embed=true), render tool with zero surrounding chrome
    if (isEmbed) {
        return (
            <div className="w-full min-h-screen bg-zinc-950 text-zinc-100 p-4">
                <Routes>
                    <Route path="/category/:category/:toolId/:subRoute" element={<ProgrammaticToolView />} />
                    <Route path="/category/:category/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />
                    <Route path="/tools/:toolId/:subRoute" element={<ProgrammaticToolView />} />
                    <Route path="/tools/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />
                    <Route path="/tool/:toolId/:subRoute" element={<ProgrammaticToolView />} />
                    <Route path="/tool/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />
                    <Route path="/convert/:slug" element={<ProgrammaticToolView />} />
                    <Route path="/:toolId/:subRoute" element={<ProgrammaticToolView />} />
                    <Route path="/:toolId" element={<ToolRenderer setActiveCategory={setActiveCategory} />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </div>
        );
    }

    if (isMobile) {
        return (
            <PendingFileProvider>
            <FocusedModeCtx.Provider value={{ focused: toolFocused, setFocused: setToolFocused }}>
            <MobileLayout
                activeCategory={activeCategory}
                setActiveCategory={setActiveCategory}
            >
                {content}

                {!isCanvasMode && <Feedback />}
            </MobileLayout>
            <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} tools={TOOLS} />
            </FocusedModeCtx.Provider>
            </PendingFileProvider>
        );
    }

    return (
        <PendingFileProvider>
        <FocusedModeCtx.Provider value={{ focused: toolFocused, setFocused: setToolFocused }}>
        <div className="flex flex-col h-screen overflow-hidden bg-background text-zinc-100 font-sans selection:bg-indigo-500/30">

            {/* Header — hidden in focused/presentation mode */}
            {!toolFocused && <header className="h-14 border-b border-white/[0.08] flex items-center justify-between px-4 md:px-6 bg-zinc-950/90 backdrop-blur-md z-40 shrink-0 gap-3">
                {/* Brand */}
                <Link
                    to="/"
                    className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0 rounded-xl px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <img src="/adopecanva-v2.svg" alt="AdopeCanva" width={32} height={32} className="w-8 h-8 rounded-lg transition-transform duration-150 group-hover:scale-105 shrink-0" style={{ filter: 'drop-shadow(0 4px 12px rgba(79, 70, 229, 0.35))' }} />
                    <span className="text-lg tracking-tight text-white hidden md:block font-unbounded font-semibold">
                        adopecanva<span className={`font-sans font-normal text-zinc-400 text-sm transition-opacity ml-2 ${isCanvasMode ? 'opacity-100' : 'opacity-0 hidden'}`}>| Canvas</span>
                    </span>
                </Link>

                {/* Categories Tabs - Center */}
                {!isCanvasMode && !isStudioMode ? (
                    <div className="flex-1 flex items-center justify-center min-w-0 overflow-hidden">
                        <SegmentedControl
                            ariaLabel="Tool categories"
                            value={activeCategory}
                            onChange={handleCategoryClick}
                            options={categories.map(cat => ({
                                id: cat,
                                label: cat === ToolCategory.DEV ? 'Dev' : cat,
                                icon: getCategoryIcon(cat),
                            }))}
                            itemClassName="lg:px-3"
                        />
                    </div>
                ) : isStudioMode ? (
                    <div id="studio-header-target" className="flex-1 flex items-center justify-center gap-4 min-w-0" />
                ) : (
                    <div className="flex-1 flex items-center justify-center min-w-0">
                        <span className="text-xs font-medium text-zinc-400 hidden sm:inline">
                            Infinite Node Pipeline · Chain tools with zero re-uploads
                        </span>
                    </div>
                )}

                {/* Right Controls: Command Palette + Feedback + Mode Switcher */}
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => setCommandOpen(true)}
                        title="Quick tool switcher (⌘K)"
                        aria-label="Open quick tool switcher"
                        className="hidden lg:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-white/[0.08] hover:border-indigo-500/35 text-xs text-zinc-400 hover:text-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                        <Search size={13} aria-hidden="true" />
                        <span className="hidden xl:inline">Jump</span>
                        <kbd className="text-[10px] font-mono text-zinc-400 bg-zinc-950 border border-white/10 px-1.5 py-0.5 rounded">⌘K</kbd>
                    </button>

                    <Feedback variant="header" />

                    <div className="bg-zinc-900/80 p-1 rounded-xl border border-white/[0.08] flex items-center">
                        <Link
                            to="/"
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-[background-color,color,border-color] duration-150 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${!isCanvasMode && !isStudioMode ? 'bg-indigo-500/15 border-indigo-500/30 text-white' : 'text-zinc-400 border-transparent hover:text-white'}`}
                        >
                            <LayoutGrid size={13} aria-hidden="true" />
                            <span className="hidden sm:inline">Tools</span>
                        </Link>
                        <Link
                            to="/canvas"
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-[background-color,color,border-color] duration-150 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${isCanvasMode ? 'bg-indigo-500/15 border-indigo-500/30 text-white' : 'text-zinc-400 border-transparent hover:text-white'}`}
                        >
                            <Workflow size={13} aria-hidden="true" />
                            <span className="hidden sm:inline">Canvas</span>
                        </Link>
                    </div>

                    <LocalPrivacyBadge />
                </div>
            </header>}

            {/* Main Content */}
            <main ref={mainRef} className="flex-1 relative bg-background overflow-y-auto">
                {content}
            </main>

            {/* Advertise panel — floats in the left whitespace */}
            {!isCanvasMode && !isStudioMode && !toolFocused && location.pathname === '/' && (
                <div className="hidden 2xl:block fixed top-20 pt-4 pl-4 opacity-85 hover:opacity-100 transition-opacity duration-200" style={{ left: '8px' }}>
                    <AdvertisePanel />
                </div>
            )}

            {/* Sponsors panel — floats in the right whitespace */}
            {!isCanvasMode && !isStudioMode && !toolFocused && location.pathname === '/' && (
                <div className="hidden 2xl:block fixed top-20 pt-4 pr-4 opacity-85 hover:opacity-100 transition-opacity duration-200" style={{ right: '24px' }}>
                    <SponsorsPanel />
                </div>
            )}

            {!isCanvasMode && !isStudioMode && !toolFocused && <BuyMeCoffee variant="floating" />}
            {!isCanvasMode && !isStudioMode && !toolFocused && <OpenSourceToast />}
            <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} tools={TOOLS} />
        </div>
        </FocusedModeCtx.Provider>
        </PendingFileProvider>
    );
};

export default App;