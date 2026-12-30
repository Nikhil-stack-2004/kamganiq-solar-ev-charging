import type {
  DaySimulationSummary,
  SimulationStep,
  SizingResult,
  StationConfig,
} from '../types/station';
import { WEATHER_PROFILES } from './presets';

function deterministicNoise(stepIdx: number, seed: number): number {
  const x = Math.sin((stepIdx + 1) * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getTariffInfo(
  hour: number,
  config: StationConfig,
): { rate: number; period: 'Off-Peak' | 'Mid-Peak' | 'Peak' } {
  if ((hour >= 9 && hour < 12) || (hour >= 17 && hour < 22)) {
    return { rate: config.peakRate, period: 'Peak' };
  }
  if ((hour >= 6 && hour < 9) || (hour >= 12 && hour < 17)) {
    return { rate: config.midPeakRate, period: 'Mid-Peak' };
  }
  return { rate: config.offPeakRate, period: 'Off-Peak' };
}

function formatTime(hourDecimal: number): string {
  const h = Math.floor(hourDecimal) % 24;
  const m = Math.round((hourDecimal - Math.floor(hourDecimal)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Generates a realistic 96-step (15-min) commercial EV station load curve
 * calibrated to match config's daily EV kWh target while reflecting morning
 * commuter, midday solar-opportunity, and evening peak surges.
 */
function buildEvDemandProfile(config: StationConfig, sizing: SizingResult): number[] {
  const weights: number[] = [];
  for (let i = 0; i < 96; i++) {
    const h = i * 0.25;
    // Commercial public plaza arrival peaks: 09:00 commuter, 13:00 lunch, 18:30 evening
    const morning = 0.72 * Math.exp(-Math.pow((h - 9.2) / 2.0, 2));
    const midday = 0.92 * Math.exp(-Math.pow((h - 13.0) / 2.4, 2));
    const evening = 1.15 * Math.exp(-Math.pow((h - 18.6) / 2.3, 2));
    const night = 0.14;
    const ripple = 0.92 + 0.16 * deterministicNoise(i, config.dcChargers * 7 + config.acChargers);
    weights.push((night + morning + midday + evening) * ripple);
  }
  const sumW = weights.reduce((a, b) => a + b, 0);
  const targetKwh = sizing.dailyEvEnergyKwh;
  const heatwaveBonus = config.weather === 'heatwave-peak' ? 1.09 : 1.0;

  return weights.map((w) => {
    const avgKw = ((w / sumW) * targetKwh * heatwaveBonus) / 0.25;
    return Math.min(sizing.totalConnectedChargerKw * 0.95, Math.max(0, avgKw));
  });
}

export function simulateDay(config: StationConfig, sizing: SizingResult): DaySimulationSummary {
  const weather = WEATHER_PROFILES[config.weather];
  const dtHours = 0.25; // 15-min timestep
  const evDemandSeries = buildEvDemandProfile(config, sizing);

  const bessCap = sizing.bessNominalKwh;
  const minSoc = Math.max(5, Math.min(50, config.bessMinSocPct)) / 100;
  const maxSoc = Math.max(60, Math.min(100, config.bessMaxSocPct)) / 100;
  const oneWayEff = Math.sqrt(sizing.bessRte);
  let soc = bessCap > 0 ? Math.min(maxSoc, Math.max(minSoc, 0.45)) : 0;

  const steps: SimulationStep[] = [];
  let pvTotalKwh = 0;
  let evTotalKwh = 0;
  let gridImportKwh = 0;
  let gridExportKwh = 0;
  let bessChargedKwh = 0;
  let bessDischargedKwh = 0;
  let peakGridImportKw = 0;
  let peakEvDemandKw = 0;
  let energyCostUsd = 0;
  let exportRevenueUsd = 0;
  let evRevenueUsd = 0;
  let baselineGridCostUsd = 0;
  let balanceErrorKwh = 0;

  const dcShare =
    sizing.totalConnectedChargerKw > 0
      ? (config.dcChargers * config.dcChargerPowerKw) / sizing.totalConnectedChargerKw
      : 0;

  for (let i = 0; i < 96; i++) {
    const hour = i * dtHours;
    const { rate: tariffRate, period: tariffPeriod } = getTariffInfo(hour, config);

    // Ambient temperature diurnal curve (min at 05:00, max at 14:30)
    const ambientTempC =
      config.ambientTempC +
      weather.tempOffsetC +
      5.5 * Math.sin(((hour - 8.5) / 24) * 2 * Math.PI);

    // Solar irradiance curve (W/m2)
    let irradianceWm2 = 0;
    if (hour >= weather.daylightStart && hour <= weather.daylightEnd) {
      const progress = (hour - weather.daylightStart) / (weather.daylightEnd - weather.daylightStart);
      const baseBell = Math.sin(progress * Math.PI);
      const cloudDip =
        1 -
        weather.cloudVolatility *
          (0.35 + 0.65 * Math.sin(i * 0.72 + 1.3) ** 2) *
          (0.5 + 0.5 * deterministicNoise(i, 19));
      irradianceWm2 = Math.max(0, weather.peakWm2 * Math.pow(baseBell, 1.15) * cloudDip);
    }

    // NOCT cell temperature model & thermal derating (-0.34%/C for N-type TOPCon)
    const cellTempC = ambientTempC + ((45 - 20) / 800) * irradianceWm2;
    const tempFactor = 1 + (cellTempC - 25) * -0.0034;

    // PV AC Output clipped at hybrid inverter rating
    const rawPvAcKw =
      sizing.actualPvKw * (irradianceWm2 / 1000) * tempFactor * Math.min(0.97, config.performanceRatio + 0.14);
    const pvKw = Math.max(0, Math.min(sizing.inverterRatingKw, rawPvAcKw));

    const evLoadKw = evDemandSeries[i];
    const dcEvKw = evLoadKw * dcShare;
    const acEvKw = evLoadKw - dcEvKw;
    const activeEvCount = Math.min(
      config.dcChargers + config.acChargers,
      Math.max(0, Math.round((evLoadKw / Math.max(10, sizing.totalConnectedChargerKw)) * (config.dcChargers + config.acChargers) * 1.15)),
    );

    const maxDischargeKw =
      bessCap > 0
        ? Math.min(sizing.bessMaxPowerKw, ((soc - minSoc) * bessCap * oneWayEff) / dtHours)
        : 0;
    const maxChargeKw =
      bessCap > 0
        ? Math.min(sizing.bessMaxPowerKw, ((maxSoc - soc) * bessCap) / (oneWayEff * dtHours))
        : 0;

    // Net balance before BESS & Grid: positive = solar surplus, negative = deficit
    const netBeforeBess = pvKw - evLoadKw;
    let bessKw = 0; // + discharging, - charging
    let gridKw = 0; // + importing, - exporting
    let curtailedKw = 0;

    const reserveFloorSoc =
      config.strategy === 'fast-charge-priority' ? Math.max(minSoc, 0.4) : minSoc;
    const reserveMaxDischargeKw =
      bessCap > 0
        ? Math.min(
            sizing.bessMaxPowerKw,
            Math.max(0, ((soc - reserveFloorSoc) * bessCap * oneWayEff) / dtHours),
          )
        : 0;

    if (netBeforeBess >= 0) {
      // Solar surplus -> charge BESS first, then export (or curtail in zero-export)
      const chargeAmt = Math.min(netBeforeBess, maxChargeKw);
      bessKw = -chargeAmt;
      const remainingSurplus = netBeforeBess - chargeAmt;
      if (config.strategy === 'zero-export') {
        curtailedKw = remainingSurplus;
        gridKw = 0;
      } else {
        const exportAmt = Math.min(config.gridLimitKw, remainingSurplus);
        gridKw = -exportAmt;
        curtailedKw = remainingSurplus - exportAmt;
      }
    } else {
      // Load deficit
      const deficit = -netBeforeBess;
      if (config.strategy === 'tou-peak-shaving') {
        if (tariffPeriod === 'Peak') {
          const disch = Math.min(deficit, maxDischargeKw);
          bessKw = disch;
          gridKw = Math.min(config.gridLimitKw, deficit - disch);
        } else if (tariffPeriod === 'Off-Peak' && soc < 0.72) {
          // Pre-charge battery cheaply from grid without creating a new monthly demand peak
          const softCap = Math.min(config.gridLimitKw * 0.38, sizing.totalConnectedChargerKw * 0.25);
          const gridRoom = Math.max(0, softCap - deficit);
          const preCharge = Math.min(maxChargeKw * 0.45, gridRoom);
          bessKw = -preCharge;
          gridKw = deficit + preCharge;
        } else {
          // Mid-peak: gently shave peaks above 55% of grid limit
          const disch = deficit > config.gridLimitKw * 0.45 ? Math.min(deficit - config.gridLimitKw * 0.45, maxDischargeKw) : 0;
          bessKw = disch;
          gridKw = deficit - disch;
        }
      } else if (config.strategy === 'fast-charge-priority') {
        // Only discharge down to reserve unless load exceeds 75% of grid limit
        const availDisch = evLoadKw > config.gridLimitKw * 0.75 ? maxDischargeKw : reserveMaxDischargeKw;
        const disch = Math.min(deficit, availDisch);
        bessKw = disch;
        gridKw = deficit - disch;
      } else {
        // Self-consumption or Zero-export: always discharge BESS to minimize grid import
        const disch = Math.min(deficit, maxDischargeKw);
        bessKw = disch;
        gridKw = deficit - disch;
      }
    }

    // Update BESS State of Charge
    if (bessCap > 0) {
      if (bessKw < 0) {
        soc += ((-bessKw * dtHours) * oneWayEff) / bessCap;
      } else if (bessKw > 0) {
        soc -= (bessKw * dtHours) / (oneWayEff * bessCap);
      }
      soc = Math.max(minSoc, Math.min(maxSoc, soc));
    }

    // Energy accounting & conservation check
    const stepPvKwh = pvKw * dtHours;
    const stepEvKwh = evLoadKw * dtHours;
    const stepGridInKwh = Math.max(0, gridKw) * dtHours;
    const stepGridOutKwh = Math.max(0, -gridKw) * dtHours;
    const stepBessChgKwh = Math.max(0, -bessKw) * dtHours;
    const stepBessDischKwh = Math.max(0, bessKw) * dtHours;
    const stepCurtKwh = curtailedKw * dtHours;

    balanceErrorKwh += Math.abs(
      stepPvKwh + stepGridInKwh + stepBessDischKwh - (stepEvKwh + stepGridOutKwh + stepBessChgKwh + stepCurtKwh),
    );

    pvTotalKwh += stepPvKwh;
    evTotalKwh += stepEvKwh;
    gridImportKwh += stepGridInKwh;
    gridExportKwh += stepGridOutKwh;
    bessChargedKwh += stepBessChgKwh;
    bessDischargedKwh += stepBessDischKwh;

    if (gridKw > peakGridImportKw) peakGridImportKw = gridKw;
    if (evLoadKw > peakEvDemandKw) peakEvDemandKw = evLoadKw;

    energyCostUsd += stepGridInKwh * tariffRate;
    exportRevenueUsd += stepGridOutKwh * config.feedInTariff;
    evRevenueUsd += stepEvKwh * config.evRetailRate;
    baselineGridCostUsd += stepEvKwh * tariffRate;

    const solarDirectToEvKw = Math.min(pvKw, evLoadKw);
    const co2RateKgPerHr = (evLoadKw - Math.max(0, gridKw)) * config.gridEmissionFactor;

    steps.push({
      index: i,
      timeLabel: formatTime(hour),
      hour,
      irradianceWm2: Math.round(irradianceWm2),
      ambientTempC: Math.round(ambientTempC * 10) / 10,
      cellTempC: Math.round(cellTempC * 10) / 10,
      pvKw: Math.round(pvKw * 10) / 10,
      evLoadKw: Math.round(evLoadKw * 10) / 10,
      dcEvKw: Math.round(dcEvKw * 10) / 10,
      acEvKw: Math.round(acEvKw * 10) / 10,
      bessKw: Math.round(bessKw * 10) / 10,
      bessSocPct: Math.round(soc * 1000) / 10,
      gridKw: Math.round(gridKw * 10) / 10,
      curtailedKw: Math.round(curtailedKw * 10) / 10,
      tariffRate,
      tariffPeriod,
      activeEvCount,
      solarDirectToEvKw: Math.round(solarDirectToEvKw * 10) / 10,
      co2RateKgPerHr: Math.round(co2RateKgPerHr * 10) / 10,
    });
  }

  const cleanEvKwh = Math.max(0, evTotalKwh - gridImportKwh);
  const solarSharePct = Math.min(100, (cleanEvKwh / Math.max(0.01, evTotalKwh)) * 100);
  const selfConsumptionPct =
    pvTotalKwh > 0
      ? Math.min(100, ((pvTotalKwh - gridExportKwh) / Math.max(0.01, pvTotalKwh)) * 100)
      : 0;
  const co2AvoidedKg = Math.max(0, (evTotalKwh - gridImportKwh) * config.gridEmissionFactor);
  const dailySavingsUsd = baselineGridCostUsd - energyCostUsd + exportRevenueUsd;

  return {
    steps,
    pvTotalKwh: Math.round(pvTotalKwh * 10) / 10,
    evTotalKwh: Math.round(evTotalKwh * 10) / 10,
    gridImportKwh: Math.round(gridImportKwh * 10) / 10,
    gridExportKwh: Math.round(gridExportKwh * 10) / 10,
    bessChargedKwh: Math.round(bessChargedKwh * 10) / 10,
    bessDischargedKwh: Math.round(bessDischargedKwh * 10) / 10,
    solarSharePct: Math.round(solarSharePct * 10) / 10,
    selfConsumptionPct: Math.round(selfConsumptionPct * 10) / 10,
    peakGridImportKw: Math.round(peakGridImportKw * 10) / 10,
    peakEvDemandKw: Math.round(peakEvDemandKw * 10) / 10,
    co2AvoidedKg: Math.round(co2AvoidedKg * 10) / 10,
    energyCostUsd: Math.round(energyCostUsd * 100) / 100,
    exportRevenueUsd: Math.round(exportRevenueUsd * 100) / 100,
    evRevenueUsd: Math.round(evRevenueUsd * 100) / 100,
    baselineGridCostUsd: Math.round(baselineGridCostUsd * 100) / 100,
    dailySavingsUsd: Math.round(dailySavingsUsd * 100) / 100,
    balanceErrorKwh: Math.round(balanceErrorKwh * 10000) / 10000,
  };
}
