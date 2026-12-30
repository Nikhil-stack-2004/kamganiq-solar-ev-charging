import type {
  ChargerBay,
  CityPreset,
  CityPresetId,
  EvVehicleProfile,
  FinancialParams,
  StationConfig,
  WeatherPreset,
} from '../types/station';

export const CITY_PRESETS: Record<CityPresetId, CityPreset> = {
  bengaluru: {
    id: 'bengaluru',
    name: 'Bengaluru',
    country: 'India',
    latitude: 12.97,
    peakSunHours: 5.4,
    avgAmbientC: 26,
    gridEmissionFactor: 0.71,
    monthlyFactors: [1.08, 1.18, 1.24, 1.18, 1.04, 0.80, 0.72, 0.78, 0.90, 0.98, 1.02, 1.08],
    currencyLabel: 'USD',
  },
  phoenix: {
    id: 'phoenix',
    name: 'Phoenix, AZ',
    country: 'USA',
    latitude: 33.45,
    peakSunHours: 6.5,
    avgAmbientC: 28,
    gridEmissionFactor: 0.39,
    monthlyFactors: [0.68, 0.82, 1.02, 1.18, 1.28, 1.32, 1.22, 1.16, 1.08, 0.92, 0.72, 0.60],
    currencyLabel: 'USD',
  },
  munich: {
    id: 'munich',
    name: 'Munich',
    country: 'Germany',
    latitude: 48.14,
    peakSunHours: 3.5,
    avgAmbientC: 11,
    gridEmissionFactor: 0.35,
    monthlyFactors: [0.36, 0.62, 0.94, 1.24, 1.46, 1.56, 1.54, 1.38, 1.06, 0.74, 0.42, 0.30],
    currencyLabel: 'USD',
  },
  dubai: {
    id: 'dubai',
    name: 'Dubai',
    country: 'UAE',
    latitude: 25.2,
    peakSunHours: 6.1,
    avgAmbientC: 31,
    gridEmissionFactor: 0.45,
    monthlyFactors: [0.76, 0.88, 1.00, 1.12, 1.20, 1.22, 1.16, 1.12, 1.04, 0.96, 0.82, 0.72],
    currencyLabel: 'USD',
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    latitude: 35.68,
    peakSunHours: 4.1,
    avgAmbientC: 17,
    gridEmissionFactor: 0.47,
    monthlyFactors: [0.80, 0.92, 1.06, 1.16, 1.22, 0.98, 1.06, 1.18, 0.94, 0.92, 0.88, 0.88],
    currencyLabel: 'USD',
  },
  custom: {
    id: 'custom',
    name: 'Custom Site',
    country: 'User Defined',
    latitude: 20.0,
    peakSunHours: 5.0,
    avgAmbientC: 25,
    gridEmissionFactor: 0.55,
    monthlyFactors: [0.95, 1.02, 1.08, 1.12, 1.10, 0.98, 0.92, 0.95, 1.00, 1.00, 0.95, 0.93],
    currencyLabel: 'USD',
  },
};

export const WEATHER_PROFILES: Record<
  WeatherPreset,
  {
    label: string;
    description: string;
    irradianceMultiplier: number;
    tempOffsetC: number;
    cloudVolatility: number;
    peakWm2: number;
    daylightStart: number;
    daylightEnd: number;
  }
> = {
  'clear-summer': {
    label: 'Clear Summer',
    description: 'High irradiance, crisp bell curve, 13h daylight',
    irradianceMultiplier: 1.12,
    tempOffsetC: 6,
    cloudVolatility: 0.04,
    peakWm2: 980,
    daylightStart: 5.5,
    daylightEnd: 19.0,
  },
  'monsoon-cloudy': {
    label: 'Cloudy / Monsoon',
    description: 'Intermittent cloud transients & diffuse radiation',
    irradianceMultiplier: 0.52,
    tempOffsetC: -2,
    cloudVolatility: 0.36,
    peakWm2: 520,
    daylightStart: 6.2,
    daylightEnd: 18.3,
  },
  'winter-crisp': {
    label: 'Winter Crisp',
    description: 'Shorter daylight window, cooler cell efficiency bonus',
    irradianceMultiplier: 0.80,
    tempOffsetC: -9,
    cloudVolatility: 0.10,
    peakWm2: 760,
    daylightStart: 7.0,
    daylightEnd: 17.3,
  },
  'heatwave-peak': {
    label: 'Heatwave Peak',
    description: 'Extreme cell temperature derating + high HVAC EV load',
    irradianceMultiplier: 1.06,
    tempOffsetC: 15,
    cloudVolatility: 0.06,
    peakWm2: 940,
    daylightStart: 5.3,
    daylightEnd: 19.2,
  },
};

export const DISPATCH_STRATEGIES = {
  'self-consumption': {
    label: 'Self-Consumption First',
    shortLabel: 'Self-Use',
    description: 'Prioritize solar to EVs, store surplus in BESS, minimize grid import/export.',
  },
  'tou-peak-shaving': {
    label: 'TOU Peak Shaving',
    shortLabel: 'Peak Shave',
    description: 'Pre-charge BESS during off-peak tariffs and discharge heavily during peak tariff hours.',
  },
  'fast-charge-priority': {
    label: 'Fast-Charge Priority',
    shortLabel: 'Fast Charge',
    description: 'Keep BESS reserved ≥40% to guarantee full 60 kW DC fast-charger bursts on demand.',
  },
  'zero-export': {
    label: 'Zero-Export Mode',
    shortLabel: 'Zero Export',
    description: 'Strictly prevent grid backfeed; absorb excess PV in BESS or curtail surplus.',
  },
} as const;

export const EV_VEHICLE_PROFILES: EvVehicleProfile[] = [
  { name: 'Aero Sedan LR', batteryKwh: 75, maxChargeKw: 120, category: 'Sedan' },
  { name: 'Volt SUV AWD', batteryKwh: 92, maxChargeKw: 150, category: 'SUV' },
  { name: 'City Compact EV', batteryKwh: 42, maxChargeKw: 50, category: 'Compact' },
  { name: 'Metro Cargo Van', batteryKwh: 100, maxChargeKw: 100, category: 'Fleet Van' },
  { name: 'Horizon Crossover', batteryKwh: 64, maxChargeKw: 75, category: 'SUV' },
  { name: 'Swift Hatch 40', batteryKwh: 40, maxChargeKw: 11, category: 'Compact' },
];

export const DEFAULT_STATION_CONFIG: StationConfig = {
  stationName: 'Kamganiq Forecourt Hub #01 — Petrol Pump Lease Site',
  cityId: 'bengaluru',
  latitude: 12.97,
  peakSunHours: 5.4,
  ambientTempC: 26,
  tiltDeg: 14,
  azimuthDeg: 180,
  performanceRatio: 0.79,
  panelWattageWp: 550,
  panelAreaM2: 2.58,
  panelVoc: 49.8,
  panelVmp: 41.9,
  dcChargers: 2,
  dcChargerPowerKw: 60,
  acChargers: 4,
  acChargerPowerKw: 11,
  avgDcSessionsPerDay: 6,
  avgDcKwhPerSession: 28,
  avgAcSessionsPerDay: 4,
  avgAcKwhPerSession: 16,
  canopyAreaLimitM2: 720,
  pvCapacityKwOverride: null,
  targetSolarOffsetPct: 85,
  bessCapacityKwhOverride: null,
  bessAutonomyHours: 2.0,
  bessChemistry: 'LFP',
  bessDodPct: 85,
  bessMinSocPct: 15,
  bessMaxSocPct: 95,
  bessMaxCRate: 0.6,
  gridLimitKw: 120,
  offPeakRate: 0.08,
  midPeakRate: 0.14,
  peakRate: 0.24,
  feedInTariff: 0.07,
  demandChargePerKwMonth: 12.5,
  evRetailRate: 0.32,
  gridEmissionFactor: 0.71,
  strategy: 'tou-peak-shaving',
  weather: 'clear-summer',
};

export const DEFAULT_FINANCIAL_PARAMS: FinancialParams = {
  discountRatePct: 8.5,
  tariffEscalationPct: 3.5,
  evGrowthPct: 5.0,
  subsidyItcPct: 25,
  omCostPctOfCapex: 1.5,
  projectLifeYears: 25,
  evRetailRateOverride: null,
  monthlyLandLeaseUsd: 850,
  dealerRevSharePct: 8.0,
  ancillaryMonthlyUsd: 450,
  leaseEscalationPct: 3.0,
  hazardClearanceMeters: 7.5,
  leaseTermYears: 15,
};

export function createInitialChargerBays(config: StationConfig): ChargerBay[] {
  const bays: ChargerBay[] = [];
  const totalDc = Math.max(0, Math.min(8, config.dcChargers));
  const totalAc = Math.max(0, Math.min(12, config.acChargers));

  for (let i = 0; i < totalDc; i++) {
    const isActive = i === 0;
    const isSecond = i === 1;
    bays.push({
      id: `DC-${i + 1}`,
      label: `DC Fast ${i + 1}`,
      type: 'DC',
      connector: 'CCS2',
      ratedPowerKw: config.dcChargerPowerKw,
      status: isActive ? 'charging' : isSecond ? 'charging' : 'idle',
      vehicle: isActive
        ? EV_VEHICLE_PROFILES[1]
        : isSecond
          ? EV_VEHICLE_PROFILES[3]
          : null,
      socPct: isActive ? 42 : isSecond ? 68 : 0,
      targetSocPct: 85,
      deliveredKwh: isActive ? 19.4 : isSecond ? 31.2 : 0,
      currentPowerKw: isActive
        ? config.dcChargerPowerKw * 0.92
        : isSecond
          ? config.dcChargerPowerKw * 0.65
          : 0,
      etaMinutes: isActive ? 44 : isSecond ? 26 : 0,
      priority: isActive ? 'high' : 'normal',
      sessionStartedMin: isActive ? 610 : 590,
    });
  }

  for (let i = 0; i < totalAc; i++) {
    const status: ChargerBay['status'] =
      i === 0 || i === 2 ? 'charging' : i === 3 ? 'queued' : 'idle';
    const profile =
      i === 0 ? EV_VEHICLE_PROFILES[0] : i === 2 ? EV_VEHICLE_PROFILES[2] : i === 3 ? EV_VEHICLE_PROFILES[4] : null;
    bays.push({
      id: `AC-${i + 1}`,
      label: `AC Level 2 #${i + 1}`,
      type: 'AC',
      connector: 'Type 2',
      ratedPowerKw: config.acChargerPowerKw,
      status,
      vehicle: profile,
      socPct: i === 0 ? 58 : i === 2 ? 34 : i === 3 ? 25 : 0,
      targetSocPct: 90,
      deliveredKwh: i === 0 ? 14.5 : i === 2 ? 7.8 : 0,
      currentPowerKw: status === 'charging' ? config.acChargerPowerKw * 0.96 : 0,
      etaMinutes: status === 'charging' ? (i === 0 ? 132 : 148) : status === 'queued' ? 18 : 0,
      priority: i === 2 ? 'eco' : 'normal',
      sessionStartedMin: 560 + i * 22,
    });
  }

  return bays;
}
