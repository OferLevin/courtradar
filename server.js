const http = require('http');
const fs   = require('fs');
const path = require('path');

// ── ENV ───────────────────────────────────────────────────────────────────────
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx !== -1) {
        const key   = trimmed.slice(0, eqIdx).trim();
        const value = trimmed.slice(eqIdx + 1).trim();
        if (!process.env[key]) process.env[key] = value;
      }
    }
  });
}

const PORT        = process.env.PORT || 3000;
const COURTS_PATH = path.join(__dirname, 'courts.json');

// ── LOAD COURTS ───────────────────────────────────────────────────────────────
let courts = [];
try {
  courts = JSON.parse(fs.readFileSync(COURTS_PATH, 'utf8'));
  console.log(`CourtRadar ready — ${courts.length} courts loaded`);
} catch (err) {
  console.error('Failed to load courts.json:', err.message);
}

// ── HAVERSINE ─────────────────────────────────────────────────────────────────
function haversineMi(lat1, lng1, lat2, lng2) {
  const R    = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a    = Math.sin(dLat / 2) ** 2
             + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
             * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── HTTP SERVER ───────────────────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://localhost:${PORT}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad request');
    return;
  }

  // ── GET /api/courts?lat=&lng=&radius= ──────────────────────────────────────
  if (req.method === 'GET' && url.pathname === '/api/courts') {
    const lat    = parseFloat(url.searchParams.get('lat'));
    const lng    = parseFloat(url.searchParams.get('lng'));
    const radius = parseFloat(url.searchParams.get('radius')) || 20;

    const result = (!isNaN(lat) && !isNaN(lng))
      ? courts.filter(c => haversineMi(lat, lng, c.lat, c.lng) <= radius)
      : courts;

    console.log(`/api/courts lat=${lat} lng=${lng} r=${radius}mi → ${result.length} courts`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
    return;
  }

  // ── GET / — serve the app ──────────────────────────────────────────────────
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const filePath = path.join(__dirname, 'court-radar.html');
    fs.readFile(filePath, 'utf8', (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`CourtRadar running on http://localhost:${PORT}`);
});
