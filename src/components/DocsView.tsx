import React, { useEffect, useState } from 'react';
import { BookOpen, CheckSquare, Cpu, ShieldCheck, Square } from 'lucide-react';
import type { FinancialResult, SizingResult, StationConfig } from '../types/station';
import { formatCurrency } from '../utils/format';

interface DocsViewProps {
  config: StationConfig;
  sizing: SizingResult;
  financials: FinancialResult;
}

const CHECKLIST_ITEMS = [
  { id: 'c1', phase: 'Pre-Energization', text: 'Verify PV string open-circuit voltage (Voc) & polarity against design sheet (±2%)' },
  { id: 'c2', phase: 'Pre-Energization', text: 'Insulation resistance (IR) test on DC strings & AC feeders (>100 MΩ at 1000 V DC)' },
  { id: 'c3', phase: 'Pre-Energization', text: 'Earth pit resistance measurement (<1.0 Ω) and canopy equipotential bonding continuity' },
  { id: 'c4', phase: 'Protection', text: 'Test Type B 30 mA RCD / RCBO trip time & 6 mA DC residual current monitor' },
  { id: 'c5', phase: 'Protection', text: 'Verify emergency power-off (EPO) mushroom switch trips shunt-trip on all EV feeders' },
  { id: 'c6', phase: 'Protection', text: 'Validate anti-islanding disconnection (<2 s per IEEE 1547) & NFPA 855 BMS fire interlock' },
  { id: 'c7', phase: 'Power & BESS', text: 'Commission hybrid inverter MPPTs, verify grid-sync phase rotation & voltage window' },
  { id: 'c8', phase: 'Power & BESS', text: 'Execute BESS charge/discharge test at 0.5C; confirm thermal management & SoC telemetry' },
  { id: 'c9', phase: 'EV & EMS', text: 'Load test DC fast chargers (CCS2) and AC Level 2 bays (Type 2) with EV emulator/vehicle' },
  { id: 'c10', phase: 'EV & EMS', text: 'Verify OCPP 2.0.1 backend heartbeat, dynamic load management & TOU peak-shaving script' },
  { id: 'c11', phase: 'Handover', text: 'Infrared thermography scan under ≥70% load (no hot spots >15°C above ambient)' },
  { id: 'c12', phase: 'Handover', text: 'Archive as-built SLD, relay settings, warranty certificates & operator O&M manual' },
];

const STORAGE_KEY = 'heliocharge-commissioning-checklist';

export const DocsView: React.FC<DocsViewProps> = ({ config, sizing, financials }) => {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore storage errors
    }
  }, [checked]);

  const toggle = (id: string) => setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  const completedCount = CHECKLIST_ITEMS.filter((i) => checked[i.id]).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Kamganiq Engineering Docs, Forecourt Safety & Commissioning
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live design summary auto-populated from your configuration. Full investor deck in{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">
            docs/INVESTOR_PITCH_DECK.md
          </code>{' '}
          and engineering report in{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">
            docs/PROJECT_REPORT.md
          </code>
          .
        </p>
      </div>

      {/* Executive Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <BookOpen className="h-4 w-4 text-amber-600" /> Executive Engineering Summary
        </h3>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          This design specifies a grid-tied commercial solar EV charging station ({config.stationName}) rated for{' '}
          <strong>
            {config.dcChargers} × {config.dcChargerPowerKw} kW DC Fast (CCS2)
          </strong>{' '}
          and{' '}
          <strong>
            {config.acChargers} × {config.acChargerPowerKw} kW AC Level 2 (Type 2)
          </strong>{' '}
          charging bays ({sizing.totalConnectedChargerKw} kW connected, {sizing.peakDiversifiedEvKw} kW diversified peak).
          A <strong>{sizing.actualPvKw} kWp</strong> bifacial N-type TOPCon carport canopy ({sizing.pvPanelCount} panels,{' '}
          {sizing.canopyAreaM2} m²) paired with <strong>{sizing.bessNominalKwh} kWh</strong> {config.bessChemistry}{' '}
          battery storage generates <strong>{sizing.annualPvYieldMwh} MWh/yr</strong>, achieving{' '}
          <strong>{sizing.annualSolarSharePct}%</strong> annual solar EV coverage and saving{' '}
          <strong>{sizing.annualCo2AvoidedTonnes} tCO₂e/yr</strong>. Turnkey gross CAPEX is estimated at{' '}
          <strong>{formatCurrency(financials.grossCapex)}</strong> with an IRR of{' '}
          <strong>{financials.irrPct.toFixed(1)}%</strong> and simple payback of{' '}
          <strong>{financials.simplePaybackYears.toFixed(1)} years</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Sizing Equations */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Cpu className="h-4 w-4 text-sky-600" /> Core Engineering Equations & Methodology
          </h3>
          <div className="space-y-3 font-mono text-[11px] text-slate-700 dark:text-slate-200">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="font-sans text-[11px] font-semibold text-slate-500">1. Required Solar PV Capacity</p>
              <p className="mt-1">P_pv (kWp) = (E_ev_day × Offset%) / (PSH_eff × PR)</p>
              <p className="mt-0.5 text-amber-700 dark:text-amber-400">
                = ({sizing.dailyEvEnergyKwh} × {config.targetSolarOffsetPct}%) / ({config.peakSunHours} × {config.performanceRatio}) ≈ {sizing.recommendedPvKw} kWp
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="font-sans text-[11px] font-semibold text-slate-500">2. NOCT Thermal Cell Derating</p>
              <p className="mt-1">T_cell = T_amb + ((NOCT - 20) / 800) × G_poa</p>
              <p className="mt-0.5">η_temp = 1 + γ × (T_cell - 25),  γ = -0.34%/°C (TOPCon)</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="font-sans text-[11px] font-semibold text-slate-500">3. Nominal BESS Sizing</p>
              <p className="mt-1">E_bess_nom = E_usable / DoD = {sizing.bessUsableKwh} / {(config.bessDodPct / 100).toFixed(2)} = {sizing.bessNominalKwh} kWh</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="font-sans text-[11px] font-semibold text-slate-500">4. Three-Phase LT Current & Breaker</p>
              <p className="mt-1">I_fl = S_tx / (√3 × 415 V) = {sizing.transformerRatingKva}k / 718.8 = {sizing.fullLoadCurrentA} A</p>
              <p className="mt-0.5 text-indigo-700 dark:text-indigo-400">Main Breaker = {sizing.mainBreakerA} A ACB/MCCB (50 kA)</p>
            </div>
          </div>
        </div>

        {/* EMS Dispatch Logic */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> EMS Dispatch Algorithm & Grid Standards
          </h3>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3.5 font-mono text-[10.5px] leading-relaxed text-emerald-300">
{`function dispatchStep(pvKw, evKw, soc, tariffPeriod, strategy):
  net = pvKw - evKw
  if net >= 0:                       # Solar surplus
    chg = min(net, bessMaxChargeKw(soc))
    rem = net - chg
    grid = (strategy == 'zero-export') ? 0 : -min(gridLimit, rem)
    curtail = rem + grid
  else:                              # EV load deficit
    deficit = -net
    if strategy == 'tou-peak-shaving' and tariffPeriod == 'Off-Peak':
      preChg = (soc < 0.72) ? min(maxChg * 0.55, gridRoom) : 0
      grid = deficit + preChg;  bess = -preChg
    else:
      disch = min(deficit, bessMaxDischargeKw(soc, reserveFloor))
      bess = disch;  grid = deficit - disch
  return { bess, grid, curtail, nextSoc }`}
          </pre>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[10.5px] font-medium">
            {[
              'IEC 61851-1 / -23',
              'IEC 60364-7-722',
              'NFPA 30A (Fuel Co-Loc.)',
              'PESO / ATEX Zone 2',
              'IEEE 1547',
              'NEC 514 / 625 / 690',
              'NFPA 855',
              'OCPP 2.0.1',
              'ISO 15118',
              'IEC 62446',
            ].map((std) => (
              <span
                key={std}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {std}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive SAT / Commissioning Checklist */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <CheckSquare className="h-4 w-4 text-teal-600" /> Site Acceptance Test (SAT) & Commissioning Checklist
          </h3>
          <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 tabular-nums dark:bg-teal-950/60 dark:text-teal-300">
            {completedCount} / {CHECKLIST_ITEMS.length} completed
          </span>
        </div>

        <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${(completedCount / CHECKLIST_ITEMS.length) * 100}%` }}
          />
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {CHECKLIST_ITEMS.map((item) => {
            const done = !!checked[item.id];
            return (
              <button
                key={item.id}
                onClick={() => toggle(item.id)}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                  done
                    ? 'border-teal-200 bg-teal-50/70 text-slate-600 line-through dark:border-teal-800 dark:bg-teal-950/40 dark:text-slate-400'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200'
                }`}
              >
                {done ? (
                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span>
                  <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-slate-500 no-underline dark:bg-slate-700 dark:text-slate-300">
                    {item.phase}
                  </span>
                  {item.text}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
