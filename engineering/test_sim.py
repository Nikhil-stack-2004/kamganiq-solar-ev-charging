#!/usr/bin/env python3
"""Unit tests verifying physics conservation, bounds, and economics."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from solar_ev_sim import SimParams, run_annual_simulation  # noqa: E402


class TestSolarEvSimulation(unittest.TestCase):
    def test_energy_conservation_all_strategies(self):
        for strategy in ("self-consumption", "tou-peak-shaving", "zero-export"):
            res = run_annual_simulation(SimParams(strategy=strategy))
            self.assertLess(
                res["annual"]["balance_error_kwh"],
                1e-3,
                f"Energy balance error too large for {strategy}",
            )

    def test_zero_export_prevents_grid_backfeed(self):
        res = run_annual_simulation(SimParams(pv_kw=220.0, inverter_kw=200.0, strategy="zero-export"))
        self.assertEqual(res["annual"]["grid_export_mwh"], 0.0)

    def test_positive_solar_yield_and_reasonable_co2(self):
        res = run_annual_simulation(SimParams(city="phoenix", pv_kw=120.0))
        self.assertGreater(res["annual"]["pv_mwh"], 150.0)
        self.assertGreater(res["annual"]["co2_avoided_tonnes"], 30.0)

    def test_higher_pv_increases_solar_share(self):
        small = run_annual_simulation(SimParams(pv_kw=40.0, inverter_kw=40.0))
        large = run_annual_simulation(SimParams(pv_kw=160.0, inverter_kw=150.0))
        self.assertGreater(large["annual"]["solar_share_pct"], small["annual"]["solar_share_pct"])

    def test_financial_metrics_sanity(self):
        res = run_annual_simulation(SimParams())
        fin = res["financial"]
        self.assertGreater(fin["gross_capex_usd"], fin["net_capex_usd"])
        self.assertGreater(fin["irr_pct"], 0.0)
        self.assertLess(fin["simple_payback_years"], 25.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
