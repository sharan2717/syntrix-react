# Syntrix API v1

Read backend-python/openapi.json or the running service at /docs for request schemas. Use one worker. GET /ping returns HTTP 200 with the plain-text body `pong`. GET /health returns process status. GET /ready includes db, worker, mode, last_poll, server_time and quotes. A missing dependency or stale instrument makes readiness 503. All other HTTP paths below use /api/v1. No authentication is provided. A slug scopes data without identifying callers.

Market reads
- GET /instruments returns canonical and broker symbols with digits and tick size when available.
- GET /market/{symbol}/quote returns bid, ask, time and status. Missing prices indicate unavailable data.
- GET /market/{symbol}/candles accepts timeframe=M1 (Asterix) or timeframe=M15 (default), from, to and limit (1–1024). The window is inclusive at from and exclusive at to. Returns ascending bars with Unix seconds in time for chart compatibility, string open, high, low, close and boolean closed. Up to 301 mock or 1024 MT5 candles are cached.

Use /workspaces/{slug} for owner, friend1 (Ajith) or friend2 (Malai). The frontend routes /ajith and /malai reuse the original storage identifiers. Retired friend3 is excluded from HTTP, WebSocket and monitoring. All dates outside chart bars use timezone-aware ISO 8601. Send UTC and use decimal strings for money, volume and prices. Use a unique Idempotency-Key for each distinct create and journal entry. Reuse the same key and body after transport failure.

| Resource | Behavior |
|---|---|
| GET /snapshot | setups (latest 500), preferences, health, cursor |
| GET /setups | Filter by symbol and state. Offset and limit paginate the result |
| POST /setups | Create a draft, validating reference and levels |
| POST /setups/{id}/start | Replay and start once. Retries return existing state |
| GET /setups/{id} | id, workspace, symbol, direction, config, config_version, revision, checkpoint with reference, state, reason, raw_sl, effective_sl, effective_tp, cl, reset_count, confirmed_at, expires_at |
| PATCH /setups/{id}/settings | Include revision and changed settings. Clears nullable values with null. Creates a new immutable configuration and replays from reference |
| POST /setups/{id}/cancel | Stop setup monitoring |
| GET /setups/{id}/events | Newest first, limit and offset. Includes sequence, id, occurred_at, recorded_at, source, reason, config_version and payload |
| GET, PATCH and POST /preferences | timezone, default_spread. POST accepts the same settings as PATCH for clients unable to send PATCH. |
| GET /analytics and /monitoring-export | Workspace statistics and CSV |
| POST /risk-preview | Owner only. symbol, direction, sl, optional entry, tp, mode FIXED/BALANCE/EQUITY, amount and optional capital |
| GET and POST /journal | Each workspace. List with offset and limit or record manual trade |
| PATCH /journal/{id} | Each workspace. Include revision. Supply exit_at, exit_price and net for an exit, void true for a void, or corrections |
| GET /journal/analytics and /journal/export | Each workspace. Closed results by currency and manual CSV |
| GET /journal/{id}/screenshot | JPEG for a record in this workspace. Returns 404 if absent or mismatched |

Journal POST and PATCH accept an optional screenshot as a JPEG data URL (maximum 1,400,000 characters, 1920 pixels per side). Images are re-encoded and saved separately from audit and CSV data. The journal row returns data.has_screenshot when available. Supplied images replace the previous attachment. All three workspaces have independent journals. Risk preview remains owner-only.

Example draft
```json
{"symbol":"EURUSD","direction":"BUY","reference_open_at":"2026-12-24T09:30:00Z","spread":"0.00010","price_basis":"CHART","tp":null,"expires_at":null}
```
Use an actual returned completed candle. Send "timeframe":"M1" for Asterix drafts or M15 for Charts. Existing records without timeframe use M15. The strategy key defaults to candle_confirmation_m1 or candle_confirmation_m15 accordingly. The timeframe cannot be changed after creation. Journal entries inherit the linked setup timeframe. Set manual_sl and manual_cl to override the raw levels, effective_sl and effective_tp to override adjusted prices. EXIT uses BUY bid or SELL ask. A missing matching tick history requires review. Settings example `{"revision":2,"tp":"1.11000"}`. Manual journal example `{"symbol":"EURUSD","direction":"BUY","price":"1.085","entry_at":"2026-12-24T10:00:00Z","volume":"0.10","currency":"USD"}`.

Success uses 200. Errors include detail. 404 covers unknown workspace and mismatched ownership, 409 stale revision or terminal edits, 422 invalid input, 503 unavailable source.

## WebSocket

Connect to /ws/v1/workspaces/{slug} with an allowed Origin. Every second a heartbeat sends workspace, cursor, health, bars (M15) and minute_bars (M1) by symbol, changes and resync. Each change includes event_id, sequence, type, symbol, setup_id, timeframe, reason, source and occurred_at. Feed frames coalesce. Cursor is the maximum durable sequence for that workspace. Gaps can belong to other workspaces. Always refetch snapshot on connect, reconnect, cursor change or resync. More than 100 pending changes forces resync. Use paginated events for full history. Only new LIVE changes may notify, deduplicated by event_id. The socket accepts no trading commands.

## Deletion

Within each workspace, DELETE /setups/{id} stops monitoring and removes the setup from Setups and History. DELETE /journal/{id} removes only the journal entry. Each returns HTTP 200 with {"deleted": "<id>"}. Missing, previously deleted or out-of-workspace records return 404. Deletion is audited and logical. Records and screenshots remain stored but are unavailable through record endpoints, lists, analytics and exports. Linked records are independent. No broker action occurs.
