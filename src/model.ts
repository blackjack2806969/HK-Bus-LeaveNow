import type { Company, EtaDb, Location, RouteListEntry } from 'hk-bus-eta'

export type Point = Location
export type BusOperator = Extract<Company, 'kmb' | 'ctb' | 'gmb' | 'nlb' | 'lrtfeeder'>
export type BusRoute = { key: string; route: RouteListEntry; company: BusOperator; variant?: string }
export type Stop = { id: string; seq: number; name: string; point: Point }
export type Trip = {
  routeKey: string
  lockedStop: string | null
  speed: number
  walkOverride: number | null
  buffer: number
}
export type Favourite = Trip & { id: string; label: string }
export type Theme = 'system' | 'dark' | 'light'
export type Preferences = {
  trip: Trip
  favourites: Favourite[]
  manualOrigin: Point | null
  theme: Theme
}
export type DepartureInput = {
  arrival: number
  remark: string
  providerId?: string
  sourceTime?: number | null
}
export type Departure = DepartureInput & { id: string }
export const MINUTE = 60_000
export const STALE_AFTER = 90_000
export const operators = {
  kmb: '九巴／龍運',
  ctb: '城巴',
  gmb: '專線小巴',
  nlb: '新大嶼山巴士',
  lrtfeeder: '港鐵巴士',
} satisfies Record<BusOperator, string>

export const defaultTrip: Trip = { routeKey: '', lockedStop: null, speed: 4.5, walkOverride: null, buffer: 3 }
const defaults: Preferences = { trip: defaultTrip, favourites: [], manualOrigin: null, theme: 'system' }
const storageKey = 'hk-bus-leavenow:v1'

export function isPoint(value: unknown): value is Point {
  const point = value as Point | null | undefined
  return !!point && Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180
}

function readTrip(value?: Partial<Trip> | null): Trip {
  const { routeKey, lockedStop, speed, walkOverride, buffer } = value ?? defaultTrip
  return {
    routeKey: typeof routeKey === 'string' ? routeKey : '',
    lockedStop: typeof lockedStop === 'string' ? lockedStop : null,
    speed: typeof speed === 'number' && speed >= 0.5 && speed <= 25 ? speed : defaultTrip.speed,
    walkOverride: typeof walkOverride === 'number' && walkOverride >= 0 && walkOverride <= 180 ? walkOverride : null,
    buffer: typeof buffer === 'number' && buffer >= 0 && buffer <= 15 ? buffer : defaultTrip.buffer,
  }
}

export function readPreferences(storage?: Pick<Storage, "getItem">): Preferences {
  try {
    const value = JSON.parse((storage ?? localStorage).getItem(storageKey) ?? 'null') as Partial<Preferences> | null
    const favourites = Array.isArray(value?.favourites) ? value.favourites : []
    return {
      trip: readTrip(value?.trip),
      favourites: favourites.flatMap(entry => typeof entry?.id === 'string' && typeof entry.label === 'string'
        ? [{ ...readTrip(entry), id: entry.id, label: entry.label }]
        : []),
      manualOrigin: isPoint(value?.manualOrigin) ? value.manualOrigin : null,
      theme: value?.theme === 'light' || value?.theme === 'dark' ? value.theme : 'system',
    }
  } catch {
    return defaults
  }
}

export function savePreferences(value: Preferences, storage?: Pick<Storage, "setItem">) {
  try {
    const device = storage ?? localStorage
    device.setItem(storageKey, JSON.stringify(value))
  } catch {
    return false
  }
  return true
}

export function distance(a: Point, b: Point): number {
  const radians = Math.PI / 180
  const lat = (b.lat - a.lat) * radians
  const lng = (b.lng - a.lng) * radians
  const h = Math.sin(lat / 2) ** 2 + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(lng / 2) ** 2
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)))
}

export function routeCatalogue(db: EtaDb): BusRoute[] {
  const seen = new Set<string>()
  const routes: BusRoute[] = Object.entries(db.routeList).flatMap(([id, route]) => Object.keys(route.stops).flatMap(company => {
    if (!Object.hasOwn(operators, company)) return []
    const co = company as BusOperator
    const stops = route.stops[co]
    if (!Array.isArray(stops) || !stops.length) return []
    const signature = JSON.stringify([
      co, route.route, route.bound[co], String(route.serviceType), route.orig, route.dest,
      co === 'gmb' ? route.gtfsId : co === 'nlb' ? route.nlbId : null, stops,
    ])
    if (seen.has(signature)) return []
    seen.add(signature)
    return [{ key: JSON.stringify([id, co]), route, company: co }]
  })).sort((a, b) =>
    a.route.route.localeCompare(b.route.route, 'en', { numeric: true }) ||
    Number(a.route.serviceType) - Number(b.route.serviceType) ||
    a.route.dest.zh.localeCompare(b.route.dest.zh, 'zh-Hant-HK'),
  )
  const groups = new Map<string, BusRoute[]>()
  for (const item of routes) {
    const { route, company } = item
    const name = JSON.stringify([company, route.route, route.orig.zh, route.dest.zh, String(route.serviceType)])
    const others = groups.get(name) ?? []
    others.push(item)
    groups.set(name, others)
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    for (const item of group) {
      const ids = item.route.stops[item.company]
      const otherStops = new Set(group.filter(other => other !== item).flatMap(other => other.route.stops[other.company]))
      const via = ids.find(id => !otherStops.has(id) && db.stopList[id]?.name.zh)
      item.variant = via ? '經 ' + db.stopList[via].name.zh : '共 ' + ids.length + ' 站'
    }
  }
  return routes
}

export function routeStops(item: BusRoute, stopList: EtaDb['stopList']): Stop[] {
  const ids = item.route.stops[item.company]
  return ids.flatMap((id, seq) => {
    const stop = stopList[id]
    const point = stop?.location
    return isPoint(point)
      ? [{ id, seq, point, name: stop.name.zh || stop.name.en }]
      : []
  })
}

export const stopKey = (stop: Stop) => JSON.stringify([stop.id, stop.seq])

export function stopIdFromKey(key: string): string {
  try {
    const value = JSON.parse(key)
    return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : ''
  } catch {
    return ''
  }
}

export function nearbyStops(stops: Stop[], origin: Point) {
  return stops.map(stop => ({ stop, metres: distance(origin, stop.point) }))
    .sort((a, b) => a.metres - b.metres)
}

export function automaticCandidates(stops: Stop[], origin: Point) {
  const ranked = nearbyStops(stops, origin)
  const nearby = ranked.filter(stop => stop.metres <= 800)
  return (nearby.length ? nearby : ranked.slice(0, 1).filter(stop => stop.metres <= 2000))
    .slice(0, 3).map(({ stop }) => stop)
}

export const bufferValue = (minutes: number) => Math.min(15, Math.max(0, minutes))

export function leaveIn(arrival: number, walkSeconds: number, buffer: number, now: number) {
  return arrival - walkSeconds * 1000 - buffer * MINUTE - now
}

export function recommend(departures: Departure[], walk: number | null, buffer: number, now: number) {
  if (walk === null) return undefined
  return departures.find(departure => leaveIn(departure.arrival, walk, buffer, now) >= 0)
}

export function etaIsStale(updatedAt: number | null, now: number, online: boolean) {
  return updatedAt !== null && (!online || now - updatedAt >= STALE_AFTER)
}

const CANCELLED = /取消|停開|停駛|停驶|cancel|suspended|不會開出/i

export function usableDepartures(rows: DepartureInput[], now: number) {
  const seen = new Set<string>()
  return rows.filter(row => {
    if (!Number.isFinite(row.arrival) || row.arrival < now - MINUTE || row.arrival > now + 12 * 60 * MINUTE ||
        CANCELLED.test(row.remark)) return false
    const key = JSON.stringify([row.arrival, row.providerId ?? row.remark])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).sort((a, b) => a.arrival - b.arrival)
}

export function matchDepartures(previous: Departure[], incoming: DepartureInput[], now: number, makeId: () => string): Departure[] {
  const rows = usableDepartures(incoming, now)
  const exact = (row: DepartureInput, old: Departure) => row.providerId
    ? old.providerId === row.providerId
    : !old.providerId && old.arrival === row.arrival
  // Retire a known cancellation before a nearby prediction can inherit its ID.
  const cancelled = incoming.filter(row => CANCELLED.test(row.remark))
  const remaining = new Set(previous.filter(old => !cancelled.some(row => exact(row, old))))
  const matches = new Map<DepartureInput, Departure>()
  for (const row of rows) {
    const same = [...remaining].filter(old => exact(row, old))
    if (same.length === 1) {
      matches.set(row, same[0])
      remaining.delete(same[0])
    }
  }
  const unmatched = rows.filter(row => !matches.has(row) && !row.providerId)
  // shortcut: an ETA rank can change, so retain identity only when the time match is unambiguous.
  const close = (row: DepartureInput, old: Departure) => !old.providerId && Math.abs(old.arrival - row.arrival) <= 2 * MINUTE
  for (const row of unmatched) {
    const near = [...remaining].filter(old => close(row, old))
    if (near.length === 1 && unmatched.filter(other => close(other, near[0])).length === 1) {
      matches.set(row, near[0])
      remaining.delete(near[0])
    }
  }
  return rows.map(row => ({ ...row, id: matches.get(row)?.id ?? makeId() }))
}
