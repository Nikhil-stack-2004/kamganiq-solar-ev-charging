# Site Acceptance Test (SAT) & Commissioning Checklist

## Phase 1: Mechanical & Civil Verification
- [ ] Carport canopy structural bolts torqued per EN 1090 / structural drawing; wind-bracing verified
- [ ] Rainwater drainage gutters clear; watertight neoprene gaskets intact over parking bays
- [ ] Crash bollards, wheel stops, bay lane markings, and ADA signage installed
- [ ] BESS cabinet pad level, ventilated, with required NFPA 855 fire clearance

## Phase 2: Pre-Energization Electrical Testing (IEC 62446)
- [ ] Verify PV string polarity and open-circuit voltage (Voc) within ±2% of design sheet
- [ ] Measure PV string short-circuit current (Isc) under stable irradiance
- [ ] Perform Insulation Resistance (IR) test at 1000 V DC (>100 MΩ required on strings & feeders)
- [ ] Measure earth pit grid resistance (<1.0 Ω) and continuity of equipotential bonding strips
- [ ] Confirm torque marks on all busbar, MCCB, ACB, and combiner box terminations

## Phase 3: Protection & Safety Verification
- [ ] Test Type B 30 mA RCD/RCBO trip current & trip time on every EV feeder
- [ ] Verify integrated 6 mA DC residual current monitoring on AC Level 2 chargers
- [ ] Actuate mushroom-head Emergency Power Off (EPO) switch; verify immediate shunt-trip isolation
- [ ] Test IEEE 1547 anti-islanding disconnection (<2.0 s upon grid loss simulation)
- [ ] Verify smoke/CO/H2 gas detector triggers BESS aerosol fire interlock alarm

## Phase 4: Power Conversion, BESS & EV Load Testing
- [ ] Energize transformer & LT panel; verify phase sequence (RYB) and 415 V ±5% balance
- [ ] Commission hybrid inverter MPPT channels and confirm zero-export/grid-limit clamp
- [ ] Execute BESS charge/discharge cycle test at 0.5C; confirm HVAC/BMS cell ΔT < 5°C
- [ ] Load test DC Fast Chargers (CCS2) and AC Level 2 bays (Type 2) with EV emulator or test vehicle
- [ ] Validate OCPP 2.0.1 backend telemetry, RFID auth, dynamic load management, and 4G failover

## Phase 5: Thermal Imaging & Handover
- [ ] Infrared thermography scan at ≥70% sustained station load (no anomalies >15°C above ambient)
- [ ] Hand over as-built SLD, relay protection schedule, O&M manual, and equipment warranty pack
- [ ] Complete operator safety & emergency-response training sign-off
