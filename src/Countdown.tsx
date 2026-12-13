import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Bookmark, BusFront, ChevronRight, CircleAlert, Clock3, Footprints, MapPin, Minus, Plus, RefreshCw, Shield, Timer } from 'lucide-react'
import { ctbVariantIsAmbiguous } from './eta'
import { bufferValue, etaIsStale, leaveIn, MINUTE, nearbyStops, recommend, stopKey } from './model'
import type { BusRoute, Departure, Point, Stop, Trip } from './model'
import { TransportMap } from './Map'
import { RouteDetail } from './Routes'
import { ShadeCard } from './ShadeCard'
import { useEta, useEtaIdle, useStopPlan } from './state'

const timeFormat = new Intl.DateTimeFormat('zh-HK', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Hong_Kong' })
const formatTime = (value: number) => timeFormat.format(value)
const minutes = (seconds: number | null) => seconds === null ? '—' : String(Math.ceil(seconds / 60))
const formatDistance = (metres: number) => metres < 1000 ? metres + ' 米' : (metres / 1000).toFixed(1) + ' 公里'

function useClock() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    let timer: ReturnType<typeof setInterval>
    const visibility = () => {
      clearInterval(timer)
      if (document.hidden) return
      tick()
      timer = setInterval(tick, 1000)
    }
    document.addEventListener('visibilitychange', visibility)
    visibility()
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  return now
}

type Plan = ReturnType<typeof useStopPlan>

export function Countdown({ item, trip, plan, stops, journeyStops, origin, location, online, etaIdle, catalogue, openRoutes, openLocation, openSettings, openStops, expandMap, lockStop, patchTrip, save, loadingCatalogue, catalogueError }: {
  item?: BusRoute
  trip: Trip
  plan: Plan
  stops: Stop[]
  journeyStops: Stop[]
  origin: Point | null
  location: Point | null
  online: boolean
  etaIdle: ReturnType<typeof useEtaIdle>
  catalogue: BusRoute[]
  openRoutes: () => void
  openLocation: () => void
  openSettings: () => void
  openStops: () => void
  expandMap: () => void
  lockStop: (stop: Stop) => void
  patchTrip: (patch: Partial<Trip>) => void
  save: () => void
  loadingCatalogue: boolean
  catalogueError: boolean
}) {
  const { stop, walk } = plan
  const nearby = useMemo(() => origin ? nearbyStops(stops, origin).filter(entry => entry.metres <= 800).slice(0, 10).map(entry => entry.stop) : [], [stops, origin])
  const markers = useMemo(() => stop && !nearby.some(entry => stopKey(entry) === stopKey(stop)) ? [stop, ...nearby] : nearby, [nearby, stop])
  const blocked = useMemo(() => !!item && !!stop && ctbVariantIsAmbiguous(item, stop, catalogue), [item, stop, catalogue])
  const { paused, resumedAt, isIdle, resume } = etaIdle
  const eta = useEta(item, stop, blocked, paused, isIdle)
  const now = useClock()
  const [selection, setSelection] = useState<Departure>()
  const [manual, setManual] = useState(false)
  const awaitingResume = eta.updatedAt !== null && eta.updatedAt < resumedAt
  const stale = paused || awaitingResume || etaIsStale(eta.updatedAt, now, online) || etaIsStale(eta.sourceTime, now, online)
  const current = online && !blocked && !stale && eta.updatedAt !== null
  const walkSeconds = trip.walkOverride === null ? walk?.seconds ?? null : trip.walkOverride * 60
  const upcoming = eta.departures.filter(departure => departure.arrival >= now - MINUTE)
  const isFresh = (departure: Departure) => departure.sourceTime !== null && !etaIsStale(departure.sourceTime ?? null, now, online)
  const available = upcoming.filter(isFresh)
  const recommended = current ? recommend(available, walkSeconds, trip.buffer, now) : undefined
  const selected = selection && eta.departures.find(departure => departure.id === selection.id)
  const selectedStale = !!selected && !isFresh(selected)
  const unavailable = blocked || !online || stale || (eta.error && !current) ||
    selectedStale || (upcoming.length > 0 && !available.length)
  const temporaryFailure = eta.error && current && !unavailable
  const lostSelection = current && !!selection && !selected
  const target = current && !unavailable ? selected ?? (selection ? undefined : recommended ?? available[0]) : undefined
  const remaining = target && walkSeconds !== null ? leaveIn(target.arrival, walkSeconds, trip.buffer, now) : null
  const next = (remaining !== null && remaining < 0) || lostSelection || selectedStale ? recommended : undefined

  useEffect(() => {
    if (current && !selection && recommended) setSelection(recommended)
  }, [current, selection, recommended])

  const tooLate = target && walkSeconds !== null && target.arrival < now + walkSeconds * 1000
  const status = !item ? '揀條路線先' :
    !stop && plan.routing === 'loading' ? '計算步行路線…' :
    !stop ? '請選擇車站' :
    paused ? '已暫停更新' :
    awaitingResume && online && !eta.error ? '更新到站預報…' :
    unavailable ? 'ETA 資料未能更新' :
    eta.loading ? '更新到站預報…' :
    lostSelection ? '呢班車暫時冇預報' :
    !target ? '暫時未有班次' :
    remaining === null ? '需要步行時間' :
    tooLate ? '趕唔切呢班車' :
    remaining <= 30_000 ? '立即出門' :
    remaining <= 120_000 ? '準備出門' : '仲可以留多'

  const warning = unavailable || temporaryFailure || lostSelection || (remaining !== null && remaining <= 120_000)
  const seconds = remaining === null ? null : Math.max(0, Math.ceil(remaining / 1000))
  const showClock = seconds !== null && !tooLate
  const clock = showClock ? String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0') : '—:—'
  const angle = showClock ? Math.min(100, Math.max(1, seconds / 900 * 100)) : 0
  const routeSource = walk ? walk.cached || !online ? '已快取步行路線' : '步行路線' : origin && stop ? '只顯示直線距離' : ''
  const distanceLabel = walk ? formatDistance(walk.metres) :
    origin && stop ? formatDistance(nearbyStops([stop], origin)[0].metres) : ''

  let help = target && walkSeconds !== null ? (remaining! < 0 && !tooLate
    ? '已不足預留緩衝，建議改搭下一班。'
    : tooLate ? '預計行到車站時，巴士已經開出。' : '最遲 ' + formatTime(target.arrival - walkSeconds * 1000 - trip.buffer * MINUTE) + ' 出門') : ''
  if (!item) help = loadingCatalogue ? '載入香港巴士路線…' : catalogueError ? '去路線頁重試載入資料。' : '選好方向後，就可以計算出門時間。'
  else if (!online) help = '而家離線。恢復連線後會重新更新。'
  else if (blocked) help = '營辦商未能分辨呢個站嘅服務變體。請另選車站。'
  else if (unavailable) help = '暫停倒數，等候新嘅到站預報。'
  else if (!stop && plan.routing !== 'loading') help = origin ? '請從路線車站清單選擇上車站。' : '設定出發位置，或者直接揀車站。'
  else if (target && walkSeconds === null) help = '輸入步行分鐘，就可以開始倒數。'

  function chooseDeparture(departure: Departure, isManual: boolean) {
    setSelection(departure)
    setManual(isManual)
  }

  return <section className="page countdown-page" aria-label="出門倒數">
    <button className="trip-route card" type="button" onClick={openRoutes}>
      {item ? <><span className="route-number prominent">{item.route.route}</span><RouteDetail item={item} /><ChevronRight size={21} /></> :
        <><span className="route-number prominent"><BusFront size={25} /></span><div className="route-detail"><strong>選擇巴士路線</strong><small>路線編號或目的地</small></div><ChevronRight size={21} /></>}
    </button>

    <div className="map-card card">
      <TransportMap origin={location} selected={stop} stops={markers} walk={walk} onStop={lockStop} onExpand={expandMap} />
      {item && <button className="stop-row" type="button" onClick={openStops}>
        <span className="square-icon"><MapPin size={18} /></span>
        <span><small>上車站{plan.locked ? ' · 已鎖定' : stop ? ' · 自動選站' : ''}</small><strong>{stop?.name ?? (plan.routing === 'loading' ? '搜尋合適嘅車站…' : '選擇上車站')}</strong>
          {routeSource && <small>{routeSource} · {distanceLabel}{walk ? ' · ' + minutes(walk.seconds) + ' 分鐘' : ''}</small>}</span>
        <ChevronRight size={18} />
      </button>}
      {!location && <button className="location-link" onClick={openLocation}><MapPin size={15} /> 設定出發位置 <ChevronRight size={16} /></button>}
    </div>

    {paused && <div className="notice"><span role="status">長時間未有操作，已暫停更新。</span>
      <button className="secondary" type="button" onClick={() => {
        if (selection && selection.arrival < now) setSelection(undefined)
        resume()
      }}>繼續更新</button>
    </div>}
    <div className={'countdown-card card' + (warning ? ' warning' : '')}>
      <div className="countdown-head"><span><Timer size={16} /> 幾時出門</span>{eta.updatedAt && <small className="timemark"><span />{paused ? '舊資料' : unavailable || eta.error ? '上次' : '更新'} {formatTime(eta.updatedAt)}</small>}</div>
      <div className="countdown-dial">
        <svg className="dial-progress" viewBox="0 0 200 200" aria-hidden="true">
          <circle className="dial-track" cx="100" cy="100" r="94" />
          <circle className="dial-value" cx="100" cy="100" r="94" pathLength="100" strokeDasharray={angle + ' 100'} visibility={angle ? 'visible' : 'hidden'} />
        </svg>
        <div className="dial-inner">
          <div className="dial-title" role="status">{status}</div>
          <div className="dial-time" role="timer" aria-label={showClock ? Math.floor(seconds / 60) + ' 分 ' + seconds % 60 + ' 秒' : '未有倒數'}>{clock}</div>
          <div className="dial-unit">{showClock ? '分鐘　／　秒' : '出門倒數'}</div>
        </div>
      </div>
      {temporaryFailure && <p className="countdown-help" role="status"><CircleAlert size={15} /> 更新暫時失敗</p>}
      {help && <p className="countdown-help">{warning && <CircleAlert size={15} />}{help}</p>}
      {!!next && next.id !== target?.id && <button type="button" className="secondary next-button" onClick={() => chooseDeparture(next, false)}>改搭 {formatTime(next.arrival)} 班次 <ArrowRight size={16} /></button>}
      {item && stop && walkSeconds === null && !blocked && <button type="button" className="secondary next-button" onClick={openSettings}>設定步行時間 <ArrowRight size={16} /></button>}
      <div className="trip-metrics">
        <div className="metric"><span><Clock3 size={14} /> 巴士到站</span><strong>{target ? Math.max(0, Math.ceil((target.arrival - now) / MINUTE)) : '—'} <small>分鐘</small></strong></div>
        <button type="button" className="metric metric-button" onClick={openSettings}><span><Footprints size={15} /> {trip.walkOverride !== null ? '手動步行' : walk?.cached || (walk && !online) ? '快取步行' : '步行時間'}</span><strong>{minutes(walkSeconds)} <small>分鐘</small></strong></button>
        <div className="metric"><span><Shield size={14} /> 緩衝</span><div className="buffer">
          <button type="button" aria-label="減少緩衝時間" disabled={trip.buffer <= 0} onClick={() => patchTrip({ buffer: bufferValue(trip.buffer - 1) })}><Minus size={15} /></button>
          <strong>{trip.buffer}<small> 分</small></strong>
          <button type="button" aria-label="增加緩衝時間" disabled={trip.buffer >= 15} onClick={() => patchTrip({ buffer: bufferValue(trip.buffer + 1) })}><Plus size={15} /></button>
        </div></div>
      </div>
    </div>

    {item && stop && <ShadeCard item={item} boarding={stop} stops={journeyStops}
      departure={target && target.arrival >= now ? target : undefined} />}

    {item && <div className="departures">
      <div className="section-heading"><h2>即將到站</h2><div>
        <button type="button" className="text-button" onClick={save}><Bookmark size={16} /> 儲存常用</button>
        {stop && !blocked && !paused && <button type="button" className="icon-action" aria-label="更新到站預報" onClick={eta.refresh}><RefreshCw size={17} /></button>}
      </div></div>
      {!!upcoming.length && <div className="card departures-list">
        {upcoming.map(departure => {
          const active = selection?.id === departure.id || (!selection && target?.id === departure.id)
          const fresh = current && isFresh(departure)
          const safe = walkSeconds !== null && leaveIn(departure.arrival, walkSeconds, trip.buffer, now) >= 0
          return <button type="button" className={'departure-row' + (active ? ' active' : '')} disabled={!fresh}
            key={departure.id} aria-pressed={active} onClick={() => chooseDeparture(departure, true)}>
            <div><strong>{formatTime(departure.arrival)}</strong>{departure.remark && <small>{departure.remark}</small>}</div>
            <div>{!fresh ? '未更新' : active && manual ? '已選擇' : recommended?.id === departure.id ? '建議班次' : active ? '已選擇' : walkSeconds !== null && !safe ? '緩衝不足' : ''}</div>
            <span><b>{Math.max(0, Math.ceil((departure.arrival - now) / MINUTE))}</b> 分鐘</span>
          </button>
        })}
      </div>}
      {!upcoming.length && <div className="empty card">{!stop ? '選擇車站後會顯示班次。' : unavailable ? '未有可用嘅到站預報。' :
        eta.loading ? '正在取得巴士到站預報…' : eta.note || '暫時未有班次。'}</div>}
    </div>}
  </section>
}
