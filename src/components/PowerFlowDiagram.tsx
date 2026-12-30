import React from 'react';
import type { SimulationStep, SizingResult } from '../types/station';

interface PowerFlowDiagramProps {
  step: SimulationStep;
  sizing: SizingResult;
  strategyLabel: string;
}

function flowStrokeWidth(kw: number): number {
  const mag = Math.abs(kw);
  if (mag < 0.5) return 2;
  return Math.min(6, 2.2 + mag / 22);
}

function flowDuration(kw: number): string {
  const mag = Math.abs(kw);
  if (mag < 0.5) return '0s';
  const secs = Math.max(0.55, 2.4 - mag / 48);
  return `${secs.toFixed(2)}s`;
}

export const PowerFlowDiagram: React.FC<PowerFlowDiagramProps> = ({
  step,
  sizing,
  strategyLabel,
}) => {
  const pvActive = step.pvKw > 0.4;
  const evActive = step.evLoadKw > 0.4;
  const bessDischarging = step.bessKw > 0.4;
  const bessCharging = step.bessKw < -0.4;
  const gridImporting = step.gridKw > 0.4;
  const gridExporting = step.gridKw < -0.4;

  const socColor =
    step.bessSocPct > 55 ? '#0D9488' : step.bessSocPct > 25 ? '#D97706' : '#DC2626';

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Energy Power Flow
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            AC-coupled hybrid bus · 415 V 3-Ph · Strategy:{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">{strategyLabel}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Solar DC/AC
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-600" /> BESS
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Utility Grid
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> EV Bays
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 860 320"
        className="h-auto w-full select-none"
        role="img"
        aria-label="Real-time solar EV charging station power flow diagram"
      >
        <defs>
          <pattern id="grid-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" fill="currentColor" className="text-slate-200 dark:text-slate-800" />
          </pattern>
        </defs>
        <rect width="860" height="320" fill="url(#grid-dots)" rx="12" />

        {/* === FLOW CONNECTORS === */}
        {/* 1. Solar PV (Top Left) -> Central Hub */}
        <path
          d="M 210 82 C 300 82, 315 160, 365 160"
          fill="none"
          stroke={pvActive ? '#FDE68A' : '#CBD5E1'}
          strokeWidth={flowStrokeWidth(step.pvKw) + 3}
          strokeLinecap="round"
        />
        {pvActive && (
          <path
            d="M 210 82 C 300 82, 315 160, 365 160"
            fill="none"
            stroke="#D97706"
            strokeWidth={flowStrokeWidth(step.pvKw)}
            strokeDasharray="10 6"
            strokeLinecap="round"
            className="animate-flow-forward"
            style={{ '--flow-duration': flowDuration(step.pvKw) } as React.CSSProperties}
          />
        )}

        {/* 2. Utility Grid (Bottom Left) <-> Central Hub */}
        <path
          d="M 210 238 C 300 238, 315 160, 365 160"
          fill="none"
          stroke={gridImporting || gridExporting ? '#BFDBFE' : '#CBD5E1'}
          strokeWidth={flowStrokeWidth(step.gridKw) + 3}
          strokeLinecap="round"
        />
        {(gridImporting || gridExporting) && (
          <path
            d="M 210 238 C 300 238, 315 160, 365 160"
            fill="none"
            stroke={gridImporting ? '#2563EB' : '#059669'}
            strokeWidth={flowStrokeWidth(step.gridKw)}
            strokeDasharray="10 6"
            strokeLinecap="round"
            className={gridImporting ? 'animate-flow-forward' : 'animate-flow-reverse'}
            style={{ '--flow-duration': flowDuration(step.gridKw) } as React.CSSProperties}
          />
        )}

        {/* 3. BESS (Bottom Center) <-> Central Hub */}
        <line
          x1="430"
          y1="205"
          x2="430"
          y2="236"
          stroke={bessCharging || bessDischarging ? '#99F6E4' : '#CBD5E1'}
          strokeWidth={flowStrokeWidth(step.bessKw) + 3}
          strokeLinecap="round"
        />
        {(bessCharging || bessDischarging) && (
          <line
            x1="430"
            y1="236"
            x2="430"
            y2="205"
            stroke="#0D9488"
            strokeWidth={flowStrokeWidth(step.bessKw)}
            strokeDasharray="8 6"
            strokeLinecap="round"
            className={bessDischarging ? 'animate-flow-forward' : 'animate-flow-reverse'}
            style={{ '--flow-duration': flowDuration(step.bessKw) } as React.CSSProperties}
          />
        )}

        {/* 4. Central Hub -> EV Charging Bays (Right) */}
        <line
          x1="495"
          y1="160"
          x2="632"
          y2="160"
          stroke={evActive ? '#A7F3D0' : '#CBD5E1'}
          strokeWidth={flowStrokeWidth(step.evLoadKw) + 3}
          strokeLinecap="round"
        />
        {evActive && (
          <line
            x1="495"
            y1="160"
            x2="632"
            y2="160"
            stroke="#059669"
            strokeWidth={flowStrokeWidth(step.evLoadKw)}
            strokeDasharray="10 6"
            strokeLinecap="round"
            className="animate-flow-forward"
            style={{ '--flow-duration': flowDuration(step.evLoadKw) } as React.CSSProperties}
          />
        )}

        {/* === FLOW MAGNITUDE PILLS === */}
        {/* PV pill */}
        <g transform="translate(278, 92)">
          <rect x="-36" y="-12" width="72" height="24" rx="12" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.2" />
          <text textAnchor="middle" y="4" fontSize="11" fontWeight="600" fill="#B45309" className="tabular-nums">
            {step.pvKw.toFixed(1)} kW
          </text>
        </g>

        {/* Grid pill */}
        <g transform="translate(278, 228)">
          <rect
            x="-44"
            y="-12"
            width="88"
            height="24"
            rx="12"
            fill={gridExporting ? '#ECFDF5' : '#EFF6FF'}
            stroke={gridExporting ? '#10B981' : '#3B82F6'}
            strokeWidth="1.2"
          />
          <text
            textAnchor="middle"
            y="4"
            fontSize="11"
            fontWeight="600"
            fill={gridExporting ? '#047857' : '#1D4ED8'}
            className="tabular-nums"
          >
            {gridExporting ? '↑ ' : gridImporting ? '↓ ' : ''}
            {Math.abs(step.gridKw).toFixed(1)} kW
          </text>
        </g>

        {/* EV pill */}
        <g transform="translate(563, 138)">
          <rect x="-38" y="-12" width="76" height="24" rx="12" fill="#ECFDF5" stroke="#059669" strokeWidth="1.2" />
          <text textAnchor="middle" y="4" fontSize="11" fontWeight="600" fill="#047857" className="tabular-nums">
            {step.evLoadKw.toFixed(1)} kW
          </text>
        </g>

        {/* === NODE 1: SOLAR PV CANOPY === */}
        <g transform="translate(24, 30)">
          <rect width="186" height="104" rx="14" className="fill-amber-50/90 stroke-amber-300 dark:fill-amber-950/40 dark:stroke-amber-700" strokeWidth="1.5" />
          <rect x="14" y="14" width="38" height="26" rx="6" fill="#D97706" />
          <path d="M22 22 L44 22 M22 30 L44 30 M29 16 L29 38 M37 16 L37 38" stroke="#FEF3C7" strokeWidth="1.5" />
          <text x="62" y="26" fontSize="12" fontWeight="700" className="fill-slate-900 dark:fill-slate-100">
            Solar PV Canopy
          </text>
          <text x="62" y="41" fontSize="10.5" className="fill-slate-500 dark:fill-slate-400">
            {sizing.actualPvKw} kWp · {sizing.pvPanelCount} panels
          </text>
          <text x="14" y="72" fontSize="22" fontWeight="700" fill="#B45309" className="tabular-nums">
            {step.pvKw.toFixed(1)} <tspan fontSize="12" fontWeight="500">kW</tspan>
          </text>
          <text x="14" y="90" fontSize="10.5" className="fill-slate-600 dark:fill-slate-300 tabular-nums">
            {step.irradianceWm2} W/m² · Cell {step.cellTempC}°C
          </text>
        </g>

        {/* === NODE 2: UTILITY GRID === */}
        <g transform="translate(24, 186)">
          <rect width="186" height="104" rx="14" className="fill-blue-50/90 stroke-blue-300 dark:fill-blue-950/40 dark:stroke-blue-700" strokeWidth="1.5" />
          <rect x="14" y="14" width="38" height="26" rx="6" fill="#2563EB" />
          <path d="M33 19 L25 36 M33 19 L41 36 M24 27 L42 27 M27 32 L39 32" stroke="#DBEAFE" strokeWidth="1.5" strokeLinecap="round" />
          <text x="62" y="26" fontSize="12" fontWeight="700" className="fill-slate-900 dark:fill-slate-100">
            Utility Grid (11 kV)
          </text>
          <text x="62" y="41" fontSize="10.5" className="fill-slate-500 dark:fill-slate-400">
            {sizing.transformerRatingKva} kVA Tx · {step.tariffPeriod}
          </text>
          <text
            x="14"
            y="72"
            fontSize="22"
            fontWeight="700"
            fill={gridExporting ? '#059669' : '#1D4ED8'}
            className="tabular-nums"
          >
            {Math.abs(step.gridKw).toFixed(1)} <tspan fontSize="12" fontWeight="500">kW</tspan>
          </text>
          <text x="14" y="90" fontSize="10.5" className="fill-slate-600 dark:fill-slate-300 tabular-nums">
            {gridExporting ? 'Exporting' : gridImporting ? 'Importing' : 'Zero Net Flow'} · ${step.tariffRate.toFixed(2)}/kWh
          </text>
        </g>

        {/* === NODE 3: HYBRID INVERTER / MAIN AC BUS === */}
        <g transform="translate(365, 114)">
          <rect width="130" height="92" rx="16" className="fill-slate-900 stroke-slate-700 dark:fill-slate-800 dark:stroke-slate-500" strokeWidth="2" />
          <text textAnchor="middle" x="65" y="28" fontSize="11" fontWeight="600" fill="#94A3B8">
            HYBRID PCS / BUS
          </text>
          <text textAnchor="middle" x="65" y="50" fontSize="14" fontWeight="700" fill="#F8FAFC" className="tabular-nums">
            {sizing.inverterRatingKw} kW AC
          </text>
          <text textAnchor="middle" x="65" y="67" fontSize="10.5" fill="#CBD5E1">
            415 V · 50 Hz · EMS
          </text>
          {step.curtailedKw > 0.5 && (
            <text textAnchor="middle" x="65" y="82" fontSize="9.5" fontWeight="600" fill="#FCD34D">
              Curtailed {step.curtailedKw.toFixed(1)} kW
            </text>
          )}
          {step.curtailedKw <= 0.5 && (
            <text textAnchor="middle" x="65" y="82" fontSize="9.5" fontWeight="600" fill="#34D399">
              ● Synchronized
            </text>
          )}
        </g>

        {/* === NODE 4: BATTERY STORAGE (BESS) === */}
        <g transform="translate(328, 236)">
          <rect width="204" height="72" rx="14" className="fill-teal-50/90 stroke-teal-300 dark:fill-teal-950/40 dark:stroke-teal-700" strokeWidth="1.5" />
          <text x="16" y="24" fontSize="12" fontWeight="700" className="fill-slate-900 dark:fill-slate-100">
            BESS Storage
          </text>
          <text x="16" y="39" fontSize="10.5" className="fill-slate-500 dark:fill-slate-400 tabular-nums">
            {sizing.bessNominalKwh} kWh ({bessCharging ? 'Charging' : bessDischarging ? 'Discharging' : 'Standby'})
          </text>
          {/* SoC Battery Bar */}
          <rect x="16" y="48" width="114" height="12" rx="6" className="fill-slate-200 dark:fill-slate-700" />
          <rect
            x="16"
            y="48"
            width={Math.max(4, (114 * step.bessSocPct) / 100)}
            height="12"
            rx="6"
            fill={socColor}
          />
          <text x="188" y="34" textAnchor="end" fontSize="15" fontWeight="700" fill={socColor} className="tabular-nums">
            {step.bessSocPct.toFixed(0)}%
          </text>
          <text x="188" y="58" textAnchor="end" fontSize="11" fontWeight="600" className="fill-slate-700 dark:fill-slate-200 tabular-nums">
            {step.bessKw > 0.2 ? `-${Math.abs(step.bessKw).toFixed(1)}` : step.bessKw < -0.2 ? `+${Math.abs(step.bessKw).toFixed(1)}` : '0.0'} kW
          </text>
        </g>

        {/* === NODE 5: EV CHARGING BAYS === */}
        <g transform="translate(632, 92)">
          <rect width="204" height="136" rx="14" className="fill-emerald-50/90 stroke-emerald-300 dark:fill-emerald-950/40 dark:stroke-emerald-700" strokeWidth="1.5" />
          <rect x="14" y="14" width="38" height="28" rx="6" fill="#059669" />
          <path d="M35 19 L27 29 L33 29 L31 37 L39 27 L33 27 Z" fill="#ECFDF5" />
          <text x="62" y="27" fontSize="12" fontWeight="700" className="fill-slate-900 dark:fill-slate-100">
            EV Charger Bays
          </text>
          <text x="62" y="42" fontSize="10.5" className="fill-slate-500 dark:fill-slate-400">
            {sizing.totalConnectedChargerKw} kW installed · {step.activeEvCount} active
          </text>
          <text x="14" y="76" fontSize="24" fontWeight="700" fill="#047857" className="tabular-nums">
            {step.evLoadKw.toFixed(1)} <tspan fontSize="12" fontWeight="500">kW</tspan>
          </text>
          <line x1="14" y1="90" x2="190" y2="90" className="stroke-emerald-200 dark:stroke-emerald-800" strokeWidth="1" />
          <text x="14" y="108" fontSize="10.5" className="fill-slate-600 dark:fill-slate-300 tabular-nums">
            DC Fast Load: <tspan fontWeight="600">{step.dcEvKw.toFixed(1)} kW</tspan>
          </text>
          <text x="14" y="124" fontSize="10.5" className="fill-slate-600 dark:fill-slate-300 tabular-nums">
            AC Level 2 Load: <tspan fontWeight="600">{step.acEvKw.toFixed(1)} kW</tspan>
          </text>
        </g>
      </svg>
    </div>
  );
};
