import React, { useRef, useState } from 'react';
import { Download, Info, Layers, MapPin } from 'lucide-react';
import type { SizingResult, StationConfig } from '../types/station';
import { downloadTextFile } from '../utils/format';

interface SchematicsViewProps {
  config: StationConfig;
  sizing: SizingResult;
}

interface SldNodeInfo {
  id: string;
  title: string;
  category: string;
  rating: string;
  protection: string;
  standard: string;
  description: string;
}

export const SchematicsView: React.FC<SchematicsViewProps> = ({ config, sizing }) => {
  const sldRef = useRef<SVGSVGElement>(null);
  const layoutRef = useRef<SVGSVGElement>(null);
  const [selectedId, setSelectedId] = useState<string>('inverter');
  const [showComms, setShowComms] = useState(true);
  const [showEarthing, setShowEarthing] = useState(true);

  const nodes: Record<string, SldNodeInfo> = {
    pv: {
      id: 'pv',
      title: 'Solar PV Canopy Array',
      category: 'DC Generation',
      rating: `${sizing.actualPvKw} kWp (${sizing.stringCount} strings × ${sizing.panelsPerString} × ${config.panelWattageWp} Wp)`,
      protection: '15 A gPV string fuses, Type II DC SPD (1000 V), load-break DC isolator',
      standard: 'IEC 61215 / IEC 61730 / NEC 690',
      description: `Bifacial N-type TOPCon array mounted at ${config.tiltDeg}° tilt over parking bays. String Vmp = ${sizing.stringVmpV} V; cold-weather Voc = ${sizing.stringVocColdV} V.`,
    },
    scb: {
      id: 'scb',
      title: 'DC String Combiner Box',
      category: 'DC Protection',
      rating: `1000 V DC IP65 · ${Math.max(1, Math.ceil(sizing.stringCount / 4))} Enclosure(s)`,
      protection: 'Fuse holders, surge arrester (Imax 40 kA), shunt monitoring',
      standard: 'IEC 61439-2 / IEC 61643-31',
      description: 'Aggregates PV canopy strings, isolates individual arrays for maintenance, and guards inverter MPPT inputs from lightning-induced transients.',
    },
    inverter: {
      id: 'inverter',
      title: 'Bidirectional Hybrid Inverter / PCS',
      category: 'Power Conversion',
      rating: `${sizing.inverterRatingKw} kW AC (${sizing.inverterCount} unit(s), DC/AC ${sizing.dcAcRatio})`,
      protection: 'Anti-islanding (RoCoF/OV/UV), DC RCMU, internal AC/DC breakers',
      standard: 'IEC 62109 / IEEE 1547',
      description: 'Converts PV DC to synchronized 415 V 3-phase AC, manages MPPT tracking, and coordinates reactive power / voltage support with the utility grid.',
    },
    bess: {
      id: 'bess',
      title: `${config.bessChemistry} Battery Energy Storage (BESS)`,
      category: 'Energy Storage',
      rating: `${sizing.bessNominalKwh} kWh nominal / ${sizing.bessUsableKwh} kWh usable · ${sizing.bessMaxPowerKw} kW`,
      protection: 'BMS cell balancing, DC MCCB, NFPA 855 aerosol fire suppression',
      standard: 'UL 9540A / IEC 62619 / NEC 706',
      description: 'Time-shifts midday solar surplus to evening peak EV demand, shaves utility peak demand charges, and buffers DC fast-charger bursts.',
    },
    panel: {
      id: 'panel',
      title: 'Main LT Distribution Switchboard',
      category: 'AC Switchgear',
      rating: `415 V 3Ph+N+PE · ${sizing.mainBreakerA} A ACB/MCCB · 50 kA busbar`,
      protection: 'Type I+II AC SPD, digital power analyzer, central EPO shunt-trip',
      standard: 'IEC 61439-1 / IEC 60364-7-722',
      description: 'Central AC busbar tying solar PCS, BESS PCS, utility grid incomer, and dedicated EV charger feeders with full selective coordination.',
    },
    grid: {
      id: 'grid',
      title: 'Utility Grid & Step-Down Transformer',
      category: 'Grid Interconnection',
      rating: `${sizing.transformerRatingKva} kVA · 11 kV / 415 V Dyn11`,
      protection: 'HT RMU/VCB, Class 0.2S bidirectional net meter, anti-islanding relay',
      standard: 'IEC 60076-11 / IEEE 1547',
      description: 'Provides utility import/export up to site grid limit and meets voltage/frequency ride-through requirements.',
    },
    dc_ev: {
      id: 'dc_ev',
      title: 'DC Fast Chargers (CCS2)',
      category: 'EV Load',
      rating: `${config.dcChargers} × ${config.dcChargerPowerKw} kW (${config.dcChargers * config.dcChargerPowerKw} kW total)`,
      protection: `${sizing.dcFeederBreakerA} A MCCB + 30 mA RCD Type B + IMD`,
      standard: 'IEC 61851-23 / ISO 15118',
      description: 'High-power 200–1000 V DC chargers with dynamic power sharing, liquid/air cooled CCS2 guns, RFID/POS terminal, and OCPP 2.0.1 telemetry.',
    },
    ac_ev: {
      id: 'ac_ev',
      title: 'AC Level 2 Pedestal Chargers',
      category: 'EV Load',
      rating: `${config.acChargers} × ${config.acChargerPowerKw} kW (${config.acChargers * config.acChargerPowerKw} kW total)`,
      protection: `${sizing.acFeederBreakerA} A RCBO Type B (30 mA AC / 6 mA DC)`,
      standard: 'IEC 61851-1 / IEC 62196 Type 2',
      description: 'Destination & commuter bays ideal for direct daytime solar absorption and eco-mode load throttling.',
    },
  };

  const activeInfo = nodes[selectedId] ?? nodes.inverter;

  const exportSvg = (ref: React.RefObject<SVGSVGElement | null>, filename: string) => {
    if (!ref.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(ref.current);
    downloadTextFile(filename, `<?xml version="1.0" encoding="UTF-8"?>\n${source}`, 'image/svg+xml');
  };

  const blockClass = (id: string) =>
    `cursor-pointer transition ${selectedId === id ? 'stroke-amber-600' : 'hover:stroke-slate-500'}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Single-Line Diagram (SLD) & Site Canopy Layout
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any electrical block in the SLD to inspect ratings, protection, and IEC/IEEE standards. Export print-ready SVG files.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowComms(!showComms)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              showComms
                ? 'border-purple-300 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
            }`}
          >
            <Layers className="h-3.5 w-3.5" /> Comms / OCPP
          </button>
          <button
            onClick={() => setShowEarthing(!showEarthing)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              showEarthing
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
            }`}
          >
            <Layers className="h-3.5 w-3.5" /> Earthing & SPD
          </button>
          <button
            onClick={() => exportSvg(sldRef, 'solar-ev-sld.svg')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-amber-600"
          >
            <Download className="h-3.5 w-3.5" /> Export SLD SVG
          </button>
        </div>
      </div>

      {/* SLD + INSPECTOR */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-8">
          <svg
            ref={sldRef}
            viewBox="0 0 880 410"
            className="h-auto min-w-[680px] w-full select-none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect width="880" height="410" fill="#FFFFFF" rx="8" />
            <rect x="8" y="8" width="864" height="394" fill="none" stroke="#CBD5E1" strokeWidth="1" rx="6" />
            <text x="22" y="28" fontSize="11" fontWeight="700" fill="#0F172A">
              ELECTRICAL SINGLE-LINE DIAGRAM — {config.stationName.toUpperCase()}
            </text>
            <text x="858" y="28" textAnchor="end" fontSize="10" fill="#64748B">
              415 V AC 3-Ph+N+PE · 50 Hz · IEC 60364-7-722
            </text>

            {/* DC Bus Lines (Amber) */}
            <line x1="150" y1="100" x2="210" y2="100" stroke="#D97706" strokeWidth="3" />
            <line x1="335" y1="100" x2="395" y2="100" stroke="#D97706" strokeWidth="3" />
            <text x="180" y="92" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#B45309">DC</text>
            <text x="365" y="92" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#B45309">MPPT</text>

            {/* Inverter -> Main LT Busbar */}
            <line x1="460" y1="138" x2="460" y2="205" stroke="#0F172A" strokeWidth="3" />
            <circle cx="460" cy="172" r="7" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.5" />
            <text x="475" y="175" fontSize="8.5" fill="#475569">ACB/MCCB</text>

            {/* Utility Grid -> Main LT Busbar */}
            <line x1="190" y1="205" x2="255" y2="205" stroke="#2563EB" strokeWidth="3" />
            <rect x="206" y="196" width="32" height="18" rx="3" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.2" />
            <text x="222" y="208" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#1D4ED8">kWh</text>

            {/* MAIN 415V AC BUSBAR */}
            <line x1="255" y1="205" x2="735" y2="205" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
            <rect x="405" y="213" width="160" height="16" rx="4" fill="#F1F5F9" />
            <text x="485" y="224" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0F172A">
              MAIN LT BUSBAR · {sizing.mainBreakerA} A · 50 kA
            </text>

            {/* BESS Branch */}
            <line x1="335" y1="205" x2="335" y2="270" stroke="#0D9488" strokeWidth="3" />
            {/* DC EV Branch */}
            <line x1="560" y1="205" x2="560" y2="270" stroke="#4F46E5" strokeWidth="3" />
            {/* AC EV Branch */}
            <line x1="705" y1="205" x2="705" y2="270" stroke="#059669" strokeWidth="3" />

            {/* Optional Comms / OCPP Overlay */}
            {showComms && (
              <g>
                <path
                  d="M 460 62 L 660 62 L 660 112"
                  fill="none"
                  stroke="#9333EA"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <path
                  d="M 730 140 L 795 140 L 795 315 L 775 315"
                  fill="none"
                  stroke="#9333EA"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <path
                  d="M 560 355 L 560 375 L 335 375 L 335 355"
                  fill="none"
                  stroke="#9333EA"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <rect x="615" y="96" width="132" height="54" rx="8" fill="#FAF5FF" stroke="#9333EA" strokeWidth="1.5" />
                <text x="681" y="116" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#6B21A8">
                  EMS / OCPP 2.0.1
                </text>
                <text x="681" y="130" textAnchor="middle" fontSize="8" fill="#7E22CE">
                  Modbus TCP · 4G LTE
                </text>
                <text x="681" y="142" textAnchor="middle" fontSize="8" fill="#7E22CE">
                  Dynamic Load Mgmt
                </text>
              </g>
            )}

            {/* Optional Earthing Symbol */}
            {showEarthing && (
              <g transform="translate(80, 315)">
                <line x1="0" y1="0" x2="0" y2="26" stroke="#15803D" strokeWidth="2" />
                <line x1="-16" y1="26" x2="16" y2="26" stroke="#15803D" strokeWidth="2" />
                <line x1="-10" y1="32" x2="10" y2="32" stroke="#15803D" strokeWidth="2" />
                <line x1="-5" y1="38" x2="5" y2="38" stroke="#15803D" strokeWidth="2" />
                <text x="24" y="28" fontSize="8.5" fontWeight="700" fill="#166534">
                  {sizing.earthingPits}× Earth Pits
                </text>
                <text x="24" y="40" fontSize="8" fill="#15803D">
                  R &lt; 1.0 Ω · ESE LA
                </text>
              </g>
            )}

            {/* === CLICKABLE BLOCKS === */}
            {/* PV Array */}
            <g onClick={() => setSelectedId('pv')} className={blockClass('pv')}>
              <rect x="24" y="62" width="126" height="76" rx="8" fill="#FFFBEB" stroke={selectedId === 'pv' ? '#D97706' : '#F59E0B'} strokeWidth={selectedId === 'pv' ? 2.5 : 1.6} />
              <text x="87" y="84" textAnchor="middle" fontSize="10" fontWeight="700" fill="#92400E">PV CANOPY ARRAY</text>
              <text x="87" y="102" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">{sizing.actualPvKw} kWp</text>
              <text x="87" y="117" textAnchor="middle" fontSize="8.5" fill="#64748B">{sizing.stringCount}S × {sizing.panelsPerString}P</text>
              <text x="87" y="130" textAnchor="middle" fontSize="8" fill="#B45309">{config.panelWattageWp} Wp TOPCon</text>
            </g>

            {/* DC Combiner */}
            <g onClick={() => setSelectedId('scb')} className={blockClass('scb')}>
              <rect x="210" y="66" width="125" height="68" rx="8" fill="#FEF3C7" stroke={selectedId === 'scb' ? '#D97706' : '#F59E0B'} strokeWidth={selectedId === 'scb' ? 2.5 : 1.5} />
              <text x="272" y="88" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400E">DC COMBINER (SCB)</text>
              <text x="272" y="105" textAnchor="middle" fontSize="8.5" fill="#0F172A">15A gPV Fuse + SPD</text>
              <text x="272" y="119" textAnchor="middle" fontSize="8" fill="#64748B">1000 V DC · IP65</text>
            </g>

            {/* Hybrid Inverter */}
            <g onClick={() => setSelectedId('inverter')} className={blockClass('inverter')}>
              <rect x="395" y="62" width="130" height="76" rx="8" fill="#F0F9FF" stroke={selectedId === 'inverter' ? '#D97706' : '#0284C7'} strokeWidth={selectedId === 'inverter' ? 2.5 : 1.8} />
              <text x="460" y="83" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#075985">HYBRID INVERTER</text>
              <text x="460" y="101" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">{sizing.inverterRatingKw} kW AC</text>
              <text x="460" y="116" textAnchor="middle" fontSize="8.5" fill="#64748B">{sizing.inverterCount}× Unit · DC/AC {sizing.dcAcRatio}</text>
              <text x="460" y="129" textAnchor="middle" fontSize="8" fill="#0369A1">IEEE 1547 · 98.4% eff.</text>
            </g>

            {/* Utility Grid + Tx */}
            <g onClick={() => setSelectedId('grid')} className={blockClass('grid')}>
              <rect x="24" y="168" width="166" height="76" rx="8" fill="#EFF6FF" stroke={selectedId === 'grid' ? '#D97706' : '#2563EB'} strokeWidth={selectedId === 'grid' ? 2.5 : 1.6} />
              <text x="107" y="190" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1E40AF">11 kV GRID & TRANSFORMER</text>
              <text x="107" y="208" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">{sizing.transformerRatingKva} kVA</text>
              <text x="107" y="222" textAnchor="middle" fontSize="8.5" fill="#64748B">11 kV / 415 V Dyn11</text>
              <text x="107" y="235" textAnchor="middle" fontSize="8" fill="#1D4ED8">Limit: {config.gridLimitKw} kW</text>
            </g>

            {/* Main Panel hitbox indicator */}
            <g onClick={() => setSelectedId('panel')} className={blockClass('panel')}>
              <rect x="255" y="197" width="480" height="16" fill="transparent" />
            </g>

            {/* BESS */}
            <g onClick={() => setSelectedId('bess')} className={blockClass('bess')}>
              <rect x="260" y="270" width="150" height="84" rx="8" fill="#F0FDFA" stroke={selectedId === 'bess' ? '#D97706' : '#0D9488'} strokeWidth={selectedId === 'bess' ? 2.5 : 1.8} />
              <text x="335" y="292" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#115E59">BESS ({config.bessChemistry})</text>
              <text x="335" y="311" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">{sizing.bessNominalKwh} kWh</text>
              <text x="335" y="326" textAnchor="middle" fontSize="8.5" fill="#64748B">{sizing.bessRackCount} racks · {sizing.bessMaxPowerKw} kW PCS</text>
              <text x="335" y="340" textAnchor="middle" fontSize="8" fill="#0F766E">BMS + NFPA 855 Fire Kit</text>
            </g>

            {/* DC Fast Chargers */}
            <g onClick={() => setSelectedId('dc_ev')} className={blockClass('dc_ev')}>
              <rect x="485" y="270" width="150" height="84" rx="8" fill="#EEF2FF" stroke={selectedId === 'dc_ev' ? '#D97706' : '#4F46E5'} strokeWidth={selectedId === 'dc_ev' ? 2.5 : 1.8} />
              <text x="560" y="292" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#3730A3">DC FAST CHARGERS</text>
              <text x="560" y="311" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">{config.dcChargers} × {config.dcChargerPowerKw} kW</text>
              <text x="560" y="326" textAnchor="middle" fontSize="8.5" fill="#64748B">CCS2 · {sizing.dcFeederBreakerA} A MCCB</text>
              <text x="560" y="340" textAnchor="middle" fontSize="8" fill="#4338CA">RCD Type B + IMD</text>
            </g>

            {/* AC Level 2 Chargers */}
            <g onClick={() => setSelectedId('ac_ev')} className={blockClass('ac_ev')}>
              <rect x="650" y="270" width="150" height="84" rx="8" fill="#ECFDF5" stroke={selectedId === 'ac_ev' ? '#D97706' : '#059669'} strokeWidth={selectedId === 'ac_ev' ? 2.5 : 1.8} />
              <text x="725" y="292" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#065F46">AC LEVEL 2 BAYS</text>
              <text x="725" y="311" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">{config.acChargers} × {config.acChargerPowerKw} kW</text>
              <text x="725" y="326" textAnchor="middle" fontSize="8.5" fill="#64748B">Type 2 · {sizing.acFeederBreakerA} A RCBO</text>
              <text x="725" y="340" textAnchor="middle" fontSize="8" fill="#047857">6 mA DC Fault Built-in</text>
            </g>
          </svg>
        </div>

        {/* Component Spec Inspector */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 xl:col-span-4">
          <div className="mb-3 flex items-center gap-2">
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
              <Info className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {activeInfo.category}
              </p>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{activeInfo.title}</h3>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {activeInfo.description}
          </p>

          <dl className="mt-4 divide-y divide-slate-100 text-xs dark:divide-slate-800">
            <div className="py-2.5">
              <dt className="font-medium text-slate-400">Design Rating</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                {activeInfo.rating}
              </dd>
            </div>
            <div className="py-2.5">
              <dt className="font-medium text-slate-400">Protection & Safety</dt>
              <dd className="mt-0.5 text-slate-700 dark:text-slate-200">{activeInfo.protection}</dd>
            </div>
            <div className="py-2.5">
              <dt className="font-medium text-slate-400">Compliance Standard</dt>
              <dd className="mt-0.5 inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                {activeInfo.standard}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {Object.values(nodes).map((n) => (
              <button
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                className={`rounded-md px-2 py-1 text-[10px] font-medium transition ${
                  selectedId === n.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {n.id.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top-Down Co-Located Petrol Pump + Kamganiq Solar EV Layout Blueprint */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-emerald-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Kamganiq Co-Located Petrol Pump & Solar EV Forecourt Layout (NFPA 30A / PESO Zone 2)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Existing Fuel Dispensers + ≥7.5 m Hazardous Zone Buffer + 2-Hr Fire Partition Wall + Leased Kamganiq Solar EV Canopy ({sizing.canopyAreaM2} m²)
              </p>
            </div>
          </div>
          <button
            onClick={() => exportSvg(layoutRef, 'kamganiq-forecourt-layout.svg')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export Forecourt SVG
          </button>
        </div>

        <svg ref={layoutRef} viewBox="0 0 920 310" className="h-auto w-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="920" height="310" fill="#F8FAFC" rx="10" stroke="#CBD5E1" />

          {/* Existing Petrol Pump Zone (Left) */}
          <rect x="20" y="24" width="230" height="178" rx="8" fill="#FEF2F2" stroke="#EF4444" strokeWidth="1.8" />
          <text x="135" y="42" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#B91C1C">
            EXISTING PETROL PUMP FORECOURT
          </text>
          {/* Fuel dispenser islands */}
          <rect x="42" y="58" width="80" height="36" rx="5" fill="#DC2626" />
          <text x="82" y="80" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF">PETROL / DSL</text>
          <rect x="144" y="58" width="80" height="36" rx="5" fill="#DC2626" />
          <text x="184" y="80" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF">DISPENSERS</text>
          {/* Underground tank farm */}
          <rect x="42" y="110" width="182" height="38" rx="5" fill="#FEE2E2" stroke="#DC2626" strokeDasharray="4 3" />
          <text x="133" y="133" textAnchor="middle" fontSize="8" fontWeight="700" fill="#991B1B">
            UNDERGROUND FUEL TANKS & VENT (ZONE 1)
          </text>
          {/* Shared C-Store */}
          <rect x="42" y="160" width="182" height="30" rx="4" fill="#334155" />
          <text x="133" y="179" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#F8FAFC">
            C-STORE · WASHROOMS · CAFE (SYNERGY)
          </text>

          {/* Hazardous Separation Buffer + 2-Hr Fire Wall */}
          <rect x="256" y="24" width="64" height="178" fill="#FEF3C7" stroke="#F59E0B" strokeDasharray="5 4" />
          <line x1="288" y1="24" x2="288" y2="202" stroke="#991B1B" strokeWidth="5" />
          <text x="288" y="113" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#7F1D1D" transform="rotate(-90 288 113)">
            ≥7.5 m ZONE 2 BUFFER · 2-HR FIRE WALL
          </text>

          {/* Driveway */}
          <rect x="20" y="218" width="880" height="72" fill="#E2E8F0" rx="6" />
          <line x1="35" y1="254" x2="885" y2="254" stroke="#94A3B8" strokeWidth="2" strokeDasharray="16 12" />
          <text x="58" y="246" fontSize="10" fontWeight="700" fill="#475569">HIGHWAY ENTRY →</text>
          <text x="805" y="246" fontSize="10" fontWeight="700" fill="#475569">EXIT →</text>
          <text x="460" y="280" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#475569">
            Dual-Loop Emergency Shutdown (EPO) Linked Between Petrol Dispensers & Kamganiq EV Chargers
          </text>

          {/* Kamganiq Leased Solar EV Canopy (Right) */}
          <rect x="330" y="24" width="445" height="178" rx="8" fill="#ECFDF5" fillOpacity="0.65" stroke="#059669" strokeWidth="2" strokeDasharray="6 4" />
          <text x="552" y="42" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#065F46">
            KAMGANIQ LEASED SOLAR EV HUB ({sizing.actualPvKw} kWp TOPCon · {config.tiltDeg}° TILT)
          </text>

          {/* 6 EV Charging Bays */}
          {Array.from({ length: 6 }).map((_, i) => {
            const x = 342 + i * 71;
            const isDc = i < 2;
            return (
              <g key={i}>
                <rect
                  x={x}
                  y={54}
                  width="64"
                  height="118"
                  rx="4"
                  fill={isDc ? '#E0E7FF' : '#D1FAE5'}
                  stroke={isDc ? '#4F46E5' : '#059669'}
                  strokeWidth="1.4"
                />
                <rect x={x + 10} y="70" width="44" height="5" rx="2" fill="#334155" />
                <rect x={x + 22} y="56" width="20" height="9" rx="2" fill={isDc ? '#3730A3' : '#065F46'} />
                <text x={x + 32} y="114" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0F172A">
                  {isDc ? `DC-${i + 1}` : `AC-${i - 1}`}
                </text>
                <text x={x + 32} y="129" textAnchor="middle" fontSize="7.5" fill="#475569">
                  {isDc ? `${config.dcChargerPowerKw}kW` : `${config.acChargerPowerKw}kW`}
                </text>
                <text x={x + 32} y="143" textAnchor="middle" fontSize="7" fill="#64748B">
                  {isDc ? 'CCS2' : 'Type 2'}
                </text>
                {i === 5 && (
                  <text x={x + 32} y="160" textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#065F46">
                    ♿ ADA
                  </text>
                )}
              </g>
            );
          })}

          {/* Underground Cable Trench */}
          <line x1="342" y1="184" x2="788" y2="184" stroke="#DC2626" strokeWidth="2.2" strokeDasharray="8 4" />
          <text x="552" y="196" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#DC2626">
            — — HDPE Cable Trench (AC + DC + Fiber/OCPP) · Anti-Crash Steel Bollards
          </text>

          {/* Safe-Zone Power Equipment Pad (Far Right) */}
          <rect x="786" y="24" width="114" height="178" rx="8" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.6" />
          <text x="843" y="42" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1E293B">SAFE-ZONE PAD</text>
          <rect x="796" y="54" width="94" height="40" rx="4" fill="#0D9488" />
          <text x="843" y="72" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF">LFP BESS</text>
          <text x="843" y="85" textAnchor="middle" fontSize="7.5" fill="#CCFBF1">{sizing.bessNominalKwh} kWh</text>
          <rect x="796" y="102" width="94" height="40" rx="4" fill="#0284C7" />
          <text x="843" y="120" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF">PCS / LT</text>
          <text x="843" y="133" textAnchor="middle" fontSize="7.5" fill="#E0F2FE">{sizing.inverterRatingKw} kW AC</text>
          <rect x="796" y="150" width="94" height="40" rx="4" fill="#1E40AF" />
          <text x="843" y="168" textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFFFFF">{sizing.transformerRatingKva} kVA Tx</text>
          <text x="843" y="181" textAnchor="middle" fontSize="7" fill="#DBEAFE">11kV / 415V</text>
        </svg>
      </div>
    </div>
  );
};
