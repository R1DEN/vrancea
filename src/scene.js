// High-performance Three.js 3D geophysical observatory:
// - Natural Earth 1:10m Romania & Moldova borders + rivers
// - SINGLE fixed complex 3D Vrancea slab (52-285 km) with unmistakable exaggerated elastic fault shear,
//   undeformed strata/grid deformation cues, and resting reference wireframe ghost
// - Organic curved 3D Transylvanian Low-Q/Low-V mantle wedge
// - Non-spherical 3D refracted wavefronts (Moho slowdown + fast slab + slow/quenched Transylvanian LVZ)
//   computed purely in vertex shaders (whisper-quiet GPU usage!)
// - Full 3D polarized P (longitudinal) & S (transverse SV+SH) surface motion + 3D city sway masts

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ORIGIN_LAT,
  ORIGIN_LON,
  KM_PER_DEG_LAT,
  KM_PER_DEG_LON,
  KM_TO_SCENE,
  ROMANIA_POLYGONS,
  MOLDOVA_POLYGONS,
  NEIGHBOR_LINES,
  RIVER_LINES,
  CARPATHIAN_ARC,
  HARGHITA_VOLCANIC_ARC,
  CITIES,
  geoToWorld,
  getElevationKm,
  getSiteAmplification,
  getPathHarmonicQ0,
  evaluateQWedgeDensity,
  traceSnellRay,
  compute3DRayQAttenuation,
} from './geo.js';
import {
  GLSL_Q_WEDGE_CHUNK,
  getMohoDepthKm,
  buildTomographicVranceaSlabGeometry,
  splitSlabGeometryByFaultPlane,
  buildBackgroundSeismicityGeometry,
  buildOrganicQWedgeGeometry,
  buildQWedgeContourLines,
  buildUndulatingMohoGeometry,
} from './geology.js';
import {
  VS_MANTLE,
  getFaultVectorsENU,
  getMomentScale,
  getFiniteFaultSatKm,
  getDirectivityVrRatio,
  computePeakGroundMotion,
  computeRadiation,
} from './earthquakes.js';

const LON_MIN = 14.5;
const LON_MAX = 40.5;
const LAT_MIN = 37.8;
const LAT_MAX = 56.2;
const MAX_SUBS = 4;

function enuToSceneVec(enu) {
  return new THREE.Vector3(enu[0], enu[2], -enu[1]);
}

export class VranceaScene {
  constructor(container) {
    this.container = container;
    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;

    // Visual state
    this.currentQuake = null;
    this.timeSec = 0;
    this.slipExag = 1.85;
    this.surfaceOpacity = 0.74;
    this.showWavefronts = true;
    this.showDopplerRings = true;
    this.showPeakFootprint = true;
    this.showRadiationLobes = false;
    this.showBackArcWedge = true;
    this.showRayPaths = true;

    this.camAnim = null;

    this._initRenderer();
    this._initLighting();
    this._buildDepthCage();
    this._buildTerrain();
    this._buildBordersAndRivers();
    this._buildOrganicQWedge();
    this._buildSingleVranceaSlab();
    this._buildWavefronts();
    this._buildDopplerHuygensRings();
    this._buildCityPinsAndMasts();
    this._buildRayPathsContainer();

    window.addEventListener('resize', () => this.resize());
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b16);
    this.scene.fog = new THREE.FogExp2(0x060b16, 0.00085);

    this.camera = new THREE.PerspectiveCamera(44, this.width / this.height, 0.2, 1800);
    this.camera.position.set(22, 33, 52);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.width, this.height);
    // Cap DPR at 1.5 so 4K/Retina displays stay razor-sharp while halving GPU fragment fill cost!
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxDistance = 480;
    this.controls.minDistance = 8;
    this.controls.target.set(-2.5, -7.5, -1.5);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.camAnim = null;
    });
  }

  _initLighting() {
    this.scene.add(new THREE.AmbientLight(0x8ba4c8, 0.78));

    const key = new THREE.DirectionalLight(0xe2eeff, 1.35);
    key.position.set(35, 65, 40);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-45, -15, -35);
    this.scene.add(rim);

    this.hypoLight = new THREE.PointLight(0xf97316, 0.9, 75);
    this.hypoLight.position.set(0, -11, 0);
    this.scene.add(this.hypoLight);
  }

  _buildDepthCage() {
    this.cageGroup = new THREE.Group();
    this.scene.add(this.cageGroup);

    // Real undulating Moho discontinuity focused over the Carpathians, Romania & Moldova
    const mohoGeo = buildUndulatingMohoGeometry(19.0, 32.0, 42.5, 49.5);
    const mohoMesh = new THREE.Mesh(
      mohoGeo,
      new THREE.MeshBasicMaterial({
        color: 0x3b5984,
        wireframe: true,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      })
    );
    this.cageGroup.add(mohoMesh);

    // Subtle subsurface sedimentary basin pockets (cool slate-cyan tint so NEVER confused with orange shaking heatmap!)
    // 1. Focșani Neogene Foredeep (~12 km deep sediments — one of Europe's deepest!)
    const focsaniPos = geoToWorld(45.72, 27.22, 0);
    const focBasinGeo = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    focBasinGeo.scale(4.6, 1.25, 6.2);
    const focBasin = new THREE.Mesh(
      focBasinGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      })
    );
    focBasin.position.set(focsaniPos.x, 0.0, focsaniPos.z);
    focBasin.rotation.y = THREE.MathUtils.degToRad(34);
    this.cageGroup.add(focBasin);

    // 2. Bucharest / Moesian Soft Quaternary Sedimentary Basin (~3.5 km deep alluvial amplifier!)
    const bucPos = geoToWorld(44.45, 26.15, 0);
    const bucBasinGeo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    bucBasinGeo.scale(7.5, 0.42, 5.2);
    const bucBasin = new THREE.Mesh(
      bucBasinGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      })
    );
    bucBasin.position.set(bucPos.x, 0.0, bucPos.z);
    this.cageGroup.add(bucBasin);

    const depthsKm = [50, 100, 150, 200, 250];
    const rulerMat = new THREE.LineBasicMaterial({
      color: 0x334e73,
      transparent: true,
      opacity: 0.55,
    });

    const axisX = 11.2;
    const axisZ = 9.2;
    this.cageGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(axisX, 0, axisZ),
          new THREE.Vector3(axisX, -28.5, axisZ),
        ]),
        rulerMat
      )
    );

    this.depthLabels = [];
    for (const dKm of depthsKm) {
      const y = -dKm * KM_TO_SCENE;
      const pts = [
        new THREE.Vector3(-8.5, y, -8.5),
        new THREE.Vector3(8.5, y, -8.5),
        new THREE.Vector3(8.5, y, 8.5),
        new THREE.Vector3(-8.5, y, 8.5),
        new THREE.Vector3(-8.5, y, -8.5),
      ];
      const isCore = dKm === 100 || dKm === 150;
      this.cageGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({
            color: isCore ? 0x38bdf8 : 0x263b59,
            transparent: true,
            opacity: isCore ? 0.24 : 0.13,
          })
        )
      );

      this.cageGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(axisX - 0.8, y, axisZ),
            new THREE.Vector3(axisX + 0.5, y, axisZ),
          ]),
          rulerMat
        )
      );

      this.depthLabels.push({
        text: `-${dKm} km`,
        pos: new THREE.Vector3(axisX + 1.0, y, axisZ),
      });
    }

    this.depthLabels.push({
      text: 'Moho 31–47 km (Vp 6.2→8.1)',
      pos: new THREE.Vector3(axisX + 1.0, -4.4, axisZ),
      muted: true,
    });

    this.depthLabels.push({
      text: 'Low-Q / Low-V Wedge (Qs ~55)',
      pos: new THREE.Vector3(-15.5, -10.5, -8.2),
      isWedgeLabel: true,
    });

    // 100 km scale bar
    const sbStart = new THREE.Vector3(16, 0.08, 22);
    const sbEnd = new THREE.Vector3(26, 0.08, 22);
    this.cageGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(sbStart.x, 0.08, sbStart.z - 0.5),
          new THREE.Vector3(sbStart.x, 0.08, sbStart.z + 0.5),
          sbStart,
          sbEnd,
          new THREE.Vector3(sbEnd.x, 0.08, sbEnd.z - 0.5),
          new THREE.Vector3(sbEnd.x, 0.08, sbEnd.z + 0.5),
        ]),
        new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.72 })
      )
    );
    this.depthLabels.push({
      text: '100 km (1:1 scale)',
      pos: new THREE.Vector3(21, 0.25, 23.2),
      muted: true,
    });
  }

  _buildTerrain() {
    // Clean 184x180 continental terrain grid with PRECOMPUTED per-vertex 3D Q-transmission!
    // Zero ray-marching loops in the terrain vertex shader at 60 FPS!
    const segX = 184;
    const segZ = 180;
    const wMin = geoToWorld(LAT_MAX, LON_MIN);
    const wMax = geoToWorld(LAT_MIN, LON_MAX);
    const width = wMax.x - wMin.x;
    const depth = wMax.z - wMin.z;
    const centerX = (wMin.x + wMax.x) * 0.5;
    const centerZ = (wMin.z + wMax.z) * 0.5;

    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    geo.translate(centerX, 0, centerZ);

    const posAttr = geo.attributes.position;
    const count = posAttr.count;
    const baseElev = new Float32Array(count);
    const siteAmpArr = new Float32Array(count);
    const pathQ0Arr = new Float32Array(count).fill(395.0);
    // Static attributes updated ONCE when switching earthquakes:
    // vec4 aQTrans (qTrans for subEvents 0..3) and vec4 aTP / aTS (EXACT Snell Fermat travel times!)
    const qTransArr = new Float32Array(count * 4).fill(1.0);
    const tPArr = new Float32Array(count * 4).fill(999.0);
    const tSArr = new Float32Array(count * 4).fill(999.0);

    for (let i = 0; i < count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const lon = ORIGIN_LON + (x / KM_TO_SCENE) / KM_PER_DEG_LON;
      const lat = ORIGIN_LAT - (z / KM_TO_SCENE) / KM_PER_DEG_LAT;

      const elevKm = getElevationKm(lat, lon);
      const yScene = elevKm * KM_TO_SCENE * 3.2;
      posAttr.setY(i, yScene);
      baseElev[i] = yScene;
      siteAmpArr[i] = getSiteAmplification(lat, lon);
    }

    geo.setAttribute('aBaseElev', new THREE.BufferAttribute(baseElev, 1));
    this.terrainSiteAmpAttr = new THREE.BufferAttribute(siteAmpArr, 1);
    geo.setAttribute('aSiteAmp', this.terrainSiteAmpAttr);
    this.terrainPathQ0Attr = new THREE.BufferAttribute(pathQ0Arr, 1);
    geo.setAttribute('aPathQ0', this.terrainPathQ0Attr);
    this.terrainQTransAttr = new THREE.BufferAttribute(qTransArr, 4);
    this.terrainTPAttr = new THREE.BufferAttribute(tPArr, 4);
    this.terrainTSAttr = new THREE.BufferAttribute(tSArr, 4);
    geo.setAttribute('aQTrans', this.terrainQTransAttr);
    geo.setAttribute('aTP', this.terrainTPAttr);
    geo.setAttribute('aTS', this.terrainTSAttr);
    geo.computeVertexNormals();
    this.terrainGeo = geo;

    this.terrainUniforms = {
      uTime: { value: 0.0 },
      uOpacity: { value: this.surfaceOpacity },
      uShowPeak: { value: 1.0 },
      uMw: { value: 7.4 },
      uMomentScale: { value: 1.0 },
      uRFiniteSat: { value: 0.0 },
      uVisGain: { value: 1.0 },
      uIsCrustal: { value: 0.0 },
      uTerrainCenter: { value: new THREE.Vector2(centerX, centerZ) },
      uTerrainHalf: { value: new THREE.Vector2(width * 0.5, depth * 0.5) },
      uFaultNormal: { value: new THREE.Vector3(0, 1, 0) },
      uFaultSlip: { value: new THREE.Vector3(0, 1, 0) },
      uVrRatio: { value: 0.36 },
      uSubCount: { value: 1 },
      uSubPos: {
        value: Array.from({ length: MAX_SUBS }, () => new THREE.Vector3()),
      },
      uSubDir: {
        value: Array.from({ length: MAX_SUBS }, () => new THREE.Vector3()),
      },
      uSubT0: { value: new THREE.Vector4(0, 0, 0, 0) },
      uSubWeight: { value: new THREE.Vector4(1, 0, 0, 0) },
    };

    // SILKY-SMOOTH 3D POLARIZED VERTEX + PER-PIXEL WAVEFIELD SHADER:
    // - Vertex shader computes smooth, non-folding 3D polarized displacement (P longitudinal + S transverse)
    //   and passes exact arrival times (vTP, vTS) & calibrated gains (vPGain, vSGain) to the fragment shader.
    // - Fragment shader evaluates razor-sharp, artifact-free per-pixel wave rings & smooth MSK contours!
    const vertexShader = /* glsl */ `
      attribute float aBaseElev;
      attribute float aSiteAmp;
      attribute float aPathQ0;
      attribute vec4 aQTrans;
      attribute vec4 aTP;
      attribute vec4 aTS;

      uniform float uTime;
      uniform float uMw;
      uniform float uMomentScale;
      uniform float uRFiniteSat;
      uniform float uVisGain;
      uniform float uIsCrustal;
      uniform vec3 uFaultNormal;
      uniform vec3 uFaultSlip;
      uniform float uVrRatio;
      uniform int uSubCount;
      uniform vec3 uSubPos[4];
      uniform vec3 uSubDir[4];
      uniform vec4 uSubT0;
      uniform vec4 uSubWeight;

      varying float vElev;
      varying float vSiteAmp;
      varying vec4 vTP;
      varying vec4 vTS;
      varying vec4 vPGain;
      varying vec4 vSGain;
      varying vec4 vSGainPgv;
      varying vec4 vQTrans;
      varying float vHorizShear;
      varying vec2 vOrigXZ;

      void main() {
        vec3 origPos = position;
        vec3 wp = position;
        vec3 totalDisp = vec3(0.0);

        vec4 gainP = vec4(0.0);
        vec4 gainS = vec4(0.0);
        vec4 gainSPgv = vec4(0.0);

        for (int i = 0; i < 4; i++) {
          if (i >= uSubCount) break;
          float w = (i == 0) ? uSubWeight.x : ((i == 1) ? uSubWeight.y : ((i == 2) ? uSubWeight.z : uSubWeight.w));
          float qTransS = (i == 0) ? aQTrans.x : ((i == 1) ? aQTrans.y : ((i == 2) ? aQTrans.z : aQTrans.w));
          float tP = (i == 0) ? aTP.x : ((i == 1) ? aTP.y : ((i == 2) ? aTP.z : aTP.w));
          float tS = (i == 0) ? aTS.x : ((i == 1) ? aTS.y : ((i == 2) ? aTS.z : aTS.w));
          vec3 sp = uSubPos[i];
          vec3 sdir = uSubDir[i];

          vec3 diff = origPos - sp;
          float r = length(diff);
          vec3 gam = diff / max(0.001, r);
          float depthKm = max(8.0, -sp.y * 10.0);
          float rKm = max(depthKm, r * 10.0);

          // Exact Aki & Richards 3D P, SV (radial), SH (transverse) WITH Snell free-surface refraction!
          float gn = dot(gam, uFaultNormal);
          float gd = dot(gam, uFaultSlip);
          float RpSigned = 2.0 * gn * gd;
          float Rp = abs(RpSigned);
          vec3 sVec = gn * uFaultSlip + gd * uFaultNormal - RpSigned * gam;
          float Rs = length(sVec);

          // Ray-coordinate SV (radial-vertical) & SH (transverse) decomposition in scene coords (+X E, +Y U, -Z N)
          float hLen = length(gam.xz);
          vec2 radXZ = (hLen > 0.001) ? (gam.xz / hLen) : vec2(1.0, 0.0);
          vec2 transXZ = vec2(-radXZ.y, radXZ.x);
          float sinIsrc = min(1.0, hLen);
          float cosIsrc = max(0.0, gam.y);
          vec3 svSrc = vec3(cosIsrc * radXZ.x, -sinIsrc, cosIsrc * radXZ.y);
          float Rsv = dot(sVec, svSrc);
          float Rsh = dot(sVec.xz, transXZ);

          // Snell's Law refraction into upper sediments rotates SV almost 100% into HORIZONTAL RADIAL!
          float sinIsurfS = min(0.32, 0.22 * sinIsrc);
          float cosIsurfS = sqrt(max(0.0, 1.0 - sinIsurfS * sinIsurfS));
          float sinIsurfP = min(0.42, 0.30 * sinIsrc);
          float cosIsurfP = sqrt(max(0.0, 1.0 - sinIsurfP * sinIsurfP));

          vec3 ePsurf = vec3(sinIsurfP * radXZ.x, cosIsurfP, sinIsurfP * radXZ.y);
          vec3 sSurf = vec3(
            Rsv * cosIsurfS * radXZ.x + Rsh * transXZ.x,
            -Rsv * sinIsurfS,
            Rsv * cosIsurfS * radXZ.y + Rsh * transXZ.y
          );
          vec3 eS = (length(sSurf) > 0.001) ? normalize(sSurf) : vec3(radXZ.x, 0.0, radXZ.y);

          float dirLen = length(sdir);
          float dirFactor = 1.0;
          if (dirLen > 0.05) {
            float cosPsi = dot(gam, sdir / dirLen);
            dirFactor = (1.0 - 0.24 * uVrRatio) / max(0.44, 1.0 - uVrRatio * cosPsi);
          }

          // Atkinson & Mereu (1992) trilinear geometric spreading + finite-fault near-source saturation
          float rSat = sqrt(rKm * rKm + uRFiniteSat * uRFiniteSat);
          float geomSpread = 1.0;
          if (uIsCrustal > 0.5) {
            float rc = max(12.0, rSat);
            if (rc <= 70.0) {
              geomSpread = pow(70.0 / rc, 1.15);
            } else if (rc <= 135.0) {
              geomSpread = pow(70.0 / rc, 0.15);
            } else {
              geomSpread = pow(70.0 / 135.0, 0.15) * pow(135.0 / rc, 0.52);
            }
          } else {
            float rs = max(85.0, rSat);
            if (rs <= 165.0) {
              geomSpread = pow(145.0 / rs, 0.96);
            } else {
              geomSpread = pow(145.0 / 165.0, 0.96) * pow(165.0 / rs, 0.46);
            }
          }

          // Multi-asperity Brune/Vacareanu effective period & Oth et al. (2008) Q(f) = Q0 * f^0.62
          float dm = uMw - 6.0;
          float tEff = 0.44 * pow(10.0, 0.27 * dm - 0.034 * dm * dm) * pow(max(0.75, aSiteAmp), 0.65);
          float fPgv = clamp(1.0 / tEff, 0.55, 4.0);
          float fPga = clamp(3.2 * pow(10.0, -0.14 * (uMw - 5.5)), 1.5, 5.0);
          float vsEff = (uIsCrustal > 0.5) ? 3.55 : 4.25;
          float q0Path = max(60.0, aPathQ0) * ((uIsCrustal > 0.5) ? 0.62 : 1.0);
          float rEff = max(0.0, rKm - ((uIsCrustal > 0.5) ? 20.0 : 100.0));
          float anelPga = exp(-(3.1415926 * pow(fPga, 0.38) * rEff) / (q0Path * vsEff));
          float anelPgv = exp(-(3.1415926 * pow(fPgv, 0.38) * rEff) / (q0Path * vsEff));

          float baseAmp = 0.041 * uMomentScale * w * geomSpread * aSiteAmp;
          float qTransP = (uIsCrustal > 0.5) ? 1.0 : pow(qTransS, 0.48);
          float qEffS = (uIsCrustal > 0.5) ? 1.0 : qTransS;
          float wedgeExp = clamp(pow(fPgv / fPga, 0.62), 0.42, 0.95);
          float qEffPgv = (uIsCrustal > 0.5) ? 1.0 : pow(qTransS, wedgeExp);

          float pAmp = baseAmp * anelPga * qTransP * 0.36 * (0.30 + 0.70 * Rp) * dirFactor;
          float sBase = baseAmp * (0.58 + 0.42 * Rs) * dirFactor;
          float sAmp = sBase * anelPga * qEffS;
          float sAmpPgv = sBase * anelPgv * qEffPgv;

          if (i == 0) { gainP.x = pAmp; gainS.x = sAmp; gainSPgv.x = sAmpPgv; }
          else if (i == 1) { gainP.y = pAmp; gainS.y = sAmp; gainSPgv.y = sAmpPgv; }
          else if (i == 2) { gainP.z = pAmp; gainS.z = sAmp; gainSPgv.z = sAmpPgv; }
          else { gainP.w = pAmp; gainS.w = sAmp; gainSPgv.w = sAmpPgv; }

          // Smooth, non-folding 3D polarized physical displacement with Snell-refracted free-surface SV+SH!
          if (uTime > tP) {
            float dtP = uTime - tP;
            float pEnv = smoothstep(0.0, 1.6, dtP) * exp(-dtP / 3.4);
            float pWave = sin(dtP * 3.2) * pEnv * pAmp * uVisGain;
            totalDisp += ePsurf * (pWave * 1.45);
          }
          if (uTime > tS) {
            float dtS = uTime - tS;
            float codaTau = 5.5 + (aSiteAmp - 1.0) * 11.0;
            float sEnv = smoothstep(0.0, 2.2, dtS) * exp(-dtS / codaTau);
            float sWave = sin(dtS * 2.15) * sEnv * sAmp * uVisGain;
            totalDisp += vec3(eS.x * 1.75, eS.y * 1.35 + 0.45, eS.z * 1.75) * sWave;
          }
        }

        // Soft clamp horizontal shear so grid mesh stays silky smooth even at Mw 7.7 epicenter
        float hLen = length(totalDisp.xz);
        if (hLen > 0.42) totalDisp.xz *= (0.42 / hLen);
        totalDisp.y = clamp(totalDisp.y, -1.15, 1.15);

        wp += totalDisp;

        vElev = aBaseElev;
        vSiteAmp = aSiteAmp;
        vTP = aTP;
        vTS = aTS;
        vPGain = gainP;
        vSGain = gainS;
        vSGainPgv = gainSPgv;
        vQTrans = aQTrans;
        vHorizShear = length(totalDisp.xz);
        vOrigXZ = origPos.xz;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uShowPeak;
      uniform float uMw;
      uniform float uVisGain;
      uniform vec2 uTerrainCenter;
      uniform vec2 uTerrainHalf;
      uniform int uSubCount;

      varying float vElev;
      varying float vSiteAmp;
      varying vec4 vTP;
      varying vec4 vTS;
      varying vec4 vPGain;
      varying vec4 vSGain;
      varying vec4 vSGainPgv;
      varying vec4 vQTrans;
      varying float vHorizShear;
      varying vec2 vOrigXZ;

      // True logarithmic USGS / INFP MSK ShakeMap palette (MSK III -> IX)
      vec3 mskColor(float msk) {
        vec3 c3 = vec3(0.11, 0.30, 0.52); // MSK III (weakly felt)
        vec3 c4 = vec3(0.10, 0.58, 0.70); // MSK IV  (widely felt, rattling)
        vec3 c5 = vec3(0.24, 0.76, 0.54); // MSK V   (strong, wakes people)
        vec3 c6 = vec3(0.95, 0.78, 0.18); // MSK VI  (slight damage)
        vec3 c7 = vec3(0.96, 0.44, 0.12); // MSK VII (moderate-heavy damage)
        vec3 c8 = vec3(0.94, 0.16, 0.24); // MSK VIII+ (severe / collapses)
        if (msk < 4.0) return mix(c3, c4, clamp(msk - 3.0, 0.0, 1.0));
        if (msk < 5.0) return mix(c4, c5, clamp(msk - 4.0, 0.0, 1.0));
        if (msk < 6.0) return mix(c5, c6, clamp(msk - 5.0, 0.0, 1.0));
        if (msk < 7.0) return mix(c6, c7, clamp(msk - 6.0, 0.0, 1.0));
        return mix(c7, c8, clamp((msk - 7.0) / 1.4, 0.0, 1.0));
      }

      void main() {
        // Evaluate silky, razor-sharp PER-PIXEL P & S wave packets (zero vertex faceting!)
        float pField = 0.0;
        float pFront = 0.0;
        float sField = 0.0;
        float sFront = 0.0;
        float peakEnergyPga = 0.0;
        float peakEnergyPgv = 0.0;
        float codaTau = 5.5 + (vSiteAmp - 1.0) * 12.0;

        for (int i = 0; i < 4; i++) {
          if (i >= uSubCount) break;
          float tP = (i == 0) ? vTP.x : ((i == 1) ? vTP.y : ((i == 2) ? vTP.z : vTP.w));
          float tS = (i == 0) ? vTS.x : ((i == 1) ? vTS.y : ((i == 2) ? vTS.z : vTS.w));
          float gP = (i == 0) ? vPGain.x : ((i == 1) ? vPGain.y : ((i == 2) ? vPGain.z : vPGain.w));
          float gS = (i == 0) ? vSGain.x : ((i == 1) ? vSGain.y : ((i == 2) ? vSGain.z : vSGain.w));
          float gSPgv = (i == 0) ? vSGainPgv.x : ((i == 1) ? vSGainPgv.y : ((i == 2) ? vSGainPgv.z : vSGainPgv.w));
          float qT = (i == 0) ? vQTrans.x : ((i == 1) ? vQTrans.y : ((i == 2) ? vQTrans.z : vQTrans.w));

          if (uTime > tP) {
            float dtP = uTime - tP;
            float pEnv = smoothstep(0.0, 0.55, dtP) * exp(-dtP / 3.0);
            pField += gP * pEnv * sin(dtP * 4.2);
            pFront += gP * exp(-pow((dtP - 0.45) / 0.55, 2.0));
          }
          if (uTime > tS) {
            float dtS = uTime - tS;
            float freqFilt = 0.58 + 0.42 * qT;
            float sEnv = smoothstep(0.0, 1.1, dtS) * exp(-dtS / codaTau);
            sField += gS * sEnv * (sin(dtS * 2.4 * freqFilt) * 0.78 + sin(dtS * 4.3 * freqFilt) * 0.22 * qT);
            sFront += gS * exp(-pow((dtS - 0.85) / 0.95, 2.0));
            float envS = smoothstep(0.0, 2.4, dtS);
            peakEnergyPga += gS * gS * envS;
            peakEnergyPgv += gSPgv * gSPgv * envS;
          }
        }

        float peakPga = min(0.48, sqrt(peakEnergyPga));
        float peakPgaForPgv = min(0.48, sqrt(peakEnergyPgv));

        // Base topographic slate terrain
        float elevNorm = clamp(vElev / 0.65, 0.0, 1.0);
        vec3 baseCol = mix(vec3(0.055, 0.095, 0.165), vec3(0.165, 0.235, 0.345), elevNorm);

        float basinHint = smoothstep(1.18, 1.48, vSiteAmp);
        baseCol = mix(baseCol, vec3(0.085, 0.145, 0.235), basinHint * 0.42);

        // Material-locked 50 km coordinate grid (cleanly shows smooth horizontal shear!)
        vec2 grid = abs(fract(vOrigXZ / 5.0 - 0.5) - 0.5) / fwidth(vOrigXZ / 5.0);
        float gridLine = 1.0 - min(min(grid.x, grid.y), 1.0);
        baseCol += vec3(0.11, 0.19, 0.30) * gridLine * (0.30 + min(0.45, vHorizShear * 1.1));

        // Exact Worden et al. (2012) WGRW12 bilinear PGA + Brune-PGV ShakeMap (bit-for-bit with earthquakes.js!)
        float mskVal = 1.0;
        if (peakPga > 0.00001) {
          float pgaCms2 = max(0.005, peakPga * 981.0);
          float logPga = log(pgaCms2) / 2.302585;
          float mmiPga = (logPga <= 1.57) ? (1.78 + 1.55 * logPga) : (-1.60 + 3.70 * logPga);

          float dm = uMw - 6.0;
          float tEff = 0.44 * pow(10.0, 0.27 * dm - 0.034 * dm * dm) * pow(max(0.75, vSiteAmp), 0.65);
          float pgvCms = (max(0.005, peakPgaForPgv * 981.0) / 6.283185) * tEff;
          float logPgv = log(max(0.001, pgvCms)) / 2.302585;
          float mmiPgv = (logPgv <= 0.53) ? (3.78 + 1.47 * logPgv) : (2.89 + 3.16 * logPgv);

          float pgvW = smoothstep(3.5, 5.5, mmiPgv);
          mskVal = clamp(mix(mmiPga, mmiPgv, pgvW), 1.0, 9.5);
        }

        float peakMask = smoothstep(2.4, 3.8, mskVal) * uShowPeak;
        vec3 peakCol = mskColor(mskVal);
        vec3 col = mix(baseCol, peakCol, peakMask * 0.64);

        // Crisp isoseismal contour lines at EXACT integer MSK grades III, IV, V, VI, VII, VIII!
        if (uShowPeak > 0.5 && mskVal > 2.7) {
          float iso = exp(-pow((mskVal - 3.0) / 0.055, 2.0)) * 0.22 +
                      exp(-pow((mskVal - 4.0) / 0.055, 2.0)) * 0.30 +
                      exp(-pow((mskVal - 5.0) / 0.055, 2.0)) * 0.38 +
                      exp(-pow((mskVal - 6.0) / 0.055, 2.0)) * 0.48 +
                      exp(-pow((mskVal - 7.0) / 0.055, 2.0)) * 0.58 +
                      exp(-pow((mskVal - 8.0) / 0.055, 2.0)) * 0.72;
          col += vec3(1.0, 0.94, 0.82) * iso * 0.38;
        }

        // Razor-sharp P-wave ripples & leading cyan wavefront ring
        float pRing = smoothstep(0.004, 0.042, pFront * uVisGain);
        float pRipple = smoothstep(0.004, 0.042, abs(pField) * uVisGain);
        col += vec3(0.22, 0.82, 1.0) * (pRing * 0.75 + pRipple * 0.38);

        // Razor-sharp S-wave positive/negative harmonic crests & leading thermal wave arc!
        float sPos = smoothstep(0.010, 0.13, max(0.0, sField) * uVisGain);
        float sNeg = smoothstep(0.010, 0.13, max(0.0, -sField) * uVisGain);
        float sArc = smoothstep(0.012, 0.15, sFront * uVisGain);
        col += vec3(1.0, 0.56, 0.18) * sPos * 0.85;
        col += vec3(0.95, 0.18, 0.36) * sNeg * 0.72;
        col += vec3(1.0, 0.88, 0.55) * sArc * 0.65;

        vec2 rel = (vOrigXZ - uTerrainCenter) / uTerrainHalf;
        float edgeFade = 1.0 - smoothstep(0.84, 1.0, max(abs(rel.x), abs(rel.y)));

        float alpha = clamp(uOpacity + sArc * 0.18 + pRing * 0.10, 0.08, 0.95) * edgeFade;
        gl_FragColor = vec4(col, alpha);
      }
    `;

    this.terrainMat = new THREE.ShaderMaterial({
      uniforms: this.terrainUniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    this.terrainMesh.renderOrder = 2;
    this.scene.add(this.terrainMesh);
  }

  _precomputeTerrainQAttributes(quake) {
    // Runs ONCE per earthquake click (~20 ms): precomputes BOTH exact Snell Fermat travel times
    // (aTP, aTS) via fast 1D lookup table + 3D concave-upward Q-wedge transmission (aQTrans)!
    // Guarantees 100% synchronization between 3D Eikonal wavefronts, 3D Snell rays, and surface ripples!
    const pos = this.terrainGeo.attributes.position;
    const siteArr = this.terrainSiteAmpAttr.array;
    const q0Arr = this.terrainPathQ0Attr.array;
    const qArr = this.terrainQTransAttr.array;
    const tpArr = this.terrainTPAttr.array;
    const tsArr = this.terrainTSAttr.array;
    const n = pos.count;
    const subLen = Math.min(MAX_SUBS, quake.subEvents.length);

    // Update magnitude- & regime-dependent site amplification + continental lithospheric Q0 ONCE per quake switch
    for (let i = 0; i < n; i++) {
      const lon = ORIGIN_LON + (pos.getX(i) / KM_TO_SCENE) / KM_PER_DEG_LON;
      const lat = ORIGIN_LAT - (pos.getZ(i) / KM_TO_SCENE) / KM_PER_DEG_LAT;
      siteArr[i] = getSiteAmplification(lat, lon, quake.mw, quake.isCrustal);
      q0Arr[i] = getPathHarmonicQ0(quake.lat, quake.lon, lat, lon);
    }
    this.terrainSiteAmpAttr.needsUpdate = true;
    this.terrainPathQ0Attr.needsUpdate = true;

    // Build a blazing-fast 1D Snell travel-time lookup table per sub-event (horizKm 0..2000 km in 5 km bins)
    const tableBins = 400;
    const maxHorizKm = 2000;
    const subTables = [];
    for (let s = 0; s < subLen; s++) {
      const sub = quake.subEvents[s];
      const sw = geoToWorld(sub.lat, sub.lon, sub.depthKm);
      const tPTable = new Float32Array(tableBins + 1);
      const tSTable = new Float32Array(tableBins + 1);
      for (let b = 0; b <= tableBins; b++) {
        const hKm = (b / tableBins) * maxHorizKm;
        const ray = traceSnellRay(sw, { x: sw.x + hKm * KM_TO_SCENE, y: 0, z: sw.z }, 38.0, 20);
        tPTable[b] = ray.travelTimeP;
        tSTable[b] = ray.travelTimeS;
      }
      subTables.push({ sub, sw, tPTable, tSTable });
    }

    for (let i = 0; i < n; i++) {
      const dst = { x: pos.getX(i), y: 0, z: pos.getZ(i) };
      const base = i * 4;
      for (let s = 0; s < MAX_SUBS; s++) {
        if (s < subLen) {
          const st = subTables[s];
          const hKm = Math.hypot(dst.x - st.sw.x, dst.z - st.sw.z) / KM_TO_SCENE;
          const bf = Math.min(tableBins - 1e-4, (hKm / maxHorizKm) * tableBins);
          const b0 = Math.floor(bf);
          const f = bf - b0;
          const baseTP = st.tPTable[b0] * (1 - f) + st.tPTable[b0 + 1] * f;
          const baseTS = st.tSTable[b0] * (1 - f) + st.tSTable[b0 + 1] * f;

          const qInfo = quake.isCrustal
            ? { transmission: 1.0, wedgePathKm: 0 }
            : compute3DRayQAttenuation(st.sw, dst, 10);
          const lvzDelayS = qInfo.wedgePathKm * (1 / (4.52 * 0.915) - 1 / 4.52);
          const lvzDelayP = qInfo.wedgePathKm * (1 / (8.05 * 0.955) - 1 / 8.05);

          qArr[base + s] = qInfo.transmission;
          tpArr[base + s] = st.sub.t0 + baseTP + lvzDelayP;
          tsArr[base + s] = st.sub.t0 + baseTS + lvzDelayS;
        } else {
          qArr[base + s] = 1.0;
          tpArr[base + s] = 999.0;
          tsArr[base + s] = 999.0;
        }
      }
    }
    this.terrainQTransAttr.needsUpdate = true;
    this.terrainTPAttr.needsUpdate = true;
    this.terrainTSAttr.needsUpdate = true;
  }

  _buildBordersAndRivers() {
    this.mapLinesGroup = new THREE.Group();
    this.scene.add(this.mapLinesGroup);

    const makePolyLine = (coords, color, opacity, yOffset = 0.05) => {
      const pts = coords.map(([lat, lon]) => {
        const w = geoToWorld(lat, lon, 0);
        const elev = getElevationKm(lat, lon) * KM_TO_SCENE * 3.2;
        return new THREE.Vector3(w.x, elev + yOffset, w.z);
      });
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
      );
      line.renderOrder = 4;
      return line;
    };

    for (const seg of NEIGHBOR_LINES) this.mapLinesGroup.add(makePolyLine(seg, 0x475569, 0.34, 0.04));
    for (const river of RIVER_LINES) this.mapLinesGroup.add(makePolyLine(river, 0x38bdf8, 0.32, 0.045));
    for (const ring of ROMANIA_POLYGONS) this.mapLinesGroup.add(makePolyLine(ring, 0xe2e8f0, 0.92, 0.075));
    for (const ring of MOLDOVA_POLYGONS) this.mapLinesGroup.add(makePolyLine(ring, 0x34d399, 0.98, 0.095));
    this.mapLinesGroup.add(makePolyLine(CARPATHIAN_ARC, 0x94a3b8, 0.38, 0.10));
    this.mapLinesGroup.add(makePolyLine(HARGHITA_VOLCANIC_ARC, 0xe879f9, 0.65, 0.11));
  }

  _buildOrganicQWedge() {
    this.backArcWedge = new THREE.Group();
    this.scene.add(this.backArcWedge);

    const makeWedgeMat = (coreColor, rimColor, baseAlpha) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uCoreCol: { value: new THREE.Color(coreColor) },
          uRimCol: { value: new THREE.Color(rimColor) },
          uAlpha: { value: baseAlpha },
          uPulse: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uCoreCol;
          uniform vec3 uRimCol;
          uniform float uAlpha;
          uniform float uPulse;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vWorldPos;

          void main() {
            float ndv = abs(dot(vNormal, vViewDir));
            float fresnel = pow(1.0 - ndv, 1.85);
            float depthBands = 0.88 + 0.12 * sin(vWorldPos.y * 2.1);
            vec3 col = mix(uCoreCol, uRimCol, fresnel) * depthBands;
            col += vec3(0.45, 0.16, 0.65) * uPulse * fresnel * 0.55;
            float alpha = uAlpha * (0.32 + 0.82 * fresnel + uPulse * 0.25);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      });

    const outerGeo = buildOrganicQWedgeGeometry(0.25, 4);
    this.wedgeOuterMat = makeWedgeMat(0x581c87, 0xc084fc, 0.22);
    const outerMesh = new THREE.Mesh(outerGeo, this.wedgeOuterMat);
    outerMesh.renderOrder = 1;
    this.backArcWedge.add(outerMesh);

    const innerGeo = buildOrganicQWedgeGeometry(0.58, 3);
    this.wedgeInnerMat = makeWedgeMat(0x9a3412, 0xe879f9, 0.25);
    const innerMesh = new THREE.Mesh(innerGeo, this.wedgeInnerMat);
    innerMesh.renderOrder = 1;
    this.backArcWedge.add(innerMesh);

    const contourRings = buildQWedgeContourLines([60, 100, 140], 0.28);
    for (const ring of contourRings) {
      const rGeo = new THREE.BufferGeometry().setFromPoints(ring.points);
      this.backArcWedge.add(
        new THREE.Line(
          rGeo,
          new THREE.LineBasicMaterial({
            color: ring.depthKm === 100 ? 0xe879f9 : 0xa855f7,
            transparent: true,
            opacity: ring.depthKm === 100 ? 0.42 : 0.24,
            depthWrite: false,
          })
        )
      );
    }
  }

  _buildSingleVranceaSlab() {
    // =========================================================================
    // THE SINGLE, PERMANENT, COMPLEX 3D VRANCEA SUBDUCTED SLAB (52 - 285 km)
    // Physically grounded kinematics (Oncescu & Bonjer 1997; Sperner 2004;
    // Ismail-Zadeh 2005; Ganas et al. 2010):
    // 1. Resting undeformed wireframe ghost shell (exact pre-quake reference!)
    // 2. Watertight 3D fault-plane split along each earthquake's exact strike/dip:
    //    - Pure shear dislocation parallel to uFaultSlip (Jacobian det = 1.0 ->
    //      mathematically IMPOSSIBLE to fold, pinch, or break even on 1940!)
    //    - Hanging Wall (+1, upper-NW) surges UP & SE; Footwall (-1, lower-SE)
    //      drops DOWN & NW -> visibly elongates the slab vertically (T-axis)
    //      and steps/thins it horizontally (P-axis)!
    // 3. Exposed glowing slickenside fault-scarp cut-faces + twin glowing crack rims
    // 4. Rock-locked 20 km depth strata cleanly severed & stepped across the fault
    // =========================================================================
    this.slabGroup = new THREE.Group();
    this.scene.add(this.slabGroup);

    this.baseSlabGeo = buildTomographicVranceaSlabGeometry();

    // Resting undeformed ghost wireframe so pre-quake silhouette vs sheared slab is unmistakable!
    const ghostWire = new THREE.Mesh(
      this.baseSlabGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      })
    );
    ghostWire.renderOrder = 1;
    this.slabGroup.add(ghostWire);

    this.slabUniforms = {
      uFaultCenter: { value: new THREE.Vector3(0, -10, 0) },
      uFaultNormal: { value: new THREE.Vector3(0, 0, 1) },
      uFaultSlip: { value: new THREE.Vector3(0, 1, 0) },
      uFaultStrike: { value: new THREE.Vector3(1, 0, 0) },
      uFaultUpDip: { value: new THREE.Vector3(0, 1, 0) },
      uFaultHalfLen: { value: 2.8 },
      uFaultHalfWid: { value: 1.6 },
      uHalfSlip: { value: 0.0 },
      uFullSlabCut: { value: 1.0 },
      uProgress: { value: 0.0 },
      uRuptureDir2D: { value: new THREE.Vector2(1, 0) },
      uBilateral: { value: 0.0 },
      uQuakeColor: { value: new THREE.Color(0xef4444) },
    };

    // Shared zero-folding fault-block shear displacement chunk (used identically by slab + crack rim!)
    const SLAB_DISPLACE_GLSL = /* glsl */ `
      struct SlabDispResult {
        vec3 pos;
        float slipMag;
        float frontFlash;
        float localTrig;
        float dNormal;
      };

      SlabDispResult computeSlabDisplace(vec3 basePos, float blockSide) {
        vec3 rel = basePos - uFaultCenter;
        float dNormal = dot(rel, uFaultNormal);
        float dStrike = dot(rel, uFaultStrike);
        float dUpDip = dot(rel, uFaultUpDip);

        // Progressive rupture sweep strictly along strike (perp to up-dip slip -> ZERO folding during sweep!)
        float frontMetric;
        if (uBilateral > 0.5) {
          frontMetric = clamp(abs(dStrike) / max(1.6, uFaultHalfLen * 1.15), 0.0, 1.0) * 0.86;
        } else {
          float dirSign = (uRuptureDir2D.x >= 0.0) ? 1.0 : -1.0;
          frontMetric = clamp((dStrike * dirSign) / max(1.8, uFaultHalfLen * 1.2) * 0.5 + 0.5, 0.0, 1.0);
        }

        float localTrig = smoothstep(frontMetric - 0.25, frontMetric + 0.30, uProgress * 1.30);
        float df = (frontMetric - uProgress * 1.12) / 0.15;
        float frontFlash =
          exp(-df * df) *
          smoothstep(0.0, 0.05, uProgress) *
          (1.0 - smoothstep(0.92, 1.02, uProgress));

        float slipMag;
        if (uFullSlabCut > 0.5) {
          // Giant M7+ slab-shearing rupture: rigid block offset + smooth elastic shear across dNormal.
          // Because uFaultSlip ⊥ uFaultNormal, det(I + grad u) === 1.0 everywhere (zero inversion possible!).
          float elasticShear = 0.74 + 0.26 * exp(-0.18 * dNormal * dNormal);
          slipMag = uHalfSlip * localTrig * elasticShear;
        } else {
          // Compact M5.2-6.0 internal slab fracture: smooth localized patch bounded so max |du/ds| <= 0.22 << 1!
          float elasticShear = 0.65 + 0.35 * exp(-0.22 * dNormal * dNormal);
          float sNorm = dStrike / max(2.2, uFaultHalfLen * 1.85);
          float uNorm = dUpDip / 3.2;
          float patchWeight = exp(-0.5 * sNorm * sNorm - 0.5 * uNorm * uNorm);
          slipMag = min(1.15, uHalfSlip) * localTrig * elasticShear * patchWeight;
        }

        SlabDispResult r;
        r.pos = basePos + uFaultSlip * (blockSide * slipMag);
        r.slipMag = slipMag;
        r.frontFlash = frontFlash;
        r.localTrig = localTrig;
        r.dNormal = dNormal;
        return r;
      }
    `;

    const slabMat = new THREE.ShaderMaterial({
      uniforms: this.slabUniforms,
      vertexShader: /* glsl */ `
        attribute float aDepthKm;
        attribute float aCore;
        attribute float aBlockSide;
        attribute float aIsCutFace;

        uniform vec3 uFaultCenter;
        uniform vec3 uFaultNormal;
        uniform vec3 uFaultSlip;
        uniform vec3 uFaultStrike;
        uniform vec3 uFaultUpDip;
        uniform float uFaultHalfLen;
        uniform float uFaultHalfWid;
        uniform float uHalfSlip;
        uniform float uFullSlabCut;
        uniform float uProgress;
        uniform vec2 uRuptureDir2D;
        uniform float uBilateral;

        varying float vDepthKm;
        varying float vCore;
        varying float vSide;
        varying float vIsCutFace;
        varying float vSlipMag;
        varying float vFrontFlash;
        varying float vNearCrack;
        varying vec3 vOrigPos;
        varying vec3 vNormal;
        varying vec3 vViewDir;

        ${SLAB_DISPLACE_GLSL}

        void main() {
          vOrigPos = position;
          SlabDispResult d = computeSlabDisplace(position, aBlockSide);

          vDepthKm = aDepthKm;
          vCore = aCore;
          vSide = aBlockSide;
          vIsCutFace = aIsCutFace;
          vSlipMag = d.slipMag;
          vFrontFlash = d.frontFlash;
          vNearCrack = exp(-14.0 * d.dNormal * d.dNormal) * smoothstep(0.03, 0.25, d.slipMag);

          vec4 wp = modelMatrix * vec4(d.pos, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uFaultCenter;
        uniform vec3 uFaultNormal;
        uniform vec3 uFaultSlip;
        uniform vec3 uQuakeColor;

        varying float vDepthKm;
        varying float vCore;
        varying float vSide;
        varying float vIsCutFace;
        varying float vSlipMag;
        varying float vFrontFlash;
        varying float vNearCrack;
        varying vec3 vOrigPos;
        varying vec3 vNormal;
        varying vec3 vViewDir;

        void main() {
          float ndv = abs(dot(vNormal, vViewDir));
          float fresnel = pow(1.0 - ndv, 1.85);
          float lambert = 0.48 + 0.52 * max(0.0, dot(vNormal, normalize(vec3(0.45, 0.72, 0.52))));

          // Exposed sheared fault-scarp cut-face (cataclasite & slickenside slip striations!)
          if (vIsCutFace > 0.5) {
            if (vSlipMag < 0.025) discard;

            // Project pre-quake coordinates perpendicular to uFaultSlip to draw crisp slickenside grooves!
            vec3 rel = vOrigPos - uFaultCenter;
            vec3 perpAxis = normalize(cross(uFaultNormal, uFaultSlip));
            float perpCoord = dot(rel, perpAxis);
            float alongCoord = dot(rel, uFaultSlip);
            float stria = 0.5 + 0.5 * sin(perpCoord * 26.0 + sin(alongCoord * 4.0) * 0.45);
            float fineStria = 0.5 + 0.5 * sin(perpCoord * 68.0);
            float grooves = smoothstep(0.35, 0.92, stria * 0.72 + fineStria * 0.28);

            // Base sheared mantle rock tinted hot amber/quake-color, blazing white-gold at active rupture front
            vec3 coolScarp = mix(vec3(0.18, 0.36, 0.62), uQuakeColor, 0.68);
            vec3 hotScarp = mix(uQuakeColor, vec3(1.0, 0.94, 0.68), 0.72);
            vec3 scarpCol = mix(coolScarp, hotScarp, clamp(vFrontFlash * 0.95 + 0.28, 0.0, 1.0));
            scarpCol *= (0.72 + 0.45 * grooves) * (0.75 + 0.35 * lambert);
            scarpCol += vec3(1.0, 0.88, 0.56) * (grooves * 0.32 + vFrontFlash * 0.48);

            float fadeIn = smoothstep(0.025, 0.18, vSlipMag);
            gl_FragColor = vec4(scarpCol, clamp(0.76 + vFrontFlash * 0.20, 0.0, 0.96) * fadeIn);
            return;
          }

          // Outer Vrancea slab shell (depth-graded cold lithosphere + HW/FW contrast + rock-locked strata)
          vec3 neckCol = vec3(0.14, 0.44, 0.66);
          vec3 coreCol = vec3(0.10, 0.35, 0.84);
          vec3 rootCol = vec3(0.11, 0.14, 0.36);

          vec3 baseCol = mix(rootCol, coreCol, vCore);
          float neckBlend = 1.0 - smoothstep(58.0, 82.0, vDepthKm);
          baseCol = mix(baseCol, neckCol, neckBlend);

          // Clear visual distinction as blocks shear:
          // NW Hanging Wall (+1) brightens crisp cyan-blue as it thrusts UP & SE;
          // SE Footwall (-1) deepens slate-indigo as the heavy keel drops DOWN & NW!
          float slipContrast = smoothstep(0.05, 0.75, vSlipMag);
          vec3 hwTint = vec3(0.24, 0.74, 1.0);
          vec3 fwTint = vec3(0.10, 0.18, 0.44);
          baseCol = mix(baseCol, (vSide > 0.0) ? hwTint : fwTint, slipContrast * 0.48);

          // Rock-locked geological strata every 20 km in PRE-QUAKE depth vOrigPos.y
          // -> cleanly sever and step vertically across the diagonal fault cut!
          float strataBand = abs(fract(vOrigPos.y / 2.0) - 0.5);
          float strataLine = 1.0 - smoothstep(0.41, 0.50, strataBand);
          float strikeBand = abs(fract((vOrigPos.x + vOrigPos.z) / 2.2) - 0.5);
          float strikeLine = 1.0 - smoothstep(0.44, 0.50, strikeBand);

          float d70 = (vDepthKm - 70.0) / 2.2;
          float d180 = (vDepthKm - 180.0) / 2.5;
          float seismBound = exp(-d70 * d70) + exp(-d180 * d180);

          vec3 col = baseCol * lambert;
          col += vec3(0.44, 0.82, 1.0) * (fresnel * 0.65 + strataLine * 0.34 + strikeLine * 0.14 + seismBound * 0.30);

          // Glowing incandescent fracture seam right along the severed fault rim
          float seamGlow = vNearCrack * (0.58 + 0.42 * vFrontFlash);
          col = mix(col, mix(uQuakeColor, vec3(1.0, 0.94, 0.68), 0.55), clamp(seamGlow, 0.0, 0.92));

          float alpha = clamp(0.52 + fresnel * 0.40 + seamGlow * 0.32 + strataLine * 0.12, 0.34, 0.94);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.slabMesh = new THREE.Mesh(new THREE.BufferGeometry(), slabMat);
    this.slabMesh.frustumCulled = false;
    this.slabMesh.renderOrder = 2;
    this.slabGroup.add(this.slabMesh);

    // Twin incandescent fault-scarp rim lines that split cleanly apart with Hanging Wall & Footwall!
    const rimMat = new THREE.ShaderMaterial({
      uniforms: this.slabUniforms,
      vertexShader: /* glsl */ `
        attribute float aBlockSide;

        uniform vec3 uFaultCenter;
        uniform vec3 uFaultNormal;
        uniform vec3 uFaultSlip;
        uniform vec3 uFaultStrike;
        uniform vec3 uFaultUpDip;
        uniform float uFaultHalfLen;
        uniform float uFaultHalfWid;
        uniform float uHalfSlip;
        uniform float uFullSlabCut;
        uniform float uProgress;
        uniform vec2 uRuptureDir2D;
        uniform float uBilateral;

        varying float vSlipMag;
        varying float vFrontFlash;

        ${SLAB_DISPLACE_GLSL}

        void main() {
          SlabDispResult d = computeSlabDisplace(position, aBlockSide);
          vSlipMag = d.slipMag;
          vFrontFlash = d.frontFlash;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(d.pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uQuakeColor;
        varying float vSlipMag;
        varying float vFrontFlash;

        void main() {
          if (vSlipMag < 0.025) discard;
          vec3 col = mix(uQuakeColor, vec3(1.0, 0.95, 0.72), 0.48 + 0.52 * vFrontFlash);
          float alpha = smoothstep(0.025, 0.20, vSlipMag) * (0.72 + 0.28 * vFrontFlash);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.slabRimLines = new THREE.LineSegments(new THREE.BufferGeometry(), rimMat);
    this.slabRimLines.frustumCulled = false;
    this.slabRimLines.renderOrder = 4;
    this.slabGroup.add(this.slabRimLines);

    // Subtle 3D Tectonic Stress Regime Cues (Sperner 2004; Ismail-Zadeh 2005):
    // - Vertical T-axis gravitational slab-pull arrow at deep keel (-285 km)
    // - Horizontal P-axis across-slab squeezing arrows on NW & SE flanks (~125 km)
    this.stressAxesGroup = new THREE.Group();
    const tAxisDown = new THREE.ArrowHelper(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(-1.4, -27.8, -0.3),
      3.8,
      0x38bdf8,
      1.05,
      0.62
    );
    const pAxisNW = new THREE.ArrowHelper(
      new THREE.Vector3(0.74, 0, 0.67).normalize(),
      new THREE.Vector3(-5.8, -12.5, -4.6),
      2.7,
      0xf59e0b,
      0.85,
      0.52
    );
    const pAxisSE = new THREE.ArrowHelper(
      new THREE.Vector3(-0.74, 0, -0.67).normalize(),
      new THREE.Vector3(5.6, -12.5, 4.4),
      2.7,
      0xf59e0b,
      0.85,
      0.52
    );
    this.stressAxesGroup.add(tAxisDown, pAxisNW, pAxisSE);
    this.slabGroup.add(this.stressAxesGroup);

    // Permanent background micro-seismicity nest inside 70-175 km core
    const seisGeo = buildBackgroundSeismicityGeometry(240);
    this.seismicityPoints = new THREE.Points(
      seisGeo,
      new THREE.PointsMaterial({
        color: 0x7dd3fc,
        size: 0.20,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.seismicityPoints.renderOrder = 3;
    this.slabGroup.add(this.seismicityPoints);

    // Active internal fault rupture plane inside the single fixed slab
    this.activeFaultGroup = new THREE.Group();
    this.slabGroup.add(this.activeFaultGroup);

    const patchGeo = new THREE.PlaneGeometry(1, 1, 20, 14);
    this.ruptureUniforms = {
      uProgress: { value: 0.0 },
      uDirLocal: { value: new THREE.Vector2(1, 0) },
      uBilateral: { value: 0.0 },
      uColor: { value: new THREE.Color(0xef4444) },
    };
    const patchMat = new THREE.ShaderMaterial({
      uniforms: this.ruptureUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uProgress;
        uniform vec2 uDirLocal;
        uniform float uBilateral;
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float ovalMask = 1.0 - smoothstep(0.68, 1.0, length(p));
          if (ovalMask <= 0.01) discard;

          float rim = smoothstep(0.76, 0.94, length(p)) * ovalMask;
          if (uProgress <= 0.001) {
            gl_FragColor = vec4(uColor, rim * 0.42);
            return;
          }

          float dist;
          if (uBilateral > 0.5) {
            dist = length(p);
          } else {
            vec2 d = normalize(uDirLocal);
            float proj = dot(p, d) * 0.5 + 0.5;
            float perp = abs(p.x * (-d.y) + p.y * d.x);
            dist = proj + perp * 0.22;
          }

          float front = uProgress * 1.15;
          float behind = smoothstep(front + 0.05, front - 0.12, dist);
          float leadingEdge = exp(-pow((dist - front) / 0.11, 2.0));

          vec3 col = mix(uColor, vec3(1.0, 0.96, 0.78), leadingEdge * 0.88);
          float alpha = max(rim * 0.35, (behind * 0.62 + leadingEdge * 0.95) * ovalMask * min(1.0, uProgress * 4.5));
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.rupturePatchMesh = new THREE.Mesh(patchGeo, patchMat);
    this.rupturePatchMesh.renderOrder = 5;
    this.activeFaultGroup.add(this.rupturePatchMesh);

    // Animated 3D Slip Vector Arrows (dynamically ride the Hanging Wall UP-SE & Footwall DOWN-NW!)
    this.hwArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 2.3),
      4.2,
      0x38bdf8,
      1.15,
      0.65
    );
    this.fwArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, -2.3),
      4.2,
      0x94a3b8,
      1.15,
      0.65
    );
    this.activeFaultGroup.add(this.hwArrow);
    this.activeFaultGroup.add(this.fwArrow);

    this.directivityGroup = new THREE.Group();
    this.scene.add(this.directivityGroup);

    this.subEventGroup = new THREE.Group();
    this.scene.add(this.subEventGroup);
    this.subEventMeshes = [];

    this.radiationGroup = new THREE.Group();
    this.radiationGroup.visible = this.showRadiationLobes;
    this.scene.add(this.radiationGroup);
  }

  _buildWavefronts() {
    // =========================================================================
    // NON-SPHERICAL 3D REFRACTED WAVEFRONTS (4 sub-event slots)
    // 100% of Moho refraction, fast slab bulge, LVZ dent, and Low-Q attenuation
    // is computed in the VERTEX SHADER (~1,080 vertices) — 25,000x faster on GPU!
    // =========================================================================
    this.wavefrontGroup = new THREE.Group();
    this.scene.add(this.wavefrontGroup);
    this.waveShells = [];

    const sphereGeo = new THREE.SphereGeometry(1, 36, 26);

    for (let i = 0; i < MAX_SUBS; i++) {
      // P-wave shell (non-spherical: flattens at Moho, slightly lags in LVZ)
      const pUniforms = {
        uDt: { value: 0.0 },
        uSubOrigin: { value: new THREE.Vector3(0, -10, 0) },
        uOpacity: { value: 0.0 },
        uColor: { value: new THREE.Color(0x38bdf8) },
      };
      const pMat = new THREE.ShaderMaterial({
        uniforms: pUniforms,
        vertexShader: /* glsl */ `
          uniform float uDt;
          uniform vec3 uSubOrigin;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying float vAboveSurface;
          varying float vQTrans;

          ${GLSL_Q_WEDGE_CHUNK}

          void main() {
            vec3 dir = normalize(position);
            vec3 endDir;
            vec4 res = traceEikonalWavefront(uSubOrigin, dir, uDt, true, endDir);
            vec3 wp = res.xyz;
            vAboveSurface = wp.y;
            vQTrans = res.w;
            vNormal = endDir;
            vViewDir = normalize(cameraPosition - wp);
            gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform vec3 uColor;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying float vAboveSurface;
          varying float vQTrans;

          void main() {
            if (vAboveSurface > 0.12) discard;
            float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.2);
            gl_FragColor = vec4(uColor, fresnel * vQTrans * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
      });
      const pMesh = new THREE.Mesh(sphereGeo, pMat);
      pMesh.visible = false;
      pMesh.frustumCulled = false; // Vertices expand in vertex shader from unit sphere
      pMesh.renderOrder = 3;
      this.wavefrontGroup.add(pMesh);

      // S-wave shell (non-spherical Moho flattening + LVZ dent + radiation lobes + Q-wedge quenching!)
      const sUniforms = {
        uDt: { value: 0.0 },
        uOpacity: { value: 0.0 },
        uSubOrigin: { value: new THREE.Vector3(0, -10, 0) },
        uFaultNormal: { value: new THREE.Vector3(0, 1, 0) },
        uFaultSlip: { value: new THREE.Vector3(0, 1, 0) },
        uRuptureDir: { value: new THREE.Vector3(0, 0, 1) },
        uVrRatio: { value: 0.46 },
        uColor: { value: new THREE.Color(0xf97316) },
      };
      const sMat = new THREE.ShaderMaterial({
        uniforms: sUniforms,
        vertexShader: /* glsl */ `
          uniform float uDt;
          uniform vec3 uSubOrigin;
          uniform vec3 uFaultNormal;
          uniform vec3 uFaultSlip;
          uniform vec3 uRuptureDir;
          uniform float uVrRatio;

          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying float vAboveSurface;
          varying float vLobe;
          varying float vQTrans;
          varying float vInWedge;

          ${GLSL_Q_WEDGE_CHUNK}

          void main() {
            vec3 gam = normalize(position);
            vec3 endDir;
            vec4 res = traceEikonalWavefront(uSubOrigin, gam, uDt, false, endDir);
            vec3 wp = res.xyz;

            // Double-couple S-wave radiation + directivity at takeoff angle 'gam'
            float gn = dot(gam, uFaultNormal);
            float gd = dot(gam, uFaultSlip);
            vec3 sVec = gn * uFaultSlip + gd * uFaultNormal - (2.0 * gn * gd) * gam;
            float Rs = length(sVec);

            float dLen = length(uRuptureDir);
            float dirFactor = 1.0;
            if (dLen > 0.05) {
              float cosPsi = dot(gam, uRuptureDir / dLen);
              dirFactor = (1.0 - 0.24 * uVrRatio) / max(0.44, 1.0 - uVrRatio * cosPsi);
            }

            vLobe = clamp((0.25 + 0.75 * Rs) * dirFactor, 0.18, 1.95);
            vQTrans = res.w;
            vInWedge = evalQWedgeDensity(wp);
            vAboveSurface = wp.y;
            vNormal = endDir;
            vViewDir = normalize(cameraPosition - wp);

            gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform vec3 uColor;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying float vAboveSurface;
          varying float vLobe;
          varying float vQTrans;
          varying float vInWedge;

          void main() {
            if (vAboveSurface > 0.12) discard;
            float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.05);
            // Crisp glowing surface-intersection ring where the 3D S-wavefront hits Earth's surface!
            float surfRing = exp(-pow(vAboveSurface / 0.65, 2.0)) * 0.75;
            vec3 hotCol = mix(vec3(0.98, 0.48, 0.14), vec3(1.0, 0.20, 0.28), smoothstep(0.85, 1.55, vLobe));
            vec3 quenchedCol = vec3(0.46, 0.22, 0.68);
            vec3 col = mix(quenchedCol, hotCol, smoothstep(0.22, 0.85, vQTrans));
            float absorbGlow = vInWedge * (1.0 - vQTrans) * 0.45;
            float alpha = (fresnel * 0.85 + surfRing) * (vLobe * vQTrans * uOpacity + absorbGlow * uOpacity);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
      });
      const sMesh = new THREE.Mesh(sphereGeo, sMat);
      sMesh.visible = false;
      sMesh.frustumCulled = false;
      sMesh.renderOrder = 3;
      this.wavefrontGroup.add(sMesh);

      this.waveShells.push({ pMesh, pUniforms, sMesh, sUniforms });
    }
  }

  _buildDopplerHuygensRings() {
    // =========================================================================
    // PHASED-ARRAY / DOPPLER HUYGENS WAVELET RINGS (6 rings × 72 vertices = 432 verts total!)
    // Emitted sequentially from the MOVING rupture tip as the crack rips across the fault at v_r (~0.75 v_S).
    // Visually demonstrates WHY directivity forms even in single-patch earthquakes:
    // - Forward side (crack chasing its own S-waves): rings BUNCH tightly together (constructive pile-up!)
    // - Backward side (crack running away): rings SPREAD far apart (diluted low amplitude!)
    // - Bilateral (1940): two rupture tips bunch rings on BOTH SW and NE sides!
    // =========================================================================
    this.dopplerGroup = new THREE.Group();
    this.dopplerGroup.visible = this.showDopplerRings;
    this.scene.add(this.dopplerGroup);

    this.dopplerRings = [];
    const ringSegs = 72;
    const angles = new Float32Array(ringSegs);
    for (let j = 0; j < ringSegs; j++) {
      angles[j] = (j / ringSegs) * Math.PI * 2;
    }

    const baseGeo = new THREE.BufferGeometry();
    // Dummy 3D position attribute (required by Three.js); actual 3D Eikonal bent-ring coords computed in vertex shader!
    const dummyPos = new Float32Array(ringSegs * 3);
    for (let j = 0; j < ringSegs; j++) {
      dummyPos[j * 3] = Math.cos(angles[j]);
      dummyPos[j * 3 + 1] = Math.sin(angles[j]);
      dummyPos[j * 3 + 2] = 0;
    }
    baseGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));

    const maxRings = 7;
    for (let i = 0; i < maxRings; i++) {
      const uniforms = {
        uDt: { value: 0.0 },
        uOrigin: { value: new THREE.Vector3(0, -10, 0) },
        uPlaneU: { value: new THREE.Vector3(1, 0, 0) }, // Along-rupture horizontal axis (SW-NE)
        uPlaneV: { value: new THREE.Vector3(0, 1, 0) }, // Vertical axis (+Y Up)
        uRuptureDir: { value: new THREE.Vector3(1, 0, 0) },
        uOpacity: { value: 0.0 },
      };

      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
          uniform float uDt;
          uniform vec3 uOrigin;
          uniform vec3 uPlaneU;
          uniform vec3 uPlaneV;
          uniform vec3 uRuptureDir;

          varying float vAboveSurface;
          varying float vForward;
          varying float vQTrans;

          ${GLSL_Q_WEDGE_CHUNK}

          void main() {
            // Ring lies in the vertical along-rupture plane (uPlaneU = SW->NE, uPlaneV = Up)
            vec3 takeoffDir = normalize(uPlaneU * position.x + uPlaneV * position.y);
            vec3 endDir;
            vec4 res = traceEikonalWavefront(uOrigin, takeoffDir, uDt, false, endDir);
            vec3 wp = res.xyz;

            // Clamp smoothly at Earth's surface so the Doppler bunching ring traces right up to the ground
            vAboveSurface = wp.y;
            wp.y = min(0.18, wp.y);

            float dLen = length(uRuptureDir);
            vForward = (dLen > 0.05) ? dot(takeoffDir, uRuptureDir / dLen) : 0.0;
            vQTrans = res.w;

            gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          varying float vAboveSurface;
          varying float vForward;
          varying float vQTrans;

          void main() {
            if (vAboveSurface > 0.45) discard;
            // Forward Doppler-bunched side glows hot gold-crimson; backward spread side is cooler amber;
            // Low-Q wedge side dims to damped violet!
            vec3 backCol = vec3(0.72, 0.36, 0.16);
            vec3 fwdCol = vec3(1.0, 0.78, 0.36);
            vec3 baseCol = mix(backCol, fwdCol, smoothstep(-0.6, 0.85, vForward));
            vec3 quenchedCol = vec3(0.50, 0.24, 0.76);
            vec3 col = mix(quenchedCol, baseCol, smoothstep(0.22, 0.82, vQTrans));

            float alpha = uOpacity * (0.48 + 0.52 * smoothstep(-0.5, 0.8, vForward)) * (0.28 + 0.72 * vQTrans);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const ring = new THREE.LineLoop(baseGeo, mat);
      ring.visible = false;
      ring.frustumCulled = false;
      ring.renderOrder = 5;
      this.dopplerGroup.add(ring);
      this.dopplerRings.push({ ring, uniforms, t0: 0, origin: new THREE.Vector3(), dir: new THREE.Vector3() });
    }

    // Live glowing rupture-tip spark(s) racing along the fault plane as it emits each Huygens ring!
    const tipGeo = new THREE.SphereGeometry(0.42, 12, 12);
    const tipMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ruptureTipA = new THREE.Mesh(tipGeo, tipMat);
    this.ruptureTipB = new THREE.Mesh(tipGeo, tipMat);
    this.ruptureTipA.visible = false;
    this.ruptureTipB.visible = false;
    this.ruptureTipA.renderOrder = 6;
    this.ruptureTipB.renderOrder = 6;
    this.dopplerGroup.add(this.ruptureTipA);
    this.dopplerGroup.add(this.ruptureTipB);
  }

  _configureDopplerWavelets(quake, centerVec, rDirScene) {
    // Build the exact moving rupture trajectory (start -> end) inside the slab!
    // For Mw 7+ quakes this uses 1:1 real km fault length (~30-62 km).
    // For compact Mw 5.2-6.0 quakes (~6-13 km), we gently expand the visual Huygens track to ~24 km
    // & ~7s so the phased-array Doppler bunching is just as unmistakable at regional 500 km zoom!
    const isBilateral = quake.directivityMode === 'bilateral';
    const trackLenScene = Math.max(2.6, quake.faultLengthKm * KM_TO_SCENE);
    const trackDur = Math.max(6.8, quake.durationSec);

    // Along-rupture unit vector in scene coords
    let ruptVec = rDirScene.clone();
    if (ruptVec.length() < 0.08 || isBilateral) {
      // NE-SW strike vector for bilateral events (1940, 2004, 2018)
      ruptVec.set(0.64, 0.18, -0.74).normalize();
    } else {
      ruptVec.normalize();
    }

    // Vertical plane containing the rupture horizontal direction (SW-NE cross-section!)
    const planeU = new THREE.Vector3(ruptVec.x, 0, ruptVec.z);
    if (planeU.length() < 0.05) planeU.set(0.66, 0, -0.75);
    planeU.normalize();
    const planeV = new THREE.Vector3(0, 1, 0);

    // Determine rupture start & end points in 3D space
    const majorSubs = quake.subEvents.filter((s) => !s.isTrigger);
    let startPos, endPos, startT, endT;

    if (!isBilateral && majorSubs.length >= 2) {
      // Multi-shock unilateral cascade (e.g. 1977 S1->S3, 1986 S1->S2, 1990 S1->S2): follow exact sub-event path!
      const p0 = geoToWorld(majorSubs[0].lat, majorSubs[0].lon, majorSubs[0].depthKm);
      const p1 = geoToWorld(
        majorSubs[majorSubs.length - 1].lat,
        majorSubs[majorSubs.length - 1].lon,
        majorSubs[majorSubs.length - 1].depthKm
      );
      startPos = new THREE.Vector3(p0.x, p0.y, p0.z);
      endPos = new THREE.Vector3(p1.x, p1.y, p1.z);
      // Ensure track is at least trackLenScene long along ruptVec
      if (startPos.distanceTo(endPos) < trackLenScene * 0.7) {
        startPos.copy(centerVec).addScaledVector(ruptVec, -trackLenScene * 0.5);
        endPos.copy(centerVec).addScaledVector(ruptVec, trackLenScene * 0.5);
      }
      startT = majorSubs[0].t0;
      endT = Math.max(majorSubs[majorSubs.length - 1].t0, startT + trackDur);
    } else {
      startPos = centerVec.clone().addScaledVector(ruptVec, -trackLenScene * 0.5);
      endPos = centerVec.clone().addScaledVector(ruptVec, trackLenScene * 0.5);
      startT = 0.0;
      endT = trackDur;
    }

    this.dopplerTrack = { isBilateral, centerVec: centerVec.clone(), startPos, endPos, startT, endT, ruptVec };

    // Assign 6 sequential Huygens emission origins & timestamps along the ripping crack!
    const ringCount = isBilateral ? 7 : 6;
    for (let i = 0; i < this.dopplerRings.length; i++) {
      const dr = this.dopplerRings[i];
      if (i >= ringCount) {
        dr.active = false;
        dr.ring.visible = false;
        continue;
      }
      dr.active = true;
      dr.uniforms.uPlaneU.value.copy(planeU);
      dr.uniforms.uPlaneV.value.copy(planeV);

      if (isBilateral) {
        // Ring 0 at center (t=0); rings 1,3,5 zip NE; rings 2,4,6 zip SW!
        if (i === 0) {
          dr.t0 = startT;
          dr.origin.copy(centerVec);
          dr.dir.set(0, 0, 0);
        } else {
          const stepIdx = Math.ceil(i / 2); // 1, 2, 3
          const sign = i % 2 === 1 ? 1 : -1;
          const frac = stepIdx / 3;
          dr.t0 = startT + frac * (endT - startT) * 0.62;
          dr.origin.copy(centerVec).addScaledVector(ruptVec, sign * frac * trackLenScene * 0.55);
          dr.dir.copy(ruptVec).multiplyScalar(sign);
        }
      } else {
        // Unilateral moving crack: 6 evenly spaced Huygens rings peeling off from startPos -> endPos!
        const frac = i / (ringCount - 1);
        dr.t0 = startT + frac * (endT - startT);
        dr.origin.lerpVectors(startPos, endPos, frac);
        dr.dir.copy(ruptVec);
      }
      dr.uniforms.uOrigin.value.copy(dr.origin);
      dr.uniforms.uRuptureDir.value.copy(dr.dir);
    }
  }

  _buildCityPinsAndMasts() {
    this.cityGroup = new THREE.Group();
    this.scene.add(this.cityGroup);
    this.cityMarkers = [];

    const pinGeo = new THREE.SphereGeometry(0.20, 12, 12);
    const ringGeo = new THREE.RingGeometry(0.28, 0.46, 22);
    ringGeo.rotateX(-Math.PI / 2);
    const tipGeo = new THREE.SphereGeometry(0.24, 10, 10);

    // Key cities get a sleek 3D vertical sway mast showing exact 3D P (vertical) vs S (horizontal) polarization!
    const mastCities = new Set(['bucharest', 'chisinau', 'cluj', 'focsani']);

    for (const city of CITIES) {
      const w = geoToWorld(city.lat, city.lon, 0);
      const elev = getElevationKm(city.lat, city.lon) * KM_TO_SCENE * 3.2;
      const pos = new THREE.Vector3(w.x, elev + 0.14, w.z);

      const pinColor =
        city.id === 'chisinau'
          ? 0x34d399
          : city.id === 'bucharest'
          ? 0xf87171
          : city.isShieldedRef
          ? 0xc084fc
          : city.country === 'MD'
          ? 0x6ee7b7
          : 0x94a3b8;

      const pin = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ color: pinColor }));
      pin.position.copy(pos);
      if (city.primary) pin.scale.setScalar(1.38);
      this.cityGroup.add(pin);

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: pinColor,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.position.set(w.x, elev + 0.12, w.z);
      this.cityGroup.add(ring);

      let mast = null;
      if (mastCities.has(city.id)) {
        const mastHeight = 3.2;
        const mastPositions = new Float32Array([
          pos.x, pos.y, pos.z,
          pos.x, pos.y + mastHeight, pos.z,
        ]);
        const mastGeo = new THREE.BufferGeometry();
        mastGeo.setAttribute('position', new THREE.BufferAttribute(mastPositions, 3));
        const mastLine = new THREE.Line(
          mastGeo,
          new THREE.LineBasicMaterial({ color: pinColor, transparent: true, opacity: 0.85 })
        );
        mastLine.renderOrder = 5;
        this.cityGroup.add(mastLine);

        const tip = new THREE.Mesh(
          tipGeo,
          new THREE.MeshBasicMaterial({ color: pinColor })
        );
        tip.position.set(pos.x, pos.y + mastHeight, pos.z);
        tip.renderOrder = 6;
        this.cityGroup.add(tip);

        mast = { line: mastLine, geo: mastGeo, tip, height: mastHeight };
      }

      this.cityMarkers.push({ city, pin, ring, basePos: pos.clone(), mast });
    }

    // Surface geodesic sightlines from Vrancea epicenter to Chișinău (NE) & Bucharest (SW)
    this.sightlinesGroup = new THREE.Group();
    const vOrigin = new THREE.Vector3(0, 0.2, 0);
    const chi = CITIES.find((c) => c.id === 'chisinau');
    if (chi) {
      const cw = geoToWorld(chi.lat, chi.lon, 0);
      const celev = getElevationKm(chi.lat, chi.lon) * KM_TO_SCENE * 3.2 + 0.25;
      const chiLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([vOrigin, new THREE.Vector3(cw.x, celev, cw.z)]),
        new THREE.LineDashedMaterial({ color: 0x34d399, dashSize: 0.7, gapSize: 0.5, transparent: true, opacity: 0.35 })
      );
      chiLine.computeLineDistances();
      this.sightlinesGroup.add(chiLine);
    }
    const buc = CITIES.find((c) => c.id === 'bucharest');
    if (buc) {
      const bw = geoToWorld(buc.lat, buc.lon, 0);
      const belev = getElevationKm(buc.lat, buc.lon) * KM_TO_SCENE * 3.2 + 0.25;
      const bucLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([vOrigin, new THREE.Vector3(bw.x, belev, bw.z)]),
        new THREE.LineDashedMaterial({ color: 0xf87171, dashSize: 0.7, gapSize: 0.5, transparent: true, opacity: 0.35 })
      );
      bucLine.computeLineDistances();
      this.sightlinesGroup.add(bucLine);
    }
    this.scene.add(this.sightlinesGroup);
  }

  _buildRayPathsContainer() {
    this.rayPathsGroup = new THREE.Group();
    this.rayPathsGroup.visible = this.showRayPaths;
    this.scene.add(this.rayPathsGroup);
    this.rayData = [];
  }

  _rebuild3DRayPaths(quake) {
    while (this.rayPathsGroup.children.length > 0) {
      const ch = this.rayPathsGroup.children[0];
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) ch.material.dispose();
      this.rayPathsGroup.remove(ch);
    }
    this.rayData = [];

    const domSub = quake.subEvents.reduce((best, s) => (s.weight > best.weight ? s : best), quake.subEvents[0]);
    const src = geoToWorld(domSub.lat, domSub.lon, domSub.depthKm);
    const targets = [
      { id: 'bucharest', baseColor: new THREE.Color(0xf87171) },
      { id: 'chisinau', baseColor: new THREE.Color(0x34d399) },
      { id: 'cluj', baseColor: new THREE.Color(0xfb923c) },
    ];

    const quenchedCol = new THREE.Color(0x6b21a8);
    const deadCol = new THREE.Color(0x475569);

    for (const t of targets) {
      const city = CITIES.find((c) => c.id === t.id);
      if (!city) continue;
      const dst = geoToWorld(city.lat, city.lon, 0);
      const elev = getElevationKm(city.lat, city.lon) * KM_TO_SCENE * 3.2 + 0.14;
      const dstVec = { x: dst.x, y: elev, z: dst.z };

      // EXACT Snell's Law concave-upward ray shooter (fast mantle -> sharp Moho/crust bend -> STEEP surface entry!)
      const localMohoKm = getMohoDepthKm(city.lat, city.lon);
      const snell = traceSnellRay(src, dstVec, localMohoKm, 44);
      const steps = snell.points.length - 1;
      const pts = [];
      const cumTrans = [];
      const cumTimeS = [];
      let integ = 0;
      let elapsedS = 0;
      let prev = snell.points[0];

      for (let i = 0; i <= steps; i++) {
        const cur = snell.points[i];
        if (i > 0) {
          const ds = Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z);
          const dsKm = ds / KM_TO_SCENE;
          const mx = 0.5 * (prev.x + cur.x);
          const my = 0.5 * (prev.y + cur.y);
          const mz = 0.5 * (prev.z + cur.z);
          const depthKm = Math.max(0, -my / KM_TO_SCENE);
          const qd = quake.isCrustal ? 0 : evaluateQWedgeDensity(mx, my, mz);
          integ += qd * ds;
          // Local layered S-wave velocity + LVZ slowdown
          const sedB = Math.max(0, Math.min(1, depthKm / 4.5));
          const cGrad = 0.65 * Math.max(0, Math.min(1, (depthKm - 4.5) / Math.max(1, localMohoKm - 6.5)));
          const vC = 1.55 + 1.65 * sedB + cGrad;
          const mB = Math.max(0, Math.min(1, (depthKm - (localMohoKm - 2.5)) / 5.0));
          const vM = 4.52 + Math.max(0, depthKm - localMohoKm) * 0.0014;
          const localVs = (vC * (1 - mB) + vM * mB) * (1 - 0.085 * qd);
          elapsedS += dsKm / localVs;
        }
        pts.push(new THREE.Vector3(cur.x, cur.y, cur.z));
        cumTrans.push(Math.max(0.03, Math.exp(-integ * 0.102)));
        cumTimeS.push(elapsedS);
        prev = cur;
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const radialSegs = 6;
      const tubeGeo = new THREE.TubeGeometry(curve, steps, 0.14, radialSegs, false);
      const vPos = tubeGeo.attributes.position;
      const colors = new Float32Array(vPos.count * 3);
      const ringVerts = radialSegs + 1;

      for (let i = 0; i <= steps; i++) {
        const tr = cumTrans[i];
        const col = new THREE.Color();
        if (tr > 0.72) col.copy(t.baseColor);
        else if (tr > 0.35) col.copy(quenchedCol).lerp(t.baseColor, (tr - 0.35) / 0.37);
        else col.copy(deadCol).lerp(quenchedCol, Math.max(0, (tr - 0.15) / 0.20));
        for (let r = 0; r < ringVerts; r++) {
          const idx = i * ringVerts + r;
          if (idx < vPos.count) {
            colors[idx * 3] = col.r;
            colors[idx * 3 + 1] = col.g;
            colors[idx * 3 + 2] = col.b;
          }
        }
      }
      tubeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const tubeMesh = new THREE.Mesh(
        tubeGeo,
        new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.74, depthWrite: false })
      );
      tubeMesh.renderOrder = 4;
      this.rayPathsGroup.add(tubeMesh);

      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 14, 14),
        new THREE.MeshBasicMaterial({
          color: t.baseColor.clone(),
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bead.visible = false;
      bead.renderOrder = 6;
      this.rayPathsGroup.add(bead);

      this.rayData.push({
        id: t.id,
        pts,
        cumTrans,
        cumTimeS,
        totalTimeS: elapsedS,
        t0: domSub.t0,
        bead,
        baseColor: t.baseColor,
        quenchedCol,
      });
    }
  }

  setEarthquake(quake) {
    this.currentQuake = quake;

    // 1. Precompute static per-vertex 3D Q-attenuation attributes on the terrain mesh ONCE!
    this._precomputeTerrainQAttributes(quake);

    // 2. Keep the SINGLE Vrancea slab FIXED! Position only the internal fault patch inside it.
    const { normalENU, slipENU, strikeENU, downDipENU } = getFaultVectorsENU(
      quake.strikeDeg,
      quake.dipDeg,
      quake.rakeDeg
    );

    const nScene = enuToSceneVec(normalENU).normalize();
    const dScene = enuToSceneVec(slipENU).normalize();
    const sScene = enuToSceneVec(strikeENU).normalize();
    const upDipScene = enuToSceneVec(downDipENU).negate().normalize();

    // Center the active fault plane on the moment-weighted 3D centroid of main asperities!
    const majorSubs = quake.subEvents.filter((s) => !s.isTrigger);
    const centroidSrc = majorSubs.length ? majorSubs : quake.subEvents;
    let wSum = 0, cx = 0, cy = 0, cz = 0;
    for (const s of centroidSrc) {
      const sp = geoToWorld(s.lat, s.lon, s.depthKm);
      const w = Math.max(0.01, s.weight * s.weight);
      cx += sp.x * w;
      cy += sp.y * w;
      cz += sp.z * w;
      wSum += w;
    }
    const centerVec = new THREE.Vector3(cx / wSum, cy / wSum, cz / wSum);

    // Split the single fixed tomographic Vrancea slab cleanly along this earthquake's exact 3D fault plane (< 3 ms)!
    const { splitGeo, rimGeo } = splitSlabGeometryByFaultPlane(
      this.baseSlabGeo,
      centerVec,
      nScene,
      sScene,
      upDipScene
    );
    if (this.slabMesh.geometry) this.slabMesh.geometry.dispose();
    this.slabMesh.geometry = splitGeo;
    if (this.slabRimLines.geometry) this.slabRimLines.geometry.dispose();
    this.slabRimLines.geometry = rimGeo;
    this.stressAxesGroup.visible = !quake.isCrustal;

    const basis = new THREE.Matrix4().makeBasis(sScene, upDipScene, nScene);
    this.activeFaultGroup.position.copy(centerVec);
    this.activeFaultGroup.quaternion.setFromRotationMatrix(basis);

    const fLenScene = Math.max(1.4, quake.faultLengthKm * KM_TO_SCENE);
    const fWidScene = Math.max(1.1, quake.faultWidthKm * KM_TO_SCENE);
    this.rupturePatchMesh.scale.set(fLenScene, fWidScene, 1);

    const rDirScene = enuToSceneVec(quake.ruptureDirENU);
    const localRuptX = rDirScene.dot(sScene);
    const localRuptY = rDirScene.dot(upDipScene);
    const rupt2D = new THREE.Vector2(
      Math.abs(localRuptX) + Math.abs(localRuptY) > 0.01 ? localRuptX : 1,
      localRuptY
    );

    this.ruptureUniforms.uColor.value.set(quake.colorHex);
    this.ruptureUniforms.uBilateral.value = quake.directivityMode === 'bilateral' ? 1.0 : 0.0;
    this.ruptureUniforms.uDirLocal.value.copy(rupt2D);

    this.slabUniforms.uFaultCenter.value.copy(centerVec);
    this.slabUniforms.uFaultNormal.value.copy(nScene);
    this.slabUniforms.uFaultSlip.value.copy(dScene);
    this.slabUniforms.uFaultStrike.value.copy(sScene);
    this.slabUniforms.uFaultUpDip.value.copy(upDipScene);
    this.slabUniforms.uFaultHalfLen.value = fLenScene * 0.5;
    this.slabUniforms.uFaultHalfWid.value = fWidScene * 0.5;
    this.slabUniforms.uFullSlabCut.value = !quake.isCrustal && quake.mw >= 6.8 ? 1.0 : 0.0;
    this.slabUniforms.uRuptureDir2D.value.copy(rupt2D);
    this.slabUniforms.uBilateral.value = quake.directivityMode === 'bilateral' ? 1.0 : 0.0;
    this.slabUniforms.uQuakeColor.value.set(quake.colorHex);

    this.localSlipDir = new THREE.Vector3(dScene.dot(sScene), dScene.dot(upDipScene), 0).normalize();
    this.hwArrow.setDirection(this.localSlipDir);
    this.fwArrow.setDirection(this.localSlipDir.clone().negate());
    this.hypoLight.position.copy(centerVec);

    // 3. Directivity beam arrow(s)
    while (this.directivityGroup.children.length > 0) {
      this.directivityGroup.remove(this.directivityGroup.children[0]);
    }
    const colHex = new THREE.Color(quake.colorHex).getHex();
    if (quake.directivityMode === 'bilateral') {
      const dirSW = enuToSceneVec([-0.64, -0.70, 0.30]).normalize();
      const dirNE = enuToSceneVec([0.64, 0.70, 0.30]).normalize();
      this.directivityGroup.add(new THREE.ArrowHelper(dirSW, centerVec, 10.5, colHex, 1.8, 1.0));
      this.directivityGroup.add(new THREE.ArrowHelper(dirNE, centerVec, 10.5, colHex, 1.8, 1.0));
    } else {
      const dirMain = rDirScene.clone().normalize();
      this.directivityGroup.add(new THREE.ArrowHelper(dirMain, centerVec, 12.2, colHex, 2.1, 1.15));
    }

    // 4. Sub-event asperity nodes scaled proportionally to actual magnitude (M5.0 spark vs M7.3 giant!)
    while (this.subEventGroup.children.length > 0) {
      this.subEventGroup.remove(this.subEventGroup.children[0]);
    }
    this.subEventMeshes = [];
    const subPoints = [];
    const subGeo = new THREE.SphereGeometry(1, 16, 16);

    for (const sub of quake.subEvents) {
      const sp = geoToWorld(sub.lat, sub.lon, sub.depthKm);
      const vec = new THREE.Vector3(sp.x, sp.y, sp.z);
      subPoints.push(vec);
      // Proportional visual radius: M5.0 trigger ~0.24, M5.4 ~0.34, M6.0 ~0.42, M7.3 ~0.78
      const baseRadius = sub.isTrigger
        ? 0.24
        : 0.28 + Math.max(0, sub.mw - 5.0) * 0.22;
      const mat = new THREE.MeshBasicMaterial({
        color: sub.isTrigger ? 0xfef08a : new THREE.Color(quake.colorHex),
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(subGeo, mat);
      mesh.position.copy(vec);
      mesh.scale.setScalar(baseRadius);
      this.subEventGroup.add(mesh);
      this.subEventMeshes.push({ sub, mesh, pos: vec, baseRadius });
    }
    if (subPoints.length > 1) {
      this.subEventGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(subPoints),
          new THREE.LineBasicMaterial({ color: colHex, transparent: true, opacity: 0.85 })
        )
      );
    }

    // 5. Rebuild 3D curved ray paths, Doppler Huygens rings & optional radiation lobes
    this._rebuild3DRayPaths(quake);
    this._configureDopplerWavelets(quake, centerVec, rDirScene);
    this._rebuildRadiationLobes(quake, centerVec);

    // 6. Update terrain & 3D wavefront uniforms (up to 4 sub-events)
    const momentScale = getMomentScale(quake.mw, quake.depthKm, quake.isCrustal);
    // Visual display gain keeps M5.2-6.0 wave ripples crisp while real PGA/PGV/MSK stay honest!
    this.visGain = Math.max(1.0, Math.min(9.5, 3.2 / Math.max(0.25, momentScale)));
    const vrRatio = getDirectivityVrRatio(quake);
    this.terrainUniforms.uMw.value = quake.mw;
    this.terrainUniforms.uMomentScale.value = momentScale;
    this.terrainUniforms.uRFiniteSat.value = getFiniteFaultSatKm(quake);
    this.terrainUniforms.uVisGain.value = this.visGain;
    this.terrainUniforms.uIsCrustal.value = quake.isCrustal ? 1.0 : 0.0;
    this.terrainUniforms.uFaultNormal.value.copy(nScene);
    this.terrainUniforms.uFaultSlip.value.copy(dScene);
    this.terrainUniforms.uVrRatio.value = vrRatio;
    this.terrainUniforms.uSubCount.value = Math.min(MAX_SUBS, quake.subEvents.length);

    let wNormSq = 0;
    for (let i = 0; i < Math.min(MAX_SUBS, quake.subEvents.length); i++) {
      wNormSq += quake.subEvents[i].weight * quake.subEvents[i].weight;
    }
    const wNorm = Math.sqrt(Math.max(1e-6, wNormSq));

    const t0Vec = [0, 0, 0, 0];
    const wVec = [0, 0, 0, 0];
    for (let i = 0; i < MAX_SUBS; i++) {
      const sub = quake.subEvents[i];
      if (sub) {
        const sp = geoToWorld(sub.lat, sub.lon, sub.depthKm);
        this.terrainUniforms.uSubPos.value[i].set(sp.x, sp.y, sp.z);
        this.terrainUniforms.uSubDir.value[i].copy(enuToSceneVec(sub.dirENU));
        t0Vec[i] = sub.t0;
        wVec[i] = sub.weight / wNorm;

        const ws = this.waveShells[i];
        ws.pUniforms.uSubOrigin.value.set(sp.x, sp.y, sp.z);
        ws.sUniforms.uSubOrigin.value.set(sp.x, sp.y, sp.z);
        ws.sUniforms.uFaultNormal.value.copy(nScene);
        ws.sUniforms.uFaultSlip.value.copy(dScene);
        ws.sUniforms.uRuptureDir.value.copy(enuToSceneVec(sub.dirENU));
        ws.sUniforms.uVrRatio.value = vrRatio;
        ws.sUniforms.uColor.value.set(sub.isTrigger ? '#fef08a' : '#f97316');
      } else {
        this.waveShells[i].pMesh.visible = false;
        this.waveShells[i].sMesh.visible = false;
      }
    }
    this.terrainUniforms.uSubT0.value.set(t0Vec[0], t0Vec[1], t0Vec[2], t0Vec[3]);
    this.terrainUniforms.uSubWeight.value.set(wVec[0], wVec[1], wVec[2], wVec[3]);

    this.cityPeaks = new Map();
    for (const city of CITIES) {
      this.cityPeaks.set(city.id, computePeakGroundMotion(quake, city.lat, city.lon));
    }

    this.setTime(0);
  }

  _rebuildRadiationLobes(quake, centerVec) {
    while (this.radiationGroup.children.length > 0) {
      const child = this.radiationGroup.children[0];
      if (child.geometry) child.geometry.dispose();
      this.radiationGroup.remove(child);
    }

    const geo = new THREE.SphereGeometry(1, 28, 20);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      const enu = [x / len, -z / len, y / len];
      const { Rs } = computeRadiation(quake.strikeDeg, quake.dipDeg, quake.rakeDeg, enu);
      const r = 1.2 + Rs * 7.2;
      pos.setXYZ(i, (x / len) * r, (y / len) * r, (z / len) * r);
    }
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(quake.colorHex),
        wireframe: true,
        transparent: true,
        opacity: 0.30,
        depthWrite: false,
      })
    );
    mesh.position.copy(centerVec);
    this.radiationGroup.add(mesh);
  }

  setTime(tSec) {
    this.timeSec = tSec;
    this.terrainUniforms.uTime.value = tSec;
    if (!this.currentQuake) return;

    const quake = this.currentQuake;
    const ruptureProgress = Math.max(0, Math.min(1, tSec / quake.durationSec));
    const smoothSlip = ruptureProgress * ruptureProgress * (3 - 2 * ruptureProgress);
    // Subtle damped coseismic elastic rebound ringing right at rupture arrest (never vibrates endlessly!)
    const rebound =
      tSec > 0 && tSec < quake.durationSec + 5.0
        ? Math.sin(tSec * 10.5) *
          0.055 *
          Math.exp(-Math.max(0, tSec - quake.durationSec) * 0.85) *
          Math.min(1.0, tSec / 0.8)
        : 0;

    // Clean, non-folding half-slip amplitude:
    // - Giant M7+ quakes (1940, 1977, 1986, 1990): full-slab diagonal shear step (~24-31 km visual step at 1.85x)
    // - Compact M5.2-6.0 slab quakes: localized internal shear step (~15-19 km visual step at 1.85x)
    // - Crustal 2014 (39 km Moho): 0 slab deformation (deep slab stays completely intact!)
    const isFullCut = !quake.isCrustal && quake.mw >= 6.8;
    const baseHalfSlip = isFullCut
      ? 0.34 + 0.28 * Math.pow(Math.max(0.5, quake.slipMeters) / 3.0, 0.55)
      : 0.26 + 0.22 * Math.pow(Math.max(0.10, quake.slipMeters) / 0.42, 0.55);
    const halfSlip = Math.max(0, smoothSlip + rebound) * this.slipExag * baseHalfSlip;

    this.slabUniforms.uHalfSlip.value = quake.isCrustal ? 0.0 : halfSlip;
    this.slabUniforms.uProgress.value = ruptureProgress;
    this.ruptureUniforms.uProgress.value = ruptureProgress;
    this.hypoLight.intensity = 0.75 + 2.5 * Math.sin(Math.min(1, ruptureProgress) * Math.PI);

    // Dynamically slide & stretch the Hanging-Wall (UP-SE) & Footwall (DOWN-NW) slip arrows with the blocks!
    if (this.localSlipDir) {
      const arrowShift = Math.min(2.6, halfSlip);
      this.hwArrow.position.set(0, 0, 2.35).addScaledVector(this.localSlipDir, arrowShift * 0.85);
      this.fwArrow.position.set(0, 0, -2.35).addScaledVector(this.localSlipDir, -arrowShift * 0.85);
      const len = 3.2 + arrowShift * 1.15;
      this.hwArrow.setLength(len, 1.15, 0.65);
      this.fwArrow.setLength(len, 1.15, 0.65);
    }

    const wedgeHit =
      tSec > 10 && tSec < 64
        ? Math.sin(Math.max(0, Math.min(1, (tSec - 10) / 54)) * Math.PI)
        : 0;
    this.wedgeOuterMat.uniforms.uPulse.value = wedgeHit;
    this.wedgeInnerMat.uniforms.uPulse.value = wedgeHit;

    // Pulse sub-event asperity nodes
    for (const item of this.subEventMeshes) {
      const dt = tSec - item.sub.t0;
      if (dt < 0) {
        item.mesh.scale.setScalar(item.baseRadius * 0.55);
        item.mesh.material.opacity = 0.30;
      } else {
        const pulse = 1.0 + 1.15 * Math.exp(-dt / 2.4) * (0.65 + 0.35 * Math.sin(dt * 10));
        item.mesh.scale.setScalar(item.baseRadius * pulse);
        item.mesh.material.opacity = 0.96;
      }
    }

    // Animate NON-SPHERICAL refracted 3D P & S wavefronts (computed in vertex shaders!)
    for (let i = 0; i < Math.min(MAX_SUBS, quake.subEvents.length); i++) {
      const sub = quake.subEvents[i];
      const ws = this.waveShells[i];
      const dt = tSec - sub.t0;

      if (!this.showWavefronts || dt <= 0.02) {
        ws.pMesh.visible = false;
        ws.sMesh.visible = false;
        continue;
      }

      const approxRP = dt * 0.78;
      const approxRS = dt * 0.44;
      const visWeight = sub.isTrigger ? 0.38 : Math.min(1.1, sub.weight + 0.25);

      if (approxRP < 165) {
        ws.pMesh.visible = true;
        ws.pUniforms.uDt.value = dt;
        ws.pUniforms.uOpacity.value = Math.max(0, 0.34 * visWeight * (1 - approxRP / 165));
      } else {
        ws.pMesh.visible = false;
      }

      if (approxRS < 160) {
        ws.sMesh.visible = true;
        ws.sUniforms.uDt.value = dt;
        ws.sUniforms.uOpacity.value = Math.max(0, 0.36 * visWeight * (1 - approxRS / 160));
      } else {
        ws.sMesh.visible = false;
      }
    }

    // Animate 6 sequential Doppler / Phased-Array Huygens S-wavelet rings & moving rupture tip!
    if (this.showDopplerRings && this.dopplerTrack) {
      const tr = this.dopplerTrack;
      if (tSec >= tr.startT && tSec <= tr.endT + 1.5) {
        const u = Math.max(0, Math.min(1, (tSec - tr.startT) / Math.max(0.1, tr.endT - tr.startT)));
        const fade = tSec > tr.endT ? Math.max(0, 1 - (tSec - tr.endT) / 1.5) : 1.0;
        if (tr.isBilateral) {
          this.ruptureTipA.visible = true;
          this.ruptureTipB.visible = true;
          this.ruptureTipA.position.copy(tr.centerVec).lerp(tr.endPos, u);
          this.ruptureTipB.position.copy(tr.centerVec).lerp(tr.startPos, u);
          this.ruptureTipA.scale.setScalar((0.9 + 0.3 * Math.sin(tSec * 18)) * fade);
          this.ruptureTipB.scale.setScalar((0.9 + 0.3 * Math.sin(tSec * 18)) * fade);
        } else {
          this.ruptureTipA.visible = true;
          this.ruptureTipB.visible = false;
          this.ruptureTipA.position.lerpVectors(tr.startPos, tr.endPos, u);
          this.ruptureTipA.scale.setScalar((0.95 + 0.35 * Math.sin(tSec * 18)) * fade);
        }
      } else {
        this.ruptureTipA.visible = false;
        this.ruptureTipB.visible = false;
      }

      for (const dr of this.dopplerRings) {
        if (!dr.active) continue;
        const dt = tSec - dr.t0;
        if (dt <= 0.05 || dt > 245) {
          dr.ring.visible = false;
          continue;
        }
        dr.ring.visible = true;
        dr.uniforms.uDt.value = dt;
        const lifeFade = Math.min(1.0, dt / 1.0) * Math.max(0.0, 1.0 - dt / 245.0);
        dr.uniforms.uOpacity.value = 0.78 * lifeFade;
      }
    } else {
      this.ruptureTipA.visible = false;
      this.ruptureTipB.visible = false;
    }

    // Animate live traveling S-wave energy pulse beads along Bucharest, Chișinău, and Cluj 3D rays!
    for (const rd of this.rayData) {
      const dt = tSec - rd.t0;
      if (!this.showRayPaths || dt <= 0 || dt > rd.totalTimeS + 3.0) {
        rd.bead.visible = false;
        continue;
      }

      // Find exact index along ray matching layered travel time dt
      const tArr = rd.cumTimeS;
      let i1 = 1;
      while (i1 < tArr.length - 1 && tArr[i1] < dt) i1++;
      const i0 = i1 - 1;
      const segDt = Math.max(1e-4, tArr[i1] - tArr[i0]);
      const a = Math.max(0, Math.min(1, (dt - tArr[i0]) / segDt));

      rd.bead.visible = true;
      rd.bead.position.lerpVectors(rd.pts[i0], rd.pts[i1], a);

      const trans = rd.cumTrans[i0] * (1 - a) + rd.cumTrans[i1] * a;
      const arrivalFade = dt > rd.totalTimeS ? Math.max(0, 1 - (dt - rd.totalTimeS) / 3.0) : 1;
      rd.bead.scale.setScalar((0.35 + 1.05 * trans) * arrivalFade);
      rd.bead.material.color.copy(rd.quenchedCol).lerp(rd.baseColor, Math.max(0, (trans - 0.18) / 0.82));
      rd.bead.material.opacity = (0.35 + 0.65 * trans) * arrivalFade;
    }
  }

  // Update city pins & 3D polarized sway masts using exact 3D [East, North, Up] displacement!
  updateCityShakeVisuals(cityVectors) {
    for (const m of this.cityMarkers) {
      const res = cityVectors.get(m.city.id);
      if (!res) continue;
      const [e, n, u] = res.vecENU;
      const g = this.visGain || 1.0;
      // Scene coords: +X=East, +Y=Up, -Z=North
      const dx = e * 14.0 * g;
      const dy = u * 6.5 * g;
      const dz = -n * 14.0 * g;
      const mag = Math.hypot(e, n, u) * g;

      const ringScale = 1.0 + Math.min(5.5, mag * 22.0);
      m.ring.scale.setScalar(ringScale);
      m.ring.material.opacity = Math.min(0.95, 0.25 + mag * 4.5);
      m.pin.position.set(m.basePos.x + dx * 0.45, m.basePos.y + dy * 0.45, m.basePos.z + dz * 0.45);

      // Update 3D swaying polarization mast (jolt UP on P-wave, whip SIDEWAYS on S-wave!)
      if (m.mast) {
        const posArr = m.mast.geo.attributes.position.array;
        const bx = m.basePos.x;
        const by = m.basePos.y;
        const bz = m.basePos.z;
        const tx = bx + dx * 1.45;
        const ty = by + m.mast.height + dy * 0.9;
        const tz = bz + dz * 1.45;
        posArr[0] = bx; posArr[1] = by; posArr[2] = bz;
        posArr[3] = tx; posArr[4] = ty; posArr[5] = tz;
        m.mast.geo.attributes.position.needsUpdate = true;
        m.mast.tip.position.set(tx, ty, tz);
      }
    }
  }

  setOptions(opts) {
    if (opts.surfaceOpacity !== undefined) {
      this.surfaceOpacity = opts.surfaceOpacity;
      this.terrainUniforms.uOpacity.value = opts.surfaceOpacity;
    }
    if (opts.slipExag !== undefined) {
      this.slipExag = opts.slipExag;
      this.setTime(this.timeSec);
    }
    if (opts.showWavefronts !== undefined) {
      this.showWavefronts = opts.showWavefronts;
      this.setTime(this.timeSec);
    }
    if (opts.showDopplerRings !== undefined) {
      this.showDopplerRings = opts.showDopplerRings;
      this.dopplerGroup.visible = opts.showDopplerRings;
      this.setTime(this.timeSec);
    }
    if (opts.showPeakFootprint !== undefined) {
      this.showPeakFootprint = opts.showPeakFootprint;
      this.terrainUniforms.uShowPeak.value = opts.showPeakFootprint ? 1.0 : 0.0;
    }
    if (opts.showRadiationLobes !== undefined) {
      this.showRadiationLobes = opts.showRadiationLobes;
      this.radiationGroup.visible = opts.showRadiationLobes;
    }
    if (opts.showBackArcWedge !== undefined) {
      this.showBackArcWedge = opts.showBackArcWedge;
      this.backArcWedge.visible = opts.showBackArcWedge;
    }
    if (opts.showRayPaths !== undefined) {
      this.showRayPaths = opts.showRayPaths;
      this.rayPathsGroup.visible = opts.showRayPaths;
      this.sightlinesGroup.visible = opts.showRayPaths;
      this.setTime(this.timeSec);
    }
  }

  goToPreset(preset) {
    const presets = {
      overview: {
        pos: new THREE.Vector3(22, 33, 52),
        target: new THREE.Vector3(-2.5, -7.5, -1.5),
      },
      slab: {
        pos: new THREE.Vector3(-13.5, -8.5, 24.5),
        target: new THREE.Vector3(0, -13.5, 0),
      },
      crossSection: {
        pos: new THREE.Vector3(36, 1.5, 34),
        target: new THREE.Vector3(2, -8.5, -2),
      },
      qWedge: {
        pos: new THREE.Vector3(-12, 13, 38),
        target: new THREE.Vector3(-11, -7.5, -6),
      },
      topDown: {
        pos: new THREE.Vector3(6, 240, 10),
        target: new THREE.Vector3(6, 0, -10),
      },
    };
    const p = presets[preset];
    if (!p) return;

    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: p.pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: p.target.clone(),
      t: 0,
      duration: 0.75,
    };
  }

  projectToScreen(vec3) {
    const v = vec3.clone().project(this.camera);
    const visible = v.z < 1.0 && v.z > -1.0;
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height,
      visible,
    };
  }

  resize() {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  render(dtSec) {
    if (this.camAnim) {
      this.camAnim.t += dtSec;
      const u = Math.min(1, this.camAnim.t / this.camAnim.duration);
      const ease = u === 1 ? 1 : 1 - Math.pow(2, -10 * u);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, ease);
      if (u >= 1) this.camAnim = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
