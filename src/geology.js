// Procedural tomographic 3D geometry builders for:
// 1. The SINGLE, fixed, complex 3D Vrancea subducted lithospheric slab (52-285 km depth)
//    aligned so ALL 1940, 1977 (F, S1-S3), 1986, and 1990 hypocenters sit accurately inside
//    the brittle seismogenic core (70-175 km), with seamless circumferential normals.
// 2. Background Vrancea intermediate-depth seismicity nest inside the slab core.
// 3. Seamless, geodesic-sculpted 3D Transylvanian Back-Arc Low-Q Asthenospheric Wedge
//    isosurfaces (welded IcosahedronGeometry -> ZERO UV seam split, ZERO pole pinch!).
// 4. Real undulating Carpathian/Transylvanian/Foreland Moho depth function (Hauser et al. 2007).
// 5. Shared GLSL code for true 3D ray-marched Q attenuation & Moho/LVZ non-spherical wavefronts.

import * as THREE from 'three';
import {
  ORIGIN_LAT,
  ORIGIN_LON,
  KM_PER_DEG_LAT,
  KM_PER_DEG_LON,
  KM_TO_SCENE,
  distanceKm,
  evaluateQWedgeDensity,
} from './geo.js';

// Real regional Moho depth in km (Hauser et al., 2001/2007 VRANCEA'99/'01 refraction profiles):
// - Transylvanian Basin back-arc: thin crust (~30-32 km) above upwelling hot asthenosphere
// - SE Carpathians & Focșani Foredeep: deep crustal root (~45-48 km)
// - Moesian Platform (Bucharest): ~34-36 km
// - East European / Moldavian Platform (Chișinău): ~39-42 km
export function getMohoDepthKm(lat, lon) {
  let depth = 36.5;

  // Deep Carpathian Bend & Focșani crustal root (+11 km -> ~47 km)
  const dRoot = distanceKm(lat, lon, 45.75, 26.65);
  depth += 10.5 * Math.exp(-(dRoot * dRoot) / (95 * 95));

  // Southern Carpathians root (+6 km)
  const dSCarp = distanceKm(lat, lon, 45.45, 24.40);
  depth += 6.0 * Math.exp(-(dSCarp * dSCarp) / (75 * 75));

  // Thin Transylvanian Basin back-arc crust (-6.5 km -> ~30-32 km!)
  const dTrans = distanceKm(lat, lon, 46.50, 24.45);
  depth -= 6.5 * Math.exp(-(dTrans * dTrans) / (115 * 115));

  // Thick cratonic East European / Moldavian Platform toward Chișinău (+4 km -> ~40 km)
  const dMold = distanceKm(lat, lon, 47.20, 28.60);
  depth += 4.0 * Math.exp(-(dMold * dMold) / (170 * 170));

  return Math.max(29.0, Math.min(48.5, depth));
}

// Shared GLSL functions matching geo.js evaluateQWedgeDensity() & layered Moho/LVZ velocity
export const GLSL_Q_WEDGE_CHUNK = /* glsl */ `
float evalQWedgeDensity(vec3 p) {
  float topMask = smoothstep(-2.4, -4.4, p.y);
  float botMask = smoothstep(-20.5, -15.5, p.y);
  float depthMask = topMask * botMask;
  if (depthMask <= 0.001) return 0.0;

  // Carve SE face to hug the NW flank of the cold Vrancea slab
  float nwDist = (p.x + 2.2) * -0.78 + (p.z + 0.6) * -0.625;
  float slabCarve = smoothstep(-0.8, 3.2, nwDist);
  if (slabCarve <= 0.001) return 0.0;

  float field = 0.0;
  {
    vec3 d = (p - vec3(-8.9, -8.6, -5.0)) / vec3(6.2, 5.0, 6.6);
    field += 1.05 * exp(-dot(d, d) * 1.15);
  }
  {
    vec3 d = (p - vec3(-16.7, -10.2, -8.3)) / vec3(9.2, 5.6, 7.4);
    field += 0.94 * exp(-dot(d, d) * 1.15);
  }
  {
    vec3 d = (p - vec3(-12.0, -9.8, -14.4)) / vec3(6.6, 5.0, 6.2);
    field += 0.88 * exp(-dot(d, d) * 1.15);
  }
  {
    vec3 d = (p - vec3(-21.5, -10.4, -1.6)) / vec3(10.5, 5.8, 6.5);
    field += 0.48 * exp(-dot(d, d) * 1.15);
  }

  return min(1.0, field * depthMask * slabCarve);
}

// Multi-layer 3D seismic velocity model in scene units/sec (1 unit = 10 km):
// Matches geo.js getLayeredVsKmS / getLayeredVpKmS + Vrancea fast slab + Transylvanian LVZ!
float evalVelocity3D(vec3 p, bool isP) {
  float depthKm = max(0.0, -p.y * 10.0);
  float sedBlend = smoothstep(0.0, 4.5, depthKm);
  float vUpper = isP ? (2.95 + 2.85 * sedBlend) : (1.55 + 1.65 * sedBlend);
  float crustGrad = (isP ? 1.00 : 0.65) * smoothstep(4.5, 36.0, depthKm);
  float vCrust = vUpper + crustGrad;
  float mohoBlend = smoothstep(35.5, 40.5, depthKm);
  float vMantle = isP
    ? (8.05 + max(0.0, depthKm - 38.0) * 0.0024)
    : (4.52 + max(0.0, depthKm - 38.0) * 0.0014);
  float vKmS = mix(vCrust, vMantle, mohoBlend);

  // Fast cold Vrancea slab waveguide (+4.5%)
  float inSlab = exp(-(p.x * p.x + p.z * p.z) / 16.0) *
                 smoothstep(-4.8, -7.0, p.y) * smoothstep(-26.0, -21.0, p.y);
  vKmS *= (1.0 + 0.045 * inSlab);

  // Slow hot Transylvanian Low-V / Low-Q mantle wedge (-4.5% P, -8.5% S)
  float qd = evalQWedgeDensity(p);
  vKmS *= (1.0 - (isP ? 0.045 : 0.085) * qd);

  return vKmS * 0.1; // scene units / sec
}

// TRUE 3D EIKONAL / SNELL'S LAW BENT-RAY WAVEFRONT TRACER (runs in vertex shader!)
// Solves dx/dt = v * k, dk/dt = -grad_perp(v) along 14 steps AND integrates Q-wedge attenuation
// along the exact curved ray in a single fast pass!
// Returns vec4(worldPos.xyz, qTransmission).
vec4 traceEikonalWavefront(vec3 origin, vec3 takeoffDir, float dt, bool isP, out vec3 outDir) {
  const int STEPS = 14;
  float h = dt / float(STEPS);
  vec3 pos = origin;
  vec3 k = normalize(takeoffDir);
  float qInteg = 0.0;
  float epsY = 0.18;

  for (int i = 0; i < STEPS; i++) {
    // Stop advancing rays once they break out past Earth's surface (y > 0.05)
    if (pos.y > 0.05) {
      pos += k * (evalVelocity3D(vec3(pos.x, 0.0, pos.z), isP) * h);
      continue;
    }

    float v = evalVelocity3D(pos, isP);
    // Vertical velocity gradient dv/dy (dominant Snell refraction at Moho & crust/sediments!)
    float vUp = evalVelocity3D(pos + vec3(0.0, epsY, 0.0), isP);
    float vDn = evalVelocity3D(pos - vec3(0.0, epsY, 0.0), isP);
    float dvdy = (vUp - vDn) / (2.0 * epsY);

    // Subtle lateral LVZ gradient dv/dx, dv/dz (bends rays around hot Transylvanian LVZ!)
    float epsH = 0.6;
    float dvdx = (evalVelocity3D(pos + vec3(epsH, 0.0, 0.0), isP) - evalVelocity3D(pos - vec3(epsH, 0.0, 0.0), isP)) / (2.0 * epsH);
    float dvdz = (evalVelocity3D(pos + vec3(0.0, 0.0, epsH), isP) - evalVelocity3D(pos - vec3(0.0, 0.0, epsH), isP)) / (2.0 * epsH);
    vec3 gradV = vec3(dvdx, dvdy, dvdz);

    // Eikonal ray bending: dk/dt = -(gradV - dot(k, gradV) * k)
    // Because velocity decreases going UP (dv/dy < 0), rays automatically curve CONCAVE-UPWARD
    // and bend STEEPLY VERTICAL as they cross the Moho, crust, and sedimentary layers!
    vec3 dkdt = -(gradV - dot(k, gradV) * k);
    vec3 kMid = normalize(k + dkdt * (0.5 * h));
    float ds = v * h;
    vec3 midPos = pos + kMid * (0.5 * ds);

    qInteg += evalQWedgeDensity(midPos) * ds;
    pos += kMid * ds;
    k = normalize(k + dkdt * h);
  }

  outDir = k;
  float qTrans = max(0.03, exp(-qInteg * 0.102));
  if (isP) qTrans = pow(qTrans, 0.45);
  return vec4(pos, qTrans);
}
`;

// ============================================================================
// 1. SINGLE COMPLEX 3D VRANCEA SLAB TOMOGRAPHIC GEOMETRY (52 km -> 285 km)
// Calibrated so ALL 1940, 1977 (F, S1-S3), 1986, and 1990 hypocenters lie
// accurately inside the 70-175 km cold brittle seismogenic core!
// ============================================================================

export function getSlabSliceParams(depthKm) {
  const u = Math.max(0, Math.min(1, (depthKm - 52) / (285 - 52)));

  // Steep ~76 deg NW dip from upper neck (52 km, under 45.72N, 26.82E)
  // down through core (115 km, under 45.64N, 26.64E) to near-vertical keel (285 km)
  const dipShiftNW = Math.pow(u, 0.85) * 3.6;
  const cx = 0.85 - dipShiftNW * 0.70 + Math.sin(u * Math.PI) * 0.25;
  const cz = 0.65 - dipShiftNW * 0.42 + (u - 0.30) * 0.55;
  const cy = -depthKm * KM_TO_SCENE;

  // Martin et al. (2006) clockwise depth twist of strike (~N38°E at top -> ~N18°E at 280 km)
  const strikeFromNorthDeg = 38 - u * 20;
  const strikeRad = (strikeFromNorthDeg * Math.PI) / 180;
  const sx = Math.sin(strikeRad);
  const sz = -Math.cos(strikeRad);
  const nx = Math.cos(strikeRad);
  const nz = Math.sin(strikeRad);

  // Along-strike half-length (km): ~100 km full length in seismogenic core (Koulakov et al. 2010)
  let halfLenKm;
  if (depthKm < 78) {
    const t = (depthKm - 52) / 26;
    halfLenKm = 24 + 26 * (t * t * (3 - 2 * t));
  } else if (depthKm < 175) {
    const t = (depthKm - 78) / 97;
    halfLenKm = 50 + 4 * Math.sin(t * Math.PI);
  } else {
    const t = (depthKm - 175) / 110;
    halfLenKm = 50 * Math.cos(t * Math.PI * 0.46);
  }

  // NW-SE half-thickness (km): thin necking top (~8 km half), robust ~18.5 km half (37 km thick) core
  let halfThickKm;
  if (depthKm < 80) {
    const t = (depthKm - 52) / 28;
    halfThickKm = 8.0 + 10.5 * (t * t * (3 - 2 * t));
  } else if (depthKm < 215) {
    const t = (depthKm - 80) / 135;
    halfThickKm = 18.5 + 2.5 * Math.sin(t * Math.PI);
  } else {
    const t = (depthKm - 215) / 70;
    halfThickKm = 18.5 * Math.cos(t * Math.PI * 0.47);
  }

  const topCap = depthKm < 58 ? Math.sqrt(Math.max(0.02, (depthKm - 51.5) / 6.5)) : 1.0;
  const botCap = depthKm > 266 ? Math.sqrt(Math.max(0.02, (285.5 - depthKm) / 19.5)) : 1.0;
  const capScale = Math.min(topCap, botCap);

  // Concave-NW Carpathian arc bend along strike
  const bendFactor = 0.068 * (1 - 0.45 * u);

  return {
    cx, cy, cz,
    sx, sz,
    nx, nz,
    halfLen: halfLenKm * KM_TO_SCENE * capScale,
    halfThick: halfThickKm * KM_TO_SCENE * capScale,
    bendFactor,
    depthKm,
  };
}

export function buildTomographicVranceaSlabGeometry() {
  const depthRings = 34;
  const radialSegs = 44;
  const minDepth = 52;
  const maxDepth = 285;

  const positions = [];
  const depthAttr = [];
  const coreAttr = [];
  const indices = [];

  for (let i = 0; i <= depthRings; i++) {
    const v = i / depthRings;
    const vSmooth = 0.5 - 0.5 * Math.cos(v * Math.PI);
    const depthKm = minDepth + vSmooth * (maxDepth - minDepth);
    const sl = getSlabSliceParams(depthKm);

    const core =
      Math.max(0, Math.min(1, (depthKm - 62) / 16)) *
      Math.max(0, Math.min(1, (190 - depthKm) / 22));

    for (let j = 0; j <= radialSegs; j++) {
      // Exact wrap at j === radialSegs so seam coordinates match bit-for-bit
      const theta = ((j % radialSegs) / radialSegs) * Math.PI * 2;
      const ca = Math.cos(theta);
      const sa = Math.sin(theta);

      const ripple =
        1.0 +
        0.048 * Math.sin(theta * 3 + depthKm * 0.045) +
        0.036 * Math.cos(theta * 2 - depthKm * 0.032) +
        0.025 * Math.sin(depthKm * 0.08 + ca * 2.0);

      const asym = 1.0 + 0.05 * ca * Math.sin((depthKm - 100) * 0.025);

      const localS = Math.sign(ca) * Math.pow(Math.abs(ca), 0.86) * sl.halfLen * ripple * asym;
      const localN = Math.sign(sa) * Math.pow(Math.abs(sa), 0.88) * sl.halfThick * ripple;
      const bendShiftN = -sl.bendFactor * (localS * localS);

      const x = sl.cx + sl.sx * localS + sl.nx * (localN + bendShiftN);
      const y = sl.cy;
      const z = sl.cz + sl.sz * localS + sl.nz * (localN + bendShiftN);

      positions.push(x, y, z);
      depthAttr.push(depthKm);
      coreAttr.push(core);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < depthRings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Seal top (52 km) and bottom (285 km) caps so the slab is a 100% watertight manifold solid!
  const topSlice = getSlabSliceParams(minDepth);
  const topCenterIdx = positions.length / 3;
  positions.push(topSlice.cx, topSlice.cy, topSlice.cz);
  depthAttr.push(minDepth);
  coreAttr.push(0);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(topCenterIdx, j + 1, j);
  }

  const botSlice = getSlabSliceParams(maxDepth);
  const botCenterIdx = positions.length / 3;
  positions.push(botSlice.cx, botSlice.cy, botSlice.cz);
  depthAttr.push(maxDepth);
  coreAttr.push(0);
  const lastRow = depthRings * stride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(botCenterIdx, lastRow + j, lastRow + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aDepthKm', new THREE.Float32BufferAttribute(depthAttr, 1));
  geo.setAttribute('aCore', new THREE.Float32BufferAttribute(coreAttr, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld circumferential seam normals (j=0 and j=radialSegs) so slab has ZERO shading seam!
  const norm = geo.attributes.normal;
  for (let i = 0; i <= depthRings; i++) {
    const i0 = i * stride;
    const i1 = i * stride + radialSegs;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;
  return geo;
}

// ============================================================================
// 2. BACKGROUND INTERMEDIATE-DEPTH SEISMICITY CLOUD (70 - 175 km)
// ============================================================================

export function buildBackgroundSeismicityGeometry(count = 250) {
  let seed = 19770304;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const isLower = rand() > 0.35;
    const meanD = isLower ? 140 : 94;
    const spreadD = isLower ? 19 : 13;
    const u1 = Math.max(1e-5, rand());
    const u2 = rand();
    const g = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const depthKm = Math.max(68, Math.min(178, meanD + g * spreadD));

    const sl = getSlabSliceParams(depthKm);
    const sFrac = (rand() * 2 - 1) * 0.78;
    const nFrac = (rand() * 2 - 1) * 0.62;
    const localS = sFrac * sl.halfLen;
    const localN = nFrac * sl.halfThick - sl.bendFactor * (localS * localS);

    positions[i * 3] = sl.cx + sl.sx * localS + sl.nx * localN;
    positions[i * 3 + 1] = sl.cy;
    positions[i * 3 + 2] = sl.cz + sl.sz * localS + sl.nz * localN;
    sizes[i] = 0.6 + rand() * 1.4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  return geo;
}

// ============================================================================
// 3. SEAMLESS GEODESIC 3D TRANSYLVANIAN LOW-Q ASTHENOSPHERIC WEDGE ISOSURFACE
// Built from a welded IcosahedronGeometry -> ZERO UV seam split, ZERO polar pinch!
// ============================================================================

function buildWeldedGeodesicSphere(detail = 4) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  const rawPos = raw.attributes.position;
  const uniqueVerts = [];
  const vertMap = new Map();
  const indices = [];

  for (let i = 0; i < rawPos.count; i++) {
    const x = rawPos.getX(i);
    const y = rawPos.getY(i);
    const z = rawPos.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = uniqueVerts.length / 3;
      uniqueVerts.push(x, y, z);
      vertMap.set(key, idx);
    }
    indices.push(idx);
  }
  raw.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(uniqueVerts, 3));
  geo.setIndex(indices);
  return geo;
}

export function buildOrganicQWedgeGeometry(isoThreshold = 0.25, detail = 4) {
  const center = new THREE.Vector3(-12.9, -9.6, -8.8);
  const geo = buildWeldedGeodesicSphere(detail);
  const pos = geo.attributes.position;

  const dir = new THREE.Vector3();
  const samplePt = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    dir.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();

    const anchor = center.clone();
    if (dir.z < -0.25) anchor.lerp(new THREE.Vector3(-12.0, -9.8, -13.6), (-dir.z - 0.25) * 0.7);
    if (dir.x > 0.25) anchor.lerp(new THREE.Vector3(-9.2, -8.8, -5.2), (dir.x - 0.25) * 0.75);
    if (dir.x < -0.25) anchor.lerp(new THREE.Vector3(-16.8, -10.2, -8.3), (-dir.x - 0.25) * 0.75);

    let rIn = 0.0;
    let rOut = 20.0;
    let foundOutside = false;

    for (let step = 1; step <= 26; step++) {
      const r = step * 0.85;
      samplePt.copy(anchor).addScaledVector(dir, r);
      const d = evaluateQWedgeDensity(samplePt.x, samplePt.y, samplePt.z);
      if (d < isoThreshold) {
        rOut = r;
        rIn = Math.max(0, r - 0.85);
        foundOutside = true;
        break;
      }
    }

    if (foundOutside) {
      for (let b = 0; b < 8; b++) {
        const rMid = 0.5 * (rIn + rOut);
        samplePt.copy(anchor).addScaledVector(dir, rMid);
        const d = evaluateQWedgeDensity(samplePt.x, samplePt.y, samplePt.z);
        if (d >= isoThreshold) rIn = rMid;
        else rOut = rMid;
      }
    }

    samplePt.copy(anchor).addScaledVector(dir, 0.5 * (rIn + rOut));
    pos.setXYZ(i, samplePt.x, samplePt.y, samplePt.z);
  }

  // Watertight Laplacian smoothing across welded geodesic topology -> buttery smooth, zero seams!
  smoothGeometry(geo, 3, 0.30);
  geo.computeVertexNormals();
  return geo;
}

function smoothGeometry(geo, iterations, lambda) {
  const pos = geo.attributes.position;
  const idx = geo.index;
  if (!idx) return;
  const n = pos.count;
  const neighbors = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    const b = idx.getX(i + 1);
    const c = idx.getX(i + 2);
    neighbors[a].add(b); neighbors[a].add(c);
    neighbors[b].add(a); neighbors[b].add(c);
    neighbors[c].add(a); neighbors[c].add(b);
  }

  const tmp = new Float32Array(n * 3);
  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < n; i++) {
      const nb = neighbors[i];
      if (nb.size === 0) {
        tmp[i * 3] = pos.getX(i);
        tmp[i * 3 + 1] = pos.getY(i);
        tmp[i * 3 + 2] = pos.getZ(i);
        continue;
      }
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) {
        sx += pos.getX(j);
        sy += pos.getY(j);
        sz += pos.getZ(j);
      }
      const inv = 1 / nb.size;
      tmp[i * 3] = pos.getX(i) * (1 - lambda) + sx * inv * lambda;
      tmp[i * 3 + 1] = pos.getY(i) * (1 - lambda) + sy * inv * lambda;
      tmp[i * 3 + 2] = pos.getZ(i) * (1 - lambda) + sz * inv * lambda;
    }
    for (let i = 0; i < n; i++) {
      pos.setXYZ(i, tmp[i * 3], tmp[i * 3 + 1], tmp[i * 3 + 2]);
    }
  }
}

export function buildQWedgeContourLines(depthsKm = [60, 100, 140], isoThreshold = 0.28) {
  const rings = [];
  const center2D = { x: -12.9, z: -8.8 };
  const segs = 72;

  for (const dKm of depthsKm) {
    const y = -dKm * KM_TO_SCENE;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const ang = ((i % segs) / segs) * Math.PI * 2;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);

      let rIn = 0;
      let rOut = 20;
      for (let s = 1; s <= 24; s++) {
        const r = s * 0.85;
        if (evaluateQWedgeDensity(center2D.x + dx * r, y, center2D.z + dz * r) < isoThreshold) {
          rOut = r;
          rIn = Math.max(0, r - 0.85);
          break;
        }
      }
      for (let b = 0; b < 7; b++) {
        const rm = 0.5 * (rIn + rOut);
        if (evaluateQWedgeDensity(center2D.x + dx * rm, y, center2D.z + dz * rm) >= isoThreshold) {
          rIn = rm;
        } else {
          rOut = rm;
        }
      }
      const rFin = 0.5 * (rIn + rOut);
      if (rFin > 0.4) {
        pts.push(new THREE.Vector3(center2D.x + dx * rFin, y, center2D.z + dz * rFin));
      }
    }
    if (pts.length > 6) {
      rings.push({ depthKm: dKm, points: pts });
    }
  }
  return rings;
}

// Build real undulating Moho discontinuity wireframe geometry (~31 km Transylvania, ~47 km Carpathians, ~36-40 km Foreland)
export function buildUndulatingMohoGeometry(lonMin, lonMax, latMin, latMax) {
  const xMin = (lonMin - ORIGIN_LON) * KM_PER_DEG_LON * KM_TO_SCENE;
  const xMax = (lonMax - ORIGIN_LON) * KM_PER_DEG_LON * KM_TO_SCENE;
  const zMin = -(latMax - ORIGIN_LAT) * KM_PER_DEG_LAT * KM_TO_SCENE;
  const zMax = -(latMin - ORIGIN_LAT) * KM_PER_DEG_LAT * KM_TO_SCENE;

  const geo = new THREE.PlaneGeometry(xMax - xMin, zMax - zMin, 28, 22);
  geo.rotateX(-Math.PI / 2);
  geo.translate((xMin + xMax) * 0.5, 0, (zMin + zMax) * 0.5);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const lon = ORIGIN_LON + (x / KM_TO_SCENE) / KM_PER_DEG_LON;
    const lat = ORIGIN_LAT - (z / KM_TO_SCENE) / KM_PER_DEG_LAT;
    const mohoKm = getMohoDepthKm(lat, lon);
    pos.setY(i, -mohoKm * KM_TO_SCENE);
  }
  geo.computeVertexNormals();
  return geo;
}
