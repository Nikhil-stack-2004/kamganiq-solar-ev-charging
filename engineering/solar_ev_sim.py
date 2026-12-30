#!/usr/bin/env python3
"""
HelioCharge 8,760-Hour Commercial Solar EV Charging Station Simulator.

Pure Python (zero external dependencies required) hourly full-year physics,
BESS dispatch, electrical sizing, and 25-year DCF financial model.

Usage:
    python engineering/solar_ev_sim.py
    python engineering/solar_ev_sim.py --city phoenix --pv-kw 120 --bess-kwh 200 --strategy tou-peak-shaving
"""

from __future__ import annotations

import argparse
import csv
import json
import math
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Dict, List, Tuple


CITY_DB: Dict[str, Dict] = {
    "bengaluru": {
        "name": "Bengaluru, India",
        "latitude": 12.97,
        "psh": 5.4,
        "ambient_c": 26.0,
        "grid_co2": 0.71,
        "monthly": [1.08, 1.18, 1.24, 1.18, 1.04, 0.80, 0.72, 0.78, 0.90, 0.98, 1.02, 1.08],
    },
    "phoenix": {
        "name": "Phoenix, AZ, USA",
        "latitude": 33.45,
        "psh": 6.5,
        "ambient_c": 28.0,
        "grid_co2": 0.39,
        "monthly": [0.68, 0.82, 1.02, 1.18, 1.28, 1.32, 1.22, 1.16, 1.08, 0.92, 0.72, 0.60],
    },
    "munich": {
        "name": "Munich, Germany",
        "latitude": 48.14,
        "psh": 3.5,
        "ambient_c": 11.0,
        "grid_co2": 0.35,
        "monthly": [0.36, 0.62, 0.94, 1.24, 1.46, 1.56, 1.54, 1.38, 1.06, 0.74, 0.42, 0.30],
    },
    "dubai": {
        "name": "Dubai, UAE",
        "latitude": 25.20,
        "psh": 6.1,
        "ambient_c": 31.0,
        "grid_co2": 0.45,
        "monthly": [0.76, 0.88, 1.00, 1.12, 1.20, 1.22, 1.16, 1.12, 1.04, 0.96, 0.82, 0.72],
    },
    "tokyo": {
        "name": "Tokyo, Japan",
        "latitude": 35.68,
        "psh": 4.1,
        "ambient_c": 17.0,
        "grid_co2": 0.47,
        "monthly": [0.80, 0.92, 1.06, 1.16, 1.22, 0.98, 1.06, 1.18, 0.94, 0.92, 0.88, 0.88],
    },
}

DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]


@dataclass
class SimParams:
    city: str = "bengaluru"
    pv_kw: float = 123.2  # 224 x 550 Wp TOPCon
    inverter_kw: float = 100.0
    bess_kwh: float = 204.8  # 4 x 51.2 kWh LFP
    bess_rte: float = 0.92
    bess_min_soc: float = 0.15
    bess_max_soc: float = 0.95
    bess_c_rate: float = 0.6
    dc_chargers: int = 2
    dc_power_kw: float = 60.0
    ac_chargers: int = 4
    ac_power_kw: float = 11.0
    daily_ev_kwh: float = 592.0  # 2 DC x 6 x 28 + 4 AC x 4 x 16 = 592 kWh/day
    grid_limit_kw: float = 120.0
    pr_non_thermal: float = 0.84
    temp_coeff: float = -0.0034
    off_peak_rate: float = 0.08
    mid_peak_rate: float = 0.14
    peak_rate: float = 0.24
    feed_in_tariff: float = 0.07
    demand_charge_per_kw_month: float = 12.5
    ev_retail_rate: float = 0.32
    strategy: str = "tou-peak-shaving"
    subsidy_pct: float = 0.25
    discount_rate: float = 0.085
    tariff_escalation: float = 0.035
    ev_growth: float = 0.05
    # Petrol pump co-location lease economics
    monthly_land_lease_usd: float = 850.0
    dealer_rev_share_pct: float = 0.08
    ancillary_monthly_usd: float = 450.0
    lease_escalation: float = 0.03
    project_life_years: int = 25


def day_to_month(day_of_year: int) -> int:
    acc = 0
    for m, d in enumerate(DAYS_IN_MONTH):
        acc += d
        if day_of_year < acc:
            return m
    return 11


def pseudo_noise(idx: int, seed: int = 17) -> float:
    x = math.sin((idx + 1) * 12.9898 + seed * 78.233) * 43758.5453
    return x - math.floor(x)


def tou_tariff(hour: int, p: SimParams) -> Tuple[float, str]:
    if (9 <= hour < 12) or (17 <= hour < 22):
        return p.peak_rate, "peak"
    if (6 <= hour < 9) or (12 <= hour < 17):
        return p.mid_peak_rate, "mid"
    return p.off_peak_rate, "off"


def compute_ev_hourly_shape(seed: int) -> List[float]:
    weights = []
    for h in range(24):
        morning = 0.72 * math.exp(-((h - 9.2) / 2.0) ** 2)
        midday = 0.92 * math.exp(-((h - 13.0) / 2.4) ** 2)
        evening = 1.15 * math.exp(-((h - 18.6) / 2.3) ** 2)
        night = 0.14
        ripple = 0.92 + 0.16 * pseudo_noise(h, seed)
        weights.append((night + morning + midday + evening) * ripple)
    total = sum(weights)
    return [w / total for w in weights]


def solar_irradiance_wm2(day_of_year: int, hour: int, city: Dict) -> Tuple[float, float]:
    month_idx = day_to_month(day_of_year)
    m_factor = city["monthly"][month_idx]
    decl_rad = math.radians(23.45 * math.sin(math.radians((360.0 / 365.0) * (284 + day_of_year))))
    lat_rad = math.radians(city["latitude"])
    cos_ws = max(-0.95, min(0.95, -math.tan(lat_rad) * math.tan(decl_rad)))
    half_day_hrs = math.degrees(math.acos(cos_ws)) / 15.0
    sunrise = 12.0 - half_day_hrs
    sunset = 12.0 + half_day_hrs

    ambient = city["ambient_c"] + 4.5 * (m_factor - 1.0) + 5.0 * math.sin(((hour - 8.5) / 24.0) * 2.0 * math.pi)
    if hour < sunrise or hour > sunset:
        return 0.0, ambient

    progress = (hour - sunrise) / max(1.0, (sunset - sunrise))
    bell = math.sin(progress * math.pi)
    cloud_factor = 0.78 + 0.28 * pseudo_noise(day_of_year * 24 + hour, 31)
    # Scale hourly peak to match monthly PSH target
    daily_target_wh_m2 = city["psh"] * m_factor * 1000.0
    est_shape_sum = max(1.0, half_day_hrs * 1.25)
    peak_wm2 = (daily_target_wh_m2 / est_shape_sum) * cloud_factor
    ghi = max(0.0, min(1100.0, peak_wm2 * (bell ** 1.15)))
    return ghi, ambient


def run_annual_simulation(p: SimParams) -> Dict:
    city = CITY_DB[p.city]
    one_way_eff = math.sqrt(p.bess_rte)
    bess_max_kw = p.bess_kwh * p.bess_c_rate
    soc = 0.45 if p.bess_kwh > 0 else 0.0
    max_ev_kw = p.dc_chargers * p.dc_power_kw + p.ac_chargers * p.ac_power_kw

    totals = {
        "pv_kwh": 0.0,
        "ev_kwh": 0.0,
        "grid_import_kwh": 0.0,
        "grid_export_kwh": 0.0,
        "bess_charge_kwh": 0.0,
        "bess_discharge_kwh": 0.0,
        "curtailed_kwh": 0.0,
        "energy_cost_usd": 0.0,
        "export_rev_usd": 0.0,
        "ev_rev_usd": 0.0,
        "balance_err_kwh": 0.0,
    }
    peak_grid_import_kw = 0.0
    peak_ev_kw = 0.0
    monthly_pv = [0.0] * 12
    monthly_ev = [0.0] * 12
    monthly_grid_in = [0.0] * 12
    hourly_rows: List[Dict] = []

    for doy in range(365):
        month_idx = day_to_month(doy)
        day_ev_shape = compute_ev_hourly_shape(doy + 11)
        is_weekend = (doy % 7) in (5, 6)
        day_ev_total = p.daily_ev_kwh * (0.86 if is_weekend else 1.05)

        for hour in range(24):
            ghi, ambient_c = solar_irradiance_wm2(doy, hour, city)
            cell_temp_c = ambient_c + ((45.0 - 20.0) / 800.0) * ghi
            temp_factor = 1.0 + p.temp_coeff * (cell_temp_c - 25.0)
            pv_raw_kw = p.pv_kw * (ghi / 1000.0) * temp_factor * p.pr_non_thermal
            pv_kw = max(0.0, min(p.inverter_kw, pv_raw_kw))

            ev_kw = min(max_ev_kw * 0.95, day_ev_total * day_ev_shape[hour])
            rate, period = tou_tariff(hour, p)

            max_disch_kw = (
                min(bess_max_kw, max(0.0, (soc - p.bess_min_soc) * p.bess_kwh * one_way_eff))
                if p.bess_kwh > 0
                else 0.0
            )
            max_chg_kw = (
                min(bess_max_kw, max(0.0, (p.bess_max_soc - soc) * p.bess_kwh / one_way_eff))
                if p.bess_kwh > 0
                else 0.0
            )

            net = pv_kw - ev_kw
            bess_kw = 0.0  # + discharge, - charge
            grid_kw = 0.0  # + import, - export
            curtail_kw = 0.0

            if net >= 0.0:
                chg = min(net, max_chg_kw)
                bess_kw = -chg
                rem = net - chg
                if p.strategy == "zero-export":
                    curtail_kw = rem
                    grid_kw = 0.0
                else:
                    exp_kw = min(p.grid_limit_kw, rem)
                    grid_kw = -exp_kw
                    curtail_kw = rem - exp_kw
            else:
                deficit = -net
                if p.strategy == "tou-peak-shaving":
                    if period == "peak":
                        disch = min(deficit, max_disch_kw)
                        bess_kw = disch
                        grid_kw = deficit - disch
                    elif period == "off" and soc < 0.72:
                        # Smart pre-charge capped below 38% of grid limit so night charging never sets a new demand peak
                        soft_cap = min(p.grid_limit_kw * 0.38, max_ev_kw * 0.25)
                        grid_room = max(0.0, soft_cap - deficit)
                        pre_chg = min(max_chg_kw * 0.45, grid_room)
                        bess_kw = -pre_chg
                        grid_kw = deficit + pre_chg
                    else:
                        threshold = p.grid_limit_kw * 0.45
                        disch = min(deficit - threshold, max_disch_kw) if deficit > threshold else 0.0
                        bess_kw = disch
                        grid_kw = deficit - disch
                else:
                    disch = min(deficit, max_disch_kw)
                    bess_kw = disch
                    grid_kw = deficit - disch

            if p.bess_kwh > 0:
                if bess_kw < 0:
                    soc += ((-bess_kw) * one_way_eff) / p.bess_kwh
                elif bess_kw > 0:
                    soc -= bess_kw / (one_way_eff * p.bess_kwh)
                soc = max(p.bess_min_soc, min(p.bess_max_soc, soc))

            grid_in = max(0.0, grid_kw)
            grid_out = max(0.0, -grid_kw)
            b_chg = max(0.0, -bess_kw)
            b_disch = max(0.0, bess_kw)

            err = abs((pv_kw + grid_in + b_disch) - (ev_kw + grid_out + b_chg + curtail_kw))
            totals["balance_err_kwh"] += err
            totals["pv_kwh"] += pv_kw
            totals["ev_kwh"] += ev_kw
            totals["grid_import_kwh"] += grid_in
            totals["grid_export_kwh"] += grid_out
            totals["bess_charge_kwh"] += b_chg
            totals["bess_discharge_kwh"] += b_disch
            totals["curtailed_kwh"] += curtail_kw
            totals["energy_cost_usd"] += grid_in * rate
            totals["export_rev_usd"] += grid_out * p.feed_in_tariff
            totals["ev_rev_usd"] += ev_kw * p.ev_retail_rate

            monthly_pv[month_idx] += pv_raw_kw
            monthly_ev[month_idx] += ev_kw
            monthly_grid_in[month_idx] += grid_in
            peak_grid_import_kw = max(peak_grid_import_kw, grid_in)
            peak_ev_kw = max(peak_ev_kw, ev_kw)

            if doy < 7:  # save first week hourly sample for CSV inspection
                hourly_rows.append(
                    {
                        "day": doy + 1,
                        "hour": hour,
                        "ghi_wm2": round(ghi, 1),
                        "pv_kw": round(pv_kw, 2),
                        "ev_kw": round(ev_kw, 2),
                        "bess_kw": round(bess_kw, 2),
                        "soc_pct": round(soc * 100, 1),
                        "grid_kw": round(grid_kw, 2),
                        "tariff": rate,
                    }
                )

    clean_ev_kwh = max(0.0, totals["ev_kwh"] - totals["grid_import_kwh"])
    solar_share_pct = (clean_ev_kwh / max(1.0, totals["ev_kwh"])) * 100.0
    self_use_pct = ((totals["pv_kwh"] - totals["grid_export_kwh"]) / max(1.0, totals["pv_kwh"])) * 100.0
    co2_avoided_t = (clean_ev_kwh * city["grid_co2"]) / 1000.0
    bess_cycles = (totals["bess_discharge_kwh"] / max(1.0, p.bess_kwh * 0.80)) if p.bess_kwh > 0 else 0.0

    # Turnkey CAPEX estimate aligned with the web app BOM structure
    gross_capex = (
        p.pv_kw * 240
        + p.pv_kw * 5.2 * 88  # HDG carport canopy structure + pedestals
        + p.inverter_kw * 135
        + p.bess_kwh * 275
        + p.dc_chargers * 22800
        + p.ac_chargers * 1450
        + 76650  # transformer, switchgear, cabling, EMS, fire wall, ESD interlock, civil & commissioning
    )
    net_capex = gross_capex * (1.0 - p.subsidy_pct)

    # 25-year DCF
    cum = -net_capex
    disc_cum = -net_capex
    payback = p.project_life_years + 1.0
    cash_flows = [-net_capex]
    peak_shaved_kw = max(0.0, peak_ev_kw - peak_grid_import_kw)

    for yr in range(1, p.project_life_years + 1):
        pv_deg = (1 - 0.005) ** (yr - 1)
        ev_scale = min(2.1, (1 + p.ev_growth) ** (yr - 1))
        esc = (1 + p.tariff_escalation) ** (yr - 1)

        ev_rev = totals["ev_rev_usd"] * ev_scale * esc
        ancillary_rev = p.ancillary_monthly_usd * 12 * (1.025 ** (yr - 1))
        rev = (
            ev_rev
            + totals["export_rev_usd"] * pv_deg * (1 + p.tariff_escalation * 0.6) ** (yr - 1)
            + peak_shaved_kw * p.demand_charge_per_kw_month * 12 * esc
            + ancillary_rev
        )
        grid_cost = totals["energy_cost_usd"] * ev_scale * esc
        land_lease = p.monthly_land_lease_usd * 12 * ((1 + p.lease_escalation) ** (yr - 1))
        dealer_share = ev_rev * p.dealer_rev_share_pct
        om = gross_capex * 0.015 * (1.02 ** (yr - 1))
        rep = (p.bess_kwh * 275 * 0.45 if yr == 12 else 0.0) + (p.inverter_kw * 135 * 0.55 if yr == 15 else 0.0)
        ncf = rev - grid_cost - land_lease - dealer_share - om - rep
        cash_flows.append(ncf)
        prev_cum = cum
        cum += ncf
        if prev_cum < 0 <= cum and payback > p.project_life_years:
            payback = (yr - 1) + abs(prev_cum) / max(1.0, ncf)
        disc_cum += ncf / ((1 + p.discount_rate) ** yr)

    # Bisection IRR
    lo, hi = -0.25, 1.5
    for _ in range(60):
        mid = (lo + hi) / 2.0
        npv_mid = sum(cf / ((1 + mid) ** t) for t, cf in enumerate(cash_flows))
        if npv_mid > 0:
            lo = mid
        else:
            hi = mid
    irr_pct = ((lo + hi) / 2.0) * 100.0

    return {
        "params": asdict(p),
        "city_name": city["name"],
        "annual": {
            "pv_mwh": round(totals["pv_kwh"] / 1000.0, 2),
            "ev_mwh": round(totals["ev_kwh"] / 1000.0, 2),
            "grid_import_mwh": round(totals["grid_import_kwh"] / 1000.0, 2),
            "grid_export_mwh": round(totals["grid_export_kwh"] / 1000.0, 2),
            "bess_discharge_mwh": round(totals["bess_discharge_kwh"] / 1000.0, 2),
            "bess_cycles_per_year": round(bess_cycles, 1),
            "solar_share_pct": round(solar_share_pct, 1),
            "self_consumption_pct": round(self_use_pct, 1),
            "peak_ev_kw": round(peak_ev_kw, 1),
            "peak_grid_import_kw": round(peak_grid_import_kw, 1),
            "peak_shaved_kw": round(peak_shaved_kw, 1),
            "co2_avoided_tonnes": round(co2_avoided_t, 2),
            "balance_error_kwh": round(totals["balance_err_kwh"], 6),
        },
        "financial": {
            "gross_capex_usd": round(gross_capex),
            "net_capex_usd": round(net_capex),
            "npv_usd": round(disc_cum),
            "irr_pct": round(irr_pct, 1),
            "simple_payback_years": round(payback, 1),
            "lifetime_net_profit_usd": round(cum),
        },
        "monthly_mwh": [
            {
                "month": m + 1,
                "pv_mwh": round(monthly_pv[m] / 1000.0, 2),
                "ev_mwh": round(monthly_ev[m] / 1000.0, 2),
                "grid_import_mwh": round(monthly_grid_in[m] / 1000.0, 2),
            }
            for m in range(12)
        ],
        "sample_week_hourly": hourly_rows,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="8,760-hour Solar EV Charging Station Simulator")
    parser.add_argument("--city", choices=list(CITY_DB.keys()), default="bengaluru")
    parser.add_argument("--pv-kw", type=float, default=123.2)
    parser.add_argument("--bess-kwh", type=float, default=204.8)
    parser.add_argument("--dc-chargers", type=int, default=2)
    parser.add_argument("--ac-chargers", type=int, default=4)
    parser.add_argument("--strategy", choices=["self-consumption", "tou-peak-shaving", "zero-export"], default="tou-peak-shaving")
    parser.add_argument("--out-dir", type=str, default="engineering/output")
    args = parser.parse_args()

    params = SimParams(
        city=args.city,
        pv_kw=args.pv_kw,
        bess_kwh=args.bess_kwh,
        dc_chargers=args.dc_chargers,
        ac_chargers=args.ac_chargers,
        strategy=args.strategy,
    )
    result = run_annual_simulation(params)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    json_path = out_dir / "annual_simulation_summary.json"
    csv_path = out_dir / "sample_week_hourly.csv"

    with json_path.open("w", encoding="utf-8") as f:
        json.dump(result, f, indent=2)

    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(result["sample_week_hourly"][0].keys()))
        writer.writeheader()
        writer.writerows(result["sample_week_hourly"])

    a = result["annual"]
    fin = result["financial"]
    print("=" * 64)
    print("Kamganiq Energy — 8,760-Hour Co-Located Petrol Pump Simulation")
    print(f"Site: {result['city_name']} (Lease ${params.monthly_land_lease_usd:.0f}/mo + {params.dealer_rev_share_pct*100:.0f}% share)")
    print("=" * 64)
    print(f"PV Array: {params.pv_kw} kWp | BESS: {params.bess_kwh} kWh | Strategy: {params.strategy}")
    print(f"Annual PV Yield:        {a['pv_mwh']:>8.2f} MWh")
    print(f"Annual EV Load:         {a['ev_mwh']:>8.2f} MWh")
    print(f"Grid Import / Export:   {a['grid_import_mwh']:>6.2f} / {a['grid_export_mwh']:.2f} MWh")
    print(f"Solar EV Share:         {a['solar_share_pct']:>7.1f} %")
    print(f"Self-Consumption:       {a['self_consumption_pct']:>7.1f} %")
    print(f"BESS Cycles / Year:     {a['bess_cycles_per_year']:>7.1f}")
    print(f"Peak Grid Shaved:       {a['peak_shaved_kw']:>7.1f} kW")
    print(f"CO2 Avoided:            {a['co2_avoided_tonnes']:>7.2f} tCO2e/yr")
    print(f"Energy Balance Error:   {a['balance_error_kwh']:>9.6f} kWh/yr")
    print("-" * 64)
    print(f"Gross / Net CAPEX:      ${fin['gross_capex_usd']:,} / ${fin['net_capex_usd']:,}")
    print(f"25-Yr NPV / IRR:        ${fin['npv_usd']:,} / {fin['irr_pct']:.1f}%")
    print(f"Simple Payback:         {fin['simple_payback_years']:.1f} years")
    print(f"Outputs written to:     {json_path} and {csv_path}")
    print("=" * 64)


if __name__ == "__main__":
    main()
