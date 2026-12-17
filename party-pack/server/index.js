// Local development server: serves public/ and the same /api routes as the Vercel function.
// Without SUPABASE_* env vars it stores state in ./data and clients poll for updates.

const path = require('path');
const express = require('express');
const { handle } = require('./core');
const { getStore } = require('./stores');

const app = express();
app.use((req, res, next) => { res.set('Referrer-Policy', 'strict-origin-when-cross-origin'); next(); });
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

app.all('/api/*', async (req, res) => {
  const out = await handle(getStore(), req.method, req.params[0], req.body, req.query);
  res.status(out.status || 200);
  if (out.svg) res.type('image/svg+xml').set('Cache-Control', 'public, max-age=3600').send(out.svg);
  else if (out.text) res.type('text/plain').send(out.text);
  else res.json(out.json);
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, '0.0.0.0', () => {
  const addresses = Object.values(require('node:os').networkInterfaces()).flat()
    .filter(a => !a.internal && a.family === 'IPv4');
  console.log('Party Pack is running. Keep this window open. Press Ctrl+C to stop.');
  console.log('Open the Wi-Fi address on your phone to host. Guests scan the lobby QR.');
  for (const a of addresses) console.log('  http://' + a.address + ':' + PORT + '/play');
  console.log('Laptop-only test: http://localhost:' + PORT + '/play');
});
