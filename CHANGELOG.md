# Changelog

## 0.1.0 (2026-12-06)

- First release: a forwarding client for the hosted com.enuygun/weg-mcp MCP server (v1.0.0). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `mcp_enuygun_ping`, `flight_search`, `flight_allocate`, `flight_price_calendar`, `flight_weather_forecast`, `car_search`, `car_allocate`, `car_weather_forecast`, `hotel_room_detail`, `hotel_search`, `hotel_weather_forecast`, `bus_search`, `bus_weather_forecast` — the full captured surface, 13 of 13 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `travelscope error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
