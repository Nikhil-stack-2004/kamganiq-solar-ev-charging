import type { MonthlyEnergyPoint, SizingResult, StationConfig } from '../types/station';
import { CITY_PRESETS } from './presets';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const STANDARD_TRANSFORMERS_KVA = [63, 100, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250];
const STANDARD_BREAKERS_A = [63, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600];

function pickStandard(value: number, list: number[]): number {
  return list.find((item) => item >= value) ?? list[list.length - 1];
}

function recommendedCable(breakerA: number): string {
  if (breakerA <= 100) return '3.5C × 35 mm² Cu XLPE/SWA (or 50 mm² Al)';
  if (breakerA <= 160) return '3.5C × 70 mm² Cu XLPE/SWA (or 95 mm² Al)';
  if (breakerA <= 250) return '3.5C × 120 mm² Cu XLPE/SWA (or 185 mm² Al)';
  if (breakerA <= 400) return '3.5C × 240 mm² Cu XLPE/SWA (or 2×185 mm² Al)';
  if (breakerA <= 630) return '2 × (3.5C × 185 mm² Cu XLPE/SWA)';
  return '3 × (3.5C × 240 mm² Cu XLPE/SWA) / Busduct';
}

export function calculateStationSizing(config: StationConfig): SizingResult {
  const city = CITY_PRESETS[config.cityId] ?? CITY_PRESETS.custom;

  // EV Load Calculation
  const totalConnectedChargerKw =
    config.dcChargers * config.dcChargerPowerKw + config.acChargers * config.acChargerPowerKw;
  const totalBays = Math.max(1, config.dcChargers + config.acChargers);
  // IEC 60364 / commercial EV diversity curve
  const diversityFactor =
    totalBays <= 2 ? 0.95 : totalBays <= 4 ? 0.85 : totalBays <= 8 ? 0.76 : 0.68;
  const peakDiversifiedEvKw = totalConnectedChargerKw * diversityFactor;

  const dailyDcKwh = config.dcChargers * config.avgDcSessionsPerDay * config.avgDcKwhPerSession;
  const dailyAcKwh = config.acChargers * config.avgAcSessionsPerDay * config.avgAcKwhPerSession;
  const dailyEvEnergyKwh = Math.max(20, dailyDcKwh + dailyAcKwh);
  const annualEvEnergyMwh = (dailyEvEnergyKwh * 365) / 1000;

  // Solar PV Array Sizing
  const tiltBonus =
    1 + 0.04 * Math.sin((Math.min(Math.abs(config.latitude), 50) * Math.PI) / 180);
  const effectivePsh = config.peakSunHours * tiltBonus;
  const specificYieldKwhPerKwp = effectivePsh * 365 * config.performanceRatio;

  const autoPvKw =
    (dailyEvEnergyKwh * (config.targetSolarOffsetPct / 100)) /
    Math.max(0.5, effectivePsh * config.performanceRatio);
  const recommendedPvKw = Math.round(Math.max(5, autoPvKw) * 10) / 10;

  const chosenPvKw =
    config.pvCapacityKwOverride !== null && config.pvCapacityKwOverride > 0
      ? config.pvCapacityKwOverride
      : recommendedPvKw;

  // Stringing check for 1000 V DC commercial hybrid inverter
  const coldVocFactor = 1 + (25 - Math.max(0, config.ambientTempC - 22)) * 0.0028;
  const coldModuleVoc = config.panelVoc * coldVocFactor;
  const maxPanelsPerString = Math.max(8, Math.floor(960 / coldModuleVoc));
  const panelsPerString = Math.min(18, Math.max(10, Math.min(maxPanelsPerString, 16)));

  const rawPanelCount = Math.ceil((chosenPvKw * 1000) / config.panelWattageWp);
  const stringCount = Math.max(1, Math.ceil(rawPanelCount / panelsPerString));
  const pvPanelCount = stringCount * panelsPerString;
  const actualPvKw = Math.round(((pvPanelCount * config.panelWattageWp) / 1000) * 10) / 10;
  const canopyAreaM2 = Math.round(pvPanelCount * config.panelAreaM2 * 1.12); // +12% walkway/gap factor
  const canopyFitsLimit = canopyAreaM2 <= config.canopyAreaLimitM2;

  const stringVmpV = Math.round(panelsPerString * config.panelVmp * 10) / 10;
  const stringVocColdV = Math.round(panelsPerString * coldModuleVoc * 10) / 10;

  // Inverter / PCS Sizing (target DC/AC ratio ~1.18–1.25)
  const targetInverterKw = actualPvKw / 1.18;
  const standardUnitKw = targetInverterKw <= 35 ? 30 : targetInverterKw <= 110 ? 50 : 100;
  const inverterCount = Math.max(1, Math.ceil(targetInverterKw / standardUnitKw));
  const inverterRatingKw = inverterCount * standardUnitKw;
  const dcAcRatio = Math.round((actualPvKw / Math.max(1, inverterRatingKw)) * 100) / 100;

  // Battery Energy Storage (BESS) Sizing
  const bessRte = config.bessChemistry === 'LFP' ? 0.92 : 0.9;
  const usableFraction = Math.max(0.5, config.bessDodPct / 100);
  const targetUsableKwh = Math.min(
    dailyEvEnergyKwh * 0.65,
    peakDiversifiedEvKw * config.bessAutonomyHours * 0.48,
  );
  const recommendedBessKwh = Math.round(Math.max(40, targetUsableKwh / usableFraction));

  const chosenBessKwh =
    config.bessCapacityKwhOverride !== null && config.bessCapacityKwhOverride >= 0
      ? config.bessCapacityKwhOverride
      : recommendedBessKwh;

  const bessRackKwh = chosenBessKwh >= 300 ? 100 : 51.2;
  const bessRackCount = chosenBessKwh === 0 ? 0 : Math.max(1, Math.ceil(chosenBessKwh / bessRackKwh));
  const bessNominalKwh = Math.round(bessRackCount * bessRackKwh * 10) / 10;
  const bessUsableKwh = Math.round(bessNominalKwh * usableFraction * 10) / 10;
  const bessMaxPowerKw = Math.round(bessNominalKwh * config.bessMaxCRate * 10) / 10;

  // Monthly & Annual Energy Balance
  const monthlyData: MonthlyEnergyPoint[] = MONTHS.map((month, idx) => {
    const days = DAYS_IN_MONTH[idx];
    const psh = effectivePsh * (city.monthlyFactors[idx] ?? 1.0);
    const pvYieldMwh = (actualPvKw * psh * config.performanceRatio * days) / 1000;
    // Slight seasonal EV demand variation (+5% summer HVAC, +3% winter heating)
    const seasonalEvFactor = idx === 4 || idx === 5 || idx === 6 ? 1.06 : idx === 0 || idx === 11 ? 1.03 : 0.97;
    const evDemandMwh = (dailyEvEnergyKwh * days * seasonalEvFactor) / 1000;

    // Daytime coincidence factor + BESS shifting effectiveness
    const directCoincidence = 0.56;
    const bessShiftable = Math.min(
      Math.max(0, pvYieldMwh * (1 - directCoincidence)),
      (bessUsableKwh * days * bessRte * 0.85) / 1000,
    );
    const solarUsedMwh = Math.min(evDemandMwh, pvYieldMwh * directCoincidence + bessShiftable);
    const gridImportMwh = Math.max(0, evDemandMwh - solarUsedMwh);
    const gridExportMwh =
      config.strategy === 'zero-export' ? 0 : Math.max(0, pvYieldMwh - solarUsedMwh / bessRte);

    return {
      month,
      pvYieldMwh: Math.round(pvYieldMwh * 100) / 100,
      evDemandMwh: Math.round(evDemandMwh * 100) / 100,
      gridImportMwh: Math.round(gridImportMwh * 100) / 100,
      gridExportMwh: Math.round(gridExportMwh * 100) / 100,
      peakSunHours: Math.round(psh * 100) / 100,
      solarCoveragePct: Math.min(100, Math.round((solarUsedMwh / Math.max(0.01, evDemandMwh)) * 1000) / 10),
    };
  });

  const annualPvYieldMwh =
    Math.round(monthlyData.reduce((sum, m) => sum + m.pvYieldMwh, 0) * 10) / 10;
  const annualGridImportMwh =
    Math.round(monthlyData.reduce((sum, m) => sum + m.gridImportMwh, 0) * 10) / 10;
  const annualGridExportMwh =
    Math.round(monthlyData.reduce((sum, m) => sum + m.gridExportMwh, 0) * 10) / 10;
  const solarConsumedMwh = Math.max(0, annualEvEnergyMwh - annualGridImportMwh);
  const annualSelfConsumptionPct = Math.min(
    100,
    Math.round((solarConsumedMwh / Math.max(0.01, annualPvYieldMwh)) * 1000) / 10,
  );
  const annualSolarSharePct = Math.min(
    100,
    Math.round((solarConsumedMwh / Math.max(0.01, annualEvEnergyMwh)) * 1000) / 10,
  );

  const bessEstimatedCyclesPerYear =
    bessUsableKwh > 0
      ? Math.round(
          Math.min(480, ((annualPvYieldMwh * 0.34 * 1000) / Math.max(1, bessUsableKwh))),
        )
      : 0;

  const peakGridShavedKw = Math.round(
    Math.min(peakDiversifiedEvKw * 0.58, bessMaxPowerKw * 0.8 + actualPvKw * 0.25),
  );
  const annualCo2AvoidedTonnes =
    Math.round(solarConsumedMwh * config.gridEmissionFactor * 10) / 10;

  // Electrical Protection & Transformer Sizing (3-Phase 415 V AC LT)
  const nominalVoltageV = 415;
  const designPowerFactor = 0.92;
  const peakGridImportDesignKw = Math.max(
    config.gridLimitKw,
    peakDiversifiedEvKw - Math.min(bessMaxPowerKw * 0.5, 40),
  );
  const requiredKva = (peakGridImportDesignKw * 1.15) / designPowerFactor;
  const transformerRatingKva = pickStandard(requiredKva, STANDARD_TRANSFORMERS_KVA);

  const fullLoadCurrentA = Math.round(
    (transformerRatingKva * 1000) / (Math.sqrt(3) * nominalVoltageV),
  );
  const mainBreakerA = pickStandard(fullLoadCurrentA * 1.15, STANDARD_BREAKERS_A);
  const recommendedCableSpec = recommendedCable(mainBreakerA);

  const dcChargerCurrentA =
    (config.dcChargerPowerKw * 1000) / (Math.sqrt(3) * nominalVoltageV * 0.95);
  const dcFeederBreakerA = pickStandard(dcChargerCurrentA * 1.25, STANDARD_BREAKERS_A);

  const acChargerCurrentA =
    (config.acChargerPowerKw * 1000) / (Math.sqrt(3) * nominalVoltageV * 0.98);
  const acFeederBreakerA = pickStandard(Math.max(25, acChargerCurrentA * 1.25), [25, 32, 40, 50, 63, 80, 100]);

  const earthingPits = actualPvKw >= 100 ? 6 : actualPvKw >= 50 ? 4 : 3;

  return {
    recommendedPvKw,
    pvPanelCount,
    actualPvKw,
    canopyAreaM2,
    canopyFitsLimit,
    panelsPerString,
    stringCount,
    stringVmpV,
    stringVocColdV,
    inverterCount,
    inverterRatingKw,
    dcAcRatio,
    recommendedBessKwh,
    bessNominalKwh,
    bessUsableKwh,
    bessRackCount,
    bessRackKwh,
    bessMaxPowerKw,
    bessRte,
    bessEstimatedCyclesPerYear,
    totalConnectedChargerKw,
    diversityFactor,
    peakDiversifiedEvKw: Math.round(peakDiversifiedEvKw * 10) / 10,
    dailyEvEnergyKwh: Math.round(dailyEvEnergyKwh * 10) / 10,
    annualEvEnergyMwh: Math.round(annualEvEnergyMwh * 10) / 10,
    transformerRatingKva,
    nominalVoltageV,
    fullLoadCurrentA,
    mainBreakerA,
    recommendedCableSpec,
    dcFeederBreakerA,
    acFeederBreakerA,
    earthingPits,
    specificYieldKwhPerKwp: Math.round(specificYieldKwhPerKwp),
    annualPvYieldMwh,
    annualSelfConsumptionPct,
    annualSolarSharePct,
    annualGridImportMwh,
    annualGridExportMwh,
    peakGridShavedKw,
    annualCo2AvoidedTonnes,
    monthlyData,
  };
}
