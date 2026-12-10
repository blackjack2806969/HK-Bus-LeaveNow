import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Crosshair, Frame, MapPin, Maximize2, Minus, Plus } from 'lucide-react'
import type { Point, Stop } from './model'
import { stopKey } from './model'
import type { Walk } from './walking'
import 'leaflet/dist/leaflet.css'

const centre = { lat: 22.3193, lng: 114.1694 }
const BUS_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="14" rx="3"/><path d="M5 11h14M8 18v2m8-2v2M8 15h.01m8 0h.01"/></svg>'

type Props = {
  origin?: Point | null
  selected?: Stop
  stops?: Stop[]
  walk?: Walk
  onStop?: (stop: Stop) => void
  onExpand?: () => void
  onPick?: (point: Point) => void
  expanded?: boolean
}
const emptyStops: Stop[] = []

export function TransportMap({ origin, selected, stops = emptyStops, walk, onStop, onExpand, onPick, expanded }: Props) {
  const element = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const features = useRef<L.LayerGroup | null>(null)
  const [tilesUnavailable, setTilesUnavailable] = useState(false)

  useEffect(() => {
    // Leaflet's zoom transition fallback can fire after a removed map loses its panes.
    const instance = L.map(element.current!, {
      zoomControl: false, attributionControl: false, scrollWheelZoom: false, zoomSnap: 0.5, zoomAnimation: false,
    })
      .setView(origin ?? selected?.point ?? centre, origin || selected ? 16 : 12)
    map.current = instance
    features.current = L.layerGroup().addTo(instance)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      keepBuffer: 1,
    }).on('tileerror', () => setTilesUnavailable(true)).on('tileload', () => setTilesUnavailable(false)).addTo(instance)
    let measured = false
    const resize = new ResizeObserver(([entry]) => {
      if (!entry.contentRect.width || !entry.contentRect.height) return
      instance.invalidateSize()
      if (!measured && !onPick) fit(!!expanded)
      measured = true
    })
    resize.observe(element.current!)
    return () => {
      resize.disconnect()
      instance.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const layer = features.current
    if (!layer) return
    layer.clearLayers()
    if (walk?.path.length) {
      L.polyline(walk.path, { color: '#173d30', weight: 9, opacity: .87, interactive: false }).addTo(layer)
      L.polyline(walk.path, { color: '#a2f3c3', weight: 5, opacity: 1, interactive: false }).addTo(layer)
    }
    if (origin && !onPick) {
      L.marker(origin, {
        icon: L.divIcon({ className: 'map-origin', iconSize: [19, 19] }),
        interactive: false,
        keyboard: false,
      }).addTo(layer)
    }
    for (const stop of stops) {
      const active = selected && stopKey(selected) === stopKey(stop)
      const size = active ? 32 : 26
      L.marker(stop.point, {
        title: (active ? '已選車站：' : '選擇車站：') + stop.name,
        keyboard: true,
        zIndexOffset: active ? 100 : 0,
        icon: L.divIcon({ className: 'map-stop' + (active ? ' selected' : ''), html: BUS_SVG, iconSize: [size, size] }),
      }).on('click', () => onStop?.(stop)).addTo(layer)
    }
  }, [walk, origin, selected, stops, onStop, onPick])

  function fit(includeStops = false) {
    const instance = map.current
    if (!instance || !element.current?.clientWidth || !element.current.clientHeight) return
    if (onPick) {
      instance.setView(origin ?? selected?.point ?? centre, 16)
      return
    }
    const points = walk?.path.length ? [...walk.path, ...(origin ? [origin] : []), ...(selected ? [selected.point] : [])] :
      [origin, selected?.point].filter((point): point is Point => !!point)
    if (includeStops) points.push(...stops.map(stop => stop.point))
    if (points.length >= 2) instance.fitBounds(L.latLngBounds(points), { padding: [33, 30], maxZoom: 17 })
    else if (points.length) instance.setView(points[0], 16)
  }

  useEffect(() => {
    if (!onPick) fit(!!expanded)
  }, [origin, selected, walk])

  return <div className={'map-frame' + (expanded ? ' map-expanded' : '')}>
    <div className="map-canvas" ref={element} aria-label={onPick ? '移動地圖選擇出發位置' : '車站及步行路線地圖'} />
    {onPick && <MapPin className="map-centre-pin" size={31} aria-hidden="true" />}
    <div className="map-legend">{tilesUnavailable ? '底圖暫時未能載入' : <><MapPin size={13} />{onPick ? '移動地圖選擇位置' : '車站地圖'}</>}</div>
    <div className="map-controls">
      {onExpand && <button type="button" aria-label="放大地圖" onClick={onExpand}><Maximize2 size={16} /></button>}
      {expanded && <>
        <button type="button" aria-label="放大" onClick={() => map.current?.zoomIn()}><Plus size={17} /></button>
        <button type="button" aria-label="縮小" onClick={() => map.current?.zoomOut()}><Minus size={17} /></button>
        {!onPick && <button type="button" aria-label="顯示完整步行路線" onClick={() => fit()}><Frame size={17} /></button>}
      </>}
      <button type="button" aria-label="以出發位置置中" onClick={() => {
        const instance = map.current
        if (instance) instance.setView(origin ?? selected?.point ?? centre, instance.getZoom())
      }}><Crosshair size={17} /></button>
    </div>
    <div className="map-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a><span> · </span><a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">修正地圖</a></div>
    {onPick && <button className="primary pick-position" type="button" onClick={() => {
      const point = map.current?.getCenter()
      if (point) onPick({ lat: point.lat, lng: point.lng })
    }}><MapPin size={17} /> 使用呢個位置</button>}
  </div>
}
