# BUILD REPORT — travelscope

Clean-room rebuild of `com.enuygun/weg-mcp` v1.0.0
(remote-only MCP server at `https://mcp.enuygun.com/mcp`), regenerated
2026-12-06 as a forwarding client for Publish Wave 33 (the
original build tree was deleted by the 2026-11-27 storage
cleanup; this tree was regenerated from the surviving spec
and parity fixture). Package: `@reneturcios/travelscope`
0.1.0, registry name `io.github.CloudCorpRecords/travelscope`.

## Surface built

Full surface: **13 of 13 captured tools built**, no omissions.

| Tool | Required fields as served |
|------|---------------------------|
| `mcp_enuygun_ping` | random_string |
| `flight_search` | origin, destination, departure_date |
| `flight_allocate` | flight_ids |
| `flight_price_calendar` | origin, destination |
| `flight_weather_forecast` | location, start_date |
| `car_search` | pickup_location, dropoff_location, pickup_date, dropoff_date |
| `car_allocate` | request_id, reservation_id |
| `car_weather_forecast` | location, start_date |
| `hotel_room_detail` | hotel_id, check_in_date, check_out_date |
| `hotel_search` | destination_name, check_in_date, check_out_date |
| `hotel_weather_forecast` | location, start_date |
| `bus_search` | origin, destination, departure_date |
| `bus_weather_forecast` | location, start_date |

Each served tool carries exactly the keys
`description, inputSchema, name, title`, exactly as captured. The tool literals
were generated programmatically from
`harness/fixtures/enuygun-tools.json` by
`publish/wave33-work/gen_wave33.py` (parse + re-serialise,
template substitution into `src/forward.ts`) — never
retyped — and a post-generation check (the
registration-integrity test suite, plus the parity
harness) confirmed the served literals deep-equal the
fixture's 13 tool objects, in order. Tools are
registered via the MCP SDK low-level Server API
(`ListToolsRequestSchema` / `CallToolRequestSchema`
handlers), not McpServer+zod.

## Fixture conflicts

**None.** The spec and the fixture agree on the tools'
names, descriptions, required fields and property shapes.

## Labelled reconstructions (from the spec's Wire section)

- Upstream endpoint pinned: `https://mcp.enuygun.com/mcp`.
- Env override `TRAVELSCOPE_MCP_URL` — labelled reconstruction.
- The registry record declares NO headers on the remote:
  no auth header is ever sent, under any environment.
  Tests assert that no `Authorization` header (and no
  `X-API-Key` header) is sent with an empty environment,
  with a key-style variable present, and with
  `AUTHORIZATION` / `API_KEY` variables present.
- Error rendering `travelscope error:` text for upstream
  failures — labelled reconstruction.
- Upstream results pass through verbatim, including
  `isError` and extra fields. tools/call is forwarded as
  streamable-HTTP JSON-RPC: initialize (protocolVersion
  `2025-03-26`) → notifications/initialized → tools/call,
  honouring `Mcp-Session-Id` when issued; plain-JSON and
  SSE replies are both parsed. The forwarding core takes
  an injectable fetch; tests stub the upstream — no live
  network calls in tests.

## Deviations

None beyond the regeneration itself: this tree was rebuilt from the surviving spec + fixture after the 2026-11-27 storage cleanup deleted the original build.

## Lockfile

- Route: generated clean from birth in the build dir with no
  `node_modules` and no pre-existing lockfile:
  `npm install --package-lock-only --ignore-scripts --offline`
  (Route 3), then node_modules populated with `npm ci`.
- Parses as JSON; `name` == `@reneturcios/travelscope`.
- Package entries: **128**.
- sha256: `f873da40ecb0cc8b23031a154931713d944b200dd4f5434ed1017b3986334f71`.

## server.json

- Description exactly: "Travel search: flights, hotels, cars, buses, price calendars, weather and booking links." — **88 characters**.
- npm package entry carries `"version": "0.1.0"`; the OCI entry
  (`ghcr.io/cloudcorprecords/travelscope:0.1.0`) carries **no**
  `version` field. Both entries carry packageArguments
  `[(type: positional, value: mcp)]` and transport stdio.
  Dockerfile (node:20-alpine, both stages) carries the label
  `io.modelcontextprotocol.server.name="io.github.CloudCorpRecords/travelscope"`.
  Container workflow `IMAGE` is `ghcr.io/cloudcorprecords/travelscope`
  and its smoke test asserts the server name `travelscope`.

## Verification (all run 2026-12-06, Publish Wave 33 prep + gates)

1. `npx tsc --noEmit` → exit 0.
2. `npm run build` → exit 0; real `dist/` produced (cli, forward,
   index, mcp, types — .js, .d.ts, .js.map each).
3. `node dist/cli.js --version` → `0.1.0` (covered by the CLI test suite).
4. `npm test` (fixture present) → **53 tests, 53 pass,
   0 fail, 0 skipped** (registration-integrity suite deep-equals the
   served tools/list against the fixture's 13 tools; plus session
   handling/reuse, env override, the no-Authorization-header assertions
   under every environment, verbatim argument forwarding and result
   pass-through including upstream isError, SSE parsing, error
   rendering, MCP-layer validation, and CLI behaviour).
5. In-tree repro (the exact 20 publish files in a scratch tree,
   fixture absent) → 49 pass, 0 fail, exactly
   4 fixture-guard skips.
6. Parity: `python3 harness/parity.py --original harness/fixtures/enuygun-tools.json --rebuild "stdio:node builds/travelscope/dist/cli.js mcp" --out builds/travelscope/parity-out` -> **verdict PASS, parity 100.0** (13/13 identical, 0 missing, 0 extra). Output in `parity-out/`.
7. Fresh gates: mcpaudit PASS 100/100 grade
   A issues={} (info-only where present);
   mcpvet REVIEW risk 50
   findings ['CAP-ENV-NET', 'CAP-FS-NET'] — the standard pair
   ACCEPTED-WITH-RATIONALE under GATE-POLICY.md (network-API class:
   env evidence is the documented endpoint configuration read in
   src; filesystem and shell evidence solely in test files; network
   is workflow plumbing plus the src fetch to the documented
   upstream).

