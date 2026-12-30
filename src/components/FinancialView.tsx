import React from 'react';
import {
  Area,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Fuel, Leaf, Trees } from 'lucide-react';
import type { FinancialParams, FinancialResult, SizingResult, StationConfig } from '../types/station';
import { downloadTextFile, formatCompactCurrency, formatCurrency } from '../utils/format';

interface FinancialViewProps {
  config: StationConfig;
  sizing: SizingResult;
  financials: FinancialResult;
  params: FinancialParams;
  onUpdateParams: (patch: Partial<FinancialParams>) => void;
}

export const FinancialView: React.FC<FinancialViewProps> = ({
  config,
  sizing,
  financials,
  params,
  onUpdateParams,
}) => {
  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      station: config.stationName,
      config,
      sizing,
      financialParams: params,
      financialSummary: {
        grossCapex: financials.grossCapex,
        netCapex: financials.netCapex,
        npv: financials.npv,
        irrPct: financials.irrPct,
        simplePaybackYears: financials.simplePaybackYears,
        lcoeUsdPerKwh: financials.lcoeUsdPerKwh,
        lifetimeNetProfit: financials.lifetimeNetProfit,
        lifetimeCo2Tonnes: financials.lifetimeCo2Tonnes,
      },
      cashFlows: financials.cashFlows,
    };
    downloadTextFile(
      'solar-ev-financial-model.json',
      JSON.stringify(payload, null, 2),
      'application/json',
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            25-Year Financial Model, ROI & Carbon Impact
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Includes solar degradation (0.5%/yr), year-12 BESS refresh, year-15 inverter refurbishment, demand charge savings & tax incentives.
          </p>
        </div>
        <button
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-amber-600 dark:hover:bg-amber-700"
        >
          <Download className="h-3.5 w-3.5" /> Export Model JSON
        </button>
      </div>

      {/* Headline Financial KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <FinCard label="Gross Turnkey CAPEX" value={formatCompactCurrency(financials.grossCapex)} sub={`Net: ${formatCompactCurrency(financials.netCapex)}`} />
        <FinCard label="Year-1 EBITDA" value={formatCompactCurrency(financials.annualYear1Ebitda)} sub={`Margin: ${financials.ebitdaMarginPct.toFixed(0)}%`} highlight="emerald" />
        <FinCard label="Yr-1 Lease & Share" value={formatCompactCurrency(financials.annualYear1LeaseAndShare)} sub={`$${params.monthlyLandLeaseUsd}/mo + ${params.dealerRevSharePct}%`} highlight="amber" />
        <FinCard label="Net Present Value (NPV)" value={formatCompactCurrency(financials.npv)} sub={`@ ${params.discountRatePct}% discount`} highlight={financials.npv >= 0 ? 'emerald' : 'rose'} />
        <FinCard label="Internal Rate (IRR)" value={`${financials.irrPct.toFixed(1)}%`} sub={`Payback: ${financials.simplePaybackYears.toFixed(1)} yrs`} highlight="indigo" />
        <FinCard label="Solar LCOE" value={`$${financials.lcoeUsdPerKwh.toFixed(3)}`} sub="per kWh generated" highlight="teal" />
      </div>

      {/* Petrol Pump Co-Location Lease Assumptions Bar */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-sm dark:border-amber-800/70 dark:bg-amber-950/25 sm:grid-cols-2 lg:grid-cols-3">
        <SensSlider
          label="Petrol Pump Land Lease ($/mo)"
          value={params.monthlyLandLeaseUsd}
          min={250}
          max={2500}
          step={50}
          display={`$${params.monthlyLandLeaseUsd}/mo`}
          onChange={(v) => onUpdateParams({ monthlyLandLeaseUsd: v })}
        />
        <SensSlider
          label="Dealer Revenue Share (%)"
          value={params.dealerRevSharePct}
          min={0}
          max={20}
          step={1}
          display={`${params.dealerRevSharePct}%`}
          onChange={(v) => onUpdateParams({ dealerRevSharePct: v })}
        />
        <SensSlider
          label="Ancillary C-Store / Ad Rev ($/mo)"
          value={params.ancillaryMonthlyUsd}
          min={0}
          max={2000}
          step={50}
          display={`$${params.ancillaryMonthlyUsd}/mo`}
          onChange={(v) => onUpdateParams({ ancillaryMonthlyUsd: v })}
        />
      </div>

      {/* Sensitivity Sliders */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5">
        <SensSlider
          label="EV Retail Fee ($/kWh)"
          value={params.evRetailRateOverride ?? config.evRetailRate}
          min={0.18}
          max={0.65}
          step={0.01}
          display={`$${(params.evRetailRateOverride ?? config.evRetailRate).toFixed(2)}`}
          onChange={(v) => onUpdateParams({ evRetailRateOverride: v })}
        />
        <SensSlider
          label="Tax Credit / Subsidy"
          value={params.subsidyItcPct}
          min={0}
          max={50}
          step={5}
          display={`${params.subsidyItcPct}%`}
          onChange={(v) => onUpdateParams({ subsidyItcPct: v })}
        />
        <SensSlider
          label="Discount Rate"
          value={params.discountRatePct}
          min={4}
          max={15}
          step={0.5}
          display={`${params.discountRatePct}%`}
          onChange={(v) => onUpdateParams({ discountRatePct: v })}
        />
        <SensSlider
          label="Tariff Escalation / yr"
          value={params.tariffEscalationPct}
          min={0}
          max={8}
          step={0.5}
          display={`${params.tariffEscalationPct}%`}
          onChange={(v) => onUpdateParams({ tariffEscalationPct: v })}
        />
        <SensSlider
          label="EV Traffic Growth / yr"
          value={params.evGrowthPct}
          min={0}
          max={15}
          step={1}
          display={`${params.evGrowthPct}%`}
          onChange={(v) => onUpdateParams({ evGrowthPct: v })}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-7">
          <h3 className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">
            Cumulative Cash Flow & Payback Horizon (Years 0–{params.projectLifeYears})
          </h3>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Lifetime Net Profit: <strong className="text-emerald-700 dark:text-emerald-400">{formatCurrency(financials.lifetimeNetProfit)}</strong>
          </p>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={financials.cashFlows} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.6} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(y) => `Y${y}`} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(v) => formatCompactCurrency(v)} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  labelFormatter={(y) => `Project Year ${y}`}
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                />
                <ReferenceLine y={0} stroke="#0F172A" strokeWidth={1.4} />
                <Area
                  type="monotone"
                  dataKey="cumulativeCashFlow"
                  name="Cumulative Cash Flow"
                  stroke="#059669"
                  fill="#A7F3D0"
                  fillOpacity={0.45}
                  strokeWidth={2.2}
                />
                <Line
                  type="monotone"
                  dataKey="cumulativeDiscounted"
                  name="Cumulative Discounted (NPV)"
                  stroke="#2563EB"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">
            CAPEX Cost Breakdown
          </h3>
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            Subsidy/ITC ({params.subsidyItcPct}%): -{formatCurrency(financials.subsidyAmount)}
          </p>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={financials.capexBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {financials.capexBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            {financials.capexBreakdown.map((c) => (
              <div key={c.name} className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 truncate text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="truncate">{c.name}</span>
                </span>
                <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                  {formatCompactCurrency(c.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Environmental Impact Banner */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
          <div className="rounded-xl bg-emerald-600 p-2.5 text-white">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">25-Yr CO₂ Offset</p>
            <p className="text-xl font-bold text-emerald-950 tabular-nums dark:text-white">
              {financials.lifetimeCo2Tonnes.toLocaleString()} tCO₂e
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-800 dark:bg-teal-950/40">
          <div className="rounded-xl bg-teal-600 p-2.5 text-white">
            <Trees className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-teal-800 dark:text-teal-300">Equivalent Trees Planted</p>
            <p className="text-xl font-bold text-teal-950 tabular-nums dark:text-white">
              {financials.treesEquivalent.toLocaleString()} trees
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/40">
          <div className="rounded-xl bg-amber-600 p-2.5 text-white">
            <Fuel className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Petrol Displaced</p>
            <p className="text-xl font-bold text-amber-950 tabular-nums dark:text-white">
              {financials.petrolLitersDisplaced.toLocaleString()} L
            </p>
          </div>
        </div>
      </div>

      {/* Annual Cash Flow Table (Key Milestone Years) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Cash Flow Projection Table (Selected Milestone Years)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Year</th>
                <th className="px-4 py-2.5">PV Yield</th>
                <th className="px-4 py-2.5">EV Sales</th>
                <th className="px-4 py-2.5 text-right">Total Rev.</th>
                <th className="px-4 py-2.5 text-right">Grid Cost</th>
                <th className="px-4 py-2.5 text-right">Lease+Share</th>
                <th className="px-4 py-2.5 text-right">O&M</th>
                <th className="px-4 py-2.5 text-right">Rep. CAPEX</th>
                <th className="px-4 py-2.5 text-right">Net Cash Flow</th>
                <th className="px-4 py-2.5 text-right">Cumulative</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {financials.cashFlows
                .filter((r) => [0, 1, 2, 3, 5, 7, 10, 12, 15, 20, 25].includes(r.year))
                .map((row) => (
                  <tr key={row.year} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2 font-semibold text-slate-900 dark:text-white">
                      {row.year === 0 ? 'Year 0' : `Year ${row.year}`}
                    </td>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{row.pvYieldMwh} MWh</td>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{row.evSalesMwh} MWh</td>
                    <td className="px-4 py-2 text-right font-medium text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(row.totalRevenue)}
                    </td>
                    <td className="px-4 py-2 text-right text-slate-600 dark:text-slate-300">
                      {formatCurrency(row.gridPurchaseCost)}
                    </td>
                    <td className="px-4 py-2 text-right text-amber-700 dark:text-amber-400">
                      {formatCurrency(row.landLeaseCost + row.dealerRevShareCost)}
                    </td>
                    <td className="px-4 py-2 text-right text-slate-600 dark:text-slate-300">
                      {formatCurrency(row.omAndInsurance)}
                    </td>
                    <td className="px-4 py-2 text-right text-amber-700 dark:text-amber-400">
                      {row.replacementCapex > 0 ? formatCurrency(row.replacementCapex) : '—'}
                    </td>
                    <td
                      className={`px-4 py-2 text-right font-semibold ${
                        row.netCashFlow >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
                      }`}
                    >
                      {formatCurrency(row.netCashFlow)}
                    </td>
                    <td
                      className={`px-4 py-2 text-right font-semibold ${
                        row.cumulativeCashFlow >= 0
                          ? 'text-slate-900 dark:text-white'
                          : 'text-rose-600'
                      }`}
                    >
                      {formatCurrency(row.cumulativeCashFlow)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const FinCard: React.FC<{ label: string; value: string; sub: string; highlight?: string }> = ({
  label,
  value,
  sub,
  highlight,
}) => {
  const color: Record<string, string> = {
    emerald: 'text-emerald-700 dark:text-emerald-400',
    rose: 'text-rose-600 dark:text-rose-400',
    indigo: 'text-indigo-700 dark:text-indigo-400',
    amber: 'text-amber-700 dark:text-amber-400',
    teal: 'text-teal-700 dark:text-teal-400',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1.5 text-xl font-bold tabular-nums ${color[highlight ?? ''] ?? 'text-slate-900 dark:text-white'}`}>
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">{sub}</p>
    </div>
  );
};

const SensSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div className="text-xs">
    <div className="mb-1 flex justify-between">
      <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full"
    />
  </div>
);
