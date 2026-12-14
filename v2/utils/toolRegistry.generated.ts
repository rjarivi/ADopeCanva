// GENERATED — do not edit. Run `npm run registry:build`.
// Source of truth: tools/<id>/manifest.json + tools/<id>/index.tsx
import { lazy, createElement } from 'react';
import { ArrowRightLeft, AudioLines, AudioWaveform, Binary, Box, Captions, ChefHat, Clock, Code, Contrast, Crop, Edit3, Eraser, EyeOff, FileArchive, FileAudio, FileCode2, FileDown, FileJson, FilePenLine, FileSearch, FileSpreadsheet, FileText, FileVideo, Film, GitCompare, Image as ImageIcon, Images, Layers, ListMusic, Maximize2, Minimize2, MonitorDown, Music, Palette, PenTool, Pipette, QrCode, Receipt, RefreshCcw, Regex, Scale, Scissors, ShieldCheck, Smartphone, SplitSquareHorizontal, Stamp, Table2, Type, Video } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MarkdownCreatorIcon } from '../components/icons/MarkdownCreatorIcon';
import type { ToolItem } from '../types';
import { ToolCategory } from '../types';

const imageconverterTool = lazy(() => import('../tools/image-converter/index'));
const quickvideoeditorTool = lazy(() => import('../tools/quick-video-editor/index'));
const gifeditorTool = lazy(() => import('../tools/gif-editor/index'));
const audioconverterTool = lazy(() => import('../tools/audio-converter/index'));
const universaldocconverterTool = lazy(() => import('../tools/universal-doc-converter/index'));
const texttoolsTool = lazy(() => import('../tools/text-tools/index'));
const mockupgeneratorTool = lazy(() => import('../tools/mockup-generator/index'));
const imageeditorTool = lazy(() => import('../tools/image-editor/index'));
const bgremoverTool = lazy(() => import('../tools/bg-remover/index'));
const videotogifTool = lazy(() => import('../tools/video-to-gif/index'));
const audiotrimmerTool = lazy(() => import('../tools/audio-trimmer/index'));
const signaturegeneratorTool = lazy(() => import('../tools/signature-generator/index'));
const htmltoimageTool = lazy(() => import('../tools/html-to-image/index'));
const spreadsheettoolsTool = lazy(() => import('../tools/spreadsheet-tools/index'));
const gifcompressorTool = lazy(() => import('../tools/gif-compressor/index'));
const videotrimmerTool = lazy(() => import('../tools/video-trimmer/index'));
const videoconverterTool = lazy(() => import('../tools/video-converter/index'));
const videocompressorTool = lazy(() => import('../tools/video-compressor/index'));
const gifmakerTool = lazy(() => import('../tools/gif-maker/index'));
const audioreplaceTool = lazy(() => import('../tools/audio-replace/index'));
const imagecompressorTool = lazy(() => import('../tools/image-compressor/index'));
const imagecropperTool = lazy(() => import('../tools/image-cropper/index'));
const audiomergerTool = lazy(() => import('../tools/audio-merger/index'));
const audiowaveformTool = lazy(() => import('../tools/audio-waveform/index'));
const audioextractorTool = lazy(() => import('../tools/audio-extractor/index'));
const pdftoolsTool = lazy(() => import('../tools/pdf-tools/index'));
const pdfwatermarkTool = lazy(() => import('../tools/pdf-watermark/index'));
const universalconverterTool = lazy(() => import('../tools/universal-converter/index'));
const markdowncreatorTool = lazy(() => import('../tools/markdown-creator/index'));
const apngmakerTool = lazy(() => import('../tools/apng-maker/index'));
const imagetoicoTool = lazy(() => import('../tools/image-to-ico/index'));
const videotoapngTool = lazy(() => import('../tools/video-to-apng/index'));
const giftoapngTool = lazy(() => import('../tools/gif-to-apng/index'));
const apngtogifTool = lazy(() => import('../tools/apng-to-gif/index'));
const apngtowebpTool = lazy(() => import('../tools/apng-to-webp/index'));
const apngtomp4Tool = lazy(() => import('../tools/apng-to-mp4/index'));
const mngtoapngTool = lazy(() => import('../tools/mng-to-apng/index'));
const webpmakerTool = lazy(() => import('../tools/webp-maker/index'));
const videotowebpTool = lazy(() => import('../tools/video-to-webp/index'));
const giftowebpTool = lazy(() => import('../tools/gif-to-webp/index'));
const jpgtowebpTool = lazy(() => import('../tools/jpg-to-webp/index'));
const pngtowebpTool = lazy(() => import('../tools/png-to-webp/index'));
const aviftowebpTool = lazy(() => import('../tools/avif-to-webp/index'));
const webptogifTool = lazy(() => import('../tools/webp-to-gif/index'));
const webptojpgTool = lazy(() => import('../tools/webp-to-jpg/index'));
const webptopngTool = lazy(() => import('../tools/webp-to-png/index'));
const webptomp4Tool = lazy(() => import('../tools/webp-to-mp4/index'));
const codeformatterTool = lazy(() => import('../tools/code-formatter/index'));
const textcleanerTool = lazy(() => import('../tools/text-cleaner/index'));
const pdftotextTool = lazy(() => import('../tools/pdf-to-text/index'));
const texttopdfTool = lazy(() => import('../tools/text-to-pdf/index'));
const textutilitiesTool = lazy(() => import('../tools/text-utilities/index'));
const imageresizerTool = lazy(() => import('../tools/image-resizer/index'));
const pdftojpgTool = lazy(() => import('../tools/pdf-to-jpg/index'));
const pdfredactTool = lazy(() => import('../tools/pdf-redact/index'));
const svgconverterTool = lazy(() => import('../tools/svg-converter/index'));
const svgtocodeTool = lazy(() => import('../tools/svg-to-code/index'));
const textcompareTool = lazy(() => import('../tools/text-compare/index'));
const gradientcreatorTool = lazy(() => import('../tools/gradient-creator/index'));
const colortoolTool = lazy(() => import('../tools/color-tool/index'));
const filetomarkdownTool = lazy(() => import('../tools/file-to-markdown/index'));
const fontpreviewerTool = lazy(() => import('../tools/font-previewer/index'));
const imagesplitterTool = lazy(() => import('../tools/image-splitter/index'));
const socialmockupcheckerTool = lazy(() => import('../tools/social-mockup-checker/index'));
const paletteextractorTool = lazy(() => import('../tools/palette-extractor/index'));
const exifstripperTool = lazy(() => import('../tools/exif-stripper/index'));
const base64urltoolkitTool = lazy(() => import('../tools/base64-url-toolkit/index'));
const csseffectsgeneratorTool = lazy(() => import('../tools/css-effects-generator/index'));
const csvstudioTool = lazy(() => import('../tools/csv-studio/index'));
const fileinspectorTool = lazy(() => import('../tools/file-inspector/index'));
const imagestopdfTool = lazy(() => import('../tools/images-to-pdf/index'));
const invoicegeneratorTool = lazy(() => import('../tools/invoice-generator/index'));
const jsonformatterTool = lazy(() => import('../tools/json-formatter/index'));
const localtranscribeTool = lazy(() => import('../tools/local-transcribe/index'));
const localttsTool = lazy(() => import('../tools/local-tts/index'));
const pdfeditorTool = lazy(() => import('../tools/pdf-editor/index'));
const qrgeneratorTool = lazy(() => import('../tools/qr-generator/index'));
const reciperunnerTool = lazy(() => import('../tools/recipe-runner/index'));
const regextesterTool = lazy(() => import('../tools/regex-tester/index'));
const securitytoolkitTool = lazy(() => import('../tools/security-toolkit/index'));
const timestampuuidTool = lazy(() => import('../tools/timestamp-uuid/index'));
const unitconverterTool = lazy(() => import('../tools/unit-converter/index'));
const videoframeextractorTool = lazy(() => import('../tools/video-frame-extractor/index'));
const wcagcontrastcheckerTool = lazy(() => import('../tools/wcag-contrast-checker/index'));
const zipstudioTool = lazy(() => import('../tools/zip-studio/index'));

export const GENERATED_TOOLS: ToolItem[] = [
    { ...{
    "id": "image-converter",
    "title": "Image Converter",
    "description": "Batch convert images between PNG, JPG, and WebP.",
    "popular": true,
    "guideTitle": "How to batch convert images for web optimization",
    "guideContent": "Converting images to modern formats like WebP can significantly improve your website loading speed. Our batch converter allows you to transform multiple PNGs or JPGs into optimized WebP files instantly, ensuring high quality with smaller file sizes.",
    "faqs": [
        {
            "question": "What formats can I convert?",
            "answer": "You can convert between PNG, JPG, WebP, and more."
        },
        {
            "question": "Is there a file size limit?",
            "answer": "The tool handles large files, but browser memory limits apply (typically up to 100MB per file)."
        }
    ],
    "specs": [
        {
            "label": "Input Formats",
            "value": "PNG, JPG, WebP, AVIF, BMP"
        },
        {
            "label": "Output Formats",
            "value": "PNG, JPG, WebP"
        },
        {
            "label": "Batch Support",
            "value": "Yes, multi-file select"
        }
    ],
    "privacyNotes": "Files are processed locally using your browser. No images are uploaded to any server.",
    "category": ToolCategory.IMAGE
}, icon: RefreshCcw, component: createElement(imageconverterTool) },
    { ...{
    "id": "quick-video-editor",
    "title": "Quick Video Editor",
    "description": "Edit videos with trim, speed, and aspect ratio controls.",
    "popular": true,
    "guideTitle": "How to quickly edit videos without complex software",
    "guideContent": "Our Quick Video Editor is designed for rapid tasks like trimming, adjusting speed, or changing aspect ratios. Perfect for social media creators who need to polish a clip in seconds without waiting for cloud uploads.",
    "faqs": [
        {
            "question": "Can I speed up videos?",
            "answer": "Yes, you can speed up or slow down your clips (0.5x to 2x speed)."
        },
        {
            "question": "Does it support cropping?",
            "answer": "Yes, you can crop to social media dimensions like 9:16 or 1:1."
        }
    ],
    "specs": [
        {
            "label": "Tools",
            "value": "Trim, Speed, Crop, Rotate"
        },
        {
            "label": "Engine",
            "value": "FFmpeg WASM"
        },
        {
            "label": "Resolution",
            "value": "Supports up to 4K"
        }
    ],
    "privacyNotes": "Your creative content is processed locally and never uploaded.",
    "category": ToolCategory.VIDEO
}, icon: Film, component: createElement(quickvideoeditorTool) },
    { ...{
    "id": "gif-editor",
    "title": "GIF Editor",
    "description": "Trim, crop, and add text to GIFs.",
    "popular": true,
    "guideTitle": "How to trim and crop animated GIFs",
    "guideContent": "Perfect your animations by removing unwanted frames or focusing on a specific area. Our GIF Editor lets you trim the start and end of any GIF with frame precision, ensuring your loops are seamless and engaging.",
    "faqs": [
        {
            "question": "Can I add text to a GIF?",
            "answer": "Yes, the editor allows adding customizable text layers to your animations."
        },
        {
            "question": "Does editing reduce GIF quality?",
            "answer": "We use high-quality dithering algorithms to maintain visual integrity during re-encoding."
        }
    ],
    "specs": [
        {
            "label": "Frame Limit",
            "value": "Up to 200 frames per GIF"
        },
        {
            "label": "Tools",
            "value": "Trim, Crop, Resize, Annotate"
        },
        {
            "label": "Dithering",
            "value": "Floyd-Steinberg enabled"
        }
    ],
    "privacyNotes": "GIF frame extraction and re-assembly are done locally via WebAssembly.",
    "category": ToolCategory.IMAGE
}, icon: Edit3, component: createElement(gifeditorTool) },
    { ...{
    "id": "audio-converter",
    "title": "Audio Converter",
    "description": "Convert between MP3, WAV, AAC formats.",
    "popular": true,
    "guideTitle": "Convert high-quality audio files instantly",
    "guideContent": "Convert your music and voice recordings between all major formats. Whether you need a small MP3 for sharing or a lossless WAV for production, our converter handles the processing with high-fidelity sample rates.",
    "faqs": [
        {
            "question": "Can I convert multiple files at once?",
            "answer": "Yes, you can select multiple audio files for batch conversion."
        },
        {
            "question": "Is the quality preserved?",
            "answer": "Yes, we provide options for high bitrate (up to 320kbps) to ensure minimal loss during conversion."
        }
    ],
    "specs": [
        {
            "label": "Supported Formats",
            "value": "MP3, WAV, AAC, OGG, FLAC"
        },
        {
            "label": "Bitrate Options",
            "value": "128k, 192k, 256k, 320k"
        },
        {
            "label": "Engine",
            "value": "FFmpeg.wasm"
        }
    ],
    "privacyNotes": "Your audio files are processed locally. Perfect for sensitive voice memos or unreleased tracks.",
    "category": ToolCategory.AUDIO
}, icon: Music, component: createElement(audioconverterTool) },
    { ...{
    "id": "universal-doc-converter",
    "title": "Universal Doc Converter",
    "description": "Convert Word, Markdown, HTML, and Images to PDF/HTML.",
    "popular": true,
    "guideTitle": "Convert any document to PDF or HTML",
    "guideContent": "Easily transform Word documents, Markdown files, or plain text into polished PDFs or clean HTML code. Our universal converter maintains formatting and structure, making it ideal for creating resumes, reports, or web content.",
    "faqs": [
        {
            "question": "Does it support Markdown?",
            "answer": "Yes, it perfectly converts Markdown syntax into styled PDF or HTML output."
        },
        {
            "question": "Can I convert images to PDF?",
            "answer": "Yes, you can upload images to generate an image-only PDF document."
        }
    ],
    "specs": [
        {
            "label": "Engine",
            "value": "jsPDF & Marked"
        },
        {
            "label": "Output",
            "value": "PDF, HTML"
        },
        {
            "label": "Styles",
            "value": "Modern document presets"
        }
    ],
    "privacyNotes": "Document parsing and PDF generation happen 100% client-side.",
    "category": ToolCategory.DOCS
}, icon: ArrowRightLeft, component: createElement(universaldocconverterTool) },
    { ...{
    "id": "text-tools",
    "title": "Fancy Text Generator",
    "description": "Generate stylish unicode text for social media.",
    "popular": true,
    "guideTitle": "Create stylish text for Instagram and social media",
    "guideContent": "Stand out on social media with unique fonts and stylish unicode characters. Simply type your text, and our generator will provide dozens of creative variations that you can copy and paste directly into your bio, captions, or tweets.",
    "faqs": [
        {
            "question": "Do these fonts work everywhere?",
            "answer": "Yes, they use standard Unicode characters that are supported by most modern platforms and apps."
        },
        {
            "question": "Are there any weird symbols?",
            "answer": "We offer a wide variety, from professional-looking bolds to decorative flourishes."
        }
    ],
    "specs": [
        {
            "label": "Styles",
            "value": "50+ Aesthetic font styles"
        },
        {
            "label": "Output",
            "value": "Unicode-based text"
        },
        {
            "label": "Clipboard",
            "value": "One-click copy support"
        }
    ],
    "privacyNotes": "Text transformations are performed using client-side JavaScript mappings.",
    "category": ToolCategory.TEXT
}, icon: Type, component: createElement(texttoolsTool) },
    { ...{
    "id": "mockup-generator",
    "title": "Mockup Generator",
    "description": "Drop your screenshot into a cinematic device frame — iPhone, Android, iPad, MacBook, Browser, or Window.",
    "popular": true,
    "guideTitle": "How to create device mockups from screenshots",
    "guideContent": "Upload any screenshot and instantly wrap it in a polished device frame. Choose from iPhone 15 Pro, Android, iPad Pro, MacBook, browser window, or app window frames. Customize the frame finish, pick a background gradient, toggle the drop shadow, and export at up to 3× resolution — all client-side with no uploads required.",
    "faqs": [
        {
            "question": "What image formats are supported?",
            "answer": "PNG, JPG, and WebP screenshots are all supported. Any aspect ratio will be cover-fitted to the device screen."
        },
        {
            "question": "Can I export with a transparent background?",
            "answer": "Yes — choose the \"None\" background preset and export as PNG to get a transparent background behind the device frame."
        },
        {
            "question": "What does the export scale mean?",
            "answer": "1× outputs 1200×900 px, 2× outputs 2400×1800 px, and 3× outputs 3600×2700 px. Use 2× or 3× for sharp, retina-quality images."
        },
        {
            "question": "Is my screenshot uploaded anywhere?",
            "answer": "No — all rendering happens locally in your browser using the Canvas API. Your screenshots never leave your device."
        }
    ],
    "specs": [
        {
            "label": "Input",
            "value": "PNG, JPG, WebP"
        },
        {
            "label": "Output",
            "value": "PNG"
        },
        {
            "label": "Devices",
            "value": "iPhone 15 Pro, Android, iPad Pro, MacBook, Browser, App Window"
        },
        {
            "label": "Max resolution",
            "value": "3× (3600 × 2700 px)"
        },
        {
            "label": "Engine",
            "value": "Canvas API (client-side)"
        }
    ],
    "privacyNotes": "All mockup rendering is performed locally in your browser using the Canvas API. No screenshots or generated images are sent to any server.",
    "category": ToolCategory.IMAGE
}, icon: Smartphone, component: createElement(mockupgeneratorTool) },
    { ...{
    "id": "image-editor",
    "title": "Image Editor",
    "description": "Edit images with layers, filters, and text.",
    "guideTitle": "Master layer-based editing in your browser",
    "guideContent": "Our Image Editor provides a familiar workspace with layers, filters, and granular controls. Whether you are adding text overlays, applying vintage filters, or compositing multiple images, you can do it all without installing heavy software like Photoshop.",
    "faqs": [
        {
            "question": "Does it support layers?",
            "answer": "Yes, you can manage multiple layers, toggle visibility, and adjust opacity for each."
        },
        {
            "question": "Are there keyboard shortcuts?",
            "answer": "Yes, standard shortcuts like Ctrl+Z for undo and Ctrl+S for saving are supported."
        }
    ],
    "specs": [
        {
            "label": "Max Layers",
            "value": "Unlimited (Browser dependent)"
        },
        {
            "label": "Filters",
            "value": "15+ Professional presets"
        },
        {
            "label": "Export Quality",
            "value": "Lossless PNG/JPG"
        }
    ],
    "privacyNotes": "We use Canvas API for local processing. No image data is sent to external servers.",
    "category": ToolCategory.IMAGE
}, icon: Edit3, component: createElement(imageeditorTool) },
    { ...{
    "id": "bg-remover",
    "title": "Smart BG Remover",
    "description": "Remove image backgrounds with Gemini AI vision matting using your own API key.",
    "seoTitle": "Best Free Remove.bg Alternative: 100% In-Browser & Private | AdopeCanva",
    "metaDescription": "Remove image backgrounds using Gemini vision matting with zero account signup. Optional local previews; only Gemini matting calls use your API key.",
    "keywords": [
        "remove.bg alternative",
        "best remove.bg alternative",
        "free remove bg alternative",
        "remove background free",
        "remove background online",
        "transparent background maker",
        "ai background remover",
        "gemini background remover"
    ],
    "guideTitle": "How to Remove Image Backgrounds with Bring-Your-Own Gemini Key",
    "guideContent": "AdopeCanva Smart BG Remover connects directly from your browser to Google Gemini using your own API key so you pay zero middleman subscription markups or per-credit SaaS fees. Add your photo, paste your Gemini key locally in browser storage, and export a transparent PNG.",
    "steps": [
        {
            "stepNumber": 1,
            "title": "Add Your Image",
            "description": "Drag and drop your portrait, product photo, or graphic into the workspace."
        },
        {
            "stepNumber": 2,
            "title": "Connect Your Gemini API Key",
            "description": "Paste your Gemini key (stored locally in your browser) and click \"Remove Background\" to segment the subject directly via Google Gemini."
        },
        {
            "stepNumber": 3,
            "title": "Download Transparent PNG",
            "description": "Inspect the cutout using the interactive before/after comparison slider and save a clean transparent PNG."
        }
    ],
    "comparisonTable": {
        "title": "Remove.bg vs. AdopeCanva Smart BG Remover",
        "headers": [
            "Feature / Metric",
            "Remove.bg (Legacy Cloud)",
            "AdopeCanva Smart BG Remover"
        ],
        "rows": [
            {
                "label": "Cost & Credits",
                "values": {
                    "Remove.bg (Legacy Cloud)": "$0.20 – $1.99 per image / Subscription",
                    "AdopeCanva Smart BG Remover": "$0 Free Forever (Unlimited images)"
                },
                "highlight": true
            },
            {
                "label": "Data Privacy",
                "values": {
                    "Remove.bg (Legacy Cloud)": "Uploaded to third-party cloud servers",
                    "AdopeCanva Smart BG Remover": "100% Private (Runs locally in browser RAM)"
                },
                "highlight": true
            },
            {
                "label": "Free Export Resolution",
                "values": {
                    "Remove.bg (Legacy Cloud)": "Low-res 0.25MP preview (612×408 px)",
                    "AdopeCanva Smart BG Remover": "Full Source Resolution (Up to 4K+)"
                },
                "highlight": true
            },
            {
                "label": "Account & Sign Up",
                "values": {
                    "Remove.bg (Legacy Cloud)": "Mandatory login & payment prompt",
                    "AdopeCanva Smart BG Remover": "Zero Signup (Instant 1-click execution)"
                },
                "highlight": true
            },
            {
                "label": "Offline Capability",
                "values": {
                    "Remove.bg (Legacy Cloud)": "Requires active internet & server API",
                    "AdopeCanva Smart BG Remover": "Cached in browser — works offline"
                }
            },
            {
                "label": "Commercial Rights",
                "values": {
                    "Remove.bg (Legacy Cloud)": "Restricted without commercial plan",
                    "AdopeCanva Smart BG Remover": "100% Royalty-Free for any purpose"
                }
            }
        ]
    },
    "faqs": [
        {
            "question": "What is the best free alternative to Remove.bg now that it is shutting down?",
            "answer": "AdopeCanva Smart BG Remover is the premier free alternative to Remove.bg. Unlike Remove.bg which requires cloud uploads and paid credits for full-resolution downloads, AdopeCanva uses in-browser neural networks (MODNet with WebAssembly) to isolate subjects locally on your device with 100% privacy, zero uploads, and unlimited free exports."
        },
        {
            "question": "How is AdopeCanva different from Remove.bg?",
            "answer": "The three biggest differences are: (1) Privacy: Remove.bg uploads your photos to external cloud servers; AdopeCanva processes 100% locally on your machine. (2) Cost: Remove.bg charges up to $1.99/image or requires recurring plans; AdopeCanva is completely free forever. (3) Quality: Remove.bg caps free downloads at low-resolution 0.25MP previews; AdopeCanva outputs full-resolution transparent PNGs with no watermarks."
        },
        {
            "question": "Are my photos uploaded to any server or used for AI training?",
            "answer": "Never. AdopeCanva does not transmit your images across the internet. The AI model runs in your browser via WebAssembly, meaning sensitive photos, confidential product prototypes, and personal portraits never leave your computer."
        },
        {
            "question": "Do I need an account, credit card, or API key?",
            "answer": "No. AdopeCanva requires zero signup, no account creation, and no API keys. You simply visit the site, drop your photo, and download your transparent PNG immediately."
        },
        {
            "question": "Does it handle hair, transparent fabrics, and complex edges?",
            "answer": "Yes. The underlying MODNet neural matting model is purpose-built for portrait and object boundary refinement, capturing fine strands of hair, clothing silhouettes, and intricate edges cleanly without harsh cutout halos."
        },
        {
            "question": "Can I choose between different AI models?",
            "answer": "Yes! AdopeCanva provides a multi-model selector allowing you to switch between BiRefNet (the ultra-HD bilateral reference network powering bg0.dev) and MODNet (fast portrait specialist ~25MB). Both models are 100% open-source (Apache-2.0) with zero commercial restrictions."
        },
        {
            "question": "Can I use the transparent PNGs for commercial e-commerce (Shopify, Amazon, Etsy)?",
            "answer": "Yes. All transparent PNG cutouts produced by AdopeCanva are completely royalty-free with no commercial restrictions. They are ready to drop directly into product listings, social media ads, and marketing graphics."
        }
    ],
    "specs": [
        {
            "label": "AI Engines",
            "value": "BiRefNet (BG0 Engine, Apache-2.0), MODNet (Apache-2.0)"
        },
        {
            "label": "Processing",
            "value": "100% Client-Side Device Hardware (CPU / WebGPU)"
        },
        {
            "label": "Privacy Architecture",
            "value": "Zero-Knowledge / Zero Cloud Transmission"
        },
        {
            "label": "Export Format",
            "value": "Lossless 32-bit Transparent PNG (RGBA)"
        },
        {
            "label": "Pricing",
            "value": "$0 Free Forever (No Subscriptions, No Credits)"
        }
    ],
    "privacyNotes": "Your photos are processed locally in browser RAM using ONNX WebAssembly. Zero bytes are uploaded to external servers.",
    "relatedToolIds": [
        "image-editor",
        "image-compressor",
        "image-cropper",
        "mockup-generator"
    ],
    "category": ToolCategory.IMAGE
}, icon: Eraser, component: createElement(bgremoverTool) },
    { ...{
    "id": "video-to-gif",
    "title": "Video to GIF",
    "description": "Convert video clips to animated GIFs.",
    "popular": true,
    "guideTitle": "How to make high-quality GIFs for Slack/Microsoft Teams",
    "guideContent": "GIFs are a great way to communicate in Slack or Microsoft Teams. To create a high-quality GIF, upload your video, select the best frame rate (10-15 fps is usually enough for chat), and ensure the file size stayes under 5MB for best performance in messaging apps.",
    "faqs": [
        {
            "question": "Will my video have a watermark?",
            "answer": "No, AdopeCanva provides watermark-free GIF conversion."
        },
        {
            "question": "What video formats are supported?",
            "answer": "We support MP4, MOV, AVI, and WebM for conversion to GIF."
        }
    ],
    "specs": [
        {
            "label": "Max Upload",
            "value": "50MB"
        },
        {
            "label": "Output Format",
            "value": "GIF, MP4"
        },
        {
            "label": "Compatibility",
            "value": "Chrome, Safari, Edge"
        }
    ],
    "privacyNotes": "Processing happens entirely in your browser. Your video files are never uploaded to our servers.",
    "category": ToolCategory.VIDEO
}, icon: Video, component: createElement(videotogifTool) },
    { ...{
    "id": "audio-trimmer",
    "title": "Audio Trimmer",
    "description": "Trim and cut audio with waveform visualization.",
    "guideTitle": "How to create custom ringtones and loops",
    "guideContent": "Easily cut any audio file to create short clips. Use our visual waveform editor to select the exact start and end points, apply fade-ins or fade-outs, and export your new clip in seconds.",
    "faqs": [
        {
            "question": "Can I zoom into the waveform?",
            "answer": "Yes, the editor supports zooming for precise millisecond-level trimming."
        },
        {
            "question": "What is the maximum file length?",
            "answer": "We recommend files under 30 minutes for optimal browser performance."
        }
    ],
    "specs": [
        {
            "label": "Waveform View",
            "value": "High-resolution Audio Canvas"
        },
        {
            "label": "Fade Effects",
            "value": "Automatic Fade-in/out support"
        },
        {
            "label": "Precision",
            "value": "0.01 seconds"
        }
    ],
    "privacyNotes": "Waveform rendering and cutting happen entirely on your device.",
    "category": ToolCategory.AUDIO
}, icon: Scissors, component: createElement(audiotrimmerTool) },
    { ...{
    "id": "signature-generator",
    "title": "Sign to Gif",
    "description": "Create animated signatures and export as GIF/MP4.",
    "guideTitle": "How to create a professional animated signature",
    "guideContent": "Custom animated signatures add a personal touch to your emails and messages. Draw your signature on the digital canvas, adjust the stroke speed, and export as a smooth GIF or MP4 to use in Outlook, Gmail, or social media.",
    "steps": [
        {
            "stepNumber": 1,
            "title": "Draw Your Signature",
            "description": "Sketch your signature freely on the digital signature pad using mouse, trackpad, or touch input."
        },
        {
            "stepNumber": 2,
            "title": "Tune Stroke Style & Speed",
            "description": "Adjust pen thickness, background style, and playback animation speed."
        },
        {
            "stepNumber": 3,
            "title": "Export Animated GIF or MP4",
            "description": "Render and download your signature animation locally for email signatures and documents."
        }
    ],
    "faqs": [
        {
            "question": "Can I change the signature color?",
            "answer": "Yes, you can customize the stroke color and background before exporting."
        },
        {
            "question": "Is the signature vector-based?",
            "answer": "The drawing is captured at high resolution to ensure smooth animation playback."
        }
    ],
    "specs": [
        {
            "label": "Export Formats",
            "value": "GIF, MP4"
        },
        {
            "label": "Canvas Type",
            "value": "Sensitive Pressure Pad"
        },
        {
            "label": "Speed Control",
            "value": "Variable playout speed"
        }
    ],
    "privacyNotes": "Your signature remains private. The drawing process happens entirely on your device canvas.",
    "category": ToolCategory.VIDEO
}, icon: PenTool, component: createElement(signaturegeneratorTool) },
    { ...{
    "id": "html-to-image",
    "title": "HTML to Image",
    "description": "Write HTML & CSS in a live editor and export it as a PNG, JPEG, or WebP image.",
    "guideTitle": "How to convert HTML and CSS to an image",
    "guideContent": "Paste or write any HTML markup and CSS styles, preview the result live in the browser, and export it as a high-resolution PNG, JPEG, or WebP image — entirely in your browser with no server uploads. Perfect for generating social cards, banners, and screenshots.",
    "faqs": [
        {
            "question": "Can I use custom fonts?",
            "answer": "Inline styles and system fonts work best. External Google Fonts may not load due to browser sandbox restrictions — embed font-face rules or use system fonts for reliable exports."
        },
        {
            "question": "What resolution should I use?",
            "answer": "2× is recommended for sharp, retina-quality exports. Use 3× for print-ready output."
        },
        {
            "question": "Does my HTML get sent to a server?",
            "answer": "No — everything is processed entirely in your browser using html2canvas. Your code never leaves your device."
        },
        {
            "question": "Why does my layout look different in the export?",
            "answer": "Set explicit width and height on the body element to control the output dimensions. html2canvas captures the rendered DOM, so ensure all assets are inline or local."
        }
    ],
    "specs": [
        {
            "label": "Input",
            "value": "HTML + CSS markup"
        },
        {
            "label": "Output",
            "value": "PNG, JPEG, WebP"
        },
        {
            "label": "Max resolution",
            "value": "3× device pixel ratio"
        },
        {
            "label": "Engine",
            "value": "html2canvas (client-side)"
        }
    ],
    "privacyNotes": "All rendering and image capture happens locally in your browser. No HTML, CSS, or generated images are uploaded to any server.",
    "category": ToolCategory.DEV
}, icon: MonitorDown, component: createElement(htmltoimageTool) },
    { ...{
    "id": "spreadsheet-tools",
    "title": "Spreadsheet Converter",
    "description": "Convert Excel to CSV, JSON, HTML or vice versa.",
    "guideTitle": "How to convert Excel files to JSON or CSV",
    "guideContent": "Convert your spreadsheets into developer-friendly formats like JSON or universally compatible CSV files. This tool is perfect for importing data into databases, web apps, or other analysis software without expensive corporate tools.",
    "faqs": [
        {
            "question": "Can I convert .xlsx files?",
            "answer": "Yes, we support both .xls and .xlsx Excel formats."
        },
        {
            "question": "Is my data secure?",
            "answer": "Yes, your spreadsheet data is parsed locally in the browser; your private table data never touches a server."
        }
    ],
    "specs": [
        {
            "label": "Import",
            "value": "XLS, XLSX, CSV"
        },
        {
            "label": "Export",
            "value": "CSV, JSON, HTML, SQL"
        },
        {
            "label": "Max Rows",
            "value": "Up to 10,000 recommended"
        }
    ],
    "privacyNotes": "We prioritize data privacy. Spreadsheets often contain PII; our tool ensures it stays on your machine.",
    "category": ToolCategory.DATA
}, icon: FileSpreadsheet, component: createElement(spreadsheettoolsTool) },
    { ...{
    "id": "gif-compressor",
    "title": "GIF Compressor",
    "description": "Reduce GIF file size efficiently.",
    "guideTitle": "Reduce GIF size for faster loading",
    "guideContent": "GIFs can be large and slow down your website. Our compressor uses advanced lossy and lossless algorithms to strip metadata and optimize colors, drastically reducing file size while keeping your animation looking great.",
    "faqs": [
        {
            "question": "How much can I compress?",
            "answer": "Most GIFs can be reduced by 30-70% depending on the color complexity."
        },
        {
            "question": "Will it remain animated?",
            "answer": "Yes, the compression is specifically designed for multi-frame animated GIFs."
        }
    ],
    "specs": [
        {
            "label": "Engine",
            "value": "Libimagequant (WASM)"
        },
        {
            "label": "Optimization",
            "value": "Lossy Dithering & Palette Reduction"
        },
        {
            "label": "Max Intensity",
            "value": "9/10 compression ratio"
        }
    ],
    "privacyNotes": "GIF re-encoding is performed locally using your device resources.",
    "category": ToolCategory.IMAGE
}, icon: Minimize2, component: createElement(gifcompressorTool) },
    { ...{
    "id": "video-trimmer",
    "title": "Video Trimmer",
    "description": "Cut clips with frame precision and volume control.",
    "guideTitle": "How to trim videos with frame precision",
    "guideContent": "Remove unwanted parts of your video by setting precise start and end points. Our trimmer provides a high-resolution preview and frame-by-frame control, perfect for creating short clips for TikTok, Instagram, or YouTube Shorts.",
    "faqs": [
        {
            "question": "Does it support 4K?",
            "answer": "Yes, you can trim 4K videos, though processing speed depends on your device hardware."
        },
        {
            "question": "Can I change the volume?",
            "answer": "Yes, the trimmer includes volume adjustment and muting options."
        }
    ],
    "specs": [
        {
            "label": "Engine",
            "value": "In-browser FFmpeg"
        },
        {
            "label": "Supported Video",
            "value": "MP4, MOV, WebM"
        },
        {
            "label": "Precision",
            "value": "Single-frame seeking"
        }
    ],
    "privacyNotes": "Video editing is performed using WebAssembly on your machine. Your data never leaves the browser.",
    "category": ToolCategory.VIDEO
}, icon: Scissors, component: createElement(videotrimmerTool) },
    { ...{
    "id": "video-converter",
    "title": "Video Converter",
    "description": "Convert MP4, MOV, AVI, GIF, MKV instantly.",
    "popular": true,
    "guideTitle": "Convert videos between any format instantly",
    "guideContent": "Transform your video files into compatible formats for any device. Convert large MOV files from iPhone to efficient MP4s, or turn videos into WebM for high-performance web use without losing visual quality.",
    "faqs": [
        {
            "question": "What is the fastest format?",
            "answer": "We recommend MP4 (H.264) for the best balance of speed and compatibility."
        },
        {
            "question": "Can I extract audio?",
            "answer": "Yes, you can convert video files directly to MP3 or WAV format."
        }
    ],
    "specs": [
        {
            "label": "Codecs",
            "value": "H.264, VP9, AV1, ProRes"
        },
        {
            "label": "Output",
            "value": "MP4, MOV, WebM, AVI, MKV"
        },
        {
            "label": "Max Filesize",
            "value": "Browser limited (usually 2GB)"
        }
    ],
    "privacyNotes": "Transcoding is done locally using FFmpeg.wasm. Privacy and speed guaranteed.",
    "category": ToolCategory.VIDEO
}, icon: ArrowRightLeft, component: createElement(videoconverterTool) },
    { ...{
    "id": "video-compressor",
    "title": "Video Compressor",
    "description": "Reduce video file size efficiently.",
    "popular": true,
    "guideTitle": "Reduce video size for web and sharing",
    "guideContent": "Large video files can be difficult to share or upload. Our video compressor uses advanced H.264 encoding with variable bitrate control to significantly reduce file size while maintaining excellent visual quality. Perfect for Discord, Slack, or email attachments.",
    "faqs": [
        {
            "question": "What is the best compression setting?",
            "answer": "A CRF value between 23 and 28 usually provides the best balance of size and quality."
        },
        {
            "question": "Will it change my video format?",
            "answer": "The tool currently exports optimized MP4 (H.264) files for maximum compatibility."
        }
    ],
    "specs": [
        {
            "label": "Engine",
            "value": "libx264 (WASM)"
        },
        {
            "label": "Input Formats",
            "value": "MP4, MOV, WebM, AVI"
        },
        {
            "label": "Output Format",
            "value": "MP4 (H.264)"
        }
    ],
    "privacyNotes": "Video processing is done locally on your CPU. No video data is ever transmitted to a server.",
    "category": ToolCategory.VIDEO
}, icon: Minimize2, component: createElement(videocompressorTool) },
    { ...{
    "id": "gif-maker",
    "title": "GIF Maker",
    "description": "Create animated GIFs from multiple images.",
    "guideTitle": "How to create high-quality animated GIFs from images",
    "guideContent": "Turn your photo collections into engaging animations. Upload a sequence of images, adjust the delay between frames, and export a perfectly looped GIF for social media or presentations.",
    "faqs": [
        {
            "question": "How many images can I add?",
            "answer": "You can add up to 100 images to a single GIF."
        },
        {
            "question": "Can I reorder frames?",
            "answer": "Yes, the editor allows drag-and-drop frame reordering."
        }
    ],
    "specs": [
        {
            "label": "Interpolation",
            "value": "Bilinear"
        },
        {
            "label": "Color Palette",
            "value": "Global and per-frame support"
        },
        {
            "label": "Dithering",
            "value": "Ordered, Diffusion"
        }
    ],
    "privacyNotes": "GIF assembly is processed entirely in your browser.",
    "category": ToolCategory.IMAGE
}, icon: Film, component: createElement(gifmakerTool) },
    { ...{
    "id": "audio-replace",
    "title": "Audio Replacer",
    "description": "Swap audio tracks in videos with volume mixing.",
    "guideTitle": "How to replace audio in a video file",
    "guideContent": "Easily swap background music or voiceovers in your videos. Upload your video and a new audio track, adjust the volume mixing to keep some background noise or replace it completely, and export the new video.",
    "faqs": [
        {
            "question": "Will I lose video quality?",
            "answer": "No, we only re-encode the audio track; the video stream is \"copied\" to ensure original quality."
        },
        {
            "question": "Can I mix multiple audio tracks?",
            "answer": "Currently, it supports one primary replacement track."
        }
    ],
    "specs": [
        {
            "label": "Syncing",
            "value": "Precise audio/video alignment"
        },
        {
            "label": "Mixing",
            "value": "Volume sliders for both tracks"
        },
        {
            "label": "Formats",
            "value": "MP4, WAV, MP3, MOV"
        }
    ],
    "privacyNotes": "Audio/Video merging is done locally via FFmpeg. No data is uploaded.",
    "category": ToolCategory.VIDEO
}, icon: Layers, component: createElement(audioreplaceTool) },
    { ...{
    "id": "image-compressor",
    "title": "Image Compressor",
    "description": "Reduce file size without losing visible quality.",
    "guideTitle": "How to reduce image size for Shopify without losing quality",
    "guideContent": "Shopify stores need fast-loading images for better SEO and conversion. Use our compressor to strip unnecessary metadata and optimize pixel data without any visible loss in quality. We recommend targetting under 200KB for product images.",
    "faqs": [
        {
            "question": "Is there a limit on how many images I can compress?",
            "answer": "No, you can compress as many images as you need, one by one or in batches (coming soon)."
        },
        {
            "question": "Does it support WebP?",
            "answer": "Yes, our compressor supports PNG, JPG, and WebP formats."
        }
    ],
    "specs": [
        {
            "label": "Max Reduction",
            "value": "Up to 90%"
        },
        {
            "label": "Supported Formats",
            "value": "JPG, PNG, WebP"
        },
        {
            "label": "Engine",
            "value": "In-browser WASM"
        }
    ],
    "privacyNotes": "Images are optimized locally in your browser. Privacy is 100% guaranteed.",
    "category": ToolCategory.IMAGE
}, icon: Minimize2, component: createElement(imagecompressorTool) },
    { ...{
    "id": "image-cropper",
    "title": "Image Cropper",
    "description": "Resize and crop images for social media.",
    "guideTitle": "Crop images for Instagram, TikTok, and YouTube",
    "guideContent": "Resize your images perfectly for any social platform. Choose from popular aspect ratios (9:16, 1:1, 4:5) or set a custom area to focus on the most important parts of your creative work.",
    "faqs": [
        {
            "question": "What are the best presets?",
            "answer": "For Instagram posts, use 1:1 or 4:5; for Stories and TikTok, use 9:16."
        },
        {
            "question": "Can I flip images?",
            "answer": "Yes, the cropper includes horizontal and vertical flip controls."
        }
    ],
    "specs": [
        {
            "label": "Aspect Ratios",
            "value": "1:1, 4:5, 16:9, 9:16, Custom"
        },
        {
            "label": "Engine",
            "value": "Canvas-based ultra-fast cropping"
        },
        {
            "label": "Rotation",
            "value": "90-degree increments"
        }
    ],
    "privacyNotes": "Cropping and resizing are done in-browser. Your images are never saved to our servers.",
    "category": ToolCategory.IMAGE
}, icon: Crop, component: createElement(imagecropperTool) },
    { ...{
    "id": "audio-merger",
    "title": "Audio Merger",
    "description": "Join multiple audio files into one track.",
    "guideTitle": "How to merge multiple audio files online",
    "guideContent": "Join multiple songs or voice recordings into a single seamless track. Perfect for creating podcasts, mixed tapes, or long ambient loops. Simply upload your files, arrange them in order, and export as a high-quality MP3.",
    "faqs": [
        {
            "question": "Is there a limit on file count?",
            "answer": "You can merge up to 20 files at a time."
        },
        {
            "question": "Does it support crossfade?",
            "answer": "Currently, it joins files end-to-end; crossfade support is in development."
        }
    ],
    "specs": [
        {
            "label": "Max Files",
            "value": "20 concurrent tracks"
        },
        {
            "label": "Dithering",
            "value": "Enabled for bitrate changes"
        },
        {
            "label": "Output",
            "value": "Lossless WAV or optimized MP3"
        }
    ],
    "privacyNotes": "Merging is done via your local CPU/RAM using WebAssembly.",
    "category": ToolCategory.AUDIO
}, icon: ListMusic, component: createElement(audiomergerTool) },
    { ...{
    "id": "audio-waveform",
    "title": "Audio Waveform SVG",
    "description": "Export your audio as a scalable SVG waveform — bars, sharp, or smooth with gradients and image masking.",
    "guideTitle": "How to generate an SVG waveform from audio",
    "guideContent": "Upload any audio file and instantly visualize it as a clean SVG waveform. Choose from bars, sharp polyline, or smooth bezier styles. Apply solid colors, linear/radial gradients, or even use an image as a fill mask. Export at any resolution — SVGs scale infinitely with no quality loss.",
    "faqs": [
        {
            "question": "What audio formats are supported?",
            "answer": "MP3, WAV, OGG, FLAC, M4A, and AAC — decoded entirely in your browser using the Web Audio API."
        },
        {
            "question": "Can I use the SVG in Figma or Illustrator?",
            "answer": "Yes. The exported SVG is standard and opens in any vector editor."
        },
        {
            "question": "What is image masking?",
            "answer": "Image masking fills the waveform shape with a photo or texture instead of a flat color, creating a striking visual effect."
        }
    ],
    "specs": [
        {
            "label": "Styles",
            "value": "Bars, Sharp, Smooth"
        },
        {
            "label": "Color modes",
            "value": "Solid, Gradient (H/V/Radial), Image Mask"
        },
        {
            "label": "Max export size",
            "value": "4000 × 1000 px"
        },
        {
            "label": "Output",
            "value": "SVG (vector, infinitely scalable)"
        },
        {
            "label": "Processing",
            "value": "Web Audio API — fully client-side"
        }
    ],
    "privacyNotes": "Audio is decoded in-browser using the Web Audio API. No audio data is ever uploaded.",
    "category": ToolCategory.AUDIO
}, icon: AudioWaveform, component: createElement(audiowaveformTool) },
    { ...{
    "id": "audio-extractor",
    "title": "Audio Extractor",
    "description": "Extract crystal-clear audio, music, and voice from any video file.",
    "guideTitle": "How to extract audio tracks from any video file",
    "guideContent": "Quickly strip audio streams from video files like MP4, MOV, MKV, or WebM and export directly to MP3, WAV, AAC, or FLAC. Perfect for saving podcasts, extracting background tracks, or creating sound bites completely offline.",
    "faqs": [
        {
            "question": "Does it upload my video to a server?",
            "answer": "No. The extraction happens entirely inside your browser using WebAssembly. Your files remain 100% private."
        },
        {
            "question": "Can I extract only a specific section of the video?",
            "answer": "Yes, toggle \"Extract Segment\" to set custom start and end timestamps."
        },
        {
            "question": "What audio formats are supported?",
            "answer": "You can extract to MP3, WAV, AAC, M4A, FLAC, and OGG."
        }
    ],
    "specs": [
        {
            "label": "Input Formats",
            "value": "MP4, MOV, MKV, WebM, AVI, FLV, WMV"
        },
        {
            "label": "Output Formats",
            "value": "MP3, WAV, AAC, M4A, FLAC, OGG"
        },
        {
            "label": "Audio Quality",
            "value": "Up to 320kbps MP3 / Lossless WAV"
        },
        {
            "label": "Engine",
            "value": "FFmpeg WASM (Local)"
        }
    ],
    "privacyNotes": "Your video never leaves your browser. All audio demuxing and encoding happens locally on-device.",
    "category": ToolCategory.AUDIO
}, icon: FileAudio, component: createElement(audioextractorTool) },
    { ...{
    "id": "pdf-tools",
    "title": "PDF Suite",
    "description": "Merge, split, or compress PDF documents.",
    "guideTitle": "The ultimate toolbox for PDF management",
    "guideContent": "Merge multiple PDFs into one document, split large files into individual pages, or compress PDFs to meet email size limits. Our suite provides all the essential tools for professional document management without a subscription.",
    "faqs": [
        {
            "question": "Can I rearrange pages?",
            "answer": "Yes, you can drag and drop pages to change their order before merging."
        },
        {
            "question": "Is it compatible with Adobe Acrobat?",
            "answer": "Yes, all generated files follow standard PDF specifications."
        }
    ],
    "specs": [
        {
            "label": "Key Tools",
            "value": "Merge, Split, Compress, Rotate"
        },
        {
            "label": "Engine",
            "value": "pdf-lib & MuPDF"
        },
        {
            "label": "Password Support",
            "value": "Coming soon"
        }
    ],
    "privacyNotes": "Documents are processed 100% locally. Ideal for sensitive legal or financial files.",
    "category": ToolCategory.DOCS
}, icon: FileText, component: createElement(pdftoolsTool) },
    { ...{
    "id": "pdf-watermark",
    "title": "PDF Watermark & Numberer",
    "description": "Add confidential watermarks, text stamps, and page numbers to PDFs.",
    "guideTitle": "How to add watermarks and page numbers to PDF documents",
    "guideContent": "Stamp diagonal confidential watermarks (CONFIDENTIAL, DRAFT, SAMPLE) or custom text onto your PDF pages with adjustable opacity and rotation. Also adds headers and footers with flexible page numbering templates.",
    "faqs": [
        {
            "question": "Can I choose which pages get watermarked?",
            "answer": "Yes, apply to all pages, first page only, odd pages, even pages, or specific ranges."
        },
        {
            "question": "Is my PDF uploaded to a cloud server?",
            "answer": "No. All stamping and page rendering occurs locally inside your browser using pdf-lib and PDF.js."
        }
    ],
    "specs": [
        {
            "label": "Watermark Styles",
            "value": "Diagonal (45°), Horizontal (0°), Custom Angles"
        },
        {
            "label": "Page Numbering",
            "value": "Page {n} of {total}, {n}/{total}, Top/Bottom Alignment"
        },
        {
            "label": "Engine",
            "value": "pdf-lib & PDF.js (100% Client-Side)"
        }
    ],
    "privacyNotes": "No document leaves your browser. All vector stamping happens locally on-device.",
    "category": ToolCategory.DOCS
}, icon: Stamp, component: createElement(pdfwatermarkTool) },
    { ...{
    "id": "universal-converter",
    "title": "Universal Converter",
    "description": "Convert between JSON, XML, CSV, and YAML.",
    "guideTitle": "How to convert between JSON, XML, and CSV",
    "guideContent": "Easily transform data between common developer formats. Convert nested JSON into a flat CSV for Excel analysis, or turn XML API responses into readable JSON structures instantly.",
    "faqs": [
        {
            "question": "Does it support large files?",
            "answer": "Yes, we use streaming parsers to handle large data sets smoothly."
        },
        {
            "question": "Can I minify the output?",
            "answer": "Yes, you can choose between \"Pretty Print\" for readability or \"Minified\" for performance."
        }
    ],
    "specs": [
        {
            "label": "Supported formats",
            "value": "JSON, XML, CSV, YAML"
        },
        {
            "label": "Features",
            "value": "Syntax highlighting, validation"
        },
        {
            "label": "Conversion",
            "value": "Preserves data types where possible"
        }
    ],
    "privacyNotes": "Data parsing happens in your browser script. No data is transmitted.",
    "category": ToolCategory.DEV
}, icon: ArrowRightLeft, component: createElement(universalconverterTool) },
    { ...{
    "id": "markdown-creator",
    "title": "Markdown Creator",
    "description": "Design UI mockups using ASCII and Unicode characters for AI prompt engineering.",
    "guideTitle": "How to design AI-friendly text UI mockups",
    "guideContent": "Describe your UI layouts to AI assistants like Claude or ChatGPT using precise text-based mockups. Our Markdown Creator lets you draw buttons, inputs, and layouts using Unicode box-drawing characters, ensuring the AI understands your design intent perfectly in a code-friendly format.",
    "faqs": [
        {
            "question": "Why use text-based mockups?",
            "answer": "Text mockups can be pasted directly into LLM prompts, helping the AI \"see\" the exact spatial relationship of your design elements."
        },
        {
            "question": "Does it support AI generation?",
            "answer": "Yes, you can use our Gemini-powered engine to generate ASCII layouts from simple text descriptions."
        }
    ],
    "specs": [
        {
            "label": "Grid Size",
            "value": "80x40 Characters"
        },
        {
            "label": "Characters",
            "value": "Unicode Box-Drawing (┌, ─, │, etc.)"
        },
        {
            "label": "Export",
            "value": "Markdown Code Block"
        }
    ],
    "privacyNotes": "Your designs are processed locally. AI generation requires your own Gemini API key.",
    "category": ToolCategory.DEV
}, icon: MarkdownCreatorIcon as unknown as LucideIcon, component: createElement(markdowncreatorTool) },
    { ...{
    "id": "apng-maker",
    "title": "APNG Maker",
    "description": "Create animated PNGs from image sequences.",
    "guideTitle": "How to make high-quality APNG animations",
    "guideContent": "Create 24-bit animated PNGs with full alpha transparency. Better than GIF, APNG is perfect for high-quality website UI elements and stickers.",
    "faqs": [
        {
            "question": "Is APNG better than GIF?",
            "answer": "Yes, it supports 24-bit color and 8-bit alpha channel, whereas GIF only supports 8-bit color."
        },
        {
            "question": "Do all browsers support APNG?",
            "answer": "Yes, all modern browsers including Chrome, Firefox, and Safari have full APNG support."
        }
    ],
    "specs": [
        {
            "label": "Color Depth",
            "value": "24-bit TrueColor"
        },
        {
            "label": "Transparency",
            "value": "8-bit Alpha Channel"
        },
        {
            "label": "Compatibility",
            "value": "Modern Browsers"
        }
    ],
    "privacyNotes": "Animations are rendered in your browser memory.",
    "category": ToolCategory.IMAGE
}, icon: Film, component: createElement(apngmakerTool) },
    { ...{
    "id": "image-to-ico",
    "title": "Favicon Generator",
    "description": "Generate a full favicon bundle — ICO, PNG variants, apple-touch-icon, android icons, and webmanifest.",
    "popular": true,
    "guideTitle": "How to generate a complete favicon bundle for your website",
    "guideContent": "Upload any image and instantly generate a complete, production-ready favicon package. The bundle includes a multi-size favicon.ico, PNG variants for every platform (16px, 32px, 48px), an apple-touch-icon for iOS home screens (180px), Android Chrome icons (192px and 512px), and a site.webmanifest for PWA support. Just extract the ZIP into your public folder and add the provided HTML snippet.",
    "faqs": [
        {
            "question": "What is included in the SEO bundle?",
            "answer": "The bundle contains favicon.ico (multi-size: 16, 32, 48px), favicon-16x16.png, favicon-32x32.png, favicon-48x48.png, apple-touch-icon.png (180px), android-chrome-192x192.png, android-chrome-512x512.png, and site.webmanifest."
        },
        {
            "question": "Does it support transparent backgrounds?",
            "answer": "Yes. PNG and SVG images with transparency will have their alpha channel preserved in all output files."
        },
        {
            "question": "What image formats can I upload?",
            "answer": "Any browser-renderable image: PNG, JPG, WebP, SVG, GIF, AVIF, and more."
        },
        {
            "question": "Is my image uploaded anywhere?",
            "answer": "No. All processing happens locally in your browser using the Canvas API. Nothing is sent to a server."
        }
    ],
    "specs": [
        {
            "label": "Supported Inputs",
            "value": "PNG, SVG, JPG, WebP, AVIF, GIF"
        },
        {
            "label": "ICO Output",
            "value": "Multi-size (16, 32, 48px)"
        },
        {
            "label": "PNG Outputs",
            "value": "16, 32, 48, 180, 192, 512px"
        },
        {
            "label": "Extras",
            "value": "apple-touch-icon + site.webmanifest"
        }
    ],
    "privacyNotes": "All favicon generation happens locally in your browser — no images are uploaded to any server.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(imagetoicoTool) },
    { ...{
    "id": "video-to-apng",
    "title": "Video to APNG",
    "description": "Convert video clips to APNG animations.",
    "guideTitle": "Convert Video to APNG with transparency",
    "guideContent": "Turn your video clips into high-quality APNG loops. Essential for professional web animations where GIF quality is not enough.",
    "faqs": [
        {
            "question": "Can I keep transparency?",
            "answer": "Yes, if your source video has an alpha channel, it will be preserved."
        },
        {
            "question": "What is the advantage?",
            "answer": "Lossless quality and superior color compared to GIF."
        }
    ],
    "specs": [
        {
            "label": "Input",
            "value": "MP4, MOV, WebM"
        },
        {
            "label": "Transparency",
            "value": "Preserved"
        },
        {
            "label": "Engine",
            "value": "FFmpeg.wasm"
        }
    ],
    "privacyNotes": "Processing is performed locally on your device.",
    "category": ToolCategory.VIDEO
}, icon: FileVideo, component: createElement(videotoapngTool) },
    { ...{
    "id": "gif-to-apng",
    "title": "GIF to APNG",
    "description": "Convert GIF animations to APNG.",
    "swapId": "apng-to-gif",
    "guideTitle": "Upgrade your GIFs to APNG format",
    "guideContent": "Convert existing GIFs to the modern APNG format. While it won't add lost colors, it allows for better integration into modern web apps.",
    "faqs": [
        {
            "question": "Will the file size change?",
            "answer": "Usually, APNG files are slightly larger than GIFs because they use better compression but store more color data."
        }
    ],
    "specs": [
        {
            "label": "Optimization",
            "value": "LZ77/Deflate"
        },
        {
            "label": "Bit Depth",
            "value": "8-bit to 24-bit upgrade"
        }
    ],
    "privacyNotes": "Handled locally in-browser.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(giftoapngTool) },
    { ...{
    "id": "apng-to-gif",
    "title": "APNG to GIF",
    "description": "Convert APNG files to standard GIF.",
    "swapId": "gif-to-apng",
    "guideTitle": "How to convert APNG to GIF for compatibility",
    "guideContent": "If you need an animation to work on older platforms or email clients that don't support APNG, converting to GIF is the safest choice. Our converter maintains the timing and frame sequence of your original animation.",
    "faqs": [
        {
            "question": "Will I lose quality?",
            "answer": "GIF is limited to 256 colors, so some color banding may occur if your APNG uses 24-bit color."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "APNG -> GIF"
        },
        {
            "label": "Colors",
            "value": "Quantized to 256"
        }
    ],
    "privacyNotes": "Conversion is processed via local WebAssembly scripts.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(apngtogifTool) },
    { ...{
    "id": "apng-to-webp",
    "title": "APNG to WebP",
    "description": "Convert APNG to animated WebP.",
    "guideTitle": "Convert APNG to WebP for better web performance",
    "guideContent": "WebP offers modern compression that is significantly more efficient than APNG. Convert your animations to WebP to reduce page load times without sacrificing transparency or color depth.",
    "faqs": [
        {
            "question": "Is WebP smaller than APNG?",
            "answer": "Yes, WebP typically offers 20-40% better compression than APNG for similar quality."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "APNG -> WebP"
        },
        {
            "label": "Compression",
            "value": "Lossy/Lossless selection"
        }
    ],
    "privacyNotes": "Processed entirely in your browser.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(apngtowebpTool) },
    { ...{
    "id": "apng-to-mp4",
    "title": "APNG to MP4",
    "description": "Convert APNG animations to MP4 video.",
    "guideTitle": "How to turn APNG animations into MP4 videos",
    "guideContent": "Convert your high-quality animations into MP4 videos for easy sharing on Instagram, Twitter, or YouTube. MP4 files are universally supported and offer excellent compression for long sequences.",
    "faqs": [
        {
            "question": "Can I use MP4 for transparent backgrounds?",
            "answer": "Standard MP4 does not support transparency. We recommend WebM for transparent video if needed."
        }
    ],
    "specs": [
        {
            "label": "Codec",
            "value": "H.264 / AVC"
        },
        {
            "label": "Compatibility",
            "value": "Universal"
        }
    ],
    "privacyNotes": "Transcoding is done locally via FFmpeg.wasm.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(apngtomp4Tool) },
    { ...{
    "id": "mng-to-apng",
    "title": "MNG to APNG",
    "description": "Convert MNG files to APNG.",
    "guideTitle": "How to convert MNG files to modern APNG",
    "guideContent": "MNG is an older format that never saw wide adoption. Convert your MNG files to APNG to ensure they can be viewed in all modern web browsers without special plugins.",
    "faqs": [
        {
            "question": "What is MNG?",
            "answer": "Multiple-image Network Graphics, an extension of PNG for animations that predates APNG."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "MNG -> APNG"
        },
        {
            "label": "Compatibility",
            "value": "Modern Web standard"
        }
    ],
    "privacyNotes": "MNG parsing is done in your browser.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(mngtoapngTool) },
    { ...{
    "id": "webp-maker",
    "title": "WebP Maker",
    "description": "Create animated WebP from images.",
    "guideTitle": "Create animated WebP for high-performance websites",
    "guideContent": "WebP is the gold standard for web animations today. Create small, high-quality animated WebP files from your image sequences or videos to ensure your site stays fast.",
    "faqs": [
        {
            "question": "Why use WebP over GIF?",
            "answer": "WebP files are typically 30-50% smaller than GIFs for the same quality."
        },
        {
            "question": "Is WebP supported everywhere?",
            "answer": "Yes, all modern browsers have full support for both static and animated WebP."
        }
    ],
    "specs": [
        {
            "label": "Compression",
            "value": "Lossy & Lossless"
        },
        {
            "label": "Features",
            "value": "Animation + Transparency"
        },
        {
            "label": "Browser Support",
            "value": "96% of global users"
        }
    ],
    "privacyNotes": "WebP encoding uses your local CPU via WebAssembly.",
    "category": ToolCategory.IMAGE
}, icon: Film, component: createElement(webpmakerTool) },
    { ...{
    "id": "video-to-webp",
    "title": "Video to WebP",
    "description": "Convert video to animated WebP.",
    "guideTitle": "How to convert Video to Animated WebP",
    "guideContent": "The best way to display short video loops on websites. Animated WebP offers superior compression and quality compared to GIF or APNG.",
    "faqs": [
        {
            "question": "Can I control the quality?",
            "answer": "Yes, you can adjust the lossy compression level to balance quality and file size."
        }
    ],
    "specs": [
        {
            "label": "Source",
            "value": "MP4, MOV, WebM"
        },
        {
            "label": "Looping",
            "value": "Customizable"
        },
        {
            "label": "Output",
            "value": "Animated WebP"
        }
    ],
    "privacyNotes": "Transcoding happens entirely in your browser.",
    "category": ToolCategory.VIDEO
}, icon: FileVideo, component: createElement(videotowebpTool) },
    { ...{
    "id": "gif-to-webp",
    "title": "GIF to WebP",
    "description": "Convert GIF to animated WebP.",
    "swapId": "webp-to-gif",
    "guideTitle": "Reduce GIF size by converting to WebP",
    "guideContent": "Instantly slash your GIF file sizes by up to 50% by converting them to the more efficient WebP format. Perfect for web performance optimization.",
    "faqs": [
        {
            "question": "How much smaller is WebP?",
            "answer": "On average, converts save 30-60% in file size with no visible loss."
        }
    ],
    "specs": [
        {
            "label": "Conversion",
            "value": "GIF -> Animated WebP"
        },
        {
            "label": "Engine",
            "value": "libwebp (WASM)"
        }
    ],
    "privacyNotes": "No data is uploaded during conversion.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(giftowebpTool) },
    { ...{
    "id": "jpg-to-webp",
    "title": "JPG to WebP",
    "description": "Convert JPG images to WebP.",
    "swapId": "webp-to-jpg",
    "guideTitle": "How to convert JPG to WebP for Google PageSpeed",
    "guideContent": "Converting your product photos from JPG to WebP is one of the easiest ways to improve your Google PageSpeed Insights score. WebP files are smaller, meaning faster load times and better SEO rankings.",
    "faqs": [
        {
            "question": "Will it improve my SEO?",
            "answer": "Faster page loads are a key ranking factor for Google, so using WebP indirectly boosts your SEO."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "JPG -> WebP"
        },
        {
            "label": "Speed",
            "value": "Instant"
        }
    ],
    "privacyNotes": "Metadata is stripped by default for privacy and smaller size.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(jpgtowebpTool) },
    { ...{
    "id": "png-to-webp",
    "title": "PNG to WebP",
    "description": "Convert PNG images to WebP.",
    "swapId": "webp-to-png",
    "guideTitle": "Convert PNG to WebP while keeping transparency",
    "guideContent": "WebP supports the same 8-bit alpha transparency as PNG but at a much smaller file size. Convert your UI assets and logos to WebP to speed up your website significantly.",
    "faqs": [
        {
            "question": "Will transparency be lost?",
            "answer": "No, WebP fully supports transparency (alpha channel)."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "PNG -> WebP"
        },
        {
            "label": "Transparency",
            "value": "Lossless support"
        }
    ],
    "privacyNotes": "All metadata is handled locally.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(pngtowebpTool) },
    { ...{
    "id": "avif-to-webp",
    "title": "AVIF to WebP",
    "description": "Convert AVIF images to WebP.",
    "guideTitle": "Convert AVIF to WebP for better compatibility",
    "guideContent": "While AVIF offers excellent compression, it isn't supported in all environments yet. Converting to WebP provides a widely compatible modern alternative that still keeps file sizes tiny.",
    "faqs": [
        {
            "question": "Is AVIF smaller than WebP?",
            "answer": "Usually yes, but WebP has much broader support across older browsers and apps."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "AVIF -> WebP"
        }
    ],
    "privacyNotes": "Local decoding/encoding via WebAssembly.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(aviftowebpTool) },
    { ...{
    "id": "webp-to-gif",
    "title": "WebP to GIF",
    "description": "Convert WebP to GIF animation.",
    "swapId": "gif-to-webp",
    "guideTitle": "Easily convert WebP animations back to GIF",
    "guideContent": "Need to share a WebP animation in an app that only supports GIFs? Our converter lets you transform modern WebP files back into the classic GIF format in seconds.",
    "faqs": [
        {
            "question": "Why convert back to GIF?",
            "answer": "Compatibility with some older email clients and social media platforms that haven't fully adopted WebP yet."
        }
    ],
    "specs": [
        {
            "label": "Engine",
            "value": "Gif.js & libwebp"
        },
        {
            "label": "Colors",
            "value": "Dithered 256-color palette"
        }
    ],
    "privacyNotes": "Data is handled in your browser's private session.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(webptogifTool) },
    { ...{
    "id": "webp-to-jpg",
    "title": "WebP to JPG",
    "description": "Convert WebP to JPG image.",
    "swapId": "jpg-to-webp",
    "guideTitle": "How to convert WebP images back to JPG",
    "guideContent": "If you have a WebP image that needs to be compatible with older software or services that don't support the format, converting to JPG is the best solution. Our tool offers high-quality conversion to ensure your photos look great.",
    "faqs": [
        {
            "question": "Why convert to JPG?",
            "answer": "Better compatibility with old browsers, desktop software, and some social media platforms."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "WebP -> JPG"
        },
        {
            "label": "Quality",
            "value": "Customizable 0-100"
        }
    ],
    "privacyNotes": "Images are converted in your browser's memory.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(webptojpgTool) },
    { ...{
    "id": "webp-to-png",
    "title": "WebP to PNG",
    "description": "Convert WebP to PNG image.",
    "swapId": "png-to-webp",
    "guideTitle": "Convert WebP to PNG without losing quality",
    "guideContent": "Convert your WebP images to lossless PNG format. This is ideal if you need to edit the image further or require the maximum possible quality for professional printing or design work.",
    "faqs": [
        {
            "question": "Is this conversion lossless?",
            "answer": "Yes, converting to PNG is a lossless process that preserves all pixel data from the source."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "WebP -> PNG"
        },
        {
            "label": "Transparency",
            "value": "Fully preserved"
        }
    ],
    "privacyNotes": "Local processing ensures your design assets stay private.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(webptopngTool) },
    { ...{
    "id": "webp-to-mp4",
    "title": "WebP to MP4",
    "description": "Convert WebP to MP4 video.",
    "guideTitle": "How to convert animated WebP to MP4 video",
    "guideContent": "Turn your animated WebP files into MP4 videos that can be shared on any platform. MP4 is the universal standard for video and works perfectly on mobile devices and all social networks.",
    "faqs": [
        {
            "question": "Can I share these on Instagram?",
            "answer": "Yes, converting to MP4 makes your animations fully compatible with Instagram and other video-first platforms."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "Animated WebP -> MP4"
        },
        {
            "label": "Codec",
            "value": "H.264"
        }
    ],
    "privacyNotes": "Conversion is done on your machine via WebAssembly.",
    "category": ToolCategory.IMAGE
}, icon: ImageIcon, component: createElement(webptomp4Tool) },
    { ...{
    "id": "code-formatter",
    "title": "Code Formatter",
    "description": "Beautify and minify JSON, HTML, CSS, and XML.",
    "guideTitle": "Professional code beautifier and minifier",
    "guideContent": "Clean up messy code or minify files for production. Our formatter supports JSON, HTML, CSS, and XML, providing instant syntax highlighting and indentation fixes.",
    "faqs": [
        {
            "question": "Is it safe for sensitive data?",
            "answer": "Yes, the formatting is done locally in your browser. We never see or store your code."
        },
        {
            "question": "Does it support nested JSON?",
            "answer": "Yes, it handles deeply nested JSON structures with ease."
        }
    ],
    "specs": [
        {
            "label": "Languages",
            "value": "JSON, HTML, CSS, JavaScript, XML"
        },
        {
            "label": "Modes",
            "value": "Beautify / Minify"
        },
        {
            "label": "Theme",
            "value": "Dark / High Contrast"
        }
    ],
    "privacyNotes": "Code is processed in-memory using Prettier and local scripts.",
    "category": ToolCategory.DEV
}, icon: Code, component: createElement(codeformatterTool) },
    { ...{
    "id": "text-cleaner",
    "title": "Text Cleaner",
    "description": "Remove repetitive phrases and clean formatting.",
    "guideTitle": "How to clean and normalize messy text",
    "guideContent": "Remove extra spaces, empty lines, and repetitive phrases from your documents. Perfect for cleaning up text copied from PDFs, websites, or legacy software.",
    "faqs": [
        {
            "question": "Can I remove duplicates?",
            "answer": "Yes, the tool includes an option to remove duplicate lines and phrases."
        }
    ],
    "specs": [
        {
            "label": "Tools",
            "value": "Trim, De-duplicate, Line-ending fix"
        }
    ],
    "privacyNotes": "Text is processed locally; no data retention.",
    "category": ToolCategory.TEXT
}, icon: RefreshCcw, component: createElement(textcleanerTool) },
    { ...{
    "id": "pdf-to-text",
    "title": "PDF to Text",
    "description": "Extract text content from PDF documents.",
    "swapId": "text-to-pdf",
    "popular": true,
    "guideTitle": "How to extract text from PDF files accurately",
    "guideContent": "Convert your PDF documents into editable text files. Our extractor parses layers and text paths to recover as much content as possible without needing expensive OCR software.",
    "faqs": [
        {
            "question": "Does it work with scanned images?",
            "answer": "Currently, it extracts selectable text. For images, we recommend an OCR tool."
        },
        {
            "question": "Is formatting preserved?",
            "answer": "We attempt to maintain basic layout and spacing during extraction."
        }
    ],
    "specs": [
        {
            "label": "Engine",
            "value": "PDF.js"
        },
        {
            "label": "Output",
            "value": "Plain Text (.txt)"
        },
        {
            "label": "Batch",
            "value": "Coming soon"
        }
    ],
    "privacyNotes": "Your PDF content is read locally; your documents are never uploaded.",
    "category": ToolCategory.DOCS
}, icon: FileText, component: createElement(pdftotextTool) },
    { ...{
    "id": "text-to-pdf",
    "title": "Text to PDF",
    "description": "Convert plain text to PDF documents.",
    "swapId": "pdf-to-text",
    "guideTitle": "How to turn plain text or logs into PDF documents",
    "guideContent": "Quickly convert technical logs, plain text notes, or code snippets into professional-looking PDF documents. Useful for archiving, sharing, or printing text in a fixed format.",
    "faqs": [
        {
            "question": "Can I change the font?",
            "answer": "Yes, we provide several clean, professional font choices for your PDF."
        }
    ],
    "specs": [
        {
            "label": "Input",
            "value": ".txt, .log, raw text"
        },
        {
            "label": "Page Size",
            "value": "A4, Letter"
        }
    ],
    "privacyNotes": "Text is rendered into PDF locally.",
    "category": ToolCategory.DOCS
}, icon: FileText, component: createElement(texttopdfTool) },
    { ...{
    "id": "text-utilities",
    "title": "Text Utility Suite",
    "description": "Word count, case converter, slug generator & more.",
    "popular": true,
    "guideTitle": "The swiss-army knife for text processing",
    "guideContent": "Count words, convert cases, generate slugs, and clean up messy text all in one place. An essential tool for writers, developers, and SEO professionals.",
    "faqs": [
        {
            "question": "What is a slug generator?",
            "answer": "It turns a title like 'Hello World!' into a URL-friendly 'hello-world'."
        }
    ],
    "specs": [
        {
            "label": "Tools",
            "value": "Word Count, Case, Slugs, Lists"
        },
        {
            "label": "Privacy",
            "value": "100% Client-side"
        }
    ],
    "privacyNotes": "Processing happens in real-time as you type.",
    "category": ToolCategory.TEXT
}, icon: FileText, component: createElement(textutilitiesTool) },
    { ...{
    "id": "image-resizer",
    "title": "Image Resizer",
    "description": "Resize images with precise dimension control.",
    "popular": true,
    "guideTitle": "How to resize images without losing aspect ratio",
    "guideContent": "Quickly change the pixel dimensions of your photos. Lock the aspect ratio to prevent stretching, or set exact widths and heights for specific project requirements.",
    "faqs": [
        {
            "question": "Can I upscale images?",
            "answer": "Yes, but be aware that upscaling may result in some pixelation depending on the source."
        },
        {
            "question": "What is \"Lock Aspect Ratio\"?",
            "answer": "It automatically adjusts the height when you change the width to keep the image proportional."
        }
    ],
    "specs": [
        {
            "label": "Units",
            "value": "Pixels, Percentage"
        },
        {
            "label": "Interpolation",
            "value": "Lanczos (High Quality)"
        },
        {
            "label": "Max Size",
            "value": "8000 x 8000px"
        }
    ],
    "privacyNotes": "Resizing is handled by your browser canvas engine.",
    "category": ToolCategory.IMAGE
}, icon: Maximize2, component: createElement(imageresizerTool) },
    { ...{
    "id": "pdf-to-jpg",
    "title": "PDF to JPG",
    "description": "Convert PDF pages to high-quality JPG images.",
    "popular": true,
    "guideTitle": "How to convert PDF pages to high-quality images",
    "guideContent": "Extract individual pages from your PDF documents and save them as high-resolution JPG files. Great for sharing document snippets on social media or using them in presentations.",
    "faqs": [
        {
            "question": "Can I choose the resolution?",
            "answer": "Yes, we offer multiple DPI settings for high-fidelity extraction."
        }
    ],
    "specs": [
        {
            "label": "Format",
            "value": "PDF -> High DPI JPG"
        },
        {
            "label": "Engine",
            "value": "PDF.js"
        }
    ],
    "privacyNotes": "Your PDF pages are rendered to images locally.",
    "category": ToolCategory.DOCS
}, icon: FileText, component: createElement(pdftojpgTool) },
    { ...{
    "id": "pdf-redact",
    "title": "PDF Redactor",
    "description": "Draw black bars over sensitive text. Normal or permanent true-redact mode.",
    "guideTitle": "How to permanently redact sensitive information from a PDF",
    "guideContent": "Drag to draw black redaction bars over any text or images you want to hide. Normal mode paints a black rectangle on the PDF layer — fast and small. True Redact mode rasterizes every page into pixels before applying the bars, destroying the text data entirely so no tool, search engine, or AI can recover it.",
    "faqs": [
        {
            "question": "What is the difference between Normal and True Redact?",
            "answer": "Normal mode draws a black filled rectangle directly onto the PDF vector layer — it looks redacted but the underlying text may still be extractable with specialized tools. True Redact converts each page into a flat image first, then burns the black bars into the pixels. The output has no text layer at all, making recovery impossible."
        },
        {
            "question": "Can AI see through the redactions?",
            "answer": "In True Redact mode, no. The output is a purely image-based PDF. There is no text content stream, so no language model, OCR tool, or search index can read the redacted content. Normal mode bars can theoretically be removed by editing the PDF structure."
        },
        {
            "question": "Does this upload my PDF anywhere?",
            "answer": "Never. All rendering, redaction drawing, and export happen entirely in your browser using PDF.js and pdf-lib. Your document never leaves your device."
        },
        {
            "question": "Can I undo a redaction after exporting?",
            "answer": "Once exported in True Redact mode, the information is gone forever. In Normal mode the bar is embedded in the PDF but technically reversible with low-level editors. Use True Redact for legally sensitive documents."
        }
    ],
    "specs": [
        {
            "label": "Normal mode engine",
            "value": "pdf-lib (vector)"
        },
        {
            "label": "True Redact engine",
            "value": "PDF.js + jsPDF (image)"
        },
        {
            "label": "Output",
            "value": "PDF (no upload)"
        }
    ],
    "privacyNotes": "All processing is 100% client-side. Your PDF is never uploaded or transmitted.",
    "category": ToolCategory.DOCS
}, icon: EyeOff, component: createElement(pdfredactTool) },
    { ...{
    "id": "svg-converter",
    "title": "SVG Code to SVG",
    "description": "Paste SVG markup, preview it live, and download as an .svg file.",
    "swapId": "svg-to-code",
    "guideTitle": "How to convert SVG code into a downloadable SVG file",
    "guideContent": "Write or paste raw SVG markup and instantly see a live rendering. The tool validates your code in real-time, highlights errors, and lets you export a clean .svg file — no server uploads, no design software needed.",
    "faqs": [
        {
            "question": "What is SVG?",
            "answer": "SVG (Scalable Vector Graphics) is an XML-based format for vector images that can be scaled to any size without losing quality."
        },
        {
            "question": "Is my code safe?",
            "answer": "Yes — all processing happens entirely in your browser. Your SVG code never leaves your device."
        },
        {
            "question": "Can I use custom fonts or external URLs?",
            "answer": "Inline fonts work fine. External URL references (like Google Fonts) may be blocked by browser security policies in the preview."
        }
    ],
    "specs": [
        {
            "label": "Input",
            "value": "Raw SVG markup (XML)"
        },
        {
            "label": "Output",
            "value": ".svg file download"
        },
        {
            "label": "Validation",
            "value": "Real-time DOMParser check"
        },
        {
            "label": "Preview backgrounds",
            "value": "Dark, Light, Transparent"
        }
    ],
    "privacyNotes": "SVG code is processed entirely in-browser. Nothing is transmitted to any server.",
    "category": ToolCategory.DEV
}, icon: FileCode2, component: createElement(svgconverterTool) },
    { ...{
    "id": "svg-to-code",
    "title": "SVG to Code",
    "description": "Upload an SVG file and extract its raw source markup.",
    "swapId": "svg-converter",
    "guideTitle": "How to extract SVG source code from an SVG file",
    "guideContent": "Open any SVG file and instantly view, copy, or download its raw XML markup. Perfect for developers who need to inspect icon libraries, tweak SVG paths, or embed inline SVG into HTML.",
    "faqs": [
        {
            "question": "What is SVG source code?",
            "answer": "SVG files are XML text files. This tool reads that text so you can copy, edit, or embed it directly in your code."
        },
        {
            "question": "Can I edit the code after extracting?",
            "answer": "Yes — the code panel is fully editable. Make changes and the preview updates live."
        },
        {
            "question": "Is my file safe?",
            "answer": "All processing is done entirely in your browser. The file never leaves your device."
        }
    ],
    "specs": [
        {
            "label": "Input",
            "value": ".svg file"
        },
        {
            "label": "Output",
            "value": "Raw SVG markup (editable)"
        },
        {
            "label": "Preview",
            "value": "Live render in browser"
        }
    ],
    "privacyNotes": "SVG files are read locally in-browser. No data is uploaded.",
    "category": ToolCategory.DEV
}, icon: FileSearch, component: createElement(svgtocodeTool) },
    { ...{
    "id": "text-compare",
    "title": "Text Compare",
    "description": "Compare two text blocks side-by-side with highlighted diff.",
    "guideTitle": "How to compare and diff two text documents",
    "guideContent": "Paste two versions of any text into the left and right panels, then click Compare to see a colour-coded diff. Added lines appear in green, removed lines in red, and unchanged lines stay neutral — making code reviews, document revisions, and data reconciliation fast and visual.",
    "faqs": [
        {
            "question": "What algorithm is used for diffing?",
            "answer": "We use a line-by-line LCS (Longest Common Subsequence) algorithm — the same underlying approach as the Unix diff utility."
        },
        {
            "question": "Is my text sent to a server?",
            "answer": "No — the entire comparison runs in your browser. Your text never leaves your device."
        }
    ],
    "specs": [
        {
            "label": "Algorithm",
            "value": "LCS line-by-line diff"
        },
        {
            "label": "Output",
            "value": "Side-by-side colour diff"
        },
        {
            "label": "Stats",
            "value": "Added / removed / unchanged counts"
        }
    ],
    "privacyNotes": "All text comparison happens entirely in your browser. Nothing is sent to any server.",
    "category": ToolCategory.TEXT
}, icon: GitCompare, component: createElement(textcompareTool) },
    { ...{
    "id": "gradient-creator",
    "title": "Gradient Creator",
    "description": "Design linear, radial, and conic gradients and export as PNG.",
    "guideTitle": "How to create and export gradient images",
    "guideContent": "Build beautiful gradients for backgrounds, banners, and UI components. Choose from linear, radial, or conic types, add multiple colour stops, and fine-tune positions. Use built-in presets for instant inspiration, then export at any custom resolution.",
    "faqs": [
        {
            "question": "What sizes can I export?",
            "answer": "You can choose from common presets (Square, HD, FHD, Story, Banner) or enter any custom width and height."
        },
        {
            "question": "Can I copy the CSS gradient?",
            "answer": "Yes — the tool shows the equivalent CSS gradient string that you can copy and paste directly into your stylesheet."
        }
    ],
    "specs": [
        {
            "label": "Types",
            "value": "Linear, Radial, Conic"
        },
        {
            "label": "Color stops",
            "value": "Unlimited, freely positioned"
        },
        {
            "label": "Export",
            "value": "PNG or JPEG at any resolution"
        }
    ],
    "privacyNotes": "Gradients are rendered on an HTML Canvas in your browser. No data is uploaded.",
    "category": ToolCategory.IMAGE
}, icon: Palette, component: createElement(gradientcreatorTool) },
    { ...{
    "id": "color-tool",
    "title": "Color Tool",
    "description": "Generate color palettes, verify contrast ratio, scale tints/shades, and convert color formats.",
    "guideTitle": "How to use the color palette and utility dashboard",
    "guideContent": "Access a complete design workbench. Generate harmonies like complementary or analogous, run real-time contrast checks against WCAG 2.1 standards for accessibility, construct tints & shades, and convert color values seamlessly across HEX, RGB, HSL, and CMYK formats.",
    "faqs": [
        {
            "question": "What harmony rules are supported?",
            "answer": "We support complementary (2 colors), analogous (3 colors), triadic (3 colors), split-complementary (3 colors), tetradic (4 colors), and monochromatic (5 colors) options."
        },
        {
            "question": "What contrast standards does the checker follow?",
            "answer": "We use the WCAG 2.1 formula for relative luminance to verify contrast ratios against the AA threshold (4.5:1 for normal text, 3.0:1 for large text) and the AAA threshold (7.0:1 for normal text, 4.5:1 for large text)."
        },
        {
            "question": "Are colors processed locally?",
            "answer": "Yes, all calculations, color wheel rotations, dynamic palette rendering, and PNG generation happen entirely inside your browser locally."
        }
    ],
    "specs": [
        {
            "label": "Harmonies",
            "value": "Complementary · Analogous · Triadic · Split-Complementary · Tetradic · Monochromatic"
        },
        {
            "label": "WCAG Metrics",
            "value": "Normal & Large Text (AA & AAA compliance)"
        },
        {
            "label": "Formats",
            "value": "HEX · RGB · HSL · CMYK (real-time synchronized)"
        }
    ],
    "privacyNotes": "All color data processing and exports are done locally in the browser.",
    "category": ToolCategory.IMAGE
}, icon: Pipette, component: createElement(colortoolTool) },
    { ...{
    "id": "file-to-markdown",
    "title": "File to Markdown",
    "description": "Convert PDFs, DOCX, CSV, HTML, and more to clean Markdown.",
    "guideTitle": "How to convert any document to Markdown",
    "guideContent": "Drop in a PDF, Word document, CSV spreadsheet, HTML page, JSON, YAML, or plain text file and get a clean Markdown version in seconds. Perfect for feeding content into AI tools, static-site generators, or documentation pipelines — all without uploading to any server.",
    "faqs": [
        {
            "question": "Which formats are supported?",
            "answer": "PDF, DOCX, CSV, JSON, YAML, XML, HTML, TXT, and MD files are all supported."
        },
        {
            "question": "How are PDFs converted?",
            "answer": "We use PDF.js to extract text from each page and structure it as Markdown headings and paragraphs."
        },
        {
            "question": "What about Word documents?",
            "answer": "DOCX files are processed with the Mammoth library, which preserves headings, bold, italic, and links."
        }
    ],
    "specs": [
        {
            "label": "Input formats",
            "value": "PDF, DOCX, CSV, JSON, YAML, XML, HTML, TXT, MD"
        },
        {
            "label": "Output",
            "value": "Clean .md file"
        },
        {
            "label": "Engine",
            "value": "PDF.js · Mammoth · PapaParse"
        }
    ],
    "privacyNotes": "All parsing and conversion runs locally in your browser. Your files are never uploaded.",
    "category": ToolCategory.DOCS
}, icon: FileDown, component: createElement(filetomarkdownTool) },
    { ...{
    "id": "font-previewer",
    "title": "Font Previewer",
    "description": "Browse and preview 100+ Google Fonts with custom text and sizes.",
    "guideTitle": "How to find the perfect font for your project",
    "guideContent": "Type your own sample text, adjust the size, and scroll through a curated library of Google Fonts to find your perfect typeface. Click any font for a deep-dive view showing regular and bold weights, full alphabet, a heading/body mockup, and a ready-to-paste CSS snippet.",
    "faqs": [
        {
            "question": "Are fonts loaded for free?",
            "answer": "Yes — fonts are loaded directly from Google Fonts at no cost. An internet connection is required to render them."
        },
        {
            "question": "Can I copy the CSS code?",
            "answer": "Yes — each font card has a one-click \"Copy CSS\" button that copies the font-family declaration. The detail view also provides the full @import URL."
        }
    ],
    "specs": [
        {
            "label": "Font library",
            "value": "100+ curated Google Fonts"
        },
        {
            "label": "Preview",
            "value": "Custom text, size, regular & bold weights"
        },
        {
            "label": "Export",
            "value": "CSS @import + font-family snippet"
        }
    ],
    "privacyNotes": "Font requests are made to fonts.googleapis.com. No user data is collected or transmitted.",
    "category": ToolCategory.DEV
}, icon: Type, component: createElement(fontpreviewerTool) },
    { ...{
    "id": "image-splitter",
    "title": "Image Splitter",
    "description": "Split wide or tall images into equal slices for seamless Instagram carousels & stories.",
    "guideTitle": "How to split images for Instagram carousel seamless effect",
    "guideContent": "Upload a wide or tall image, choose your split preset (1080×1350 for portrait carousels, 1080×1080 for square), and hit Split. The tool slices the image into perfectly-sized panels and lets you download them all in a ZIP. For a seamless panoramic carousel on Instagram, use a single wide image and let this tool divide it — upload slides right-to-left so they appear left-to-right in the carousel.",
    "faqs": [
        {
            "question": "What is the Instagram carousel dimension?",
            "answer": "For portrait carousels the recommended size per slide is 1080×1350 px (4:5 ratio). For square carousels it is 1080×1080 px. This tool creates slices at exactly those dimensions."
        },
        {
            "question": "How do I get the seamless panoramic effect?",
            "answer": "Create one single wide image (e.g. 5400×1350 px for 5 slides), upload it here, choose the IG Carousel preset, and split. Upload the resulting slices to Instagram in right-to-left order — Instagram will display them left to right, creating the illusion of one continuous image."
        },
        {
            "question": "Does this upload my image anywhere?",
            "answer": "No — all splitting is done locally in your browser using the Canvas API. Nothing is ever sent to a server."
        },
        {
            "question": "Can I split vertically for stories?",
            "answer": "Yes — choose the IG Story preset or Custom and select Vertical split direction to divide a tall image into story-sized panels."
        }
    ],
    "specs": [
        {
            "label": "Presets",
            "value": "IG Carousel (1080×1350), Square (1080×1080), Story (1080×1920)"
        },
        {
            "label": "Custom",
            "value": "Any pixel width/height + horizontal or vertical split"
        },
        {
            "label": "Export",
            "value": "Individual PNG or bulk ZIP download"
        },
        {
            "label": "Engine",
            "value": "Canvas API — fully client-side"
        }
    ],
    "privacyNotes": "All image processing is performed locally in your browser using the Canvas API. No images or data are uploaded to any server.",
    "category": ToolCategory.IMAGE
}, icon: SplitSquareHorizontal, component: createElement(imagesplitterTool) },
    { ...{
    "id": "social-mockup-checker",
    "title": "Social Mockup Checker",
    "description": "Preview Instagram Stories, Reels, Feed Posts, Carousels & Ads inside a 3D phone mockup with official Meta safe zone guides.",
    "guideTitle": "How to preview social media graphics & check safe zones",
    "guideContent": "Upload your design images or multi-slide carousel images, select your target Instagram/Meta format (Story 9:16, Story Ad 9:16, Feed 4:5, Feed 1:1, Carousel, or Feed Ad), and preview them live inside an interactive 3D mobile phone mockup. Toggle official Meta safe zone guides to ensure top headers, bottom CTA buttons, message reply bars, and profile grid cropping will not obscure your text or logos.",
    "faqs": [
        {
            "question": "What are Meta / Instagram safe zones?",
            "answer": "Safe zones are the recommended areas inside a story or reel graphic where text and key elements will not be covered by top account headers, status bars, or bottom message reply pills and swipe-up buttons."
        },
        {
            "question": "What is the 1:1 profile grid crop for 4:5 posts?",
            "answer": "When you post a 4:5 portrait post (1080×1350), Instagram crops the top and bottom ~135px when displaying it in your 1:1 profile grid. The safe zone guide highlights this crop boundary so your grid looks perfect."
        },
        {
            "question": "Can I preview multi-slide carousels?",
            "answer": "Yes — upload multiple images at once to switch between slides with realistic swipe arrow buttons, pagination dots, and slide counters inside the 3D phone screen."
        },
        {
            "question": "Are my designs uploaded to a server?",
            "answer": "No — all rendering, 3D transformations, and high-res PNG exports occur entirely client-side in your browser for 100% privacy."
        }
    ],
    "specs": [
        {
            "label": "Supported Formats",
            "value": "Stories (9:16), Reels, Feed 4:5, Feed 1:1, Carousels, Story Ads, Feed Ads"
        },
        {
            "label": "Export Options",
            "value": "1×, 2×, 3× Retina PNG (With/Without UI Chrome)"
        },
        {
            "label": "3D Phone Stage",
            "value": "Interactive Tilt X/Y/Z, Device Finishes, Studio Backdrops"
        },
        {
            "label": "Engine",
            "value": "HTML Canvas & CSS 3D (100% Client-Side)"
        }
    ],
    "privacyNotes": "All mockup rendering and safe zone checks are processed locally inside your web browser. No graphics or data are sent to external servers.",
    "category": ToolCategory.IMAGE
}, icon: Smartphone, component: createElement(socialmockupcheckerTool) },
    { ...{
    "id": "palette-extractor",
    "title": "Palette Extractor",
    "description": "Extract dominant color palettes, moods, and CSS variables from images.",
    "guideTitle": "How to extract dominant color palettes from any photo",
    "guideContent": "Drop any image to extract dominant color swatches using Canvas color quantization. Explore different moods (Vibrant, Muted, Light, Dark, Pastel), sample custom points with the interactive eyedropper, and copy CSS variables or Tailwind snippets.",
    "faqs": [
        {
            "question": "What formats can I export?",
            "answer": "You can copy individual HEX/RGB/HSL values, CSS Variables, Tailwind config, JSON data, or download a high-res PNG swatch card."
        },
        {
            "question": "Can I pick custom colors from the image?",
            "answer": "Yes! Simply click anywhere on the image preview to sample custom color points."
        }
    ],
    "specs": [
        {
            "label": "Supported Inputs",
            "value": "PNG, JPG, WebP, AVIF, SVG, GIF"
        },
        {
            "label": "Export Options",
            "value": "HEX, CSS Variables, Tailwind, JSON, PNG Card"
        },
        {
            "label": "Color Quantization",
            "value": "Spatial 3D RGB Clustering (100% Local)"
        }
    ],
    "privacyNotes": "Color extraction happens entirely in-browser. No images are uploaded to any server.",
    "category": ToolCategory.IMAGE
}, icon: Palette, component: createElement(paletteextractorTool) },
    { ...{
    "id": "exif-stripper",
    "title": "EXIF Metadata Stripper",
    "description": "Inspect camera info, remove GPS geo-tags, and sanitize photos before sharing.",
    "guideTitle": "How to remove GPS and personal metadata from photos",
    "guideContent": "Digital photos often contain sensitive metadata including GPS coordinates, camera serial numbers, and exact timestamps. Our EXIF stripper audits these hidden tags and losslessly sanitizes the file without touching pixel quality.",
    "faqs": [
        {
            "question": "Does stripping metadata reduce image quality?",
            "answer": "No! For JPEG files, our tool performs a lossless binary segment strip that leaves 100% of your pixel data untouched."
        },
        {
            "question": "What metadata is removed?",
            "answer": "GPS latitude/longitude, camera model, lens specs, shutter speed, ISO, timestamps, and editing software tags."
        }
    ],
    "specs": [
        {
            "label": "Supported Formats",
            "value": "JPEG, PNG, WebP, TIFF"
        },
        {
            "label": "Stripping Engine",
            "value": "Lossless Binary Slice & Canvas Sanitizer"
        },
        {
            "label": "Audit Details",
            "value": "GPS Coordinates, Camera Specs, Timestamps"
        }
    ],
    "privacyNotes": "Your photos are processed entirely on your device. Metadata is stripped locally in memory.",
    "category": ToolCategory.IMAGE
}, icon: EyeOff, component: createElement(exifstripperTool) },
    { ...{
    "id": "base64-url-toolkit",
    "title": "Base64 & URL Toolkit",
    "description": "Encode or decode Base64, Data URIs, URLs, and HTML entities locally in your browser.",
    "popular": true,
    "keywords": [
        "base64 encoder",
        "base64 decoder",
        "url encoder",
        "url decoder",
        "html entities",
        "file to base64"
    ],
    "guideTitle": "How to encode and decode Base64, URLs, and HTML entities",
    "guideContent": "Switch between Base64, URL, and HTML Entity modes. Paste text to encode or decode UTF-8 safely, or add any file to generate a Base64 Data URI instantly on your device.",
    "faqs": [
        {
            "question": "Does Base64 support Unicode/emoji?",
            "answer": "Yes — text is encoded via TextEncoder/TextDecoder UTF-8 bytes so emojis and non-ASCII characters never break."
        }
    ],
    "specs": [
        {
            "label": "Modes",
            "value": "Base64, URL, HTML Entities"
        },
        {
            "label": "File Input",
            "value": "File → Base64 Data URI"
        },
        {
            "label": "Privacy",
            "value": "0 Server Bytes"
        }
    ],
    "privacyNotes": "All encoding and decoding happens in-memory with native browser APIs.",
    "category": ToolCategory.DEV
}, icon: Binary, component: createElement(base64urltoolkitTool) },
    { ...{
    "id": "css-effects-generator",
    "title": "CSS Shadow & Glass Generator",
    "description": "Design CSS box-shadows, border-radius, and glassmorphism cards with instant CSS copy.",
    "keywords": [
        "box shadow generator",
        "css shadow",
        "glassmorphism",
        "border radius",
        "css generator"
    ],
    "guideTitle": "How to generate CSS box-shadows and glassmorphism",
    "guideContent": "Tune horizontal/vertical offset, blur, spread, shadow opacity, border-radius, and backdrop blur with live visual feedback, then copy the generated CSS rule in one click.",
    "faqs": [
        {
            "question": "Can I use the generated CSS in Tailwind or vanilla CSS?",
            "answer": "Yes — the output provides standard CSS properties compatible with every modern browser."
        }
    ],
    "specs": [
        {
            "label": "Controls",
            "value": "Shadow, Radius, Backdrop Blur"
        },
        {
            "label": "Output",
            "value": "Copyable CSS Rule"
        }
    ],
    "privacyNotes": "Pure CSS generator — runs locally in your browser.",
    "category": ToolCategory.DEV
}, icon: Box, component: createElement(csseffectsgeneratorTool) },
    { ...{
    "id": "csv-studio",
    "title": "CSV Studio",
    "description": "Profile, clean, deduplicate, and chart CSV/TSV files right in your browser.",
    "popular": true,
    "keywords": [
        "csv editor",
        "csv cleaner",
        "csv chart",
        "tsv",
        "deduplicate csv",
        "csv to json"
    ],
    "guideTitle": "How to clean and chart CSV files in your browser",
    "guideContent": "Add any CSV or TSV file to inspect column types, missing values, and duplicate rows. Use one-click cleaning actions like Trim Whitespace, Remove Duplicates, or Find & Replace, visualize columns as Bar, Line, or Pie charts, and export clean CSV, TSV, or JSON.",
    "faqs": [
        {
            "question": "Is my CSV data uploaded to a server?",
            "answer": "Never. Parsing, cleaning, charting, and exporting all run locally in your browser memory."
        },
        {
            "question": "Can I export charts from my CSV?",
            "answer": "Yes — switch to the Chart tab to build Bar, Line, or Pie charts and export them as SVG or PNG."
        }
    ],
    "specs": [
        {
            "label": "Formats",
            "value": "CSV, TSV, JSON"
        },
        {
            "label": "Charts",
            "value": "Bar, Line, Pie (SVG/PNG)"
        },
        {
            "label": "Privacy",
            "value": "100% On-Device"
        }
    ],
    "privacyNotes": "Parsed and transformed locally with PapaParse — nothing leaves your device.",
    "category": ToolCategory.DATA
}, icon: Table2, component: createElement(csvstudioTool) },
    { ...{
    "id": "file-inspector",
    "title": "File Inspector",
    "description": "Inspect magic bytes, hex dump, SHA-256 checksum, and metadata for any file locally.",
    "keywords": [
        "file inspector",
        "magic bytes",
        "hex viewer",
        "file signature",
        "sha256",
        "mime detector"
    ],
    "guideTitle": "How to inspect file signatures and metadata",
    "guideContent": "Add any file to read its first bytes (magic signature), inspect a clean hex/ASCII dump, verify its true format regardless of extension, and compute its SHA-256 fingerprint locally.",
    "faqs": [
        {
            "question": "Why check magic bytes instead of the file extension?",
            "answer": "File extensions can be renamed or missing. Magic bytes reveal the true binary signature (e.g. PDF, PNG, ZIP, MP4, ELF)."
        },
        {
            "question": "Does this send my file anywhere?",
            "answer": "Never. Only your browser reads the file slice and computes the checksum."
        }
    ],
    "specs": [
        {
            "label": "Hex View",
            "value": "First 512 bytes + ASCII"
        },
        {
            "label": "Checksum",
            "value": "SHA-256 (WebCrypto)"
        },
        {
            "label": "Privacy",
            "value": "0 Server Bytes"
        }
    ],
    "privacyNotes": "Reads file bytes locally with File.slice and crypto.subtle.digest.",
    "category": ToolCategory.DEV
}, icon: FileSearch, component: createElement(fileinspectorTool) },
    { ...{
    "id": "images-to-pdf",
    "title": "Images to PDF",
    "description": "Combine PNG, JPG, and WebP images into a clean, reorderable PDF document locally.",
    "popular": true,
    "keywords": [
        "images to pdf",
        "jpg to pdf",
        "png to pdf",
        "combine images to pdf",
        "photo to pdf"
    ],
    "guideTitle": "How to convert images to PDF in your browser",
    "guideContent": "Add one or more PNG, JPG, or WebP images, reorder pages, choose A4, US Letter, or Fit-to-Image sizing with optional margins, and export a standard PDF locally via pdf-lib.",
    "faqs": [
        {
            "question": "Are my photos uploaded to a server?",
            "answer": "Never. Image conversion and PDF assembly happen entirely inside your browser."
        },
        {
            "question": "Can I reorder images before exporting?",
            "answer": "Yes — use the arrow controls on any image card to adjust its page order."
        }
    ],
    "specs": [
        {
            "label": "Inputs",
            "value": "PNG, JPG, WebP"
        },
        {
            "label": "Page Sizes",
            "value": "A4, Letter, Fit Image"
        },
        {
            "label": "Engine",
            "value": "pdf-lib (On-Device)"
        }
    ],
    "privacyNotes": "Assembles PDFs locally in-memory with pdf-lib — 0 server uploads.",
    "category": ToolCategory.DOCS
}, icon: Images, component: createElement(imagestopdfTool) },
    { ...{
    "id": "invoice-generator",
    "title": "Invoice Generator",
    "description": "Create clean PDF invoices and receipts with tax, discounts, and line items in your browser.",
    "popular": true,
    "keywords": [
        "invoice maker",
        "pdf invoice",
        "receipt generator",
        "freelance invoice",
        "bill generator"
    ],
    "guideTitle": "How to generate a PDF invoice privately",
    "guideContent": "Fill in your business details, client info, line items, and optional tax or discount rates. Preview the formatted invoice live and export a crisp A4 PDF directly in your browser.",
    "faqs": [
        {
            "question": "Is there any watermark on the exported PDF?",
            "answer": "Never. Exported invoices are 100% watermark-free and free for unlimited use."
        },
        {
            "question": "Are my client or financial details saved on a server?",
            "answer": "No — everything is rendered locally via jsPDF and stays on your device."
        }
    ],
    "specs": [
        {
            "label": "Output",
            "value": "A4 PDF (jsPDF)"
        },
        {
            "label": "Currencies",
            "value": "USD, EUR, GBP, INR"
        },
        {
            "label": "Watermarks",
            "value": "None"
        }
    ],
    "privacyNotes": "PDF generation runs locally via jsPDF — zero client data leaves your browser.",
    "category": ToolCategory.DOCS
}, icon: Receipt, component: createElement(invoicegeneratorTool) },
    { ...{
    "id": "json-formatter",
    "title": "JSON Formatter",
    "description": "Validate, format, and sort JSON with error positions.",
    "guideTitle": "How to format and validate JSON",
    "guideContent": "Paste JSON to beautify or minify it, sort object keys, choose your indentation style, and get precise line/column positions when the input is invalid. Everything runs locally in your browser.",
    "faqs": [
        {
            "question": "Does it validate broken JSON?",
            "answer": "Yes — errors are shown with the exact line and column of the offending character."
        },
        {
            "question": "Can I sort keys?",
            "answer": "Yes, sort keys alphabetically (arrays keep their order)."
        }
    ],
    "specs": [
        {
            "label": "Indent",
            "value": "2 spaces / 4 spaces / Tab"
        },
        {
            "label": "Modes",
            "value": "Beautify / Minify / Sort"
        },
        {
            "label": "Errors",
            "value": "Line & column position"
        }
    ],
    "privacyNotes": "Parses in-memory with native JSON APIs — nothing leaves your machine.",
    "category": ToolCategory.DATA
}, icon: FileJson, component: createElement(jsonformatterTool) },
    { ...{
    "id": "local-transcribe",
    "title": "Local Transcribe (Whisper)",
    "description": "Transcribe audio and video to text, SRT, and VTT 100% locally using OpenAI Whisper in your browser.",
    "popular": true,
    "keywords": [
        "transcribe",
        "whisper",
        "speech to text",
        "subtitles",
        "srt generator",
        "offline transcription"
    ],
    "guideTitle": "How to transcribe audio and video privately in your browser",
    "guideContent": "Select a Whisper ONNX model (Tiny or Base), add any audio or video file, and transcribe locally using WebAssembly/WebGPU. Your model downloads once and caches in your browser — your audio and video files are never uploaded to any server.",
    "faqs": [
        {
            "question": "Are my recordings or videos uploaded to a server?",
            "answer": "Never. Once the open-source Whisper ONNX model is cached in your browser, transcription runs 100% offline on your device."
        },
        {
            "question": "What subtitle formats can I export?",
            "answer": "You can copy plain text or download .txt, .srt, and .vtt subtitle files with timestamps."
        }
    ],
    "specs": [
        {
            "label": "Models",
            "value": "Whisper Tiny / Base (Open Source)"
        },
        {
            "label": "Exports",
            "value": "TXT, SRT, VTT"
        },
        {
            "label": "Privacy",
            "value": "0 Media Uploads"
        }
    ],
    "privacyNotes": "Downloads open-source Whisper ONNX weights once to browser cache; audio/video never leaves your device.",
    "category": ToolCategory.AUDIO
}, icon: Captions, component: createElement(localtranscribeTool) },
    { ...{
    "id": "local-tts",
    "title": "Local Text to Speech",
    "description": "Generate natural speech and downloadable WAV audio 100% locally using SpeechT5 ONNX or system voices.",
    "popular": true,
    "keywords": [
        "text to speech",
        "tts",
        "speecht5",
        "offline tts",
        "voice generator",
        "wav generator"
    ],
    "guideTitle": "How to generate speech locally in your browser",
    "guideContent": "Type or paste your script, pick either Instant Local System Voices or the downloadable SpeechT5 Neural ONNX model (cached in your browser), preview speech, and export a clean .wav file without uploading any text to a server.",
    "faqs": [
        {
            "question": "Does it send my script to any cloud TTS API?",
            "answer": "Never. Both the SpeechT5 ONNX neural model and system speech synthesis run 100% locally on your device."
        },
        {
            "question": "Can I download the generated audio?",
            "answer": "Yes — the SpeechT5 Neural mode synthesizes a standard 16 kHz WAV file you can play and download immediately."
        }
    ],
    "specs": [
        {
            "label": "Neural Model",
            "value": "SpeechT5 + HiFi-GAN (ONNX)"
        },
        {
            "label": "Output",
            "value": "16 kHz WAV Audio"
        },
        {
            "label": "Privacy",
            "value": "100% On-Device"
        }
    ],
    "privacyNotes": "Downloads open-source SpeechT5 ONNX weights once to browser cache; text never leaves your device.",
    "category": ToolCategory.AUDIO
}, icon: AudioLines, component: createElement(localttsTool) },
    { ...{
    "id": "pdf-editor",
    "title": "PDF Editor",
    "description": "Annotate, draw, add text, sign, reorder, rotate, and export PDFs right in your browser.",
    "popular": true,
    "keywords": [
        "pdf editor",
        "edit pdf",
        "sign pdf",
        "annotate pdf",
        "draw on pdf",
        "add text to pdf"
    ],
    "guideTitle": "How to edit and sign PDFs in your browser",
    "guideContent": "Add any PDF or start from a blank A4 page. Use the toolbar to draw with Pen or Highlighter, place Text boxes, draw Shapes or Arrows, stamp a handwritten Signature, insert Images, reorder or rotate pages, edit PDF metadata, and export a standard PDF locally.",
    "faqs": [
        {
            "question": "Are my PDFs uploaded to a server?",
            "answer": "Never. Pages are rendered with PDF.js and compiled with pdf-lib entirely inside your browser."
        },
        {
            "question": "Can I sign a PDF without printing it?",
            "answer": "Yes — click Sign in the toolbar, draw your signature on the pad, and click anywhere on the page to place it."
        }
    ],
    "specs": [
        {
            "label": "Tools",
            "value": "Draw, Highlight, Text, Shapes, Sign, Image"
        },
        {
            "label": "Pages",
            "value": "Reorder, Rotate, Add Blank, Delete"
        },
        {
            "label": "Engine",
            "value": "PDF.js + pdf-lib (On-Device)"
        }
    ],
    "privacyNotes": "Rendered and exported 100% locally via PDF.js and pdf-lib — zero server uploads.",
    "category": ToolCategory.DOCS
}, icon: FilePenLine, component: createElement(pdfeditorTool) },
    { ...{
    "id": "qr-generator",
    "title": "QR Generator",
    "description": "Create customizable QR codes for links and text.",
    "popular": false,
    "guideTitle": "Generate custom QR codes with colors and logos",
    "guideContent": "Create scanable QR codes for your websites, Wi-Fi networks, or business cards. Customize the colors, add your brand logo in the center, and adjust the error correction level to ensure reliable scanning.",
    "faqs": [
        {
            "question": "Do QR codes expire?",
            "answer": "No, these are static QR codes; they will work as long as the destination URL is active."
        },
        {
            "question": "Can I add a custom logo?",
            "answer": "Yes, you can upload a PNG or SVG logo to be embedded in the center of the code."
        }
    ],
    "specs": [
        {
            "label": "Types",
            "value": "URL, Text, Wi-Fi, vCard"
        },
        {
            "label": "Export",
            "value": "PNG, SVG, JPG"
        },
        {
            "label": "Customization",
            "value": "Colors, Logos, Corner Styles"
        }
    ],
    "privacyNotes": "QR generation happens on your device. We do not track the URLs you generate.",
    "keywords": [
        "qr code generator",
        "custom qr",
        "wifi qr"
    ],
    "category": ToolCategory.IMAGE
}, icon: QrCode, component: createElement(qrgeneratorTool) },
    { ...{
    "id": "recipe-runner",
    "title": "Recipe Runner",
    "description": "Run community presets: video, audio, and image conversions in one click.",
    "popular": false,
    "guideTitle": "How to run a conversion preset",
    "guideContent": "Pick a recipe, drop a file, and download the result. Recipes are plain JSON presets maintained by the community — no new code runs, just trusted engines with prebuilt settings.",
    "faqs": [
        {
            "question": "What is a recipe?",
            "answer": "A JSON preset (FFmpeg args, image format settings) versioned in recipes/. Anyone can propose one via a tool-request issue."
        },
        {
            "question": "Is it private?",
            "answer": "Yes. Recipes execute locally in your browser with the same engines as the built-in tools."
        }
    ],
    "specs": [
        {
            "label": "Source",
            "value": "recipes/*.json"
        },
        {
            "label": "Engines",
            "value": "FFmpeg WASM, Canvas"
        },
        {
            "label": "Adds code?",
            "value": "No — data only"
        }
    ],
    "privacyNotes": "Recipes run locally. Nothing is uploaded.",
    "keywords": [
        "preset",
        "recipe",
        "batch convert",
        "ffmpeg preset"
    ],
    "category": ToolCategory.DEV
}, icon: ChefHat, component: createElement(reciperunnerTool) },
    { ...{
    "id": "regex-tester",
    "title": "Regex Tester",
    "description": "Test regular expressions with live match highlighting, capture groups, and replace preview.",
    "popular": true,
    "keywords": [
        "regex tester",
        "regular expression",
        "regex debugger",
        "regex replace",
        "capture groups"
    ],
    "guideTitle": "How to test and debug regular expressions",
    "guideContent": "Enter a pattern and flags (g, i, m, s), test against sample text with real-time match highlighting, inspect capture groups and indices, or preview string replacements locally.",
    "faqs": [
        {
            "question": "Which regex engine does it use?",
            "answer": "It uses your browser's native ECMAScript RegExp engine with full Unicode and lookbehind support."
        }
    ],
    "specs": [
        {
            "label": "Flags",
            "value": "g, i, m, s, u"
        },
        {
            "label": "Presets",
            "value": "Email, URL, IPv4, Date, Hex"
        },
        {
            "label": "Privacy",
            "value": "100% On-Device"
        }
    ],
    "privacyNotes": "Evaluated locally with native JavaScript RegExp — zero server requests.",
    "category": ToolCategory.DEV
}, icon: Regex, component: createElement(regextesterTool) },
    { ...{
    "id": "security-toolkit",
    "title": "Security Toolkit",
    "description": "Generate high-entropy passwords, decode JWT tokens, and compute SHA/HMAC hashes locally.",
    "popular": true,
    "keywords": [
        "password generator",
        "jwt decoder",
        "sha256 hash",
        "hmac",
        "passphrase",
        "entropy"
    ],
    "guideTitle": "How to use the On-Device Security Toolkit",
    "guideContent": "Switch between Password Generator, JWT Decoder, and Hash/HMAC Generator. Every random byte, token decode, and cryptographic digest is computed locally via the browser Web Crypto API.",
    "faqs": [
        {
            "question": "Are my passwords or JWT tokens sent anywhere?",
            "answer": "Never. Generation uses window.crypto.getRandomValues and hashing uses crypto.subtle — zero network requests."
        },
        {
            "question": "Can I hash a local file?",
            "answer": "Yes — in the Hash tab, add any file to compute its SHA-256, SHA-512, SHA-384, or SHA-1 checksum."
        }
    ],
    "specs": [
        {
            "label": "Entropy",
            "value": "crypto.getRandomValues"
        },
        {
            "label": "Hashes",
            "value": "SHA-1/256/384/512, HMAC"
        },
        {
            "label": "Privacy",
            "value": "100% Offline WebCrypto"
        }
    ],
    "privacyNotes": "Uses native Web Crypto API (getRandomValues & subtle.digest) — zero network traffic.",
    "category": ToolCategory.DEV
}, icon: ShieldCheck, component: createElement(securitytoolkitTool) },
    { ...{
    "id": "timestamp-uuid",
    "title": "Timestamp & UUID Suite",
    "description": "Convert Unix timestamps, generate bulk UUID v4 / NanoIDs, and explain cron expressions.",
    "popular": true,
    "keywords": [
        "unix timestamp",
        "epoch converter",
        "uuid generator",
        "nanoid",
        "cron explainer"
    ],
    "guideTitle": "How to convert Unix timestamps and generate UUIDs",
    "guideContent": "Convert Unix epoch seconds or milliseconds to ISO-8601, UTC, and local dates, generate bulk cryptographic UUID v4 or NanoID strings, and decode standard 5-field cron schedules.",
    "faqs": [
        {
            "question": "Are generated UUIDs cryptographically random?",
            "answer": "Yes — UUIDs use native crypto.randomUUID() and NanoIDs use crypto.getRandomValues()."
        }
    ],
    "specs": [
        {
            "label": "Timestamps",
            "value": "Seconds / Milliseconds / ISO"
        },
        {
            "label": "IDs",
            "value": "UUID v4 & NanoID (Bulk)"
        },
        {
            "label": "Cron",
            "value": "5-Field Human Explainer"
        }
    ],
    "privacyNotes": "Runs 100% locally with Web Crypto and native Intl.DateTimeFormat.",
    "category": ToolCategory.DEV
}, icon: Clock, component: createElement(timestampuuidTool) },
    { ...{
    "id": "unit-converter",
    "title": "Unit Converter",
    "description": "Convert length, weight, temperature, data size, speed, and time units instantly.",
    "keywords": [
        "unit converter",
        "bytes to mb",
        "celsius to fahrenheit",
        "kg to lbs",
        "km to miles"
    ],
    "guideTitle": "How to convert everyday and engineering units",
    "guideContent": "Select a category (Length, Weight, Temperature, Data Size, Speed, or Time), enter a value, and see instant conversions across all units in real time.",
    "faqs": [
        {
            "question": "Does Data Size support both KB/MB and KiB/MiB?",
            "answer": "It uses standard 1024-byte binary multiples (Bytes, KB, MB, GB, TB) plus bits."
        }
    ],
    "specs": [
        {
            "label": "Categories",
            "value": "6 (Length, Weight, Temp, Data, Speed, Time)"
        },
        {
            "label": "Execution",
            "value": "Instant Client-Side Math"
        }
    ],
    "privacyNotes": "Pure in-memory math — zero network traffic.",
    "category": ToolCategory.DEV
}, icon: Scale, component: createElement(unitconverterTool) },
    { ...{
    "id": "video-frame-extractor",
    "title": "Video Frame Extractor",
    "description": "Grab crisp PNG/JPG frames from any video and generate a thumbnail contact sheet instantly.",
    "popular": true,
    "keywords": [
        "video frame extractor",
        "thumbnail sheet",
        "contact sheet",
        "video to png",
        "extract frames"
    ],
    "guideTitle": "How to extract video frames and thumbnail sheets",
    "guideContent": "Add any MP4, WebM, or MOV video. Scrub to any exact timestamp to grab a full-resolution PNG or JPG frame, or switch to Thumbnail Sheet to generate a custom grid contact sheet with timestamps — 0ms startup with native browser video decoding.",
    "faqs": [
        {
            "question": "Does this require downloading an engine?",
            "answer": "No — it uses your browser's native hardware-accelerated video decoder and Canvas API for instant frame grabs."
        },
        {
            "question": "Are my videos uploaded anywhere?",
            "answer": "Never. Everything runs locally in your browser tab."
        }
    ],
    "specs": [
        {
            "label": "Output",
            "value": "PNG / JPG Frames & Contact Sheet"
        },
        {
            "label": "Grids",
            "value": "3×3, 4×3, 4×4, 5×4"
        },
        {
            "label": "Startup",
            "value": "Instant (Native Video)"
        }
    ],
    "privacyNotes": "Decoded locally with HTMLVideoElement + Canvas — 0 server bytes.",
    "category": ToolCategory.VIDEO
}, icon: Film, component: createElement(videoframeextractorTool) },
    { ...{
    "id": "wcag-contrast-checker",
    "title": "WCAG Contrast Checker",
    "description": "Check foreground and background color contrast ratios against WCAG AA and AAA standards.",
    "keywords": [
        "wcag contrast",
        "color contrast checker",
        "accessibility",
        "a11y",
        "aa aaa contrast"
    ],
    "guideTitle": "How to check WCAG 2.1 color contrast",
    "guideContent": "Pick or paste foreground and background HEX colors to compute the exact WCAG 2.1 relative luminance contrast ratio, inspect AA/AAA pass/fail badges for normal and large text, and preview live UI components.",
    "faqs": [
        {
            "question": "What contrast ratio is required for WCAG AA?",
            "answer": "4.5:1 for normal text and 3:1 for large text (18pt+ or 14pt+ bold) or UI components."
        }
    ],
    "specs": [
        {
            "label": "Standard",
            "value": "WCAG 2.1 (AA & AAA)"
        },
        {
            "label": "Preview",
            "value": "Normal, Large & UI Controls"
        }
    ],
    "privacyNotes": "Computed locally using relative luminance math.",
    "category": ToolCategory.IMAGE
}, icon: Contrast, component: createElement(wcagcontrastcheckerTool) },
    { ...{
    "id": "zip-studio",
    "title": "ZIP Studio",
    "description": "Create or extract ZIP archives right in your browser with zero server uploads.",
    "popular": true,
    "keywords": [
        "zip extractor",
        "unzip online",
        "create zip",
        "zip archive",
        "compress files"
    ],
    "guideTitle": "How to create or extract ZIP archives locally",
    "guideContent": "Add a .zip archive to browse and extract its contents, or add multiple files to bundle them into a compressed .zip archive. Everything runs in-memory with JSZip.",
    "faqs": [
        {
            "question": "Are my archived files uploaded anywhere?",
            "answer": "No. Archive reading and compression happen entirely inside your browser tab."
        },
        {
            "question": "Can I extract a single file from a ZIP without downloading the rest?",
            "answer": "Yes — browse the file list and click Download on any individual entry."
        }
    ],
    "specs": [
        {
            "label": "Modes",
            "value": "Extract & Create ZIP"
        },
        {
            "label": "Engine",
            "value": "JSZip (In-Memory)"
        },
        {
            "label": "Privacy",
            "value": "0 Server Bytes"
        }
    ],
    "privacyNotes": "Archives are unpacked and compressed in-memory via JSZip — nothing leaves your device.",
    "category": ToolCategory.DOCS
}, icon: FileArchive, component: createElement(zipstudioTool) },
];
