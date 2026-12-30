import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Briefcase,
  Calculator,
  ClipboardList,
  DollarSign,
  GitBranch,
  Moon,
  Sun,
} from 'lucide-react';
import type { ChargerBay, FinancialParams, StationConfig } from './types/station';
import {
  DEFAULT_FINANCIAL_PARAMS,
  DEFAULT_STATION_CONFIG,
  EV_VEHICLE_PROFILES,
  createInitialChargerBays,
} from './engine/presets';
import { calculateStationSizing } from './engine/sizing';
import { simulateDay } from './engine/simulator';
import { generateBom } from './engine/bom';
import { calculateFinancials } from './engine/financials';
import { DashboardView } from './components/DashboardView';
import { SizingCalculatorView } from './components/SizingCalculatorView';
import { FinancialView } from './components/FinancialView';
import { SchematicsView } from './components/SchematicsView';
import { BomView } from './components/BomView';
import { DocsView } from './components/DocsView';
import { InvestorView } from './components/InvestorView';

type TabId = 'investor' | 'dashboard' | 'sizing' | 'financials' | 'schematics' | 'bom' | 'docs';

const TABS: { id: TabId; label: string; icon: typeof Activity }[] = [
  { id: 'investor', label: 'Investor Pitch', icon: Briefcase },
  { id: 'dashboard', label: 'Live Simulator', icon: Activity },
  { id: 'sizing', label: 'Sizing Calculator', icon: Calculator },
  { id: 'financials', label: 'Financial & ROI', icon: DollarSign },
  { id: 'schematics', label: 'Forecourt SLD & Layout', icon: GitBranch },
  { id: 'bom', label: 'Bill of Materials', icon: ClipboardList },
  { id: 'docs', label: 'Docs & Checklist', icon: BookOpen },
];

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('investor');
  const [darkMode, setDarkMode] = useState(false);
  const [config, setConfig] = useState<StationConfig>(DEFAULT_STATION_CONFIG);
  const [finParams, setFinParams] = useState<FinancialParams>(DEFAULT_FINANCIAL_PARAMS);
  const [stepIndex, setStepIndex] = useState<number>(48); // 12:00 solar noon
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(5);
  const [bays, setBays] = useState<ChargerBay[]>(() =>
    createInitialChargerBays(DEFAULT_STATION_CONFIG),
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Synchronize charger bay count when DC/AC charger quantities change
  useEffect(() => {
    setBays((prev) => {
      const targetCount = config.dcChargers + config.acChargers;
      if (prev.length === targetCount) {
        return prev.map((b) => ({
          ...b,
          ratedPowerKw: b.type === 'DC' ? config.dcChargerPowerKw : config.acChargerPowerKw,
        }));
      }
      return createInitialChargerBays(config);
    });
  }, [config.dcChargers, config.acChargers, config.dcChargerPowerKw, config.acChargerPowerKw]);

  // Simulation playback loop
  useEffect(() => {
    if (!isPlaying) return;
    const ms = Math.max(120, Math.round(900 / playbackSpeed));
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % 96);
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed]);

  // Derived engineering calculations
  const sizing = useMemo(() => calculateStationSizing(config), [config]);
  const simulation = useMemo(() => simulateDay(config, sizing), [config, sizing]);
  const bom = useMemo(() => generateBom(config, sizing), [config, sizing]);
  const financials = useMemo(
    () => calculateFinancials(config, sizing, bom, finParams),
    [config, sizing, bom, finParams],
  );

  const handleUpdateConfig = (patch: Partial<StationConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_STATION_CONFIG);
    setFinParams(DEFAULT_FINANCIAL_PARAMS);
    setBays(createInitialChargerBays(DEFAULT_STATION_CONFIG));
  };

  const handleTogglePlug = (id: string) => {
    setBays((prev) =>
      prev.map((bay) => {
        if (bay.id !== id || bay.status === 'fault') return bay;
        if (bay.vehicle) {
          return {
            ...bay,
            status: 'idle',
            vehicle: null,
            socPct: 0,
            deliveredKwh: 0,
            currentPowerKw: 0,
            etaMinutes: 0,
          };
        }
        const profile = EV_VEHICLE_PROFILES[Math.floor(Math.random() * EV_VEHICLE_PROFILES.length)];
        const startSoc = 18 + Math.round(Math.random() * 35);
        const targetSoc = 85;
        const chargeKw = Math.min(bay.ratedPowerKw, profile.maxChargeKw) * (bay.priority === 'eco' ? 0.6 : 0.92);
        const remainingKwh = ((targetSoc - startSoc) / 100) * profile.batteryKwh;
        return {
          ...bay,
          status: 'charging',
          vehicle: profile,
          socPct: startSoc,
          targetSocPct: targetSoc,
          deliveredKwh: 0,
          currentPowerKw: Math.round(chargeKw * 10) / 10,
          etaMinutes: Math.max(5, Math.round((remainingKwh / Math.max(1, chargeKw)) * 60)),
        };
      }),
    );
  };

  const handleToggleFault = (id: string) => {
    setBays((prev) =>
      prev.map((bay) => {
        if (bay.id !== id) return bay;
        if (bay.status === 'fault') {
          return {
            ...bay,
            status: bay.vehicle ? 'charging' : 'idle',
            currentPowerKw: bay.vehicle ? bay.ratedPowerKw * 0.85 : 0,
          };
        }
        return { ...bay, status: 'fault', currentPowerKw: 0 };
      }),
    );
  };

  const handleCyclePriority = (id: string) => {
    const order: ChargerBay['priority'][] = ['normal', 'high', 'eco'];
    setBays((prev) =>
      prev.map((bay) => {
        if (bay.id !== id) return bay;
        const next = order[(order.indexOf(bay.priority) + 1) % order.length];
        const powerScale = next === 'high' ? 0.98 : next === 'eco' ? 0.58 : 0.85;
        return {
          ...bay,
          priority: next,
          currentPowerKw:
            bay.status === 'charging' ? Math.round(bay.ratedPowerKw * powerScale * 10) / 10 : 0,
        };
      }),
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-white">
                Kamganiq <span className="font-medium text-amber-600 dark:text-amber-400">Energy</span>
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Petrol Pump Co-Located Solar EV Hubs · {sizing.actualPvKw} kWp PV · {sizing.bessNominalKwh} kWh{' '}
                {config.bessChemistry} · {config.dcChargers + config.acChargers} Bays
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 sm:inline-flex dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              ● {sizing.annualSolarSharePct}% Annual Solar Share
            </span>
            <button
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle dark mode"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-400 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-[1440px] overflow-x-auto px-4 sm:px-6">
          <nav className="flex gap-1 border-t border-slate-100 py-1.5 dark:border-slate-800/80" aria-label="Main sections">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm dark:bg-amber-600 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {activeTab === 'investor' && (
          <InvestorView sizing={sizing} financials={financials} params={finParams} />
        )}
        {activeTab === 'dashboard' && (
          <DashboardView
            config={config}
            sizing={sizing}
            simulation={simulation}
            stepIndex={stepIndex}
            setStepIndex={setStepIndex}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            playbackSpeed={playbackSpeed}
            setPlaybackSpeed={setPlaybackSpeed}
            onUpdateConfig={handleUpdateConfig}
            bays={bays}
            onTogglePlug={handleTogglePlug}
            onToggleFault={handleToggleFault}
            onCyclePriority={handleCyclePriority}
          />
        )}
        {activeTab === 'sizing' && (
          <SizingCalculatorView
            config={config}
            sizing={sizing}
            onUpdateConfig={handleUpdateConfig}
            onResetDefaults={handleResetDefaults}
          />
        )}
        {activeTab === 'financials' && (
          <FinancialView
            config={config}
            sizing={sizing}
            financials={financials}
            params={finParams}
            onUpdateParams={(p) => setFinParams((prev) => ({ ...prev, ...p }))}
          />
        )}
        {activeTab === 'schematics' && <SchematicsView config={config} sizing={sizing} />}
        {activeTab === 'bom' && <BomView items={bom} />}
        {activeTab === 'docs' && (
          <DocsView config={config} sizing={sizing} financials={financials} />
        )}
      </main>

      <footer className="no-print mt-8 border-t border-slate-200 bg-white py-4 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        © {new Date().getFullYear()} Kamganiq Energy · Petrol Pump Co-Located Solar EV Charging Platform · Investor Data Room & Conceptual Engineering Suite.
      </footer>
    </div>
  );
}

export default App;
