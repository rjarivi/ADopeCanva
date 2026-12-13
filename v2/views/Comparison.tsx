import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { TOOLS } from './Dashboard';
import { Check, X, Shield, ArrowRight, Lock } from 'lucide-react';
import { updateHeadTags, SITE_URL, SITE_NAME } from '../utils/seoHelper';

interface CompetitorData {
    name: string;
    title: string;
    h1: string;
    metaDesc: string;
    tagline: string;
    price: string;
    cloudUpload: string;
    accountRequired: string;
    watermarks: string;
    weaknesses: string[];
    strengths: string[];
    comparisonRows: { feature: string; competitor: string | boolean; adopecanva: string | boolean }[];
    faqs: { question: string; answer: string }[];
}

const COMPETITORS: Record<string, CompetitorData> = {
    adobe: {
        name: 'Adobe Creative Cloud / Express',
        title: 'Free Adobe Alternative Online - 100% In-Browser & Private',
        h1: 'AdopeCanva vs Adobe Creative Cloud: The Free In-Browser Alternative',
        metaDesc: 'Looking for a free Adobe alternative? AdopeCanva offers 60+ in-browser media utilities — image converters, video editors, PDF redactors, and GIF makers — with 0 server uploads, 0 subscriptions, and no signup.',
        tagline: 'Skip the $55/month subscription and 20GB downloads. Get instant media tools inside your browser.',
        price: '$54.99/mo (Creative Cloud) or $9.99/mo (Express)',
        cloudUpload: 'Yes (Mandatory cloud upload or heavy desktop install)',
        accountRequired: 'Mandatory Adobe ID & payment method',
        watermarks: 'Requires paid plan for premium exports',
        weaknesses: [
            'Expensive monthly recurring subscriptions ($240–$660/year)',
            'Heavy desktop installers that consume gigabytes of storage & RAM',
            'Mandatory account creation and credit card prompts',
            'Cloud uploads that expose sensitive corporate images and documents'
        ],
        strengths: [
            '100% Free Forever with no paywalls or hidden upsells',
            'Zero install needed — instant WebAssembly/Canvas processing in any browser',
            'Complete file privacy — your data never leaves your computer RAM',
            'Batch image conversion (AVIF, WebP, HEIC, PNG, JPG, BMP, ICO)'
        ],
        comparisonRows: [
            { feature: 'Price / Month', competitor: '$54.99/mo', adopecanva: '$0 Free Forever' },
            { feature: 'Account / Signup Required', competitor: 'Mandatory', adopecanva: 'Zero Signup (0s setup)' },
            { feature: 'Processing Location', competitor: 'Remote Cloud Servers', adopecanva: '100% Local Browser RAM' },
            { feature: 'Installation Required', competitor: '20GB+ Installers', adopecanva: 'Zero Install (Web-based)' },
            { feature: 'Image Converter (AVIF, WebP, HEIC)', competitor: 'Requires Photoshop/Bridge', adopecanva: 'Instant Batch Converter' },
            { feature: 'True PDF Redaction (Pixel-Burn)', competitor: 'Acrobat Pro Only ($19.99/mo)', adopecanva: 'Free In-Browser Tool' },
            { feature: 'Quick Video Editor & Trimmer', competitor: 'Premiere Pro ($239/yr)', adopecanva: 'Free Instant Trimmer' },
            { feature: 'Data Privacy & GDPR', competitor: 'Cloud Stored', adopecanva: '100% Private (No upload)' }
        ],
        faqs: [
            { question: 'Is AdopeCanva really a free alternative to Adobe?', answer: 'Yes. For fast everyday media tasks like converting image formats, trimming videos, editing GIFs, redacting PDFs, and formatting data, AdopeCanva gives you instant tools without Adobe subscriptions or heavy installs.' },
            { question: 'Do I need an account or credit card?', answer: 'No. You can use every single one of our 60+ tools instantly with zero registration.' },
            { question: 'How is AdopeCanva faster than Adobe Creative Cloud?', answer: 'AdopeCanva executes modern WebAssembly (Wasm) directly inside your web browser. You do not need to download multi-gigabyte apps or wait for cloud sync.' }
        ]
    },
    canva: {
        name: 'Canva',
        title: 'Free Canva Alternative - No Signup In-Browser Media Suite',
        h1: 'AdopeCanva vs Canva: The Fast, No-Signup Media Toolkit',
        metaDesc: 'Compare AdopeCanva against Canva. Access 60+ free image converters, mockup generators, background removers, video editors, and format shifters with zero paywalls, no login, and complete client-side privacy.',
        tagline: 'All the practical utilities you wish Canva gave you without a paywall or login prompt.',
        price: '$12.99/mo (Canva Pro) or restricted Free tier',
        cloudUpload: 'Yes (All assets saved on Canva cloud)',
        accountRequired: 'Mandatory Canva Login',
        watermarks: 'Free tier restricts high-res exports and premium tools',
        weaknesses: [
            'Aggressive paywalls on basic utility features (transparent PNG, format export)',
            'Forces you to create an account and log in just to convert or resize a file',
            'All your personal photos and design assets are uploaded and stored in the cloud',
            'Slow cloud rendering queues for video and animation exports'
        ],
        strengths: [
            '100% Free with all format exports unlocked (AVIF, WebP, PNG, SVG, PDF, ICO)',
            'No login or account needed — open the page and drop your file',
            'Local client-side execution — 0 latency and complete offline security',
            'Specialized developer and technical tools (SVG to Code, Markdown Creator, Code Formatter)'
        ],
        comparisonRows: [
            { feature: 'Cost for Full Features', competitor: '$12.99/mo (Canva Pro)', adopecanva: '$0 (100% Free)' },
            { feature: 'Signup / Login Required', competitor: 'Mandatory', adopecanva: 'None (Instant access)' },
            { feature: 'Transparent Background Export', competitor: 'Paywalled (Pro Only)', adopecanva: 'Free' },
            { feature: 'Format Support (AVIF, ICO, BMP, HEIC)', competitor: 'Limited', adopecanva: 'Full Matrix Supported' },
            { feature: 'Mockup Generator (iPhone, Mac, Window)', competitor: 'Limited Smartmockups', adopecanva: 'Full 3K Export Frame Suite' },
            { feature: 'File Privacy', competitor: 'Cloud Stored', adopecanva: '100% Client-Side In-Memory' },
            { feature: 'GIF & Video Trimmer', competitor: 'Requires Project Setup', adopecanva: 'Instant Drag & Drop' }
        ],
        faqs: [
            { question: 'Why choose AdopeCanva over Canva?', answer: 'Canva is great for complex templates, but if you need to quickly convert images, wrap a screenshot in a mockup, trim an audio track, or compress a GIF, Canva forces you through signups, paywalls, and slow cloud rendering. AdopeCanva solves it in 1 click.' },
            { question: 'Are export resolutions limited like Canva Free?', answer: 'No. You can export mockups at up to 3× retina resolution (3600×2700 px) and images at original full quality with zero watermarks.' }
        ]
    },
    ezgif: {
        name: 'Ezgif',
        title: 'Modern Ezgif Alternative - Ad-Free, Fast & In-Browser',
        h1: 'AdopeCanva vs Ezgif: Modern, Ad-Free Media Conversion',
        metaDesc: 'Compare AdopeCanva against Ezgif. Experience modern, dark-mode, ad-free image and video conversion with 0 server uploads, batch ZIP downloads, and instant WebAssembly rendering.',
        tagline: 'Say goodbye to 1990s web interfaces, slow server queues, and distracting pop-up ads.',
        price: 'Free (Ad-Supported)',
        cloudUpload: 'Yes (Files uploaded to remote servers)',
        accountRequired: 'No',
        watermarks: 'No',
        weaknesses: [
            'Cluttered layout with dozens of intrusive ads and tracking scripts',
            'Upload file size limits (often 35MB–50MB)',
            'Slow server-side processing queues during peak hours',
            'Outdated legacy user interface'
        ],
        strengths: [
            'Modern, sleek, dark-mode UI/UX with smooth micro-interactions',
            'Zero server uploads — files process at local GPU/CPU hardware speeds',
            'Batch processing with one-click ZIP download',
            '60+ complementary tools including PDF, Audio, and Developer utilities'
        ],
        comparisonRows: [
            { feature: 'Interface & Design', competitor: 'Cluttered Legacy Layout', adopecanva: 'Modern Dark Glassmorphism' },
            { feature: 'Ad Density', competitor: 'Heavy Banner Ads', adopecanva: 'Clean & Distraction-Free' },
            { feature: 'Processing Engine', competitor: 'Remote Server Queues', adopecanva: 'Local WebAssembly & Canvas' },
            { feature: 'Batch ZIP Export', competitor: 'Limited', adopecanva: 'Full Multi-file ZIP Export' },
            { feature: 'File Size Limits', competitor: 'Strict 35–50MB Limits', adopecanva: 'Handled by Local RAM' },
            { feature: 'Video & Audio Suite', competitor: 'GIF / Video Only', adopecanva: '60+ Omnitool Suite' }
        ],
        faqs: [
            { question: 'Is AdopeCanva faster than Ezgif?', answer: 'Yes! Because AdopeCanva does not upload your files to remote servers, conversion starts the millisecond you drop your file without waiting for network transfers.' }
        ]
    },
    'remove-bg': {
        name: 'Remove.bg',
        title: 'Free Remove.bg Alternative: 100% In-Browser & Private BG Remover',
        h1: 'AdopeCanva vs Remove.bg: The 100% Private, Zero-Cost In-Browser Alternative',
        metaDesc: 'Looking for a free Remove.bg alternative? AdopeCanva provides instant on-device AI background removal with 0 server uploads, no credit paywalls, and unlimited full-resolution transparent PNG downloads.',
        tagline: 'Skip the expensive credit packs, low-res preview traps, and server uploads. Remove image backgrounds locally in your browser with 100% privacy.',
        price: 'From $0.20 – $1.99 per image or subscription (Free tier limited to 0.25MP)',
        cloudUpload: 'Yes (Mandatory upload to third-party cloud servers)',
        accountRequired: 'Mandatory account & paid credits for full-res downloads',
        watermarks: 'Free tier downscales to 612×408 px thumbnail',
        weaknesses: [
            'Expensive pay-per-credit system charging up to $1.99 per high-res cutout',
            'Severe quality downgrade on free tier (limited to 0.25MP preview)',
            'Mandatory cloud upload that exposes private photos and client assets to remote servers',
            'Service shutdowns, changing terms of service, and strict rate limits'
        ],
        strengths: [
            '100% Free Forever with unlimited full-resolution transparent PNG exports',
            'Runs locally on your device via ONNX WebAssembly (Transformers.js MODNet)',
            'Absolute zero-upload privacy — your photos never leave your device RAM',
            'No account, signup, credit card, or API key required'
        ],
        comparisonRows: [
            { feature: 'Price / High-Res Cutout', competitor: '$0.20 – $1.99 per image', adopecanva: '$0 Free Forever (Unlimited)' },
            { feature: 'Free Tier Resolution', competitor: 'Low-res 0.25MP preview (612×408)', adopecanva: 'Full Source Resolution (Up to 4K+)' },
            { feature: 'Processing Architecture', competitor: 'Remote Cloud Servers (Uploads required)', adopecanva: '100% On-Device Neural Matting (WASM)' },
            { feature: 'Data Privacy & GDPR', competitor: 'Photos processed & stored on third-party cloud', adopecanva: 'Zero-Knowledge (Never leaves your browser)' },
            { feature: 'Account / Sign-in Required', competitor: 'Mandatory for HD downloads', adopecanva: 'None (Instant 1-click execution)' },
            { feature: 'Offline Support', competitor: 'No (Fails without internet)', adopecanva: 'Yes (Cached locally via browser cache)' },
            { feature: 'Commercial Usage', competitor: 'Restricted without commercial plan', adopecanva: '100% Royalty-Free for commercial use' },
            { feature: 'Integrated Suite', competitor: 'Single-purpose background removal only', adopecanva: '60+ Integrated Image, Video & Audio Tools' }
        ],
        faqs: [
            { question: 'Why is AdopeCanva the best alternative to Remove.bg?', answer: 'Remove.bg charges expensive fees for high-resolution images and forces you to upload your sensitive photos to remote servers. AdopeCanva gives you the same high-precision neural matting directly inside your browser via WebAssembly — 100% free, unlimited, and totally private.' },
            { question: 'Does AdopeCanva compress or downscale my images like Remove.bg does?', answer: 'No. While Remove.bg caps free users at tiny 0.25-megapixel previews, AdopeCanva exports your cutout at full source resolution with a crystal-clear 32-bit alpha channel transparent PNG.' },
            { question: 'How can AdopeCanva run neural background removal for free without an API key?', answer: 'We compile modern computer vision neural networks (MODNet) into ONNX WebAssembly and run inference locally on your device hardware (CPU/GPU). Because no expensive cloud servers are needed to process your pixels, we can offer it 100% free with no subscriptions.' }
        ]
    }
};

COMPETITORS.removebg = COMPETITORS['remove-bg'];

export const Comparison: React.FC = () => {
    const { competitor } = useParams();

    const normalizedSlug = (competitor || 'adobe').toLowerCase().replace('-alternative', '').replace('vs-', '');
    const data: CompetitorData = COMPETITORS[normalizedSlug] || COMPETITORS.adobe;

    useEffect(() => {
        const canonicalUrl = `${SITE_URL}/vs/${normalizedSlug}`;
        
        updateHeadTags({
            title: `${data.title} | ${SITE_NAME}`,
            description: data.metaDesc,
            canonicalUrl,
            keywords: [
                `${normalizedSlug} alternative`,
                `adobe alternative`,
                `canva alternative`,
                `adobe image converter`,
                `canva image tools`,
                `free online image converter`,
                `adopecanva vs ${data.name.toLowerCase()}`
            ],
            schemas: [
                {
                    '@context': 'https://schema.org',
                    '@type': 'Article',
                    'headline': data.h1,
                    'description': data.metaDesc,
                    'author': { '@type': 'Organization', 'name': SITE_NAME, 'url': SITE_URL },
                    'publisher': { '@type': 'Organization', 'name': SITE_NAME, 'url': SITE_URL },
                    'mainEntityOfPage': canonicalUrl
                },
                {
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    'mainEntity': data.faqs.map(faq => ({
                        '@type': 'Question',
                        'name': faq.question,
                        'acceptedAnswer': {
                            '@type': 'Answer',
                            'text': faq.answer
                        }
                    }))
                },
                {
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    'itemListElement': [
                        { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE_URL },
                        { '@type': 'ListItem', 'position': 2, 'name': `AdopeCanva vs ${data.name}`, 'item': canonicalUrl }
                    ]
                }
            ]
        });
    }, [normalizedSlug, data]);

    return (
        <div className="min-h-screen bg-[#09090b] text-zinc-100 py-14 px-4 md:px-8">
            <div className="max-w-5xl mx-auto space-y-14 animate-fade-in">
                {/* Header & Hero */}
                <div className="text-center space-y-4 max-w-3xl mx-auto">
                    <h1 className="text-3xl md:text-5xl font-bold text-white tracking-tight font-unbounded leading-tight">
                        {data.h1}
                    </h1>

                    <p className="text-base md:text-lg text-zinc-400">
                        {data.tagline}
                    </p>
                </div>

                {/* Quick Side-by-Side Highlights */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Competitor Box */}
                    <div className="bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-6 md:p-7 space-y-5">
                        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                            <div>
                                <span className="text-xs font-medium text-zinc-400">Cloud alternative</span>
                                <h3 className="text-lg font-semibold text-zinc-200 mt-0.5">{data.name}</h3>
                            </div>
                            <div className="p-2.5 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20">
                                <Lock size={18} aria-hidden="true" />
                            </div>
                        </div>

                        <ul className="space-y-3 text-sm text-zinc-400">
                            {data.weaknesses.map((w, idx) => (
                                <li key={idx} className="flex items-start gap-2.5">
                                    <X className="text-red-400 shrink-0 mt-0.5" size={16} aria-hidden="true" />
                                    <span>{w}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* AdopeCanva Box */}
                    <div className="bg-zinc-900/70 border border-indigo-500/30 rounded-2xl p-6 md:p-7 space-y-5">
                        <div className="flex items-center justify-between pb-4 border-b border-indigo-500/20">
                            <div>
                                <span className="text-xs font-medium text-indigo-300">Client-side suite</span>
                                <h3 className="text-lg font-semibold text-white mt-0.5">AdopeCanva</h3>
                            </div>
                            <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                                <Shield size={18} aria-hidden="true" />
                            </div>
                        </div>

                        <ul className="space-y-3 text-sm text-zinc-200">
                            {data.strengths.map((s, idx) => (
                                <li key={idx} className="flex items-start gap-2.5">
                                    <Check className="text-emerald-400 shrink-0 mt-0.5" size={16} aria-hidden="true" />
                                    <span className="font-medium">{s}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Feature Comparison Matrix Table */}
                <div className="space-y-5">
                    <div className="text-center space-y-1.5">
                        <h2 className="text-2xl md:text-3xl font-bold text-white font-unbounded">Feature comparison</h2>
                        <p className="text-sm text-zinc-400">Side-by-side breakdown of {data.name} and AdopeCanva</p>
                    </div>

                    <div className="bg-zinc-900/50 rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-zinc-900 border-b border-white/[0.08]">
                                        <th className="py-3.5 px-5 text-xs font-semibold text-zinc-400">Capability</th>
                                        <th className="py-3.5 px-5 text-xs font-semibold text-zinc-400 text-center">{data.name}</th>
                                        <th className="py-3.5 px-5 text-xs font-semibold text-indigo-300 text-center bg-indigo-500/10">AdopeCanva</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.06] text-sm">
                                    {data.comparisonRows.map((row, i) => (
                                        <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                                            <td className="py-3.5 px-5 text-zinc-200 font-medium">{row.feature}</td>
                                            <td className="py-3.5 px-5 text-center text-zinc-400 tabular-nums">
                                                {typeof row.competitor === 'boolean' ? (
                                                    row.competitor ? <Check className="mx-auto text-emerald-400" size={17} /> : <X className="mx-auto text-zinc-500" size={17} />
                                                ) : (
                                                    <span>{row.competitor}</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-5 text-center font-semibold text-white bg-indigo-500/[0.04] tabular-nums">
                                                {typeof row.adopecanva === 'boolean' ? (
                                                    row.adopecanva ? <Check className="mx-auto text-emerald-400" size={17} /> : <X className="mx-auto text-red-400" size={17} />
                                                ) : (
                                                    <span className="text-indigo-200">{row.adopecanva}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Popular Alternatives Quick Links */}
                <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-zinc-400 text-center">Compare other tools</h3>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {[
                            { slug: 'remove-bg', label: 'vs Remove.bg' },
                            { slug: 'adobe', label: 'vs Adobe Creative Cloud' },
                            { slug: 'canva', label: 'vs Canva Pro' },
                            { slug: 'ezgif', label: 'vs Ezgif' }
                        ].map(comp => (
                            <Link
                                key={comp.slug}
                                to={`/vs/${comp.slug}`}
                                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${normalizedSlug === comp.slug ? 'bg-indigo-500/15 border-indigo-500/35 text-white' : 'bg-zinc-900/60 border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20'}`}
                            >
                                {comp.label}
                            </Link>
                        ))}
                    </div>
                </div>

                {/* FAQ Accordions for Rich Snippets */}
                <div className="space-y-5">
                    <h2 className="text-2xl font-bold text-white font-unbounded text-center">Frequently asked questions</h2>
                    <div className="space-y-3 max-w-3xl mx-auto">
                        {data.faqs.map((faq, idx) => (
                            <details key={idx} className="group p-5 rounded-2xl bg-zinc-900/50 border border-white/[0.08] open:border-indigo-500/35 transition-colors">
                                <summary className="font-semibold text-zinc-200 cursor-pointer list-none flex items-center justify-between text-base">
                                    <span>{faq.question}</span>
                                    <span className="text-indigo-400 text-lg group-open:rotate-45 transition-transform duration-150" aria-hidden="true">+</span>
                                </summary>
                                <p className="mt-3 text-sm text-zinc-400 leading-relaxed pl-0.5">
                                    {faq.answer}
                                </p>
                            </details>
                        ))}
                    </div>
                </div>

                {/* Call to Action Banner */}
                <div className="text-center py-10 px-6 bg-zinc-900/60 rounded-2xl border border-white/[0.08] space-y-5">
                    <h2 className="text-2xl md:text-3xl font-bold text-white font-unbounded">
                        Open the browser-native tool suite
                    </h2>
                    <p className="text-sm md:text-base text-zinc-400 max-w-xl mx-auto">
                        No signup, no installs, and all files stay in local browser memory.
                    </p>
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2.5 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl font-semibold text-sm border border-indigo-400/20 active:scale-[0.97] transition-[background-color,transform] duration-150 ease-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                        <span>Browse all tools</span>
                        <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                </div>
            </div>
        </div>
    );
};
