import React, { useState, useEffect } from 'react';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import {
    Code2, Braces, Copy, Check, Trash2, Wand2, Minimize,
    Download, FileJson, FileCode, FileType, AlignLeft
} from 'lucide-react';
import { xml2json, json2xml } from 'xml-js';

type Language = 'JSON' | 'HTML' | 'CSS' | 'XML';

export const CodeFormatter: React.FC = () => {
    const [input, setInput] = useState('');
    const [language, setLanguage] = useState<Language>('JSON');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [tabSize, setTabSize] = useState(2);

    const prevInputRef = React.useRef('');

    // Auto-detect language
    useEffect(() => {
        const trimmed = input.trim();
        if (!prevInputRef.current && trimmed) {
            if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
                setLanguage('JSON');
            } else if (trimmed.startsWith('<')) {
                if (trimmed.includes('xml version')) setLanguage('XML');
                else setLanguage('HTML');
            } else if (trimmed.includes('{') && trimmed.includes(';') && !trimmed.startsWith('<')) {
                setLanguage('CSS');
            }
        }
        prevInputRef.current = input;
    }, [input]);

    const formatJSON = (minify: boolean) => {
        try {
            const parsed = JSON.parse(input);
            return minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, tabSize);
        } catch (e: any) {
            throw new Error("Invalid JSON: " + e.message);
        }
    };

    const formatXML = (minify: boolean) => {
        try {
            // Using xml-js: convert to JS obj then back to XML with formatting
            // Note: This is loop-back conversion, it validates structure too.
            const jsObj = xml2json(input, { compact: true });
            return json2xml(jsObj, { compact: true, spaces: minify ? 0 : tabSize });
        } catch (e: any) {
            // Fallback for simple XML if the library fails or for partial fragments
            if (minify) return input.replace(/>\s+</g, '><').trim();
            throw new Error("Invalid XML: " + e.message);
        }
    };

    const formatCSS = (minify: boolean) => {
        if (minify) {
            return input
                .replace(/\s+/g, ' ')
                .replace(/ ?\{ ?/g, '{')
                .replace(/ ?\} ?/g, '}')
                .replace(/ ?; ?/g, ';')
                .replace(/ ?: ?/g, ':')
                .trim();
        } else {
            return input
                .replace(/\s+/g, ' ')
                .replace(/\{/g, ' {\n')
                .replace(/\}/g, '}\n')
                .replace(/;/g, ';\n')
                .replace(/:/g, ': ')
                .replace(/\n\s*/g, '\n') // clean up
                .replace(/;\n([^}])/g, ';\n' + ' '.repeat(tabSize) + '$1') // indent props
                .replace(/\{\n/g, '{\n' + ' '.repeat(tabSize)) // indent first prop
                .trim();
        }
    };

    const formatHTML = (html: string): string => {
        try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, 'text/html');
            const serialized = new XMLSerializer().serializeToString(doc.documentElement);
            // Simple indent pass
            let indent = 0;
            return serialized.replace(/></g, '>\n<').split('\n').map(line => {
                if (line.match(/^<\/[^>]+>/)) indent = Math.max(0, indent - 2);
                const result = ' '.repeat(indent) + line.trim();
                if (line.match(/^<[^/][^>]*[^/]>$/) && !line.match(/^<(br|hr|img|input|link|meta)/i)) indent += 2;
                return result;
            }).join('\n');
        } catch {
            return html;
        }
    };

    const process = (minify: boolean) => {
        setError(null);
        if (!input.trim()) return;

        try {
            let result = '';
            switch (language) {
                case 'JSON': result = formatJSON(minify); break;
                case 'XML': result = formatXML(minify); break;
                case 'CSS': result = formatCSS(minify); break;
                // For HTML we use a simplified robust approach or DOMParser if needed, 
                // but regex approach above is decent for client-side tool without heavy libs
                case 'HTML': result = formatHTML(input); break;
            }
            setInput(result);
        } catch (e: any) {
            setError(e.message || "Formatting failed");
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(input);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        if (!input) return;
        const ext = language.toLowerCase();
        const blob = new Blob([input], { type: `text/${ext}` });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `formatted.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const getIcon = () => {
        switch (language) {
            case 'JSON': return <FileJson size={32} className="text-yellow-500" />;
            case 'HTML': return <FileCode size={32} className="text-orange-500" />;
            case 'CSS': return <FileType size={32} className="text-blue-500" />;
            case 'XML': return <Code2 size={32} className="text-green-500" />;
        }
    };

    return (
        <div className="max-w-6xl mx-auto min-h-[calc(100dvh-140px)] lg:h-[calc(100dvh-140px)] flex flex-col animate-slide-up">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <div className="flex items-center gap-3">
                    {getIcon()}
                    <div>
                        <h2 className="text-2xl font-black text-white font-unbounded">Code Formatter</h2>
                        <p className="text-xs text-zinc-400">Universal Beautifier & Minifier</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Language Selector */}
                    <SegmentedControl<Language>
                        ariaLabel="Code language"
                        value={language}
                        onChange={setLanguage}
                        className="mr-1"
                        options={[
                            { id: 'JSON', label: 'JSON' },
                            { id: 'HTML', label: 'HTML' },
                            { id: 'CSS', label: 'CSS' },
                            { id: 'XML', label: 'XML' },
                        ]}
                    />

                    <Button variant="secondary" onClick={() => setInput('')} size="sm" disabled={!input} aria-label="Clear code">
                        <Trash2 size={16} className="md:mr-2" aria-hidden="true" /> <span className="hidden md:inline">Clear</span>
                    </Button>
                    <Button variant="secondary" onClick={handleDownload} size="sm" disabled={!input} aria-label="Download formatted code">
                        <Download size={16} className="md:mr-2" aria-hidden="true" /> <span className="hidden md:inline">Download</span>
                    </Button>
                    <Button variant="secondary" onClick={() => process(true)} size="sm" disabled={!input.trim()}>
                        <Minimize size={16} className="mr-2" aria-hidden="true" /> Minify
                    </Button>
                    <Button onClick={() => process(false)} className="bg-indigo-600 hover:bg-indigo-500 text-white border-none" size="sm" disabled={!input.trim()}>
                        <Wand2 size={16} className="mr-2" aria-hidden="true" /> Beautify
                    </Button>
                </div>
            </div>

            <div className="flex-1 min-h-[320px] bg-zinc-900 rounded-2xl border border-white/[0.08] p-1 flex flex-col shadow-xl overflow-hidden relative group">
                {/* Editor Header */}
                <div className="bg-zinc-900/50 border-b border-white/[0.08] px-4 py-2 flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">{language} Input</span>

                        {/* Tab Size Control */}
                        <div className="flex items-center gap-2 border-l border-white/[0.08] pl-4">
                            <span className="text-[10px] text-zinc-400 uppercase font-bold">Indent</span>
                            <SegmentedControl
                                ariaLabel="Indent spaces"
                                value={String(tabSize)}
                                onChange={(val) => setTabSize(Number(val))}
                                itemClassName="px-2 py-0.5 tabular-nums"
                                options={[
                                    { id: '2', label: '2' },
                                    { id: '4', label: '4' },
                                ]}
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="text-[10px] text-zinc-500 font-mono tabular-nums">
                            {input.length.toLocaleString()} chars
                        </div>
                        <button
                            type="button"
                            onClick={handleCopy}
                            aria-label="Copy formatted code"
                            className="text-xs flex items-center gap-1.5 text-zinc-300 hover:text-white transition-colors bg-zinc-800/50 hover:bg-zinc-800 px-2.5 py-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                        >
                            {copied ? <Check size={12} className="text-emerald-400" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                            {copied ? 'Copied' : 'Copy'}
                        </button>
                    </div>
                </div>

                <div className="flex-1 relative min-h-0">
                    <textarea
                        aria-label={`${language} code editor`}
                        className="w-full h-full bg-zinc-950 p-6 font-mono text-sm text-zinc-300 resize-none outline-none focus-visible:bg-black focus-visible:ring-2 focus-visible:ring-indigo-500/60 transition-colors custom-scrollbar leading-relaxed"
                        placeholder={`Paste your ${language} code here...`}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        spellCheck={false}
                    />

                    {/* Watermark/Empty State */}
                    {!input && (
                        <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-[0.02]">
                            <AlignLeft size={120} aria-hidden="true" />
                        </div>
                    )}

                    {/* Error Toast */}
                    {error && (
                        <div className="absolute bottom-6 left-6 right-6 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl backdrop-blur-md text-sm font-mono flex items-center animate-slide-up shadow-2xl">
                            <Braces size={16} className="mr-2 shrink-0" aria-hidden="true" />
                            <span className="truncate">{error}</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
