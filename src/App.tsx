import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bookmark, BusFront, ChevronRight, CircleAlert, Footprints, LocateFixed, Lock, MapPin, Plus, Settings as SettingsIcon, Timer, Trash2, WifiOff } from 'lucide-react'
import { Countdown } from './Countdown'
import { TransportMap } from './Map'
import { nearbyStops, operators, readPreferences, routeCatalogue, routeStops, savePreferences, stopIdFromKey, stopKey } from './model'
import type { BusRoute, Favourite, Point, Stop, Trip } from './model'
import { RouteDetail, Routes } from './Routes'
import { LocationOptions, Modal, Settings } from './Settings'
import { useCatalogue, useEtaIdle, useNetwork, useOrigin, useStopPlan } from './state'
import { routingEnabled } from './walking'

type Page = 'countdown' | 'routes' | 'favourites'
type Panel = 'settings' | 'location' | 'pick' | 'map' | 'stops' | 'save' | 'delete'
const tabs = [
  { key: 'countdown', label: '倒數', Icon: Timer },
  { key: 'routes', label: '路線', Icon: BusFront },
  { key: 'favourites', label: '常用', Icon: Bookmark },
] as const
const readPage = (): Page => tabs.find(tab => '#' + tab.key === location.hash)?.key ?? 'countdown'
const noStops: Stop[] = []

export default function App() {
  const [prefs, setPrefs] = useState(readPreferences)
  const [stored, setStored] = useState(true)
  const [page, setPage] = useState(readPage)
  const [panel, setPanel] = useState<Panel>()
  const [label, setLabel] = useState('')
  const [deleting, setDeleting] = useState<Favourite>()
  const [tripRevision, setTripRevision] = useState(0)
  const { trip } = prefs
  const { db, error: catalogueError, retry } = useCatalogue()
  const online = useNetwork()
  const etaIdle = useEtaIdle()
  const geo = useOrigin(prefs.manualOrigin)
  const routes = useMemo(() => db ? routeCatalogue(db) : [], [db])
  const item = routes.find(route => route.key === trip.routeKey)
  const journeyStops = useMemo(() => db && item ? routeStops(item, db.stopList) : noStops, [db, item])
  const stops = useMemo(() => item ? journeyStops.filter(stop =>
    stop.seq < item.route.stops[item.company].length - 1 || item.route.stops[item.company].length === 1,
  ) : noStops, [journeyStops, item])
  const plan = useStopPlan(stops, geo.origin, trip)
  const sortedStops = useMemo(() => geo.origin
    ? nearbyStops(stops, geo.origin) : stops.map(stop => ({ stop, metres: null })), [stops, geo.origin])
  const markerStops = useMemo(() => {
    const nearby = sortedStops.filter(entry => entry.metres !== null && entry.metres <= 800).slice(0, 15).map(entry => entry.stop)
    if (plan.stop && !nearby.includes(plan.stop)) nearby.unshift(plan.stop)
    return nearby
  }, [sortedStops, plan.stop])

  useEffect(() => setStored(savePreferences(prefs)), [prefs])
  useEffect(() => {
    const html = document.documentElement
    const media = matchMedia('(prefers-color-scheme: dark)')
    const theme = () => {
      const dark = prefs.theme === 'system' ? media.matches : prefs.theme === 'dark'
      html.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#151716' : '#f5f7f3')
    }
    theme()
    media.addEventListener('change', theme)
    return () => media.removeEventListener('change', theme)
  }, [prefs.theme])
  useEffect(() => {
    const update = () => { setPage(readPage()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  const open = (destination: Page) => {
    setPage(destination)
    location.hash = destination
    window.scrollTo(0, 0)
  }
  const patchTrip = useCallback((patch: Partial<Trip>) => {
    setPrefs(previous => ({ ...previous, trip: { ...previous.trip, ...patch } }))
  }, [])
  function choose(item: BusRoute) {
    patchTrip({ routeKey: item.key, lockedStop: item.key === trip.routeKey ? trip.lockedStop : null })
    open('countdown')
  }
  const lockStop = useCallback((stop: Stop) => patchTrip({ lockedStop: stopKey(stop) }), [patchTrip])
  function useFavourite(favourite: Favourite) {
    const { routeKey, lockedStop, speed, walkOverride, buffer } = favourite
    setPrefs(previous => ({ ...previous, trip: { routeKey, lockedStop, speed, walkOverride, buffer } }))
    setTripRevision(revision => revision + 1)
    open('countdown')
  }
  function saveFavourite() {
    if (!label.trim() || !item) return
    const favourite = { ...trip, label: label.trim(), id: crypto.randomUUID() }
    setPrefs(previous => ({ ...previous, favourites: [...previous.favourites, favourite] }))
    setPanel(undefined)
    open('favourites')
  }
  function setOrigin(manualOrigin: Point | null) {
    setPrefs(previous => ({ ...previous, manualOrigin }))
    setPanel(undefined)
  }
  const close = () => setPanel(undefined)
  const geoLabels = { locating: '定位中…', ready: '位置已鎖定', approximate: '定位精度較低', denied: 'GPS 未授權', inaccurate: '定位未夠準確', unavailable: 'GPS 未能定位', manual: '手動位置' }
  const accuracy = geo.accuracy === undefined ? undefined : Math.ceil(geo.accuracy)
  const panelTitles = { settings: '設定', location: '出發位置', pick: '選擇出發位置', map: '車站及步行路線', stops: '選擇上車站', save: '儲存常用路線', delete: '刪除常用路線' }
  const savedRouteMissing = !!trip.routeKey && !!db && !item

  return <div className="app">
    <header className="topbar">
      <a className="brand" href="#countdown" aria-label="留多陣 LeaveNow 首頁">
        <img src={import.meta.env.BASE_URL + 'icon-mint.svg'} width="39" height="39" alt="" />
        <div><strong>留多陣</strong><span>LeaveNow</span></div>
      </a>
      <div className="header-actions">
        <button className="gps-pill" type="button" onClick={() => setPanel('location')} data-ready={geo.status === 'ready' || geo.status === 'manual'}><LocateFixed size={15} /> {geoLabels[geo.status]}{geo.status === 'ready' && ' · 約 ' + accuracy + ' 米'}</button>
        <button className="icon-action settings-button" type="button" aria-label="設定" onClick={() => setPanel('settings')}><SettingsIcon size={21} /></button>
      </div>
    </header>
    <main id="main">
      {!online && <div className="notice" role="status"><WifiOff size={16} /> 目前離線，到站預報暫停更新。</div>}
      {!stored && <div className="notice"><CircleAlert size={16} /> 呢部裝置暫時儲存唔到設定。</div>}
      {page === 'countdown' && <>
        {savedRouteMissing && <div className="notice"><CircleAlert size={16} /> 上次選擇嘅路線已更新，請重新選擇。</div>}
        <Countdown key={JSON.stringify([trip.routeKey, plan.stop && stopKey(plan.stop), tripRevision])} item={item}
          trip={trip} plan={plan} stops={stops} journeyStops={journeyStops} origin={geo.origin} location={geo.origin} online={online} etaIdle={etaIdle} catalogue={routes}
          openRoutes={() => open('routes')} openLocation={() => setPanel('location')} openSettings={() => setPanel('settings')}
          openStops={() => setPanel('stops')} expandMap={() => setPanel('map')} lockStop={lockStop} patchTrip={patchTrip}
          save={() => { setLabel(''); setPanel('save') }} loadingCatalogue={!db && !catalogueError} catalogueError={catalogueError} />
      </>}
      {page === 'routes' && <Routes routes={routes} db={db} origin={geo.origin} selected={trip.routeKey} choose={choose} openLocation={() => setPanel('location')} catalogueError={catalogueError} retry={retry} />}
      {page === 'favourites' && <section className="page favourites-page">
        <div className="page-heading"><h1>常用路線</h1><p>返工、返屋企，一撳就開始睇班次。</p></div>
        <div className="section-heading"><h2>已儲存</h2><span>{prefs.favourites.length} 條</span></div>
        {prefs.favourites.length ? <div className="favourite-list">
          {prefs.favourites.map(favourite => {
            const saved = routes.find(route => route.key === favourite.routeKey)
            return <article className="favourite card" key={favourite.id}>
              <div className="favourite-top"><h3><Bookmark size={15} /> {favourite.label}</h3><button type="button" className="icon-action" aria-label={'刪除 ' + favourite.label} onClick={() => { setDeleting(favourite); setPanel('delete') }}><Trash2 size={18} /></button></div>
              <button className="favourite-route" type="button" disabled={!saved} onClick={() => useFavourite(favourite)}>
                {saved ? <><span className="route-number">{saved.route.route}</span><RouteDetail item={saved} /><ChevronRight size={19} /></> : <span>{db ? '路線已更新，請重新選擇。' : '載入路線資料…'}</span>}
              </button>
              <div className="favourite-meta"><span><MapPin size={14} />{favourite.lockedStop ? (db?.stopList[stopIdFromKey(favourite.lockedStop)]?.name.zh ?? '指定車站') : '自動選站'}</span><span><Footprints size={14} />{favourite.walkOverride === null ? favourite.speed + ' 公里／小時' : '步行 ' + favourite.walkOverride + ' 分鐘'}</span><span><Timer size={14} />緩衝 {favourite.buffer} 分鐘</span></div>
            </article>
          })}
        </div> : <div className="empty favourite-empty card"><Bookmark size={32} /><strong>未有常用路線</strong><p>喺倒數頁儲存一條路線，下次可以一撳開啟。</p></div>}
        <button className="secondary add-favourite" onClick={() => item ? (setLabel(''), setPanel('save')) : open('routes')}><Plus size={19} />{item ? '儲存目前路線' : '選擇路線'}</button>
      </section>}
    </main>
    <nav className="bottom-nav" aria-label="主要導覽">
      <div className="nav-inner">
        {tabs.map(({ key, label, Icon }) => <a href={'#' + key} key={key} aria-current={page === key ? 'page' : undefined}
          onClick={event => { event.preventDefault(); open(key) }}><Icon size={21} /><span>{label}</span></a>)}
      </div>
    </nav>

    {panel && <Modal key={panel} title={panelTitles[panel]} close={close}>
      {panel === 'settings' && <Settings trip={trip} theme={prefs.theme} change={patchTrip} setTheme={theme => setPrefs(previous => ({ ...previous, theme }))} openLocation={() => setPanel('location')} />}
      {panel === 'location' && <LocationOptions manual={!!prefs.manualOrigin} setManual={() => setOrigin(null)}
        retry={() => { geo.retry(); close() }} pick={() => setPanel('pick')}
        approximateAccuracy={geo.status === 'approximate' ? accuracy : undefined}
        acceptApproximate={() => { geo.acceptApproximate(); close() }} />}
      {panel === 'pick' && <TransportMap origin={geo.origin} selected={plan.stop} expanded onPick={setOrigin} />}
      {panel === 'map' && <>
        <TransportMap origin={geo.origin} selected={plan.stop} stops={markerStops} walk={plan.walk} expanded onStop={lockStop} />
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={() => setPanel('location')}><LocateFixed size={17} /> 設定位置</button>
          {!!item && <button type="button" className="secondary" onClick={() => setPanel('stops')}><MapPin size={17} /> 選擇車站</button>}
        </div>
      </>}
      {panel === 'stops' && <>
        {item && <p className="panel-description">{operators[item.company]} · {item.route.route} 往 {item.route.dest.zh}</p>}
        <div className="modal-actions">
          <button className="secondary" type="button" onClick={() => { patchTrip({ lockedStop: null }); close() }}><LocateFixed size={17} /> 自動選站</button>
          {routingEnabled && <button className="secondary" type="button" onClick={() => { plan.retry(); close() }}>重試步行路線</button>}
        </div>
        <div className="stop-choices">
          {sortedStops.map(({ stop, metres }) => <button key={stopKey(stop)} type="button" aria-pressed={plan.stop && stopKey(plan.stop) === stopKey(stop)}
            onClick={() => { lockStop(stop); close() }}><MapPin size={17} /><span>{stop.name}<small>第 {stop.seq + 1} 站{metres !== null ? ' · 直線 ' + Math.round(metres) + ' 米' : ''}</small></span><Lock size={15} /></button>)}
          {!sortedStops.length && <p>呢條路線暫時冇可選車站。</p>}
        </div>
      </>}
      {panel === 'save' && <form className="form-stack" onSubmit={event => { event.preventDefault(); saveFavourite() }}>
        {!!item && <RouteDetail item={item} />}
        <label className="field">常用路線名稱<input value={label} required maxLength={28} onChange={event => setLabel(event.target.value)} placeholder="例如：返工、返屋企" autoFocus /></label>
        <button className="primary" type="submit">儲存路線</button>
      </form>}
      {panel === 'delete' && deleting && <div className="form-stack">
        <p>刪除「{deleting.label}」？</p>
        <button className="primary" type="button" onClick={() => { setPrefs(previous => ({ ...previous, favourites: previous.favourites.filter(entry => entry.id !== deleting.id) })); close() }}>刪除</button>
      </div>}
    </Modal>}
  </div>
}
