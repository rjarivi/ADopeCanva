import React, { useState, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { Receipt, Plus, Trash2, Download } from 'lucide-react';

interface LineItem {
    id: string;
    description: string;
    qty: number;
    rate: number;
}

const CURRENCIES = [
    { code: 'USD', symbol: '$' },
    { code: 'EUR', symbol: '€' },
    { code: 'GBP', symbol: '£' },
    { code: 'INR', symbol: '₹' },
];

export default function InvoiceGenerator() {
    const [invoiceNo, setInvoiceNo] = useState('INV-2026-001');
    const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    const [currency, setCurrency] = useState('USD');

    const [fromName, setFromName] = useState('Studio North LLC');
    const [fromDetails, setFromDetails] = useState('hello@studionorth.example\n420 Market St, San Francisco, CA');
    const [toName, setToName] = useState('Acme Corp');
    const [toDetails, setToDetails] = useState('billing@acme.example\n100 Main St, New York, NY');

    const [items, setItems] = useState<LineItem[]>([
        { id: '1', description: 'Product Design & Prototyping', qty: 10, rate: 120 },
        { id: '2', description: 'Frontend Implementation', qty: 15, rate: 140 },
    ]);
    const [taxPct, setTaxPct] = useState(0);
    const [discountPct, setDiscountPct] = useState(0);
    const [notes, setNotes] = useState('Thank you for your business. Payment due within 14 days.');

    const sym = CURRENCIES.find((c) => c.code === currency)?.symbol ?? '$';

    const totals = useMemo(() => {
        const subtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
        const discount = subtotal * ((Number(discountPct) || 0) / 100);
        const afterDiscount = Math.max(0, subtotal - discount);
        const tax = afterDiscount * ((Number(taxPct) || 0) / 100);
        const total = afterDiscount + tax;
        return { subtotal, discount, tax, total };
    }, [items, taxPct, discountPct]);

    const addItem = () => {
        setItems((prev) => [...prev, { id: String(Date.now()), description: '', qty: 1, rate: 0 }]);
    };

    const updateItem = (id: string, patch: Partial<LineItem>) => {
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    };

    const removeItem = (id: string) => {
        setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
    };

    const exportPdf = () => {
        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        let y = 56;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(22);
        doc.setTextColor(24, 24, 27);
        doc.text('INVOICE', 48, y);

        doc.setFontSize(10);
        doc.setTextColor(113, 113, 122);
        doc.text(`#${invoiceNo}`, pageW - 48, y - 6, { align: 'right' });
        doc.text(`Issued: ${issueDate}  |  Due: ${dueDate}`, pageW - 48, y + 10, { align: 'right' });

        y += 38;
        doc.setDrawColor(228, 228, 231);
        doc.line(48, y, pageW - 48, y);
        y += 26;

        // From & To
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(113, 113, 122);
        doc.text('FROM', 48, y);
        doc.text('BILL TO', pageW / 2 + 12, y);
        y += 15;

        doc.setFontSize(11);
        doc.setTextColor(24, 24, 27);
        doc.text(fromName || '-', 48, y);
        doc.text(toName || '-', pageW / 2 + 12, y);
        y += 15;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(82, 82, 91);
        const fromLines = doc.splitTextToSize(fromDetails, 220);
        const toLines = doc.splitTextToSize(toDetails, 220);
        doc.text(fromLines, 48, y);
        doc.text(toLines, pageW / 2 + 12, y);
        y += Math.max(fromLines.length, toLines.length) * 13 + 28;

        // Table Header
        doc.setFillColor(244, 244, 245);
        doc.rect(48, y - 14, pageW - 96, 24, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(63, 63, 70);
        doc.text('DESCRIPTION', 56, y + 2);
        doc.text('QTY', 360, y + 2, { align: 'right' });
        doc.text('RATE', 445, y + 2, { align: 'right' });
        doc.text('AMOUNT', pageW - 56, y + 2, { align: 'right' });
        y += 24;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        for (const it of items) {
            const amt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
            doc.setTextColor(24, 24, 27);
            doc.text(it.description || 'Item', 56, y);
            doc.text(String(it.qty), 360, y, { align: 'right' });
            doc.text(`${sym}${(Number(it.rate) || 0).toFixed(2)}`, 445, y, { align: 'right' });
            doc.text(`${sym}${amt.toFixed(2)}`, pageW - 56, y, { align: 'right' });
            y += 22;
            doc.setDrawColor(244, 244, 245);
            doc.line(48, y - 8, pageW - 48, y - 8);
        }

        y += 18;
        const summaryX = pageW - 210;
        const valX = pageW - 56;
        doc.setFontSize(10);
        doc.setTextColor(82, 82, 91);
        doc.text('Subtotal', summaryX, y);
        doc.text(`${sym}${totals.subtotal.toFixed(2)}`, valX, y, { align: 'right' });
        y += 18;

        if (discountPct > 0) {
            doc.text(`Discount (${discountPct}%)`, summaryX, y);
            doc.text(`-${sym}${totals.discount.toFixed(2)}`, valX, y, { align: 'right' });
            y += 18;
        }
        if (taxPct > 0) {
            doc.text(`Tax (${taxPct}%)`, summaryX, y);
            doc.text(`${sym}${totals.tax.toFixed(2)}`, valX, y, { align: 'right' });
            y += 18;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(24, 24, 27);
        doc.text('Total Due', summaryX, y + 6);
        doc.text(`${sym}${totals.total.toFixed(2)}`, valX, y + 6, { align: 'right' });

        if (notes.trim()) {
            y += 48;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(113, 113, 122);
            doc.text('NOTES', 48, y);
            y += 14;
            doc.setFont('helvetica', 'normal');
            doc.text(doc.splitTextToSize(notes, pageW - 96), 48, y);
        }

        doc.save(`${invoiceNo || 'invoice'}.pdf`);
    };

    return (
        <div className="h-full min-h-0 flex flex-col gap-4 p-4 md:p-6 max-w-7xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <Receipt size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold font-unbounded text-white">Invoice Generator</h1>
                        <p className="text-xs text-zinc-400">Watermark-free PDF invoices rendered 100% locally in your browser.</p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={exportPdf}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-500/25 transition-all"
                >
                    <Download size={15} />
                    <span>Download PDF</span>
                </button>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Editor */}
                <div className="lg:col-span-7 min-h-0 overflow-y-auto bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Invoice #</label>
                            <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Issue Date</label>
                            <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Due Date</label>
                            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Currency</label>
                            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white">
                                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>)}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">From (Your Business)</label>
                            <input value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="Business name" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white font-semibold" />
                            <textarea value={fromDetails} onChange={(e) => setFromDetails(e.target.value)} rows={2} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 resize-none" />
                        </div>
                        <div className="space-y-2">
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">Bill To (Client)</label>
                            <input value={toName} onChange={(e) => setToName(e.target.value)} placeholder="Client name" className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white font-semibold" />
                            <textarea value={toDetails} onChange={(e) => setToDetails(e.target.value)} rows={2} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 resize-none" />
                        </div>
                    </div>

                    {/* Line Items */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Line Items</span>
                            <button type="button" onClick={addItem} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300">
                                <Plus size={14} /> Add Item
                            </button>
                        </div>
                        <div className="space-y-2">
                            {items.map((it) => (
                                <div key={it.id} className="grid grid-cols-12 gap-2 items-center">
                                    <input
                                        value={it.description}
                                        onChange={(e) => updateItem(it.id, { description: e.target.value })}
                                        placeholder="Description"
                                        className="col-span-6 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                                    />
                                    <input
                                        type="number"
                                        min={0}
                                        value={it.qty}
                                        onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) })}
                                        className="col-span-2 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white text-right"
                                    />
                                    <input
                                        type="number"
                                        min={0}
                                        value={it.rate}
                                        onChange={(e) => updateItem(it.id, { rate: Number(e.target.value) })}
                                        className="col-span-3 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white text-right"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => removeItem(it.id)}
                                        className="col-span-1 p-2 text-zinc-500 hover:text-red-400 flex justify-center"
                                        aria-label="Remove item"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Tax (%)</label>
                            <input type="number" min={0} max={100} value={taxPct} onChange={(e) => setTaxPct(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Discount (%)</label>
                            <input type="number" min={0} max={100} value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white" />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Notes / Payment Terms</label>
                        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 resize-none" />
                    </div>
                </div>

                {/* Live Preview */}
                <div className="lg:col-span-5 min-h-0 overflow-y-auto bg-white text-zinc-900 rounded-2xl p-6 shadow-2xl flex flex-col justify-between">
                    <div className="space-y-6">
                        <div className="flex items-start justify-between border-b border-zinc-200 pb-4">
                            <div>
                                <h2 className="text-2xl font-black tracking-tight text-zinc-900">INVOICE</h2>
                                <p className="text-xs text-zinc-500 mt-0.5">#{invoiceNo}</p>
                            </div>
                            <div className="text-right text-xs text-zinc-500">
                                <div>Issued: {issueDate}</div>
                                <div>Due: {dueDate}</div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-xs">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">From</div>
                                <div className="font-bold text-zinc-900">{fromName}</div>
                                <div className="text-zinc-600 whitespace-pre-line">{fromDetails}</div>
                            </div>
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Bill To</div>
                                <div className="font-bold text-zinc-900">{toName}</div>
                                <div className="text-zinc-600 whitespace-pre-line">{toDetails}</div>
                            </div>
                        </div>

                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-zinc-200 text-zinc-500">
                                    <th className="py-2 text-left font-bold">Item</th>
                                    <th className="py-2 text-right font-bold">Qty</th>
                                    <th className="py-2 text-right font-bold">Rate</th>
                                    <th className="py-2 text-right font-bold">Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100">
                                {items.map((it) => (
                                    <tr key={it.id}>
                                        <td className="py-2 text-zinc-800">{it.description || 'Item'}</td>
                                        <td className="py-2 text-right text-zinc-600">{it.qty}</td>
                                        <td className="py-2 text-right text-zinc-600">{sym}{(Number(it.rate) || 0).toFixed(2)}</td>
                                        <td className="py-2 text-right font-semibold text-zinc-900">{sym}{((Number(it.qty) || 0) * (Number(it.rate) || 0)).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <div className="border-t border-zinc-200 pt-3 space-y-1 text-xs ml-auto max-w-[220px]">
                            <div className="flex justify-between text-zinc-500">
                                <span>Subtotal</span>
                                <span>{sym}{totals.subtotal.toFixed(2)}</span>
                            </div>
                            {discountPct > 0 && (
                                <div className="flex justify-between text-zinc-500">
                                    <span>Discount ({discountPct}%)</span>
                                    <span>-{sym}{totals.discount.toFixed(2)}</span>
                                </div>
                            )}
                            {taxPct > 0 && (
                                <div className="flex justify-between text-zinc-500">
                                    <span>Tax ({taxPct}%)</span>
                                    <span>{sym}{totals.tax.toFixed(2)}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-base font-black text-zinc-900 pt-2 border-t border-zinc-200">
                                <span>Total</span>
                                <span>{sym}{totals.total.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    {notes && (
                        <div className="mt-6 pt-4 border-t border-zinc-100 text-[11px] text-zinc-500">
                            {notes}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
