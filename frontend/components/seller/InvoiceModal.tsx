'use client';

import { useState } from 'react';
import { X, Send } from 'lucide-react';

export function InvoiceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [buyer, setBuyer] = useState('Kibo Civil Contractors Ltd');
  const [qty, setQty] = useState(120);
  const [unitPrice, setUnitPrice] = useState(16800);
  const [transportFee, setTransportFee] = useState(350000);

  if (!open) return null;
  const total = qty * unitPrice + transportFee;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Generate &amp; Submit Proforma Invoice</h2>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <input type="text" value={buyer} onChange={(e) => setBuyer(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          <div className="grid grid-cols-3 gap-3 tabular-nums">
            <input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value) || 0)} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="number" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value) || 0)} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="number" value={transportFee} onChange={(e) => setTransportFee(Number(e.target.value) || 0)} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
          </div>
          <div className="flex justify-between font-bold text-base pt-2 border-t border-slate-200 dark:border-slate-800 tabular-nums">
            <span>Proforma Total</span>
            <span className="text-blue-600 dark:text-blue-400">TZS {total.toLocaleString()}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" /> Submit Proforma to Buyer
        </button>
      </div>
    </div>
  );
}

