# Commercial Solar EV Charging Station — Engineering Project Report

## 1. Executive Summary
This report presents the complete technical, electrical, control, financial, and safety design of **HelioCharge Commercial Plaza — Bay 01**, a grid-tied commercial solar carport EV charging station integrating photovoltaic generation, Lithium Iron Phosphate (LFP) battery energy storage, bidirectional utility interconnection, and an automated Energy Management System (EMS).

### Headline Baseline Design
- **Charging Infrastructure**: 2 × 60 kW DC Fast Chargers (CCS2 dual-gun) + 4 × 11 kW AC Level 2 Pedestal Chargers (Type 2) — **164 kW connected load**, **124.6 kW diversified peak** (DF = 0.76).
- **Solar PV Canopy**: Bifacial N-type TOPCon 550 Wp modules mounted at 14° tilt over 6 parking bays (~123 kWp typical baseline).
- **Hybrid Power Conversion**: 100 kW AC bidirectional 3-phase 415 V PCS/inverter (DC/AC ≈ 1.23) with 4× independent MPPT channels.
- **Battery Energy Storage (BESS)**: 204.8 kWh nominal LFP (4 × 51.2 kWh racks, 85% DoD, 92% round-trip efficiency, NFPA 855 fire suppression).
- **Grid Interface**: 11 kV / 415 V Dyn11 dry-type transformer, Class 0.2S bidirectional net meter, anti-islanding protection.

---

## 2. Problem Statement & Objectives
Conventional grid-only EV fast-charging plazas impose steep utility demand charges, worsen evening peak loads, and inherit the carbon intensity of fossil-heavy utility mixes.

**Primary Objectives:**
1. Offset a majority of annual EV charging energy with on-site carport solar generation.
2. Buffer high-power DC fast-charger bursts and time-shift solar surplus using LFP battery storage.
3. Reduce peak grid import demand charges through Time-of-Use (TOU) peak shaving.
4. Provide full IEC/IEEE/NEC electrical protection, fire safety, and OCPP 2.0.1 smart load management.
5. Demonstrate commercial bankability over a 25-year asset life via DCF/NPV/IRR/LCOE modeling.

---

## 3. System Architecture
An **AC-coupled hybrid architecture** is selected for commercial maintainability, modular expansion, and standardized protection switchgear:
- **DC Solar Side**: Canopy strings → String Combiner Boxes (15 A gPV fuses, Type II DC SPD) → Hybrid Inverter MPPT inputs.
- **Main 415 V AC Busbar**: Connects Hybrid Inverter, BESS PCS, Utility Grid Incomer (via bidirectional TOD meter), DC Fast Charger feeders, and AC Level 2 Charger feeders.
- **Control & Communications**: Local Edge EMS PLC communicates with inverter, BESS BMS, revenue meter, and chargers over Modbus TCP and OCPP 2.0.1 with 4G LTE failover.

---

## 4. Detailed Sizing Methodology

### 4.1 EV Energy & Diversified Load
- Daily DC load: `2 bays × 6 sessions × 28 kWh = 336 kWh/day`
- Daily AC load: `4 bays × 4 sessions × 16 kWh = 256 kWh/day` (Total baseline: **592 kWh/day** ≈ **216.1 MWh/yr**)
- Diversified peak: `P_peak_div = P_connected × DF` (commercial 6-bay DF ≈ 0.76 per IEC 60364 guidance → **124.6 kW**).

### 4.2 Solar PV Canopy Array
```text
P_pv (kWp) = (E_ev_daily × Target_Offset%) / (PSH_eff × PR)
```
- **Performance Ratio (PR = 0.79)** accounts for soiling, wiring losses, inverter efficiency (98.4%), mismatch, and ambient thermal derating.
- **NOCT Cell Temperature**: `T_cell = T_amb + ((45 - 20) / 800) × G_poa`.
- **Cold-Weather String Voltage Check**: `V_oc_cold = N_series × V_oc × [1 + 0.0028 × (25 - T_min)] < 1000 V DC`.

### 4.3 Battery Energy Storage (BESS)
- **Usable Capacity**: `E_usable = min(0.65 × E_daily, P_div × t_autonomy × 0.48)`.
- **Nominal Capacity**: `E_nom = E_usable / DoD` (LFP rated for 6,000+ cycles at 85% DoD).
- **C-Rate Limit**: `P_bess_max = E_nom × C_rate` (0.6C typical for thermal longevity).

### 4.4 Electrical Protection, Transformer & Cabling
- **Transformer Rating**: `S_tx (kVA) = (P_grid_design × 1.15) / PF`, rounded up to the next standard IEC rating (e.g., 200 / 250 / 315 kVA).
- **Full-Load LT Current (415 V 3-Ph)**: `I_fl = S_tx / (√3 × 415 V)`.
- **Main Incoming Breaker**: Next standard ACB/MCCB ≥ `1.15 × I_fl`, 50 kA breaking capacity.
- **EV Feeder Protection**:
  - DC Fast Chargers: Dedicated MCCB + 30 mA RCD Type B + Insulation Monitoring Device (IMD).
  - AC Level 2 Chargers: Dedicated RCBO Type B (30 mA AC / 6 mA DC fault protection built-in).
- **Voltage Drop Criterion**: Total feeder drop kept below 2.0% at full diversified load.

---

## 5. Energy Management System (EMS) Dispatch Strategies
1. **Self-Consumption First**: Direct PV feeds EVs; surplus charges BESS before grid export; BESS discharges whenever EV load exceeds PV.
2. **TOU Peak Shaving**: Pre-charges BESS from low-cost off-peak grid power (target SoC 72%) and aggressively discharges during peak tariff hours (09:00–12:00 & 17:00–22:00).
3. **Fast-Charge Priority**: Maintains a minimum 40% BESS reserve floor to guarantee uninterrupted full-power DC fast-charging bursts.
4. **Zero-Export Mode**: Prevents utility backfeed when interconnection agreements forbid export; curtails excess PV via inverter power-limiting setpoint once BESS reaches max SoC.

---

## 6. Standards & Safety Compliance Matrix

| Domain | Applicable Standard | Key Requirement |
| --- | --- | --- |
| EV Supply Equipment | IEC 61851-1 / -23 | Conductive charging safety, DC control pilot |
| EV Electrical Install | IEC 60364-7-722 / NEC 625 | Dedicated circuits, Type B RCD, ventilation |
| Solar PV Modules | IEC 61215 / IEC 61730 / NEC 690 | Mechanical durability, rapid shutdown, DC fusing |
| Energy Storage Safety | UL 9540A / IEC 62619 / NFPA 855 | Thermal runaway containment & fire suppression |
| Grid Interconnection | IEEE 1547 / IEC 62109 | Anti-islanding (<2 s), voltage/freq ride-through |
| Lightning & Earthing | IEC 62305 / IEEE 80 | Surge arrestors (SPD Type I+II), R_earth < 1.0 Ω |
| Smart Charging Comms | OCPP 2.0.1 / ISO 15118 | Telemetry, security, Plug & Charge, DLM |
| PV Commissioning | IEC 62446 | String Voc/Isc, IR test, thermography |

---

## 7. Risk Matrix & Mitigation
| Risk | Severity | Mitigation |
| --- | --- | --- |
| BESS thermal runaway | High | LFP chemistry, active HVAC, gas detection, NFPA 855 aerosol suppression, emergency interlock |
| DC shock / ground fault | High | Type B RCD (30 mA), IMD, equipotential bonding, lockable DC isolators, mushroom EPO switch |
| Grid outage / islanding | Medium | IEEE 1547 anti-islanding relay (<2 s disconnect), optional islanded backup ATS |
| High summer cell derating | Medium | Bifacial N-type TOPCon (-0.34%/°C vs -0.40% PERC), ventilated carport gap |
| Transformer overload | Medium | EMS Dynamic Load Management (DLM) caps charger output within grid import limit |

---

## 8. Future Scope
- **Vehicle-to-Grid (V2G / V2H)**: Bidirectional CCS2 / ISO 15118-20 integration for grid frequency services.
- **ML Forecasting**: Day-ahead LSTM/XGBoost predictions of solar irradiance and EV arrival patterns for optimal Model Predictive Control (MPC).
- **Automated Dynamic Pricing**: Real-time retail tariffs tied to live solar surplus percentage to incentivize daytime EV charging.
