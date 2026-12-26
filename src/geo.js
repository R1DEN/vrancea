// Scale-accurate geographic projection, Natural Earth 1:10m borders, Carpathian relief,
// and the unified 3D Transylvanian Back-Arc Low-Q Asthenospheric Wedge field.
// True 1:1 horizontal-to-vertical scale: 1 scene unit = 10 km.

export {
  ROMANIA_POLYGONS,
  MOLDOVA_POLYGONS,
  NEIGHBOR_LINES,
  RIVER_LINES,
} from './borders.js';

export const ORIGIN_LAT = 45.70;
export const ORIGIN_LON = 26.70;
export const KM_PER_DEG_LAT = 111.132;
export const KM_PER_DEG_LON = 111.320 * Math.cos((ORIGIN_LAT * Math.PI) / 180); // ~77.74 km/deg
export const KM_TO_SCENE = 0.1; // 10 km per scene unit

// Convert (lat, lon, depthKm) to Three.js world coordinates:
// +X = East, +Y = Up (negative = depth), -Z = North
export function geoToWorld(lat, lon, depthKm = 0) {
  const xKm = (lon - ORIGIN_LON) * KM_PER_DEG_LON;
  const zKm = -(lat - ORIGIN_LAT) * KM_PER_DEG_LAT;
  const yKm = -depthKm;
  return {
    x: xKm * KM_TO_SCENE,
    y: yKm * KM_TO_SCENE,
    z: zKm * KM_TO_SCENE,
  };
}

export function worldToGeo(x, z) {
  const lon = ORIGIN_LON + (x / KM_TO_SCENE) / KM_PER_DEG_LON;
  const lat = ORIGIN_LAT - (z / KM_TO_SCENE) / KM_PER_DEG_LAT;
  return { lat, lon };
}

export function distanceKm(lat1, lon1, lat2, lon2) {
  const dx = (lon2 - lon1) * KM_PER_DEG_LON;
  const dy = (lat2 - lat1) * KM_PER_DEG_LAT;
  return Math.hypot(dx, dy);
}

// Carpathian Arc crestline (for topographic ridge & tectonic context)
export const CARPATHIAN_ARC = [
  [47.92, 24.48], [47.55, 25.05], [47.15, 25.52], [46.75, 25.85],
  [46.35, 26.15], [45.95, 26.35], [45.60, 26.25], [45.45, 25.75],
  [45.50, 25.15], [45.55, 24.55], [45.45, 23.80], [45.35, 23.05],
  [45.10, 22.45],
];

// Călimani–Gurghiu–Harghita Neogene-Quaternary volcanic arc (sits directly atop the Low-Q upwelling)
export const HARGHITA_VOLCANIC_ARC = [
  [47.12, 25.18], [46.82, 25.28], [46.50, 25.55], [46.22, 25.78], [46.12, 25.88],
];

export const CITIES = [
  {
    id: 'bucharest',
    name: 'Bucharest',
    country: 'RO',
    lat: 44.4268,
    lon: 26.1025,
    primary: true,
    siteAmp: 1.48,
    basinNote: 'Deep soft Quaternary sediments amplify long-period S-waves',
  },
  {
    id: 'chisinau',
    name: 'Chișinău',
    country: 'MD',
    lat: 47.0105,
    lon: 28.8638,
    primary: true,
    siteAmp: 1.32,
    basinNote: 'NE along-strike corridor + Bîc River valley clay-silt amplification',
  },
  {
    id: 'cluj',
    name: 'Cluj-Napoca',
    country: 'RO',
    lat: 46.7712,
    lon: 23.6236,
    primary: true,
    isShieldedRef: true,
    siteAmp: 0.88,
    basinNote: 'Behind Transylvanian Low-Q asthenospheric wedge — shielded from high-freq S-waves',
  },
  {
    id: 'focsani',
    name: 'Focșani',
    country: 'RO',
    lat: 45.6967,
    lon: 27.1833,
    primary: false,
    siteAmp: 1.35,
    basinNote: 'Focșani Neogene foredeep depression',
  },
  {
    id: 'iasi',
    name: 'Iași',
    country: 'RO',
    lat: 47.1585,
    lon: 27.6014,
    primary: false,
    siteAmp: 1.22,
    basinNote: 'NE extra-Carpathian corridor',
  },
  {
    id: 'ploiesti',
    name: 'Ploiești',
    country: 'RO',
    lat: 44.9462,
    lon: 26.0254,
    primary: false,
    siteAmp: 1.26,
    basinNote: 'SW foreland corridor toward Bucharest',
  },
  {
    id: 'brasov',
    name: 'Brașov',
    country: 'RO',
    lat: 45.6427,
    lon: 25.5887,
    primary: false,
    siteAmp: 0.94,
    basinNote: 'Inner Carpathian bend — edge of Low-Q back-arc transition',
  },
  {
    id: 'constanta',
    name: 'Constanța',
    country: 'RO',
    lat: 44.1598,
    lon: 28.6348,
    primary: false,
    siteAmp: 1.04,
    basinNote: 'Dobrogea basement',
  },
  {
    id: 'balti',
    name: 'Bălți',
    country: 'MD',
    lat: 47.7617,
    lon: 27.9289,
    primary: false,
    siteAmp: 1.12,
    basinNote: 'Northern Moldova platform',
  },
  {
    id: 'cahul',
    name: 'Cahul',
    country: 'MD',
    lat: 45.9042,
    lon: 28.1992,
    primary: false,
    siteAmp: 1.24,
    basinNote: 'Southern Moldova',
  },
  {
    id: 'timisoara',
    name: 'Timișoara',
    country: 'RO',
    lat: 45.7489,
    lon: 21.2087,
    primary: false,
    siteAmp: 0.88,
    basinNote: 'Far west behind Carpathian back-arc',
  },
  {
    id: 'odesa',
    name: 'Odesa',
    country: 'UA',
    lat: 46.4825,
    lon: 30.7233,
    primary: false,
    siteAmp: 1.12,
    basinNote: 'Black Sea / East European Platform — felt MSK VI–VII in 1940',
  },
  {
    id: 'sofia',
    name: 'Sofia',
    country: 'BG',
    lat: 42.6977,
    lon: 23.3219,
    primary: false,
    siteAmp: 1.08,
    basinNote: 'SW Balkan foreland — felt MSK V–VI in 1940 & 1977',
  },
  {
    id: 'kyiv',
    name: 'Kyiv',
    country: 'UA',
    lat: 50.4501,
    lon: 30.5234,
    primary: false,
    siteAmp: 1.05,
    basinNote: 'East European Craton — ~600 km NE, felt MSK V in 1940',
  },
  {
    id: 'belgrade',
    name: 'Belgrade',
    country: 'RS',
    lat: 44.7866,
    lon: 20.4489,
    primary: false,
    siteAmp: 0.96,
    basinNote: 'Pannonian / Balkan margin west of Carpathians',
  },
  {
    id: 'istanbul',
    name: 'Istanbul',
    country: 'TR',
    lat: 41.0082,
    lon: 28.9784,
    primary: false,
    siteAmp: 1.06,
    basinNote: 'Bosphorus (~530 km SSE) — felt MSK V–VI in 1940 & 1977',
  },
  {
    id: 'athens',
    name: 'Athens',
    country: 'GR',
    lat: 37.9838,
    lon: 23.7275,
    primary: false,
    siteAmp: 1.02,
    basinNote: 'Southern felt limit (~900 km SSW) in 1940',
  },
  {
    id: 'moscow',
    name: 'Moscow',
    country: 'RU',
    lat: 55.7558,
    lon: 37.6173,
    primary: false,
    siteAmp: 1.04,
    basinNote: 'East European Craton (~1,350 km NE) — historic 1940 MSK III–IV limit!',
  },
  {
    id: 'warsaw',
    name: 'Warsaw',
    country: 'PL',
    lat: 52.2297,
    lon: 21.0122,
    primary: false,
    siteAmp: 0.94,
    basinNote: 'NW continental margin (~840 km NW, shielded by back-arc)',
  },
  {
    id: 'budapest',
    name: 'Budapest',
    country: 'HU',
    lat: 47.4979,
    lon: 19.0402,
    primary: false,
    siteAmp: 0.92,
    basinNote: 'Pannonian Basin behind Transylvanian Low-Q wedge',
  },
];

// ============================================================================
// UNIFIED 3D TRANSYLVANIAN BACK-ARC LOW-Q ASTHENOSPHERIC WEDGE MODEL
// Shared mathematically between JS ray-tracing, 3D isosurface mesh sculpting,
// and GLSL wavefront/terrain shaders so visual geometry == physical shielding.
// ============================================================================
// Modeled after Martin et al. (2006), Popa et al. (2005), Russo et al. (2005):
// Hot, upwelling, high-attenuation (Q_s ~ 50-80 vs ~450 in foreland) asthenospheric
// dome nestled inside the concave Carpathian bend beneath Harghita-Călimani & the
// Transylvanian Basin, from ~36 km (Moho) down to ~190 km depth.

export const Q_WEDGE_LOBES = [
  // Lobe 1: Harghita-Covasna upwelling right behind (NW of) the Vrancea slab
  { cx: -8.9, cy: -8.6, cz: -5.0, rx: 6.2, ry: 5.0, rz: 6.6, w: 1.05 },
  // Lobe 2: Central Transylvanian Basin asthenospheric dome
  { cx: -16.7, cy: -10.2, cz: -8.3, rx: 9.2, ry: 5.6, rz: 7.4, w: 0.94 },
  // Lobe 3: Călimani-Bistrița northern inner-Carpathian arc upwelling
  { cx: -12.0, cy: -9.8, cz: -14.4, rx: 6.6, ry: 5.0, rz: 6.2, w: 0.88 },
  // Lobe 4: Southern Transylvania / Banat back-arc transition (moderate shielding toward Timișoara)
  { cx: -21.5, cy: -10.4, cz: -1.6, rx: 10.5, ry: 5.8, rz: 6.5, w: 0.48 },
];

// Smoothstep utility
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Evaluate normalized Low-Q asthenospheric anomaly density [0..1] at scene coords (x, y, z)
// (1 scene unit = 10 km; y <= 0 is depth below surface)
export function evaluateQWedgeDensity(x, y, z) {
  // Strictly confined below crustal Moho (~32-42 km) and above ~205 km
  const topMask = smoothstep(-2.4, -4.4, y);
  const botMask = smoothstep(-20.5, -15.5, y);
  const depthMask = topMask * botMask;
  if (depthMask <= 0.001) return 0.0;

  // Exclude the cold Vrancea slab core on the SE side so the hot wedge wraps tightly
  // around the NW flank of the slab (plane normal pointing NW: (-0.78, 0, -0.625))
  const nwDistFromSlab = (x - -2.2) * -0.78 + (z - -0.6) * -0.625;
  const slabCarve = smoothstep(-0.8, 3.2, nwDistFromSlab);
  if (slabCarve <= 0.001) return 0.0;

  let field = 0.0;
  for (let i = 0; i < Q_WEDGE_LOBES.length; i++) {
    const l = Q_WEDGE_LOBES[i];
    const dx = (x - l.cx) / l.rx;
    const dy = (y - l.cy) / l.ry;
    const dz = (z - l.cz) / l.rz;
    const d2 = dx * dx + dy * dy + dz * dz;
    field += l.w * Math.exp(-d2 * 1.15);
  }

  return Math.min(1.0, field * depthMask * slabCarve);
}

// ============================================================================
// REALISTIC LAYERED VELOCITY MODEL (HAUSER ET AL. / IASP91) & EXACT SNELL RAY TRACER
// ============================================================================
// Velocity increases with depth (sediments -> upper crust -> lower crust -> Moho -> mantle).
// By Snell's Law (p = sin(i)/v(z) = const), upward rays stay DEEPER in the fast mantle
// and curve CONCAVE-UPWARD, bending sharply STEEP/NEAR-VERTICAL through crust & sediments!

export function getLayeredVsKmS(depthKm, mohoKm = 38.0) {
  const z = Math.max(0, depthKm);
  // Smooth sedimentary cover (0..4 km): 1.55 -> 3.15 km/s
  const sedBlend = smoothstep(0.0, 4.5, z);
  const vUpper = 1.55 + 1.65 * sedBlend; // 1.55 -> 3.20 km/s
  // Mid-to-lower crust gradient (4.5..mohoKm): 3.20 -> 3.85 km/s
  const crustGrad = 0.65 * smoothstep(4.5, mohoKm - 2.0, z);
  const vCrust = vUpper + crustGrad;
  // Sharp Moho velocity jump into upper mantle (3.85 -> 4.52 km/s + gentle depth gradient)
  const mohoBlend = smoothstep(mohoKm - 2.5, mohoKm + 2.5, z);
  const vMantle = 4.52 + Math.max(0, z - mohoKm) * 0.0014;
  return vCrust * (1 - mohoBlend) + vMantle * mohoBlend;
}

export function getLayeredVpKmS(depthKm, mohoKm = 38.0) {
  const z = Math.max(0, depthKm);
  const sedBlend = smoothstep(0.0, 4.5, z);
  const vUpper = 2.95 + 2.85 * sedBlend; // 2.95 -> 5.80 km/s
  const crustGrad = 1.00 * smoothstep(4.5, mohoKm - 2.0, z);
  const vCrust = vUpper + crustGrad; // -> 6.80 km/s
  const mohoBlend = smoothstep(mohoKm - 2.5, mohoKm + 2.5, z);
  const vMantle = 8.05 + Math.max(0, z - mohoKm) * 0.0024;
  return vCrust * (1 - mohoBlend) + vMantle * mohoBlend;
}

// Exact 1D Snell's Law ray shooter from srcWorld (depth > 0) to dstWorld (surface).
// Solves X(p) = integral_0^zSrc (p*v(z) / sqrt(1 - p^2 v(z)^2)) dz = horizKm via binary search!
// Returns { points, arrivalAngleDeg, takeoffAngleDeg, travelTimeS, travelTimeP, pParam }.
export function traceSnellRay(srcWorld, dstWorld, mohoKm = 38.0, steps = 36) {
  const dx = dstWorld.x - srcWorld.x;
  const dz = dstWorld.z - srcWorld.z;
  const horizScene = Math.hypot(dx, dz);
  const horizKm = horizScene / KM_TO_SCENE;
  const srcDepthKm = Math.max(4.0, -srcWorld.y / KM_TO_SCENE);

  // Pre-sample depth grid & velocity along z from srcDepthKm -> 0 (surface)
  const n = steps;
  const zArr = new Float64Array(n + 1);
  const vSArr = new Float64Array(n + 1);
  const vPArr = new Float64Array(n + 1);
  let vMaxS = 0;

  // Slightly denser sampling near crust/Moho/sediments using non-uniform power spacing
  for (let i = 0; i <= n; i++) {
    const f = i / n; // 0 = source, 1 = surface
    const z = srcDepthKm * Math.pow(1 - f, 1.35);
    zArr[i] = z;
    const vs = getLayeredVsKmS(z, mohoKm);
    vSArr[i] = vs;
    vPArr[i] = getLayeredVpKmS(z, mohoKm);
    if (vs > vMaxS) vMaxS = vs;
  }

  // Evaluate horizontal range X(p) for a given ray parameter p
  const rangeForP = (p) => {
    let xKm = 0;
    for (let i = 0; i < n; i++) {
      const dzStep = zArr[i] - zArr[i + 1];
      const vm = 0.5 * (vSArr[i] + vSArr[i + 1]);
      const sinI = Math.min(0.9992, p * vm);
      const cosI = Math.sqrt(Math.max(1e-6, 1 - sinI * sinI));
      xKm += dzStep * (sinI / cosI);
    }
    return xKm;
  };

  // Binary search for exact ray parameter p in [0, 0.998 / vMaxS]
  let pLo = 0.0;
  let pHi = 0.9985 / vMaxS;
  if (horizKm > 0.5) {
    for (let iter = 0; iter < 22; iter++) {
      const pMid = 0.5 * (pLo + pHi);
      if (rangeForP(pMid) < horizKm) pLo = pMid;
      else pHi = pMid;
    }
  }
  const p = horizKm > 0.5 ? 0.5 * (pLo + pHi) : 0;

  // Build exact concave-upward 3D Snell ray coordinates + exact travel times!
  const xKmArr = new Float64Array(n + 1);
  let xAcc = 0;
  let tS = 0;
  let tP = 0;
  const pScaleP = p * (vSArr[0] / vPArr[0]); // approximate matched P ray parameter

  for (let i = 0; i < n; i++) {
    const dzStep = zArr[i] - zArr[i + 1];
    const vmS = 0.5 * (vSArr[i] + vSArr[i + 1]);
    const vmP = 0.5 * (vPArr[i] + vPArr[i + 1]);
    const sinIS = Math.min(0.9992, p * vmS);
    const cosIS = Math.sqrt(Math.max(1e-6, 1 - sinIS * sinIS));
    const dsS = dzStep / cosIS;
    xAcc += dzStep * (sinIS / cosIS);
    xKmArr[i + 1] = xAcc;
    tS += dsS / vmS;

    const sinIP = Math.min(0.998, pScaleP * vmP);
    const cosIP = Math.sqrt(Math.max(1e-6, 1 - sinIP * sinIP));
    tP += (dzStep / cosIP) / vmP;
  }

  const extraKm = Math.max(0, horizKm - xAcc);
  const vMantleS = getLayeredVsKmS(Math.max(srcDepthKm, mohoKm + 4), mohoKm);
  const vMantleP = getLayeredVpKmS(Math.max(srcDepthKm, mohoKm + 4), mohoKm);
  if (extraKm > 0.1) {
    // Critical-angle Moho head wave (Pn / Sn): glides horizontally along top of fast mantle
    // before refracting steeply upward through the crust & sediments!
    tS += extraKm / vMantleS;
    tP += extraKm / vMantleP;
  }

  const xScale = extraKm > 0.1 ? 1.0 : (xAcc > 1e-4 ? horizKm / xAcc : 0);
  const dirX = horizScene > 1e-5 ? dx / horizScene : 0;
  const dirZ = horizScene > 1e-5 ? dz / horizScene : 0;

  const points = [];
  if (extraKm > 0.1) {
    // 6 points along the Moho head-wave segment, then the steep upward refracted crustal leg
    const headSteps = 6;
    for (let k = 0; k < headSteps; k++) {
      const hScene = (k / headSteps) * extraKm * KM_TO_SCENE;
      points.push({
        x: srcWorld.x + dirX * hScene,
        y: -srcDepthKm * KM_TO_SCENE,
        z: srcWorld.z + dirZ * hScene,
        frac: (k / (headSteps + n)),
      });
    }
    for (let i = 0; i <= n; i++) {
      const hScene = (extraKm + xKmArr[i]) * KM_TO_SCENE;
      const yScene = i === n ? dstWorld.y : -zArr[i] * KM_TO_SCENE;
      points.push({
        x: srcWorld.x + dirX * hScene,
        y: yScene,
        z: srcWorld.z + dirZ * hScene,
        frac: (headSteps + i) / (headSteps + n),
      });
    }
  } else {
    for (let i = 0; i <= n; i++) {
      const frac = i / n;
      const hScene = xKmArr[i] * xScale * KM_TO_SCENE;
      const yScene = i === n ? dstWorld.y : -zArr[i] * KM_TO_SCENE;
      points.push({
        x: srcWorld.x + dirX * hScene,
        y: yScene,
        z: srcWorld.z + dirZ * hScene,
        frac,
      });
    }
  }

  const takeoffAngleDeg = (Math.asin(Math.min(1, p * vSArr[0])) * 180) / Math.PI;
  const arrivalAngleDeg = (Math.asin(Math.min(1, p * vSArr[n])) * 180) / Math.PI;

  return {
    points,
    takeoffAngleDeg,
    arrivalAngleDeg,
    travelTimeS: tS,
    travelTimeP: tP,
    pParam: p,
  };
}

// Fast approximate concave-upward Snell ray sample for quick 12-step terrain Q-integration
// (matches the exact traceSnellRay concave-upward curve without running a binary search per vertex!)
export function sampleCurvedRay(src, dst, u) {
  const srcDepth = Math.max(1.0, -src.y);
  // Concave-upward Snell curve: stays deeper in fast mantle, bends steeper upward in crust & sediments!
  // Horizontal advances faster early (mantle) and slows near surface (steep entry): h(u) = 1 - (1 - u)^1.55
  const hFrac = 1.0 - Math.pow(1.0 - u, 1.52);
  // Depth climbs steadily then steeply through crust
  const yFrac = Math.pow(u, 1.28);
  return {
    x: src.x + (dst.x - src.x) * hFrac,
    y: src.y + (dst.y - src.y) * yFrac,
    z: src.z + (dst.z - src.z) * hFrac,
  };
}

// Integrate 3D path attenuation t* = ∫ qDensity(p(s)) ds along the concave-upward Snell ray
export function compute3DRayQAttenuation(srcWorld, dstWorld, steps = 18) {
  let prev = sampleCurvedRay(srcWorld, dstWorld, 0);
  let integralScene = 0;
  let wedgePathScene = 0;
  let entryU = -1;
  let exitU = -1;

  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const cur = sampleCurvedRay(srcWorld, dstWorld, u);
    const mx = 0.5 * (prev.x + cur.x);
    const my = 0.5 * (prev.y + cur.y);
    const mz = 0.5 * (prev.z + cur.z);
    const ds = Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z);

    const qd = evaluateQWedgeDensity(mx, my, mz);
    integralScene += qd * ds;
    if (qd > 0.22) {
      wedgePathScene += ds;
      if (entryU < 0) entryU = u - 0.5 / steps;
      exitU = u;
    }
    prev = cur;
  }

  const transmission = Math.max(0.03, Math.exp(-integralScene * 0.102));
  const wedgePathKm = wedgePathScene / KM_TO_SCENE;
  const absorbedPct = Math.round((1 - transmission) * 100);

  return {
    transmission,
    wedgePathKm,
    absorbedPct,
    integralScene,
    entryU,
    exitU,
  };
}

// ============================================================================
// CARPATHIAN TOPOGRAPHY & SEDIMENTARY BASIN AMPLIFICATION
// ============================================================================

export function getElevationKm(lat, lon) {
  let elev = 0.10;

  let minArcDist = 999;
  for (let i = 0; i < CARPATHIAN_ARC.length - 1; i++) {
    const [aLat, aLon] = CARPATHIAN_ARC[i];
    const [bLat, bLon] = CARPATHIAN_ARC[i + 1];
    const d = pointToSegmentDistKm(lat, lon, aLat, aLon, bLat, bLon);
    if (d < minArcDist) minArcDist = d;
  }
  elev += 2.05 * Math.exp(-(minArcDist * minArcDist) / (36 * 36));

  // Apuseni Mountains
  const dApuseni = distanceKm(lat, lon, 46.55, 22.85);
  elev += 1.30 * Math.exp(-(dApuseni * dApuseni) / (44 * 44));

  // Transylvanian Plateau
  const dTrans = distanceKm(lat, lon, 46.40, 24.40);
  elev += 0.36 * Math.exp(-(dTrans * dTrans) / (105 * 105));

  // Moldavian Codrii hills
  const dCodrii = distanceKm(lat, lon, 47.12, 28.25);
  elev += 0.26 * Math.exp(-(dCodrii * dCodrii) / (82 * 82));

  // Black Sea basin (bounded by Dobrogea/Bulgaria W, Crimea/Odesa N, Anatolia S)
  if (lon > 28.4 && lat > 41.1 && lat < 46.15) {
    const seaBlend =
      Math.min(1, (lon - 28.4) / 0.65) *
      Math.min(1, (46.15 - lat) / 0.75) *
      Math.min(1, (lat - 41.1) / 0.55);
    elev *= 1 - seaBlend;
  }

  return Math.max(0, elev);
}

function pointToSegmentDistKm(pLat, pLon, aLat, aLon, bLat, bLon) {
  const px = (pLon - ORIGIN_LON) * KM_PER_DEG_LON;
  const py = (pLat - ORIGIN_LAT) * KM_PER_DEG_LAT;
  const ax = (aLon - ORIGIN_LON) * KM_PER_DEG_LON;
  const ay = (aLat - ORIGIN_LAT) * KM_PER_DEG_LAT;
  const bx = (bLon - ORIGIN_LON) * KM_PER_DEG_LON;
  const by = (bLat - ORIGIN_LAT) * KM_PER_DEG_LAT;
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  let t = len2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

export function getSiteAmplification(lat, lon, mw = 6.5, isCrustal = false) {
  // Long-period resonance ramp: 0 for high-freq moderate shocks (Mw <= 5.6),
  // 1 for large long-period Vrancea events (Mw >= 7.1, corner period ~1.2-1.8s).
  // Matches Oth et al. (2008), Sokolov et al. (2008), and Manea et al. (2022).
  const lpFactor = smoothstep(5.6, 7.1, mw);
  let amp = 1.0;

  // 1. Bucharest / Moesian soft Quaternary basin (T0 ~1.4-1.6s):
  //    Weak high-freq PGA (kappa0 soft-clay damping) -> strong 1.5s resonance at Mw 6.9-7.7!
  const dBuc = distanceKm(lat, lon, 44.45, 26.15);
  amp += (0.04 + 0.34 * lpFactor) * Math.exp(-(dBuc * dBuc) / (74 * 74));

  // 2. Focșani deep 12-18 km Neogene foredeep (Oth et al. 2008 BSSA):
  //    Low-Q sediments damp high-freq PGA near-neutral instead of forming an artificial bullseye;
  //    mild long-period basin trapping activates only for Mw 7+ shocks.
  const dFoc = distanceKm(lat, lon, 45.70, 27.25);
  amp += (-0.05 + 0.18 * lpFactor) * Math.exp(-(dFoc * dFoc) / (50 * 50));

  // 3. Chișinău localized Bîc River valley & loess/Sarmatian site amplification
  const dChi = distanceKm(lat, lon, 47.01, 28.86);
  amp += (0.12 + 0.10 * lpFactor) * Math.exp(-(dChi * dChi) / (34 * 34));

  // 4. Iași localized Bahlui River alluvial basin (documented microzonation site)
  const dIasi = distanceKm(lat, lon, 47.16, 27.60);
  amp += (0.14 + 0.12 * lpFactor) * Math.exp(-(dIasi * dIasi) / (36 * 36));

  // 5. Cold High-Velocity Vrancea Slab Waveguide along N35°E / S35°W strike
  //    (Popa et al. 2005; Russo et al. 2005; Martin et al. 2006) — active within ~500 km of slab,
  //    smoothly handing off to continental lithospheric Q0 provinces at regional distances!
  if (!isCrustal) {
    const dxE = (lon - ORIGIN_LON) * KM_PER_DEG_LON;
    const dyN = (lat - ORIGIN_LAT) * KM_PER_DEG_LAT;
    const alongStrike = dxE * 0.574 + dyN * 0.819; // N35°E unit vector
    const crossStrike = dxE * 0.819 - dyN * 0.574;
    const absAlong = Math.abs(alongStrike);
    const guideEnv =
      smoothstep(35, 130, absAlong) *
      (1.0 - smoothstep(420, 760, absAlong)) *
      Math.exp(-(crossStrike * crossStrike) / (140 * 140));
    amp *= 1.0 + 0.16 * guideEnv;
  }

  return Math.max(0.75, Math.min(1.65, amp));
}

// ============================================================================
// CONTINENTAL LITHOSPHERIC 1-Hz Q0 PROVINCES (Mitchell, Cong & Ekström 2008)
// Separated cleanly from the 3D Transylvanian mantle wedge (zero double-counting!)
// ============================================================================
export function getRegionalQ0(lat, lon) {
  let q0 = 420.0; // Moesian / Balkan / Western Black Sea foreland baseline

  const dxE = (lon - ORIGIN_LON) * KM_PER_DEG_LON;
  const dyN = (lat - ORIGIN_LAT) * KM_PER_DEG_LAT;
  const neDist = dxE * 0.58 + dyN * 0.81; // N35°E into Moldova, Ukraine, Russia
  const nwDist = -dxE * 0.78 + dyN * 0.62; // NW across Carpathians

  // 1. East European Craton / Ukrainian Shield (NE): cold rigid Archean/Proterozoic lithosphere (Q0 ~ 615)
  const cratonMask = smoothstep(50, 260, neDist) * (1.0 - smoothstep(120, 320, nwDist));
  q0 += 195.0 * cratonMask;

  // 2. Pannonian Basin (Hungary/Budapest/Slovakia — strictly west of Apuseni Mts, lon < 22.5°E)
  //    Hot, thin (~24 km) extensional back-arc crust (Q0 ~ 130). Does NOT overlap Cluj!
  const dPann = Math.hypot(
    ((lon - 19.1) * KM_PER_DEG_LON) / 245.0,
    ((lat - 47.0) * KM_PER_DEG_LAT) / 200.0
  );
  const pannMask = Math.exp(-dPann * dPann * 1.25);
  q0 = q0 * (1.0 - 0.66 * pannMask) + 130.0 * (0.66 * pannMask);

  // 3. Aegean / Hellenic Back-Arc (far S < 41.8°N, strictly west of Thrace/Istanbul 27.8°E): hot stretched crust (Q0 ~ 145)
  const aegeanMask = smoothstep(41.8, 38.8, lat) * smoothstep(27.8, 25.0, lon);
  q0 = q0 * (1.0 - 0.65 * aegeanMask) + 145.0 * (0.65 * aegeanMask);

  return q0;
}

// Harmonic path-averaged 1-Hz Q0 along the great-circle path from source to site (6 samples)
export function getPathHarmonicQ0(srcLat, srcLon, dstLat, dstLon) {
  let invQSum = 0;
  const n = 6;
  for (let i = 1; i <= n; i++) {
    const u = (i - 0.5) / n;
    invQSum += 1.0 / getRegionalQ0(srcLat + (dstLat - srcLat) * u, srcLon + (dstLon - srcLon) * u);
  }
  return n / invQSum;
}
