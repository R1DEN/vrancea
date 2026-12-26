# Vrancea Subducted Slab — 3D Seismic Visualizer

Interactive, scale-accurate (`1:1 km`) **Three.js 3D geophysical visualizer** of the **Vrancea subducted lithospheric slab** (Romania & Republic of Moldova, extending across SE & Eastern Europe from Athens to Moscow).

Live site: **https://vrancea.rimskii.com**

## Features

- **Single Fixed Tomographic 3D Vrancea Slab** (`52–285 km` depth, ~`76°` NW dip, clockwise depth twist) with background intermediate-depth seismicity cloud and exaggerated GPU elastic fault dislocation per earthquake.
- **11 Historical & Modern Vrancea Earthquakes**:
  - **1940–1990 Giants**: `1940 (Mw 7.7)`, `1977 (Mw 7.4 · SW cascade → Bucharest)`, `1986 (Mw 7.2 · NE burst → Chișinău)`, `1990 (Mw 7.0 · upper-slab doublet)`.
  - **Top 7 Post-1990 Digital-Era Events**: `2004 (Mw 6.0)`, `2014* (Mw 5.6 · 39 km crustal Moho normal fault)`, `2016 Sep & Dec (Mw 5.6 · NW–SE cross-slab twins)`, `2018 (Mw 5.5 · 151 km deep)`, `2024 (Mw 5.2 · AdriaArray)`, `2026 Nov (Mw 5.3 / ML 5.7)`.
- **3D Elastodynamic & Continental Wave Propagation**:
  - Exact 1D/3D Snell's Law concave-upward rays & Eikonal wavefront shells across an undulating Moho (`31–47 km`) and sedimentary cover.
  - Full 3D Aki & Richards double-couple P/SV/SH polarization with free-surface Snell refraction and Rayleigh coda.
  - Seamless geodesic **3D Transylvanian Back-Arc Low-$Q$/Low-$V$ Mantle Wedge** shielding Cluj-Napoca & Transylvania.
  - Continental lithospheric $Q_0$ provinces (*Mitchell et al., 2008*: East European Craton, Moesian Foreland, Pannonian Basin, Aegean Back-Arc), *Atkinson & Mereu (1992)* trilinear `SmS/Lg` spreading, *Oth et al. (2008)* frequency-dependent $Q(f)$, *Văcăreanu et al. (2015)* scaling, and *Worden et al. (2012)* `WGRW12` PGA/PGV ShakeMap.
  - **Natural Earth 1:10m** borders & rivers (`14.5–40.5°E, 37.8–56.2°N`), live 3-trace seismograph (**Bucharest SW · Chișinău NE · Cluj NW Q-Shielded**), and 360 s playback timeline (`0.5×`–`16×`).

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
