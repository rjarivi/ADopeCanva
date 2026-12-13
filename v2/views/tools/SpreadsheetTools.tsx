import React, { useState } from 'react';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { FileUploader } from '../../components/FileUploader';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Toggle } from '../../components/ui/Toggle';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { FileData } from '../../types';
import { SectionLabel } from '../../components/EditorControls';
import { useToolFile } from '../../hooks/useToolFile';
import { Table, FileSpreadsheet, Download, RefreshCw, FileJson, FileCode, Loader2, AlertCircle, ArrowRightLeft } from 'lucide-react';

type ConversionMode = 'excel-to-other' | 'other-to-excel';
type TargetFormat = 'csv' | 'json' | 'html' | 'txt' | 'xlsx';
type CsvDelimiter = ',' | ';' | '\t' | '|';

const DELIMITER_OPTIONS: { value: CsvDelimiter; label: string }[] = [
    { value: ',', label: 'Comma' },
    { value: ';', label: 'Semicolon' },
    { value: '\t', label: 'Tab' },
    { value: '|', label: 'Pipe' },
];

export const SpreadsheetTools: React.FC = () => {
    const [mode, setMode] = useState<ConversionMode>('excel-to-other');
    const [targetFormat, setTargetFormat] = useState<TargetFormat>('csv');
    const [delimiter, setDelimiter] = useState<CsvDelimiter>(',');
    const [headerRow, setHeaderRow] = useState(true);
    const { file, select, clear } = useToolFile();
    const [sheetNames, setSheetNames] = useState<string[]>([]);
    const [activeSheet, setActiveSheet] = useState(0);
    const [previewRows, setPreviewRows] = useState<any[][]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [result, setResult] = useState<any>(null);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleFileSelect = (newFile: FileData | FileData[]) => {
        const selected = Array.isArray(newFile) ? newFile[0] : newFile;
        if (!selected) return;
        select(selected);
        setResult(null);
        setDownloadUrl(null);
        setError(null);
        setSheetNames([]);
        setActiveSheet(0);
        setPreviewRows([]);

        const nameLower = selected.file.name.toLowerCase();
        // Preload preview rows & sheet names
        if (nameLower.endsWith('.xlsx') || nameLower.endsWith('.xls')) {
            selected.file.arrayBuffer()
                .then(buf => new ExcelJS.Workbook().xlsx.load(buf))
                .then(wb => {
                    const names = wb.worksheets.map(w => w.name);
                    if (names.length > 1) setSheetNames(names);
                    const ws = wb.worksheets[0];
                    if (ws) {
                        const rows: any[][] = [];
                        ws.eachRow((r) => { if (rows.length < 5) rows.push(rowValues(r)); });
                        setPreviewRows(rows);
                    }
                })
                .catch(() => { /* surfaced again on convert if invalid */ });
        } else if (nameLower.endsWith('.csv') || selected.file.type === 'text/csv') {
            selected.file.text()
                .then(txt => setPreviewRows(parseCsv(txt).slice(0, 5)))
                .catch(() => {});
        }
    };

    // Parse CSV text with the user-selected delimiter
    const parseCsv = (text: string) => {
        const parseResult = Papa.parse<string[]>(text, { header: false, delimiter, skipEmptyLines: 'greedy' });
        if (parseResult.errors.length > 0) {
            console.warn('CSV Parse Warnings:', parseResult.errors);
        }
        return (parseResult.data as unknown as any[][]);
    };

    // Build delimited CSV text from rows (used for Excel → CSV so the delimiter applies)
    const rowsToCsv = (rows: any[][]): string => {
        const cell = (v: any) => {
            const s = v === null || v === undefined ? '' : String(v);
            // Quote when the value contains the delimiter, quote, or newline
            if (s.includes(delimiter) || s.includes('"') || /[\n\r]/.test(s)) {
                return '"' + s.replace(/"/g, '""') + '"';
            }
            return s;
        };
        return rows.map(r => r.map(cell).join(delimiter)).join('\n');
    };

    const getWorksheet = async (): Promise<{ workbook: ExcelJS.Workbook; worksheet: ExcelJS.Worksheet }> => {
        const workbook = new ExcelJS.Workbook();
        if (!file) throw new Error('No file');

        const name = file.file.name.toLowerCase();
        if (name.endsWith('.csv') || file.file.type === 'text/csv') {
            const text = await file.file.text();
            const ws = workbook.addWorksheet('Sheet1');
            ws.addRows(parseCsv(text));
            return { workbook, worksheet: ws };
        }

        const arrayBuffer = await file.file.arrayBuffer();
        await workbook.xlsx.load(arrayBuffer);
        const idx = Math.min(Math.max(activeSheet, 0), Math.max(workbook.worksheets.length - 1, 0));
        const worksheet = workbook.worksheets[idx] ?? workbook.worksheets[0];
        if (!worksheet) throw new Error('Workbook has no worksheets');
        return { workbook, worksheet };
    };

    // Row values helper (ExcelJS row.values is 1-based with a leading undefined)
    const rowValues = (row: ExcelJS.Row): any[] => {
        const rawValues = row.values as any[];
        const values = rawValues.length > 0 && rawValues[0] === undefined ? rawValues.slice(1) : rawValues;
        return values;
    };

    const processFile = async () => {
        if (!file) return;

        setIsProcessing(true);
        setError(null);

        try {
            if (mode === 'excel-to-other') {
                let output: any;
                let mimeType = 'text/plain';
                const { workbook, worksheet } = await getWorksheet();

                switch (targetFormat) {
                    case 'csv': {
                        const rows: any[][] = [];
                        worksheet.eachRow((row) => {
                            rows.push(rowValues(row).map((v: any) => (v && typeof v === 'object') ? (v.text || v.result || '') : v));
                        });
                        output = rowsToCsv(rows);
                        mimeType = 'text/csv';
                        break;
                    }
                    case 'json': {
                        const jsonData: any[] | any[][] = [];
                        const allRows = (() => {
                            const r: any[][] = [];
                            worksheet.eachRow((row) => r.push(rowValues(row)));
                            return r;
                        })();

                        if (headerRow && allRows.length > 0) {
                            const headers = allRows[0];
                            for (let i = 1; i < allRows.length; i++) {
                                const rowData: any = {};
                                allRows[i].forEach((cell: any, colIdx: number) => {
                                    const key = headers[colIdx];
                                    if (key !== undefined && key !== null && String(key).trim() !== '') {
                                        rowData[key] = cell;
                                    }
                                });
                                (jsonData as any[]).push(rowData);
                            }
                        } else {
                            // No header row: emit arrays of values
                            allRows.forEach(r => (jsonData as any[][]).push(r));
                        }
                        output = JSON.stringify(jsonData, null, 2);
                        mimeType = 'application/json';
                        break;
                    }
                    case 'html': {
                        let html = '<table border="1" style="border-collapse: collapse; width: 100%;">';
                        worksheet.eachRow((row) => {
                            html += '<tr>';
                            rowValues(row).forEach((val: any) => {
                                const cellValue = val && typeof val === 'object' ? (val.text || val.result || '') : (val || '');
                                html += `<td style="padding: 8px; border: 1px solid #ddd;">${cellValue}</td>`;
                            });
                            html += '</tr>';
                        });
                        html += '</table>';
                        output = html;
                        mimeType = 'text/html';
                        break;
                    }
                    case 'txt': {
                        let txt = '';
                        worksheet.eachRow((row) => {
                            txt += rowValues(row).map((v: any) => v && typeof v === 'object' ? (v.text || '') : v).join('\t') + '\n';
                        });
                        output = txt;
                        mimeType = 'text/plain';
                        break;
                    }
                }

                const blob = new Blob([output], { type: mimeType });
                setDownloadUrl(URL.createObjectURL(blob));
                setResult(output.slice(0, 1000) + (output.length > 1000 ? '...' : ''));
            } else {
                await processOtherToExcel();
            }
        } catch (err) {
            console.error(err);
            setError("Failed to convert file. Please ensure it's a valid XLSX or CSV file.");
        } finally {
            setIsProcessing(false);
        }
    };

    const processOtherToExcel = async () => {
        if (!file) return;

        try {
            const text = await file.file.text();
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Sheet1');

            if (file.file.type.includes('json') || file.file.name.endsWith('.json')) {
                const jsonData = JSON.parse(text);
                const data = Array.isArray(jsonData) ? jsonData : [jsonData];

                if (data.length > 0) {
                    // Extract columns from first object
                    const columns = Object.keys(data[0]).map(key => ({ header: key, key: key }));
                    worksheet.columns = columns;
                    worksheet.addRows(data);
                }
            } else if (file.file.type.includes('csv') || file.file.name.endsWith('.csv')) {
                // Parse CSV with the selected delimiter instead of a naive split(',')
                worksheet.addRows(parseCsv(text));
            } else {
                throw new Error("Unsupported file type for this mode");
            }

            const excelBuffer = await workbook.xlsx.writeBuffer();

            const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            setDownloadUrl(URL.createObjectURL(blob));
            setResult("Conversion successful! Ready to download.");

        } catch (err) {
            console.error(err);
            setError("Failed to convert. Check if input file is valid JSON or CSV.");
        }
    }

    return (
        <div className="w-full h-full overflow-y-auto no-scrollbar">
            {!result && (
            <div className={`w-full max-w-5xl mx-auto min-h-full px-4 md:px-6 ${file ? 'py-3 md:py-4' : 'py-5 md:py-8'} flex flex-col justify-center items-center text-center animate-fade-in`}>
                {/* Header */}
                <div className={`flex-none w-full max-w-3xl mx-auto space-y-2 ${file ? 'mb-3' : 'mb-6'}`}>
                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight flex items-center justify-center gap-3 font-unbounded text-white">
                        <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
                            <Table size={26} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <span>Spreadsheet Converter</span>
                    </h1>
                    <p className="text-sm sm:text-base lg:text-lg text-zinc-400 leading-relaxed">
                        Convert between Excel, CSV, JSON, and HTML formats locally in your browser.
                    </p>

                    <div className="mt-4 flex justify-center">
                        <SegmentedControl
                            ariaLabel="Conversion direction"
                            value={mode}
                            onChange={(val) => { setMode(val); clear(); setResult(null); setSheetNames([]); }}
                            options={[
                                { id: 'excel-to-other', label: 'Excel → Other' },
                                { id: 'other-to-excel', label: 'Other → Excel' },
                            ]}
                        />
                    </div>
                </div>

                {/* Upload Area */}
                <div className={`w-full ${file ? 'p-4 md:p-5' : 'flex-1 min-h-[260px] sm:min-h-[320px] max-h-[480px] p-2'} bg-zinc-900/50 border border-white/[0.08] rounded-3xl flex flex-col items-center justify-center relative overflow-hidden group hover:border-indigo-500/35 transition-[border-color] duration-150`}>
                    <FileUploader
                        onFileSelect={handleFileSelect}
                        accept={mode === 'excel-to-other' ? ".xlsx, .xls, .csv, .ods" : ".json, .csv, .txt"}
                        label={file ? file.file.name : mode === 'excel-to-other' ? "Add Spreadsheet" : "Add JSON/CSV"}
                        description={mode === 'excel-to-other' ? "Supports XLSX, XLS, ODS, CSV" : "Supports JSON arrays or CSV text"}
                        compact={!!file}
                        className="rounded-2xl"
                    />

                {/* Conversion options — output format, CSV delimiter, header toggle, worksheet picker */}
                {file && (
                    <div className="w-full max-w-2xl mx-auto mt-4 mb-1 space-y-3.5 text-left animate-fade-in">
                        {previewRows.length > 0 && (
                            <div className="rounded-xl border border-white/[0.08] bg-zinc-950/70 overflow-hidden">
                                <div className="px-3 py-1.5 bg-zinc-900/70 border-b border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-400">
                                    <span>Data Preview ({previewRows.length} rows shown)</span>
                                    <span>{previewRows[0]?.length ?? 0} cols</span>
                                </div>
                                <div className="overflow-x-auto max-h-28">
                                    <table className="w-full text-[11px] font-mono text-left border-collapse">
                                        <tbody>
                                            {previewRows.map((row, ri) => (
                                                <tr key={ri} className={ri === 0 && headerRow ? 'bg-indigo-500/10 text-indigo-200 font-semibold' : 'border-t border-white/[0.05] text-zinc-300'}>
                                                    {row.slice(0, 6).map((cell, ci) => (
                                                        <td key={ci} className="px-2.5 py-1 truncate max-w-[140px]">
                                                            {cell && typeof cell === 'object' ? String(cell.text ?? cell.result ?? '') : String(cell ?? '')}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                        <SectionLabel>Conversion Options</SectionLabel>

                        {mode === 'excel-to-other' && (
                            <div className="space-y-1.5">
                                <span className="text-xs text-zinc-400 block">Output Format</span>
                                <SegmentedControl
                                    ariaLabel="Output format"
                                    value={targetFormat === 'xlsx' ? 'csv' : targetFormat}
                                    onChange={(val) => setTargetFormat(val)}
                                    className="w-full grid grid-cols-4"
                                    options={[
                                        { id: 'csv', label: 'CSV' },
                                        { id: 'json', label: 'JSON' },
                                        { id: 'html', label: 'HTML' },
                                        { id: 'txt', label: 'Text' },
                                    ]}
                                />
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <span className="text-xs font-medium text-zinc-400 block mb-1.5">CSV Delimiter</span>
                                <Select
                                    size="sm"
                                    value={delimiter}
                                    onChange={(val) => setDelimiter(val as CsvDelimiter)}
                                    title="CSV Delimiter"
                                    options={DELIMITER_OPTIONS}
                                />
                            </div>

                            {sheetNames.length > 1 && (
                                <div>
                                    <span className="text-xs font-medium text-zinc-400 block mb-1.5">Worksheet</span>
                                    <Select
                                        size="sm"
                                        value={activeSheet}
                                        onChange={(val) => setActiveSheet(Number(val))}
                                        title="Worksheet"
                                        options={sheetNames.map((n, i) => ({ value: i, label: n }))}
                                    />
                                </div>
                            )}
                        </div>

                        {mode === 'excel-to-other' && (
                            <div className="pt-1">
                                <Toggle
                                    enabled={headerRow}
                                    onChange={setHeaderRow}
                                    label="First row is a header (uses headers as JSON keys)"
                                />
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-4 pt-2">
                            <Button onClick={processFile} isLoading={isProcessing} disabled={isProcessing} className="h-11">
                                {isProcessing ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <ArrowRightLeft size={16} aria-hidden="true" />}
                                {isProcessing ? 'Processing...' : 'Convert File'}
                            </Button>
                            <span className="text-xs text-zinc-400 font-mono truncate max-w-[220px]">{file.file.name}</span>
                        </div>
                        {error && (
                            <div role="alert" className="bg-red-500/10 border border-red-500/25 p-3 rounded-xl flex items-center gap-2">
                                <AlertCircle size={16} className="text-red-400 shrink-0" aria-hidden="true" />
                                <p className="text-xs text-red-400">{error}</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Feature Highlights (Only show when no result) */}
            <div className="flex-none w-full grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-6">
                {[
                    { icon: FileSpreadsheet, label: 'Excel Support', desc: 'XLSX, XLS & ODS' },
                    { icon: ArrowRightLeft, label: 'Bi-Directional', desc: 'CSV Delimiter Aware' },
                    { icon: FileJson, label: 'Data Formats', desc: 'JSON, CSV, HTML' },
                    { icon: Download, label: 'Fast Process', desc: 'Browser-based' }
                ].map((feat, i) => (
                    <div key={i} className="flex flex-col items-center text-center gap-2.5 p-4 rounded-2xl bg-zinc-900/45 border border-white/[0.07] hover:border-white/15 hover:bg-zinc-900/70 transition-[background-color,border-color] duration-150 group">
                        <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400 group-hover:text-indigo-300 flex items-center justify-center transition-colors">
                            <feat.icon size={18} strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="text-sm font-semibold text-zinc-100 tracking-tight">{feat.label}</h3>
                            <p className="text-xs text-zinc-400 mt-0.5 leading-snug">{feat.desc}</p>
                        </div>
                    </div>
                ))}
            </div>
            </div>
            )}

            {/* Result Area Wrapper */}
            {result && (
                <div className="w-full h-full p-4 md:p-6 flex flex-col min-h-0">
                    <ToolWorkspace maxWidth="max-w-6xl">
                        <ToolSidebar side="left">
                            <ToolSidebarHeader
                                icon={FileSpreadsheet}
                                title="Spreadsheet"
                                onReset={() => { setResult(null); clear(); setDownloadUrl(null); }}
                                resetTitle="Convert another file"
                            />
                            <div className="p-5 flex-1 flex flex-col justify-between gap-4 overflow-y-auto custom-scrollbar">
                                <div className="space-y-4">
                                    <FileUploader
                                        onFileSelect={handleFileSelect}
                                        accept={mode === 'excel-to-other' ? ".xlsx, .xls, .csv, .ods" : ".json, .csv, .txt"}
                                        label="Change File"
                                        description="Add new file"
                                        compact={true}
                                    />
                                    {file && (
                                        <div className="bg-zinc-900/50 border border-white/[0.06] rounded-xl p-3 space-y-1">
                                            <span className="text-[11px] font-medium text-zinc-400 block">Active File</span>
                                            <span className="text-xs font-mono text-zinc-200 truncate block">{file.file.name}</span>
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        className="w-full"
                                        onClick={() => { setResult(null); setDownloadUrl(null); }}
                                    >
                                        <RefreshCw size={14} aria-hidden="true" />
                                        Try Other Options
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="w-full"
                                        onClick={() => { setResult(null); clear(); setDownloadUrl(null); }}
                                    >
                                        Convert Another
                                    </Button>
                                </div>
                            </div>
                        </ToolSidebar>

                        <ToolStage side="right" className="flex-col items-stretch justify-start">
                            <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
                                <h3 className="font-bold text-white flex items-center gap-2 font-unbounded text-base uppercase tracking-wider">
                                    <FileCode size={18} className="text-indigo-400" aria-hidden="true" /> Result
                                </h3>
                                {downloadUrl && (
                                    <a
                                        href={downloadUrl}
                                        download={`converted_${(file?.file.name ?? 'spreadsheet').replace(/\.[^/.]+$/, '')}.${mode === 'excel-to-other' ? targetFormat : 'xlsx'}`}
                                        className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold text-xs transition-colors border border-indigo-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                    >
                                        <Download size={15} aria-hidden="true" />
                                        Download File
                                    </a>
                                )}
                            </div>

                            <div className="flex-1 min-h-0 bg-zinc-950 rounded-2xl border border-white/[0.08] p-4 overflow-auto custom-scrollbar font-mono text-xs text-zinc-300">
                                <pre className="whitespace-pre-wrap break-words">{result}</pre>
                            </div>

                            <div className="mt-3 flex justify-between items-center text-xs text-zinc-400 shrink-0 tabular-nums">
                                <span>Preview shows first 1,000 characters</span>
                                <span className="font-mono uppercase">{mode === 'excel-to-other' ? targetFormat : 'xlsx'}</span>
                            </div>
                        </ToolStage>
                    </ToolWorkspace>
                </div>
            )}
        </div>
    );
};
