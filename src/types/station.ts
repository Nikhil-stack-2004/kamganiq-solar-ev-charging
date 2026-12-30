export type WeatherPreset = 'clear-summer' | 'monsoon-cloudy' | 'winter-crisp' | 'heatwave-peak';

export type DispatchStrategy =
  | 'self-consumption'
  | 'tou-peak-shaving'
  | 'fast-charge-priority'
  | 'zero-export';

export type BatteryChemistry = 'LFP' | 'NMC';

export type CityPresetId =
  | 'bengaluru'
  | 'phoenix'
  | 'munich'
  | 'dubai'
  | 'tokyo'
  | 'custom';

export interface CityPreset {
  id: CityPresetId;
  name: string;
  country: string;
  latitude: number;
  peakSunHours: number; // annual avg kWh/m2/day
  avgAmbientC: number;
  gridEmissionFactor: number; // kg CO2 / kWh
  monthlyFactors: number[]; // 12 relative factors summing avg ~1.0
  currencyLabel: string;
}

export interface StationConfig {
  stationName: string;
  cityId: CityPresetId;
  latitude: number;
  peakSunHours: number;
  ambientTempC: number;
  tiltDeg: number;
  azimuthDeg: number;
  performanceRatio: number; // 0.65 - 0.88
  panelWattageWp: number; // e.g. 550
  panelAreaM2: number; // e.g. 2.58
  panelVoc: number; // e.g. 49.8 V
  panelVmp: number; // e.g. 41.9 V
  dcChargers: number; // count
  dcChargerPowerKw: number; // e.g. 60 kW
  acChargers: number; // count
  acChargerPowerKw: number; // e.g. 11 kW
  avgDcSessionsPerDay: number;
  avgDcKwhPerSession: number;
  avgAcSessionsPerDay: number;
  avgAcKwhPerSession: number;
  canopyAreaLimitM2: number;
  pvCapacityKwOverride: number | null; // null = auto-size from offset target
  targetSolarOffsetPct: number; // 30 - 120%
  bessCapacityKwhOverride: number | null; // null = auto-size
  bessAutonomyHours: number; // e.g. 2.0
  bessChemistry: BatteryChemistry;
  bessDodPct: number; // e.g. 85%
  bessMinSocPct: number; // e.g. 15%
  bessMaxSocPct: number; // e.g. 95%
  bessMaxCRate: number; // e.g. 0.5C - 1.0C
  gridLimitKw: number; // max import/export limit
  offPeakRate: number; // $/kWh
  midPeakRate: number; // $/kWh
  peakRate: number; // $/kWh
  feedInTariff: number; // $/kWh
  demandChargePerKwMonth: number; // $/kW-mo
  evRetailRate: number; // $/kWh
  gridEmissionFactor: number; // kg CO2/kWh
  strategy: DispatchStrategy;
  weather: WeatherPreset;
}

export interface FinancialParams {
  discountRatePct: number;
  tariffEscalationPct: number;
  evGrowthPct: number;
  subsidyItcPct: number;
  omCostPctOfCapex: number;
  projectLifeYears: number;
  evRetailRateOverride: number | null;
  // Petrol pump co-location lease economics
  monthlyLandLeaseUsd: number;
  dealerRevSharePct: number;
  ancillaryMonthlyUsd: number;
  leaseEscalationPct: number;
  hazardClearanceMeters: number;
  leaseTermYears: number;
}

export interface SizingResult {
  // PV Array
  recommendedPvKw: number;
  pvPanelCount: number;
  actualPvKw: number;
  canopyAreaM2: number;
  canopyFitsLimit: boolean;
  panelsPerString: number;
  stringCount: number;
  stringVmpV: number;
  stringVocColdV: number;
  inverterCount: number;
  inverterRatingKw: number;
  dcAcRatio: number;

  // BESS
  recommendedBessKwh: number;
  bessNominalKwh: number;
  bessUsableKwh: number;
  bessRackCount: number;
  bessRackKwh: number;
  bessMaxPowerKw: number;
  bessRte: number;
  bessEstimatedCyclesPerYear: number;

  // EV Load
  totalConnectedChargerKw: number;
  diversityFactor: number;
  peakDiversifiedEvKw: number;
  dailyEvEnergyKwh: number;
  annualEvEnergyMwh: number;

  // Grid & Electrical Protection
  transformerRatingKva: number;
  nominalVoltageV: number;
  fullLoadCurrentA: number;
  mainBreakerA: number;
  recommendedCableSpec: string;
  dcFeederBreakerA: number;
  acFeederBreakerA: number;
  earthingPits: number;

  // Annual Energy Balance
  specificYieldKwhPerKwp: number;
  annualPvYieldMwh: number;
  annualSelfConsumptionPct: number;
  annualSolarSharePct: number;
  annualGridImportMwh: number;
  annualGridExportMwh: number;
  peakGridShavedKw: number;
  annualCo2AvoidedTonnes: number;
  monthlyData: MonthlyEnergyPoint[];
}

export interface MonthlyEnergyPoint {
  month: string;
  pvYieldMwh: number;
  evDemandMwh: number;
  gridImportMwh: number;
  gridExportMwh: number;
  peakSunHours: number;
  solarCoveragePct: number;
}

export interface SimulationStep {
  index: number; // 0..95 (15-min intervals)
  timeLabel: string;
  hour: number;
  irradianceWm2: number;
  ambientTempC: number;
  cellTempC: number;
  pvKw: number;
  evLoadKw: number;
  dcEvKw: number;
  acEvKw: number;
  bessKw: number; // + discharging, - charging
  bessSocPct: number;
  gridKw: number; // + importing, - exporting
  curtailedKw: number;
  tariffRate: number;
  tariffPeriod: 'Off-Peak' | 'Mid-Peak' | 'Peak';
  activeEvCount: number;
  solarDirectToEvKw: number;
  co2RateKgPerHr: number;
}

export interface DaySimulationSummary {
  steps: SimulationStep[];
  pvTotalKwh: number;
  evTotalKwh: number;
  gridImportKwh: number;
  gridExportKwh: number;
  bessChargedKwh: number;
  bessDischargedKwh: number;
  solarSharePct: number;
  selfConsumptionPct: number;
  peakGridImportKw: number;
  peakEvDemandKw: number;
  co2AvoidedKg: number;
  energyCostUsd: number;
  exportRevenueUsd: number;
  evRevenueUsd: number;
  baselineGridCostUsd: number;
  dailySavingsUsd: number;
  balanceErrorKwh: number;
}

export type BayStatus = 'charging' | 'idle' | 'queued' | 'fault' | 'complete';

export interface EvVehicleProfile {
  name: string;
  batteryKwh: number;
  maxChargeKw: number;
  category: 'Sedan' | 'SUV' | 'Compact' | 'Fleet Van';
}

export interface ChargerBay {
  id: string;
  label: string;
  type: 'DC' | 'AC';
  connector: 'CCS2' | 'Type 2';
  ratedPowerKw: number;
  status: BayStatus;
  vehicle: EvVehicleProfile | null;
  socPct: number;
  targetSocPct: number;
  deliveredKwh: number;
  currentPowerKw: number;
  etaMinutes: number;
  priority: 'normal' | 'high' | 'eco';
  sessionStartedMin: number;
}

export interface BomItem {
  code: string;
  category:
    | 'Solar PV'
    | 'Structure & Canopy'
    | 'Power Electronics'
    | 'Energy Storage'
    | 'EV Chargers'
    | 'Switchgear & Protection'
    | 'Cabling & Earthing'
    | 'Monitoring & EMS'
    | 'Civil & Installation';
  name: string;
  specification: string;
  standard: string;
  qty: number;
  unit: string;
  unitCostUsd: number;
  extendedCostUsd: number;
  leadTimeWeeks: number;
  notes: string;
}

export interface FinancialCashFlowRow {
  year: number;
  pvYieldMwh: number;
  evSalesMwh: number;
  evRevenue: number;
  exportRevenue: number;
  demandSavings: number;
  ancillaryRevenue: number;
  totalRevenue: number;
  gridPurchaseCost: number;
  landLeaseCost: number;
  dealerRevShareCost: number;
  omAndInsurance: number;
  replacementCapex: number;
  netCashFlow: number;
  cumulativeCashFlow: number;
  discountedCashFlow: number;
  cumulativeDiscounted: number;
}

export interface FinancialResult {
  grossCapex: number;
  subsidyAmount: number;
  netCapex: number;
  annualYear1Revenue: number;
  annualYear1Opex: number;
  annualYear1GridCost: number;
  annualYear1LeaseAndShare: number;
  annualYear1Ebitda: number;
  ebitdaMarginPct: number;
  npv: number;
  irrPct: number;
  simplePaybackYears: number;
  discountedPaybackYears: number;
  lcoeUsdPerKwh: number;
  lifetimeNetProfit: number;
  lifetimeCo2Tonnes: number;
  treesEquivalent: number;
  petrolLitersDisplaced: number;
  capexBreakdown: { name: string; value: number; color: string }[];
  cashFlows: FinancialCashFlowRow[];
}
