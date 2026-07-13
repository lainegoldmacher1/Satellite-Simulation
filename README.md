# Satellite Simulation

An interactive browser simulation of active satellites in orbit around Earth, with an optional speculative overlay for proposed SpaceX orbital data-center satellites.

## What It Shows

- Live active satellite data from CelesTrak when the browser can fetch it.
- A fallback synthetic satellite distribution when offline.
- Orbit classes for LEO, MEO, and GEO+ satellites.
- Pace controls based on each satellite's CelesTrak mean motion.
- Visual density and zoom controls to keep the view readable.
- A proposed SpaceX orbital data-center scenario fixed at 1,000,000 satellites, based on public reporting about Musk and SpaceX's plan.

## How To Run It

Open this file in a browser:

```text
outputs/satellite-sim/index.html
```

For best results, run a local static server from the repository root:

```bash
python3 -m http.server 8000
```

Then visit:

```text
http://127.0.0.1:8000/outputs/satellite-sim/
```

The app is plain HTML, CSS, and JavaScript. No build step is required for local use.

## How It Works

The simulation requests CelesTrak's active GP JSON dataset:

```text
https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json
```

For each satellite, it reads `MEAN_MOTION`, which CelesTrak provides in revolutions per day. The orbital pace is converted to radians per second:

```text
angular rate = MEAN_MOTION * 2π / 86400
```

At `1x`, the satellite advances at that real mean-motion pace. Higher pace buttons multiply that rate so motion is visible in a short session.

The visual projection is intentionally lightweight: it is a stylized 2D canvas orbit view, not a high-fidelity orbital propagator. It uses altitude, inclination, right ascension, and mean anomaly to create a readable orbital census rather than a mission-planning tool.

## How It Was Vibecoded

This was built through an iterative "vibecode" process with Codex:

1. Start with a working canvas prototype that loads current satellite data.
2. Add controls for orbit class filtering, visual density, zoom, trails, and pace.
3. Replace arbitrary speed with mean-motion-based orbital pacing.
4. Add a speculative SpaceX data-center layer and keep it clearly labeled as proposed.
5. Tune the visuals so the scene is readable instead of overwhelmingly busy.
6. Replace placeholder Earth blobs with simplified continent shapes.
7. Package the result as local files, a zip archive, and a GitHub-ready repo.

The goal was not to make a perfect aerospace simulator. The goal was to make an explorable, beautiful, honest sketch of "what is currently up there" plus a toggle for a possible future orbital compute layer.

## Files

- `outputs/satellite-sim/index.html` - app shell
- `outputs/satellite-sim/styles.css` - layout and controls
- `outputs/satellite-sim/app.js` - satellite loading, orbit projection, and canvas rendering
- `satellite-sim.zip` - zipped copy of the app folder

## Data Notes

Live satellite data comes from CelesTrak. The SpaceX data-center count is a proposed/scenario overlay, not a count of current satellites in space.
