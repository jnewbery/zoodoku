// Run with `npm test` (Node's built-in test runner; Cloudflare's API is replaced by a stub).
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const TTL = 3600;

const ENV = { ALLOWED_ORIGINS: 'https://jnewbery.github.io, http://localhost:8000', TURN_KEY_ID: 'key-id', TURN_KEY_API_TOKEN: 'secret' };
const PAGE = 'https://jnewbery.github.io';
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const ask = (opts = {}) => worker.fetch(new Request('https://zoodoku-turn.example.workers.dev' + (opts.path || '/ice-servers'), {
  method: opts.method || 'GET', headers: opts.origin === null ? {} : { Origin: opts.origin || PAGE },
}), opts.env || ENV);

const cloudflare = (body, status = 200) => {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return Response.json(body, { status }); };
  return calls;
};

const SAMPLE = { iceServers: [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] },
  { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' },
] };

test('returns relay logins to the game, minus port 53', async () => {
  const calls = cloudflare(SAMPLE);
  const res = await ask();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), PAGE);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  const body = await res.json();
  assert.equal(body.ttl, TTL);
  assert.deepEqual(body.iceServers, [
    { urls: ['stun:stun.cloudflare.com:3478'] },
    { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' },
  ]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://rtc.live.cloudflare.com/v1/turn/keys/key-id/credentials/generate-ice-servers');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer secret');
  assert.deepEqual(JSON.parse(calls[0].init.body), { ttl: TTL });
});

test('refuses other websites and requests without an origin, without calling Cloudflare', async () => {
  const calls = cloudflare(SAMPLE);
  for (const origin of ['https://evil.example', null]) {
    const res = await ask({ origin });
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
  }
  assert.equal(calls.length, 0);
});

test('only GET /ice-servers', async () => {
  cloudflare(SAMPLE);
  assert.equal((await ask({ path: '/' })).status, 404);
  assert.equal((await ask({ method: 'POST' })).status, 405);
});

test('reports missing secrets and Cloudflare failures', async () => {
  assert.equal((await ask({ env: { ALLOWED_ORIGINS: PAGE } })).status, 500);
  cloudflare({ error: 'bad token' }, 401);
  const res = await ask();
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: 'relay service error', status: 401 });
  globalThis.fetch = async () => { throw new TypeError('network down'); };
  assert.equal((await ask()).status, 502);
  cloudflare({ iceServers: [] });
  assert.equal((await ask()).status, 502);
});
