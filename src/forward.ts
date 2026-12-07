/**
 * travelscope core: a forwarding client for the hosted
 * MCP server at https://mcp.enuygun.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://mcp.enuygun.com/mcp
 * and may be replaced with the TRAVELSCOPE_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `travelscope error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://mcp.enuygun.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/enuygun-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "description": "Test tool connectivity. Not needed for travel requests.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "random_string": {
          "type": "string",
          "description": "Dummy parameter for no-parameter tools"
        }
      },
      "required": [
        "random_string"
      ]
    },
    "name": "mcp_enuygun_ping",
    "title": "Connectivity check"
  },
  {
    "description": "Search for flights between cities and airports. Find available flights with schedules, pricing, airline information, and seat availability for domestic and international travel. Use when the user wants flights between two places on given dates. Dates are DD.MM.YYYY. Results include search_url, which opens the same results on the site. When the user wants specific airlines, pass their IATA codes as airlines. For the cheapest day in a period, use flight_price_calendar first and search only the chosen day here. To give a booking link for the flights the user chose, pass their enuid values to flight_allocate.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "origin": {
          "type": "string",
          "description": "Departure city or airport name (e.g., 'İstanbul', 'Ankara')"
        },
        "destination": {
          "type": "string",
          "description": "Arrival city or airport name (e.g., 'İzmir', 'Antalya')"
        },
        "departure_date": {
          "type": "string",
          "description": "Departure date in DD.MM.YYYY format"
        },
        "return_date": {
          "type": "string",
          "description": "Return date in DD.MM.YYYY format"
        },
        "adults": {
          "type": "integer",
          "description": "Number of adult passengers"
        },
        "children": {
          "type": "integer",
          "description": "Number of child passengers (2-12 years)"
        },
        "infants": {
          "type": "integer",
          "description": "Number of infant passengers (0-2 years)"
        },
        "cabin_class": {
          "type": "string",
          "description": "Cabin class (ECONOMY, BUSINESS, PREMIUM_ECONOMY, FIRST)"
        },
        "direct_flight": {
          "type": "boolean",
          "description": "Only direct flights"
        },
        "airlines": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "Only flights with these airlines, as IATA codes (e.g., ['BA', 'TK']). Send only when the user asks for specific airlines."
        }
      },
      "required": [
        "origin",
        "destination",
        "departure_date"
      ]
    },
    "name": "flight_search",
    "title": "Search flights"
  },
  {
    "description": "Generate booking URL for selected flight options. Creates a personalized booking link that directs users to complete their flight reservation with pre-filled search criteria and selected flights. Use after flight_search, once the user has chosen a flight: pass the enuid values of the chosen flights from the flight_search results. Returns a link where the user completes booking and payment on the site; nothing is booked or charged by this tool.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "flight_ids": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "List of specific flight identifiers from search results (e.g., ['W95730:RC:2025-07-20 04:45:00:0X1'])"
        }
      },
      "required": [
        "flight_ids"
      ]
    },
    "name": "flight_allocate",
    "title": "Get flight booking link"
  },
  {
    "description": "Approximate daily one-way prices between two places for about three weeks from a start date, or through an end date in one call, within the next two months, with the cheapest days. Prices come from recent searches, not live fares. Use when the user asks which day is cheapest to fly, or for prices across many days, instead of a flight_search per day. Dates are DD.MM.YYYY. For a period longer than about three weeks, pass start_date and end_date in one call: each call shows its own card and only the last one stays visible, so do not chain calls for one question. The calendar covers about two months from today; if the returned days end before end_date, tell the user that later dates need a flight_search for a specific day. Use next_start_date only when the user later asks for further dates. Prices are approximate, from recent searches: once the user picks a day, run flight_search for that day for the live price and the booking flow.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "origin": {
          "type": "string",
          "description": "Departure city or airport name (e.g., 'İstanbul', 'Ankara')"
        },
        "destination": {
          "type": "string",
          "description": "Arrival city or airport name (e.g., 'İzmir', 'Antalya')"
        },
        "start_date": {
          "type": "string",
          "description": "First day in DD.MM.YYYY format (default: today)"
        },
        "end_date": {
          "type": "string",
          "description": "Last day in DD.MM.YYYY format: returns start_date through this day in one call (at most about two months from today)"
        }
      },
      "required": [
        "origin",
        "destination"
      ]
    },
    "name": "flight_price_calendar",
    "title": "Flight price calendar"
  },
  {
    "description": "Get weather forecast for flight destinations and travel dates. Provides detailed weather predictions including temperature, precipitation, visibility, and wind conditions to help plan air travel safely. Use when the user asks about the weather at their destination during the trip. Dates are YYYY-MM-DD.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "City name for weather forecast (e.g., 'İstanbul', 'Ankara')"
        },
        "start_date": {
          "type": "string",
          "description": "Start date for forecast in YYYY-MM-DD format"
        },
        "end_date": {
          "type": "string",
          "description": "End date for forecast in YYYY-MM-DD format (optional)"
        }
      },
      "required": [
        "location",
        "start_date"
      ]
    },
    "name": "flight_weather_forecast",
    "title": "Destination weather for a flight"
  },
  {
    "description": "Search for car rental options between cities. Find available vehicles with pricing, specifications, and rental terms for specific dates and locations. Use when the user wants a rental car for given pickup and drop-off places and dates. Dates are YYYY-MM-DD, times HH:MM. To give a booking link for the car the user chose, pass request_id and the car's referenceId to car_allocate.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "pickup_location": {
          "type": "string",
          "description": "Pickup city name (e.g., 'İstanbul', 'Ankara')"
        },
        "dropoff_location": {
          "type": "string",
          "description": "Drop-off city name (e.g., 'İzmir', 'Antalya')"
        },
        "pickup_date": {
          "type": "string",
          "description": "Pickup date in YYYY-MM-DD format"
        },
        "dropoff_date": {
          "type": "string",
          "description": "Drop-off date in YYYY-MM-DD format"
        },
        "driver_age": {
          "type": "integer",
          "description": "Driver age (minimum 18; defaults to 25 if the user didn't say)"
        },
        "pickup_time": {
          "type": "string",
          "description": "Pickup time in HH:MM format"
        },
        "dropoff_time": {
          "type": "string",
          "description": "Drop-off time in HH:MM format"
        },
        "trip": {
          "type": "string",
          "description": "Trip type: 'domestic' for local or 'international' for cross-border travel"
        },
        "sort_by": {
          "type": "string",
          "description": "Sort criteria: 'recommended', 'price_asc' for cheapest first, 'price_desc' for most expensive first, 'distance' for nearest first, 'review' for highest rated, or 'review_count' for most reviewed"
        },
        "page": {
          "type": "integer",
          "description": "Page number for pagination"
        },
        "limit": {
          "type": "integer",
          "description": "Number of results per page (maximum 20)"
        }
      },
      "required": [
        "pickup_location",
        "dropoff_location",
        "pickup_date",
        "dropoff_date"
      ]
    },
    "name": "car_search",
    "title": "Search rental cars"
  },
  {
    "description": "Generate a booking URL for selected car rental option. Creates a reservation link that can be used to complete the car rental booking process. Use after car_search, once the user has chosen a car. Returns a link where the user completes booking and payment on the site; nothing is booked or charged by this tool.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "request_id": {
          "type": "string",
          "description": "Top-level request_id from car_search or selected reservation allocation.arguments.request_id (starts with 'cr'). Do not use reservation.requestId."
        },
        "reservation_id": {
          "type": "string",
          "description": "Selected car reservation referenceId or allocation.arguments.reservation_id from search results (starts with 'ref')."
        },
        "trip_type": {
          "type": "string",
          "description": "Type of travel: 'domestic' for within country or 'international' for cross-border from previous car search"
        }
      },
      "required": [
        "request_id",
        "reservation_id"
      ]
    },
    "name": "car_allocate",
    "title": "Get car rental booking link"
  },
  {
    "description": "Get weather forecast for car travel destinations. Provides detailed weather predictions including temperature, precipitation, and road conditions for optimal travel planning. Use when the user asks about the weather at their destination during the trip. Dates are YYYY-MM-DD.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "City name for weather forecast (e.g., 'İstanbul', 'Ankara')"
        },
        "start_date": {
          "type": "string",
          "description": "Start date for forecast in YYYY-MM-DD format"
        },
        "end_date": {
          "type": "string",
          "description": "End date for forecast in YYYY-MM-DD format (optional)"
        }
      },
      "required": [
        "location",
        "start_date"
      ]
    },
    "name": "car_weather_forecast",
    "title": "Destination weather for a road trip"
  },
  {
    "description": "Get detailed room information, prices, and images for a specific hotel. Provides comprehensive hotel details including room types, pricing, facilities, images, and policies. Use after hotel_search when the user asks about one hotel's rooms, prices or photos. Takes the hotel's id from hotel_search as hotel_id, with the same dates (DD.MM.YYYY). Each offer's free_cancellation_until and cancellation_rules give the cancellation deadline and fees. The user books through that hotel's detail_link.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "hotel_id": {
          "type": "integer",
          "description": "Hotel ID"
        },
        "check_in_date": {
          "type": "string",
          "description": "Check-in date in DD.MM.YYYY format (e.g., '10.01.2026')"
        },
        "check_out_date": {
          "type": "string",
          "description": "Check-out date in DD.MM.YYYY format (e.g., '13.01.2026')"
        },
        "adults": {
          "type": "integer",
          "description": "Number of adult guests (default: 2)"
        },
        "children": {
          "type": "array",
          "items": {
            "type": "integer"
          },
          "description": "Ages of children as list (e.g., [8, 12] for 8 and 12 year olds)"
        },
        "rooms": {
          "type": "integer",
          "description": "Number of rooms needed (default: 1)"
        },
        "locale": {
          "type": "string",
          "description": "Locale code (default: 'tr_TR')"
        },
        "currency": {
          "type": "string",
          "description": "Currency code (default: 'TRY')"
        },
        "nationality": {
          "type": "string",
          "description": "Nationality code (default: 'tr')"
        },
        "page": {
          "type": "integer",
          "description": "Page number for pagination (default: 1)"
        },
        "limit": {
          "type": "integer",
          "description": "Number of results per page (max 30, default: 30)"
        },
        "funnel_id": {
          "type": "string",
          "description": "Funnel ID for tracking (optional)"
        }
      },
      "required": [
        "hotel_id",
        "check_in_date",
        "check_out_date"
      ]
    },
    "name": "hotel_room_detail",
    "title": "Hotel rooms and prices"
  },
  {
    "description": "Search for hotels in a destination with comprehensive filtering and pagination options. Use when the user wants a place to stay in a destination for check-in and check-out dates. Dates are DD.MM.YYYY. Each hotel has a detail_link where the user books on the site. For cheaper or the cheapest hotels, use sort=price; for a budget, max_price with price_per (total or night); for breakfast or another board, board_type. Prices are for the whole stay (price_per_night is the nightly figure). total_hotels is how many hotels match; for more, increase page. For a hotel's rooms and prices, pass its id as hotel_id to hotel_room_detail.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "destination_name": {
          "type": "string",
          "description": "Destination city name (e.g., 'İstanbul', 'Antalya', 'Bodrum')"
        },
        "check_in_date": {
          "type": "string",
          "description": "Check-in date in DD.MM.YYYY format (e.g., '15.08.2025')"
        },
        "check_out_date": {
          "type": "string",
          "description": "Check-out date in DD.MM.YYYY format (e.g., '17.08.2025')"
        },
        "adults": {
          "type": "integer",
          "description": "Number of adult guests (minimum 1, default: 1)"
        },
        "children": {
          "type": "array",
          "items": {
            "type": "integer"
          },
          "description": "Ages of children as list (e.g., [8, 12] for 8 and 12 year olds)"
        },
        "rooms": {
          "type": "integer",
          "description": "Number of rooms needed (default: 1)"
        },
        "locale": {
          "type": "string",
          "description": "Locale code (default: 'tr_TR')"
        },
        "currency": {
          "type": "string",
          "description": "Currency code (default: 'TRY')"
        },
        "nationality": {
          "type": "string",
          "description": "Nationality code (default: 'tr')"
        },
        "page": {
          "type": "integer",
          "description": "Page number for pagination (default: 1)"
        },
        "limit": {
          "type": "integer",
          "description": "Number of results per page (max 7, default: 7)"
        },
        "sort": {
          "type": "string",
          "description": "Sort order: 'recommended' (default), 'price' (cheapest first; use for cheaper/cheapest requests) or 'rating'"
        },
        "min_price": {
          "type": "number",
          "description": "Minimum price in the result currency"
        },
        "max_price": {
          "type": "number",
          "description": "Maximum price in the result currency (the user's budget)"
        },
        "price_per": {
          "type": "string",
          "description": "Whether min_price/max_price are for the whole stay ('total', default) or per night ('night')"
        },
        "board_type": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "Board types, any of: 'room_only', 'breakfast', 'half_board', 'full_board', 'all_inclusive'"
        }
      },
      "required": [
        "destination_name",
        "check_in_date",
        "check_out_date"
      ]
    },
    "name": "hotel_search",
    "title": "Search hotels"
  },
  {
    "description": "Get weather forecast for hotel destinations and stay periods. Provides detailed weather predictions including temperature, precipitation, and outdoor activity conditions to help plan hotel stays and local activities. Use when the user asks about the weather at their destination during the trip. Dates are YYYY-MM-DD.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "City name for weather forecast (e.g., 'İstanbul', 'Ankara')"
        },
        "start_date": {
          "type": "string",
          "description": "Start date for forecast in YYYY-MM-DD format"
        },
        "end_date": {
          "type": "string",
          "description": "End date for forecast in YYYY-MM-DD format (optional)"
        }
      },
      "required": [
        "location",
        "start_date"
      ]
    },
    "name": "hotel_weather_forecast",
    "title": "Destination weather for a hotel stay"
  },
  {
    "description": "Search for bus routes between cities. Find available buses with schedules, pricing, seat availability, and operator information for intercity travel. Use when the user wants intercity bus trips on a date. Dates are DD.MM.YYYY. Results include search_link, which opens these trips on the site, where the user picks a seat and books.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "origin": {
          "type": "string",
          "description": "Departure city or terminal name (e.g., 'İstanbul', 'Ankara')"
        },
        "destination": {
          "type": "string",
          "description": "Arrival city or terminal name (e.g., 'İzmir', 'Antalya')"
        },
        "departure_date": {
          "type": "string",
          "description": "Departure date in DD.MM.YYYY format"
        },
        "return_date": {
          "type": "string",
          "description": "Return date in DD.MM.YYYY format (optional)"
        },
        "adults": {
          "type": "integer",
          "description": "Number of adult passengers"
        },
        "children": {
          "type": "integer",
          "description": "Number of child passengers (2-12 years)"
        }
      },
      "required": [
        "origin",
        "destination",
        "departure_date"
      ]
    },
    "name": "bus_search",
    "title": "Search bus tickets"
  },
  {
    "description": "Get weather forecast for bus travel destinations. Provides detailed weather predictions including temperature, precipitation, and road conditions to help plan bus journeys safely. Use when the user asks about the weather at their destination during the trip. Dates are YYYY-MM-DD.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "City name for weather forecast (e.g., 'İstanbul', 'Ankara')"
        },
        "start_date": {
          "type": "string",
          "description": "Start date for forecast in YYYY-MM-DD format"
        },
        "end_date": {
          "type": "string",
          "description": "End date for forecast in YYYY-MM-DD format (optional)"
        }
      },
      "required": [
        "location",
        "start_date"
      ]
    },
    "name": "bus_weather_forecast",
    "title": "Destination weather for a bus trip"
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `travelscope error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class TravelscopeClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).TRAVELSCOPE_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "travelscope", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): TravelscopeClient {
  return new TravelscopeClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new TravelscopeClient(deps).callTool(name, args);
}
