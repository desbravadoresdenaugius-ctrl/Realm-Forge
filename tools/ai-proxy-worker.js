/* RealmForge — Optional AI Proxy (Cloudflare Worker, R4 / FB6 Option B)
 * Deploy on Cloudflare Workers Free Tier so visitors can use "Describe your world"
 * without needing their own API key. Keep GEMINI_API_KEY in Worker Secrets — never in git!
 *
 * Route: POST /describe   Body: { "text": "2 continents, mountains north..." }
 * Returns: { "spec": { targetContinents, shape, scale, land, tect, clim, cult, theme, reliefDir, climDir } }
 */

const SYSTEM_PROMPT =
  'Convert the user fantasy world description into ONLY a JSON object (no markdown, no explanation) with optional keys: ' +
  'targetContinents (1-6), shape ("normal"|"cshape"|"ring"|"twin"|"continent"|"archipelago"), ' +
  'scale ("continent"|"regional"|"island"|"archipelago"|"world"), land (15-55), tect (10-100), ' +
  'clim (0-100), cult (2-8), theme ("classic"|"nordic"|"desert"|"arcane"|"fallen"|"coastal"), ' +
  'reliefDir ("none"|"north"|"south"|"east"|"west"|"center"), ' +
  'climDir ("none"|"north_cold"|"south_cold"|"north_dry"|"south_dry"|"arid"|"lush").';

// Simple per-isolate rate limiter (burst protection; pair with Cloudflare WAF Rate Limit for strict caps)
const hits = new Map();
function allowIp(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { count: 0, reset: now + 60_000 };
  if (now > rec.reset) { rec.count = 0; rec.reset = now + 60_000; }
  rec.count++;
  hits.set(ip, rec);
  return rec.count <= 12; // max 12 req/min per IP
}

function corsHeaders(origin, allowed) {
  const ok = !allowed || allowed === '*' || origin === allowed;
  return {
    'Access-Control-Allow-Origin': ok ? (origin || '*') : allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || 'https://desbravadoresdenaugius-ctrl.github.io';
    const headers = corsHeaders(origin, allowed);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'POST only' }), { status: 405, headers });

    const ip = request.headers.get('CF-Connecting-IP') || 'anon';
    if (!allowIp(ip)) return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), { status: 429, headers });

    let body;
    try { body = await request.json(); } catch { return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers }); }
    const text = String(body?.text || '').trim().slice(0, 500);
    if (!text) return new Response(JSON.stringify({ error: 'Empty text' }), { status: 400, headers });

    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'Missing GEMINI_API_KEY secret' }), { status: 500, headers });
    }

    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(env.GEMINI_API_KEY);
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: SYSTEM_PROMPT + '\nDescription: ' + text }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      })
    });

    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: 'Upstream error ' + upstream.status }), { status: 502, headers });
    }

    const data = await upstream.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const match = raw.match(/\{[\s\S]*\}/);
    let spec = {};
    try { spec = match ? JSON.parse(match[0]) : {}; } catch { spec = {}; }

    return new Response(JSON.stringify({ spec }), { status: 200, headers });
  }
};
