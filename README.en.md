<div align="center">
  <img src="public/icon-mint-192.png" alt="LeaveNow HK app icon" width="96">
  <h1>留多陣 · LeaveNow HK</h1>
  <p><strong>Stay a little longer. Know when to leave.</strong></p>
  <p><a href="README.md">廣東話（香港）</a> · <strong>English</strong></p>
  <a href="https://blackjack2806969.github.io/HK-Bus-LeaveNow/"><strong>Open web app</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/blackjack2806969/HK-Bus-LeaveNow/releases/latest">Latest release</a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
  <p>
    <a href="https://github.com/blackjack2806969/HK-Bus-LeaveNow/releases/latest"><img src="https://img.shields.io/github/v/release/blackjack2806969/HK-Bus-LeaveNow?color=23865d" alt="Latest release"></a>
    <a href="https://github.com/blackjack2806969/HK-Bus-LeaveNow/actions/workflows/pages.yml"><img src="https://github.com/blackjack2806969/HK-Bus-LeaveNow/actions/workflows/pages.yml/badge.svg?branch=main" alt="Build and deployment"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--only-23865d" alt="GPL-3.0-only"></a>
  </p>
</div>

## About

Most bus apps tell you when the bus will arrive. **LeaveNow HK** tells you when to leave — and which side of the bus is likely to be less sunny.

A mobile-first, installable Progressive Web App (PWA) for Hong Kong, built for personal and family use. It combines live bus arrival estimates, pedestrian routing and a configurable safety buffer, whether you're waiting at home, at work or somewhere else. No dedicated backend or paid infrastructure is required.

**Departure countdown = time until bus arrival − walking time − safety buffer**

If the bus arrives in 16 minutes, the walk takes 5 minutes and the buffer is 3 minutes, you can stay where you are for **8 more minutes**.

## Screenshots

<table>
  <tr>
    <th>Countdown</th>
    <th>Routes</th>
    <th>Favourites</th>
  </tr>
  <tr>
    <td><img src="docs/countdown.png" alt="Departure countdown, map and upcoming buses" width="245"></td>
    <td><img src="docs/routes.png" alt="Route search and travel direction" width="245"></td>
    <td><img src="docs/favourites.png" alt="Saved favourite routes" width="245"></td>
  </tr>
</table>

<details>
  <summary><strong>Sun & Shade — collapsed / expanded, dark / light</strong></summary>
  <br>
  <table>
    <tr><th></th><th>Collapsed</th><th>Expanded</th></tr>
    <tr>
      <th>Dark</th>
      <td><img src="docs/shade-collapsed-dark.png" alt="Collapsed shade card in dark mode" width="245"></td>
      <td><img src="docs/shade-expanded-dark.png" alt="Expanded shade card in dark mode" width="245"></td>
    </tr>
    <tr>
      <th>Light</th>
      <td><img src="docs/shade-collapsed-light.png" alt="Collapsed shade card in light mode" width="245"></td>
      <td><img src="docs/shade-expanded-light.png" alt="Expanded shade card in light mode" width="245"></td>
    </tr>
  </table>
</details>

<sub>Existing screenshots use controlled ETA and walking-time fixtures at a public Hong Kong location; some UI details may differ from the latest release.</sub>

## Features

| Feature | Description |
| --- | --- |
| Live departure countdown | Updates every second; suggests the earliest reachable departure and allows manual selection. |
| Automatic stop selection | Selects a compatible stop using route direction and pedestrian travel time; manual stop locking is supported. |
| Session-based GPS lock | Looks for the best GPS fix for up to 15 seconds, then locks the starting point to avoid GPS drift. |
| Pedestrian routing | Valhalla walking distance and duration, configurable walking speed and manual walking-time override. |
| Safety buffer | 0–15 minutes, default 3 minutes. |
| Route search | Search by number or destination, browse nearby routes and filter by bus / minibus / all; remembers the filter. |
| Sun & Shade | At-a-glance left/right seating recommendation; expand for the seating diagram, relative exposure, journey timeline and alighting stop. |
| Favourites | Save route, direction, stop, walking speed, manual walking time and buffer. |
| API request management | Walking-route cache, request spacing, background ETA suspension and 30-minute idle auto-pause. |
| Installable PWA | Android and iOS home-screen installation, light/dark themes and local preferences. |

Supports KMB/LWB, Citybus, green minibuses, New Lantao Bus and MTR Bus, subject to operator data availability.

## Getting started

1. Open [LeaveNow HK](https://blackjack2806969.github.io/HK-Bus-LeaveNow/) and allow location access or choose a starting point manually.
2. Select the route, direction and boarding stop in Routes (路線).
3. Return to Countdown (倒數), confirm walking time and buffer, and choose a departure.
4. Check the Sun & Shade recommendation (避曬建議); expand it to select an alighting stop if needed.

Walking speed can be set to slow (3 km/h), normal (4.5 km/h), fast (5.5 km/h) or a custom value. Enter walking time manually if automatic routing is unavailable.

### Install on mobile

| Device / browser | Steps |
| --- | --- |
| Android Chrome | Open the site → ⋮ menu → Install app / Add to Home screen. |
| iPhone Safari | Open the site → Share → Add to Home Screen → Add. |
| iPhone Chrome | Open the site → Share near the address bar → Add to Home Screen → Add. |

If iOS Chrome does not offer Add to Home Screen, use Safari. See [Google Chrome Help](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DiOS).

No app store or account is required. Live ETA and online map tiles require an internet connection.

## Architecture

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Map | Leaflet, OpenStreetMap |
| Pedestrian routing | Valhalla |
| Route catalogue and ETA | hk-bus-eta, public operator APIs |
| Solar calculations | SunCalc |
| PWA and storage | vite-plugin-pwa, Workbox, LocalStorage |
| Testing and deployment | Node test runner, Playwright, GitHub Actions, GitHub Pages |

```mermaid
flowchart TD
    Pages["GitHub Pages · Static PWA"] --> App["Browser / Phone"]
    App --> Catalogue["HK Bus ETA · Route catalogue"]
    App --> ETA["Transport operators · Live ETA"]
    App --> OSM["OpenStreetMap · Map tiles"]
    App --> Walk["Valhalla · Pedestrian routing"]
    App --> Local["Local calculation · Countdown and SunCalc"]
    App --> Store["LocalStorage · Preferences and walking cache"]
```

No dedicated backend, database or account system. Expected recurring infrastructure cost: **HK$0** for personal/family traffic within the providers' free-service limits. The public services are shared, not unlimited or guaranteed.

<details>
<summary><strong>ETA, GPS & API request management</strong></summary>

- The route catalogue uses the upstream `hk-bus-eta` client and mirror fallback. Operator-specific ETA adapters retain HTTP errors, provider timestamps, direction, stop sequence and service information.
- ETA usually refreshes every 30 seconds in the visible countdown view; MTR Bus generally supplies a 60-second interval. Provider delays and rate limits are respected. Foreground refresh is guarded against unnecessary requests.
- After 30 minutes without user interaction, ETA polling pauses and the previous data is marked stale. Explicit resume fetches fresh ETA; returning to the foreground does not bypass an existing idle pause.
- GPS locks immediately if reported uncertainty reaches 30 m or less. After 15 seconds, the best fix is accepted at 60 m or less. A fix above 60 m and up to 150 m needs confirmation through「使用此位置」. If no usable fix is available, choose「重新定位」to retry or「手動揀位置」to pick a point on the map.
- GPS stops watching once acquisition ends. Walking routing starts after an origin is accepted. The displayed distance is the device’s estimate of uncertainty. Indoor positioning may be less accurate. On iPhone, enable Precise Location in the location permission settings if needed.
- The stop resolver compares up to three compatible stops within 800 metres; if none are nearby, it can try the nearest compatible stop within 2 km.
- Walking routes are cached on-device for up to seven days (24 entries). Requests are spaced at least 1.1 seconds apart per app instance. HTTP 429 triggers a cooldown of at least 60 seconds or the provider's longer Retry-After interval. This is not a global rate limiter.
- If pedestrian routing fails, choose a nearby stop using the labelled straight-line distance, then enter walking time manually. Route geometry is only shown when obtained from the provider or cache.
- The service worker precaches the application shell and caches successful route catalogue responses. ETA stays network-only and in memory. A failed refresh shows「更新暫時失敗」and the last successful update time while the selected ETA is still usable. The countdown stops when offline or when the selected prediction or snapshot reaches the existing 90-second freshness limit.
- KMB live predictions use each departure’s own `data_timestamp`. For explicitly marked timetable departures such as「原定班次」or “Scheduled Bus”, a fresh `generated_timestamp` can reconfirm an unchanged scheduled time. An old response or a cancelled or missing departure still stops the countdown for that departure. [KMB ETA data dictionary](https://data.etabus.gov.hk/datagovhk/kmb_eta_data_dictionary.pdf)

</details>

<details>
<summary><strong>Sun & Shade · Calculation method</strong></summary>

The shade card defaults to the selected route's destination terminus. The user may choose a downstream alighting stop; the selection is remembered for the matching boarding route and stop.

The model uses the selected departure ETA, ordered stop coordinates and SunCalc 2, which reports north-based clockwise compass degrees. Each leg is sampled at its midpoint, with estimated duration based on 18 km/h along the stop chord plus 25 seconds per leg. When complete coordinates and published whole-route journey time are available, leg weights are scaled to that duration.

Sunlight is projected onto the bus's left and right sides, weighted by estimated journey time. Percentages are shares of combined modeled side exposure, rounded to five-point steps, not measured exposure or the percentage of time spent in sunlight. Weak lateral exposure yields no percentages. Missing route coordinates can make the result unavailable.

The model recalculates when relevant route, stop or departure inputs change, or when the ETA shifts by at least one minute. It makes **zero additional network requests**. It does not model road bends between stops, building shade, clouds or window tint.

</details>

## Development

Requires Node.js **22.12+**.

```sh
npm ci
npm run dev
```

The app runs under `/HK-Bus-LeaveNow/` by default.

To configure automatic pedestrian routing for your own deployment, copy `.env.example` to `.env.local` and set `VITE_ROUTING_CONTACT` to your own publicly reachable operator email. This value is embedded in the built app, not a secret. `VITE_ROUTING_URL` may override the HTTPS Valhalla route endpoint. Check the routing provider's policy before enabling or publishing a separate instance.

### Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

<details>
<summary>Screenshot capture and live integration checks</summary>

After building for production:

```sh
HK_SCREENSHOTS=1 npm run test:browser -- --grep 'mobile search|mobile route keypad'
HK_LIVE=1 npm run test:browser -- --grep 'live browser'
```

The first command captures fixture-based screenshots with live OSM tiles; the second checks live KMB ETA and pedestrian routing. Use live checks sparingly to respect provider limits. Set `HK_CHROMIUM` to an installed Chromium binary if needed.

</details>

### Deployment

The existing [GitHub Actions workflow](.github/workflows/pages.yml) tests, builds and deploys the static site on pushes to `main`. GitHub Pages must use **Settings → Pages → Build and deployment → Source → GitHub Actions**.

For your own deployment, use an appropriate repository and set Vite's base path to match the Pages URL (the `APP_BASE` environment variable can override the default). The PWA manifest uses relative paths and navigation uses hashes.

## Data providers & fair use

| Provider | Role |
| --- | --- |
| [HK Bus ETA](https://github.com/hkbus/hk-bus-eta) / [HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) | Route and stop catalogue via `data.hkbus.app` and its GitHub Pages mirror. |
| [DATA.GOV.HK](https://data.gov.hk/en/terms-and-conditions) and transport operators | Public ETA services; availability and response formats may change. |
| [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | On-demand tiles, attribution and HTTP cache headers; no bulk prefetch or offline tile download. |
| [FOSSGIS Valhalla](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) | Public low-volume pedestrian routing; reachable operator email visible in Settings. |
| [SunCalc](https://github.com/mourner/suncalc) | Local solar position calculation; no external API requests. |

This project is intended for low-volume personal and family use. Please avoid automated requests, load testing or bulk usage against the public deployment and shared providers. The default routing service requires no API key, but has usage restrictions and no service guarantee.

## Privacy & limitations

Preferences, favourites, manually saved origins and recent walking paths are stored on the device. There is no added analytics or tracking. Routing requests transmit origin and destination coordinates to the routing provider; map tile requests and route/stop ETA queries are sent to their respective providers. Providers may retain logs. Clearing site storage removes local data.

Arrival predictions, walking routes and shade estimates are advisory, not guarantees. Indoor paths, lifts and road changes can affect walking estimates. Live ETA and routing depend on external services. Background ETA monitoring, lock-screen countdowns and notifications are not supported; rail and ferries are outside the current scope.

<details>
<summary>ETA matching and operator-specific limitations</summary>

Operators may supply timetabled estimates with identifying remarks. KMB, Citybus, green minibus and NLB responses do not provide a dependable per-vehicle identifier. The app matches unchanged timestamps or a single unambiguous shift of up to two minutes; larger shifts or conflicting matches may require a new selection. MTR Bus supplies a bus ID when available. Citybus omits service-type IDs, so the app suppresses ETA when catalogue variants with different onward stops share the same boarding sequence, direction and destination. Some operator sequence mismatches result in no departure shown.

</details>

## Acknowledgements & license

Special thanks to the developer of [Shade Chaser (見光死)](https://apps.apple.com/hk/app/id6799212924) for inspiring LeaveNow HK's bus sun-side seating recommendation. LeaveNow HK's shade feature is independently implemented.

Thanks to [HK Independent Bus ETA](https://github.com/hkbus/hk-independent-bus-eta), [HK Bus ETA](https://github.com/hkbus/hk-bus-eta) and [HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) for Hong Kong route data and provider integration references. The UI is independently implemented and uses the GPL-3.0-only `hk-bus-eta` library and its separate upstream catalogue service.

- [Valhalla](https://github.com/valhalla/valhalla) — MIT-licensed routing engine, accessed through its public service.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Map controls by [Leaflet](https://leafletjs.com/).
- [SunCalc](https://github.com/mourner/suncalc) by Volodymyr Agafonkin — [BSD 2-Clause license](public/licenses/suncalc.txt).

Application source and original app icon are licensed under [GPL-3.0-only](LICENSE).

See [CHANGELOG.md](CHANGELOG.md) for version history.
