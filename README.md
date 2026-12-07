# travelscope

Travel search: flights, hotels, cars, buses, price calendars, weather and booking links. travelscope is a local forwarding client for the hosted MCP service at mcp.enuygun.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`mcp_enuygun_ping`** — Test tool connectivity. Required: `random_string`.
- **`flight_search`** — Search for flights between cities and airports. Required: `origin`, `destination`, `departure_date`.
- **`flight_allocate`** — Generate booking URL for selected flight options. Required: `flight_ids`.
- **`flight_price_calendar`** — Approximate daily one-way prices between two places for about three weeks from a start date, or through an end date in one call, within the next two months, with the cheapest days. Required: `origin`, `destination`.
- **`flight_weather_forecast`** — Get weather forecast for flight destinations and travel dates. Required: `location`, `start_date`.
- **`car_search`** — Search for car rental options between cities. Required: `pickup_location`, `dropoff_location`, `pickup_date`, `dropoff_date`.
- **`car_allocate`** — Generate a booking URL for selected car rental option. Required: `request_id`, `reservation_id`.
- **`car_weather_forecast`** — Get weather forecast for car travel destinations. Required: `location`, `start_date`.
- **`hotel_room_detail`** — Get detailed room information, prices, and images for a specific hotel. Required: `hotel_id`, `check_in_date`, `check_out_date`.
- **`hotel_search`** — Search for hotels in a destination with comprehensive filtering and pagination options. Required: `destination_name`, `check_in_date`, `check_out_date`.
- **`hotel_weather_forecast`** — Get weather forecast for hotel destinations and stay periods. Required: `location`, `start_date`.
- **`bus_search`** — Search for bus routes between cities. Required: `origin`, `destination`, `departure_date`.
- **`bus_weather_forecast`** — Get weather forecast for bus travel destinations. Required: `location`, `start_date`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/travelscope mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "travelscope": {
      "command": "npx",
      "args": ["-y", "@reneturcios/travelscope", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/travelscope
docker run --rm ghcr.io/cloudcorprecords/travelscope mcp_enuygun_ping '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
travelscope mcp_enuygun_ping '{"random_string":"test random string"}'
travelscope flight_search '{"origin":"test origin","destination":"test destination","departure_date":"test departure date"}'
travelscope --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `TRAVELSCOPE_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://mcp.enuygun.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so travelscope sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `travelscope error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 13 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
