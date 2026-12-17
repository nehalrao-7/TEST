// Vercel serverless entry point: every /api/* request is rewritten here (see vercel.json).
const { handle } = require('../server/core');
const { getStore } = require('../server/stores');

// Short-lived, purpose-bound diagnostics. The probe never returns player data.
function validProbe(query) {
  const {createHmac, timingSafeEqual} = require('node:crypto');
  const key = process.env.ROOM_KEY;
  const until = Number(query.until);
  if (!key || !Number.isSafeInteger(until) || until <= Date.now() || until > Date.now()+120000) return false;
  const expected = createHmac('sha256',key).update('smoke:'+until).digest();
  const given = Buffer.from(String(query.proof || ''),'hex');
  return given.length === expected.length && timingSafeEqual(given,expected);
}

module.exports = async (req, res) => {
  const { p, ...query } = req.query || {};
  if (p === 'smoke' && (process.env.VERCEL_ENV === 'preview' || validProbe(query))) {
    res.setHeader("Cache-Control", "no-store");
    return res.json(await require("../server/smoke")(getStore()));
  }
  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const out = await handle(getStore(), req.method, p, body, query);
  res.statusCode = out.status || 200;
  res.setHeader('Cache-Control', out.svg ? 'public, max-age=3600' : 'no-store');
  if (out.svg) { res.setHeader('Content-Type', 'image/svg+xml'); res.end(out.svg); }
  else if (out.text) { res.setHeader('Content-Type', 'text/plain'); res.end(out.text); }
  else { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(out.json)); }
};
