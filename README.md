<div align="center">
  <img src="public/icon-mint-192.png" alt="留多陣 app icon" width="96">
  <h1>留多陣 · LeaveNow HK</h1>
  <p><strong>留多陣，唔使咁早出門。</strong></p>
  <p>A Hong Kong bus departure countdown and sun-side seating assistant.</p>
  <a href="https://blackjack2806969.github.io/HK-Bus-LeaveNow/"><strong>開啟 Web App · Open app</strong></a>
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

## 關於留多陣 · About

一般巴士 App 話你知架車幾時到；**留多陣**話你知幾時先需要出門，仲會建議上車坐邊一邊冇咁曬。

結合實時巴士 ETA、步行路線同自訂緩衝時間，將到站預報變成一個實用嘅出門倒數。適合喺屋企、公司或者其他固定位置等車。

LeaveNow HK is a mobile-first, installable Progressive Web App (PWA) that combines live public transport arrival estimates, pedestrian routing and a configurable safety buffer. It also estimates which side of the bus receives less direct sunlight. Built for personal and family use, with no dedicated backend or paid infrastructure.

**出門倒數 = 剩餘到站時間 − 步行時間 − 預留緩衝**

例如巴士仲有 16 分鐘到，行路要 5 分鐘，預留 3 分鐘，即係仲可以留多 **8 分鐘**。

## 介面 · Screenshots

<table>
  <tr>
    <th>倒數 · Countdown</th>
    <th>路線 · Routes</th>
    <th>常用 · Favourites</th>
  </tr>
  <tr>
    <td><img src="docs/countdown.png" alt="出門倒數、地圖及班次" width="245"></td>
    <td><img src="docs/routes.png" alt="路線搜尋及行車方向" width="245"></td>
    <td><img src="docs/favourites.png" alt="已儲存嘅常用路線" width="245"></td>
  </tr>
</table>

<details>
  <summary><strong>避曬建議 · Sun & Shade（展開／摺疊、深色／淺色）</strong></summary>
  <br>
  <table>
    <tr><th></th><th>摺疊 · Collapsed</th><th>展開 · Expanded</th></tr>
    <tr>
      <th>Dark</th>
      <td><img src="docs/shade-collapsed-dark.png" alt="深色避曬建議摺疊" width="245"></td>
      <td><img src="docs/shade-expanded-dark.png" alt="深色避曬建議展開" width="245"></td>
    </tr>
    <tr>
      <th>Light</th>
      <td><img src="docs/shade-collapsed-light.png" alt="淺色避曬建議摺疊" width="245"></td>
      <td><img src="docs/shade-expanded-light.png" alt="淺色避曬建議展開" width="245"></td>
    </tr>
  </table>
</details>

<sub>Existing screenshots use controlled ETA and walking-time fixtures at a public Hong Kong location; some UI details may differ from the latest release.</sub>

## 主要功能 · Features

| 功能 | 說明 |
| --- | --- |
| 實時出門倒數 | 每秒更新；推薦最早趕得切嘅班次，亦可手動揀車。 |
| 自動揀站 | 根據路線、方向及實際步行時間揀合適車站；支援手動鎖定車站。 |
| GPS 位置鎖定 | 每個 session 取得合適定位後鎖定起點，避免 GPS 漂移；可手動重新定位或喺地圖揀位置。 |
| 步行路線 | Valhalla 計算步行距離及時間；支援自訂步速及手動步行時間。 |
| 自訂緩衝 | 0–15 分鐘，預設 3 分鐘。 |
| 路線搜尋 | 按編號或目的地搜尋，支援附近路線及「巴士／小巴／全部」分類，記住上次分類。 |
| 避曬建議 | 一眼睇到坐左邊定右邊；展開睇座位示意、日照比例、沿途分析及落車站選項。 |
| 常用路線 | 儲存路線、方向、車站、步速、手動步行時間及緩衝。 |
| API 用量管理 | 步行路線快取、請求間隔、背景暫停 ETA，30 分鐘冇操作自動暫停更新。 |
| PWA | Android / iOS 加入主畫面、深色／淺色外觀、本地儲存設定。 |

支援九巴／龍運、城巴、專線小巴、新大嶼山巴士及港鐵巴士。實際服務及資料供應視乎營辦商。

## 開始使用 · Getting started

1. 開啟 [留多陣](https://blackjack2806969.github.io/HK-Bus-LeaveNow/)，允許定位，或者手動揀出發位置。
2. 喺「路線」揀路線、方向同合適嘅上車站。
3. 返回「倒數」，確認步行時間及緩衝，揀好班次。
4. 睇「避曬建議」，有需要就展開揀落車站。

步行速度可喺設定選擇慢行（3 km/h）、一般（4.5 km/h）、快行（5.5 km/h）或自訂。如果自動步行路線暫時未能取得，可以手動輸入步行時間。

### 安裝到手機 · Install on mobile

| 裝置／瀏覽器 | 安裝方法 |
| --- | --- |
| Android Chrome | 開啟網站 → ⋮ 選單 → 安裝應用程式／加到主畫面。 |
| iPhone Safari | 開啟網站 → 分享 → 加入主畫面 → 加入。 |
| iPhone Chrome | 開啟網站 → 網址列旁分享 → 加入主畫面 → 加入。 |

如果 iOS Chrome 未顯示加入主畫面選項，可以改用 Safari。詳細操作見 [Google Chrome Help](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DiOS)。

唔需要 App Store、Google Play 或帳戶登入。實時 ETA 及地圖仍然需要網絡連線。

## 技術架構 · Architecture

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
- The first acceptable GPS fix locks the origin for the session. Choose「重新定位」or a point on the map to change it.
- The stop resolver compares up to three compatible stops within 800 metres; if none are nearby, it can try the nearest compatible stop within 2 km.
- Walking routes are cached on-device for up to seven days (24 entries). Requests are spaced at least 1.1 seconds apart per app instance. HTTP 429 triggers a cooldown of at least 60 seconds or the provider's longer Retry-After interval. This is not a global rate limiter.
- If pedestrian routing fails, choose a nearby stop using the labelled straight-line distance, then enter walking time manually. Route geometry is only shown when obtained from the provider or cache.
- The service worker precaches the application shell and caches successful route catalogue responses. Live ETA stays network-only and in memory. Missing, failed and stale ETA have distinct states; recommendations are paused when offline, after an ETA error, or when a source or successful response is at least 90 seconds old.

</details>

<details>
<summary><strong>Sun & Shade · Calculation method</strong></summary>

The shade card defaults to the selected route's destination terminus. The user may choose a downstream alighting stop; the selection is remembered for the matching boarding route and stop.

The model uses the selected departure ETA, ordered stop coordinates and SunCalc 2, which reports north-based clockwise compass degrees. Each leg is sampled at its midpoint, with estimated duration based on 18 km/h along the stop chord plus 25 seconds per leg. When complete coordinates and published whole-route journey time are available, leg weights are scaled to that duration.

Sunlight is projected onto the bus's left and right sides, weighted by estimated journey time. Percentages are shares of combined modeled side exposure, rounded to five-point steps, not measured exposure or the percentage of time spent in sunlight. Weak lateral exposure yields no percentages. Missing route coordinates can make the result unavailable.

The model recalculates when relevant route, stop or departure inputs change, or when the ETA shifts by at least one minute. It makes **zero additional network requests**. It does not model road bends between stops, building shade, clouds or window tint.

</details>

## 開發 · Development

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
HK_SCREENSHOTS=1 npm run test:browser -- --grep 'mobile search'
HK_LIVE=1 npm run test:browser -- --grep 'live browser'
```

The first command captures fixture-based screenshots with live OSM tiles; the second checks live KMB ETA and pedestrian routing. Use live checks sparingly to respect provider limits. Set `HK_CHROMIUM` to an installed Chromium binary if needed.

</details>

### Deployment

The existing [GitHub Actions workflow](.github/workflows/pages.yml) tests, builds and deploys the static site on pushes to `main`. GitHub Pages must use **Settings → Pages → Build and deployment → Source → GitHub Actions**.

For your own deployment, use an appropriate repository and set Vite's base path to match the Pages URL (the `APP_BASE` environment variable can override the default). The PWA manifest uses relative paths and navigation uses hashes.

## 資料來源及公平使用 · Data providers

| Provider | Role |
| --- | --- |
| [HK Bus ETA](https://github.com/hkbus/hk-bus-eta) / [HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) | Route and stop catalogue via `data.hkbus.app` and its GitHub Pages mirror. |
| [DATA.GOV.HK](https://data.gov.hk/en/terms-and-conditions) and transport operators | Public ETA services; availability and response formats may change. |
| [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | On-demand tiles, attribution and HTTP cache headers; no bulk prefetch or offline tile download. |
| [FOSSGIS Valhalla](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) | Public low-volume pedestrian routing; reachable operator email visible in Settings. |
| [SunCalc](https://github.com/mourner/suncalc) | Local solar position calculation; no external API requests. |

This project is intended for low-volume personal and family use. Please avoid automated requests, load testing or bulk usage against the public deployment and shared providers. The default routing service requires no API key, but has usage restrictions and no service guarantee.

## 私隱及限制 · Privacy & limitations

Preferences, favourites, manually saved origins and recent walking paths are stored on the device. There is no added analytics or tracking. Routing requests transmit origin and destination coordinates to the routing provider; map tile requests and route/stop ETA queries are sent to their respective providers. Providers may retain logs. Clearing site storage removes local data.

Arrival predictions, walking routes and shade estimates are advisory, not guarantees. Indoor paths, lifts and road changes can affect walking estimates. Live ETA and routing depend on external services. Background ETA monitoring, lock-screen countdowns and notifications are not supported; rail and ferries are outside the current scope.

<details>
<summary>ETA matching and operator-specific limitations</summary>

Operators may supply timetabled estimates with identifying remarks. KMB, Citybus, green minibus and NLB responses do not provide a dependable per-vehicle identifier. The app matches unchanged timestamps or a single unambiguous shift of up to two minutes; larger shifts or conflicting matches may require a new selection. MTR Bus supplies a bus ID when available. Citybus omits service-type IDs, so the app suppresses ETA when catalogue variants with different onward stops share the same boarding sequence, direction and destination. Some operator sequence mismatches result in no departure shown.

</details>

## Acknowledgements & license

Thanks to [HK Independent Bus ETA](https://github.com/hkbus/hk-independent-bus-eta), [HK Bus ETA](https://github.com/hkbus/hk-bus-eta) and [HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) for Hong Kong route data and provider integration references. The UI is independently implemented and uses the GPL-3.0-only `hk-bus-eta` library and its separate upstream catalogue service.

- [Valhalla](https://github.com/valhalla/valhalla) — MIT-licensed routing engine, accessed through its public service.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Map controls by [Leaflet](https://leafletjs.com/).
- [SunCalc](https://github.com/mourner/suncalc) by Volodymyr Agafonkin — [BSD 2-Clause license](public/licenses/suncalc.txt).

Application source and original app icon are licensed under [GPL-3.0-only](LICENSE).

See [CHANGELOG.md](CHANGELOG.md) for version history.
