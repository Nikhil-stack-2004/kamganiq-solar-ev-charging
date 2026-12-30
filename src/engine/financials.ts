import type {
  BomItem,
  FinancialCashFlowRow,
  FinancialParams,
  FinancialResult,
  SizingResult,
  StationConfig,
} from '../types/station';

function computeIrr(cashFlows: number[]): number {
  // Bisection + Newton-safe IRR solver for [-10%, +120%]
  const npvAt = (r: number) =>
    cashFlows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + r, t), 0);
  let low = -0.25;
  let high = 1.5;
  let fLow = npvAt(low);
  let fHigh = npvAt(high);
  if (fLow * fHigh > 0) {
    return fLow > 0 ? 150 : 0;
  }
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    const fMid = npvAt(mid);
    if (Math.abs(fMid) < 1) return mid * 100;
    if (fLow * fMid <= 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }
  return ((low + high) / 2) * 100;
}

export function calculateFinancials(
  config: StationConfig,
  sizing: SizingResult,
  bom: BomItem[],
  params: FinancialParams,
): FinancialResult {
  const categoryTotals: Record<string, number> = {};
  for (const item of bom) {
    categoryTotals[item.category] = (categoryTotals[item.category] ?? 0) + item.extendedCostUsd;
  }

  const palette: Record<string, string> = {
    'Solar PV': '#D97706',
    'Structure & Canopy': '#64748B',
    'Power Electronics': '#0284C7',
    'Energy Storage': '#0D9488',
    'EV Chargers': '#4F46E5',
    'Switchgear & Protection': '#7C3AED',
    'Cabling & Earthing': '#EA580C',
    'Monitoring & EMS': '#059669',
    'Civil & Installation': '#94A3B8',
  };

  const capexBreakdown = Object.entries(categoryTotals).map(([name, value]) => ({
    name,
    value: Math.round(value),
    color: palette[name] ?? '#64748B',
  }));

  const grossCapex = bom.reduce((sum, item) => sum + item.extendedCostUsd, 0);
  const subsidyAmount = Math.round(grossCapex * (params.subsidyItcPct / 100));
  const netCapex = grossCapex - subsidyAmount;

  const r = params.discountRatePct / 100;
  const esc = params.tariffEscalationPct / 100;
  const evGrowth = params.evGrowthPct / 100;
  const evRate = params.evRetailRateOverride ?? config.evRetailRate;
  const avgGridBuyRate = config.offPeakRate * 0.3 + config.midPeakRate * 0.45 + config.peakRate * 0.25;

  const cashFlows: FinancialCashFlowRow[] = [];
  let cumulativeCashFlow = -netCapex;
  let cumulativeDiscounted = -netCapex;
  let totalDiscountedCosts = netCapex;
  let totalDiscountedEnergyKwh = 0;
  let simplePaybackYears = params.projectLifeYears + 1;
  let discountedPaybackYears = params.projectLifeYears + 1;
  let totalCo2Tonnes = 0;

  // Year 0 row
  cashFlows.push({
    year: 0,
    pvYieldMwh: 0,
    evSalesMwh: 0,
    evRevenue: 0,
    exportRevenue: 0,
    demandSavings: 0,
    ancillaryRevenue: 0,
    totalRevenue: 0,
    gridPurchaseCost: 0,
    landLeaseCost: 0,
    dealerRevShareCost: 0,
    omAndInsurance: 0,
    replacementCapex: netCapex,
    netCashFlow: -netCapex,
    cumulativeCashFlow,
    discountedCashFlow: -netCapex,
    cumulativeDiscounted,
  });

  const inverterCost = categoryTotals['Power Electronics'] ?? 0;
  const bessCost = categoryTotals['Energy Storage'] ?? 0;
  const irrSeries = [-netCapex];
  const leaseEsc = params.leaseEscalationPct / 100;

  for (let year = 1; year <= params.projectLifeYears; year++) {
    const pvDegradation = Math.pow(1 - 0.005, year - 1);
    const pvYieldMwh = sizing.annualPvYieldMwh * pvDegradation;
    // Cap EV throughput growth at 2.1x year-1 station utilization
    const evScale = Math.min(2.1, Math.pow(1 + evGrowth, year - 1));
    const evSalesMwh = sizing.annualEvEnergyMwh * evScale;

    const tariffFactor = Math.pow(1 + esc, year - 1);
    const evRevenue = evSalesMwh * 1000 * evRate * tariffFactor;
    const gridImportMwh = Math.max(0, evSalesMwh - pvYieldMwh * (sizing.annualSelfConsumptionPct / 100));
    const gridExportMwh =
      config.strategy === 'zero-export'
        ? 0
        : Math.max(0, pvYieldMwh - (evSalesMwh - gridImportMwh) / sizing.bessRte);
    const exportRevenue = gridExportMwh * 1000 * config.feedInTariff * Math.pow(1 + esc * 0.6, year - 1);
    const demandSavings = sizing.peakGridShavedKw * config.demandChargePerKwMonth * 12 * tariffFactor;
    const ancillaryRevenue = params.ancillaryMonthlyUsd * 12 * Math.pow(1 + 0.025, year - 1);
    const totalRevenue = evRevenue + exportRevenue + demandSavings + ancillaryRevenue;

    const gridPurchaseCost = gridImportMwh * 1000 * avgGridBuyRate * tariffFactor;
    const landLeaseCost = params.monthlyLandLeaseUsd * 12 * Math.pow(1 + leaseEsc, year - 1);
    const dealerRevShareCost = evRevenue * (params.dealerRevSharePct / 100);
    const omAndInsurance = grossCapex * (params.omCostPctOfCapex / 100) * Math.pow(1.02, year - 1);

    // Mid-life augmentation/replacement schedule
    let replacementCapex = 0;
    if (year === 12 && bessCost > 0) {
      replacementCapex += bessCost * 0.45; // partial LFP rack refresh
    }
    if (year === 15) {
      replacementCapex += inverterCost * 0.55; // hybrid inverter electronics refresh
    }

    const netCashFlow =
      totalRevenue - gridPurchaseCost - landLeaseCost - dealerRevShareCost - omAndInsurance - replacementCapex;
    const discountFactor = Math.pow(1 + r, year);
    const discountedCashFlow = netCashFlow / discountFactor;

    const prevCum = cumulativeCashFlow;
    cumulativeCashFlow += netCashFlow;
    if (prevCum < 0 && cumulativeCashFlow >= 0 && simplePaybackYears > params.projectLifeYears) {
      simplePaybackYears = year - 1 + Math.abs(prevCum) / Math.max(1, netCashFlow);
    }

    const prevDiscCum = cumulativeDiscounted;
    cumulativeDiscounted += discountedCashFlow;
    if (prevDiscCum < 0 && cumulativeDiscounted >= 0 && discountedPaybackYears > params.projectLifeYears) {
      discountedPaybackYears = year - 1 + Math.abs(prevDiscCum) / Math.max(1, discountedCashFlow);
    }

    totalDiscountedCosts += (omAndInsurance + landLeaseCost + dealerRevShareCost + replacementCapex) / discountFactor;
    totalDiscountedEnergyKwh += (pvYieldMwh * 1000) / discountFactor;
    totalCo2Tonnes += Math.max(0, evSalesMwh - gridImportMwh) * config.gridEmissionFactor;

    irrSeries.push(netCashFlow);

    cashFlows.push({
      year,
      pvYieldMwh: Math.round(pvYieldMwh * 10) / 10,
      evSalesMwh: Math.round(evSalesMwh * 10) / 10,
      evRevenue: Math.round(evRevenue),
      exportRevenue: Math.round(exportRevenue),
      demandSavings: Math.round(demandSavings),
      ancillaryRevenue: Math.round(ancillaryRevenue),
      totalRevenue: Math.round(totalRevenue),
      gridPurchaseCost: Math.round(gridPurchaseCost),
      landLeaseCost: Math.round(landLeaseCost),
      dealerRevShareCost: Math.round(dealerRevShareCost),
      omAndInsurance: Math.round(omAndInsurance),
      replacementCapex: Math.round(replacementCapex),
      netCashFlow: Math.round(netCashFlow),
      cumulativeCashFlow: Math.round(cumulativeCashFlow),
      discountedCashFlow: Math.round(discountedCashFlow),
      cumulativeDiscounted: Math.round(cumulativeDiscounted),
    });
  }

  const yr1 = cashFlows[1];
  const irrPct = Math.round(computeIrr(irrSeries) * 10) / 10;
  const lcoeUsdPerKwh =
    totalDiscountedEnergyKwh > 0
      ? Math.round((totalDiscountedCosts / totalDiscountedEnergyKwh) * 1000) / 1000
      : 0;

  const yr1LeaseAndShare = (yr1?.landLeaseCost ?? 0) + (yr1?.dealerRevShareCost ?? 0);
  const yr1Ebitda =
    (yr1?.totalRevenue ?? 0) - (yr1?.gridPurchaseCost ?? 0) - yr1LeaseAndShare - (yr1?.omAndInsurance ?? 0);
  const ebitdaMarginPct =
    yr1 && yr1.totalRevenue > 0 ? Math.round((yr1Ebitda / yr1.totalRevenue) * 1000) / 10 : 0;

  return {
    grossCapex: Math.round(grossCapex),
    subsidyAmount,
    netCapex: Math.round(netCapex),
    annualYear1Revenue: yr1?.totalRevenue ?? 0,
    annualYear1Opex: yr1?.omAndInsurance ?? 0,
    annualYear1GridCost: yr1?.gridPurchaseCost ?? 0,
    annualYear1LeaseAndShare: yr1LeaseAndShare,
    annualYear1Ebitda: yr1Ebitda,
    ebitdaMarginPct,
    npv: Math.round(cumulativeDiscounted),
    irrPct,
    simplePaybackYears: Math.round(simplePaybackYears * 10) / 10,
    discountedPaybackYears: Math.round(discountedPaybackYears * 10) / 10,
    lcoeUsdPerKwh,
    lifetimeNetProfit: Math.round(cumulativeCashFlow),
    lifetimeCo2Tonnes: Math.round(totalCo2Tonnes),
    treesEquivalent: Math.round((totalCo2Tonnes * 1000) / 21), // ~21 kg CO2/tree/yr
    petrolLitersDisplaced: Math.round(sizing.annualEvEnergyMwh * 1000 * 0.42 * params.projectLifeYears),
    capexBreakdown,
    cashFlows,
  };
}
