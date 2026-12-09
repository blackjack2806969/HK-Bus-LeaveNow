# 留多陣 · LeaveNow HK

**留多陣，唔使咁早出門。**

留多陣（LeaveNow HK）係一個為香港巴士乘客而設嘅輕量 PWA。選擇路線、方向同上車站，程式會由預計到站時間扣除步行時間同預留緩衝，顯示你仲可以留喺屋企幾耐。

**Live website** · The GitHub Pages site is at [blackjack2806969.github.io/HK-Bus-LeaveNow/](https://blackjack2806969.github.io/HK-Bus-LeaveNow/).

<table>
  <tr><th>倒數</th><th>路線</th><th>常用</th></tr>
  <tr>
    <td><img src="docs/countdown.png" alt="倒數頁：地圖、巴士路線、出門倒數同班次" width="245"></td>
    <td><img src="docs/routes.png" alt="路線頁：搜尋巴士編號及選擇行車方向" width="245"></td>
    <td><img src="docs/favourites.png" alt="常用頁：一撳開啟已儲存嘅路線" width="245"></td>
  </tr>
</table>

The screenshots use controlled ETA and walking-time fixtures for a public Hong Kong location.

## 用法

- **倒數** · 每秒更新出門時間，建議最早趕得切嘅班次。可以自行揀班次，並用加減按鈕調整 0 至 15 分鐘緩衝。預設 3 分鐘。
- **路線** · 按路線編號或目的地搜尋，也可瀏覽附近車站。營辦商、方向及服務類別分開顯示。包括九巴／龍運、城巴、專線小巴、新大嶼山巴士同港鐵巴士。
- **上車站** · 用 GPS 或喺地圖揀出發位置。可用步行路線自動選站、撳地圖標記或喺站表鎖定車站，並隨時轉返自動選站。
- **常用** · 儲存路線、方向、車站、步速、手動步行時間同緩衝。重新開啟時更新 ETA。
- **設定** · 慢行 3、一般 4.5、快行 5.5 公里／小時，或輸入自訂步速。可輸入手動步行時間同切換外觀。

### 避曬建議

倒數下方會顯示建議坐邊一邊。撳開可以睇座位示意、陽光方向、沿途日照同落車站選項。預設預測至總站；揀咗落車站後，設定會喺同一路線同上車站再次使用。

The calculation runs locally from the selected departure ETA. A shift of at least one minute recalculates the journey, as does changing the departure or stop selection. Stop-to-stop bearings approximate road geometry. Each leg is sampled at its midpoint and timed at 18 km/h along the stop chord plus 25 seconds per leg. When the catalogue provides a whole-route journey time and complete coordinates, the leg weights are scaled to that total.

SunCalc 2 uses north-based clockwise compass degrees. The model projects sunlight onto the bus's left and right sides and weights it by estimated travel time. Percentages are shares of the combined estimated side exposure, rounded to five-point steps. Weak side exposure, such as sun directly ahead or behind, yields no percentages. Missing coordinates in the requested range can make the estimate unavailable. The model cannot account for buildings, clouds, road bends between stops or window tint. It uses the existing data and makes no network requests.

Screenshots · [Collapsed](docs/shade-collapsed-dark.png) · [Expanded](docs/shade-expanded-dark.png)

### 將留多陣加入主畫面

- **Android Chrome** · 開啟網站，撳瀏覽器選單 ⋮，揀「安裝應用程式」或「加到主畫面」。
- **iPhone Safari** · 開啟網站，撳「分享」，揀「加入主畫面」，確認名稱「留多陣」，再撳「加入」。

## Development

Use Node 22.12 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Vite opens the app at `/HK-Bus-LeaveNow/`. The production Playwright suite checks that subpath automatically. To capture screenshots with fixtures and live OSM tiles, run `HK_SCREENSHOTS=1 npm run test:browser -- --grep 'mobile search'`. To verify the browser against live KMB ETA and pedestrian routing once, run `HK_LIVE=1 npm run test:browser -- --grep 'live browser'`. Both commands expect a production build. Set `HK_CHROMIUM` to an installed Chromium binary if needed.

### Deploy to GitHub Pages

Create an empty public repository named **HK-Bus-LeaveNow** and push the local `main` branch. For the intended account, sign in locally with `gh auth login` if needed, then run from this project:

```sh
gh repo create blackjack2806969/HK-Bus-LeaveNow --public --source=. --remote=origin --push
```

In **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**. Run **Test and deploy to GitHub Pages** on `main` from the **Actions** tab after choosing the source. The workflow installs dependencies, runs the logic and mobile browser tests, builds, uploads the static site, and deploys with GitHub Pages. The deployment job reports the exact URL. The repository subpath is configured in Vite and the PWA manifest uses relative paths. Hash navigation supports refresh and browser back on all three pages.

### Architecture

React and TypeScript render the three views. The app keeps trip preferences and favourites in LocalStorage. `hk-bus-eta` loads its upstream stop and route catalogue, with a mirror fallback. Small operator-specific ETA adapters retain HTTP failures, provider timestamps, and stop-direction/service fields that the library’s normalized results can omit. ETA refreshes every 30 seconds in the visible countdown view, with an immediate foreground refresh subject to a short request guard, provider-supplied delays and rate limits. MTR Bus supplies a slower interval, usually 60 seconds. The stop resolver shortlists up to three stops within 800 metres, then compares pedestrian times. If there are no candidates within 800 metres, it can try the nearest compatible stop within 2 km. The app locks the first acceptable GPS fix for the current session. Use 重新定位 to move the origin, or select a point on the map. If routing is unavailable, use 重試步行路線 in the stop selector once connected.

The service worker precaches the shell and caches successful route catalogue responses. The route catalogue is remote and separate from the deploy artifact. Live ETA remains network-only and is kept in memory until the view is closed or reloaded. A missing ETA, a provider error and a stale snapshot have separate states. The app pauses recommendations while offline, after an ETA error, or when an ETA source or successful response is at least 90 seconds old.

### Providers

| Provider | Role and usage |
| --- | --- |
| [HK Bus ETA](https://github.com/hkbus/hk-bus-eta) and [HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) | The library supplies the browser catalogue client. Route and stop data are served from `data.hkbus.app` and its GitHub Pages mirror. |
| [DATA.GOV.HK](https://data.gov.hk/en/terms-and-conditions) and transport operators | Public HTTPS ETA for KMB/LWB, Citybus, green minibus, NLB and MTR Bus. Service can change or be temporarily unavailable. |
| [OSM Foundation tile servers](https://operations.osmfoundation.org/policies/tiles/) | Map tiles are loaded on demand with a browser referrer and on-map attribution. Browser HTTP caching follows provider headers. There is no prefetch or offline tile download. |
| [FOSSGIS Valhalla](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) | Public low-volume pedestrian routing. Uses standard browser identity and website referrer, at most one request per second per app instance, and up to 24 cached walking results on the device. It requires a public reachable operator email, visible in Settings as `VITE_ROUTING_CONTACT`. `VITE_ROUTING_URL` can override the HTTPS Valhalla route endpoint. |

The default FOSSGIS service needs no API key or account registration. Its capacity is shared and it has no service guarantee. If the walking API fails, a nearby stop can still be chosen by straight-line distance and the interface labels that distance. Enter walking time manually to start a countdown when no pedestrian time is available. Route geometry is only drawn when supplied by the routing service or its cache.

### Privacy and limitations

Settings, favourites, manually saved locations and recent walking paths stay on the device. The site adds no analytics or tracking. FOSSGIS receives the origin and stop coordinates for pedestrian route requests and may retain logs. OpenStreetMap receives the tile requests needed for the visible map. ETA requests transmit route/stop identifiers to the corresponding operator. Clearing site storage removes local data.

Bus arrival times and map coverage vary. Operators may supply timetabled estimates with an identifying remark. KMB, Citybus, green minibus and NLB do not provide a dependable per-vehicle identifier in these responses. The app matches an unchanged timestamp or a single unambiguous time shift of up to two minutes. A larger shift or conflicting matches can require a new selection. MTR Bus supplies a bus ID when available. Citybus omits service-type IDs, so the app suppresses the ETA when catalogue variants with different onward stops share the same boarding sequence, direction and destination. Some operator sequence mismatches result in no departure shown. Rail, ferries, background ETA monitoring, lock-screen countdowns and notifications are outside v1.

The intended recurring operating cost is **HK$0** for a public GitHub Pages repository and personal/family traffic within the free services’ limits.

## Acknowledgements and license

Thanks to [HK Independent Bus ETA](https://github.com/hkbus/hk-independent-bus-eta), [HK Bus ETA](https://github.com/hkbus/hk-bus-eta), and [HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) for the Hong Kong route data and provider integration references. This is an independently implemented UI. It uses the GPL-3.0-only `hk-bus-eta` library and fetches the catalogue from the separate upstream data service. [Valhalla](https://github.com/valhalla/valhalla) is MIT licensed and accessed through the public service. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the ODbL. Map controls use [Leaflet](https://leafletjs.com/).

Solar positions use [SunCalc](https://github.com/mourner/suncalc) by Volodymyr Agafonkin under the [BSD 2-Clause license](public/licenses/suncalc.txt). See the [changelog](CHANGELOG.md) for version history.

Application source and original app icon are licensed under [GPL-3.0-only](LICENSE).
