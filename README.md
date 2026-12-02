# Vybeschool — AI Voice Desk (demo dashboard)

A Vybeschool-branded client dashboard for AI voice employees. It reads live data from the voice backend through a small local server, so the API key never reaches the browser.

## Run

```powershell
node server.js
```

Then open http://localhost:5173. Needs Node 18 or newer and has no npm dependencies.

## Configuration (`.env`, not committed)

```
OUTPERO_API_KEY=op_live_...
OUTPERO_API_BASE=https://api.outpero.com/v1
PORT=5173
```

## Live vs Sample

- **Live** (default): reads `/me`, `/balance`, `/calls`, `/employees`, `/leads` and `/campaigns`, and refreshes every 10 seconds.
- **Sample**: a fixed walkthrough dataset with simulated calls in progress. While it is on, a banner says so.

## Safety

The server forwards **GET requests only** for the routes listed in `server.js` (`ALLOWED`). Nothing in the dashboard can place calls or spend credits. Buttons such as "New campaign" or "Test call" only show a message saying the feature is switched off in this preview.

## Files

- `server.js`: static server plus the read-only API proxy
- `public/index.html`, `public/app.css`, `public/app.js`: the dashboard (vanilla JS, inline SVG charts)
- `public/sample.js`: the sample dataset
