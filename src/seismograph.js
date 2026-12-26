// High-DPI live 3-trace seismograph comparing:
// 1. Bucharest (SW foreland — deep soft basin)
// 2. Chișinău (NE foreland — Moldavian Platform)
// 3. Cluj-Napoca (NW back-arc — shielded by the Low-Q Transylvanian mantle wedge)
// Optimized: uses pre-cached ray physics and skips redraw when playhead is unchanged.

import { CITIES } from './geo.js';
import {
  buildCitySeismicCache,
  evaluateCachedShaking,
  computePeakGroundMotion,
  formatMSK,
} from './earthquakes.js';

export class DualSeismograph {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.maxTime = 360;
    this.tracks = [
      { city: CITIES.find((c) => c.id === 'bucharest'), label: 'BUCHAREST (SW)', color: '#f87171', textCol: '#fca5a5' },
      { city: CITIES.find((c) => c.id === 'chisinau'), label: 'CHIȘINĂU (NE · FORELAND)', color: '#34d399', textCol: '#6ee7b7' },
      { city: CITIES.find((c) => c.id === 'cluj'), label: 'CLUJ-NAPOCA (NW · Q-SHIELDED)', color: '#c084fc', textCol: '#d8b4fe' },
    ];
    this.quake = null;
    this.lastDrawnTime = -1;

    this.resize();
    window.addEventListener('resize', () => {
      this.resize();
      this.lastDrawnTime = -1;
    });
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = Math.max(280, rect.width || 440);
    this.h = Math.max(96, rect.height || 104);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setEarthquake(quake) {
    this.quake = quake;
    this.lastDrawnTime = -1;
    const steps = 640;
    let maxPeakSample = 0.008;

    for (const tr of this.tracks) {
      const cache = buildCitySeismicCache(quake, tr.city.lat, tr.city.lon);
      tr.arr = { tP: cache.tP, tS: cache.tS };
      tr.peak = computePeakGroundMotion(quake, tr.city.lat, tr.city.lon);
      tr.samples = new Float32Array(steps);
      for (let i = 0; i < steps; i++) {
        const t = (i / (steps - 1)) * this.maxTime;
        const val = evaluateCachedShaking(cache, t).total;
        tr.samples[i] = val;
        if (Math.abs(val) > maxPeakSample) maxPeakSample = Math.abs(val);
      }
    }
    // Auto-scale seismograph gain cleanly across Mw 5.2 (0.015g) .. Mw 7.7 (0.26g)
    // while keeping ALL 3 cities on the EXACT same scale per earthquake!
    this.fullScaleG = Math.max(0.02, maxPeakSample * 1.45);
  }

  draw(currentTimeSec) {
    if (!this.quake) return;
    if (Math.abs(currentTimeSec - this.lastDrawnTime) < 0.015) return;
    this.lastDrawnTime = currentTimeSec;

    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const bandH = h / 3;
    const ampScale = (bandH * 0.42) / (this.fullScaleG || 0.25);

    ctx.clearRect(0, 0, w, h);

    for (let idx = 0; idx < this.tracks.length; idx++) {
      const tr = this.tracks[idx];
      const yTop = idx * bandH;
      const yBot = yTop + bandH;
      const midY = yTop + bandH * 0.56;

      if (idx > 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, yTop);
        ctx.lineTo(w, yTop);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      this._drawArrivals(tr.arr, yTop, yBot);
      this._drawTrace(tr.samples, midY, ampScale, currentTimeSec, tr.color);

      ctx.font = '600 9.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'top';
      ctx.fillStyle = tr.textCol;
      const qSuffix =
        tr.peak.absorbedPct > 15 ? ` · -${tr.peak.absorbedPct}% in Q-wedge` : '';
      ctx.fillText(
        `${tr.label}  ${tr.peak.pgaG.toFixed(3)}g · MSK ${formatMSK(tr.peak.msk)}${qSuffix}`,
        6,
        yTop + 2.5
      );
    }

    // Crisp shared auto-scale readout in top-right corner of seismograph
    ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.textAlign = 'right';
    ctx.fillText(`±${this.fullScaleG.toFixed(3)}g full-scale (3-city equal gain)`, w - 6, 3);
    ctx.textAlign = 'left';

    const xCur = Math.max(0, Math.min(w, (currentTimeSec / this.maxTime) * w));
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xCur, 0);
    ctx.lineTo(xCur, h);
    ctx.stroke();
  }

  _drawArrivals(arr, yTop, yBot) {
    const ctx = this.ctx;
    const xP = (arr.tP / this.maxTime) * this.w;
    const xS = (arr.tS / this.maxTime) * this.w;

    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.beginPath();
    ctx.moveTo(xP, yTop + 12);
    ctx.lineTo(xP, yBot - 1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.50)';
    ctx.beginPath();
    ctx.moveTo(xS, yTop + 12);
    ctx.lineTo(xS, yBot - 1);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '600 8px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.fillText('P', xP + 2, yBot - 9);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
    ctx.fillText('S', xS + 2, yBot - 9);
  }

  _drawTrace(samples, midY, scale, curSec, color) {
    const ctx = this.ctx;
    const n = samples.length;
    const curIdx = Math.floor((curSec / this.maxTime) * (n - 1));

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * this.w;
      const y = midY - samples[i] * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (curIdx > 1) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const lim = Math.min(n - 1, curIdx);
      for (let i = 0; i <= lim; i++) {
        const x = (i / (n - 1)) * this.w;
        const y = midY - samples[i] * scale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}
