import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { TOOLS } from './Dashboard';
import { Search, BookOpen, ArrowRight, ExternalLink, Shield } from 'lucide-react';

import { updateHeadTags, SITE_URL, SITE_NAME } from '../utils/seoHelper';

export const Guides: React.FC = () => {
    const [searchQuery, setSearchQuery] = useState('');

    React.useEffect(() => {
        const canonicalUrl = `${SITE_URL}/guides`;
        const title = 'Comprehensive How-To Guides & Tutorials for Online Creative & Developer Tools';
        const description = 'Explore step-by-step guides on video trimming, background removal, PDF redaction, audio conversion, and format optimization with 100% private in-browser tools.';

        updateHeadTags({
            title: `${title} | A Dope Canva`,
            description,
            canonicalUrl,
            keywords: ['how to edit video online', 'how to convert png to webp', 'how to redact pdf', 'in-browser tutorials', 'adopecanva guides'],
            schemas: [
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    'name': title,
                    'description': description,
                    'url': canonicalUrl,
                    'publisher': { '@type': 'Organization', 'name': SITE_NAME, 'url': SITE_URL }
                },
                {
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    'itemListElement': [
                        { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE_URL },
                        { '@type': 'ListItem', 'position': 2, 'name': 'Guides', 'item': canonicalUrl }
                    ]
                }
            ]
        });
    }, []);

    // Filter tools that have guide content
    const guidedTools = TOOLS.filter(t => !t.comingSoon && t.guideTitle && t.guideContent);

    const filteredTools = guidedTools.filter(t =>
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.guideTitle && t.guideTitle.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (t.guideContent && t.guideContent.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    return (
        <div className="max-w-6xl mx-auto px-6 py-12 animate-fade-in space-y-10">
            {/* Header Section */}
            <div className="text-center space-y-4">
                <h1 className="text-3xl md:text-5xl font-bold tracking-tight font-unbounded text-white">
                    How-To Guides
                </h1>
                <p className="text-base text-zinc-400 max-w-2xl mx-auto">
                    Step-by-step workflows for editing video, cropping images, redacting PDFs, and converting media locally in your browser.
                </p>

                {/* Search Bar */}
                <div className="max-w-md mx-auto relative pt-2">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 translate-y-1 text-zinc-400" size={16} aria-hidden="true" />
                    <input
                        type="search"
                        aria-label="Filter guides"
                        placeholder="Filter guides…"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-zinc-900/70 border border-white/10 focus-visible:border-indigo-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 rounded-xl pl-11 pr-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors"
                    />
                </div>
            </div>

            {/* Featured Cornerstone Guide */}
            {(!searchQuery || 'remove.bg background remover alternative'.includes(searchQuery.toLowerCase())) && (
                <Link
                    to="/remove-bg-alternative"
                    className="block rounded-2xl p-6 md:p-8 bg-zinc-900/70 border border-indigo-500/30 hover:border-indigo-500/50 hover:bg-zinc-900 transition-[background-color,border-color,transform] duration-150 ease-settle group hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                        <div className="space-y-2.5 max-w-2xl">
                            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                                <Shield size={13} aria-hidden="true" /> On-device neural matting
                            </span>
                            <h2 className="text-xl md:text-2xl font-bold text-white font-unbounded group-hover:text-indigo-200 transition-colors">
                                Free Remove.bg Alternative: Full-Resolution PNGs in Your Browser
                            </h2>
                            <p className="text-sm text-zinc-400 leading-relaxed">
                                How client-side WebAssembly isolates subjects with zero file uploads and exports full-resolution transparent PNGs.
                            </p>
                        </div>
                        <div className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 group-hover:bg-indigo-500 text-white font-semibold text-xs border border-indigo-400/20 transition-colors">
                            <span>Read guide</span>
                            <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                        </div>
                    </div>
                </Link>
            )}

            {/* Guides Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredTools.map(tool => {
                    const Icon = tool.icon;
                    return (
                        <div
                            key={tool.id}
                            className="bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between hover:border-indigo-500/35 hover:bg-zinc-900/80 transition-[background-color,border-color] duration-150 group"
                        >
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2 bg-zinc-950 rounded-xl border border-white/[0.08] text-zinc-300 group-hover:text-indigo-300 group-hover:border-indigo-500/30 transition-colors">
                                            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                                        </div>
                                        <span className="text-xs font-medium text-zinc-400 bg-zinc-950/80 px-2.5 py-0.5 rounded-md border border-white/[0.08]">
                                            {tool.category}
                                        </span>
                                    </div>
                                    <Link
                                        to={`/${tool.id}`}
                                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                        aria-label={`Open ${tool.title}`}
                                        title={`Open ${tool.title}`}
                                    >
                                        <ExternalLink size={15} aria-hidden="true" />
                                    </Link>
                                </div>

                                <div className="space-y-1.5">
                                    <h2 className="text-lg font-semibold text-zinc-100 group-hover:text-white transition-colors">
                                        {tool.guideTitle || `How to use ${tool.title}`}
                                    </h2>
                                    <p className="text-sm text-zinc-400 leading-relaxed line-clamp-4">
                                        {tool.guideContent}
                                    </p>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-white/[0.06] mt-5 flex items-center justify-between">
                                <Link
                                    to={`/${tool.id}`}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 hover:text-indigo-300 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                    Open tool
                                    <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                                </Link>
                                <span className="text-xs text-zinc-500 font-mono">
                                    /{tool.id}
                                </span>
                            </div>
                        </div>
                    );
                })}

                {filteredTools.length === 0 && (
                    <div className="col-span-full flex flex-col items-center justify-center py-16 text-zinc-400">
                        <BookOpen size={32} className="text-zinc-500 mb-3" aria-hidden="true" />
                        <p className="text-base font-semibold text-zinc-200">No guides found</p>
                        <p className="text-sm text-zinc-400 text-center max-w-xs mt-1">
                            Try filtering by “image” or “pdf”.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};
