import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Building2,
  CheckCircle2,
  Flame,
  Fuel,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { FinancialParams, FinancialResult, SizingResult } from '../types/station';
import { formatCompactCurrency, formatCurrency } from '../utils/format';

interface InvestorViewProps {
  sizing: SizingResult;
  financials: FinancialResult;
  params: FinancialParams;
}

const USE_OF_FUNDS = [
  { name: 'Site Rollout CAPEX (Co-located Hubs)', pct: 58, color: '#D97706' },
  { name: 'Grid Upgrades & PESO/Safety Permits', pct: 16, color: '#2563EB' },
  { name: 'Kamganiq EMS / App / OCPP Platform', pct: 12, color: '#0D9488' },
  { name: 'Dealer Partnerships & Lease Deposits', pct: 9, color: '#4F46E5' },
  { name: 'Working Capital & Contingency', pct: 5, color: '#64748B' },
];

export const InvestorView: React.FC<InvestorViewProps> = ({ sizing, financials, params }) => {
  const [seedRaiseUsd, setSeedRaiseUsd] = useState(1_250_000);
  const [equityOfferedPct, setEquityOfferedPct] = useState(18);
  const [targetSitesYear5, setTargetSitesYear5] = useState(25);
  const [ebitdaMultiple, setEbitdaMultiple] = useState(9);

  const preMoneyVal = Math.round(seedRaiseUsd / (equityOfferedPct / 100) - seedRaiseUsd);
  const postMoneyVal = preMoneyVal + seedRaiseUsd;

  const rolloutData = useMemo(() => {
    const unitCapex = financials.netCapex;
    const unitRevYr1 = financials.annualYear1Revenue;
    const unitEbitdaYr1 = financials.annualYear1Ebitda;

    // Smooth S-curve expansion over 5 years
    const fractions = [0.08, 0.24, 0.48, 0.76, 1.0];
    return fractions.map((frac, idx) => {
      const year = idx + 1;
      const sites = Math.max(1, Math.round(targetSitesYear5 * frac));
      // Economies of scale: procurement & utilization lift per mature hub
      const scaleFactor = 1 + idx * 0.06;
      const revenue = Math.round(sites * unitRevYr1 * scaleFactor);
      const ebitda = Math.round(sites * unitEbitdaYr1 * (1 + idx * 0.08));
      const leasePaidToDealers = Math.round(sites * params.monthlyLandLeaseUsd * 12);
      const capexNeeded = Math.round(sites * unitCapex * (idx >= 2 ? 0.92 : 1.0));
      return {
        year: `Year ${year}`,
        sites,
        revenue,
        ebitda,
        leasePaidToDealers,
        capexNeeded,
        enterpriseValue: ebitda * ebitdaMultiple,
      };
    });
  }, [financials, params.monthlyLandLeaseUsd, targetSitesYear5, ebitdaMultiple]);

  const yr5 = rolloutData[rolloutData.length - 1];
  const investorStakeValueYr5 = Math.round(yr5.enterpriseValue * (equityOfferedPct / 100));
  const moic = seedRaiseUsd > 0 ? Math.round((investorStakeValueYr5 / seedRaiseUsd) * 10) / 10 : 0;

  return (
    <div className="space-y-5">
      {/* Hero Investor Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950 p-6 text-white shadow-lg sm:p-8">
        <div className="absolute right-0 top-0 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5" /> Kamganiq · Investor Data Room & Pitch Brief
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Turning Existing Petrol Pumps into Solar-Powered EV Fast-Charging Hubs
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              <strong>Kamganiq</strong> signs long-term forecourt land leases with petrol pump dealers to deploy
              turnkey solar canopies, LFP battery storage, and DC fast chargers—eliminating greenfield land CAPEX,
              capturing guaranteed highway/urban footfall, and generating high-margin recurring energy revenue.
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-3 sm:min-w-[290px]">
            <HeroMetric label="Unit Payback" value={`${financials.simplePaybackYears.toFixed(1)} yrs`} sub="Per leased forecourt" />
            <HeroMetric label="Unit IRR" value={`${financials.irrPct.toFixed(1)}%`} sub="Pre-leverage project" />
            <HeroMetric label="EBITDA Margin" value={`${financials.ebitdaMarginPct.toFixed(0)}%`} sub="Year-1 operating" />
            <HeroMetric label="Yr-5 Target MOIC" value={`${moic}×`} sub={`${targetSitesYear5} sites @ ${ebitdaMultiple}×`} accent />
          </div>
        </div>
      </div>

      {/* Why Petrol Pump Co-Location Wins */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MoatCard
          icon={Fuel}
          color="amber"
          title="Zero Land Acquisition"
          desc={`Leased forecourt at $${params.monthlyLandLeaseUsd}/mo + ${params.dealerRevSharePct}% rev-share saves $250k–$800k in greenfield land purchase per site.`}
        />
        <MoatCard
          icon={Building2}
          color="sky"
          title="Built-In Traffic & Amenities"
          desc="Existing washrooms, convenience stores, lighting, security, and 24/7 attendants drive immediate EV utilization & ad revenue."
        />
        <MoatCard
          icon={ShieldAlert}
          color="emerald"
          title="PESO / NFPA 30A Compliant"
          desc={`Strict ≥${params.hazardClearanceMeters} m Zone 1/2 separation, 2-hr fire-rated barrier wall, anti-crash bollards & dual ESD fuel/EV shutoff.`}
        />
        <MoatCard
          icon={TrendingUp}
          color="indigo"
          title="Solar + BESS Margin Edge"
          desc={`${sizing.annualSolarSharePct}% solar coverage cuts power cost via peak shaving, boosting EBITDA vs. grid-only charging rivals.`}
        />
      </div>

      {/* Interactive Seed Round & Multi-Site Rollout Modeler */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-4">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Seed Round & Valuation Calculator
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <Slider
              label="Seed / Pre-Series A Raise"
              value={seedRaiseUsd}
              min={500_000}
              max={5_000_000}
              step={250_000}
              display={formatCompactCurrency(seedRaiseUsd)}
              onChange={setSeedRaiseUsd}
            />
            <Slider
              label="Equity Offered (%)"
              value={equityOfferedPct}
              min={8}
              max={35}
              step={1}
              display={`${equityOfferedPct}%`}
              onChange={setEquityOfferedPct}
            />
            <Slider
              label="Year-5 Leased Petrol Pump Sites"
              value={targetSitesYear5}
              min={5}
              max={100}
              step={5}
              display={`${targetSitesYear5} sites`}
              onChange={setTargetSitesYear5}
            />
            <Slider
              label="Exit EV/EBITDA Multiple"
              value={ebitdaMultiple}
              min={5}
              max={15}
              step={1}
              display={`${ebitdaMultiple}×`}
              onChange={setEbitdaMultiple}
            />
          </div>

          <div className="divide-y divide-slate-100 rounded-xl bg-slate-50 p-3 text-xs dark:divide-slate-700 dark:bg-slate-800/70">
            <DealRow label="Pre-Money Valuation" value={formatCompactCurrency(preMoneyVal)} />
            <DealRow label="Post-Money Valuation" value={formatCompactCurrency(postMoneyVal)} />
            <DealRow label="Yr-5 Network Revenue" value={formatCompactCurrency(yr5.revenue)} />
            <DealRow label="Yr-5 Network EBITDA" value={formatCompactCurrency(yr5.ebitda)} />
            <DealRow label="Implied Yr-5 EV" value={formatCompactCurrency(yr5.enterpriseValue)} strong />
            <DealRow
              label={`Investor ${equityOfferedPct}% Stake Value`}
              value={`${formatCompactCurrency(investorStakeValueYr5)} (${moic}× MOIC)`}
              highlight
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                5-Year Multi-Site Petrol Pump Rollout Projection
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scaling from <strong>{rolloutData[0].sites} pilot</strong> to <strong>{targetSitesYear5} co-located hubs</strong> · Dealer rent + rev-share included
              </p>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rolloutData} margin={{ top: 10, right: 10, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.6} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis yAxisId="usd" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(v) => formatCompactCurrency(v)} />
                <YAxis yAxisId="sites" orientation="right" tick={{ fontSize: 10, fill: '#4F46E5' }} />
                <Tooltip
                  formatter={(value: number, name: string) =>
                    name.includes('Sites') ? `${value} sites` : formatCurrency(value)
                  }
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar yAxisId="usd" dataKey="revenue" name="Network Revenue ($)" fill="#D97706" radius={[5, 5, 0, 0]} />
                <Bar yAxisId="usd" dataKey="ebitda" name="Network EBITDA ($)" fill="#059669" radius={[5, 5, 0, 0]} />
                <Line yAxisId="sites" type="monotone" dataKey="sites" name="Active Petrol Pump Sites" stroke="#4F46E5" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Use of Funds + Deal Structure */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-5">
          <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Use of Funds ({formatCompactCurrency(seedRaiseUsd)} Seed Allocation)
          </h3>
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            Capital-efficient milestone deployment tied to signed dealer MOUs.
          </p>
          <div className="h-[195px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={USE_OF_FUNDS} dataKey="pct" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={2}>
                  {USE_OF_FUNDS.map((u) => (
                    <Cell key={u.name} fill={u.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `${v}% (${formatCompactCurrency((seedRaiseUsd * v) / 100)})`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {USE_OF_FUNDS.map((u) => (
              <div key={u.name} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: u.color }} />
                  {u.name}
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                  {u.pct}% · {formatCompactCurrency((seedRaiseUsd * u.pct) / 100)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-7">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Flame className="h-4 w-4 text-rose-500" /> Petrol Pump Dealer Win-Win Partnership Model
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800 dark:bg-amber-950/40">
              <p className="font-bold text-amber-900 dark:text-amber-300">What the Petrol Pump Dealer Gets</p>
              <ul className="mt-2 space-y-1.5 text-slate-700 dark:text-slate-200">
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Guaranteed <strong>${params.monthlyLandLeaseUsd}/mo</strong> fixed land lease income</li>
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> <strong>{params.dealerRevSharePct}% revenue share</strong> on every EV kWh dispensed</li>
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Zero CAPEX — Kamganiq funds, builds, insures & maintains</li>
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> 20–30 min dwell time boosts convenience store & café sales</li>
              </ul>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/40">
              <p className="font-bold text-emerald-900 dark:text-emerald-300">What Kamganiq Secures</p>
              <ul className="mt-2 space-y-1.5 text-slate-700 dark:text-slate-200">
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> <strong>{params.leaseTermYears}-year</strong> exclusive forecourt EV lease + ROFR</li>
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Prime highway/arterial locations with existing HT feeder access</li>
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Ancillary revenue (<strong>${params.ancillaryMonthlyUsd}/mo</strong> digital canopy ads & fleet tie-ups)</li>
                <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Accelerated permitting via standardized PESO/NFPA 30A safety kit</li>
              </ul>
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              18-Month Execution Roadmap
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              {[
                { q: 'Q1–Q2', t: 'Pilot #1 Live', d: 'Sign 3 dealer MOUs, PESO permit, commission 6-bay hub' },
                { q: 'Q3', t: 'Cluster Expansion', d: 'Deploy 4 more sites along top urban commuter corridor' },
                { q: 'Q4', t: 'Fleet Contracts', d: 'Lock B2B EV cab/delivery anchor loads (40% base util.)' },
                { q: 'Q5–Q6', t: 'Series A Ready', d: '10+ revenue-positive hubs, 65%+ solar share, expand state-wide' },
              ].map((m) => (
                <div key={m.q} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
                  <p className="font-mono font-bold text-amber-700 dark:text-amber-400">{m.q}</p>
                  <p className="font-semibold text-slate-900 dark:text-white">{m.t}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{m.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const HeroMetric: React.FC<{ label: string; value: string; sub: string; accent?: boolean }> = ({
  label,
  value,
  sub,
  accent,
}) => (
  <div
    className={`rounded-2xl border p-3.5 backdrop-blur-sm ${
      accent
        ? 'border-amber-400/50 bg-amber-500/20'
        : 'border-white/15 bg-white/10'
    }`}
  >
    <p className="text-[10.5px] font-medium text-slate-300">{label}</p>
    <p className={`mt-1 text-xl font-bold tabular-nums ${accent ? 'text-amber-300' : 'text-white'}`}>
      {value}
    </p>
    <p className="text-[10px] text-slate-300/80">{sub}</p>
  </div>
);

const MoatCard: React.FC<{ icon: typeof Fuel; color: string; title: string; desc: string }> = ({
  icon: Icon,
  color,
  title,
  desc,
}) => {
  const styles: Record<string, string> = {
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400',
    sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400',
    indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-400',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className={`mb-2.5 inline-flex rounded-xl p-2 ${styles[color] ?? styles.amber}`}>
        <Icon className="h-4 w-4" />
      </div>
      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h4>
      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{desc}</p>
    </div>
  );
};

const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div>
    <div className="mb-1 flex justify-between">
      <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">{display}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
  </div>
);

const DealRow: React.FC<{ label: string; value: string; strong?: boolean; highlight?: boolean }> = ({
  label,
  value,
  strong,
  highlight,
}) => (
  <div className="flex items-center justify-between py-2">
    <span className="text-slate-600 dark:text-slate-300">{label}</span>
    <span
      className={`font-mono tabular-nums ${
        highlight
          ? 'font-bold text-emerald-700 dark:text-emerald-400'
          : strong
            ? 'font-bold text-slate-900 dark:text-white'
            : 'font-semibold text-slate-800 dark:text-slate-100'
      }`}
    >
      {value}
    </span>
  </div>
);
