# Nearest Pharmacy

[![CI](https://github.com/kristisaralidze/treat-nearest-pharmacy-web/actions/workflows/ci.yml/badge.svg)](https://github.com/kristisaralidze/treat-nearest-pharmacy-web/actions/workflows/ci.yml)

Find the nearest **open** pharmacy to you — anywhere in the world — in a couple of seconds.
A fast, accessible, offline-capable web app built on live [OpenStreetMap](https://www.openstreetmap.org) data.

> Built for Treat Health's Founding Engineer take-home: *"a web app, with any technology you choose, that finds the nearest pharmacy to the user."*

**Live demo:** https://kristisaralidze.github.io/treat-nearest-pharmacy-web/

---

## What it does

- **One tap to locate you** (GPS) **or search** any city, address or postcode.
- Pulls **real pharmacies** near you from OpenStreetMap and ranks them by straight-line distance, nearest first.
- Tells you at a glance whether each one is **open now**, with the next open/close time — parsed from OSM `opening_hours`.
- Shows an interactive **map** and a **list** side by side (tabbed on mobile), kept in sync.
- One tap for **walking directions**, **call**, or the pharmacy's **website**.
- **Works offline**: the app shell, map tiles and last results are cached, so an area you've already loaded keeps working on the metro.

## Why these choices

This is a healthcare utility, so the priorities were **trust, speed and accessibility** over cleverness.

| Decision | Reasoning |
|---|---|
| **OpenStreetMap + Overpass** for data | Free, global, no API key, and the richest open source of pharmacy locations and hours. Three mirrors are raced so one slow instance never blocks a result. |
| **Client-only, no backend** | Nothing to run, nothing to pay for, nothing that can leak a user's location. The browser talks to OSM directly. Trivially deployable as static files. |
| **Accessibility first** | Full keyboard navigation, an ARIA combobox for search, live-region result counts, visible focus, respects `prefers-reduced-motion`, `prefers-color-scheme` and `prefers-contrast`. The brief explicitly welcomed screen readers — so they were a first-class target, not an afterthought. |
| **Honest opening-hours parser** | Returns `unknown` rather than guessing when it can't parse a spec. We never tell someone a pharmacy is open when we aren't sure. |
| **Bilingual (EN/FI)** | Matches Treat's own site and the Helsinki context; the i18n layer makes adding a language a one-file change. |
| **React + TypeScript + Vite, Leaflet direct** | Mainstream, legible stack. Leaflet is driven directly (no `react-leaflet`) to keep dependencies small and the map lifecycle explicit. |

## Architecture

```
src/
  types.ts                 Domain model (LatLng, Pharmacy, OpeningStatus…)
  services/
    distance.ts            Haversine + distance/time formatting
    openingHours.ts        OSM opening_hours parser + open-now evaluation
    overpass.ts            Pharmacy data client (multi-endpoint, de-dupe, sort)
    nominatim.ts           Forward/reverse geocoding
  hooks/
    useGeolocation.ts      Geolocation as an explicit state machine
    usePharmacies.ts       Query lifecycle: cancel, auto-widen, status
    useOnlineStatus.ts     Offline awareness
  i18n/                    EN/FI strings + provider/hook
  components/              SearchBar, MapView, PharmacyList/Card, OpenBadge
  App.tsx                  Composition + UI states (loading/empty/error/offline)
```

Data flows one way: a location (from GPS or search) drives `usePharmacies`, which
calls Overpass, normalises the result, and renders the same list the map markers
are built from. Superseded requests are aborted; an empty result auto-widens the
search radius once before giving up.

## Accessibility notes

- Skip link to results; `#results` is focusable.
- Search is a WAI-ARIA combobox: arrow keys move the active option, Enter selects, Escape closes, and the result count is announced.
- Open/closed status is conveyed by text **and** colour (never colour alone).
- Map markers carry names; the list is fully usable without ever touching the map.

## Running locally

```bash
npm install
npm run dev        # start the dev server
npm test           # unit tests (Vitest)
npm run typecheck  # strict TypeScript, no emit
npm run lint       # ESLint, zero warnings
npm run build      # production build + PWA service worker
```

CI (`.github/workflows/ci.yml`) runs typecheck, lint, tests and build on every push,
then deploys `main` to GitHub Pages.

## Testing

Unit tests cover the logic most likely to be wrong and most costly if it is:
distance maths, the `opening_hours` parser (weekday ranges, multi-rule specs,
`24/7`, overnight spans, unparseable input), and the Overpass client's
normalisation, de-duplication, endpoint fallback and error handling.

## Data & attribution

Pharmacy locations, hours and contact details come from **© OpenStreetMap
contributors**, via the Overpass API, and map tiles from the OpenStreetMap tile
servers. Data completeness varies by region; where a pharmacy hasn't tagged its
hours, the app says so rather than guessing.

## License

MIT © Kristine Saralidze
