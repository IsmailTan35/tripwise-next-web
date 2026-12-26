# tripwise-next-web

The web client of TripWise: bus trip search, seat selection, reservation and (mock) payment, my tickets, an AI travel assistant and company administration.

Every screen is wired to the real API: login and registration, trip search, seat map, reservation (seat hold, passenger details, payment), my tickets (list, detail, cancellation with the refund amount shown first), assistant chat and administration (trip management, occupancy report, reservation, bus and route lists). Payment is mocked: the API is not connected to a real payment provider, and the screen lists test cards. Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4.

**Interface language.** The user interface is in Turkish. This is a product decision: TripWise targets Turkish users, so labels, messages, validation errors and sample data are Turkish, and dates, times and prices are formatted for `tr-TR` in the Europe/Istanbul time zone. Code, comments and this documentation are in English. UI strings quoted below are given in Turkish with an English gloss in parentheses.

## Screens

| | |
|---|---|
| Trip search results ![Trip search results](docs/screenshots/search-results.jpg) | Seat map ![Seat map](docs/screenshots/seat-map.jpg) |
| Payment (mock payment notice, test cards, countdown) ![Payment](docs/screenshots/payment.jpg) | Ticket (PNR and ticket numbers) ![Ticket](docs/screenshots/ticket.jpg) |
| Assistant chat (tool call visible) ![Assistant chat](docs/screenshots/assistant-chat.jpg) | Occupancy report ![Occupancy report](docs/screenshots/occupancy-report.jpg) |
| Assistant confirmation card (draft, time left, "Onayla") ![Confirmation card](docs/screenshots/assistant-draft-card.jpg) | |

## Flows

### Reservation and payment

1. On the seat map, "Rezervasyona devam et" (Continue to reservation) calls `POST /api/reservations`; the API holds the seats for 10 minutes and returns a draft. If a seat was taken in the meantime (409), the map is refreshed and the page says which seat is gone.
2. The `/checkout/{id}` page derives the step **from the reservation's state in the API** (Draft: passenger details, PendingPayment: payment, Confirmed: ticket, Expired/Cancelled: hold expired). The user stays on the right step even after a page reload. The countdown is computed from the `expiresAt` field; when it runs out the page offers a way back to search.
3. Payment requires an `Idempotency-Key` header. The key's lifecycle lives in a single file: `components/booking/payment-attempt.ts`. The key is generated once per **payment attempt** (reservation + card body); on a double click, a network error, a 503 and a 409 "payment in progress" response the **same key** is sent again, so the money is not taken twice. A definitive response (402 decline, 422) or a change to the card details starts a new attempt, that is, a new key. The screen shows the first eight characters of the key and which submission this is.
4. 402 (declined), 503 (the provider did not respond) and 409 (payment in progress) are each shown with their own notice.

### Assistant

A typical question looks like "Yarın akşam İzmir'den Ankara'ya 500 TL altı, cam kenarı" (tomorrow evening from İzmir to Ankara, under 500 TL, window seat).

`POST /api/assistant/chat` can take from a few seconds to a few minutes: the pending bubble counts the elapsed time, the request can be cancelled, and after 240 seconds (`NEXT_PUBLIC_ASSISTANT_TIMEOUT_SECONDS`) the client shows a timeout message. If the API cuts the model call off on its side (503), a "Model şu an yanıt vermedi" (The model did not respond just now) notice and a button to resend the same message are shown. Tool calls (name, parameter summary) are listed above the answer, policy sources (document, section) below it. For answers that ran a trip search, the link is built from the parameters of the tool call. The conversation id lives in the URL (`?c=`); the history is loaded when the page is reloaded.

If the assistant reserves seats (`create_reservation_draft`), `drafts[]` in the response carries a confirmation card for each draft; `DraftReservationCard` renders it with the trip, the seats, the amount and the time left. "Onayla" (Confirm) takes the user to the passenger and payment steps above; the passenger details are sent with `POST /api/assistant/drafts/{id}/confirm`. The user always makes the payment; the UI never triggers an action from the assistant's text. The card also comes back from the conversation history and reads the current state of the draft: for a draft that is confirmed, paid, cancelled or expired the "Onayla" button is not shown. The card's data shape lives in one place: `AssistantDraft` in `lib/api/assistant.ts` (`AssistantDraftCardDto` in the schema).

If the API's output check kicks in (`guardrails[]` is not empty; for example when the model claims a payment that did not happen), a notice with fixed text is shown under the message.

### Administration

A company admin sees only their own company; Admin sees all of them and can filter by company. A trip update request sends `rowVersion`; if the record changed in the meantime (409), the form shows the "Kayıt başka biri tarafından değiştirildi" (The record was changed by someone else) notice and a "Güncel kaydı yükle" (Load the current record) button. The occupancy report takes a date range (at most 366 days); the bar chart is drawn with CSS, without a library, and the same data is also shown in a table. The reservation, bus and route screens are read-only lists for now.

The API lives in a separate repository (`tripwise-api`, .NET 10) and runs at `http://localhost:5080`. The web client uses port **3100**.

## Running

Requires Node 22 or later.

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

```powershell
npm run dev
```

The web client opens at `http://localhost:3100`.

| Command | What it does |
|---|---|
| `npm run dev` | Development server (3100) |
| `npm run build` | Production build (`.next/standalone`) |
| `npm run start` | Serves the production build on 3100 with `next start` |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates route types and runs `tsc --noEmit` |
| `npm run gen:api` | Generates TypeScript types from the API's OpenAPI document (see below) |

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:5080` | Address of the API as reached from the browser |
| `NEXT_PUBLIC_API_MOCK` | empty (real API) | When `1`, requests go to the mock data layer instead of the API |
| `NEXT_PUBLIC_ASSISTANT_TIMEOUT_SECONDS` | `240` | Maximum number of seconds the browser waits for one assistant answer |

All of them are `NEXT_PUBLIC_`, so they are inlined into the bundle **at build time**; restart the server after changing them (with Docker, use `--build-arg`).

### Running without the API (mock data mode)

Put `NEXT_PUBLIC_API_MOCK=1` in `.env.local`, or for a single run:

```powershell
$env:NEXT_PUBLIC_API_MOCK = "1"; npm run dev
```

The mock layer (`lib/api/mock/`) sits **behind** the client layer: it replaces `fetch` and returns a real `Response`. Pages, the session provider, the 401 refresh and the error conversion cannot tell the difference. Its scope: health, login/register/refresh/logout/`me`, stations, companies, trip search, trip detail, seat list. The other endpoints (reservation, payment, assistant, administration) return a 404 `ProblemDetails`; those screens show their error state in mock mode, and trying them requires the real API. The response shapes are compiled from the same types as the real API; the data is different (every line has trips, some of the seats come back taken). The data follows the project's sample universe (three companies, eight cities, 30 days of trips, a trip under 500 TL every evening from İzmir to Ankara) and is generated with a fixed seed, so it is the same on every load.

Demo accounts (mock mode only; the login page fills them in with one click): `yolcu@tripwise.test`, `firma@tripwise.test`, `admin@tripwise.test`. The password is the `MOCK_PASSWORD` constant in `lib/api/mock/data.ts`.

With mock mode off, pages do not crash when the API is unreachable: the shell shows a red "API'ye ulaşılamıyor" (The API is unreachable) banner, and the section waiting for data shows an error state with the same title and a "Yeniden dene" (Try again) button. When the API comes back the banner goes away by itself.

### Docker

```powershell
docker build -t tripwise-next-web .
```

```powershell
docker run --rm -p 3100:3100 tripwise-next-web
```

The multi-stage build runs the `output: "standalone"` output on `node:22-slim` as the `node` user. The Compose definition is not in this repository; it is in `tripwise-api/docker-compose.yml`.

## Folder structure

```
app/                      Routes. Page files are thin: a title + the matching view component.
  layout.tsx              Fonts, theme script, AppShell
  globals.css             Design tokens (color, type, spacing, radius) and the .ticket-* styles
  page.tsx                Home page: trip search form and popular routes
  error.tsx, not-found.tsx  Error and 404 pages
  trips/                  Result list (/trips?origin=..) and seat selection (/trips/[id])
  checkout/[id]/          Checkout: passenger details and payment
  login/ register/        Login and registration
  tickets/                My tickets (list) and ticket detail (/tickets/[id])
  assistant/              Assistant chat
  admin/                  Administration: trips, occupancy/, reservations/, buses/, routes/
components/
  ui/                     Shared components: Button, Field/Input/Select, DatePicker, Card/TicketCard,
                          Badge, Table, Pagination, Dialog, Toast, EmptyState, ErrorState, Skeleton ...
  shell/                  AppShell (top navigation), RouteGuard, UserMenu, ThemeToggle, ApiStatusBanner, Page
  auth/                   LoginForm, RegisterForm, AuthCard
  trips/                  SearchForm, PopularRoutes, TripResults, TripFilters, TripCard, SeatMap,
                          TripDetailView, search-params.ts (search state <-> URL)
  booking/                CheckoutView, PassengerStep, PaymentStep, reservation-ui.tsx,
                          payment-attempt.ts (Idempotency-Key lifecycle)
  tickets/                TicketList, TicketDetail (refund amount and cancellation)
  assistant/              AssistantChat, MessageBubble, ToolCallIndicator, SourceList,
                          DraftReservationCard, Composer
  admin/                  AdminNav, CompanyScope, TripsAdmin, TripFormDialog, OccupancyReport,
                          ReservationsAdmin, FleetLists
lib/
  nav.ts                  ROUTE TABLE: navigation items and access rules in one place
  api/                    Typed API client (see below)
  auth/                   AuthProvider and useAuth
  hooks/                  useApiQuery (binds a GET request to a component), useToday, useNow (countdown)
  format.ts               Time/date (Europe/Istanbul), money and duration formats
  validation.ts           Form validation helpers
  theme.ts, cn.ts
  cities.ts               Used only by the mock data layer; the UI gets cities from the API
```

### Design language

The visual idea is a printed bus ticket: a warm paper background, ink-colored text, **brick red** as the primary action color (`accent`) and **teal** as the route/info/selected-state color (`route`). "Ticket data" such as time, price, seat number and date is set in a monospaced typeface; trip cards are notched, dashed ticket stubs (`TicketCard`).

- Colors are CSS variables in `app/globals.css`, defined twice for the light and dark themes. Components do not hardcode color values; they use Tailwind classes such as `bg-surface`, `text-muted`, `border-line`, `bg-route-soft`.
- Typefaces: Instrument Sans (body, `font-sans`), Bricolage Grotesque (headings, `font-display`), JetBrains Mono (ticket data, `font-mono`).
- The theme is selected with `<html data-theme>`; the preference is kept in `localStorage` and applied by an inline script before first paint (no flash).

## API client layer (`lib/api/`)

```
client.ts        api.get/post/put/delete, Authorization header, token refresh (single call),
                 newIdempotencyKey(), routing to the mock layer
errors.ts        ApiError: one type for ProblemDetails and network errors (kind, status, code, fieldErrors);
                 toFormErrors: distributes an error over form fields and the general notice
types.ts         Dto<"...">: wire shape from the generated schema; Paged<T>, Role and shared types
tokens.ts        Token store
reachability.ts  "Is the API reachable" state
auth.ts  trips.ts  reservations.ts  assistant.ts  admin.ts  reports.ts  system.ts   (domain files)
index.ts         Public entry point: re-exports the client, errors, types and domain files
mock/            Mock data layer
generated/       Output of npm run gen:api
```

Pages and components import only from `@/lib/api` and never call `fetch` directly:

```ts
import { ApiError, searchTrips } from "@/lib/api";

try {
  const page = await searchTrips({ origin: "İzmir", destination: "Ankara", date: "2026-12-27" });
} catch (err) {
  if (err instanceof ApiError && err.kind === "network") { /* API is down */ }
}
```

Inside a component, GET requests use `useApiQuery(key, fetcher)`; it returns the loading/error/data states and a `reload` function, and aborts the previous request when the key changes.

**Token refresh.** The access token lasts 15 minutes; the refresh token is single-use and changes on every refresh. The API treats a second use of an old refresh token as an attack and closes **all** of the user's sessions. So the client deduplicates refreshes in three places:

- It does not send a request with an expired (or about to expire) token; it refreshes first. If a 401 still comes back it refreshes **once** and retries the request.
- Concurrent requests in the same tab share a single `POST /api/auth/refresh` call (`refreshInFlight`).
- Across tabs, a Web Locks lock (`navigator.locks`) queues the refreshes; the tab whose turn comes reads the current token from storage.

If the refresh is rejected with 400/401, the tokens are deleted and the session provider becomes anonymous. A network error, 429 and 5xx count as transient: the token is kept.

**Error display.** API errors return `ProblemDetails`: `detail` is a Turkish explanation, `code` is a machine-readable code (`auth.invalid_credentials`, `auth.email_taken`, `trip.not_found`, `validation.failed`), and validation errors carry `errors` (camelCase field name -> messages). `ApiError.message` uses `detail` first, otherwise the Turkish default for the error kind (`title` may be the framework's English status name). Forms use `toFormErrors(err, fields)` to put field errors under their fields and the rest in the general notice; list screens list the field messages with `ErrorState`.

**Idempotency.** `payReservation(id, body, key)` requires the key. The key is generated once per user intent with `newIdempotencyKey()` and the same key is sent on retries.

### API types

The single source of the contract is the running API's OpenAPI document. With the API up:

```powershell
npm run gen:api
```

This command generates `lib/api/generated/schema.d.ts` from the `http://localhost:5080/openapi/v1.json` document (`openapi-typescript`); the file is committed so CI can build without the API. The types in all domain files, including enums and the error body (`ProblemDetails`: `code`, `traceId`), are derived from the schema: `export type Reservation = Dto<"ReservationDto">`. If a field changes in the API, the typecheck breaks after `gen:api`.

The document deviates from the JSON on the wire in a few places; these are fixed by hand:

| In the document | In reality | Fix |
|---|---|---|
| Numbers are `number \| string` | Always a number in the JSON | `Wire<T>` (`types.ts`) reduces the union to `number` |
| `TimeWindow` capitalized (`"Evening"`) | Case is ignored in the query string; the UI's URLs use lowercase | A hand-written union in `trips.ts` |
| `role: string` on an assistant message, `arguments: JsonElement` on a tool call | `"user"` / `"assistant"`; a plain JSON object | Narrowed in `assistant.ts` |
| `roles: string[]`, `busLayout: string` | Three roles; `"2+1"` / `"2+2"` | Narrowed in `auth.ts` and `trips.ts` |

## Session and tokens

The API runs on a different origin (`:5080`) and expects the identity in an `Authorization: Bearer <jwt>` header; the login response returns the access and refresh tokens in the JSON body (it sets no cookie). Under this contract the browser's JavaScript has to carry the tokens.

| Token | Where | Why |
|---|---|---|
| Access (JWT, 15 min) | Memory + `sessionStorage` | It is per tab and deleted when the tab closes. If it lived only in memory, every page reload would spend a refresh token (see below) |
| Refresh (single-use) | `localStorage` | So the session survives closing the tab and is shared across tabs |

**Why the access token is in `sessionStorage`.** The refresh token is single-use and the API closes all sessions when an old token is reused. A refresh whose response is cut off before it reaches the browser (for example reloading again while the page is loading) leaves the token spent on the server but stale in the browser; the next load drops the session. Because the access token survives a page reload, no refresh is needed on load (`GET /api/auth/me` is enough) and this window shrinks to once every 15 minutes.

**Trade-off.** Any script running on the page can read both stores; an XSS hole could steal the tokens. What limits this: there are no third-party scripts on the page, React escapes its output, the access token is short-lived, the refresh token is single-use and if it is stolen and used the API notices the reuse and closes the sessions, and it is revoked on the server at sign-out (`/api/auth/logout`). The safer option is to keep the refresh token in an `HttpOnly; Secure; SameSite` cookie; that requires the API to set a cookie (and to allow `credentials` in CORS) or a BFF layer (a Next.js route handler) in front of the web client, so it is an API contract decision. If the project goes that way, only `lib/api/tokens.ts` and the refresh logic in `client.ts` change.

If the user signs out in another tab (the `storage` event), this tab becomes anonymous as well.

One consequence: **the route guard is client-side** (`components/shell/RouteGuard.tsx`), because the server (Next.js) cannot see the token. The guard is a UI convenience; the real authorization check is in the API on every request.

## Adding a new page

1. Add **one entry** to the `ROUTES` array in `lib/nav.ts`:
   ```ts
   { href: "/reports", label: "Raporlar", access: ["CompanyAdmin", "Admin"], icon: "chart" },
   ```
   - `access`: `"public"`, `"guest"` (signed-out users only), `"auth"` (sign-in required) or an array of roles.
   - If `icon` is set the item appears in the top navigation; if you only want the guard rule, set `nav: false`.
   - Sub-paths inherit the rule of the parent entry (the `/admin` entry also guards `/admin/trips/42`).
2. Create `app/reports/page.tsx`; write the view in its own folder under `components/reports/`.

The shell, the navigation and the route guard work without touching any other file. Do not reorder or reformat the other entries, so that changes made in parallel to this file merge cleanly.

For the page skeleton there is `Page` (`components/shell`); for states there are `SkeletonList`, `ErrorState` and `EmptyState`. Wrap a client component that uses `useSearchParams` in `<Suspense>` on the page (see `app/trips/page.tsx`).

## Adding a new API domain

1. Create `lib/api/<domain>.ts`; write the types and the functions that call `api.get/post/...`:
   ```ts
   import { api } from "./client";
   import type { Paged, PageQuery } from "./types";

   export type Coupon = { id: string; code: string };

   export function listCoupons(query: PageQuery = {}, signal?: AbortSignal) {
     return api.get<Paged<Coupon>>("/api/coupons", { query, signal });
   }
   ```
2. Add an `export * from "./<domain>";` line to `lib/api/index.ts`.
3. (Optional) If you want it to work in mock mode too, add an entry to the `ROUTES` array in `lib/api/mock/index.ts`.

## CI

`.github/workflows/ci.yml`: `npm ci`, lint, typecheck and build. It does not need the API.
