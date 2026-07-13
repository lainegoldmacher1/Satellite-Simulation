const canvas = document.querySelector("#space");
const ctx = canvas.getContext("2d");
const statusEl = document.querySelector("#status");
const visibleCountEl = document.querySelector("#visibleCount");
const leoCountEl = document.querySelector("#leoCount");
const meoCountEl = document.querySelector("#meoCount");
const geoCountEl = document.querySelector("#geoCount");
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const paceButtons = [...document.querySelectorAll("[data-pace]")];
const dataCentersInput = document.querySelector("#dataCenters");
const scenarioLabel = document.querySelector("#scenarioLabel");
const zoomInput = document.querySelector("#zoom");
const zoomLabel = document.querySelector("#zoomLabel");
const densityInput = document.querySelector("#density");
const densityLabel = document.querySelector("#densityLabel");
const trailsInput = document.querySelector("#trails");

const EARTH_RADIUS_KM = 6371;
const MU = 398600.4418;
const TWO_PI = Math.PI * 2;
const DATA_CENTER_COUNT = 1000000;
const CONTINENTS = [
  [
    [-0.42, -0.5], [-0.25, -0.54], [-0.12, -0.44], [-0.06, -0.29],
    [-0.16, -0.18], [-0.12, -0.08], [-0.24, -0.02], [-0.27, 0.09],
    [-0.35, 0.05], [-0.43, -0.08], [-0.5, -0.12], [-0.57, -0.25],
    [-0.54, -0.38]
  ],
  [
    [-0.22, 0.06], [-0.08, 0.13], [-0.03, 0.27], [-0.09, 0.45],
    [-0.18, 0.62], [-0.25, 0.47], [-0.32, 0.33], [-0.32, 0.17]
  ],
  [
    [0.0, -0.4], [0.14, -0.48], [0.31, -0.43], [0.52, -0.35],
    [0.66, -0.18], [0.54, -0.05], [0.34, -0.08], [0.24, 0.02],
    [0.12, -0.02], [0.02, 0.07], [-0.06, -0.08], [-0.04, -0.25]
  ],
  [
    [0.02, -0.06], [0.17, -0.04], [0.26, 0.08], [0.23, 0.3],
    [0.14, 0.5], [0.04, 0.36], [-0.02, 0.16]
  ],
  [
    [0.49, 0.26], [0.66, 0.31], [0.75, 0.46], [0.64, 0.56],
    [0.48, 0.52], [0.42, 0.4]
  ],
  [
    [0.09, -0.57], [0.5, -0.62], [0.74, -0.5], [0.61, -0.42],
    [0.22, -0.44]
  ],
  [
    [0.08, 0.7], [0.33, 0.73], [0.58, 0.69], [0.74, 0.75],
    [0.5, 0.82], [0.2, 0.8], [-0.05, 0.76]
  ]
];
const COLORS = {
  leo: "#58d7ff",
  meo: "#e6d45b",
  geo: "#ff8c5a",
  dc: "#d980ff"
};

let width = 0;
let height = 0;
let satellites = [];
let dataCenterShell = [];
let filter = "all";
let pace = 10;
let lastTime = performance.now();
let simSeconds = 0;
let pointer = { x: 0, y: 0, active: false };

function resize() {
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, Math.floor(rect.width));
  height = Math.max(1, Math.floor(rect.height));
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function formatNumber(value) {
  return Math.round(value).toLocaleString("en-US");
}

function orbitClass(altitudeKm, meanMotion) {
  if (altitudeKm < 2000 || meanMotion > 11.25) return "leo";
  if (altitudeKm < 35786) return "meo";
  return "geo";
}

function altitudeFromMeanMotion(meanMotion) {
  const n = meanMotion * TWO_PI / 86400;
  const semiMajor = Math.cbrt(MU / (n * n));
  return Math.max(120, semiMajor - EARTH_RADIUS_KM);
}

function normalizeRecord(record, index) {
  const meanMotion = Number(record.MEAN_MOTION || record.meanMotion || 15);
  const angularRate = meanMotion * TWO_PI / 86400;
  const altitude = altitudeFromMeanMotion(meanMotion);
  const cls = orbitClass(altitude, meanMotion);
  const meanAnomaly = toRad(Number(record.MEAN_ANOMALY || index * 137.5));
  return {
    name: record.OBJECT_NAME || record.objectName || `SAT ${index}`,
    className: cls,
    altitude,
    inclination: toRad(Number(record.INCLINATION || 53)),
    raan: toRad(Number(record.RA_OF_ASC_NODE || record.RAAN || index * 0.37)),
    anomaly: anomalyAtLoad(meanAnomaly, angularRate, record.EPOCH),
    meanMotion,
    angularRate,
    phase: 0,
    color: COLORS[cls],
    size: cls === "geo" ? 1.9 : cls === "meo" ? 1.55 : 1.05
  };
}

function anomalyAtLoad(meanAnomaly, angularRate, epoch) {
  const epochMs = Date.parse(epoch || "");
  if (!Number.isFinite(epochMs)) return meanAnomaly;
  const elapsedSeconds = (Date.now() - epochMs) / 1000;
  return meanAnomaly + elapsedSeconds * angularRate;
}

function toRad(degrees) {
  return degrees * Math.PI / 180;
}

function generateFallback() {
  const rows = [];
  const groups = [
    { count: 8200, cls: "leo", altitude: 550, inc: 53, mm: 15.05 },
    { count: 820, cls: "leo", altitude: 800, inc: 98, mm: 14.2 },
    { count: 180, cls: "meo", altitude: 20200, inc: 56, mm: 2.0 },
    { count: 590, cls: "geo", altitude: 35786, inc: 0.2, mm: 1.0027 }
  ];
  for (const group of groups) {
    for (let i = 0; i < group.count; i += 1) {
      rows.push({
        name: `${group.cls.toUpperCase()} SAMPLE ${i + 1}`,
        className: group.cls,
        altitude: group.altitude * (0.92 + seeded(i, group.count) * 0.18),
        inclination: toRad(group.inc + (seeded(i + 22, group.count) - 0.5) * 8),
        raan: seeded(i + 44, group.count) * TWO_PI,
        anomaly: seeded(i + 66, group.count) * TWO_PI,
        meanMotion: group.mm,
        angularRate: group.mm * TWO_PI / 86400,
        phase: seeded(i + 88, group.count) * TWO_PI,
        color: COLORS[group.cls],
        size: group.cls === "geo" ? 1.9 : group.cls === "meo" ? 1.55 : 1.05
      });
    }
  }
  return rows;
}

function seeded(a, b) {
  return fract(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453);
}

function fract(value) {
  return value - Math.floor(value);
}

function makeDataCenters(count) {
  const renderCount = Math.min(12000, Math.max(400, Math.round(count / 70)));
  const rows = [];
  for (let i = 0; i < renderCount; i += 1) {
    const shell = i % 5;
    rows.push({
      name: `SPACEX DATA CENTER SCENARIO ${i + 1}`,
      className: "dc",
      altitude: 720 + shell * 46,
      inclination: toRad([42, 53, 70, 88, 98][shell]),
      raan: (i / renderCount) * TWO_PI * 18,
      anomaly: seeded(i, shell + 9) * TWO_PI,
      meanMotion: 14.4 - shell * 0.11,
      angularRate: (14.4 - shell * 0.11) * TWO_PI / 86400,
      phase: i * 0.019,
      color: COLORS.dc,
      size: 1.2,
      representedCount: count / renderCount
    });
  }
  return rows;
}

async function loadSatellites() {
  try {
    statusEl.textContent = "loading CelesTrak active set";
    const response = await fetch("https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json", {
      cache: "force-cache"
    });
    if (!response.ok) throw new Error(`CelesTrak returned ${response.status}`);
    const data = await response.json();
    satellites = data.map(normalizeRecord);
    statusEl.textContent = `live CelesTrak active set loaded at ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  } catch (error) {
    satellites = generateFallback();
    statusEl.textContent = "offline synthetic census in use";
  }
  dataCenterShell = makeDataCenters(DATA_CENTER_COUNT);
  scenarioLabel.textContent = formatNumber(DATA_CENTER_COUNT);
  updateCounts();
}

function filteredRows() {
  const base = filter === "all" ? satellites : satellites.filter((sat) => sat.className === filter);
  if (!dataCentersInput.checked) return base;
  return filter === "all" || filter === "leo" ? base.concat(dataCenterShell) : base;
}

function renderRows(rows) {
  const density = Number(densityInput.value) / 100;
  const target = Math.max(600, Math.floor(rows.length * density));
  if (target >= rows.length) return rows;
  const stride = rows.length / target;
  const sampled = [];
  for (let i = 0; i < target; i += 1) {
    sampled.push(rows[Math.floor(i * stride)]);
  }
  return sampled;
}

function updateCounts() {
  const rows = filteredRows();
  const leo = rows.filter((sat) => sat.className === "leo" || sat.className === "dc").length;
  const meo = rows.filter((sat) => sat.className === "meo").length;
  const geo = rows.filter((sat) => sat.className === "geo").length;
  const representedDc = dataCentersInput.checked ? DATA_CENTER_COUNT : 0;
  const renderedDc = dataCentersInput.checked ? dataCenterShell.length : 0;
  visibleCountEl.textContent = formatNumber(rows.length - renderedDc + representedDc);
  leoCountEl.textContent = formatNumber(leo - renderedDc + representedDc);
  meoCountEl.textContent = formatNumber(meo);
  geoCountEl.textContent = formatNumber(geo);
}

function project(sat, t, centerX, centerY, earthR) {
  const orbitR = earthR + Math.sqrt(sat.altitude) * (earthR / 20);
  const angle = sat.anomaly + t * sat.angularRate + sat.phase;
  const xOrb = Math.cos(angle) * orbitR;
  const yOrb = Math.sin(angle) * orbitR;
  const cosRaan = Math.cos(sat.raan);
  const sinRaan = Math.sin(sat.raan);
  const cosInc = Math.cos(sat.inclination);
  const x = xOrb * cosRaan - yOrb * cosInc * sinRaan;
  const y = xOrb * sinRaan + yOrb * cosInc * cosRaan;
  const z = yOrb * Math.sin(sat.inclination);
  const perspective = 0.78 + z / (orbitR * 5.8);
  return {
    x: centerX + x * perspective,
    y: centerY + y * 0.48 * perspective,
    z,
    scale: perspective
  };
}

function drawEarth(centerX, centerY, radius, t) {
  const grad = ctx.createRadialGradient(centerX - radius * 0.35, centerY - radius * 0.38, radius * 0.08, centerX, centerY, radius);
  grad.addColorStop(0, "#4ad8d0");
  grad.addColorStop(0.35, "#2077a5");
  grad.addColorStop(0.7, "#143e67");
  grad.addColorStop(1, "#071425");
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, TWO_PI);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 0.965, 0, TWO_PI);
  ctx.clip();
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = "#23906f";
  drawContinents(centerX, centerY, radius);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = "#ffffff";
  drawCloud(centerX - radius * 0.06, centerY - radius * 0.36, radius * 0.32, radius * 0.045, 0.16);
  drawCloud(centerX + radius * 0.1, centerY + radius * 0.28, radius * 0.38, radius * 0.05, -0.12);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(centerX, centerY, radius + 1, 0, TWO_PI);
  ctx.strokeStyle = "rgba(157, 236, 255, 0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawContinents(centerX, centerY, radius) {
  for (const continent of CONTINENTS) {
    ctx.beginPath();
    continent.forEach(([x, y], index) => {
      const px = centerX + x * radius;
      const py = centerY + y * radius * 0.82;
      if (index === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    });
    ctx.closePath();
    ctx.fill();
  }
}

function drawCloud(x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawOrbitRings(centerX, centerY, earthR) {
  const rings = [
    { r: earthR + Math.sqrt(550) * (earthR / 20), color: "rgba(88, 215, 255, 0.13)" },
    { r: earthR + Math.sqrt(20200) * (earthR / 20), color: "rgba(230, 212, 91, 0.11)" },
    { r: earthR + Math.sqrt(35786) * (earthR / 20), color: "rgba(255, 140, 90, 0.11)" }
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, ring.r, ring.r * 0.48, 0, 0, TWO_PI);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawSatellites(rows, centerX, centerY, earthR, t) {
  const sorted = rows.map((sat) => ({ sat, point: project(sat, t, centerX, centerY, earthR) }))
    .sort((a, b) => a.point.z - b.point.z);
  for (const item of sorted) {
    const { sat, point } = item;
    if (point.x < -20 || point.x > width + 20 || point.y < -20 || point.y > height + 20) continue;
    const alpha = sat.className === "dc" ? 0.46 : 0.62;
    ctx.globalAlpha = Math.max(0.18, alpha + point.z / 9000);
    ctx.fillStyle = sat.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, sat.size * point.scale, 0, TWO_PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTooltip(rows, centerX, centerY, earthR, t) {
  if (!pointer.active) return;
  let best = null;
  let bestD = 14;
  for (let i = 0; i < rows.length; i += Math.max(1, Math.floor(rows.length / 5000))) {
    const point = project(rows[i], t, centerX, centerY, earthR);
    const d = Math.hypot(pointer.x - point.x, pointer.y - point.y);
    if (d < bestD) {
      bestD = d;
      best = { sat: rows[i], point };
    }
  }
  if (!best) return;
  const text = `${best.sat.name} | ${best.sat.className.toUpperCase()} | ${formatNumber(best.sat.altitude)} km`;
  ctx.font = "12px Inter, system-ui, sans-serif";
  const metrics = ctx.measureText(text);
  const boxW = Math.min(width - 24, metrics.width + 22);
  const x = Math.min(width - boxW - 12, best.point.x + 12);
  const y = Math.max(12, best.point.y - 36);
  ctx.fillStyle = "rgba(5, 8, 14, 0.88)";
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, 30, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#eef4ff";
  ctx.fillText(text, x + 11, y + 19, boxW - 22);
}

function draw(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  simSeconds += dt * pace;

  if (trailsInput.checked) {
    ctx.fillStyle = "rgba(2, 3, 6, 0.22)";
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }

  const centerX = width * 0.49;
  const centerY = height * 0.52;
  const zoom = Number(zoomInput.value) / 100;
  const earthR = Math.min(width, height) * (width < 720 ? 0.17 : 0.19) * zoom;
  const rows = filteredRows();
  const displayRows = renderRows(rows);
  drawOrbitRings(centerX, centerY, earthR);
  drawSatellites(displayRows, centerX, centerY, earthR, simSeconds);
  drawEarth(centerX, centerY, earthR, simSeconds);
  drawTooltip(displayRows, centerX, centerY, earthR, simSeconds);
  requestAnimationFrame(draw);
}

window.addEventListener("resize", resize);
canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, active: true };
});
canvas.addEventListener("pointerleave", () => {
  pointer.active = false;
});

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    filterButtons.forEach((btn) => btn.classList.toggle("active", btn === button));
    filter = button.dataset.filter;
    updateCounts();
  });
}

for (const button of paceButtons) {
  button.addEventListener("click", () => {
    paceButtons.forEach((btn) => btn.classList.toggle("active", btn === button));
    pace = Number(button.dataset.pace);
  });
}

dataCentersInput.addEventListener("change", updateCounts);
zoomInput.addEventListener("input", () => {
  zoomLabel.textContent = `${zoomInput.value}%`;
});
densityInput.addEventListener("input", () => {
  densityLabel.textContent = `${densityInput.value}%`;
});
trailsInput.addEventListener("change", () => {
  ctx.clearRect(0, 0, width, height);
});

resize();
zoomLabel.textContent = `${zoomInput.value}%`;
densityLabel.textContent = `${densityInput.value}%`;
dataCenterShell = makeDataCenters(DATA_CENTER_COUNT);
scenarioLabel.textContent = formatNumber(DATA_CENTER_COUNT);
loadSatellites();
requestAnimationFrame(draw);
