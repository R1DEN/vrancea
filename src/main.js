import './style.css';
import { CITIES } from './geo.js';
import {
  EARTHQUAKES,
  HISTORIC_ORDER,
  MODERN_ORDER,
  buildCitySeismicCache,
  evaluateCachedShaking,
  formatMSK,
} from './earthquakes.js';
import { VranceaScene } from './scene.js';
import { DualSeismograph } from './seismograph.js';

const MAX_TIME = 360;

const viewport = document.getElementById('viewport');
const labelsLayer = document.getElementById('labels-layer');
const seismoCanvas = document.getElementById('seismograph');

const scene3d = new VranceaScene(viewport);
const seismo = new DualSeismograph(seismoCanvas);

let currentQuake = EARTHQUAKES['1977'];
let timeSec = 0;
let playing = true;
let speed = 1.0;
let lastFrameMs = performance.now();

// Pre-cached per-city ray/radiation/Q-wedge tables (rebuilt ONLY on earthquake switch -> 0 ray-marching at 60 FPS!)
const cityCaches = new Map();

// Create projected HTML labels for cities & depth/wedge annotations
const cityLabelEls = new Map();
for (const city of CITIES) {
  const el = document.createElement('div');
  const cityCls =
    city.id === 'chisinau'
      ? ' chisinau'
      : city.id === 'bucharest'
      ? ' bucharest'
      : city.id === 'cluj'
      ? ' cluj'
      : '';
  el.className = `map-label${city.primary ? ' primary' : ''}${cityCls}`;
  el.innerHTML = `<span>${city.name}</span><span class="msk-pill" style="display:none"></span>`;
  labelsLayer.appendChild(el);
  cityLabelEls.set(city.id, {
    el,
    pill: el.querySelector('.msk-pill'),
  });
}

const depthLabelEls = scene3d.depthLabels.map((item) => {
  const el = document.createElement('div');
  el.className = `depth-label${item.muted ? ' muted' : ''}${item.isWedgeLabel ? ' wedge' : ''}`;
  el.textContent = item.text;
  labelsLayer.appendChild(el);
  return { item, el };
});

// Dynamic 3D projected labels for sub-event asperities inside the slab
let subLabelEls = [];
let subInspectorRows = [];

// DOM references
const elTitle = document.getElementById('q-title');
const elTime = document.getElementById('q-time');
const elMw = document.getElementById('q-mw');
const elDepth = document.getElementById('q-depth');
const elSdr = document.getElementById('q-sdr');
const elSlip = document.getElementById('q-slip');
const elRupt = document.getElementById('q-rupt');
const elStyle = document.getElementById('q-style');
const elQuakeTabs = document.getElementById('quake-tabs');
const elSubList = document.getElementById('subevent-list');
const elSummary = document.getElementById('q-summary');
const elSlabMotion = document.getElementById('q-slab-motion');
const elCmpBuc = document.getElementById('cmp-buc');
const elCmpChi = document.getElementById('cmp-chi');
const elCmpCluj = document.getElementById('cmp-cluj');

const elTimeline = document.getElementById('timeline');
const elClock = document.getElementById('clock-t');
const btnPlay = document.getElementById('btn-play');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const lblPlay = document.getElementById('lbl-play');
const btnReplay = document.getElementById('btn-replay');
const inspector = document.getElementById('inspector');
const btnTogglePanel = document.getElementById('btn-toggle-panel');

function updatePlayButtonUI() {
  iconPlay.style.display = playing ? 'none' : 'block';
  iconPause.style.display = playing ? 'block' : 'none';
  lblPlay.textContent = playing ? 'Pause' : 'Play';
}

function rebuildSubEventUI(quake) {
  // Remove old 3D sub-event labels
  for (const s of subLabelEls) s.el.remove();
  subLabelEls = [];

  for (const item of scene3d.subEventMeshes) {
    const el = document.createElement('div');
    el.className = 'sub-label';
    el.textContent = `${item.sub.id} M${item.sub.mw.toFixed(1)} (+${item.sub.t0}s)`;
    labelsLayer.appendChild(el);
    subLabelEls.push({ item, el });
  }

  // Build Asperity Cascade rows in Inspector
  elSubList.innerHTML = '';
  subInspectorRows = [];
  for (const sub of quake.subEvents) {
    const row = document.createElement('div');
    row.className = 'sub-row';
    const pct = Math.max(2, sub.momentPct);
    row.innerHTML = `
      <div class="sub-row-top">
        <span class="sub-row-name">${sub.label}</span>
        <span class="sub-row-meta">+${sub.t0.toFixed(1)}s · ${sub.depthKm} km · ${sub.momentPct}% M₀</span>
      </div>
      <div class="sub-bar-track">
        <div class="sub-bar-fill${sub.isTrigger ? ' trigger' : ''}" style="width:${pct}%"></div>
      </div>
    `;
    elSubList.appendChild(row);
    subInspectorRows.push({ sub, row });
  }
}

let currentEra = 'historic';

function renderQuakeTabs(era) {
  currentEra = era;
  document.querySelectorAll('.era-btn').forEach((b) => {
    const isAct = b.dataset.era === era;
    b.classList.toggle('active', isAct);
    b.setAttribute('aria-selected', String(isAct));
  });

  const ids = era === 'modern' ? MODERN_ORDER : HISTORIC_ORDER;
  elQuakeTabs.innerHTML = '';
  for (const id of ids) {
    const q = EARTHQUAKES[id];
    const btn = document.createElement('button');
    btn.className = `quake-btn${currentQuake && currentQuake.id === id ? ' active' : ''}`;
    btn.dataset.quake = id;
    btn.style.setProperty('--q-col', q.colorHex);
    if (currentQuake && currentQuake.id === id) {
      btn.style.borderColor = q.colorHex;
      btn.style.background = `${q.colorHex}26`;
    }
    btn.innerHTML = `<span class="q-year">${q.shortLabel}</span><span class="q-meta">${q.tabMeta}</span>`;
    btn.addEventListener('click', () => selectEarthquake(id));
    elQuakeTabs.appendChild(btn);
  }
}

function selectEarthquake(id) {
  const q = EARTHQUAKES[id];
  if (!q) return;
  currentQuake = q;
  timeSec = 0;
  playing = true;
  updatePlayButtonUI();

  // Keep era tabs synced with selected earthquake
  renderQuakeTabs(q.era);

  // Pre-build cached ray/radiation/Q tables for all 11 cities ONCE!
  cityCaches.clear();
  for (const city of CITIES) {
    cityCaches.set(city.id, buildCitySeismicCache(q, city.lat, city.lon));
  }

  scene3d.setEarthquake(q);
  seismo.setEarthquake(q);
  rebuildSubEventUI(q);

  elTitle.textContent = q.date;
  elTime.textContent = q.timeUtc;
  elMw.innerHTML = `M<sub>w</sub> ${q.mw.toFixed(1)}`;
  elMw.style.borderColor = q.colorHex;
  elMw.style.background = `${q.colorHex}24`;
  elDepth.textContent = q.isCrustal ? `${q.depthKm} km (Moho)` : `${q.depthKm} km`;
  elSdr.textContent = `${q.strikeDeg}° / ${q.dipDeg}° / ${q.rakeDeg}°`;
  const slipStr = q.slipMeters >= 1 ? `~${q.slipMeters.toFixed(1)} m` : `~${Math.round(q.slipMeters * 100)} cm`;
  elSlip.textContent = `${slipStr} · ${q.m0Text}`;
  elRupt.textContent = `M_L ${q.ml}`;
  elStyle.textContent = `${q.faultStyle} · ${q.sourceAgency}`;
  elStyle.classList.toggle('crustal', !!q.isCrustal);

  elSummary.textContent = q.summary;
  elSlabMotion.textContent = q.slabMotionText;
  elCmpBuc.textContent = q.historicalNote.bucharest;
  elCmpChi.textContent = q.historicalNote.chisinau;

  const clujPeak = scene3d.cityPeaks.get('cluj');
  if (clujPeak) {
    elCmpCluj.textContent = q.isCrustal
      ? `MSK ${formatMSK(clujPeak.msk)} • ${clujPeak.pgaG.toFixed(3)}g • Crustal path (above Q-wedge)`
      : `MSK ${formatMSK(clujPeak.msk)} • ${clujPeak.pgaG.toFixed(3)}g • ~${Math.round(
          clujPeak.wedgePathKm
        )} km in wedge (-${clujPeak.absorbedPct}% S-amp)`;
  }

  elTimeline.value = '0';
  elClock.textContent = 'T+00.0 s';
}

document.querySelectorAll('.era-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const era = btn.dataset.era;
    if (era === currentEra) return;
    const firstId = era === 'modern' ? MODERN_ORDER[0] : HISTORIC_ORDER[1]; // 2004 or 1977
    selectEarthquake(firstId);
  });
});

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    scene3d.goToPreset(btn.dataset.cam);
  });
});

btnTogglePanel.addEventListener('click', () => {
  const collapsed = inspector.classList.toggle('collapsed');
  btnTogglePanel.setAttribute('aria-expanded', String(!collapsed));
});

btnPlay.addEventListener('click', () => {
  if (!playing && timeSec >= MAX_TIME - 0.1) timeSec = 0;
  playing = !playing;
  updatePlayButtonUI();
});

btnReplay.addEventListener('click', () => {
  timeSec = 0;
  playing = true;
  updatePlayButtonUI();
});

document.querySelectorAll('.spd-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.spd-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    speed = parseFloat(btn.dataset.speed) || 1.0;
  });
});

elTimeline.addEventListener('input', () => {
  timeSec = parseFloat(elTimeline.value) || 0;
  playing = false;
  updatePlayButtonUI();
  scene3d.setTime(timeSec);
});

const rngOpacity = document.getElementById('rng-opacity');
const valOpacity = document.getElementById('val-opacity');
rngOpacity.addEventListener('input', () => {
  const v = parseFloat(rngOpacity.value);
  valOpacity.textContent = `${Math.round(v * 100)}%`;
  scene3d.setOptions({ surfaceOpacity: v });
});

const rngSlip = document.getElementById('rng-slip');
const valSlip = document.getElementById('val-slip');
rngSlip.addEventListener('input', () => {
  const v = parseFloat(rngSlip.value);
  valSlip.textContent = `×${Math.round(v * 1620)}`;
  scene3d.setOptions({ slipExag: v });
});

document.getElementById('chk-doppler').addEventListener('change', (e) => {
  scene3d.setOptions({ showDopplerRings: e.target.checked });
});
document.getElementById('chk-waves').addEventListener('change', (e) => {
  scene3d.setOptions({ showWavefronts: e.target.checked });
});
document.getElementById('chk-rays').addEventListener('change', (e) => {
  scene3d.setOptions({ showRayPaths: e.target.checked });
});
document.getElementById('chk-peak').addEventListener('change', (e) => {
  scene3d.setOptions({ showPeakFootprint: e.target.checked });
});
document.getElementById('chk-backarc').addEventListener('change', (e) => {
  scene3d.setOptions({ showBackArcWedge: e.target.checked });
});
document.getElementById('chk-lobes').addEventListener('change', (e) => {
  scene3d.setOptions({ showRadiationLobes: e.target.checked });
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!playing && timeSec >= MAX_TIME - 0.1) timeSec = 0;
    playing = !playing;
    updatePlayButtonUI();
  } else if (e.key === 'r' || e.key === 'R') {
    timeSec = 0;
    playing = true;
    updatePlayButtonUI();
  } else if (e.key === '1') selectEarthquake('1940');
  else if (e.key === '2') selectEarthquake('1977');
  else if (e.key === '3') selectEarthquake('1986');
  else if (e.key === '4') selectEarthquake('1990');
});

selectEarthquake('1977');

const cityVectors = new Map();

function animate(nowMs) {
  requestAnimationFrame(animate);
  const dtSec = Math.min(0.1, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  if (playing) {
    timeSec += dtSec * speed;
    if (timeSec >= MAX_TIME) {
      timeSec = MAX_TIME;
      playing = false;
      updatePlayButtonUI();
    }
    elTimeline.value = timeSec.toFixed(1);
  }

  elClock.textContent = `T+${timeSec.toFixed(1).padStart(4, '0')} s`;

  scene3d.setTime(timeSec);

  // Fast cached evaluation for all 11 cities (0 ray-marching on CPU!)
  for (const m of scene3d.cityMarkers) {
    const cache = cityCaches.get(m.city.id);
    const res = evaluateCachedShaking(cache, timeSec);
    cityVectors.set(m.city.id, res);

    const anchorPos = m.mast ? m.mast.tip.position : m.pin.position;
    const proj = scene3d.projectToScreen(anchorPos);
    const lbl = cityLabelEls.get(m.city.id);
    if (proj.visible && proj.x > 0 && proj.x < scene3d.width && proj.y > 0 && proj.y < scene3d.height) {
      lbl.el.style.display = 'inline-flex';
      lbl.el.style.left = `${proj.x.toFixed(1)}px`;
      lbl.el.style.top = `${proj.y.toFixed(1)}px`;

      if (cache && timeSec >= cache.tS + 1.0) {
        const pk = scene3d.cityPeaks.get(m.city.id);
        if (m.city.id === 'cluj') {
          lbl.pill.style.display = 'inline';
          lbl.pill.textContent =
            pk.msk < 1.65
              ? `Not felt (-${pk.absorbedPct}% Q)`
              : `MSK ${formatMSK(pk.msk)} (-${pk.absorbedPct}% Q)`;
        } else if (pk.msk >= 1.65) {
          lbl.pill.style.display = 'inline';
          lbl.pill.textContent = `MSK ${formatMSK(pk.msk)}`;
        } else {
          lbl.pill.style.display = 'none';
        }
      } else {
        lbl.pill.style.display = 'none';
      }
    } else {
      lbl.el.style.display = 'none';
    }
  }
  scene3d.updateCityShakeVisuals(cityVectors);

  // Project 3D sub-event asperity labels inside the slab & highlight Inspector rows live!
  const camDistToSlab = scene3d.camera.position.distanceTo(scene3d.controls.target);
  const showSubLabels = camDistToSlab < 68 || timeSec < currentQuake.durationSec + 6;
  for (let i = 0; i < subLabelEls.length; i++) {
    const { item, el } = subLabelEls[i];
    const fired = timeSec >= item.sub.t0;
    if (subInspectorRows[i]) {
      const isActive = fired && timeSec < item.sub.t0 + 6.5;
      subInspectorRows[i].row.classList.toggle('active', isActive);
    }
    if (!showSubLabels) {
      el.style.display = 'none';
      continue;
    }
    const proj = scene3d.projectToScreen(item.pos);
    if (proj.visible && proj.x > 0 && proj.x < scene3d.width && proj.y > 0 && proj.y < scene3d.height) {
      el.style.display = 'block';
      el.style.left = `${proj.x.toFixed(1)}px`;
      el.style.top = `${proj.y.toFixed(1)}px`;
      el.classList.toggle('fired', fired);
    } else {
      el.style.display = 'none';
    }
  }

  for (const { item, el } of depthLabelEls) {
    if (item.isWedgeLabel && !scene3d.showBackArcWedge) {
      el.style.display = 'none';
      continue;
    }
    const proj = scene3d.projectToScreen(item.pos);
    if (proj.visible && proj.x > 0 && proj.x < scene3d.width && proj.y > 0 && proj.y < scene3d.height) {
      el.style.display = 'block';
      el.style.left = `${proj.x.toFixed(1)}px`;
      el.style.top = `${proj.y.toFixed(1)}px`;
    } else {
      el.style.display = 'none';
    }
  }

  scene3d.render(dtSec);
  seismo.draw(timeSec);
}

requestAnimationFrame(animate);
