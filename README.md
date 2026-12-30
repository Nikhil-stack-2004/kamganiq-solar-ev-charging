# Kamganiq Energy — Petrol Pump Co-Located Solar EV Charging Platform

**Live Investor Demo:** https://nikhil-stack-2004.github.io/kamganiq-solar-ev-charging/

**Kamganiq Energy** transforms existing petrol pump forecourts into **solar-powered EV fast-charging hubs** through a capital-light **15-year land-lease + dealer revenue-share model**—eliminating greenfield land acquisition while maintaining strict **PESO / NFPA 30A / ATEX Zone 2** hazardous-area separation.

This repository is the complete **Investor Data Room + Interactive Web Simulator + Engineering Suite + 8,760-Hour Python Model**.

---

## Key Highlights

- **Investor Pitch & Multi-Site Rollout Room**: Interactive Seed round valuation calculator, 5-year expansion model (5–100 leased petrol pumps), Use of Funds breakdown, Dealer Win-Win partnership summary, and 18-month execution roadmap.
- **Live Operations Simulator**: Animated real-time SVG power-flow diagram (`PV ↔ Hybrid PCS ↔ BESS ↔ Grid ↔ EV Bays`), playback controls, 4 weather scenarios, 4 EMS dispatch strategies (*Self-Consumption*, *TOU Peak Shaving*, *Fast-Charge Priority*, *Zero-Export*), and 6 interactive EV charger bays (`2 × 60 kW DC CCS2` + `4 × 11 kW AC Type 2`).
- **PV, BESS & EV Sizing Calculator**: Parametric design across 5 global cities + Custom site, canopy area checks, cold-weather string `Voc` validation, transformer/breaker/cable sizing, and 12-month solar vs. EV balance.
- **Co-Located Lease Financial & ROI Engine**: 25-year DCF model incorporating **Petrol Pump Land Lease (`$/mo`)**, **Dealer Revenue Share (`%`)**, **Ancillary C-Store/Ad Revenue (`$/mo`)**, subsidy/ITC, year-12 BESS refresh, year-15 inverter refresh, NPV, IRR, LCOE, EBITDA margin, and CO₂ impact.
- **Forecourt SLD & Safety Layout Blueprints**: Clickable Single-Line Diagram with IEC/IEEE/NFPA standards inspector + **Top-Down Petrol Pump Co-Location Layout SVG** showing fuel dispensers, underground tanks, **≥7.5 m Zone 2 buffer**, **2-hr fire-rated barrier wall**, dual-loop **ESD shutoff**, and Kamganiq leased solar EV canopy.
- **Dynamic Bill of Materials (BOM)**: Live-scaled itemized BOM including the **Petrol Pump Co-Location Safety Package** (`PET-001` fire wall, `PET-002` ESD interlock & Zone 2 signage) with search, filters, and CSV export.
- **Standalone 8,760-Hour Python Simulator** (`engineering/solar_ev_sim.py`): Pure Python full-year hourly simulation verified with unit tests (`0.000000 kWh/yr` energy-balance error).

---

## Quick Start

### Run the Web Platform
```bash
npm install
npm run dev
```
Open `http://localhost:5173`.

### Run Production Build & Typecheck
```bash
npm run build
```

### Run the 8,760-Hour Python Simulation & Tests
```bash
python engineering/test_sim.py
python engineering/solar_ev_sim.py
```

---

## Documentation
- [INVESTOR_PITCH_DECK.md](docs/INVESTOR_PITCH_DECK.md) — 12-slide investor pitch deck tailored for **Kamganiq Energy**.
- [PROJECT_REPORT.md](docs/PROJECT_REPORT.md) — Detailed technical sizing, electrical protection & compliance report.
- [COMMISSIONING_CHECKLIST.md](docs/COMMISSIONING_CHECKLIST.md) — Site Acceptance Test (SAT) & commissioning protocol.
- [PRESENTATION_OUTLINE.md](docs/PRESENTATION_OUTLINE.md) — Technical presentation deck outline.

> **Disclaimer:** Conceptual engineering, safety zoning, and financial modeling tool. Final construction drawings, structural wind/seismic loads, and petrol-pump hazardous area clearances must be approved by a licensed Professional Engineer (PE) and local petroleum/fire authorities (e.g., PESO / AHJ).
