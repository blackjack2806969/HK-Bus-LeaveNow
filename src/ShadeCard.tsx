import { memo, useMemo, useState } from 'react'
import { ChevronDown, Moon, Sun } from 'lucide-react'
import { MINUTE, stopKey } from './model'
import type { BusRoute, Departure, Stop } from './model'
import { downstreamStops, estimateShade } from './shade'

const storageKey = 'hk-bus-leavenow:alighting:v1'
const recommendations = {
  left: '建議坐左邊',
  right: '建議坐右邊',
  even: '左右分別不大',
  night: '日落後，無需避曬',
}
const exposureLabels = {
  left: '左邊較曬',
  right: '右邊較曬',
  even: '左右相若',
  night: '夜間',
}
type Prediction = NonNullable<ReturnType<typeof estimateShade>>

function SeatingDiagram({ prediction }: { prediction: Prediction }) {
  const recommendation = prediction.recommendation
  return <div className="shade-diagram">
    <div className="shade-bus">
      <span>↑ 車頭</span>
      <svg viewBox="0 0 92 108" role="img" aria-label="巴士座位示意圖，車頭向上，左邊同右邊各一排座位">
        <rect className="shade-bus-shell" x="10" y="3" width="72" height="102" rx="18" />
        <path className="shade-bus-shell" d="M18 24Q46 15 74 24M18 90h56" fill="none" />
        {(['left', 'right'] as const).map((side, index) =>
          <g className={recommendation === side ? 'shade-seat preferred' :
            recommendation === 'left' || recommendation === 'right' ? 'shade-seat exposed' : 'shade-seat'} key={side}>
            {[34, 52, 70].map(y => <rect key={y} x={22 + index * 30} y={y} width="18" height="13" rx="3" />)}
          </g>)}
      </svg>
      <span>左邊 · 右邊</span>
    </div>
    {prediction.sunDirection !== null ? <div className="shade-sun">
      <svg viewBox="0 0 90 90" aria-hidden="true">
        <circle cx="45" cy="45" r="27" className="shade-compass" />
        <path d="M45 55V29m-6 7 6-7 6 7" className="shade-forward" />
        <g transform={`rotate(${prediction.sunDirection} 45 45)`} className="shade-sun-ray">
          <path d="M45 33V19" />
          <circle cx="45" cy="14" r="5" />
        </g>
      </svg>
      <span>首段有日照嘅方向</span>
    </div> : <div className="shade-sun"><Moon size={26} /><span>夜間</span></div>}
  </div>
}

export const ShadeCard = memo(function ShadeCard({ item, boarding, stops, departure }: {
  item: BusRoute
  boarding: Stop
  stops: Stop[]
  departure?: Departure
}) {
  const tripKey = JSON.stringify([item.key, stopKey(boarding)])
  const [alightingKey, setAlightingKey] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
      return saved?.tripKey === tripKey && typeof saved.stop === 'string' ? saved.stop : ''
    } catch {
      return ''
    }
  })
  const downstream = useMemo(() => downstreamStops(stops, boarding.seq), [stops, boarding.seq])
  const terminalSeq = item.route.stops[item.company].length - 1
  const terminalName = downstream.find(stop => stop.seq === terminalSeq)?.name || item.route.dest.zh || item.route.dest.en
  const alighting = downstream.find(stop => stop.seq !== terminalSeq && stopKey(stop) === alightingKey)

  // Keep the actual ETA and recompute only when it shifts materially or the departure changes.
  const [boardingEta, setBoardingEta] = useState(departure)
  if (departure && (!boardingEta || departure.id !== boardingEta.id || Math.abs(departure.arrival - boardingEta.arrival) >= MINUTE)) {
    setBoardingEta(departure)
  }
  const at = boardingEta?.arrival
  const end = alighting?.seq ?? terminalSeq
  const journeyMinutes = Number(item.route.jt)
  const cachedPrediction = useMemo(() => at === undefined ? null : estimateShade(stops, boarding.seq, end, at, journeyMinutes),
    [stops, boarding.seq, end, at, journeyMinutes])
  const prediction = departure ? cachedPrediction : null

  function selectAlighting(value: string) {
    setAlightingKey(value)
    try {
      localStorage.setItem(storageKey, JSON.stringify({ tripKey, stop: value }))
    } catch {
      // Keep the current selection usable when device storage is disabled.
    }
  }

  return <details className="shade-card card">
    <summary className="shade-summary">
      <span>{prediction?.recommendation === 'night' ? <Moon size={18} /> : <Sun size={18} />} 避曬建議</span>
      <strong>{prediction ? recommendations[prediction.recommendation] : '暫未能計算'}</strong>
      <ChevronDown size={17} className="shade-chevron" />
    </summary>
    <div className="shade-body">
      <label className="shade-stop">落車站
        <select value={alighting ? stopKey(alighting) : ''} onChange={event => selectAlighting(event.target.value)}>
          {downstream.filter(stop => stop.seq !== terminalSeq).map(stop =>
            <option key={stopKey(stop)} value={stopKey(stop)}>第 {stop.seq + 1} 站 · {stop.name}</option>)}
          <option value="">{terminalName}</option>
        </select>
      </label>
      <p className="shade-range">預測範圍：上車站至{alighting?.name ?? terminalName}</p>
      {prediction ? <>
        <SeatingDiagram prediction={prediction} />
        <small>座位只作示意，各車款佈局或有不同。</small>
        {prediction.leftShare !== null && <div className="shade-shares">
          <span>左邊 <strong>{prediction.leftShare}%</strong></span>
          <span>右邊 <strong>{100 - prediction.leftShare}%</strong></span>
          <small>兩邊估算日照強度嘅比例，已按各段行車時間加權。</small>
        </div>}
        <div className="shade-timeline">
          <strong>沿途日照</strong>
          <div className="shade-track" role="img" aria-label={prediction.timeline.map(part => exposureLabels[part.side]).join('、')}>
            {prediction.timeline.map(({ side, duration }, index) =>
              <span key={index} className={'shade-' + side} style={{ flexGrow: duration }} title={exposureLabels[side]} />)}
          </div>
          <div className="shade-legend">{Object.entries(exposureLabels).map(([side, label]) =>
            <span key={side}><i className={'shade-' + side} />{label}</span>)}</div>
        </div>
      </> : <p className="shade-range">{!departure ? '需要有效嘅到站預報先可以估算。' : '呢段路線嘅車站座標不足，未能估算。'}</p>}
      <p className="shade-limit">根據太陽位置及預計行車方向估算，未計算建築物遮蔭、天氣及車窗隔熱效果。</p>
      <p className="shade-limit">以車站之間嘅直線估算方向及行車時間，實際路形同時間可能有出入。</p>
    </div>
  </details>
})
