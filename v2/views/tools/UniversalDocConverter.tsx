import React, { useState, useRef, useEffect } from 'react';
import Papa from 'papaparse';
import { FileUploader } from '../../components/FileUploader';
import { Button } from '../../components/ui/Button';
import { Select, type SelectOption } from '../../components/ui/Select';
import { SectionLabel } from '../../components/EditorControls';
import { ToolWorkspace, ToolSidebar, ToolSidebarHeader, ToolStage } from '../../components/WorkspaceLayout';
import { FileData } from '../../types';
import {
    FileText, ArrowRight, Download, Loader2,
    FileCode, CheckCircle, AlertCircle, FileSpreadsheet,
    BookOpen, Layers, Image as ImageIcon, FileOutput
} from 'lucide-react';
import * as mammoth from 'mammoth';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { marked } from 'marked';
import ExcelJS from 'exceljs';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import heic2any from 'heic2any';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import ePub from 'epubjs';
import { setupPdfWorker, getPdfDocument, classifyPdfError } from '../../utils/pdfWorker';
import { logToolFailure } from '../../utils/toolHealth';
import { ToolShell } from '../../components/ToolShell';
import { useToolFile } from '../../hooks/useToolFile';
import { useObjectUrlState } from '../../hooks/useObjectUrl';

// Shared PDF.js worker (local-first with CDN fallback) — see utils/pdfWorker.ts
setupPdfWorker();

type ConversionType =
    'docx-to-html' | 'docx-to-pdf' |
    'md-to-html' | 'md-to-pdf' |
    'html-to-pdf' | 'img-to-pdf' |
    'excel-to-csv' | 'excel-to-json' | 'excel-to-html' | 'excel-to-txt' |
    'pdf-to-img' | 'pdf-to-txt' | 'pdf-to-docx' | 'pdf-to-epub' |
    'epub-to-pdf' | 'heic-to-pdf' | 'heic-to-jpg' |
    'ebook-txt-extract' | 'fb2-to-pdf' | 'epub-to-docx';
// NOTE: 'azw-to-*' and 'mobi-to-*' conversions were removed on purpose:
// AZW/MOBI are binary containers (text-stripping them yields garbage). The
// '-to-epub' output IS real now (zip-structured EPUB 2.0 — see below), so PDF
// sources can convert to EPUB, but the ebook inputs still can't be decoded
// by a browser, so no AZW/MOBI targets are offered.

export const UniversalDocConverter: React.FC = () => {
    const { file, select, clear } = useToolFile();
    const [conversionType, setConversionType] = useState<ConversionType>('docx-to-pdf');
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [resultUrl, setResultUrl] = useObjectUrlState();
    const [resultName, setResultName] = useState<string>('');
    const [error, setError] = useState<string | null>(null);

    // Hidden preview container for HTML-to-PDF rendering
    const previewRef = useRef<HTMLDivElement>(null);

    const handleFileSelect = (newFile: FileData | FileData[]) => {
        const selected = Array.isArray(newFile) ? newFile[0] : newFile;
        if (!selected) return;
        select(selected);
        setResultUrl(null);
        setError(null);
        setProgress(0);

        // Auto-detect best conversion
        const ext = selected.file.name.split('.').pop()?.toLowerCase();
        if (ext === 'docx') setConversionType('docx-to-pdf');
        else if (ext === 'md') setConversionType('md-to-pdf');
        else if (ext === 'html') setConversionType('html-to-pdf');
        else if (['xlsx', 'xls', 'csv'].includes(ext || '')) setConversionType('excel-to-csv');
        else if (['jpg', 'png', 'jpeg', 'webp'].includes(ext || '')) setConversionType('img-to-pdf');
        else if (ext === 'pdf') setConversionType('pdf-to-img');
        else if (ext === 'epub') setConversionType('epub-to-pdf');
        else if (ext === 'heic' || ext === 'heif') setConversionType('heic-to-pdf');
        else if (ext === 'azw' || ext === 'azw3' || ext === 'mobi') setConversionType('ebook-txt-extract'); // placeholder flag — AZW/MOBI paths are blocked in the UI
        else if (ext === 'fb2' || ext === 'fbz') setConversionType('fb2-to-pdf');
        else setConversionType('docx-to-pdf');
    };

    const convertDocxToHtml = async (arrayBuffer: ArrayBuffer) => {
        const result = await mammoth.convertToHtml({ arrayBuffer });
        return result.value; // The generated HTML
    };

    const generatePdfFromHtml = async (htmlContent: string) => {
        if (!previewRef.current) return null;

        // Render HTML into hidden container
        previewRef.current.innerHTML = htmlContent;
        // Make sure it's visible for capture (could be off-screen)

        const canvas = await html2canvas(previewRef.current, { scale: 2 });
        const imgData = canvas.toDataURL('image/png');

        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);

        const imgX = (pdfWidth - imgWidth * ratio) / 2;
        const imgY = 10;

        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, canvas.height * pdfWidth / canvas.width);
        return pdf.output('blob');
    };

    const processFile = async () => {
        if (!file) return;
        setIsProcessing(true);
        setError(null);

        try {
            let blob: Blob | null = null;
            let downloadExt = '';
            const fileExt = file.file.name.split('.').pop()?.toLowerCase() || '';

            if (conversionType === 'docx-to-html') {
                const ab = await file.file.arrayBuffer();
                const html = await convertDocxToHtml(ab);
                blob = new Blob([html], { type: 'text/html' });
                downloadExt = 'html';
            }
            else if (conversionType === 'docx-to-pdf') {
                const ab = await file.file.arrayBuffer();
                const html = await convertDocxToHtml(ab);
                // Wrap in simple styling for PDF
                const styledHtml = `<div style="font-family: Arial, sans-serif; padding: 40px; line-height: 1.6; color: #000; background: white;">${html}</div>`;
                const pdfBlob = await generatePdfFromHtml(styledHtml);
                blob = pdfBlob;
                downloadExt = 'pdf';
            }
            else if (conversionType === 'md-to-html') {
                const text = await file.file.text();
                const html = await marked(text);
                blob = new Blob([html], { type: 'text/html' });
                downloadExt = 'html';
            }
            else if (conversionType === 'md-to-pdf') {
                const text = await file.file.text();
                const html = await marked(text);
                const styledHtml = `<div style="font-family: Arial, sans-serif; padding: 40px; line-height: 1.6; color: #000; background: white;">${html}</div>`;
                const pdfBlob = await generatePdfFromHtml(styledHtml);
                blob = pdfBlob;
                downloadExt = 'pdf';
            }
            else if (conversionType === 'html-to-pdf') {
                const text = await file.file.text();
                // Ensure the HTML has a container
                const styledHtml = `<div style="font-family: Arial, sans-serif; padding: 40px; color: #000; background: white;">${text}</div>`;
                const pdfBlob = await generatePdfFromHtml(styledHtml);
                blob = pdfBlob;
                downloadExt = 'pdf';
            }
            else if (conversionType.startsWith('excel-to-')) {
                const workbook = new ExcelJS.Workbook();
                let mainWorksheet: ExcelJS.Worksheet;

                if (file.file.name.endsWith('.csv') || file.file.type === 'text/csv' || fileExt === 'csv') {
                    const text = await file.file.text();
                    const parseResult = Papa.parse(text, { header: false });
                    mainWorksheet = workbook.addWorksheet('Sheet1');
                    if (parseResult.data && Array.isArray(parseResult.data)) {
                        mainWorksheet.addRows(parseResult.data as any[][]);
                    }
                } else {
                    const arrayBuffer = await file.file.arrayBuffer();
                    await workbook.xlsx.load(arrayBuffer);
                    const first = workbook.worksheets[0];
                    if (!first) throw new Error('No worksheets found — the file may be empty or corrupted.');
                    mainWorksheet = first;
                }
                const worksheet = mainWorksheet;

                if (conversionType === 'excel-to-csv') {
                    const csvBuffer = await workbook.csv.writeBuffer();
                    const output = new TextDecoder().decode(csvBuffer);
                    blob = new Blob([output], { type: 'text/csv' });
                    downloadExt = 'csv';
                }
                else if (conversionType === 'excel-to-json') {
                    const jsonData: any[] = [];
                    let headers: any[] = [];
                    worksheet.eachRow((row, rowNumber) => {
                        if (rowNumber === 1) {
                            const rawValues = row.values as any[];
                            headers = rawValues.length > 0 && rawValues[0] === undefined ? rawValues.slice(1) : rawValues;
                        } else {
                            const rowData: any = {};
                            const rawValues = row.values as any[];
                            const values = rawValues.length > 0 && rawValues[0] === undefined ? rawValues.slice(1) : rawValues;
                            values.forEach((cell: any, colIdx: number) => {
                                if (headers[colIdx]) rowData[headers[colIdx]] = cell;
                            });
                            jsonData.push(rowData);
                        }
                    });
                    blob = new Blob([JSON.stringify(jsonData, null, 2)], { type: 'application/json' });
                    downloadExt = 'json';
                }
                else if (conversionType === 'excel-to-html') {
                    let html = '<table border="1" style="border-collapse: collapse; width: 100%; font-family: Arial, sans-serif;">';
                    worksheet.eachRow((row) => {
                        html += '<tr>';
                        const rawValues = row.values as any[];
                        const values = rawValues.length > 0 && rawValues[0] === undefined ? rawValues.slice(1) : rawValues;
                        values.forEach((val: any) => {
                            const cellValue = val && typeof val === 'object' ? (val.text || val.result || '') : (val || '');
                            html += `<td style="padding: 8px; border: 1px solid #ddd;">${cellValue}</td>`;
                        });
                        html += '</tr>';
                    });
                    html += '</table>';
                    blob = new Blob([html], { type: 'text/html' });
                    downloadExt = 'html';
                }
                else if (conversionType === 'excel-to-txt') {
                    let txt = '';
                    worksheet.eachRow((row) => {
                        const rawValues = row.values as any[];
                        const values = rawValues.length > 0 && rawValues[0] === undefined ? rawValues.slice(1) : rawValues;
                        txt += values.map((v: any) => v && typeof v === 'object' ? (v.text || '') : v).join('\t') + '\n';
                    });
                    blob = new Blob([txt], { type: 'text/plain' });
                    downloadExt = 'txt';
                }
            }
            else if (conversionType === 'img-to-pdf') {
                const imgDataUrl = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = (e) => resolve(e.target?.result as string);
                    reader.onerror = () => reject(new Error('Could not read the image file.'));
                    reader.onabort = () => reject(new Error('Image reading was aborted.'));
                    reader.readAsDataURL(file.file);
                });

                const pdf = new jsPDF();
                const pdfWidth = pdf.internal.pageSize.getWidth();
                const pdfHeight = pdf.internal.pageSize.getHeight();

                // Add Image - fitting to page
                // We'd ideally need image dimensions to fit properly, let's assume 'contain' logic
                const imgProps = pdf.getImageProperties(imgDataUrl);
                const ratio = Math.min(pdfWidth / imgProps.width, pdfHeight / imgProps.height);
                const w = imgProps.width * ratio;
                const h = imgProps.height * ratio;

                // Detect format from data URL
                const format = imgDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
                pdf.addImage(imgDataUrl, format, (pdfWidth - w) / 2, (pdfHeight - h) / 2, w, h);
                blob = pdf.output('blob');
                downloadExt = 'pdf';
            }
            else if (conversionType === 'pdf-to-img') {
                try {
                    const arrayBuffer = await file.file.arrayBuffer();
                    const pdf = await getPdfDocument(arrayBuffer, 'doc-converter');

                    if (pdf.numPages > 1) {
                        const zip = new JSZip();
                        for (let i = 1; i <= pdf.numPages; i++) {
                            setProgress(Math.round((i / pdf.numPages) * 100));
                            const page = await pdf.getPage(i);
                            const viewport = page.getViewport({ scale: 2 });
                            const canvas = document.createElement('canvas');
                            const context = canvas.getContext('2d');
                            canvas.height = viewport.height;
                            canvas.width = viewport.width;
                            if (context) {
                                await page.render({ canvasContext: context, viewport } as any).promise;
                                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                                zip.file(`page-${i}.jpg`, dataUrl.split(',')[1], { base64: true });
                            }
                        }
                        blob = await zip.generateAsync({ type: 'blob' });
                        downloadExt = 'zip';
                    } else {
                        const page = await pdf.getPage(1);
                        const viewport = page.getViewport({ scale: 2 });
                        const canvas = document.createElement('canvas');
                        const context = canvas.getContext('2d');
                        canvas.height = viewport.height;
                        canvas.width = viewport.width;
                        if (context) {
                            await page.render({ canvasContext: context, viewport } as any).promise;
                            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                            const resp = await fetch(dataUrl);
                            blob = await resp.blob();
                            downloadExt = 'jpg';
                        }
                    }
                } catch (e) {
                    logToolFailure('doc-converter', e, { stage: 'pdf-to-img' });
                    throw new Error(classifyPdfError(e));
                }
            }
            else if (conversionType === 'pdf-to-txt' || conversionType === 'pdf-to-docx') {
                const arrayBuffer = await file.file.arrayBuffer();
                const pdf = await getPdfDocument(arrayBuffer, 'doc-converter');
                let fullText = '';
                const paragraphs: Paragraph[] = [];

                for (let i = 1; i <= pdf.numPages; i++) {
                    setProgress(Math.round((i / pdf.numPages) * 100));
                    const page = await pdf.getPage(i);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.filter((item: any) => 'str' in item && typeof item.str === 'string').map((item: any) => item.str).join(' ');
                    fullText += `--- Page ${i} ---\n\n${pageText}\n\n`;

                    if (conversionType === 'pdf-to-docx') {
                        paragraphs.push(new Paragraph({
                            children: [new TextRun({ text: `Page ${i}`, bold: true, size: 28 })],
                            heading: HeadingLevel.HEADING_1
                        }));
                        paragraphs.push(new Paragraph({
                            children: [new TextRun(pageText)]
                        }));
                    }
                }

                if (conversionType === 'pdf-to-docx') {
                    const doc = new Document({
                        sections: [{ properties: {}, children: paragraphs }]
                    });
                    blob = await Packer.toBlob(doc);
                    downloadExt = 'docx';
                } else {
                    blob = new Blob([fullText], { type: 'text/plain' });
                    downloadExt = 'txt';
                }
            }
            else if (conversionType === 'heic-to-pdf' || conversionType === 'heic-to-jpg') {
                const results = await heic2any({
                    blob: file.file,
                    toType: 'image/jpeg',
                    quality: 0.8
                });
                const jpgBlob = Array.isArray(results) ? results[0] : results;

                if (conversionType === 'heic-to-pdf') {
                    const imgDataUrl = await new Promise<string>((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve(e.target?.result as string);
                        reader.onerror = () => reject(new Error('Could not read the converted image.'));
                        reader.onabort = () => reject(new Error('Image reading was aborted.'));
                        reader.readAsDataURL(jpgBlob);
                    });
                    const pdf = new jsPDF();
                    const pdfWidth = pdf.internal.pageSize.getWidth();
                    const pdfHeight = pdf.internal.pageSize.getHeight();
                    const props = pdf.getImageProperties(imgDataUrl);
                    const ratio = Math.min(pdfWidth / props.width, pdfHeight / props.height);
                    pdf.addImage(imgDataUrl, 'JPEG', 0, 0, props.width * ratio, props.height * ratio);
                    blob = pdf.output('blob');
                    downloadExt = 'pdf';
                } else {
                    blob = jpgBlob;
                    downloadExt = 'jpg';
                }
            }
            else if (conversionType.startsWith('epub-') || conversionType.startsWith('fb2-') || conversionType === 'ebook-txt-extract' || conversionType === 'pdf-to-epub') {
                let fullText = '';
                let title = 'Document';

                if (file.file.name.endsWith('.epub')) {
                    try {
                        const book = ePub(await file.file.arrayBuffer());
                        await book.ready;
                        title = (book as any).package?.metadata?.title || 'Ebook';
                        const spine = (book as any).spine;
                        // @ts-ignore
                        for (const item of spine.items) {
                            const doc = await item.load(book.load.bind(book));
                            fullText += (doc as any).innerText || (doc as any).textContent || '';
                        }
                    } catch (e) {
                        console.warn("EPUB error:", e);
                        fullText = await file.file.text();
                    }
                } else if (file.file.name.endsWith('.pdf')) {
                    const arrayBuffer = await file.file.arrayBuffer();
                    const pdf = await getPdfDocument(arrayBuffer, 'doc-converter');
                    for (let i = 1; i <= pdf.numPages; i++) {
                        const page = await pdf.getPage(i);
                        const textContent = await page.getTextContent();
                        fullText += textContent.items.filter((item: any) => 'str' in item).map((item: any) => item.str).join(' ') + '\n';
                    }
                    try { await pdf.destroy(); } catch { /* ignore */ }
                } else {
                    // FB2 is XML — strip tags. Binary ebook containers (AZW/MOBI) never reach
                    // this branch via the UI because those conversions are unsupported.
                    const text = await file.file.text();
                    if (file.file.name.endsWith('.fb2')) {
                        fullText = text.replace(/<[^>]*>?/gm, ' ');
                    } else {
                        // Preserve Unicode (accents, CJK): strip only control
                        // characters, not everything outside ASCII.
                        // eslint-disable-next-line no-control-regex
                        fullText = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
                    }
                }

                if (conversionType.endsWith('-pdf')) {
                    const pdf = new jsPDF();
                    const pdfWidth = pdf.internal.pageSize.getWidth();
                    const lines = pdf.splitTextToSize(fullText, pdfWidth - 20);
                    let cursorY = 10;
                    for (let j = 0; j < lines.length; j++) {
                        if (cursorY > 280) {
                            pdf.addPage();
                            cursorY = 10;
                        }
                        pdf.text(lines[j], 10, cursorY);
                        cursorY += 7;
                    }
                    blob = pdf.output('blob');
                    downloadExt = 'pdf';
                } else if (conversionType.endsWith('-docx')) {
                    const doc = new Document({
                        sections: [{
                            properties: {},
                            children: [
                                new Paragraph({ text: title, heading: HeadingLevel.TITLE }),
                                ...fullText.split('\n').filter(t => t.trim()).map(t => new Paragraph({ children: [new TextRun(t)] }))
                            ]
                        }]
                    });
                    blob = await Packer.toBlob(doc);
                    downloadExt = 'docx';
                } else if (conversionType.endsWith('-epub')) {
                    // Minimal valid EPUB 2.0 (zip with mimetype first +
                    // container + OPF + one XHTML chapter) — readers reject
                    // the raw-HTML blob this used to emit.
                    const esc = (s: string) => s
                        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
                    const paras = fullText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
                    const body = paras.length
                        ? paras.map((p) => `    <p>${esc(p).replace(/\n/g, '<br/>')}</p>`).join('\n')
                        : `    <p>${esc(fullText.slice(0, 4000))}</p>`;
                    const opf = `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="2.0">\n  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n    <dc:title>${esc(title)}</dc:title>\n    <dc:language>en</dc:language>\n    <dc:identifier id="bookid">adopecanva-${Date.now()}</dc:identifier>\n  </metadata>\n  <manifest>\n    <item id="ch1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>\n  </manifest>\n  <spine toc="ncx">\n    <itemref idref="ch1"/>\n  </spine>\n</package>`;
                    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml">\n<head><title>${esc(title)}</title></head>\n<body>\n  <h1>${esc(title)}</h1>\n${body}\n</body>\n</html>`;
                    const container = `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">\n  <rootfiles>\n    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>\n  </rootfiles>\n</container>`;
                    const epub = new JSZip();
                    epub.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
                    epub.file('META-INF/container.xml', container);
                    epub.file('OEBPS/content.opf', opf);
                    epub.file('OEBPS/chapter1.xhtml', xhtml);
                    blob = await epub.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
                    downloadExt = 'epub';
                } else {
                    blob = new Blob([fullText], { type: 'text/plain' });
                    downloadExt = 'txt';
                }
            }

            if (blob) {
                setResultUrl(URL.createObjectURL(blob));
                setResultName(file.file.name.replace(/\.[^/.]+$/, "") + '.' + downloadExt);
            } else {
                throw new Error("Conversion generated no output.");
            }

        } catch (err) {
            logToolFailure('doc-converter', err, { stage: 'convert', conversionType });
            setError(err instanceof Error ? err.message : 'Conversion failed. Please check the file content and try again.');
        } finally {
            setIsProcessing(false);
            setProgress(0);
        }
    };

    const getConversionOptions = (): SelectOption<ConversionType>[] => {
        if (!file) return [];
        const name = file.file.name.toLowerCase();
        const ext = name.split('.').pop() || '';
        if (name.endsWith('.pdf')) {
            return [
                { value: 'pdf-to-img', label: 'Images (JPG / ZIP)', icon: ImageIcon },
                { value: 'pdf-to-docx', label: 'Word Document (.docx)', icon: FileText },
                { value: 'pdf-to-txt', label: 'Plain Text (.txt)', icon: FileText },
                { value: 'pdf-to-epub', label: 'Ebook (.epub)', icon: BookOpen },
            ];
        }
        if (name.endsWith('.docx')) {
            return [
                { value: 'docx-to-pdf', label: 'PDF Document (.pdf)', icon: FileOutput },
                { value: 'docx-to-html', label: 'HTML Document (.html)', icon: FileCode },
            ];
        }
        if (name.endsWith('.md')) {
            return [
                { value: 'md-to-pdf', label: 'PDF Document (.pdf)', icon: FileOutput },
                { value: 'md-to-html', label: 'HTML Document (.html)', icon: FileCode },
            ];
        }
        if (name.endsWith('.html') || name.endsWith('.htm')) {
            return [
                { value: 'html-to-pdf', label: 'PDF Document (.pdf)', icon: FileOutput },
            ];
        }
        if (['epub', 'fb2', 'fbz'].includes(ext)) {
            const pdfTarget = (ext === 'fb2' || ext === 'fbz' ? 'fb2-to-pdf' : 'epub-to-pdf') as ConversionType;
            return [
                { value: pdfTarget, label: 'PDF Document (.pdf)', icon: FileOutput },
                { value: 'epub-to-docx', label: 'Word Document (.docx)', icon: FileText },
                { value: 'ebook-txt-extract', label: 'Extract Plain Text (.txt)', icon: FileText },
            ];
        }
        if (['heic', 'heif'].includes(ext)) {
            return [
                { value: 'heic-to-pdf', label: 'PDF Document (.pdf)', icon: FileOutput },
                { value: 'heic-to-jpg', label: 'JPEG Image (.jpg)', icon: ImageIcon },
            ];
        }
        if (['jpg', 'png', 'jpeg', 'webp'].includes(ext)) {
            return [
                { value: 'img-to-pdf', label: 'PDF Document (.pdf)', icon: FileOutput },
            ];
        }
        if (['xlsx', 'xls', 'csv'].includes(ext)) {
            return [
                { value: 'excel-to-csv', label: 'CSV Spreadsheet (.csv)', icon: FileSpreadsheet },
                { value: 'excel-to-json', label: 'JSON Data (.json)', icon: FileCode },
                { value: 'excel-to-html', label: 'HTML Table (.html)', icon: FileCode },
                { value: 'excel-to-txt', label: 'Plain Text (.txt)', icon: FileText },
            ];
        }
        return [];
    };

    const conversionOptions = getConversionOptions();
    const isUnsupportedEbook = file ? /\.(azw3?|mobi)$/i.test(file.file.name) : false;

    if (!file) {
        return (
            <ToolShell
                icon={Layers}
                title="Universal Doc Converter"
                description="Convert Ebooks, PDFs, Docs, and Images locally."
                features={[
                    { icon: BookOpen, label: 'Ebooks', desc: 'EPUB & FB2' },
                    { icon: FileText, label: 'Documents', desc: 'Word, PDF, MD' },
                    { icon: ImageIcon, label: 'Images', desc: 'HEIC, PNG, JPG' },
                    { icon: Layers, label: 'Client-Side', desc: 'No Server Uploads' },
                ]}
                file={file}
                accept=".docx, .md, .html, .jpg, .png, .webp, .xlsx, .xls, .csv, .pdf, .epub, .azw, .azw3, .mobi, .fb2, .heic"
                uploadLabel="Add Document"
                uploadDescription="DOCX, PDF, EPUB, HEIC, and more..."
                onFileSelect={handleFileSelect}
                error={error}
            >
                <></>
            </ToolShell>
        );
    }

    return (
        <div className="w-full h-full p-4 md:p-6 flex flex-col min-h-0 animate-fade-in">
            {/* Hidden Preview Area for Canvas Rendering */}
            <div className="fixed -left-[9999px] top-0 w-[800px] bg-white text-black z-[-1]" ref={previewRef} />

            <ToolWorkspace maxWidth="max-w-6xl">
                {/* Left Sidebar: Input & Conversion Settings */}
                <ToolSidebar side="left">
                    <ToolSidebarHeader
                        icon={Layers}
                        title="Doc Converter"
                        onReset={() => { clear(); setResultUrl(null); setError(null); }}
                        resetTitle="Add another file"
                    />

                    <div className="flex-1 min-h-0 overflow-y-auto p-5 custom-scrollbar space-y-5">
                        <FileUploader
                            onFileSelect={handleFileSelect}
                            accept=".docx, .md, .html, .jpg, .png, .webp, .xlsx, .xls, .csv, .pdf, .epub, .azw, .azw3, .mobi, .fb2, .heic"
                            label="Add Another Document"
                            description="DOCX, PDF, EPUB, HEIC, and more..."
                            compact={true}
                        />

                        <div className="bg-zinc-900/50 border border-white/[0.06] rounded-xl p-3.5 space-y-1">
                            <span className="text-[11px] font-medium text-zinc-400 block">Selected File</span>
                            <p className="text-xs font-mono text-zinc-200 truncate">{file.file.name}</p>
                            <p className="text-[11px] text-zinc-500 font-mono tabular-nums">{file.size}</p>
                        </div>

                        {isUnsupportedEbook ? (
                            <div className="bg-zinc-900/60 border border-white/[0.08] rounded-xl p-4 flex items-start gap-3 text-left">
                                <AlertCircle size={18} className="text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" />
                                <div>
                                    <p className="text-xs font-semibold text-zinc-200 mb-1">AZW / MOBI not supported</p>
                                    <p className="text-xs text-zinc-400 leading-relaxed">
                                        AZW/MOBI are binary ebook containers that browsers cannot decode cleanly. Please convert to EPUB or PDF first.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <SectionLabel className="flex items-center gap-2 mb-1">
                                    <FileOutput size={14} className="text-indigo-400" aria-hidden="true" />
                                    Target Format
                                </SectionLabel>
                                <Select
                                    value={conversionType}
                                    onChange={(val) => setConversionType(val as ConversionType)}
                                    options={conversionOptions}
                                    placeholder="Select target format"
                                    title="Target conversion format"
                                />
                            </div>
                        )}

                        {isProcessing && (
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-medium text-zinc-400 tabular-nums">
                                    <span>Processing...</span>
                                    <span className="font-mono">{progress}%</span>
                                </div>
                                <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-indigo-500 transition-all duration-300"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {isUnsupportedEbook ? (
                            <Button type="button" disabled className="w-full h-11">
                                Unsupported Format
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                onClick={processFile}
                                disabled={isProcessing || conversionOptions.length === 0}
                                isLoading={isProcessing}
                                className="w-full h-11"
                            >
                                {!isProcessing && <ArrowRight size={16} aria-hidden="true" />}
                                {isProcessing ? 'Converting...' : 'Start Conversion'}
                            </Button>
                        )}

                        {error && (
                            <div role="alert" className="bg-red-500/10 text-red-400 p-3.5 rounded-xl text-xs flex items-start gap-2.5 border border-red-500/25">
                                <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                </ToolSidebar>

                {/* Right Stage: Result or Format Overview */}
                <ToolStage side="right" className="flex-col items-center justify-center">
                    {resultUrl ? (
                        <div className="flex flex-col items-center justify-center text-center max-w-md w-full animate-fade-in">
                            <div className="w-20 h-20 bg-indigo-500/10 text-indigo-400 rounded-2xl flex items-center justify-center mb-6 border border-indigo-500/25">
                                <CheckCircle size={36} aria-hidden="true" />
                            </div>

                            <h3 className="text-2xl font-bold text-white font-unbounded mb-2">Conversion Ready</h3>
                            <p className="text-zinc-400 mb-8 text-sm leading-relaxed">
                                Converted <span className="text-zinc-100 font-medium">{file.file.name}</span> into{' '}
                                <span className="text-indigo-300 font-mono">{resultName}</span>.
                            </p>

                            <div className="flex flex-col gap-3 w-full">
                                <a
                                    href={resultUrl}
                                    download={resultName}
                                    className="flex items-center justify-center gap-2 w-full px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold text-sm transition-colors border border-indigo-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                >
                                    <Download size={18} aria-hidden="true" /> Download Result
                                </a>
                                <button
                                    type="button"
                                    onClick={() => { clear(); setResultUrl(null); setError(null); }}
                                    className="text-zinc-400 hover:text-white text-xs py-2.5 font-medium rounded-xl hover:bg-zinc-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                                >
                                    Convert Another File
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-4 w-full max-w-md">
                            {[
                                { icon: BookOpen, label: 'Ebooks', desc: 'EPUB & FB2 to PDF / DOCX' },
                                { icon: FileText, label: 'Documents', desc: 'Word, PDF, Markdown' },
                                { icon: ImageIcon, label: 'Images', desc: 'HEIC, JPG, PNG, PDF' },
                                { icon: FileSpreadsheet, label: 'Data', desc: 'Excel, CSV & JSON' }
                            ].map((item, i) => (
                                <div key={i} className="p-5 bg-zinc-900/45 rounded-2xl border border-white/[0.08] flex flex-col items-center text-center">
                                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-3">
                                        <item.icon size={20} aria-hidden="true" />
                                    </div>
                                    <h4 className="text-white text-xs font-semibold mb-1 uppercase tracking-wider">{item.label}</h4>
                                    <p className="text-zinc-400 text-[11px] leading-snug">{item.desc}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </ToolStage>
            </ToolWorkspace>
        </div>
    );
};
