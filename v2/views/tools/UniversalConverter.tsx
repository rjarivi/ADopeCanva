import React, { useState, useEffect, useRef } from 'react';
import {
    ArrowRightLeft, Copy, Download, Trash2, Plus,
    FileJson, FileCode, FileSpreadsheet, FileText, AlertCircle, Check
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import Papa from 'papaparse';
import yaml from 'js-yaml';
import { js2xml, xml2js } from 'xml-js';

type Format = 'json' | 'xml' | 'csv' | 'yaml';

interface FormatOption {
    value: Format;
    label: string;
    icon: React.ElementType;
}

const FORMATS: FormatOption[] = [
    { value: 'json', label: 'JSON', icon: FileJson },
    { value: 'xml', label: 'XML', icon: FileCode },
    { value: 'csv', label: 'CSV', icon: FileSpreadsheet },
    { value: 'yaml', label: 'YAML', icon: FileText },
];

export const UniversalConverter: React.FC = () => {
    const [input, setInput] = useState('');
    const [output, setOutput] = useState('');
    const [inputFormat, setInputFormat] = useState<Format>('json');
    const [outputFormat, setOutputFormat] = useState<Format>('csv');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [csvDelimiter, setCsvDelimiter] = useState<',' | ';' | '\t' | '|'>(',');
    const [csvHeader, setCsvHeader] = useState(true);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Auto-convert when input, formats, or CSV options change
    useEffect(() => {
        if (!input.trim()) {
            setOutput('');
            setError(null);
            return;
        }

        const timer = setTimeout(() => {
            convertData();
        }, 120);

        return () => clearTimeout(timer);
    }, [input, inputFormat, outputFormat, csvDelimiter, csvHeader]);

    const parseInput = (data: string, format: Format): any => {
        try {
            switch (format) {
                case 'json':
                    return JSON.parse(data);
                case 'xml':
                    // compact: true helps reduce standard converting noise
                    const xmlData = xml2js(data, { compact: true });
                    // Usually requires unwrapping the root if simple conversion
                    return xmlData;
                case 'csv': {
                    const csvResult = Papa.parse(data.trim(), { header: csvHeader, dynamicTyping: true, delimiter: csvDelimiter, skipEmptyLines: true });
                    if (csvResult.errors.length > 0) throw new Error(csvResult.errors[0].message);
                    return csvResult.data;
                }
                case 'yaml':
                    return yaml.load(data);
                default:
                    throw new Error('Unsupported input format');
            }
        } catch (e) {
            throw new Error(`Invalid ${format.toUpperCase()}: ${e instanceof Error ? e.message : 'Unknown error'}`);
        }
    };

    const flattenObj = (obj: any, prefix = ''): Record<string, any> => {
        return Object.keys(obj).reduce((acc, key) => {
            const val = obj[key];
            const newKey = prefix ? `${prefix}.${key}` : key;
            if (val && typeof val === 'object' && !Array.isArray(val) && val._text === undefined) {
                Object.assign(acc, flattenObj(val, newKey));
            } else {
                acc[newKey] = val?._text ?? val;
            }
            return acc;
        }, {} as Record<string, any>);
    };

    const stringifyOutput = (data: any, format: Format): string => {
        try {
            switch (format) {
                case 'json':
                    return JSON.stringify(data, null, 2);
                case 'xml':
                    const xmlData = Array.isArray(data) ? { root: { item: data } } : data;
                    return js2xml(xmlData, { compact: true, spaces: 2 });
                case 'csv': {
                    // Respect the delimiter option; unparse takes the configured delimiter
                    let csvInput = Array.isArray(data) ? data : [data];
                    csvInput = (csvInput as any[]).map(row => flattenObj(row));
                    return Papa.unparse(csvInput, { delimiter: csvDelimiter });
                }
                case 'yaml':
                    return yaml.dump(data);
                default:
                    throw new Error('Unsupported output format');
            }
        } catch (e) {
            throw new Error(`Failed to convert to ${format.toUpperCase()}: ${e instanceof Error ? e.message : 'Unknown error'}`);
        }
    };

    const convertData = () => {
        setError(null);
        try {
            // 1. Parse Input
            const parsed = parseInput(input, inputFormat);

            // 2. Stringify to Output
            // Special handling if trying to convert array (CSV) to Object (XML root) sometimes needs care, 
            // but libs usually handle basic cases.
            if (!parsed) throw new Error("Parsed data is empty");

            const result = stringifyOutput(parsed, outputFormat);
            setOutput(result);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Conversion Failed');
            setOutput(''); // Clear output on error to avoid confusion? Or keep stale? User prefers clear usually.
        }
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(output);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleUpload = async (f: File) => {
        try {
            const text = await f.text();
            const ext = f.name.split('.').pop()?.toLowerCase();
            let detected: Format | null = null;
            if (ext === 'csv') detected = 'csv';
            else if (ext === 'json') detected = 'json';
            else if (ext === 'xml') detected = 'xml';
            else if (ext === 'yaml' || ext === 'yml') detected = 'yaml';
            if (detected) {
                setInputFormat(detected);
                setOutputFormat(prev => prev === detected ? (detected === 'csv' ? 'json' : 'csv') : prev);
            }
            setInput(text);
            setError(null);
        } catch {
            setError('Could not read that file as text.');
        }
    };

    const downloadOutput = () => {
        const blob = new Blob([output], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `converted.${outputFormat}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <div className="w-full h-full overflow-y-auto no-scrollbar">
        <div className="container mx-auto px-4 md:px-6 py-6 min-h-full flex flex-col justify-center animate-fade-in text-center">
            {/* Header */}
            <div className="flex-none space-y-2.5 mb-6 md:mb-8">
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-white flex items-center justify-center gap-3 font-unbounded">
                    <span className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
                        <ArrowRightLeft size={22} aria-hidden="true" />
                    </span>
                    Universal Converter
                </h2>
                <p className="text-sm md:text-base text-zinc-400 max-w-2xl mx-auto">
                    Transform structured data between JSON, XML, CSV, and YAML locally in your browser.
                </p>
            </div>

            {/* Error Banner */}
            {error && (
                <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 p-3.5 rounded-xl flex items-center justify-center gap-2.5 animate-slide-up mb-5 max-w-2xl mx-auto">
                    <AlertCircle size={18} aria-hidden="true" />
                    <span className="font-mono text-xs md:text-sm">{error}</span>
                </div>
            )}

            {/* Main Converter Area */}
            <div className="flex-1 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-5 min-h-[420px]">
                {/* Input Panel */}
                <div className="flex flex-col min-h-[320px] bg-zinc-900/50 rounded-2xl border border-white/[0.08] overflow-hidden hover:border-indigo-500/30 transition-colors">
                    <div className="p-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-zinc-950/60">
                        <div className="flex items-center gap-2">
                            <div className="w-32">
                                <Select
                                    size="sm"
                                    value={inputFormat}
                                    onChange={(val) => setInputFormat(val as Format)}
                                    options={FORMATS}
                                    title="Input format"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                title="Load a text file (.json, .xml, .csv, .yaml, .txt)"
                                className="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium px-3 py-1.5 rounded-lg border border-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                <Plus size={14} aria-hidden="true" /> Add File
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                aria-label="Load data file"
                                accept=".json,.xml,.csv,.yaml,.yml,.txt,.tsv,text/plain"
                                className="hidden"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) handleUpload(f);
                                    e.target.value = '';
                                }}
                            />
                        </div>
                        <Button type="button" variant="ghost" size="sm" onClick={() => { setInput(''); setOutput(''); setError(null); }}>
                            <Trash2 size={14} aria-hidden="true" /> Clear
                        </Button>
                    </div>
                    {inputFormat === 'csv' && (
                        <div className="px-4 py-2.5 border-b border-white/[0.08] bg-zinc-950/40 flex flex-wrap items-center gap-3">
                            <span className="text-[11px] font-medium text-zinc-400 shrink-0">Delimiter</span>
                            <div className="w-36">
                                <Select
                                    size="sm"
                                    value={csvDelimiter === '\t' ? 'tab' : csvDelimiter}
                                    onChange={(val) => setCsvDelimiter((val === 'tab' ? '\t' : val) as ',' | ';' | '|' | '\t')}
                                    title="CSV Delimiter"
                                    options={[
                                        { value: ',', label: 'Comma (,)' },
                                        { value: ';', label: 'Semicolon (;)' },
                                        { value: 'tab', label: 'Tab (\\t)' },
                                        { value: '|', label: 'Pipe (|)' }
                                    ]}
                                />
                            </div>
                            <Toggle
                                enabled={csvHeader}
                                onChange={setCsvHeader}
                                label="Header Row"
                            />
                        </div>
                    )}
                    <textarea
                        aria-label={`${inputFormat.toUpperCase()} input`}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={`Paste or add your ${inputFormat.toUpperCase()} here...`}
                        className="flex-1 w-full bg-zinc-950/50 p-5 text-sm font-mono text-zinc-200 outline-none resize-none placeholder:text-zinc-600 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/60 custom-scrollbar"
                        spellCheck={false}
                    />
                </div>

                {/* Output Panel */}
                <div className="flex flex-col min-h-[320px] bg-zinc-900/50 rounded-2xl border border-white/[0.08] overflow-hidden hover:border-indigo-500/30 transition-colors">
                    <div className="p-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-zinc-950/60">
                        <div className="flex items-center gap-2.5">
                            <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider font-unbounded flex items-center gap-1.5">
                                <FileText size={15} aria-hidden="true" /> Output
                            </span>
                            <div className="w-32">
                                <Select
                                    size="sm"
                                    value={outputFormat}
                                    onChange={(val) => setOutputFormat(val as Format)}
                                    options={FORMATS}
                                    title="Output format"
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="secondary" size="sm" onClick={copyToClipboard} disabled={!output}>
                                {copied ? <><Check size={14} className="text-emerald-400" aria-hidden="true" /> Copied</> : <><Copy size={14} aria-hidden="true" /> Copy</>}
                            </Button>
                            <Button type="button" size="sm" onClick={downloadOutput} disabled={!output}>
                                <Download size={14} aria-hidden="true" /> Download
                            </Button>
                        </div>
                    </div>
                    <textarea
                        aria-label={`${outputFormat.toUpperCase()} output`}
                        value={output}
                        readOnly
                        placeholder={`Resulting ${outputFormat.toUpperCase()} will appear here...`}
                        className="flex-1 w-full bg-zinc-950/80 p-5 text-sm font-mono text-indigo-300 outline-none resize-none placeholder:text-zinc-600 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/60 custom-scrollbar"
                        spellCheck={false}
                    />
                </div>
            </div>

            {/* Feature Highlights */}
            <div className="flex-none max-w-4xl mx-auto w-full grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-6">
                {[
                    { icon: FileJson, label: 'JSON Parsing', desc: 'Validate & Format' },
                    { icon: FileCode, label: 'XML Support', desc: 'Bi-directional' },
                    { icon: FileSpreadsheet, label: 'CSV Tables', desc: 'Delimiter Aware' },
                    { icon: FileText, label: 'YAML Config', desc: 'Clean Indentation' }
                ].map((feat, i) => (
                    <div key={i} className="flex flex-col items-center text-center gap-2 p-3.5 rounded-2xl bg-zinc-900/45 border border-white/[0.07] hover:border-white/15 hover:bg-zinc-900/70 transition-colors">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                            <feat.icon size={16} aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="text-xs font-semibold text-zinc-200">{feat.label}</h3>
                            <p className="text-[11px] text-zinc-400 mt-0.5">{feat.desc}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
        </div>
    );
};
