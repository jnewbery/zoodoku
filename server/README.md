# Relay login Worker

2-player games connect the two devices directly. That works on the same Wi-Fi, but often fails across networks (for
example a laptop on Wi-Fi and a phone on mobile data). Then the devices need a TURN relay to pass messages between them.

Cloudflare runs the relay. This Cloudflare Worker holds the relay key and gives the game short-lived logins for it, so
the key never reaches the browser.

- `src/index.js`: the Worker. `GET /ice-servers` returns `{ "iceServers": [...], "ttl": 3600 }`.
- `wrangler.jsonc`: Worker config, including `ALLOWED_ORIGINS`, the pages allowed to ask for logins.
- `test/`: tests with Cloudflare's API stubbed out (`npm test`).

The game asks the Worker at the address in `TURN_URL` near the top of the 2-player code in `docs/index.html`. When
`TURN_URL` is empty, or the Worker can't be reached, games still work on the same network.

## One-time setup

1. Create a free Cloudflare account.
2. In the Cloudflare dashboard, go to **Realtime → TURN Server** and create a TURN key. Copy its **key ID** and **API
   token**. The token is only shown once.
3. Deploy the Worker (this prints its address, `https://zoodoku-turn.<your-subdomain>.workers.dev`):
   ```sh
   cd server
   npm install
   npx wrangler login
   npm run deploy
   ```
4. Give it the TURN key. Each command prompts for the value; secrets are stored by Cloudflare, never in the repo:
   ```sh
   npx wrangler secret put TURN_KEY_ID
   npx wrangler secret put TURN_KEY_API_TOKEN
   ```
5. Check it answers (you should get JSON with `iceServers`):
   ```sh
   curl -H "Origin: https://jnewbery.github.io" https://zoodoku-turn.<your-subdomain>.workers.dev/ice-servers
   ```
6. Set `TURN_URL` in `docs/index.html` to `https://zoodoku-turn.<your-subdomain>.workers.dev/ice-servers` and push.

To check games really go through the relay, add `?relay=only` to the page address on the device creating the game
(for example `https://jnewbery.github.io/zoodoku/?relay=only`). Its 2-player traffic then only uses the relay.

## Changing it later

```sh
npm test         # run the tests
npm run deploy   # publish a new version
```

To run it locally (`npm run dev`), create `server/.dev.vars` (ignored by git) with the page's local address and the key:

```sh
ALLOWED_ORIGINS="http://localhost:8000"
TURN_KEY_ID="..."
TURN_KEY_API_TOKEN="..."
```

## Cost and abuse

Cloudflare's relay includes 1,000 GB a month free, then $0.05 per GB. A relayed game uses a few hundred kilobytes, and
same-network games don't use the relay at all.

The game has no sign-in, so the Worker can't check who is asking. Instead it only answers requests from the pages in
`ALLOWED_ORIGINS` (which stops other websites using it, though a script can fake that), and each login expires after
an hour.
