import React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BatteryCharging,
  CloudSun,
  Leaf,
  Pause,
  Play,
  RotateCcw,
  Sun,
  TrendingDown,
  Zap,
} from 'lucide-react';
import type {
  ChargerBay,
  DaySimulationSummary,
  DispatchStrategy,
  SizingResult,
  StationConfig,
  WeatherPreset,
} from '../types/station';
import { DISPATCH_STRATEGIES, WEATHER_PROFILES } from '../engine/presets';
import { formatCurrency } from '../utils/format';
import { PowerFlowDiagram } from './PowerFlowDiagram';
import { ChargerBayCard } from './ChargerBayCard';

interface DashboardViewProps {
  config: StationConfig;
  sizing: SizingResult;
  simulation: DaySimulationSummary;
  stepIndex: number;
  setStepIndex: (idx: number) => void;
  isPlaying: boolean;
  setIsPlaying: (p: boolean) => void;
  playbackSpeed: number;
  setPlaybackSpeed: (s: number) => void;
  onUpdateConfig: (patch: Partial<StationConfig>) => void;
  bays: ChargerBay[];
  onTogglePlug: (id: string) => void;
  onToggleFault: (id: string) => void;
  onCyclePriority: (id: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  config,
  sizing,
  simulation,
  stepIndex,
  setStepIndex,
  isPlaying,
  setIsPlaying,
  playbackSpeed,
  setPlaybackSpeed,
  onUpdateConfig,
  bays,
  onTogglePlug,
  onToggleFault,
  onCyclePriority,
}) => {
  const step = simulation.steps[stepIndex] ?? simulation.steps[0];
  const strategyInfo = DISPATCH_STRATEGIES[config.strategy];

  const chartData = simulation.steps
    .filter((_, i) => i % 2 === 0)
    .map((s) => ({
      time: s.timeLabel,
      pvKw: s.pvKw,
      evLoadKw: s.evLoadKw,
      gridImportKw: Math.max(0, s.gridKw),
      gridExportKw: Math.min(0, s.gridKw),
      bessDischargeKw: Math.max(0, s.bessKw),
      bessChargeKw: Math.min(0, s.bessKw),
      socPct: s.bessSocPct,
    }));

  const activeTimeLabel =
    stepIndex % 2 === 0 ? step.timeLabel : simulation.steps[stepIndex - 1]?.timeLabel ?? step.timeLabel;

  const kpis = [
    {
      label: 'Solar Generation',
      value: `${step.pvKw.toFixed(1)} kW`,
      sub: `${simulation.pvTotalKwh.toFixed(0)} kWh/day total`,
      icon: Sun,
      accent: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400',
    },
    {
      label: 'EV Station Load',
      value: `${step.evLoadKw.toFixed(1)} kW`,
      sub: `${simulation.evTotalKwh.toFixed(0)} kWh/day served`,
      icon: Zap,
      accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400',
    },
    {
      label: 'BESS State of Charge',
      value: `${step.bessSocPct.toFixed(0)}%`,
      sub:
        step.bessKw > 0.2
          ? `Discharging ${step.bessKw.toFixed(1)} kW`
          : step.bessKw < -0.2
            ? `Charging ${Math.abs(step.bessKw).toFixed(1)} kW`
            : 'Standby / Ready',
      icon: BatteryCharging,
      accent: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-400',
    },
    {
      label: 'Solar Self-Sufficiency',
      value: `${simulation.solarSharePct.toFixed(1)}%`,
      sub: `Self-use: ${simulation.selfConsumptionPct.toFixed(0)}%`,
      icon: CloudSun,
      accent: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-400',
    },
    {
      label: 'Daily Grid Savings',
      value: formatCurrency(simulation.dailySavingsUsd, 0),
      sub: `EV rev: ${formatCurrency(simulation.evRevenueUsd, 0)}/day`,
      icon: TrendingDown,
      accent: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-400',
    },
    {
      label: 'CO₂ Avoided Today',
      value: `${simulation.co2AvoidedKg.toFixed(0)} kg`,
      sub: `Factor: ${config.gridEmissionFactor} kg/kWh`,
      icon: Leaf,
      accent: 'text-green-600 bg-green-50 dark:bg-green-950/50 dark:text-green-400',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Simulation Control Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pause' : 'Play Sim'}
          </button>
          <button
            onClick={() => {
              setIsPlaying(false);
              setStepIndex(48); // 12:00 noon
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            title="Reset to 12:00 Solar Peak"
          >
            <RotateCcw className="h-3.5 w-3.5" /> 12:00
          </button>

          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            {[1, 5, 15].map((spd) => (
              <button
                key={spd}
                onClick={() => setPlaybackSpeed(spd)}
                className={`rounded-lg px-2 py-1 font-medium transition ${
                  playbackSpeed === spd
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 pl-1">
            <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-sm font-semibold text-white tabular-nums dark:bg-amber-600">
              {step.timeLabel}
            </span>
            <input
              type="range"
              min={0}
              max={95}
              value={stepIndex}
              onChange={(e) => setStepIndex(Number(e.target.value))}
              className="w-32 sm:w-44"
              aria-label="Simulation time of day"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={config.weather}
            onChange={(e) => onUpdateConfig({ weather: e.target.value as WeatherPreset })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            aria-label="Weather scenario"
          >
            {Object.entries(WEATHER_PROFILES).map(([id, w]) => (
              <option key={id} value={id}>
                Weather: {w.label}
              </option>
            ))}
          </select>

          <select
            value={config.strategy}
            onChange={(e) => onUpdateConfig({ strategy: e.target.value as DispatchStrategy })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            aria-label="EMS dispatch strategy"
          >
            {Object.entries(DISPATCH_STRATEGIES).map(([id, s]) => (
              <option key={id} value={id}>
                EMS: {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <span className={`rounded-lg p-1.5 ${kpi.accent}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {kpi.value}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {kpi.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* Main Power Flow + 24h Dispatch Chart */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <PowerFlowDiagram step={step} sizing={sizing} strategyLabel={strategyInfo.label} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            <span>
              <strong>Energy Conservation Check:</strong> Δ = {simulation.balanceErrorKwh.toFixed(4)} kWh/day
            </span>
            <span className="tabular-nums">
              Peak Grid Import: <strong>{simulation.peakGridImportKw.toFixed(1)} kW</strong> (EV peak{' '}
              {simulation.peakEvDemandKw.toFixed(1)} kW)
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                24-Hour Power Dispatch & BESS SoC
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {WEATHER_PROFILES[config.weather].description}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[10px] font-medium">
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                PV Output
              </span>
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                EV Load
              </span>
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                Grid Import
              </span>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                BESS SoC %
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.6} />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 10, fill: '#64748B' }}
                  interval={5}
                />
                <YAxis
                  yAxisId="kw"
                  tick={{ fontSize: 10, fill: '#64748B' }}
                  unit="kW"
                />
                <YAxis
                  yAxisId="soc"
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fontSize: 10, fill: '#0D9488' }}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="pvKw"
                  name="Solar PV (kW)"
                  stroke="#D97706"
                  fill="#FDE68A"
                  fillOpacity={0.55}
                  strokeWidth={2}
                />
                <Area
                  yAxisId="kw"
                  type="monotone"
                  dataKey="gridImportKw"
                  name="Grid Import (kW)"
                  stroke="#2563EB"
                  fill="#BFDBFE"
                  fillOpacity={0.45}
                  strokeWidth={1.6}
                />
                <Line
                  yAxisId="kw"
                  type="monotone"
                  dataKey="evLoadKw"
                  name="EV Demand (kW)"
                  stroke="#059669"
                  strokeWidth={2.4}
                  dot={false}
                />
                <Line
                  yAxisId="soc"
                  type="monotone"
                  dataKey="socPct"
                  name="BESS SoC (%)"
                  stroke="#0D9488"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                />
                <ReferenceLine
                  yAxisId="kw"
                  x={activeTimeLabel}
                  stroke="#0F172A"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-center text-[11px] dark:border-slate-800">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Grid Import</p>
              <p className="font-semibold text-blue-700 tabular-nums dark:text-blue-400">
                {simulation.gridImportKwh.toFixed(0)} kWh
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Grid Export</p>
              <p className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                {simulation.gridExportKwh.toFixed(0)} kWh
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">BESS Throughput</p>
              <p className="font-semibold text-teal-700 tabular-nums dark:text-teal-400">
                {simulation.bessDischargedKwh.toFixed(0)} kWh
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Charger Bay Monitor */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Interactive Commercial EV Charger Bays ({bays.length} Bays)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {config.dcChargers} × {config.dcChargerPowerKw} kW DC Fast (CCS2) + {config.acChargers} ×{' '}
              {config.acChargerPowerKw} kW AC Level 2 (Type 2) — click Plug EV, Priority, or Fault to test dispatch
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
              {bays.filter((b) => b.status === 'charging').length} charging
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {bays.filter((b) => b.status === 'idle').length} idle
            </span>
            <span className="text-amber-600 dark:text-amber-400">
              {bays.filter((b) => b.status === 'queued').length} queued
            </span>
            {bays.some((b) => b.status === 'fault') && (
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {bays.filter((b) => b.status === 'fault').length} fault
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {bays.map((bay) => (
            <ChargerBayCard
              key={bay.id}
              bay={bay}
              onTogglePlug={onTogglePlug}
              onToggleFault={onToggleFault}
              onCyclePriority={onCyclePriority}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
