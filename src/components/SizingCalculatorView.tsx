import React from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Battery, Cable, CheckCircle2, RotateCcw, Sun, Zap } from 'lucide-react';
import type { BatteryChemistry, CityPresetId, SizingResult, StationConfig } from '../types/station';
import { CITY_PRESETS } from '../engine/presets';

interface SizingCalculatorViewProps {
  config: StationConfig;
  sizing: SizingResult;
  onUpdateConfig: (patch: Partial<StationConfig>) => void;
  onResetDefaults: () => void;
}

export const SizingCalculatorView: React.FC<SizingCalculatorViewProps> = ({
  config,
  sizing,
  onUpdateConfig,
  onResetDefaults,
}) => {
  const handleCityChange = (cityId: CityPresetId) => {
    const preset = CITY_PRESETS[cityId];
    onUpdateConfig({
      cityId,
      latitude: preset.latitude,
      peakSunHours: preset.peakSunHours,
      ambientTempC: preset.avgAmbientC,
      gridEmissionFactor: preset.gridEmissionFactor,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            PV, BESS & EV Electrical Sizing Calculator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All parameter edits dynamically recalculate the Live Simulator, Single-Line Diagram, Financial ROI, and BOM.
          </p>
        </div>
        <button
          onClick={onResetDefaults}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Baseline Design
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT COLUMN: INPUT PARAMETERS */}
        <div className="space-y-4 xl:col-span-5">
          {/* Site & Solar Irradiance */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Sun className="h-4 w-4 text-amber-600" /> Site & Solar Canopy Parameters
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
                  Location Irradiance Preset
                </label>
                <select
                  value={config.cityId}
                  onChange={(e) => handleCityChange(e.target.value as CityPresetId)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {Object.values(CITY_PRESETS).map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name} ({city.country}) — {city.peakSunHours} PSH/day
                    </option>
                  ))}
                </select>
              </div>

              <SliderRow
                label="Peak Sun Hours (kWh/m²/day)"
                value={config.peakSunHours}
                min={2.5}
                max={7.5}
                step={0.1}
                unit="h"
                onChange={(v) => onUpdateConfig({ peakSunHours: v, cityId: 'custom' })}
              />
              <SliderRow
                label="Performance Ratio (PR)"
                value={config.performanceRatio}
                min={0.65}
                max={0.88}
                step={0.01}
                unit=""
                onChange={(v) => onUpdateConfig({ performanceRatio: v })}
              />
              <SliderRow
                label="Target Solar Offset (%)"
                value={config.targetSolarOffsetPct}
                min={30}
                max={130}
                step={5}
                unit="%"
                onChange={(v) => onUpdateConfig({ targetSolarOffsetPct: v, pvCapacityKwOverride: null })}
              />
              <SliderRow
                label="Available Canopy Area Limit"
                value={config.canopyAreaLimitM2}
                min={150}
                max={1500}
                step={10}
                unit=" m²"
                onChange={(v) => onUpdateConfig({ canopyAreaLimitM2: v })}
              />
              <SliderRow
                label="PV Module Wattage"
                value={config.panelWattageWp}
                min={400}
                max={700}
                step={10}
                unit=" Wp"
                onChange={(v) => onUpdateConfig({ panelWattageWp: v })}
              />
              <div className="grid grid-cols-2 gap-3 pt-1">
                <NumberField
                  label="Override PV (kWp, blank=auto)"
                  value={config.pvCapacityKwOverride}
                  placeholder={String(sizing.recommendedPvKw)}
                  onChange={(v) => onUpdateConfig({ pvCapacityKwOverride: v })}
                />
                <NumberField
                  label="Panel Tilt (°)"
                  value={config.tiltDeg}
                  placeholder="14"
                  onChange={(v) => onUpdateConfig({ tiltDeg: v ?? 14 })}
                />
              </div>
            </div>
          </div>

          {/* EV Chargers & Load */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Zap className="h-4 w-4 text-emerald-600" /> EV Charger Bays & Daily Demand
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <NumberField
                label="DC Fast Chargers (Qty)"
                value={config.dcChargers}
                onChange={(v) => onUpdateConfig({ dcChargers: Math.max(0, Math.min(8, Math.round(v ?? 0))) })}
              />
              <NumberField
                label="DC Charger Power (kW)"
                value={config.dcChargerPowerKw}
                onChange={(v) => onUpdateConfig({ dcChargerPowerKw: Math.max(30, Math.min(180, v ?? 60)) })}
              />
              <NumberField
                label="AC Level 2 Chargers (Qty)"
                value={config.acChargers}
                onChange={(v) => onUpdateConfig({ acChargers: Math.max(0, Math.min(12, Math.round(v ?? 0))) })}
              />
              <NumberField
                label="AC Charger Power (kW)"
                value={config.acChargerPowerKw}
                onChange={(v) => onUpdateConfig({ acChargerPowerKw: Math.max(3.3, Math.min(22, v ?? 11)) })}
              />
              <NumberField
                label="DC Sessions / Bay / Day"
                value={config.avgDcSessionsPerDay}
                onChange={(v) => onUpdateConfig({ avgDcSessionsPerDay: Math.max(0, v ?? 0) })}
              />
              <NumberField
                label="Avg kWh / DC Session"
                value={config.avgDcKwhPerSession}
                onChange={(v) => onUpdateConfig({ avgDcKwhPerSession: Math.max(5, v ?? 25) })}
              />
              <NumberField
                label="AC Sessions / Bay / Day"
                value={config.avgAcSessionsPerDay}
                onChange={(v) => onUpdateConfig({ avgAcSessionsPerDay: Math.max(0, v ?? 0) })}
              />
              <NumberField
                label="Avg kWh / AC Session"
                value={config.avgAcKwhPerSession}
                onChange={(v) => onUpdateConfig({ avgAcKwhPerSession: Math.max(3, v ?? 15) })}
              />
            </div>
          </div>

          {/* BESS & Tariff */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Battery className="h-4 w-4 text-teal-600" /> BESS Storage & Utility Tariffs
            </h3>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
                    Chemistry
                  </label>
                  <select
                    value={config.bessChemistry}
                    onChange={(e) => onUpdateConfig({ bessChemistry: e.target.value as BatteryChemistry })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="LFP">LFP (92% RTE, 6000+ cyc)</option>
                    <option value="NMC">NMC (90% RTE, compact)</option>
                  </select>
                </div>
                <NumberField
                  label="Override BESS (kWh, blank=auto)"
                  value={config.bessCapacityKwhOverride}
                  placeholder={String(sizing.recommendedBessKwh)}
                  onChange={(v) => onUpdateConfig({ bessCapacityKwhOverride: v })}
                />
              </div>

              <SliderRow
                label="Target Autonomy / Peak-Shaving Window"
                value={config.bessAutonomyHours}
                min={0.5}
                max={4.5}
                step={0.25}
                unit=" h"
                onChange={(v) => onUpdateConfig({ bessAutonomyHours: v, bessCapacityKwhOverride: null })}
              />
              <SliderRow
                label="Max Depth of Discharge (DoD)"
                value={config.bessDodPct}
                min={60}
                max={95}
                step={1}
                unit="%"
                onChange={(v) => onUpdateConfig({ bessDodPct: v })}
              />

              <div className="grid grid-cols-3 gap-2 pt-1">
                <NumberField
                  label="Off-Peak ($/kWh)"
                  value={config.offPeakRate}
                  step={0.01}
                  onChange={(v) => onUpdateConfig({ offPeakRate: v ?? 0.08 })}
                />
                <NumberField
                  label="Peak ($/kWh)"
                  value={config.peakRate}
                  step={0.01}
                  onChange={(v) => onUpdateConfig({ peakRate: v ?? 0.24 })}
                />
                <NumberField
                  label="EV Fee ($/kWh)"
                  value={config.evRetailRate}
                  step={0.01}
                  onChange={(v) => onUpdateConfig({ evRetailRate: v ?? 0.32 })}
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: COMPUTED ENGINEERING RESULTS */}
        <div className="space-y-4 xl:col-span-7">
          {/* Top Engineering Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ResultStat label="PV Array Size" value={`${sizing.actualPvKw} kWp`} sub={`${sizing.pvPanelCount} × ${config.panelWattageWp} Wp`} accent="amber" />
            <ResultStat label="BESS Nominal" value={`${sizing.bessNominalKwh} kWh`} sub={`${sizing.bessUsableKwh} kWh usable`} accent="teal" />
            <ResultStat label="Inverter / PCS" value={`${sizing.inverterRatingKw} kW`} sub={`DC/AC ratio ${sizing.dcAcRatio}`} accent="sky" />
            <ResultStat label="Grid Transformer" value={`${sizing.transformerRatingKva} kVA`} sub={`415 V · ${sizing.mainBreakerA} A ACB`} accent="indigo" />
          </div>

          {/* Canopy Fit Banner */}
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
              sizing.canopyFitsLimit
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
            }`}
          >
            {sizing.canopyFitsLimit ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div>
              <strong>Canopy Footprint Check:</strong> {sizing.canopyAreaM2} m² required vs.{' '}
              {config.canopyAreaLimitM2} m² site canopy limit (
              {sizing.canopyFitsLimit
                ? `${config.canopyAreaLimitM2 - sizing.canopyAreaM2} m² margin remaining`
                : `exceeds limit by ${sizing.canopyAreaM2 - config.canopyAreaLimitM2} m² — consider higher-wattage panels or smaller PV target`}
              ).
            </div>
          </div>

          {/* Detailed Spec Matrix */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                <Sun className="h-4 w-4 text-amber-600" /> Solar Stringing & Yield
              </h3>
              <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                <SpecRow k="String Configuration" v={`${sizing.stringCount} strings × ${sizing.panelsPerString} modules`} />
                <SpecRow k="String Vmp / Cold Voc" v={`${sizing.stringVmpV} V / ${sizing.stringVocColdV} V (<1000 V)`} />
                <SpecRow k="Specific Yield" v={`${sizing.specificYieldKwhPerKwp.toLocaleString()} kWh/kWp/yr`} />
                <SpecRow k="Annual PV Generation" v={`${sizing.annualPvYieldMwh} MWh/yr`} />
                <SpecRow k="Annual Self-Consumption" v={`${sizing.annualSelfConsumptionPct}%`} />
                <SpecRow k="Annual Solar EV Share" v={`${sizing.annualSolarSharePct}%`} />
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                <Cable className="h-4 w-4 text-indigo-600" /> Switchgear, Cable & Protection
              </h3>
              <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                <SpecRow k="Connected / Diversified Load" v={`${sizing.totalConnectedChargerKw} kW / ${sizing.peakDiversifiedEvKw} kW (DF ${sizing.diversityFactor})`} />
                <SpecRow k="LT Full-Load Current (415 V)" v={`${sizing.fullLoadCurrentA} A`} />
                <SpecRow k="Main Incoming Breaker" v={`${sizing.mainBreakerA} A ACB/MCCB (50 kA)`} />
                <SpecRow k="Main Feeder Cable" v={sizing.recommendedCableSpec} />
                <SpecRow k="DC / AC Bay Breakers" v={`${sizing.dcFeederBreakerA} A DC / ${sizing.acFeederBreakerA} A AC`} />
                <SpecRow k="Earthing & Peak Shaving" v={`${sizing.earthingPits} pits · -${sizing.peakGridShavedKw} kW peak`} />
              </dl>
            </div>
          </div>

          {/* 12-Month Solar vs EV Demand Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  12-Month Solar Generation vs. EV Energy Demand
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Annual demand: {sizing.annualEvEnergyMwh} MWh · Grid import: {sizing.annualGridImportMwh} MWh · CO₂ saved: {sizing.annualCo2AvoidedTonnes} t/yr
                </p>
              </div>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={sizing.monthlyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.6} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis yAxisId="mwh" tick={{ fontSize: 10, fill: '#64748B' }} unit=" MWh" />
                  <YAxis yAxisId="pct" orientation="right" domain={[0, 100]} tick={{ fontSize: 10, fill: '#0D9488' }} unit="%" />
                  <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar yAxisId="mwh" dataKey="pvYieldMwh" name="PV Yield (MWh)" fill="#D97706" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="mwh" dataKey="evDemandMwh" name="EV Demand (MWh)" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="pct" type="monotone" dataKey="solarCoveragePct" name="Solar Share (%)" stroke="#0D9488" strokeWidth={2.2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => (
  <div>
    <div className="mb-1 flex items-center justify-between">
      <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
        {value}
        {unit}
      </span>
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

const NumberField: React.FC<{
  label: string;
  value: number | null;
  placeholder?: string;
  step?: number;
  onChange: (val: number | null) => void;
}> = ({ label, value, placeholder, step = 1, onChange }) => (
  <div>
    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
      {label}
    </label>
    <input
      type="number"
      step={step}
      value={value ?? ''}
      placeholder={placeholder}
      onChange={(e) => {
        if (e.target.value === '') {
          onChange(null);
        } else {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) onChange(parsed);
        }
      }}
      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
    />
  </div>
);

const ResultStat: React.FC<{ label: string; value: string; sub: string; accent: string }> = ({
  label,
  value,
  sub,
  accent,
}) => {
  const borderClass: Record<string, string> = {
    amber: 'border-t-amber-500',
    teal: 'border-t-teal-500',
    sky: 'border-t-sky-500',
    indigo: 'border-t-indigo-500',
  };
  return (
    <div
      className={`rounded-2xl border border-slate-200 border-t-4 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900 ${
        borderClass[accent] ?? ''
      }`}
    >
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums dark:text-white">{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">{sub}</p>
    </div>
  );
};

const SpecRow: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div className="flex items-center justify-between gap-3 py-2">
    <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
    <dd className="text-right font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-100">
      {v}
    </dd>
  </div>
);
