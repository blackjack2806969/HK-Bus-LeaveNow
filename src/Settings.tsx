import { useEffect, useRef, useState } from 'react'
import { Crosshair, ExternalLink, MapPin, Navigation, Smartphone, X } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'
import type { Theme, Trip } from './model'
import { routingContact, routingEnabled } from './walking'

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const element = useRef<HTMLDialogElement>(null)
  useEffect(() => { element.current?.showModal() }, [])
  return <dialog ref={element} className="modal" aria-labelledby="modal-title" onCancel={event => { event.preventDefault(); close() }} onClick={event => {
    if (event.target === event.currentTarget) close()
  }}>
    <div className="modal-inner">
      <div className="modal-head"><h2 id="modal-title">{title}</h2><button type="button" className="icon-action" aria-label="關閉" onClick={close}><X size={23} /></button></div>
      {children}
    </div>
  </dialog>
}

export function Settings({ trip, theme, change, setTheme, openLocation }: {
  trip: Trip
  theme: Theme
  change: (patch: Partial<Trip>) => void
  setTheme: (theme: Theme) => void
  openLocation: () => void
}) {
  const speeds = [3, 4.5, 5.5]
  const [custom, setCustom] = useState(!speeds.includes(trip.speed))
  const [speed, setSpeed] = useState(String(trip.speed))
  const [override, setOverride] = useState(trip.walkOverride === null ? '' : String(trip.walkOverride))
  const [saved, setSaved] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    change({ speed: Number(speed), walkOverride: override === '' ? null : Number(override) })
    setSaved(true)
  }
  return <>
    <form className="form-stack" onSubmit={submit} onChange={() => setSaved(false)}>
      <label htmlFor="speed">步行速度</label>
      <select id="speed" value={custom ? 'custom' : speed} onChange={event => {
        setCustom(event.target.value === 'custom')
        if (event.target.value !== 'custom') setSpeed(event.target.value)
      }}>
        <option value="3">慢行 · 3 公里／小時</option>
        <option value="4.5">一般 · 4.5 公里／小時</option>
        <option value="5.5">快行 · 5.5 公里／小時</option>
        <option value="custom">自訂速度</option>
      </select>
      {custom && <label className="field">自訂（公里／小時）<input type="number" min="0.5" max="25" step="0.1" inputMode="decimal" required value={speed} onChange={event => setSpeed(event.target.value)} /></label>}
      <label className="field">手動步行時間（分鐘）<input type="number" min="0" max="180" step="1" inputMode="numeric" placeholder="留空使用自動計算" value={override} onChange={event => setOverride(event.target.value)} /></label>
      <small>可以計埋等升降機、行天橋或者離開屋苑嘅時間。</small>
      <button className="primary" type="submit">儲存步行設定</button>
      {saved && <span className="success" role="status">已儲存</span>}
    </form>
    <div className="form-stack settings-section">
      <label htmlFor="theme">外觀</label>
      <select id="theme" value={theme} onChange={event => setTheme(event.target.value as Theme)}>
        <option value="system">跟隨裝置</option><option value="dark">深色</option><option value="light">淺色</option>
      </select>
      <button className="secondary" type="button" onClick={openLocation}><MapPin size={17} /> 設定出發位置</button>
    </div>
    <div className="settings-section">
      <h3><Smartphone size={17} /> 將留多陣加入主畫面</h3>
      <p>Android（Chrome）：開啟瀏覽器選單，揀「安裝應用程式」或「加到主畫面」。</p>
      <p>iPhone（Safari）：撳「分享」，揀「加入主畫面」，確認名稱「留多陣」，再撳「加入」。</p>
    </div>
    <div className="settings-section">
      <h3>私隱及資料來源</h3>
      <p>常用路線、設定同手動位置只儲存在呢部裝置。自動搵步行路線時，出發同車站座標會傳俾 FOSSGIS Valhalla；佢哋可能會記錄請求。</p>
      {!routingEnabled && <p>呢個網站未啟用自動步行路線。請手動輸入步行時間。</p>}
      {routingEnabled && <p>網站聯絡 <a href={'mailto:' + routingContact}>{routingContact}</a></p>}
      <p><a href="https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/" target="_blank" rel="noreferrer">步行服務使用條款 <ExternalLink size={13} /></a></p>
      <p><a href="https://github.com/blackjack2806969/HK-Bus-LeaveNow" target="_blank" rel="noreferrer">原始碼及授權 <ExternalLink size={13} /></a></p>
    </div>
  </>
}

export function LocationOptions({ manual, setManual, retry, pick, approximateAccuracy, acceptApproximate }: {
  manual: boolean
  setManual: () => void
  retry: () => void
  pick: () => void
  approximateAccuracy?: number
  acceptApproximate: () => void
}) {
  return <div className="form-stack">
    <p>GPS 定位後會鎖定出發位置。你可以重新定位，或者喺地圖揀位置。手動位置會儲存在呢部裝置。</p>
    <p>室內定位可能冇咁準。iPhone 如有需要，請喺定位權限開啟「精確位置」。顯示嘅米數係裝置估算嘅誤差範圍。</p>
    {approximateAccuracy !== undefined && <p>定位精度較低，裝置估算誤差約 {approximateAccuracy} 米。請確認呢個位置適唔適合做出發點。</p>}
    {routingEnabled && <p>計算步行路線時，出發同車站座標會傳俾 FOSSGIS Valhalla。</p>}
    {approximateAccuracy !== undefined && <button type="button" className="primary" onClick={acceptApproximate}><Crosshair size={17} /> 使用此位置</button>}
    <button type="button" className={approximateAccuracy === undefined ? 'primary' : 'secondary'} onClick={pick}><MapPin size={17} /> 手動揀位置</button>
    <button type="button" className="secondary" onClick={manual ? setManual : retry}>
      {manual ? <Navigation size={17} /> : <Crosshair size={17} />}{manual ? '轉用 GPS 定位' : '重新定位'}
    </button>
  </div>
}
