// Seismological parameters & 3D elastodynamic physics engine for:
// - 4 Historic 20th-Century Giants: 1940 (Mw 7.7), 1977 (Mw 7.4), 1986 (Mw 7.1), 1990 (Mw 6.9)
// - 7 Top Post-1990 Digital-Era Quakes: 2004 (Mw 6.0), 2014 (Mw 5.6 crustal!), 2016 Sep (Mw 5.6),
//   2016 Dec (Mw 5.6), 2018 (Mw 5.5, 149 km), 2024 (Mw 5.2, AdriaArray), 2026 Nov (Mw 5.4 / ML 5.7)
//
// Includes:
// - Exact multi-asperity / GCMT / NIEP / AdriaArray source models with M0, ML, strike/dip/rake
// - Full 3D Aki & Richards (1980) double-couple P (longitudinal) & S (transverse SV+SH) polarization
// - Layered mantle/crust + Low-V Transylvanian wedge travel times (non-spherical wavefronts)
// - True 3D ray-integrated Low-Q Transylvanian mantle wedge attenuation & basin amplification

import {
  KM_PER_DEG_LAT,
  KM_PER_DEG_LON,
  geoToWorld,
  traceSnellRay,
  compute3DRayQAttenuation,
  getSiteAmplification,
  getPathHarmonicQ0,
} from './geo.js';

export const VP_MANTLE = 8.05;
export const VP_CRUST = 6.20;
export const VS_MANTLE = 4.52;
export const VS_CRUST = 3.50;
export const MOHO_KM = 38.0;

// Exact Fermat / Snell layered travel times from srcWorld to dstWorld (with LVZ retardation!)
export function computeSnellTravelTimes(srcWorld, dstWorld, mohoKm = 38.0, wedgePathKm = 0) {
  const ray = traceSnellRay(srcWorld, dstWorld, mohoKm, 20);
  // Add small LVZ travel-time delay inside hot Transylvanian wedge
  const lvzDelayS = wedgePathKm * (1 / (VS_MANTLE * 0.915) - 1 / VS_MANTLE);
  const lvzDelayP = wedgePathKm * (1 / (VP_MANTLE * 0.955) - 1 / VP_MANTLE);
  return {
    tP: ray.travelTimeP + lvzDelayP,
    tS: ray.travelTimeS + lvzDelayS,
    arrivalAngleDeg: ray.arrivalAngleDeg,
    takeoffAngleDeg: ray.takeoffAngleDeg,
  };
}

export const EARTHQUAKES = {
  // =========================================================================
  // HISTORIC 20TH-CENTURY GIANTS (1940 - 1990)
  // =========================================================================
  '1940': {
    id: '1940',
    era: 'historic',
    shortLabel: '1940',
    tabMeta: 'Mw 7.7 · 138 km',
    year: 1940,
    date: 'Nov 10, 1940',
    timeUtc: '01:39 UTC (03:39 local)',
    mw: 7.7,
    ml: '7.4 (M_G-R)',
    m0Text: '4.5 × 10²⁰ N·m',
    sourceAgency: 'ROMPLUS / Radulian et al.',
    faultStyle: 'Deep Slab Reverse Thrust',
    isCrustal: false,
    depthKm: 138,
    lat: 45.76,
    lon: 26.68,
    strikeDeg: 225,
    dipDeg: 62,
    rakeDeg: 82,
    faultLengthKm: 62,
    faultWidthKm: 38,
    slipMeters: 4.2,
    durationSec: 17.5,
    vrKmS: 3.1,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.0, 0.0, 0.25],
    ruptureLabel: 'Bilateral NE–SW (deep slab core)',
    colorHex: '#f59e0b',
    subEvents: [
      { id: 'A1', label: 'A1 · M7.1 Nucleation', mw: 7.1, momentPct: 18, t0: 0.0, lat: 45.76, lon: 26.68, depthKm: 138, weight: 0.65, dirENU: [0.58, 0.65, 0.48] },
      { id: 'A2', label: 'A2 · M7.5 SW Asperity', mw: 7.5, momentPct: 44, t0: 4.5, lat: 45.58, lon: 26.52, depthKm: 146, weight: 0.85, dirENU: [-0.62, -0.72, 0.30] },
      { id: 'A3', label: 'A3 · M7.4 NE Asperity', mw: 7.4, momentPct: 38, t0: 7.8, lat: 45.90, lon: 26.86, depthKm: 130, weight: 0.80, dirENU: [0.64, 0.71, 0.28] },
    ],
    summary:
      'Largest 20th-century Vrancea shock. A massive deep (~138 km) bilateral reverse rupture broke three huge M7+ asperities across ~60 km of the lower slab. Steep S-waves devastated BOTH Bucharest (SW, Carlton collapse, MSK VIII–IX) and Chișinău (NE, MSK VII–VIII), while the hot Low-Q Transylvanian wedge still absorbed ~85% of S-wave energy heading NW toward Cluj.',
    slabMotionText:
      'Vertical slab-pull stretching (T-axis) + horizontal across-slab squeezing (P-axis) sheared the slab diagonally along a 62° NW-dipping reverse fault (~4.2 m real slip, Oncescu & Bonjer 1997): the upper-NW hanging wall lurches UP & SE while the heavy lower-SE keel drops DOWN & NW, leaving a permanent stepped fault offset.',
    historicalNote: {
      bucharest: 'MSK VIII–IX • Carlton block collapsed',
      chisinau: 'MSK VII–VIII • Heavy damage & collapses',
    },
  },
  '1977': {
    id: '1977',
    era: 'historic',
    shortLabel: '1977',
    tabMeta: 'Mw 7.4 · SW → Buc',
    year: 1977,
    date: 'Mar 4, 1977',
    timeUtc: '19:22 UTC (21:22 local)',
    mw: 7.4,
    ml: '7.2 (M_G-R)',
    m0Text: '1.8 × 10²⁰ N·m',
    sourceAgency: 'Müller et al. (1978) / GCMT',
    faultStyle: 'Multi-Shock Reverse Cascade',
    isCrustal: false,
    depthKm: 94,
    lat: 45.68,
    lon: 26.80,
    strikeDeg: 220,
    dipDeg: 68,
    rakeDeg: 85,
    faultLengthKm: 56,
    faultWidthKm: 32,
    slipMeters: 3.1,
    durationSec: 19.5,
    vrKmS: 3.4,
    directivityMode: 'unilateral_sw',
    ruptureDirENU: [-0.58, -0.68, -0.45],
    ruptureLabel: 'Unilateral SW & downward (M5.0 trigger → 3 M6.9–7.3 shocks)',
    colorHex: '#ef4444',
    subEvents: [
      { id: 'F', label: 'F · M5.0 Foreshock Trigger', mw: 5.0, momentPct: 1, isTrigger: true, t0: 0.0, lat: 45.76, lon: 26.90, depthKm: 92, weight: 0.07, dirENU: [-0.50, -0.60, 0.30] },
      { id: 'S1', label: 'S1 · M6.9 Upper NE Break', mw: 6.9, momentPct: 15, t0: 4.5, lat: 45.74, lon: 26.86, depthKm: 79, weight: 0.32, dirENU: [-0.55, -0.68, -0.48] },
      { id: 'S2', label: 'S2 · M7.2 Mid-Slab Cascade', mw: 7.2, momentPct: 35, t0: 11.8, lat: 45.54, lon: 26.70, depthKm: 93, weight: 0.65, dirENU: [-0.62, -0.70, -0.35] },
      { id: 'S3', label: 'S3 · M7.3 SW Main Punch', mw: 7.3, momentPct: 49, t0: 18.5, lat: 45.38, lon: 26.44, depthKm: 109, weight: 0.85, dirENU: [-0.66, -0.68, -0.32] },
    ],
    summary:
      'After a tiny M5.0 foreshock at 0s, THREE massive M6.9 → M7.2 → M7.3 asperities broke sequentially SW and downward over ~14 s (Müller et al., 1978). Each shock launched a giant transverse S-wave that stacked constructively SW into Bucharest’s soft basin (~1.5 s horizontal sway, 32 collapses, MSK VIII+), while Chișinău sat in the backward shadow.',
    slabMotionText:
      'Steep 68° NW-dipping reverse shear (strike 220°, ~3.1 m slip; Müller et al. 1978, Ganas et al. 2010): the fracture ripped 55 km SW (S1 → S2 → S3), thrusting the upper-NW hanging wall UP & SE while the massive lower-SE footwall dropped DOWN & NW to elongate the sinking slab.',
    historicalNote: {
      bucharest: 'MSK VIII+ • ~0.22g horiz. sway • 1,424 fatalities',
      chisinau: 'MSK VI • Backward directivity shadow',
    },
  },
  '1986': {
    id: '1986',
    era: 'historic',
    shortLabel: '1986',
    tabMeta: 'Mw 7.2 · NE → Chi',
    year: 1986,
    date: 'Aug 30, 1986',
    timeUtc: '21:28 UTC (00:28 local)',
    mw: 7.2,
    ml: '7.0 (M_G-R)',
    m0Text: '6.2 × 10¹⁹ N·m',
    sourceAgency: 'GCMT / Monfret et al.',
    faultStyle: 'Deep Slab Reverse Thrust',
    isCrustal: false,
    depthKm: 131,
    lat: 45.54,
    lon: 26.54,
    strikeDeg: 240,
    dipDeg: 72,
    rakeDeg: 97,
    faultLengthKm: 38,
    faultWidthKm: 26,
    slipMeters: 1.9,
    durationSec: 11.5,
    vrKmS: 3.3,
    directivityMode: 'unilateral_ne',
    ruptureDirENU: [0.68, 0.64, 0.36],
    ruptureLabel: 'Unilateral NE & upward (M6.6 → M7.0 beamed → Chișinău)',
    colorHex: '#34d399',
    subEvents: [
      { id: 'S1', label: 'S1 · M6.6 SW Nucleation', mw: 6.6, momentPct: 22, t0: 0.0, lat: 45.52, lon: 26.52, depthKm: 131, weight: 0.55, dirENU: [0.68, 0.64, 0.36] },
      { id: 'S2', label: 'S2 · M7.0 NE Directivity Burst', mw: 7.0, momentPct: 78, t0: 4.5, lat: 45.74, lon: 26.76, depthKm: 121, weight: 1.15, dirENU: [0.70, 0.63, 0.34] },
    ],
    summary:
      'Mirror image of 1977 in rupture direction: a deep M6.6 SW nucleation at 131 km triggered a dominant M7.0 asperity burst rupturing unilaterally NE & upward along strike 240°. Transverse S-waves beamed straight down Focșani–Iași–Chișinău (MSK VII–VIII in Chișinău), while Bucharest sat behind the rupture (~0.10g) and Cluj was 85% shielded by the Low-Q wedge.',
    slabMotionText:
      'Deep 72° NW-dipping reverse shear (121–131 km, strike 240°, ~1.9 m slip; triggered by 1977 stress transfer per Ganas et al. 2010): the crack unzipped NE & upward, stepping the hanging wall UP & SSE as the deep slab keel dropped DOWN & NNW.',
    historicalNote: {
      bucharest: 'MSK VI–VII • ~0.10g • Backward directivity',
      chisinau: 'MSK VII–VIII • Direct NE beam, heavy damage',
    },
  },
  '1990': {
    id: '1990',
    era: 'historic',
    shortLabel: '1990',
    tabMeta: 'Mw 7.0 · 91 km',
    year: 1990,
    date: 'May 30, 1990',
    timeUtc: '10:40 UTC (13:40 local)',
    mw: 7.0,
    ml: '6.7 (INFP)',
    m0Text: '3.0 × 10¹⁹ N·m',
    sourceAgency: 'GCMT / NIEP',
    faultStyle: 'Upper-Slab Reverse Doublet',
    isCrustal: false,
    depthKm: 91,
    lat: 45.82,
    lon: 26.86,
    strikeDeg: 225,
    dipDeg: 72,
    rakeDeg: 97,
    faultLengthKm: 26,
    faultWidthKm: 20,
    slipMeters: 1.2,
    durationSec: 8.0,
    vrKmS: 3.0,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.35, 0.42, 0.35],
    ruptureLabel: 'Broad bilateral upper-slab doublet (M6.7 → M6.6)',
    colorHex: '#38bdf8',
    subEvents: [
      { id: 'S1', label: 'S1 · M6.7 Upper Mainshock', mw: 6.7, momentPct: 58, t0: 0.0, lat: 45.76, lon: 26.82, depthKm: 91, weight: 0.62, dirENU: [-0.55, -0.65, 0.45] },
      { id: 'S2', label: 'S2 · M6.6 NE Up-Dip Pulse', mw: 6.6, momentPct: 42, t0: 3.0, lat: 45.86, lon: 26.90, depthKm: 84, weight: 0.58, dirENU: [0.58, 0.62, 0.45] },
    ],
    summary:
      'Upper-slab reverse doublet (M6.7 at 91 km + M6.6 pulse at 84 km; followed 14h later by a May 31 Mw 6.4 conjugate NW–SE shock). Unlike 1977 or 1986, May 30 radiated broadly in both SW and NE directions—producing ~0.10–0.14g in Bucharest, ~0.16–0.22g in Focșani/Buzău, and ~0.12–0.15g in Iași & Chișinău.',
    slabMotionText:
      'Upper-slab 72° NW-dipping reverse thrust (84–91 km, strike 225°, ~1.2 m slip): bilateral shear stepping near the upper brittle core under vertical slab-pull tension (Sperner et al. 2004).',
    historicalNote: {
      bucharest: 'MSK VI–VII • ~0.10–0.14g recorded (INCERC)',
      chisinau: 'MSK VI–VII • ~0.12–0.15g • Broad shaking',
    },
  },

  // =========================================================================
  // TOP 7 POST-1990 DIGITAL-ERA VRANCEA EARTHQUAKES (2004 - 2026)
  // =========================================================================
  '2004': {
    id: '2004',
    era: 'modern',
    shortLabel: '2004',
    tabMeta: 'Mw 6.0 · Strongest',
    year: 2004,
    date: 'Oct 27, 2004',
    timeUtc: '20:34 UTC (23:34 local)',
    mw: 6.0,
    ml: '6.0 (INFP)',
    m0Text: '6.8 × 10¹⁷ N·m',
    sourceAgency: 'GCMT / Oth et al. (2007)',
    faultStyle: 'Upper-Slab Steep Reverse',
    isCrustal: false,
    depthKm: 99,
    lat: 45.84,
    lon: 26.63,
    strikeDeg: 231,
    dipDeg: 78,
    rakeDeg: 74,
    faultLengthKm: 13,
    faultWidthKm: 9,
    slipMeters: 0.42,
    durationSec: 4.2,
    vrKmS: 3.6,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.35, 0.35, 0.85],
    ruptureLabel: 'Fast bilateral up-dip burst (vr ~3.6 km/s)',
    colorHex: '#fb923c',
    subEvents: [
      { id: 'S1', label: 'S1 · M5.7 Main Initiation', mw: 5.7, momentPct: 38, t0: 0.0, lat: 45.84, lon: 26.63, depthKm: 99, weight: 0.58, dirENU: [0.55, 0.52, 0.65] },
      { id: 'S2', label: 'S2 · M5.9 Up-Dip Slip Patch', mw: 5.9, momentPct: 62, t0: 1.8, lat: 45.80, lon: 26.68, depthKm: 93, weight: 0.78, dirENU: [-0.45, -0.50, 0.74] },
    ],
    summary:
      'Strongest Vrancea earthquake since 1990! A compact, fast (vr ~3.6 km/s) steep reverse rupture at 99 km (strike 231°, dip 78° NW) felt up to 600 km away. Produced no collapses, but became the golden modern digital dataset for updating Romania’s P100 seismic code and Chișinău’s sedimentary microzonation.',
    slabMotionText:
      'Steep upper-slab thrust (93–99 km, strike 231°, dip 78° NW, rake 74°): localized ~42 cm reverse slip burst inside the upper brittle core (visibly exaggerated here for clarity).',
    historicalNote: {
      bucharest: 'MSK V–VI • ~0.03–0.05g • Key P100 dataset',
      chisinau: 'MSK V • ~0.025g • Widely felt, basin study',
    },
  },
  '2014': {
    id: '2014',
    era: 'modern',
    shortLabel: '2014*',
    tabMeta: 'Mw 5.6 · Crustal 39k',
    year: 2014,
    date: 'Nov 22, 2014',
    timeUtc: '19:14 UTC (21:14 local)',
    mw: 5.6,
    ml: '5.7 (INFP)',
    m0Text: '2.8 × 10¹⁷ N·m',
    sourceAgency: 'NIEP / Craiu et al. (2016)',
    faultStyle: 'CRUSTAL Normal Fault (Moho!)',
    isCrustal: true,
    depthKm: 39,
    lat: 45.87,
    lon: 27.15,
    strikeDeg: 322,
    dipDeg: 52,
    rakeDeg: -78,
    faultLengthKm: 9,
    faultWidthKm: 6,
    slipMeters: 0.28,
    durationSec: 3.2,
    vrKmS: 2.9,
    directivityMode: 'compact_ne',
    ruptureDirENU: [0.35, -0.55, 0.75],
    ruptureLabel: 'Shallow Moho/lower-crustal normal slip (ABOVE the slab!)',
    colorHex: '#f472b6',
    subEvents: [
      { id: 'C1', label: 'C1 · M5.6 Lower-Crustal Normal', mw: 5.6, momentPct: 100, t0: 0.0, lat: 45.87, lon: 27.15, depthKm: 39, weight: 0.95, dirENU: [0.35, -0.55, 0.75] },
    ],
    summary:
      'Rare outlier! Unlike all the deep slab earthquakes, Nov 22, 2014 ruptured at 39 km right at the Moho ABOVE the slab beneath Mărășești/Focșani on a NW–SE NORMAL fault (Peceneaga–Camena system, rake -78°). Because its waves traveled purely through slower, more attenuating crust (3.5 km/s), shaking peaked sharply around Focșani & Galați (MSK VI–VII, minor masonry damage) and trailed off much faster toward Bucharest & Chișinău than a deep slab shock.',
    slabMotionText:
      'NOT inside the deep slab! Notice the glowing fault sits right at the ~39 km Moho under the Focșani Foredeep with NORMAL extensional slip (hanging wall dropping DOWN ~28 cm), leaving the deep Vrancea slab below untouched.',
    historicalNote: {
      bucharest: 'MSK IV • Faster crustal trail-off (~0.015g)',
      chisinau: 'MSK IV–V • Felt sharply, rapid decay',
    },
  },
  '2016sep': {
    id: '2016sep',
    era: 'modern',
    shortLabel: '2016 Sep',
    tabMeta: 'Mw 5.6 · 92 km',
    year: 2016,
    date: 'Sep 23, 2016',
    timeUtc: '23:11 UTC (02:11 local)',
    mw: 5.6,
    ml: '5.8 (INFP)',
    m0Text: '3.1 × 10¹⁷ N·m',
    sourceAgency: 'USGS W-phase (us10006s5c) / INFP',
    faultStyle: 'NW–SE Cross-Slab Reverse Thrust',
    isCrustal: false,
    depthKm: 92,
    lat: 45.73,
    lon: 26.61,
    strikeDeg: 311,
    dipDeg: 58,
    rakeDeg: 96,
    faultLengthKm: 9,
    faultWidthKm: 6.5,
    slipMeters: 0.26,
    durationSec: 3.1,
    vrKmS: 3.2,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.0, 0.0, 0.25],
    ruptureLabel: 'Compact bilateral (no finite-fault inversion; USGS Mww 311°/58°/96°)',
    colorHex: '#a78bfa',
    subEvents: [
      { id: 'S1', label: 'S1 · M5.6 Cross-Slab Thrust', mw: 5.6, momentPct: 100, t0: 0.0, lat: 45.73, lon: 26.61, depthKm: 92, weight: 0.90, dirENU: [0.0, 0.0, 0.25] },
    ],
    summary:
      'First half of the famous 2016 upper-slab twin sequence (02:11 local time, 922 DYFI reports). The exact USGS W-phase moment tensor resolved a NW–SE cross-slab reverse thrust (strike 311°, dip 58°, rake 96°) at 92 km — a conjugate plane perpendicular to the main slab strike. Shaking reached MMI 4.3–4.4 in Iași, Bălți & Chișinău vs 3.5 in Bucharest.',
    slabMotionText:
      'Upper-slab NW–SE cross-thrust (92 km, USGS Mww 311°/58°/96°): ~26 cm reverse shear cutting across the upper brittle core; 3 months later an almost identical 311° twin broke ~6 km away.',
    historicalNote: {
      bucharest: 'MMI 3.5 (DYFI) • Woke city at 02:11',
      chisinau: 'MMI 4.3 (DYFI) • Iași/Bălți 4.4 · strong NE feel',
    },
  },
  '2016dec': {
    id: '2016dec',
    era: 'modern',
    shortLabel: '2016 Dec',
    tabMeta: 'Mw 5.6 · Twin 97k',
    year: 2016,
    date: 'Dec 27, 2016',
    timeUtc: '23:20 UTC (01:20 local Dec 28)',
    mw: 5.6,
    ml: '5.6 (INFP)',
    m0Text: '2.9 × 10¹⁷ N·m',
    sourceAgency: 'USGS W-phase (us10007n3r) / INFP',
    faultStyle: 'NW–SE Cross-Slab Thrust (Twin)',
    isCrustal: false,
    depthKm: 97,
    lat: 45.71,
    lon: 26.53,
    strikeDeg: 311,
    dipDeg: 51,
    rakeDeg: 89,
    faultLengthKm: 8.5,
    faultWidthKm: 6.5,
    slipMeters: 0.25,
    durationSec: 3.0,
    vrKmS: 3.2,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.0, 0.0, 0.25],
    ruptureLabel: 'Compact bilateral (no finite-fault inversion; USGS Mww 311°/51°/89°)',
    colorHex: '#60a5fa',
    subEvents: [
      { id: 'S1', label: 'S1 · M5.6 Dec Twin Thrust', mw: 5.6, momentPct: 100, t0: 0.0, lat: 45.71, lon: 26.53, depthKm: 97, weight: 0.88, dirENU: [0.0, 0.0, 0.25] },
    ],
    summary:
      'Struck 95 days after Sep 23, 2016 just ~6 km WSW (97 km depth, 1,036 DYFI reports) with a remarkably identical USGS W-phase NW–SE cross-slab mechanism (strike 311°, dip 51°, rake 89°). No finite-fault directivity is assumed here; the ShakeMap reflects the exact USGS focal mechanism + Vrancea 3D path structure.',
    slabMotionText:
      'Adjacent upper-slab NW–SE cross-thrust (97 km, USGS Mww 311°/51°/89°): ~25 cm reverse slip directly beside the September 2016 rupture patch.',
    historicalNote: {
      bucharest: 'MMI 3.6 (DYFI) • Ploiești 3.7',
      chisinau: 'MMI 3.3 (DYFI) • Iași 4.1 · felt at 01:20',
    },
  },
  '2018': {
    id: '2018',
    era: 'modern',
    shortLabel: '2018',
    tabMeta: 'Mw 5.5 · Deep 151k',
    year: 2018,
    date: 'Oct 28, 2018',
    timeUtc: '00:38 UTC (03:38 local)',
    mw: 5.5,
    ml: '5.8 (INFP)',
    m0Text: '2.2 × 10¹⁷ N·m',
    sourceAgency: 'USGS W-phase (us1000hi43) / INCDFP',
    faultStyle: 'Deep-Core NE–SW Reverse Thrust',
    isCrustal: false,
    depthKm: 151,
    lat: 45.66,
    lon: 26.40,
    strikeDeg: 223,
    dipDeg: 61,
    rakeDeg: 102,
    faultLengthKm: 7.8,
    faultWidthKm: 6.0,
    slipMeters: 0.22,
    durationSec: 2.8,
    vrKmS: 3.3,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.0, 0.0, 0.25],
    ruptureLabel: 'Compact bilateral deep thrust (151 km, USGS Mww 223°/61°/102°)',
    colorHex: '#2dd4bf',
    subEvents: [
      { id: 'S1', label: 'S1 · M5.5 Deep Lower-Slab', mw: 5.5, momentPct: 100, t0: 0.0, lat: 45.66, lon: 26.40, depthKm: 151, weight: 0.86, dirENU: [0.0, 0.0, 0.25] },
    ],
    summary:
      'Deep lower-slab shock at 151 km (INFP ML 5.8 / USGS Mww 5.5, 562 DYFI reports) on a classic NE–SW reverse plane (USGS strike 223°, dip 61°, rake 102°). Because of its 151 km depth, S-waves radiated broadly across Romania, Moldova, and Bulgaria, while Transylvania sat inside the Low-Q shadow.',
    slabMotionText:
      'Deep brittle-core reverse thrust (151 km, USGS Mww 223°/61°/102°): ~22 cm shear near the bottom of the seismogenic nest, right above the 180 km ductile transition.',
    historicalNote: {
      bucharest: 'MMI 3.7 (DYFI) • Focșani 4.5 · Ploiești 3.6',
      chisinau: 'MMI 2.6 (DYFI) • Broad deep footprint',
    },
  },
  '2024': {
    id: '2024',
    era: 'modern',
    shortLabel: '2024',
    tabMeta: 'Mw 5.2 · AdriaArray',
    year: 2024,
    date: 'Sep 16, 2024',
    timeUtc: '14:40 UTC (17:40 local)',
    mw: 5.2,
    ml: '5.4 (INFP)',
    m0Text: '8.5 × 10¹⁶ N·m',
    sourceAgency: 'USGS W-phase (us7000ne92) / AdriaArray',
    faultStyle: 'Deep NE–SW Non-DC Slab Thrust',
    isCrustal: false,
    depthKm: 133,
    lat: 45.57,
    lon: 26.27,
    strikeDeg: 236,
    dipDeg: 46,
    rakeDeg: 104,
    faultLengthKm: 5.8,
    faultWidthKm: 4.5,
    slipMeters: 0.14,
    durationSec: 2.2,
    vrKmS: 3.1,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.0, 0.0, 0.25],
    ruptureLabel: 'Compact bilateral (no finite-fault inversion; USGS Mww 236°/46°/104°)',
    colorHex: '#fbbf24',
    subEvents: [
      { id: 'S1', label: 'S1 · M5.2 Non-DC Slab Fracture', mw: 5.2, momentPct: 100, t0: 0.0, lat: 45.57, lon: 26.27, depthKm: 133, weight: 0.80, dirENU: [0.0, 0.0, 0.25] },
    ],
    summary:
      'Strongest Vrancea quake of 2024 (17:40 local, 125 DYFI reports; USGS Mww 5.2 at 133 km, strike 236°, dip 46°, rake 104°). AdriaArray full-moment-tensor analysis (Vavryčuk, Borleanu et al., 2026) also resolved notable non-double-couple (CLVD/isotropic) strain from dehydration embrittlement inside the 133 km slab.',
    slabMotionText:
      'Deep mid-slab thrust (133 km, USGS Mww 236°/46°/104°): ~14 cm reverse slip accompanied by volumetric non-double-couple strain inside the cold slab core.',
    historicalNote: {
      bucharest: 'MMI 2.7 (DYFI) • Ploiești 3.0',
      chisinau: 'MMI 3.2 (DYFI) • Bălți 3.1 · daytime tremor',
    },
  },
  '2026': {
    id: '2026',
    era: 'modern',
    shortLabel: '2026 Nov',
    tabMeta: 'Mw 5.3 · ML 5.7',
    year: 2026,
    date: 'Nov 18, 2026',
    timeUtc: '00:48 UTC (02:48 local)',
    mw: 5.3,
    ml: '5.7 (INFP)',
    m0Text: '1.5 × 10¹⁷ N·m',
    sourceAgency: 'USGS W-phase (us7000tyw8) / INCDFP',
    faultStyle: 'NNW–SSE Mid-Slab Reverse Thrust',
    isCrustal: false,
    depthKm: 127,
    lat: 45.69,
    lon: 26.46,
    strikeDeg: 164,
    dipDeg: 65,
    rakeDeg: 84,
    faultLengthKm: 7.0,
    faultWidthKm: 5.4,
    slipMeters: 0.19,
    durationSec: 2.6,
    vrKmS: 3.3,
    directivityMode: 'bilateral',
    ruptureDirENU: [0.0, 0.0, 0.25],
    ruptureLabel: 'Compact bilateral (asymmetry from USGS Mww 164°/65°/84° lobe + craton Q)',
    colorHex: '#f43f5e',
    subEvents: [
      { id: 'S1', label: 'S1 · M5.4 (ML 5.7) Mid-Slab', mw: 5.4, momentPct: 100, t0: 0.0, lat: 45.69, lon: 26.46, depthKm: 127, weight: 0.85, dirENU: [0.0, 0.0, 0.25] },
    ],
    summary:
      'Strongest Vrancea earthquake of 2026 (02:48 local time, INCDFP ML 5.7 / USGS Mww 5.3–5.4 at 127 km near Comandău, 425 DYFI reports). Even with zero assumed directivity, its NNW–SSE reverse fault (USGS strike 164°, dip 65°) aimed its S-wave lobe E/NE into Moldova — INFP stations recorded ~7%g in Bârlad/Vaslui and MMI 3.8 in Chișinău, vs ~0.6%g (MMI 3.2) in Bucharest.',
    slabMotionText:
      'Mid-slab reverse thrust (127 km, USGS Mww 164°/65°/84°): ~19 cm high-angle reverse slip aiming its double-couple S-wave lobe E/NE toward Bârlad, Vaslui, and Chișinău.',
    historicalNote: {
      bucharest: 'MMI 3.2 (DYFI) • ~0.6%g at 7 INFP stations',
      chisinau: 'MMI 3.8 (DYFI) • Bârlad/Vaslui 7%g (INFP)',
    },
  },
};

export const HISTORIC_ORDER = ['1940', '1977', '1986', '1990'];
export const MODERN_ORDER = ['2004', '2014', '2016sep', '2016dec', '2018', '2024', '2026'];
export const QUAKE_ORDER = [...HISTORIC_ORDER, ...MODERN_ORDER];

// Fault plane normal (n), slip vector (d), strike, down-dip in ENU coordinates (Aki & Richards, 1980)
export function getFaultVectorsENU(strikeDeg, dipDeg, rakeDeg) {
  const phi = (strikeDeg * Math.PI) / 180;
  const delta = (dipDeg * Math.PI) / 180;
  const lam = (rakeDeg * Math.PI) / 180;

  const nN = -Math.sin(delta) * Math.sin(phi);
  const nE = Math.sin(delta) * Math.cos(phi);
  const nD = -Math.cos(delta);
  const normalENU = [nE, nN, -nD];

  const dN = Math.cos(lam) * Math.cos(phi) + Math.cos(delta) * Math.sin(lam) * Math.sin(phi);
  const dE = Math.cos(lam) * Math.sin(phi) - Math.cos(delta) * Math.sin(lam) * Math.cos(phi);
  const dD = -Math.sin(lam) * Math.sin(delta);
  const slipENU = [dE, dN, -dD];

  const strikeENU = [Math.sin(phi), Math.cos(phi), 0];
  const downDipENU = [
    Math.cos(delta) * Math.cos(phi),
    -Math.cos(delta) * Math.sin(phi),
    -Math.sin(delta),
  ];

  return { normalENU, slipENU, strikeENU, downDipENU };
}

// Full 3D Aki & Richards double-couple P, SV (radial), and SH (transverse) radiation
// WITH Snell's Law free-surface refraction into upper crust/sediments!
// At the surface, Vs_surf/Vs_mantle ~ 0.22 bends rays near-vertical (i_surf ~ 10-13 deg),
// rotating almost 100% of SV energy into HORIZONTAL RADIAL motion (along the Vrancea->City axis)!
export function computeRadiation(strikeDeg, dipDeg, rakeDeg, gammaENU) {
  const { normalENU: n, slipENU: d } = getFaultVectorsENU(strikeDeg, dipDeg, rakeDeg);
  const gn = gammaENU[0] * n[0] + gammaENU[1] * n[1] + gammaENU[2] * n[2];
  const gd = gammaENU[0] * d[0] + gammaENU[1] * d[1] + gammaENU[2] * d[2];

  const RpSigned = 2 * gn * gd;
  const sx = gn * d[0] + gd * n[0] - RpSigned * gammaENU[0];
  const sy = gn * d[1] + gd * n[1] - RpSigned * gammaENU[1];
  const sz = gn * d[2] + gd * n[2] - RpSigned * gammaENU[2];
  const Rs = Math.hypot(sx, sy, sz);

  // Decompose source S-wave into exact ray-coordinate SV (in-plane) & SH (transverse)
  const hLen = Math.hypot(gammaENU[0], gammaENU[1]);
  const rE = hLen > 1e-4 ? gammaENU[0] / hLen : 1;
  const rN = hLen > 1e-4 ? gammaENU[1] / hLen : 0;
  // Horizontal transverse unit vector (perp to radial, right-handed)
  const tE = -rN;
  const tN = rE;

  const sinIsrc = Math.min(1, hLen);
  const cosIsrc = Math.max(0, gammaENU[2]);
  // Source SV unit vector (strictly perp to gammaENU in vertical-radial plane)
  const svSrcE = cosIsrc * rE;
  const svSrcN = cosIsrc * rN;
  const svSrcU = -sinIsrc;

  const Rsv = sx * svSrcE + sy * svSrcN + sz * svSrcU;
  const Rsh = sx * tE + sy * tN;

  // Snell's Law free-surface refraction through upper crust/sedimentary layers:
  // sin(i_surf) = (V_surf / V_mantle) * sin(i_src)
  const sinIsurfS = Math.min(0.32, 0.22 * sinIsrc);
  const cosIsurfS = Math.sqrt(Math.max(0, 1 - sinIsurfS * sinIsurfS));
  const sinIsurfP = Math.min(0.42, 0.30 * sinIsrc);
  const cosIsurfP = Math.sqrt(Math.max(0, 1 - sinIsurfP * sinIsurfP));

  // Refracted free-surface P polarization (predominantly vertical + radial)
  const pPolSurfENU = [sinIsurfP * rE, sinIsurfP * rN, cosIsurfP];

  // Refracted free-surface S polarization:
  // SV is now ~98% HORIZONTAL RADIAL (toward/away from Vrancea) + tiny vertical!
  // SH remains 100% horizontal transverse!
  const uSurfE = Rsv * cosIsurfS * rE + Rsh * tE;
  const uSurfN = Rsv * cosIsurfS * rN + Rsh * tN;
  const uSurfU = -Rsv * sinIsurfS;
  const uLen = Math.hypot(uSurfE, uSurfN, uSurfU);
  const sPolENU = uLen > 1e-4 ? [uSurfE / uLen, uSurfN / uLen, uSurfU / uLen] : [rE, rN, 0];

  return {
    Rp: Math.abs(RpSigned),
    RpSigned,
    Rs,
    Rsv,
    Rsh,
    pPolSurfENU,
    sPolENU,
    radialUnit: [rE, rN],
  };
}

export function getDirectivityVrRatio(quake) {
  if (quake.directivityMode === 'bilateral') {
    return quake.mw >= 7.0 ? 0.28 : 0.18;
  }
  if (quake.mw >= 7.0) return 0.36; // 1977, 1986: strong unilateral directivity without starving backward felt zone
  if (quake.mw >= 6.5) return 0.28;
  return 0.20; // Compact M5.2-6.0 patches: mild directional bias
}

export function computeDirectivity(gammaENU, dirENU, vrRatio = 0.36) {
  const dirLen = Math.hypot(dirENU[0], dirENU[1], dirENU[2]);
  if (dirLen < 0.05) return 1.0;
  const cosPsi =
    (gammaENU[0] * dirENU[0] + gammaENU[1] * dirENU[1] + gammaENU[2] * dirENU[2]) / dirLen;
  const denom = Math.max(0.44, 1.0 - vrRatio * cosPsi);
  return (1.0 - 0.24 * vrRatio) / denom;
}

// Atkinson & Mereu (1992) Trilinear Geometric Spreading (direct body waves -> Moho SmS -> trapped Lg waveguide):
// - Crustal: R^-1.15 (<70 km) -> R^-0.15 (Moho SmS reflection plateau 70..135 km) -> R^-0.52 (crustal Lg >135 km)
// - Subcrustal Vrancea: R^-0.96 (steep body waves <=165 km) -> R^-0.46 (Moho SmS / regional Lg waveguide >165 km)
export function computeTrilinearSpreading(rKm, isCrustal = false) {
  if (isCrustal) {
    const r = Math.max(12.0, rKm);
    const r1 = 70.0;
    const r2 = 135.0;
    const ref = 70.0;
    if (r <= r1) return Math.pow(ref / r, 1.15);
    const g1 = Math.pow(ref / r1, 1.15);
    if (r <= r2) return g1 * Math.pow(r1 / r, 0.15);
    const g2 = g1 * Math.pow(r1 / r2, 0.15);
    return g2 * Math.pow(r2 / r, 0.52);
  }
  const r = Math.max(85.0, rKm);
  const r1 = 165.0;
  const ref = 145.0;
  if (r <= r1) return Math.pow(ref / r, 0.96);
  const g1 = Math.pow(ref / r1, 0.96);
  return g1 * Math.pow(r1 / r, 0.46);
}

// Finite-fault near-source saturation radius (Wells & Coppersmith fault half-length geometry):
// ~0 km for compact M5-6 shocks, ~30-42 km for giant M7.1-7.7 extended ruptures!
export function getFiniteFaultSatKm(quake) {
  if (quake.isCrustal) return 0.0;
  const faultLen = quake.faultLengthKm || 6.0 * Math.pow(10, 0.45 * Math.max(0, quake.mw - 5.2));
  return Math.max(0.0, (faultLen - 14.0) * 0.85);
}

// Brune (1970) + Vacareanu (2015) multi-asperity effective period & PGA/PGV dominant frequencies:
// Saturates smoothly around ~1.4-1.6s at Mw 7.4-7.7 (sub-event corner period + basin bandpass!)
export function getDominantWaveParams(mw, siteAmp) {
  const dm = mw - 6.0;
  const tEffSec = 0.44 * Math.pow(10, 0.27 * dm - 0.034 * dm * dm) * Math.pow(Math.max(0.75, siteAmp), 0.65);
  const fPgv = Math.max(0.55, Math.min(4.0, 1.0 / tEffSec));
  const fPga = Math.max(1.5, Math.min(5.0, 3.2 * Math.pow(10, -0.14 * (mw - 5.5))));
  return { tEffSec, fPga, fPgv };
}

// Vacareanu et al. (2015) quadratic Mw scaling + corrected log10 depth Brune stress-drop term:
// log10(scale) = 0.53*(Mw - 6) - 0.035*(Mw - 6)^2 + 0.0009*(depthKm - 110)
export function getMomentScale(mw, depthKm = 110, isCrustal = false) {
  const dm = mw - 6.0;
  const depthTerm = isCrustal ? 0.0 : 0.0009 * (depthKm - 110.0);
  return Math.pow(10, 0.53 * dm - 0.035 * dm * dm + depthTerm);
}

// Pure Worden et al. (2012) WGRW12 bilinear ShakeMap GMICE (PGA in g, PGV in cm/s)
// Uses PGA for light high-freq felt shaking and transitions smoothly to PGV for strong/long-period shaking!
export function computeWGRW12Intensity(pgaG, pgvCms) {
  const pgaCms2 = Math.max(0.005, pgaG * 981.0);
  const logPga = Math.log10(pgaCms2);
  const mmiPga = logPga <= 1.57
    ? 1.78 + 1.55 * logPga
    : -1.60 + 3.70 * logPga;

  const logPgv = Math.log10(Math.max(0.001, pgvCms));
  const mmiPgv = logPgv <= 0.53
    ? 3.78 + 1.47 * logPgv
    : 2.89 + 3.16 * logPgv;

  const t = Math.max(0, Math.min(1, (mmiPgv - 3.5) / 2.0));
  const pgvWeight = t * t * (3 - 2 * t);
  return Math.max(1.0, Math.min(9.5, mmiPga * (1 - pgvWeight) + mmiPgv * pgvWeight));
}

// Peak ground acceleration (g), Brune-scaled PGV (cm/s), WGRW12 MSK intensity, & 3D Low-Q shielding
export function computePeakGroundMotion(quake, lat, lon) {
  const momentScale = getMomentScale(quake.mw, quake.depthKm, quake.isCrustal);
  const siteAmp = getSiteAmplification(lat, lon, quake.mw, quake.isCrustal);
  const dstWorld = geoToWorld(lat, lon, 0);
  const rFiniteSat = getFiniteFaultSatKm(quake);
  const { tEffSec, fPga, fPgv } = getDominantWaveParams(quake.mw, siteAmp);

  // Oth et al. (2008) / Mitchell et al. (2008) frequency-dependent Q(f) = Q0 * f^eta
  const eta = 0.62;
  const vsEff = quake.isCrustal ? 3.55 : 4.25;
  const wedgeExp = Math.max(0.42, Math.min(0.95, Math.pow(fPgv / fPga, 0.62)));

  let wNormSq = 0;
  for (let i = 0; i < quake.subEvents.length; i++) {
    wNormSq += quake.subEvents[i].weight * quake.subEvents[i].weight;
  }
  const wNorm = Math.sqrt(Math.max(1e-6, wNormSq));

  let totalEnergyPga = 0;
  let totalEnergyPgv = 0;
  let minDist3D = 9999;
  let wSum = 0;
  let wTransSum = 0;
  let wKmSum = 0;

  for (let i = 0; i < quake.subEvents.length; i++) {
    const sub = quake.subEvents[i];
    const srcWorld = geoToWorld(sub.lat, sub.lon, sub.depthKm);
    const qInfo = quake.isCrustal
      ? { transmission: 1.0, wedgePathKm: 0, absorbedPct: 0 }
      : compute3DRayQAttenuation(srcWorld, dstWorld, 18);
    const qWedgePga = qInfo.transmission;
    const qWedgePgv = Math.pow(qWedgePga, wedgeExp);

    const wt = sub.weight * sub.weight;
    wSum += wt;
    wTransSum += wt * qWedgePga;
    wKmSum += wt * qInfo.wedgePathKm;

    const dx = (lon - sub.lon) * KM_PER_DEG_LON;
    const dy = (lat - sub.lat) * KM_PER_DEG_LAT;
    const dz = Math.max(8.0, sub.depthKm);
    const r = Math.hypot(dx, dy, dz);
    if (r < minDist3D) minDist3D = r;
    const rSat = Math.hypot(r, rFiniteSat);

    const gammaENU = [dx / r, dy / r, dz / r];
    const { Rs } = computeRadiation(quake.strikeDeg, quake.dipDeg, quake.rakeDeg, gammaENU);
    const radFactor = 0.58 + 0.42 * Rs;

    const vrRatio = getDirectivityVrRatio(quake);
    const dirFactor = computeDirectivity(gammaENU, sub.dirENU, vrRatio);

    const geomSpread = computeTrilinearSpreading(rSat, quake.isCrustal);

    // Regional lithospheric Q(f) path attenuation: exp(-pi * f^(1-eta) * rEff / (Q0_path * Vs))
    const q0Path = getPathHarmonicQ0(sub.lat, sub.lon, lat, lon) * (quake.isCrustal ? 0.62 : 1.0);
    const rEff = Math.max(0, r - (quake.isCrustal ? 20.0 : 100.0));
    const anelPga = Math.exp(-(Math.PI * Math.pow(fPga, 1 - eta) * rEff) / (q0Path * vsEff));
    const anelPgv = Math.exp(-(Math.PI * Math.pow(fPgv, 1 - eta) * rEff) / (q0Path * vsEff));

    const baseSub = (sub.weight / wNorm) * radFactor * dirFactor * geomSpread;
    const subPga = baseSub * anelPga * qWedgePga;
    const subPgv = baseSub * anelPgv * qWedgePgv;
    totalEnergyPga += subPga * subPga;
    totalEnergyPgv += subPgv * subPgv;
  }

  const pgaG = Math.min(0.48, 0.041 * momentScale * Math.sqrt(totalEnergyPga) * siteAmp);
  const pgaForPgvG = Math.min(0.48, 0.041 * momentScale * Math.sqrt(totalEnergyPgv) * siteAmp);
  const pgvCms = (Math.max(0.005, pgaForPgvG * 981.0) / (2 * Math.PI)) * tEffSec;
  const msk = computeWGRW12Intensity(pgaG, pgvCms);

  const avgTrans = wSum > 0 ? wTransSum / wSum : 1;
  const avgWedgeKm = wSum > 0 ? wKmSum / wSum : 0;

  return {
    pgaG,
    pgvCms,
    msk,
    dist3DKm: minDist3D,
    qTransmission: avgTrans,
    wedgePathKm: avgWedgeKm,
    absorbedPct: Math.round((1 - avgTrans) * 100),
  };
}

// Pre-compute static ray/radiation/Q-wedge terms ONCE on earthquake switch (0 ray-marching at 60 FPS!)
export function buildCitySeismicCache(quake, lat, lon) {
  const momentScale = getMomentScale(quake.mw, quake.depthKm, quake.isCrustal);
  const siteAmp = getSiteAmplification(lat, lon, quake.mw, quake.isCrustal);
  const dstWorld = geoToWorld(lat, lon, 0);
  const vrRatio = getDirectivityVrRatio(quake);
  const rFiniteSat = getFiniteFaultSatKm(quake);
  const { fPga } = getDominantWaveParams(quake.mw, siteAmp);
  const eta = 0.62;
  const vsEff = quake.isCrustal ? 3.55 : 4.25;

  let wNormSq = 0;
  for (let i = 0; i < quake.subEvents.length; i++) {
    wNormSq += quake.subEvents[i].weight * quake.subEvents[i].weight;
  }
  const wNorm = Math.sqrt(Math.max(1e-6, wNormSq));

  const subTerms = quake.subEvents.map((sub, i) => {
    const srcWorld = geoToWorld(sub.lat, sub.lon, sub.depthKm);
    const qInfo = quake.isCrustal
      ? { transmission: 1.0, wedgePathKm: 0, absorbedPct: 0 }
      : compute3DRayQAttenuation(srcWorld, dstWorld, 16);

    const dx = (lon - sub.lon) * KM_PER_DEG_LON;
    const dy = (lat - sub.lat) * KM_PER_DEG_LAT;
    const dz = Math.max(8.0, sub.depthKm);
    const r = Math.hypot(dx, dy, dz);
    const rSat = Math.hypot(r, rFiniteSat);
    const gammaENU = [dx / r, dy / r, dz / r];

    const { tP, tS } = computeSnellTravelTimes(srcWorld, dstWorld, MOHO_KM, qInfo.wedgePathKm);
    const { Rp, Rs, pPolSurfENU, sPolENU, radialUnit } = computeRadiation(
      quake.strikeDeg,
      quake.dipDeg,
      quake.rakeDeg,
      gammaENU
    );
    const dirFactor = computeDirectivity(gammaENU, sub.dirENU, vrRatio);
    const geomSpread = computeTrilinearSpreading(rSat, quake.isCrustal);
    const q0Path = getPathHarmonicQ0(sub.lat, sub.lon, lat, lon) * (quake.isCrustal ? 0.62 : 1.0);
    const rEff = Math.max(0, r - (quake.isCrustal ? 20.0 : 100.0));
    const anelPga = Math.exp(-(Math.PI * Math.pow(fPga, 1 - eta) * rEff) / (q0Path * vsEff));

    const qTransP = Math.pow(qInfo.transmission, 0.48);
    const qTransS = qInfo.transmission;
    const baseAmp = 0.041 * momentScale * (sub.weight / wNorm) * geomSpread * anelPga * siteAmp;

    // Smaller Mw quakes have slightly higher corner frequency & shorter coda than Mw 7.4+ giants
    const freqBoost = quake.mw < 6.4 ? 1.28 : 1.0;
    const codaScale = quake.mw < 6.4 ? 0.65 : 1.0;

    return {
      idx: i,
      arrP: sub.t0 + tP,
      arrS: sub.t0 + tS,
      pPolSurfENU,
      sPolENU,
      radialUnit,
      pGain: baseAmp * qTransP * 0.34 * (0.30 + 0.70 * Rp) * dirFactor,
      sGain: baseAmp * qTransS * (0.58 + 0.42 * Rs) * dirFactor,
      qTransS,
      codaTau: (5.5 + (siteAmp - 1.0) * 14.0) * codaScale,
      sFreq: (siteAmp > 1.30 ? 4.2 : 5.6) * (0.55 + 0.45 * qTransS) * freqBoost,
      isTrigger: !!sub.isTrigger,
    };
  });

  const mainTerm = subTerms.find((t) => !t.isTrigger) || subTerms[0];
  return {
    subTerms,
    tP: mainTerm.arrP,
    tS: mainTerm.arrS,
  };
}

export function evaluateCachedShaking(cache, tSec) {
  if (tSec <= 0 || !cache) {
    return { pAmp: 0, sAmp: 0, total: 0, vecENU: [0, 0, 0], horizMag: 0, vertMag: 0 };
  }

  let pScalar = 0;
  let sScalar = 0;
  let eSum = 0;
  let nSum = 0;
  let uSum = 0;

  const terms = cache.subTerms;
  for (let i = 0; i < terms.length; i++) {
    const tr = terms[i];
    if (tSec > tr.arrP) {
      const dtP = tSec - tr.arrP;
      const pEnv = Math.min(1, dtP / 0.85) * Math.exp(-dtP / 4.0);
      const pOsc = Math.sin(dtP * 11.5 + tr.idx * 1.7) * 0.65 + Math.sin(dtP * 18.2) * 0.35;
      const pVal = tr.pGain * pEnv * pOsc;
      pScalar += pVal;
      eSum += tr.pPolSurfENU[0] * pVal;
      nSum += tr.pPolSurfENU[1] * pVal;
      uSum += tr.pPolSurfENU[2] * pVal;
    }
    if (tSec > tr.arrS) {
      const dtS = tSec - tr.arrS;
      const sEnv = Math.min(1, dtS / 1.35) * Math.exp(-dtS / tr.codaTau);
      const sOsc =
        Math.sin(dtS * tr.sFreq + tr.idx * 2.1) * 0.68 +
        Math.cos(dtS * (tr.sFreq * 1.65) + tr.idx) * 0.32 * tr.qTransS;
      const sVal = tr.sGain * sEnv * sOsc;
      sScalar += sVal;
      eSum += tr.sPolENU[0] * sVal;
      nSum += tr.sPolENU[1] * sVal;
      uSum += tr.sPolENU[2] * sVal;

      // Basin/crustal Rayleigh surface-wave coda (phase-shifted radial-vertical elliptical sway along Vrancea axis!)
      const rEnv = Math.min(1, Math.max(0, (dtS - 1.2) / 2.2)) * Math.exp(-dtS / (tr.codaTau * 1.15));
      const rRad = tr.sGain * 0.28 * rEnv * Math.cos(dtS * tr.sFreq * 0.82 + tr.idx);
      const rVert = tr.sGain * 0.16 * rEnv * Math.sin(dtS * tr.sFreq * 0.82 + tr.idx);
      eSum += tr.radialUnit[0] * rRad;
      nSum += tr.radialUnit[1] * rRad;
      uSum += rVert;
    }
  }

  return {
    pAmp: pScalar,
    sAmp: sScalar,
    total: pScalar + sScalar,
    vecENU: [eSum, nSum, uSum],
    horizMag: Math.hypot(eSum, nSum),
    vertMag: Math.abs(uSum),
  };
}

export function formatMSK(msk) {
  if (msk >= 8.75) return 'IX';
  if (msk >= 8.25) return 'VIII–IX';
  if (msk >= 7.75) return 'VIII';
  if (msk >= 7.25) return 'VII–VIII';
  if (msk >= 6.75) return 'VII';
  if (msk >= 6.25) return 'VI–VII';
  if (msk >= 5.5) return 'VI';
  if (msk >= 4.5) return 'V';
  if (msk >= 3.5) return 'IV';
  if (msk >= 2.5) return 'III';
  if (msk >= 1.65) return 'II';
  return 'I';
}
