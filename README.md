<div align="center">
  <img src="public/icon-mint-192.png" alt="留多陣圖示" width="96">
  <h1>留多陣 · LeaveNow HK</h1>
  <p><strong>留多陣，唔使咁早出門。</strong><br>
  Stay a little longer. Know when to leave.</p>
  <p><strong>廣東話（香港）</strong> · <a href="README.en.md">English</a></p>
  <a href="https://blackjack2806969.github.io/HK-Bus-LeaveNow/"><strong>開啟留多陣</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/blackjack2806969/HK-Bus-LeaveNow/releases/latest">最新版本</a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.md">更新紀錄</a>
  <p>
    <a href="https://github.com/blackjack2806969/HK-Bus-LeaveNow/releases/latest"><img src="https://img.shields.io/github/v/release/blackjack2806969/HK-Bus-LeaveNow?color=23865d" alt="Latest release"></a>
    <a href="https://github.com/blackjack2806969/HK-Bus-LeaveNow/actions/workflows/pages.yml"><img src="https://github.com/blackjack2806969/HK-Bus-LeaveNow/actions/workflows/pages.yml/badge.svg?branch=main" alt="Build and deployment"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--only-23865d" alt="GPL-3.0-only"></a>
  </p>
</div>

## 關於留多陣

一般巴士 App 話你知架車幾時到；**留多陣**話你知仲可以留多幾耐先出門，仲會建議上車坐邊邊冇咁曬。

唔想太早落街等巴士，又唔想啱啱行到車站就見住架車走？留多陣將實時到站預報（ETA）、步行時間同你自己設定嘅緩衝計埋一齊。無論喺屋企、公司定其他地方等出門，都用得着。

呢個係為香港巴士同專線小巴乘客而設嘅手機優先 PWA，原本係整畀自己同屋企人用，唔需要自建伺服器或者付費基建。

**出門倒數 = 剩餘到站時間 − 步行時間 − 預留緩衝**

例如架車仲有 16 分鐘到，行路要 5 分鐘，預留 3 分鐘，即係仲可以留多 **8 分鐘**。

## 介面預覽

<table>
  <tr>
    <th>倒數</th>
    <th>路線</th>
    <th>常用</th>
  </tr>
  <tr>
    <td><img src="docs/countdown.png" alt="出門倒數、地圖及班次" width="245"></td>
    <td><img src="docs/routes.png" alt="路線搜尋及行車方向" width="245"></td>
    <td><img src="docs/favourites.png" alt="已儲存嘅常用路線" width="245"></td>
  </tr>
</table>

<details>
  <summary><strong>避曬建議（摺疊／展開、深色／淺色）</strong></summary>
  <br>
  <table>
    <tr><th></th><th>摺疊</th><th>展開</th></tr>
    <tr>
      <th>深色</th>
      <td><img src="docs/shade-collapsed-dark.png" alt="深色避曬建議摺疊" width="245"></td>
      <td><img src="docs/shade-expanded-dark.png" alt="深色避曬建議展開" width="245"></td>
    </tr>
    <tr>
      <th>淺色</th>
      <td><img src="docs/shade-collapsed-light.png" alt="淺色避曬建議摺疊" width="245"></td>
      <td><img src="docs/shade-expanded-light.png" alt="淺色避曬建議展開" width="245"></td>
    </tr>
  </table>
</details>

<sub>截圖採用香港公共地點嘅模擬 ETA 同步行時間；部分介面細節可能同最新版本有出入。</sub>

## 主要功能

| 功能 | 說明 |
| --- | --- |
| 實時出門倒數 | 每秒更新；推薦最早趕得切嘅班次，亦可手動揀車。 |
| 自動揀站 | 根據路線、方向及實際步行時間揀合適車站；支援手動鎖定車站。 |
| GPS 位置鎖定 | 每個使用階段最多用 15 秒搵最佳定位，然後鎖定起點，避免 GPS 漂移。 |
| 步行路線 | Valhalla 計算步行距離及時間；支援自訂步速及手動步行時間。 |
| 自訂緩衝 | 0–15 分鐘，預設 3 分鐘。 |
| 路線搜尋 | 按編號或目的地搜尋，支援附近路線及「巴士／小巴／全部」分類，記住上次分類。 |
| 避曬建議 | 一眼睇到坐左邊定右邊；展開睇座位示意、日照比例、沿途分析及落車站選項。 |
| 常用路線 | 儲存路線、方向、車站、步速、手動步行時間及緩衝。 |
| API 用量管理 | 步行路線快取、請求間隔、背景暫停 ETA，30 分鐘冇操作自動暫停更新。 |
| PWA | Android / iOS 加入主畫面、深色／淺色外觀、本地儲存設定。 |

支援九巴／龍運、城巴、專線小巴、新大嶼山巴士及港鐵巴士。實際服務及資料供應視乎營辦商。

## 點用

1. 開啟 [留多陣](https://blackjack2806969.github.io/HK-Bus-LeaveNow/)，允許定位，或者手動揀出發位置。
2. 喺「路線」揀路線、方向同合適嘅上車站。
3. 返回「倒數」，確認步行時間及緩衝，揀好班次。
4. 睇「避曬建議」，有需要就展開揀落車站。

步行速度可喺設定選擇慢行（3 km/h）、一般（4.5 km/h）、快行（5.5 km/h）或自訂。如果自動步行路線暫時未能取得，可以手動輸入步行時間。

### 安裝到手機

| 裝置／瀏覽器 | 安裝方法 |
| --- | --- |
| Android Chrome | 開啟網站 → ⋮ 選單 → 安裝應用程式／加到主畫面。 |
| iPhone Safari | 開啟網站 → 分享 → 加入主畫面 → 加入。 |
| iPhone Chrome | 開啟網站 → 網址列旁分享 → 加入主畫面 → 加入。 |

如果 iOS Chrome 未顯示加入主畫面選項，可以改用 Safari。詳細操作見 [Google Chrome Help](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DiOS)。

唔需要 App Store、Google Play 或帳戶登入。實時 ETA 及地圖仍然需要網絡連線。

## 技術架構

| 功能 | 技術 |
| --- | --- |
| 前端 | React、TypeScript、Vite |
| 地圖 | Leaflet、OpenStreetMap |
| 步行路線 | Valhalla |
| 路線資料及 ETA | hk-bus-eta、各營辦商公開 API |
| 太陽位置計算 | SunCalc |
| PWA 及本地儲存 | vite-plugin-pwa、Workbox、LocalStorage |
| 測試及部署 | Node test runner、Playwright、GitHub Actions、GitHub Pages |

```mermaid
flowchart TD
    Pages["GitHub Pages · 靜態 PWA"] --> App["手機瀏覽器"]
    App --> Catalogue["HK Bus ETA · 路線及車站資料"]
    App --> ETA["交通營辦商 · 實時 ETA"]
    App --> OSM["OpenStreetMap · 地圖"]
    App --> Walk["Valhalla · 步行路線"]
    App --> Local["本地計算 · 倒數及 SunCalc"]
    App --> Store["LocalStorage · 設定及步行路線快取"]
```

唔需要獨立後端、資料庫或者登入系統。個人及家庭用量符合免費服務限制嘅情況下，預計每月基建成本係 **HK$0**。公開服務係大家共用，唔代表可以無限使用或者保證長期可用。

<details>
<summary><strong>ETA、GPS 同 API 用量管理</strong></summary>

- 路線資料由上游 `hk-bus-eta` 客戶端載入，並有鏡像後備。各營辦商嘅 ETA adapter 會保留 HTTP 錯誤、資料時間、方向、車站序號同服務資料。
- 倒數頁喺前景時，ETA 通常每 30 秒更新一次；港鐵巴士一般係 60 秒。程式會遵守營辦商指定嘅延遲及限流，切返前景時亦會避免太密請求。
- 30 分鐘冇操作就會暫停 ETA，將舊資料標為過時；要撳「繼續更新」先重新攞 ETA，切返前景唔會自行解除暫停。
- GPS 最多用 15 秒搵定位。裝置估算誤差 30 米或以下會即時鎖定。限時到就用最佳結果：60 米或以下會鎖定；超過 60 米至 150 米要撳「使用此位置」確認；其餘情況可以「重新定位」或「手動揀位置」。
- 鎖定後會停止 GPS 監察，亦只會喺接受出發位置後計算步行路線。顯示嘅米數係裝置估算嘅誤差範圍。室內定位可能冇咁準，iPhone 如有需要可以喺定位權限開啟「精確位置」（Precise Location）。
- 自動揀站最多比較 800 米內三個適用車站；如果附近冇合適車站，可以嘗試 2 公里內最近嘅適用車站。
- 步行路線喺手機快取最多 7 日、24 筆；每個 App instance 嘅請求相隔至少 1.1 秒。收到 HTTP 429 時暫停至少 60 秒，或者跟伺服器要求嘅較長 Retry-After。呢個唔係全站共用限流。
- 如果步行路線服務失效，可以按已標示嘅直線距離揀站，再手動輸入步行時間。只有取得真實路線或者有效快取，先會畫出步行路線。
- Service Worker 預先快取 App 基本檔案，亦會快取成功載入嘅路線資料。ETA 只經網絡取得並暫存在記憶體。更新失敗時，如果所揀班次嘅預報仍然有效，倒數會繼續，並顯示「更新暫時失敗」同上次成功更新時間。離線或者所揀預報／資料已達 90 秒有效期限，就會暫停倒數。
- 九巴實時預報按每班車嘅 `data_timestamp` 判斷。明確標示「原定班次」或「Scheduled Bus」等時間表班次，可由新鮮嘅 `generated_timestamp` 確認原有時間。回應過時、班次取消或者冇再出現，就會停止該班車嘅倒數。[九巴 ETA 資料字典](https://data.etabus.gov.hk/datagovhk/kmb_eta_data_dictionary.pdf)

</details>

<details>
<summary><strong>避曬建議點計？</strong></summary>

避曬卡片會跟返已選路線方向，預設計到終點站。你可以手動揀上車站之後嘅落車站，設定會按同一路線及上車站記住。

程式利用已選班次 ETA、車站順序及座標，同 SunCalc 2 喺本地計算。SunCalc 2 嘅方位角以正北為起點、順時針計。每段路用兩站中點估算太陽位置，按兩站直線距離以 18 km/h 加每段 25 秒估算行車時間；如果有完整座標及官方全程行車時間，就按比例調整各段時間。

將陽光方向投影到車身左右兩邊，再按估計行車時間加權。百分比係兩邊估算日照強度嘅相對比例，以 5 個百分點為單位取整，唔係實測曝曬時間。側面日照太弱時唔會顯示百分比；座標不足亦可能計唔到結果。

路線、車站、班次等相關資料改變，或者 ETA 偏移至少一分鐘時先重新計算。整個功能**唔會增加任何網絡請求**。模型未計算站與站之間嘅彎路、建築物遮蔭、雲量同車窗隔熱。

</details>

## 本地開發

需要 Node.js **22.12 或以上**。

```sh
npm ci
npm run dev
```

預設路徑係 `/HK-Bus-LeaveNow/`。

如果你想自行部署並啟用自動步行路線，將 `.env.example` 複製成 `.env.local`，再將 `VITE_ROUTING_CONTACT` 設成你自己公開而且聯絡得到嘅營運者電郵。呢個值會打包入 App，唔係秘密。可以用 `VITE_ROUTING_URL` 指定其他 HTTPS Valhalla route endpoint。部署前請先查清楚所用 routing 服務嘅條款。

### 測試

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

<details>
<summary>擷取截圖同實時 API 測試</summary>

完成 production build 之後：

```sh
HK_SCREENSHOTS=1 npm run test:browser -- --grep 'mobile search|mobile route keypad'
HK_LIVE=1 npm run test:browser -- --grep 'live browser'
```

第一個指令用模擬資料同實時 OSM 地圖擷取截圖；第二個用實際九巴 ETA 同步行路線做測試。請唔好頻繁執行實時測試，避免浪費公共 API 資源。可以用 `HK_CHROMIUM` 指定已安裝嘅 Chromium。

</details>

### 部署

現有 [GitHub Actions workflow](.github/workflows/pages.yml) 會喺推送到 `main` 時測試、Build 同部署靜態網站。GitHub Pages 需要喺 **Settings → Pages → Build and deployment → Source** 揀 **GitHub Actions**。

自行部署時，請設定同 Pages 網址相符嘅 Vite base path（可用 `APP_BASE` 環境變數覆蓋預設值）。PWA manifest 使用相對路徑，頁面切換採用 hash navigation。

## 資料來源同公平使用

| 服務 | 用途 |
| --- | --- |
| [HK Bus ETA](https://github.com/hkbus/hk-bus-eta)／[HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) | 由 `data.hkbus.app` 同 GitHub Pages 鏡像取得路線及車站資料。 |
| [DATA.GOV.HK](https://data.gov.hk/en/terms-and-conditions) 同交通營辦商 | 公開 ETA 服務，供應情況同資料格式可能改變。 |
| [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | 按需要載入地圖，保留版權標示，遵守 HTTP 快取設定；唔會批量預載或下載離線地圖。 |
| [FOSSGIS Valhalla](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) | 低用量公開步行路線服務；設定頁有公開營運者聯絡電郵。 |
| [SunCalc](https://github.com/mourner/suncalc) | 本地計算太陽位置，唔需要外部 API。 |

呢個 Project 主要畀個人同屋企人低用量使用。歡迎了解同參考程式，但請唔好對公開版本或者上游公共服務進行自動化請求、壓力測試或大量使用。預設 routing 服務唔需要 API Key，但有使用限制，亦冇服務保證。

## 私隱同限制

設定、常用路線、手動儲存嘅位置同最近步行路線都儲存喺自己部機，冇額外加 Analytics 或追蹤功能。計算步行路線時會將起點同終點座標傳畀 routing 服務；地圖同 ETA 請求亦會直接傳畀相關供應商，而供應商可能保留請求紀錄。清除網站資料就會移除本地設定。

到站預報、步行時間同避曬建議全部係估算，唔保證完全準確。室內通道、升降機同道路變動都可能影響步行時間。實時 ETA 同 routing 依賴外部服務。暫時唔支援背景 ETA 監察、鎖屏倒數同通知；鐵路同渡輪亦唔喺現有範圍。

<details>
<summary>班次配對同營辦商資料限制</summary>

營辦商可能提供帶有備註嘅時間表班次。九巴、城巴、專線小巴同新大嶼山巴士嘅回應冇可靠嘅逐架車識別碼；程式會配對相同時間戳，或者唯一而清晰、相差最多兩分鐘嘅預報。較大變動或者配對有衝突時可能需要重新揀班次。港鐵巴士喺有資料時會提供巴士 ID。城巴冇提供服務類型 ID；如果唔同路線變體嘅後續車站有分別，但上車站序號、方向同目的地相同，程式會暫停顯示有歧義嘅 ETA。部分營辦商車站序號不一致亦可能令班次無法顯示。

</details>

## 鳴謝同授權

特別鳴謝 [見光死（Shade Chaser）](https://apps.apple.com/hk/app/id6799212924) 嘅開發者，為留多陣嘅巴士避曬建議功能帶來靈感。留多陣嘅避曬功能採用獨立實作。

多謝 [HK Independent Bus ETA](https://github.com/hkbus/hk-independent-bus-eta)、[HK Bus ETA](https://github.com/hkbus/hk-bus-eta) 同 [HK Bus Crawling](https://github.com/hkbus/hk-bus-crawling) 提供香港路線資料同營辦商整合參考。介面係獨立開發，使用 GPL-3.0-only 授權嘅 `hk-bus-eta` library 同獨立上游路線資料服務。

- [Valhalla](https://github.com/valhalla/valhalla)：MIT 授權 routing engine，透過公共服務使用。
- 地圖資料 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 授權；地圖操作使用 [Leaflet](https://leafletjs.com/)。
- [SunCalc](https://github.com/mourner/suncalc) 由 Volodymyr Agafonkin 開發，採用 [BSD 2-Clause 授權](public/licenses/suncalc.txt)。

App 原始碼及原創圖示採用 [GPL-3.0-only](LICENSE) 授權。

版本更新見 [CHANGELOG.md](CHANGELOG.md)。
