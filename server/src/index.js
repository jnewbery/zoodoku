// ZooDoku relay logins.
//
// 2-player games connect the two devices directly. When that fails (for example a laptop on Wi-Fi and a phone on
// mobile data), they need a TURN relay. Cloudflare runs the relay; this Worker holds the TURN key and hands the game
// short-lived logins for it, so the key itself never reaches the browser.
//
// GET /ice-servers  ->  { "iceServers": [...], "ttl": 3600 }   (pass iceServers straight to RTCPeerConnection)
//
// Configuration (see server/README.md):
//   ALLOWED_ORIGINS     var      comma-separated page origins allowed to ask for logins
//   TURN_KEY_ID         secret   Cloudflare TURN key ID
//   TURN_KEY_API_TOKEN  secret   Cloudflare TURN key API token

// Seconds a login stays valid: longer than a game, short enough that a copied login soon stops working.
// (Not exported: Workers treat every export of the main module as an entry point.)
const TTL = 3600;

const CLOUDFLARE = 'https://rtc.live.cloudflare.com/v1/turn/keys/';

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const ok = allowed.includes(origin);
    const json = (body, status = 200) => Response.json(body, {
      status,
      headers: { 'Cache-Control': 'no-store', Vary: 'Origin', ...(ok ? { 'Access-Control-Allow-Origin': origin } : {}) },
    });

    if (new URL(request.url).pathname !== '/ice-servers') return json({ error: 'not found' }, 404);
    if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405);
    // Only the game's own pages may ask. A script can fake this header, but it stops other websites using the relay.
    if (!ok) return json({ error: 'forbidden' }, 403);
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'relay not configured' }, 500);

    let res;
    try {
      res = await fetch(CLOUDFLARE + encodeURIComponent(env.TURN_KEY_ID) + '/credentials/generate-ice-servers', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + env.TURN_KEY_API_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: TTL }),
      });
    } catch {
      return json({ error: 'relay service unreachable' }, 502);
    }
    if (!res.ok) return json({ error: 'relay service error', status: res.status }, 502);

    const data = await res.json().catch(() => null);
    // Browsers stall on relay addresses using port 53, so leave any out.
    const iceServers = (data && Array.isArray(data.iceServers) ? data.iceServers : [])
      .map(s => ({ ...s, urls: [].concat(s.urls || []).filter(u => !/:53(\?|$)/.test(u)) }))
      .filter(s => s.urls.length);
    if (!iceServers.length) return json({ error: 'relay service returned no servers' }, 502);
    return json({ iceServers, ttl: TTL });
  },
};
