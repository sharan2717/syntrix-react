# Syntrix dashboard

Run in trade-monitor with Node 26 LTS. Install with `npm ci` and run `npm run dev`. Open http://localhost:5173/owner or /ajith and /malai. The root is a workspace selector. URLs provide no authentication.

The default API is https://stereo-staining-datebook.ngrok-free.dev. The dashboard derives wss://stereo-staining-datebook.ngrok-free.dev/ws/v1 from it. For local-only development set VITE_API_URL=http://127.0.0.1:5001 in .env.local and leave VITE_WS_URL unset.

Choose Charts for M15 or Asterix for M1. Tap a completed candle or use New setup and select the most recent completed candle. Confirm the timestamp, direction and levels. Expand a setup to inspect events or edit its rules. History lists terminal setups. Journal records manually entered trades. No action sends a broker order.

Run `npm test`, `npm run lint`, `npm run build`. For browser tests install Chromium with `npx playwright install chromium` and run `npm run e2e`. Tests require the adjacent backend-python virtual environment, and use isolated mock services on 5011 and 5181.

## Cloudflare

The Workers hostname is https://syntrix-react.sharan2717.workers.dev. Build with `npm run build` and deploy the `dist` assets using `wrangler.jsonc`. Its `assets.not_found_handling` setting handles SPA navigation. Leave out the catch-all `_redirects` rewrite to avoid a redirect loop.

Cloudflare build variables override the defaults. Remove stale VITE_API_URL and VITE_WS_URL overrides or set them to the intended endpoints. Rebuild whenever they change. No credentials belong in VITE variables. Confirm backend origin allowlists and test direct refresh of /ajith, WSS reconnect, CSV downloads and ngrok interstitial behavior. Never rely on hidden owner controls for security. See API_CONTRACT.md.

All three workspaces can use Add to journal from History. New records capture the selected chart by default. Pan or zoom before saving, disable capture or select a PNG, JPEG or WebP file. Use Correct record to replace an image. Open a thumbnail to enlarge or download it. Keep sensitive information out of screenshots.

## Pair trend feeds

Charts and Asterix show two independent MJPEG windows. EURUSD / GBPUSD uses /video_feed_2 and NAS100 / US500 uses /video_feed_1. Local Vite development on loopback uses the source on http://127.0.0.1:5001. Hosted builds use https://appraisal-joining-waving.ngrok-free.dev. Set VITE_TREND_BASE_URL to change the origin before starting or building. The monitoring API now uses port 5001. If the video service runs separately, set VITE_TREND_BASE_URL to its own address or use a reverse proxy that routes both services. These streams are display only and never determine setup validity. Live indicates an image was received. It cannot guarantee source freshness. Collapse either feed to disconnect. Streaming consumes bandwidth on the serving origin.
