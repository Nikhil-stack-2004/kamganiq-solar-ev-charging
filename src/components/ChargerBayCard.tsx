import React from 'react';
import { AlertTriangle, BatteryCharging, Plug, PlugZap, Power, Zap } from 'lucide-react';
import type { ChargerBay } from '../types/station';

interface ChargerBayCardProps {
  bay: ChargerBay;
  onTogglePlug: (id: string) => void;
  onToggleFault: (id: string) => void;
  onCyclePriority: (id: string) => void;
}

const STATUS_STYLE: Record<ChargerBay['status'], { label: string; dot: string; badge: string }> = {
  charging: {
    label: 'Charging',
    dot: 'bg-emerald-500 animate-pulse',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  idle: {
    label: 'Available',
    dot: 'bg-slate-400',
    badge: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  queued: {
    label: 'Queued',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  fault: {
    label: 'Fault / Maint.',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  complete: {
    label: 'Complete',
    dot: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
};

export const ChargerBayCard: React.FC<ChargerBayCardProps> = ({
  bay,
  onTogglePlug,
  onToggleFault,
  onCyclePriority,
}) => {
  const st = STATUS_STYLE[bay.status];
  const powerPct = bay.ratedPowerKw > 0 ? Math.min(100, (bay.currentPowerKw / bay.ratedPowerKw) * 100) : 0;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                bay.type === 'DC'
                  ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-300'
              }`}
            >
              {bay.type === 'DC' ? <Zap className="h-4 w-4" /> : <Plug className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{bay.label}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {bay.connector} · {bay.ratedPowerKw} kW max
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${st.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
            {st.label}
          </span>
        </div>

        <div className="mt-3 min-h-[70px]">
          {bay.vehicle ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">{bay.vehicle.name}</span>
                <span className="text-slate-500 tabular-nums dark:text-slate-400">
                  {bay.vehicle.batteryKwh} kWh
                </span>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                    <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                    SoC {bay.socPct.toFixed(0)}% → {bay.targetSocPct}%
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {bay.currentPowerKw.toFixed(1)} kW
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      bay.status === 'charging'
                        ? 'bg-emerald-500'
                        : bay.status === 'queued'
                          ? 'bg-amber-400'
                          : 'bg-sky-500'
                    }`}
                    style={{ width: `${Math.min(100, bay.socPct)}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                <span>Delivered: {bay.deliveredKwh.toFixed(1)} kWh</span>
                <span>
                  {bay.status === 'charging'
                    ? `ETA ${bay.etaMinutes} min`
                    : bay.status === 'complete'
                      ? 'Ready'
                      : `Load ${powerPct.toFixed(0)}%`}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-[70px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-center dark:border-slate-700">
              {bay.status === 'fault' ? (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  RCD / Comms Fault — Offline
                </p>
              ) : (
                <p className="text-xs text-slate-400">Connector holstered · Ready for EV</p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <button
          onClick={() => onTogglePlug(bay.id)}
          disabled={bay.status === 'fault'}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
        >
          {bay.vehicle ? (
            <>
              <Power className="h-3 w-3" /> Unplug
            </>
          ) : (
            <>
              <PlugZap className="h-3 w-3" /> Plug EV
            </>
          )}
        </button>

        <button
          onClick={() => onCyclePriority(bay.id)}
          title="Cycle charging priority (Normal / High / Eco Solar)"
          className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium capitalize transition ${
            bay.priority === 'high'
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
              : bay.priority === 'eco'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {bay.priority}
        </button>

        <button
          onClick={() => onToggleFault(bay.id)}
          title={bay.status === 'fault' ? 'Clear fault' : 'Simulate maintenance / fault'}
          className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition ${
            bay.status === 'fault'
              ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
              : 'border-slate-200 bg-white text-slate-500 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
