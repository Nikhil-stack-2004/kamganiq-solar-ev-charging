import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { BomItem } from '../types/station';
import { exportBomCsv } from '../engine/bom';
import { downloadTextFile, formatCurrency } from '../utils/format';

interface BomViewProps {
  items: BomItem[];
}

export const BomView: React.FC<BomViewProps> = ({ items }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [query, setQuery] = useState('');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.category)))],
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const catOk = selectedCategory === 'All' || item.category === selectedCategory;
      const qOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.specification.toLowerCase().includes(q) ||
        item.standard.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [items, selectedCategory, query]);

  const filteredTotal = filtered.reduce((s, i) => s + i.extendedCostUsd, 0);
  const grandTotal = items.reduce((s, i) => s + i.extendedCostUsd, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Dynamic Bill of Materials (BOM)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automatically scaled to your active PV, BESS, charger, and protection sizing. Turnkey estimate:{' '}
            <strong className="text-slate-900 dark:text-white">{formatCurrency(grandTotal)}</strong>
          </p>
        </div>
        <button
          onClick={() => downloadTextFile('solar-ev-bom.csv', exportBomCsv(items), 'text/csv')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-amber-600 dark:hover:bg-amber-700"
        >
          <Download className="h-3.5 w-3.5" /> Export BOM CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search component, IEC, code..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Component & Specification</th>
                <th className="px-4 py-3">Standard</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit ($)</th>
                <th className="px-4 py-3 text-right">Total ($)</th>
                <th className="px-4 py-3 text-center">Lead</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((item) => (
                <tr key={item.code} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    {item.code}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.specification}
                    </p>
                    <p className="mt-0.5 text-[10px] italic text-slate-400">{item.notes}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.standard}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {item.qty} {item.unit}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(item.unitCostUsd)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(item.extendedCostUsd)}
                  </td>
                  <td className="px-4 py-3 text-center text-[11px] text-slate-500 tabular-nums">
                    {item.leadTimeWeeks}w
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold dark:border-slate-700 dark:bg-slate-800">
              <tr>
                <td colSpan={5} className="px-4 py-3 text-right text-xs uppercase text-slate-600 dark:text-slate-300">
                  {selectedCategory === 'All' && !query ? 'Grand Total Turnkey Estimate' : 'Filtered Subtotal'}
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatCurrency(filteredTotal)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
