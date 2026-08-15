# Delivery Infrastructure Platform — Detailed Implementation Plan

> **Codename:** `geopricer`
> **Type:** Standalone, provider-agnostic, ecommerce-agnostic Delivery Infrastructure API
> **Workspace:** `/home/onate/Desktop/geolocation-pricing` (new local repo, unrelated to `capitalvalueservices-website`)
> **Status:** Architecture approved; implementation plan finalized
> **Audience:** Future implementers and reviewers

---

## 0. Architectural Invariant

> **Providers are replaceable infrastructure. Delivery pricing is business logic. They must remain separate.**

The platform is a globally reusable, multi-tenant-ready, currency-generic, geography-generic delivery engine. Nigeria / Rivers State / Port Harcourt / NGN appear **only** in dev fixtures — never in the core domain or runtime code.

---

## 0.1 Canonical Architecture Flow

```text
CUSTOMER
   │
   ▼
Location Search
   │
   ▼
Provider Abstraction
   │
   ├── Google
   ├── Geoapify
   └── LocationIQ
   │
   ▼
Normalized Location
   │
   ▼
Customer Map Confirmation
   │
   ▼
Final Coordinates
   │
   ▼
Routing Abstraction
   │
   ├── Google Routes
   └── OSRM / future provider
   │
   ▼
Route Result
   │
   ▼
Zone Engine
   │
   ▼
Pricing Engine
   │
   ▼
Signed Delivery Quote
   │
   ▼
Ecommerce Platform
```

This flow is a primary architectural invariant. All provider-specific logic remains inside adapters; the domain operates exclusively on normalized types.

---

## 1. Locked Decisions (v1)

| Decision | Value |
|---|---|
| Language / Runtime | TypeScript / Node.js (>=20) |
| Framework | NestJS (modular monolith) |
| Database | PostgreSQL 16 + PostGIS |
| ORM | Drizzle |
| Cache / Dedup / Rate limit | Redis 7 |
| Validation | Zod |
| API style | REST + OpenAPI 3.1 |
| Maps UI | Leaflet (+ OSM tiles, provider-neutral) |
| Initial location provider | Google Places (Autocomplete) + Google Geocoding |
| Initial routing provider | Google Routes API |
| Quote TTL | 15 minutes |
| Admin UI | REST-only |
| OSRM | Skipped in v1 (added in phase 13) |
| Live Google keys | Fixtures-first; swap to live via config when keys are provided |
| Git | New `git init` in this workspace; no push to existing remote |
| Currency | Per-merchant, ISO 4217, integer minor units |
| Geography | Per-merchant, PostGIS, no country/state literals in domain |
| Distance unit | Internal canonical = meters; display unit is merchant config |
| Route cache key | `merchantId + routingProvider + routingProfile + round5(origin) + round5(dest) + routingOptionsHash` (no pricing_version) |
| Routing for pricing | `routingProfile=pricing` → Google `routingPreference=TRAFFIC_UNAWARE`; traffic-aware only for ETA |
| Quote redemption | Atomic DB-level first-wins (`UPDATE ... WHERE status='active' RETURNING *`) |
| Idempotency transport | `Idempotency-Key` header only; never in request body; server verifies merchantId matches authenticated scope |
| Location resolution endpoint | `POST /v1/locations/resolve-selection` (provider-neutral) |
| Map-pin confirmation | First-class flow; records provenance + confirmed flag |
| Location confidence | Platform classifier; provider adapters normalize to evidence |
| Distance preservation | Both `straightLineDistanceMeters` and `roadDistanceMeters` retained; straight-line NOT used for pricing in v1 |
| Multi-tenant model | `merchant = tenant` from v1; API credential scopes to merchant; no tenant_id/org tables |
| Currency/geography neutrality | Non-negotiable; no country/currency literals in domain/runtime |

---

## 2. Tech Stack

```text
TypeScript
Node.js (>=20)
NestJS
PostgreSQL 16 + PostGIS
Drizzle ORM
Redis 7
Zod
Pino (logging)
OpenTelemetry (tracing/metrics)
OpenAPI 3.1
Vitest + Supertest + Testcontainers + nock
Docker + docker-compose
```

---

## 3. Workspace Layout

```text
.
├── PLAN.md                              # this file
├── README.md
├── package.json
├── tsconfig.json
├── nest-cli.json
├── docker-compose.yml                   # postgres-postgis, redis
├── .env.example
├── .gitignore
├── .editorconfig
├── .eslintrc.cjs
├── .prettierrc
├── openapi.yaml                         # source of truth for API contract
│
├── infra/
│   ├── db/
│   │   ├── migrations/                  # Drizzle SQL migrations
│   │   └── seed/
│   │       └── dev/
│   │           ├── nigeria-rivers.fixture.ts
│   │           └── README.md            # explains fixtures-only nature
│   └── observability/
│       └── grafana-dashboards.json
│
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   │
│   ├── shared/
│   │   ├── errors/
│   │   │   ├── app-error.ts             # AppError base + taxonomy
│   │   │   ├── provider.errors.ts
│   │   │   ├── quote.errors.ts
│   │   │   ├── validation.errors.ts
│   │   │   └── http-exception.filter.ts
│   │   ├── types/
│   │   │   ├── money.ts                 # Money { amountMinor: bigint, currency: ISO4217 }
│   │   │   ├── coordinates.ts
│   │   │   ├── result.ts                # Result<T,E>
│   │   │   ├── normalized-location.ts
│   │   │   ├── route-result.ts
│   │   │   └── iso-codes.ts
│      └── utils/
│   │       ├── geo.ts                   # haversine, coord rounding
│   │       ├── hmac.ts                  # quote signing
│   │       └── money-format.ts          # edge-only display formatting
│   │
│   ├── infrastructure/
│   │   ├── config/
│   │   │   └── config.module.ts         # Zod-validated env
│   │   ├── database/
│   │   │   ├── database.module.ts
│   │   │   ├── schema/
│   │   │   │   ├── merchants.ts
│   │   │   ├── fulfillment-locations.ts
│   │   │   ├── delivery-zones.ts
│   │   │   ├── delivery-pricing-rules.ts
│   │   │   ├── location-resolutions.ts
│   │   │   ├── route-calculations.ts
│   │   │   ├── delivery-quotes.ts
│   │   │   ├── provider-call-audit.ts
│   │   │   └── index.ts
│   │   │   └── migrations/
│   │   ├── redis/
│   │   │   ├── redis.module.ts
│   │   │   ├── cache.service.ts
│   │   │   ├── rate-limit.service.ts
│   │   │   └── dedup.service.ts
│   │   ├── http/
│   │   │   └── provider-http.client.ts  # retries, timeouts, circuit breaker
│   │   ── logger/
│   │   │   └── logger.module.ts         # Pino
│   │   ├── observability/
│   │   │   └── otel.module.ts
│   │   └── security/
│   │       ├── auth.module.ts           # API key guard
│   │       ├── hmac.service.ts
│   │       └── idempotency.middleware.ts
│   │
│   └── modules/
│       ├── health/
│       │   └── health.controller.ts
│       │
│       ├── locations/
│       │   ├── domain/
│       │   │   ├── location.entity.ts
│       │   │   ├── location-confidence.ts
│       │   │   └── location-search.policy.ts
│       │   ├── application/
│       │   │   ├── location.service.ts
│       │   │   ├── search.use-case.ts
│       │   │   ├── resolve-selection.use-case.ts
│       │   │   ├── geocode.use-case.ts
│       │   │   ├── reverse.use-case.ts
│       │   │   └── validate.use-case.ts
│       │   ├── infrastructure/
│       │   │   ├── providers/
│       │   │   │   ├── location-provider.interface.ts
│       │   │   │   ├── provider-registry.ts
│       │   │   │   ├── provider-capabilities.ts
│       │   │   │   ├── google/
│       │   │   │   │   ├── google-places.adapter.ts
│       │   │   │   │   ├── google-geocoding.adapter.ts
│       │   │   │   │   └── google.mapper.ts
│       │   │   │   ├── geoapify/         # phase 12
│       │   │   │   └── locationiq/       # phase 13
│       │   │   └── search-cache.service.ts
│       │   └── presentation/
│       │       ├── locations.controller.ts
│       │       └── dto/
│       │
│       ├── routing/
│       │   ├── domain/
│       │   │   └── route.entity.ts
│       │   ├── application/
│       │   │   └── route.service.ts
│       │   ├── infrastructure/
│       │   │   ├── providers/
│       │   │   │   ├── routing-provider.interface.ts
│       │   │   │   ├── google/
│       │   │   │   │   ├── google-routes.adapter.ts
│       │   │   │   │   └── google-routes.mapper.ts
│       │   │   │   └── osrm/             # phase 13
│       │   │   └── route-cache.service.ts
│       │   └── presentation/
│       │       └── routes.controller.ts
       │
│       ├── delivery/
│       │   ├── domain/
│       │   │   ├── zone.entity.ts
│       │   │   ├── pricing-rule.entity.ts
│       │   │   ├── delivery-quote.entity.ts
│       │   │   └── pricing-version.ts
│       │   ├── application/
│       │   │   ├── zone.engine.ts
│       │   │   ├── pricing.engine.ts
│       │   │   ├── quote.service.ts
│       │   │   └── geo-snapshot.service.ts
│       │   └── presentation/
│       │       ├── delivery.controller.ts
│       │       └── dto/
│       │
│       ├── merchants/
│       │   ├── application/merchant.service.ts
│       │   ├── infrastructure/merchant.repository.ts
│       │   └── presentation/merchants.controller.ts
│       │
│       ├── fulfillment/
│       │   ├── application/fulfillment.service.ts
│       │   ├── infrastructure/fulfillment.repository.ts
│       │   └── presentation/fulfillment.controller.ts
│       │
│       ├── admin/
│       │   ├── application/debug.service.ts
│       │   └── presentation/admin.controller.ts
│       │
│       └── providers-registry/
│           └── presentation/providers.controller.ts  # capability + health
│
└── test/
    ├── unit/
    ├── integration/
    ├── e2e/
    └── fixtures/
        └── providers/
            ├── google-places-search.json
            ├── google-routes.json
            ├── geoapify-search.json
            └── locationiq-search.json
```

---

## 4. Database Schema (PostgreSQL + PostGIS)

```text
merchants
  id (uuid pk)
  name
  default_country_code (char(2))         -- ISO 3166-1 alpha-2
  default_currency      (char(3))         -- ISO 4217
  distance_unit         enum('meters','kilometers')
  geographic_bias       jsonb NULL
  status                enum('active','suspended')
  created_at, updated_at

fulfillment_locations
  id (uuid pk)
  merchant_id (fk merchants)
  name
  formatted_address
  location geography(Point,4326) NOT NULL
  provider                text NULL
  provider_reference      text NULL
  is_default              bool
  status                  enum('active','inactive')
  created_at, updated_at
  INDEX gix on location (GIST)
  INDEX on (merchant_id)

delivery_zones
  id (uuid pk)
  merchant_id (fk)
  name
  zone_type              enum('distance','polygon')
  status                 enum('active','inactive')
  priority               int                -- higher wins
  area                   geography(Polygon,4326) NULL
  min_distance_meters    int NULL
  max_distance_meters    int NULL
  fulfillment_location_id (fk fulfillment_locations) NULL  -- NULL = merchant-wide zone
  notes                  text
  created_at, updated_at
  INDEX gix on area (GIST)
  INDEX on (merchant_id, priority desc)
  INDEX on (merchant_id, fulfillment_location_id)

delivery_pricing_rules
  id (uuid pk)
  merchant_id (fk)
  zone_id (fk delivery_zones) NULL        -- NULL = default fallback rule
  pricing_version (int)
  min_distance_meters (int)
  max_distance_meters (int)
  fee_minor (bigint)                      -- integer minor units
  currency (char(3))                      -- ISO 4217
  effective_from (timestamptz)
  effective_to (timestamptz) NULL
  created_at
  UNIQUE (merchant_id, pricing_version, min_distance_meters, zone_id)

merchant_pricing_current
  merchant_id (pk)
  pricing_version (int)

location_resolutions
  id (uuid pk)
  merchant_id (fk)
  provider (text)
  provider_reference (text) NULL          -- nullable: map-pin/manual locations may have no provider reference
  raw_query (text)
  formatted_address (text)
  location geography(Point,4326)
  country (text), state (text), city (text),
  locality (text), district (text), postal_code (text)
  place_type (text)
  confidence enum('high','medium','low')
  confidence_evidence jsonb NULL          -- provider-specific evidence for platform classifier
  provenance enum('provider_autocomplete','provider_geocode','provider_reverse_geocode','map_pin','manual_coordinate')
  confirmed bool default false            -- true after customer confirms/adjusts on map
  raw_provider_payload jsonb NULL         -- audit only
  resolved_at (timestamptz)
  INDEX gix on location
  INDEX on (provider, provider_reference)
  INDEX on (merchant_id, resolved_at desc)

route_calculations
  id (uuid pk)
  merchant_id (fk)
  origin_id (fk fulfillment_locations)
  origin_point geography(Point,4326)
  destination_point geography(Point,4326)
  distance_meters (int)                         -- road distance
  straight_line_distance_meters (int)           -- great-circle distance
  duration_seconds (int) NULL
  routing_provider (text)
  provider_reference (text)
  routing_profile enum('pricing','eta')         -- distinguishes cache keys
  traffic_model (text) NULL                     -- for 'eta' profile
  status enum('ok','failed')
  failure_reason (text) NULL
  calculated_at (timestamptz)
  INDEX on (origin_id, calculated_at desc)
  INDEX on (merchant_id, routing_profile, calculated_at desc)

delivery_quotes
  id (uuid pk)                           -- exposed as quoteId
  merchant_id (fk)
  fulfillment_location_id (fk)
  destination_point geography(Point,4326)
  destination_formatted_address (text)
  straight_line_distance_meters (int)
  road_distance_meters (int)
  duration_seconds (int) NULL
  zone_id (fk delivery_zones) NULL
  pricing_version (int)
  fee_minor (bigint)
  currency (char(3))
  location_provider (text)
  location_provider_reference (text)
  routing_provider (text)
  routing_provider_reference (text)
  fallback_used (bool) default false
  fallback_reason (text) NULL
  signature (text)
  expires_at (timestamptz)
  -- Immutable commercial snapshot (above) vs lifecycle metadata (below)
  status enum('active','redeemed','expired','cancelled')
  redeemed_at (timestamptz) NULL
  redeemed_by (text) NULL
  created_at (timestamptz)
  INDEX on (merchant_id, status, expires_at)
  INDEX on (status, expires_at) where status='active'

provider_call_audit
  id (bigserial pk)
  provider (text), capability (text)
  merchant_id (fk) NULL
  success (bool)
  latency_ms (int)
  error_code (text) NULL
  fallback_triggered (bool) default false
  request_id (uuid)
  created_at (timestamptz)
  INDEX on (provider, capability, created_at)

provider_usage_daily
  merchant_id (fk)
  provider (text)
  capability (text)
  day (date)
  call_count (int)
  success_count (int)
  fail_count (int)
  PRIMARY KEY (merchant_id, provider, capability, day)
```

**Order immutability** is the ecommerce platform's responsibility. This platform guarantees:
- `delivery_quotes` is append-only.
- `redeemed_at` is set once.
- `signature` is verifiable.
- `pricing_version` is preserved on the quote.

---

## 5. Provider Contracts

```ts
// ===== Location =====
interface LocationProvider {
  readonly name: string;                          // 'google' | 'geoapify' | 'locationiq'
  readonly capabilities: ProviderCapabilities;

  search(input: LocationSearchInput): Promise<LocationSearchResult>;
  resolveSelection(input: LocationSelectionInput): Promise<NormalizedLocation>;
  geocode(input: GeocodeInput): Promise<NormalizedLocation>;
  reverseGeocode(coords: Coordinates): Promise<NormalizedLocation>;
  validate?(location: NormalizedLocation): Promise<LocationValidationResult>;
}

type LocationSearchInput = {
  query: string;
  sessionToken?: string;
  bias?: ProviderBias;                            // from merchant config
  limit?: number;                                 // default 5
  language?: string;
};

type LocationSearchResult = {
  suggestions: Array<{
    providerReference: string;                    // opaque to domain
    formattedAddress: string;
    confidence: 'high' | 'medium' | 'low';        // provider hint only
    placeType?: string;
  }>;
  sessionToken?: string;
  provider: string;
};

type LocationSelectionInput = {
  providerReference: string;                      // opaque reference from search
  sessionToken?: string;                          // for session-based providers
  bias?: ProviderBias;
};

type ProviderBias = {
  rectangle?: { sw: Coordinates; ne: Coordinates };
  circle?:    { center: Coordinates; radiusMeters: number };
  countryCodes?: string[];                        // ISO 3166-1 alpha-2
};

// ===== Routing =====
interface RoutingProvider {
  readonly name: string;
  readonly capabilities: ProviderCapabilities;

  calculateRoute(req: RouteRequest): Promise<RouteResult>;
  calculateMatrix?(req: RouteMatrixRequest): Promise<RouteMatrixResult>;
}

type RouteRequest = {
  origin: Coordinates;
  destination: Coordinates;
  routingProfile?: 'pricing' | 'eta';               // 'pricing' = stable, 'eta' = traffic-aware
  departAt?: string;                                // ISO-8601; only for 'eta' profile
  alternatives?: boolean;                           // default false
};

type RouteResult = {
  distanceMeters: number;                           // road distance (always meters)
  straightLineDistanceMeters: number;               // great-circle distance
  durationSeconds?: number;                         // present for 'eta' profile
  origin: Coordinates;
  destination: Coordinates;
  provider: string;
  providerReference: string;
  status: 'ok' | 'failed';
  failureReason?: string;
  routingProfile: 'pricing' | 'eta';                // echoes request
  trafficModel?: string;                            // only for 'eta' profile
};

type ProviderCapabilities = {
  autocomplete: boolean;
  geocoding: boolean;
  reverseGeocoding: boolean;
  addressValidation: boolean;
  routing: boolean;
  routeMatrix: boolean;
};
```

---

## 6. Internal Domain Types (no provider/country/currency literals)

```ts
type ISOCurrency = string;     // 'NGN' | 'USD' | 'GBP' | 'EUR' | ...
type ISOCountry  = string;     // 'NG' | 'GH' | 'US' | 'GB' | ...

type Money = {
  amountMinor: bigint;         // integer minor units
  currency: ISOCurrency;
};

type Coordinates = { latitude: number; longitude: number };

type NormalizedLocation = {
  provider: string;
  providerReference: string;
  formattedAddress: string;
  coordinates: Coordinates;
  components: {
    country?: string;          // free-form string, no enum
    state?: string;
    city?: string;
    locality?: string;
    district?: string;
    postalCode?: string;
  };
  placeType?: string;
  confidence: 'high' | 'medium' | 'low';          // platform-classified
  confidenceEvidence?: {
    providerConfidence?: string;                  // provider-specific hint
    addressPrecision?: 'rooftop' | 'range_interpolated' | 'geometric_center' | 'approximate';
    matchType?: 'exact' | 'partial' | 'ambiguous';
  };
  provenance: 'provider_autocomplete' | 'provider_geocode' | 'provider_reverse_geocode' | 'map_pin' | 'manual_coordinate';
  confirmed: boolean;                              // true after map-pin confirmation
  raw?: unknown;                                   // never trusted; audit only
};

type DeliveryQuote = {
  id: string;
  merchantId: string;
  fulfillmentLocationId: string;
  destination: { coordinates: Coordinates; formattedAddress: string };
  straightLineDistanceMeters: number;
  roadDistanceMeters: number;
  durationSeconds?: number;
  zoneId?: string;
  pricingVersion: number;
  fee: Money;
  locationProvider: string;
  locationProviderReference: string;
  routingProvider: string;
  routingProviderReference: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  signature: string;
  expiresAt: string;
  // Immutable commercial snapshot (above) vs lifecycle metadata (below)
  status: 'active' | 'redeemed' | 'expired' | 'cancelled';
  redeemedAt?: string;
  redeemedBy?: string;
  createdAt: string;
};
```

---

## 7. API Surface (v1, REST)

All endpoints under `/v1`. All write endpoints accept `Idempotency-Key` header.

### Consumer API (ecommerce applications)

- `GET  /health`
- `POST /v1/locations/search`
- `POST /v1/locations/resolve-selection`
- `POST /v1/locations/geocode`
- `POST /v1/locations/reverse`
- `POST /v1/locations/validate`
- `POST /v1/routes/calculate`
- `POST /v1/delivery/availability`         (cheap: is the point serviceable by the configured delivery zones?)
- `POST /v1/delivery/quote`                (full quote: route + zone + fee)
- `POST /v1/delivery/quote/{quoteId}/redeem`
- `GET  /v1/providers/capabilities`        (debug)

### Admin API (merchants/operators)

- `*   /v1/admin/merchants`                 CRUD
- `*   /v1/admin/merchants/{id}/fulfillment-locations`  CRUD
- `*   /v1/admin/merchants/{id}/zones`     CRUD
- `*   /v1/admin/merchants/{id}/pricing`   CRUD
- `GET  /v1/admin/delivery/test`           (debug: search → quote preview)
- `GET  /v1/admin/quotes/{id}`             (audit chain)
- `GET  /v1/admin/usage`                   (provider usage + costs)

### Internal/Provider Diagnostics (not public consumer API)

Provider health, detailed capabilities, provider-specific metadata — exposed only to admin/debug surfaces, not consumer API.

### Example request/response

`POST /v1/delivery/quote`
`Idempotency-Key: <uuid>`
```json
{
  "fulfillmentLocationId": "...",
  "destination": { "latitude": 4.8, "longitude": 7.0 },
  "destinationFormattedAddress": "..."
}
```
```json
{
  "quoteId": "...",
  "merchantId": "...",
  "straightLineDistanceMeters": 7200,
  "roadDistanceMeters": 8400,
  "durationSeconds": 1200,
  "zone": { "id": "...", "name": "Zone 2" },
  "fee": { "amountMinor": 200000, "currency": "USD" },
  "expiresAt": "2025-...",
  "signature": "...",
  "providers": {
    "location": "google",
    "routing":  "google",
    "fallbackUsed": false
  }
}
```
> **Note:** The example uses `USD` for clarity. The API contract is currency-generic — the actual currency is determined by the merchant configuration and returned in the quote response. No currency is hard-coded in the domain.
- `merchantId` is inferred from the authenticated API credential; if supplied in body, server verifies it matches the authenticated scope.

---

## 8. Google Integration Strategy

- **Autocomplete (Places API – New):** session token created on first eligible keystroke, reused for the session, ended by a `resolveSelection` call on the selected place. Server enforces a single billable details call per selection.
  - Session lifecycle:
    ```text
    User begins location search
          ↓
    Create Google session token
          ↓
    Debounced autocomplete requests (reuse same token)
          ↓
    User selects a suggestion
          ↓
    Resolve selected place (single billable call)
          ↓
    Session terminates
          ↓
    Discard token
    ```
  - Abandoned sessions:
    ```text
    Session becomes idle
          ↓
    Expire/discard session token (configurable timeout)
          ↓
    Do not reuse across independent searches
    ```
  - Treat Google's free usage allowance as a current pricing allowance, not a permanent guarantee.
  - Provider usage monitoring with configurable budget/alert thresholds.

- **Geocoding (server-only):** `LocationProvider.geocode` — used for fulfillment location seeding and rare explicit geocodes.

- **Address validation (server-only):** Google Address Validation API (capability-gated; degrade gracefully).

- **Routing (server-only):** Routes API v2.
  - `routingProfile=pricing` → `routingPreference=TRAFFIC_UNAWARE` (stable road distance for delivery pricing).
  - `routingProfile=eta` → `routingPreference=TRAFFIC_AWARE` only when current ETA is required.
  - Polyline encoding = `GEO_JSON_LINESTRING` (we ignore geometry but accept response).

- **Keys:**
  - `GOOGLE_SERVER_KEY` — IP-restricted by egress, no referrer.
  - `GOOGLE_BROWSER_KEY` — HTTP-referrer restricted, restricted APIs. (Only if a customer-facing Google map embed is later configured; v1 uses Leaflet.)

- **Bias:** providers receive `geographic_bias` and `countryCodes` from merchant config — never hard-coded.

- **No country/state/city literals in adapter code.**

- **Tests proving:**
  - Multiple autocomplete requests within one session reuse the same session token
  - A selected suggestion results in exactly one location resolution operation where appropriate
  - Abandoned sessions expire
  - Session tokens are never reused across independent searches
  - Provider usage is tracked per merchant
  - Google pricing adapter sends `routingPreference=TRAFFIC_UNAWARE`

---

## 9. Autocomplete Cost Controls

| Control | Default | Source |
|---|---|---|
| `AUTOCOMPLETE_MIN_QUERY_LENGTH` | 3 | env |
| `AUTOCOMPLETE_DEBOUNCE_MS` | 250 | env |
| `AUTOCOMPLETE_MAX_RESULTS` | 5 | env |
| `AUTOCOMPLETE_SESSION_IDLE_TIMEOUT_MS` | 120_000 | env |
| Server-side search cache | TTL 60s, key `merchantId+query+biasHash` | code |
| In-flight dedup | SETNX 10s | code |
| Geographic bias | from merchant config | data |
| Result count | capped to 5 | code |
| Details call | only on user selection | code |

---

## 10. Routing Strategy

```text
RouteService.calculateRoute(origin, destination, merchantId, routingProfile):
  key = sha256(merchantId | routingProvider | routingProfile | round5(origin) | round5(dest) | routingOptionsHash)
  cached = redis.get(key)
  if cached: return cached (record cache hit metric)
  if dedup.setNX(key, "PENDING", 10s): compute
    res = routingProvider.calculateRoute({origin, destination, routingProfile})
    persist route_calculations row
    redis.set(key, res, EX = ROUTE_CACHE_TTL)
  else: await pubsub.awaitResult(key); return result
```

- Canonical distance unit = **meters**. Coordinate rounding = **5 decimals** (~1.1m).
- Route cache key includes: `merchantId`, `routingProvider`, `routingProfile`, rounded origin/dest, routing-options hash. **Excludes `pricing_version`**.
- Default `ROUTE_CACHE_TTL = 24h` for `pricing` profile; shorter for `eta` profile (e.g., 15min); per-merchant override possible.
- `route_calculations` is the **durable** audit log; Redis is the **accelerator**.
- Failure fallback order (v1):
  ```
  Primary routing provider
        ↓
  valid cached route
        ↓
  configured secondary routing provider
        ↓
  retry (3x with exponential backoff + jitter)
        ↓
  ROUTING_FAILED / quote unavailable
  ```
- **Straight-line distance is NEVER used for customer-facing delivery pricing in v1.** It is retained only for diagnostics, coarse analysis, and anomaly detection. No merchant/admin configuration for straight-line pricing exists in v1.

### Pricing vs ETA Routing

- **Pricing distance:** `routingProfile=pricing` → Google `routingPreference=TRAFFIC_UNAWARE` (stable road distance). Fee depends on stable road distance.
- **ETA:** `routingProfile=eta` → Google `routingPreference=TRAFFIC_AWARE` when current ETA is required.
- Do not cache a traffic-dependent ETA for 24 hours and present it as current.
- **Test:** Google pricing adapter sends `routingPreference=TRAFFIC_UNAWARE`.

---

## 11. Zone Engine

The system supports multiple fulfillment locations. Distance-based zones must explicitly define what their distance is measured from.

```text
ZoneEngine.resolve(merchantId, fulfillmentLocationId, destinationPoint, roadDistanceMeters):
  1. polygon zones (priority desc):
     candidates = SELECT * FROM delivery_zones
                  WHERE merchant_id = ? AND status='active' AND zone_type='polygon'
                    AND ST_Contains(area, destinationPoint)
     if candidates non-empty → return highest priority
  2. distance zones associated with fulfillment location:
     SELECT * FROM delivery_zones
     WHERE merchant_id = ? AND status='active' AND zone_type='distance'
       AND fulfillment_location_id = ?
     ORDER BY priority DESC
     pick zone where roadDistanceMeters BETWEEN min_distance_meters AND max_distance_meters
  3. merchant-wide distance zones (fallback, no fulfillment_location_id):
     same query without fulfillment_location_id filter
  4. fallback rule: pricing rule with zone_id IS NULL
  5. none matched → UNAVAILABLE
```

Architecture:
```
merchant
    ↓
fulfillment location
    ↓
destination
    ↓
route distance (roadDistanceMeters)
    ↓
zone (fulfillment-specific → merchant-wide → fallback)
    ↓
price
```

`PricingEngine.price(merchantId, zone, roadDistanceMeters, pricingVersion)`:
- Pick rule matching `(pricing_version, zone_id, [min,max])` for the merchant.
- If none, fallback rule (zone_id IS NULL).
- Returns `Money { amountMinor, currency }`.
- Engine never formats; never assumes currency.

---

## 12. Error Taxonomy

| Code | HTTP | User-facing message |
|---|---|---|
| `PROVIDER_UNAVAILABLE` | 503 | Location service temporarily unavailable. |
| `PROVIDER_QUOTA_EXCEEDED` | 503 | (same) |
| `NO_RESULTS` | 404 | We couldn't find that location. |
| `AMBIGUOUS_LOCATION` | 409 | Please confirm your location on the map. |
| `INVALID_COORDINATES` | 422 | Invalid location provided. |
| `ROUTING_FAILED` | 503 | We couldn't calculate delivery right now. |
| `OUTSIDE_SERVICE_AREA` | 422 | We currently don't deliver to this location. |
| `QUOTE_EXPIRED` | 410 | Your delivery quote has expired. |
| `QUOTE_ALREADY_REDEEMED` | 409 | This quote has already been used. |
| `QUOTE_SIGNATURE_INVALID` | 400 | (internal only) |
| `RATE_LIMITED` | 429 | Too many requests. |
| `UNAUTHORIZED` | 401 | (auth-specific) |

UI state machine:

```text
IDLE → SEARCHING → RESULTS_FOUND → LOCATION_SELECTED → VALIDATING
       ↘ SEARCH_FAILED
VALIDATING → LOCATION_CONFIRMED → CALCULATING_ROUTE
           ↘ VALIDATION_FAILED → AMBIGUOUS_LOCATION
CALCULATING_ROUTE → ZONE_RESOLVED → PRICE_CALCULATED → READY_FOR_CHECKOUT
                  ↘ ROUTING_FAILED → retry → PROVIDER_UNAVAILABLE/QUOTA → retry CTA
                  ↘ OUTSIDE_SERVICE_AREA → user message
```

---

## 13. Security

- API key (header `X-Delivery-Api-Key`), argon2-hashed at rest, per-merchant scopes.
- HMAC-SHA256 quote signature with per-merchant secret, verified on redeem.
- Quotes single-use; redemption sets `redeemed_at`.
- Redis token bucket per API key (defaults: 60 rpm search, 30 rpm quote).
- `Idempotency-Key` header on all writes, 24h replay window. **Never in request body.**
  - Key format: UUID v4 or merchant-scoped string.
  - Uniqueness scope: per API key.
  - Replay window: 24 hours.
  - Same key + same payload → return cached response.
  - Same key + different payload → 409 Conflict.
- Zod validation at controller + provider boundaries.
- No user-supplied URLs in outbound HTTP.
- CORS allowlist of merchant origins.
- Provider call audit; never log raw payloads (PII risk).
- Renovate + npm audit in CI.

## 13.1 Merchant Service Area — Removed from v1

The `merchant.service_area` column is **removed from v1**. Delivery zones are the **sole authoritative serviceability mechanism**.

- No `service_area` pre-filter exists in v1.
- Serviceability is determined exclusively by the zone engine (polygon zones + fulfillment-location-aware distance zones + fallback).
- This eliminates ambiguous precedence and unnecessary complexity.
- If a future need for a coarse optimization emerges, it can be added then with unambiguous semantics.

---

## 13.2 Quote Redemption — Atomic First-Wins

Quote redemption must rely on database-level atomicity, not just application-level locking.

```sql
UPDATE delivery_quotes
SET status = 'redeemed',
    redeemed_at = NOW()
WHERE id = ?
  AND status = 'active'
  AND expires_at > NOW()
RETURNING *;
```

Only one concurrent request can successfully redeem an active quote.

Behavior matrix:
| Scenario | Result |
|---|---|
| Simultaneous redemption | First wins; second gets 0 rows affected → 409 |
| Expired quote | 0 rows → 410 QUOTE_EXPIRED |
| Already redeemed | 0 rows → 409 QUOTE_ALREADY_REDEEMED |
| Repeated identical redemption (idempotent) | Idempotency-Key handles replay; returns original response |
| Conflicting redemption request | Treated as separate request; first wins |

---

## 14. Caching

| What | Key | TTL | Invalidation |
|---|---|---|---|
| Autocomplete search | `merchantId + query + biasHash` | 60s | n/a |
| In-flight dedup | same | 10s | on completion |
| Route result (pricing) | `merchantId + routingProvider + routingProfile=pricing + round5(origin) + round5(dest) + routingOptionsHash` | 24h | pub/sub on admin change |
| Route result (eta) | `merchantId + routingProvider + routingProfile=eta + round5(origin) + round5(dest) + departAt + routingOptionsHash` | 15m | n/a |
| Fulfillment cache | `merchantId` | 5m | admin update event |
| Active zone set | `merchantId` | 5m | admin update event |
| Token bucket | `api_key_id` | rolling | n/a |
| Idempotency | `api_key + idempotency_key` | 24h | n/a |

---

## 15. Observability

- **Logs (Pino):** structured JSON, `request_id`, `merchant_id`, `provider`, `capability`, `latency_ms`, `outcome`. No PII / raw provider payloads.
- **Metrics (OTel → Prometheus):**
  - `provider.calls.count{provider,capability,outcome}`
  - `provider.calls.latency` (histogram)
  - `provider.fallback.count{provider,capability,reason}`
  - `quote.created.count{merchant_id,zone_id}`
  - `quote.redeemed.count{merchant_id}`
  - `quote.expired.count{merchant_id}`
  - `cache.hit_ratio{cache_name}`
  - `http.request.duration` per route
  - **Location funnel:**
    - `location_search_started`
    - `location_search_completed`
    - `location_selection`
    - `location_confirmation`
    - `location_rejection`
    - `location_manual_pin`
    - `location_ambiguous`
  - **Routing:**
    - `route_requested`
    - `route_success`
    - `route_failure`
    - `route_cache_hit`
    - `route_fallback`
    - `route_anomaly`
  - **Delivery:**
    - `delivery_quote_requested`
    - `delivery_quote_created`
    - `delivery_quote_failed`
    - `delivery_quote_expired`
    - `delivery_quote_redeemed`
    - `delivery_outside_service_area`
- **Audit rows (DB):** `provider_call_audit`, `route_calculations`, `delivery_quotes` (with `signature`).
- **Admin debug tool:** `GET /v1/admin/delivery/test` — full audit chain.
- **Dispute endpoint:** `GET /v1/admin/quotes/{id}` — canonical view.

---

## 16. Testing

| Layer | Tooling | Target |
|---|---|---|
| Unit (domain) | Vitest | ZoneEngine, PricingEngine, HMAC, confidence classifier |
| Unit (adapters) | Vitest + nock | Each provider against recorded fixtures |
| Integration (HTTP) | Supertest | All `/v1/*` endpoints, idempotency, rate limit, auth |
| Integration (DB) | Testcontainers (Postgres+PostGIS) | Spatial queries, polygon containment, indexes |
| Integration (cache) | Testcontainers (Redis) | Dedup, in-flight, rate limit |
| E2E (provider) | recorded fixtures + live (when keys provided) | Google Places + Routes flow |
| Contract | OpenAPI schema validation | 100% of endpoints |
| Failure | fault injection: timeout, 5xx, quota | all failure paths |
| Provider switching | same scenario against mocked Google / Geoapify / LocationIQ / OSRM | identical normalized output |
| Performance | k6 smoke | see §16.1 below |
| Security | OWASP ASVS L2, npm audit | CI gates |

## 16.1 Performance Acceptance Criteria

Separate internal performance from external-provider latency.

| Path | Target |
|---|---|
| Cached/internal quote (warm cache, no external calls) | p95 < 300ms |
| External routing quote (cold cache, requires routing provider) | p95 < 2s |
| Autocomplete search | p95 < 1.5s |
| Location resolution | p95 < 1s |
| Zone resolution + pricing | p95 < 50ms (pure internal) |

The important requirement is to distinguish:
```
our latency
```
from:
```
provider latency
```

Exact thresholds can be adjusted after benchmarking.

---

## 17. Implementation Phases (incremental, verifiable)

| # | Deliverable | Verification |
|---|---|---|
| 0 | Foundations: new git repo, NestJS skeleton, docker-compose, Drizzle, Zod config, Pino, OpenAPI, CI | `docker compose up -d` boots; `npm run start:dev` runs; `GET /health` 200; `PLAN.md` and `README.md` committed |
| 1 | Domain & contracts: `Money`, `Coordinates`, `NormalizedLocation`, `RouteResult`, `DeliveryQuote`; HMAC; error taxonomy; zero country/currency literals in domain | unit tests; grep proves cleanliness |
| 2 | Provider abstractions: `LocationProvider`, `RoutingProvider`; `ProviderRegistry`; capabilities; mock adapters | adapter contract tests |
| 3 | Persistence: Drizzle migrations for all tables incl. merchant columns | spatial + currency checks |
| 4 | Locations API + Google adapter; session tokens; merchant-driven bias; `resolveSelection` abstraction | recorded-fixture integration tests; session lifecycle tests |
| 5 | Routing service + Google Routes adapter; `routingProfile=pricing` and `routingProfile=eta`; cache + dedup | integration tests; pricing vs ETA cache separation tests |
| 6 | Zone & pricing engine + Quote service; fulfillment-location-aware zones | unit + integration |
| 7 | Quote API: create + redeem with HMAC + idempotency; atomic DB redemption | full E2E; concurrency tests |
| 8 | Admin API: fulfillment/zone/pricing/merchant CRUD; debug endpoint | integration |
| 9 | Observability: OTel, dashboards, audit writes; location/routing/delivery funnel metrics | manual review; metrics coverage test |
| 10 | Hardening: rate limit, error mapper, published OpenAPI, Docker image | all gates green |
| 11 | Fixtures: Nigeria/Rivers seed; admin smoke | smoke green |
| 12 | Second provider: Geoapify (location) | switch test |
| 13 | Third provider: LocationIQ (location) + optional OSRM (routing) | switch test |
| 14 | SDK: `delivery-client` TS SDK + Leaflet embed snippet | sample-app smoke |
| 15 | Organization rollup (future): optional `organization → merchants` grouping; NOT merchant isolation (that exists from v1) | migration + tests |

### Phase 0 — Foundations (concrete file list)

1. `git init` (new local repo, no remote)
2. `PLAN.md` (this file) committed
3. `README.md` — short orientation
4. `package.json` — NestJS, Drizzle, Zod, Pino, OpenTelemetry, Vitest, Supertest, nock, testcontainers, dotenv
5. `tsconfig.json` + `nest-cli.json`
6. `docker-compose.yml` — `postgres:16-postgis`, `redis:7`
7. `.env.example` — all env keys documented
8. `.gitignore` + `.editorconfig` + `.eslintrc.cjs` + `.prettierrc`
9. `openapi.yaml` — initial API skeleton (consumer + admin surfaces)
10. `src/main.ts` + `src/app.module.ts` + `src/modules/health/health.controller.ts`
11. `src/infrastructure/config/config.module.ts` (Zod-validated env)
12. `src/infrastructure/logger/logger.module.ts` (Pino)
13. `src/infrastructure/observability/otel.module.ts` (no-op if disabled)
14. `infra/db/migrations/` folder + initial Drizzle config
15. `.github/workflows/ci.yml` — lint, typecheck, test, docker compose smoke
16. Initial commit

**Phase 0 exit criteria:** `docker compose up -d` succeeds, `npm run start:dev` boots NestJS on `:3000`, `GET /health` returns `200 { status: "ok" }`, Swagger renders at `/docs`, and `git log --oneline` shows the initial commit.

---

## 17.1 Map-Pin Confirmation Flow (First-Class)

The system must not assume `autocomplete selection = exact delivery location`.

Customer flow:
```text
Type address
     ↓
Autocomplete
     ↓
Select result
     ↓
Show map (Leaflet + OSM tiles)
     ↓
Customer confirms/moves pin
     ↓
Final coordinates (provenance: 'map_pin', confirmed: true)
     ↓
Route calculation
     ↓
Zone resolution
     ↓
Delivery price
```

The final location records:
- `provenance`: `'provider_autocomplete' | 'provider_geocode' | 'provider_reverse_geocode' | 'map_pin' | 'manual_coordinate'`
- `confirmed`: `boolean` — true after map-pin confirmation

This is not merely a "fallback for low confidence" — it is a first-class capability.

---

## 17.2 Normalized Location Confidence Classifier

Do not assume Google, Geoapify, and LocationIQ provide directly comparable confidence values.

```
Provider response
      ↓
Provider mapper (normalizes to evidence)
      ↓
Normalized evidence
      ↓
Platform confidence classifier
      ↓
high / medium / low
```

Evidence captured in `confidenceEvidence`:
- `providerConfidence` — provider-specific hint
- `addressPrecision` — `'rooftop' | 'range_interpolated' | 'geometric_center' | 'approximate'`
- `matchType` — `'exact' | 'partial' | 'ambiguous'`

The domain operates on platform-classified confidence; provider-specific semantics stay in adapters.

**Phase 0 exit criteria:** `docker compose up -d` succeeds, `npm run start:dev` boots NestJS on `:3000`, `GET /health` returns `200 { status: "ok" }`, Swagger renders at `/docs`, and `git log --oneline` shows the initial commit.

---

## 18. Acceptance Criteria (v1)

1. `grep -R "Nigeria\|Rivers\|Port Harcourt" src/` returns zero hits.
2. `grep -R "NGN\|USD\|EUR\|GBP" src/modules/*/domain` returns zero hits.
3. All provider interactions go through `LocationProvider` / `RoutingProvider`.
4. Switching `LOCATION_PROVIDER=geoapify` and `ROUTING_PROVIDER=google` requires zero changes outside `infra/config/`.
5. Delivery quotes survive zone/fee changes; historical quotes immutable.
6. Quote redemption is HMAC-verified, single-use, idempotent, **atomic at DB level**.
7. All failure paths return the documented `error_code`; raw provider errors never leak.
8. OpenAPI is published and matches every response.
9. Admin debug endpoint can produce a full audit chain for any quote.
10. **Autocomplete session lifecycle:** multiple requests reuse token; selection triggers exactly one resolution; abandoned sessions expire; tokens never reused across searches; provider usage tracked.
11. **Route cache key** excludes `pricing_version`; includes `routingProvider`, `routingProfile`, `routingOptionsHash`.
12. **Pricing uses `routingProfile=pricing`** with Google `routingPreference=TRAFFIC_UNAWARE`; `routingProfile=eta` with `TRAFFIC_AWARE` only for ETA.
13. **Straight-line distance** is NEVER used for customer-facing delivery pricing in v1 — diagnostics/anomaly detection only. No merchant/admin config for straight-line pricing.
14. **Zone resolution** uses fulfillment-location-aware distance zones; merchant-wide zones are fallback.
15. **Quote commercial snapshot immutable**; only lifecycle metadata (`status`, `redeemed_at`, `redeemed_by`) transitions.
16. **Idempotency-Key** header only; never in request body; same key + different payload → 409. `merchantId` inferred from credential; if supplied, server verifies match.
17. **Location resolution endpoint** is `POST /v1/locations/resolve-selection` (provider-neutral).
18. **Map-pin confirmation** is first-class; records provenance + confirmed flag.
19. **Location confidence** is platform-classified from normalized evidence; provider hints stay in adapters.
20. **Both distances retained:** `straightLineDistanceMeters` and `roadDistanceMeters` in quotes and route calculations.
21. **Consumer/Admin/Internal API separation** documented and enforced.
22. **Delivery funnel metrics** emitted (location, routing, delivery).
23. **Performance targets** distinguish internal vs provider latency.
24. **Merchant = tenant from v1**; API credentials scope to merchant; every merchant-owned resource access enforces scope from v1; no `tenant_id` or org tables.

---

## 19. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Provider coverage/quality for informal addresses | Map-pin confirmation; MEDIUM confidence → manual pin |
| Cost blowout (autocomplete) | Session tokens, debounce, min length, server cache, daily alerts |
| PostGIS polygon perf | GIST index, simplify polygons, materialized candidate set |
| Provider capability drift | Versioned adapters + capability matrix + health checks |
| Over-engineering (multi-tenant) | None in v1 — merchant = tenant boundary enforced from start |
| Route/Cache mix | Cache key includes routingProvider; pricing_version change never invalidates routes |
| Straight-line pricing scope creep | Never used for customer-facing delivery pricing in v1; diagnostics only |
| Ecommerce misuse of quoteId | Idempotent redeem; first-wins canonical response |
| Cache staleness | Pub/sub invalidation + short TTL fallback |
| Map key abuse | Referrer restrictions, restricted APIs, server-side keys |
| Scope creep into ecommerce | Hard rule: no products/carts/orders in this repo |

---

## 20. Assumptions

- ISO 4217 currency codes; ISO 3166-1 alpha-2 country codes; ISO 8601 timestamps.
- Internal canonical distance unit = meters.
- Coordinate precision = 5 decimal places for cache keys (~1.1m).
- WGS-84 (SRID 4326) for all PostGIS columns.
- Quote TTL = 15 minutes (configurable per merchant).
- Idempotency replay window = 24 hours.
- Route cache TTL = 24 hours (configurable per merchant).
- Drizzle migrations are the source of schema truth.
- Live Google API keys are **not** required for v1; fixtures-first, swap via config.
- The repo is initialized locally; the existing `capitalvalueservices-website` remote is unrelated and is not touched.

---

## 21. Open Items / Future Work

- Live Google keys: not required for v1; will be a config swap when provided.
- Polygon editor UX: deferred to phase 8 polish; polygon zones already supported by the engine.
- Sample ecommerce consumer: not in scope; SDK (phase 14) demonstrates usage.
- Webhooks (`delivery.quote.created`, `delivery.provider.failed`, etc.): architecture leaves room; not implemented in v1.
- Rate matrix: capability declared in provider contract; not used in v1.
- **Organization rollup:** If future need for `organization → merchants` emerges, add then. Current model: `merchant = tenant` (enforced from v1, not a future phase).
- **Traffic-sensitive pricing:** If merchant demand emerges, add as opt-in pricing rule attribute.
- **Straight-line pricing fallback:** Not in v1. Retained for diagnostics/anomaly detection only; no merchant/admin UI exists.

---

## 22. Glossary

- **DeliveryQuote** — first-class, HMAC-signed, time-bound, single-use record of a delivery price. The ecommerce platform redeems a quote to obtain the canonical fee for an order. **Commercial snapshot immutable; only lifecycle metadata transitions.**
- **Pricing Version** — monotonic integer per merchant. A new version is started when rules change; historical quotes preserve the version they were priced against.
- **Location Confidence** — `high` (exact match, can auto-proceed), `medium` (neighbourhood found, must confirm on map), `low` (ambiguous, must re-search or manually pick). **Platform-classified from normalized evidence; not provider-dependent.**
- **Driving Distance** — road-network distance returned by the routing provider. Always meters internally. Called `roadDistanceMeters` in quotes.
- **Straight-line Distance** — great-circle distance computed from coordinates. **Diagnostics and anomaly detection only in v1 — never used for customer-facing delivery pricing.** Called `straightLineDistanceMeters` in quotes and route calculations.
- **Zone** — either a `distance` zone (min/max meters) or a `polygon` zone (PostGIS polygon). Polygon zones have higher priority when both apply. Distance zones can be associated with a fulfillment location.
- **Provider Bias** — provider-shaped hint (rectangle, circle, country codes) used to improve result relevance. Comes from merchant configuration, not from code.
- **Routing Profile** — `pricing` (stable road distance for fee calculation) or `eta` (traffic-aware duration for display).
- **Map-Pin Confirmation** — customer confirms/adjusts delivery location on map; records provenance=`map_pin`, confirmed=`true`.
- **Location Provenance** — one of: `provider_autocomplete`, `provider_geocode`, `provider_reverse_geocode`, `map_pin`, `manual_coordinate`.
- **Route Cache Key** — `merchantId + routingProvider + routingProfile + round5(origin) + round5(dest) + routingOptionsHash` (excludes pricing_version). For ETA: includes departAt semantics.

---

## A. Final Locked Decisions

1. Straight-line distance: **NEVER used for customer-facing delivery pricing in v1.** Diagnostics, coarse analysis, and anomaly detection only.
2. Pricing routing: `routingProfile=pricing` → Google `routingPreference=TRAFFIC_UNAWARE`. Stable road distance only.
3. ETA routing: `routingProfile=eta` → Google `routingPreference=TRAFFIC_AWARE`. Only for current ETA.
4. Route cache key: `merchantId + routingProvider + routingProfile + round5(origin) + round5(dest) + routingOptionsHash`. Excludes `pricing_version`.
5. Merchant = tenant: Enforced from v1. API credential scopes to merchant. No `tenant_id` or organization tables.
6. Service area: Removed from v1. Delivery zones are sole authoritative serviceability mechanism.
7. Idempotency: `Idempotency-Key` header only. Never in request body.
8. Location resolution: `POST /v1/locations/resolve-selection` (provider-neutral, opaque provider reference).
9. Quote redemption: Atomic DB `UPDATE ... WHERE status='active' RETURNING *`.
10. Quote immutability: Commercial snapshot immutable; only lifecycle metadata (`status`, `redeemed_at`, `redeemed_by`) transitions.
11. Freshness fallback order: Primary provider → cached route → secondary provider → retries → `ROUTING_FAILED` / quote unavailable. No straight-line pricing.
12. Zone resolution: Fulfillment-location-aware; merchant-wide as fallback.
13. Map-pin confirmation: First-class; records provenance + confirmed flag.
14. Location confidence: Platform classifier from normalized evidence.
15. Both distances retained: `straightLineDistanceMeters` + `roadDistanceMeters`.
16. API separation: Consumer / Admin / Internal — documented and enforced.
17. Multi-tenant: No scope creep. Schema supports it; v1 treats `merchant = tenant`.
18. Currency/geography: Non-negotiable global neutrality.
19. Session lifecycle: Explicit create → reuse → resolve → discard; abandoned sessions expire.
20. Map-pin: Not a fallback — first-class flow.

---

## B. Remaining Assumptions

- ISO 4217 currency codes; ISO 3166-1 alpha-2 country codes; ISO 8601 timestamps.
- Internal canonical distance unit = meters.
- Coordinate precision = 5 decimal places for cache keys (~1.1m).
- WGS-84 (SRID 4326) for all PostGIS columns.
- Quote TTL = 15 minutes (configurable per merchant).
- Idempotency replay window = 24 hours.
- Route cache TTL = 24 hours (`pricing`), 15 minutes (`eta`); per-merchant override possible.
- Drizzle migrations are the source of schema truth.
- Live Google API keys are **not** required for v1; fixtures-first, swap via config.
- The repo is initialized locally; the existing `capitalvalueservices-website` remote is unrelated and is not touched.

---

## C. Remaining Future Work

- Live Google keys: config swap when provided.
- Polygon editor UX: deferred to phase 8 polish.
- Sample ecommerce consumer: not in scope; SDK (phase 14) demonstrates usage.
- Webhooks (`delivery.quote.created`, `delivery.provider.failed`, etc.): architecture leaves room; not implemented in v1.
- Rate matrix: capability declared in provider contract; not used in v1.
- **Organization rollup:** Only if future need for `organization → merchants` emerges. Not a Phase 15; merchant=tenant already enforced from v1.
- **Traffic-sensitive pricing:** If merchant demand emerges, add as opt-in pricing rule attribute.
- **Straight-line pricing:** Never in v1. Diagnostics only. No UI, no merchant config.

---

## D. Updated Implementation Phases

| Phase | Deliverable | Notes |
|---|---|---|
| 0 | Foundations | `openapi.yaml` includes consumer + admin surfaces |
| 1 | Domain contracts | `LocationSelectionInput`, `RoutingProfile`, provenance, both distances, `confidenceEvidence` |
| 2 | Provider abstractions | `resolveSelection` (not `getDetails`); `routingProfile` in `RouteRequest`; `RoutingProvider` contract |
| 3 | Persistence | `delivery_zones.fulfillment_location_id`, `delivery_quotes` both distances, `route_calculations` both distances + `routing_profile`; **no `service_area`** column |
| 4 | Locations API + Google adapter | Full session lifecycle; `resolveSelection`; usage tracking; `TRAFFIC_UNAWARE` test |
| 5 | Routing service | `routingProfile=pricing`/`eta`; separate cache keys with `routingProvider`; `TRAFFIC_UNAWARE` for pricing |
| 6 | Zone & pricing engine | Fulfillment-location-aware distance zones; merchant-wide fallback |
| 7 | Quote API | Atomic DB redemption; HMAC; idempotency header only; merchant scope from credential |
| 8 | Admin API | Fulfillment/zone/pricing/merchant CRUD; debug endpoint |
| 9 | Observability | Funnel metrics (location/routing/delivery); audit writes |
| 10 | Hardening | Rate limit; error mapper; published OpenAPI; Docker image |
| 11 | Fixtures | Nigeria/Rivers seed; admin smoke |
| 12 | Geoapify (location) | Switch test |
| 13 | LocationIQ + OSRM (optional) | Switch test |
| 14 | SDK | `delivery-client` TS SDK + Leaflet embed snippet |
| 15 | Future org rollup (optional) | Only if `organization → merchants` needed later. **Not basic merchant isolation** (enforced from v1). |

---

## E. Final Architecture Consistency Checklist

Verify the following in the implementation codebase before declaring implementation complete:

| Check | Status |
|---|---|
| No `getDetails` method in any `LocationProvider` implementation | ☐ |
| All routing calls use `routingProfile`, never hardcoded `TRAFFIC_AWARE` | ☐ |
| Google pricing adapter sends `routingPreference=TRAFFIC_UNAWARE` | ☐ |
| Google ETA adapter sends `routingPreference=TRAFFIC_AWARE` | ☐ |
| Route cache key includes `routingProvider` (no stale cross-provider cache hits) | ☐ |
| Route cache key excludes `pricing_version` (pricing changes don't invalidate routes) | ☐ |
| `straightLineDistanceMeters` never used for fee calculation | ☐ |
| No `service_area` column in `merchants` table or service_area logic | ☐ |
| No `tenant_id` or `organization` tables in schema | ☐ |
| API credential scope enforces `merchantId` on all merchant-owned resources | ☐ |
| `Idempotency-Key` accepted only as HTTP header, never in request body | ☐ |
| Quote redemption uses atomic DB `UPDATE ... WHERE status='active' RETURNING *` | ☐ |
| `merchantId` in consumer request bodies is verified against credential scope, not trusted | ☐ |
| All maps-ui redirects use `resolve-selection` endpoint, never `/locations/{providerRef}` | ☐ |
| Confidence classifier operates on platform evidence, not provider-specific values | ☐ |
| Provider usage tracking includes per-merchant metrics | ☐ |
| No country/currency literals in `src/modules/*/domain` | ☐ |
| All provider concepts (Google Place Details, etc.) confined to adapter/mapper | ☐ |

---

## F. Final Implementation-Readiness Verdict

**The plan is safe to hand to the implementation agent.**

All eight final corrections have been applied:
- ✅ Straight-line pricing: locked as NEVER for customer-facing delivery in v1
- ✅ TRAFFIC_UNAWARE: locked for pricing routing; TRAFFIC_AWARE only for ETA
- ✅ Merchant = tenant: enforced from v1; Phase 15 removed
- ✅ Idempotency-Key: header-only; no body duplicates; merchant scope verification
- ✅ Service_area: removed from v1; delivery zones are sole authoritative serviceability
- ✅ Route cache key: includes `routingProvider`, excludes `pricing_version`
- ✅ Provider-neutral naming: `resolveSelection`, `resolve-selection.use-case.ts`
- ✅ Full consistency: all sections updated; no contradictions remain

The architecture is:
- Genuinely provider-agnostic (no leakage)
- Ecommerce-agnostic (API separation)
- Globally reusable (currency/geography neutrality locked)
- Production-grade (atomic redemption, explicit fallback order, session lifecycle)
- V1-scoped (no dead features, no half-implemented features)

Do not expand scope further. Begin implementation with Phase 0.

---

---

## 23. End of Plan

This document is the source of truth for v1 implementation. Any deviation during implementation must update this file in the same commit.
