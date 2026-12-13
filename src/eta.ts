import type { BusRoute, DepartureInput, Stop } from './model.ts'

type Value = Record<string, unknown>
type BusEta = { rows: DepartureInput[]; sourceTime: number | null; note?: string; refreshMs?: number }

const object = (value: unknown): Value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid ETA object')
  return value as Value
}

const list = (value: unknown) => {
  if (!Array.isArray(value)) throw new Error('Invalid ETA list')
  return value.map(object)
}

const label = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const parseTime = (value: unknown) => Date.parse(label(value))
const sourceTime = (time: number) => Number.isFinite(time) ? time : null
const hkTime = (value: unknown) => Date.parse(label(value).replaceAll('/', '-').replace(' ', 'T') + '+08:00')
const normalized = (text: unknown) => label(text).toLowerCase().replace(/[\s()（）\-]/g, '')
const boundMatches = (bound: string, dir: unknown) => !!label(dir) && bound.includes(label(dir))

export function ctbVariantIsAmbiguous(item: BusRoute, stop: Stop, catalogue: BusRoute[]) {
  if (item.company !== 'ctb') return false
  const selected = item.route
  return catalogue.some(other => other.key !== item.key && other.company === 'ctb' &&
    other.route.route === selected.route && other.route.stops.ctb[stop.seq] === stop.id &&
    [...selected.bound.ctb].some(dir => other.route.bound.ctb.includes(dir)) &&
    (normalized(other.route.dest.zh) === normalized(selected.dest.zh) ||
      normalized(other.route.dest.en) === normalized(selected.dest.en)) &&
    JSON.stringify(other.route.stops.ctb.slice(stop.seq)) !== JSON.stringify(selected.stops.ctb.slice(stop.seq)))
}

export function parseOperatorEta(item: BusRoute, stop: Stop, input: unknown, now: number): BusEta {
  const data = object(input)
  const route = item.route
  const seq = stop.seq + 1
  if (item.company === 'kmb' || item.company === 'ctb') {
    const bound = route.bound[item.company]
    const entries = list(data.data).filter(row =>
      row.route === route.route && boundMatches(bound, row.dir) && Number(row.seq) === seq &&
      (item.company === 'kmb'
        ? String(row.service_type) === String(route.serviceType)
        : [row.dest_tc, row.dest_en].some((dest, lang) => {
          const expected = normalized(lang ? route.dest.en : route.dest.zh)
          return !!expected && normalized(dest) === expected
        })),
    )
    const generated = sourceTime(parseTime(data.generated_timestamp))
    const note = label(entries.find(row => !Number.isFinite(parseTime(row.eta)))?.rmk_tc)
    const rows = entries.map(row => {
      const arrival = parseTime(row.eta)
      const remark = label(row.rmk_tc) || label(row.rmk_en)
      if (item.company !== 'kmb') return { arrival, remark }
      const prepared = sourceTime(parseTime(row.data_timestamp))
      // KMB explicitly labels these rows as timetable departures, even when their ETA stays unchanged.
      const scheduled = /^(原定班次|預定班次|scheduled bus)$/i.test(remark)
      return { arrival, remark, sourceTime: scheduled ? generated ?? prepared : prepared }
    })
    if (item.company === 'kmb') return { rows, sourceTime: generated, note }
    const times = entries.map(row => parseTime(row.data_timestamp)).filter(Number.isFinite)
    return { rows, sourceTime: times.length ? Math.min(...times) : generated, note }
  }
  if (item.company === 'gmb') {
    const entries = list(data.data).filter(row =>
      Number(row.stop_seq) === seq && boundMatches(route.bound.gmb, Number(row.route_seq) === 1 ? 'O' : Number(row.route_seq) === 2 ? 'I' : ''),
    )
    return {
      rows: entries.filter(row => row.enabled === true).flatMap(row => list(row.eta).map(eta => ({
        arrival: parseTime(eta.timestamp), remark: label(eta.remarks_tc) || label(eta.remarks_en),
      }))),
      sourceTime: sourceTime(parseTime(data.generated_timestamp)),
      note: label(entries.find(row => row.enabled === false)?.description_tc),
    }
  }
  if (item.company === 'nlb') {
    const entries = list(data.estimatedArrivals)
    const times = entries.map(row => hkTime(row.generateTime)).filter(Number.isFinite)
    return {
      rows: entries.map(row => ({
        arrival: hkTime(row.estimatedArrivalTime),
        remark: String(row.departed) !== '1' || String(row.noGPS) === '1' ? '預定班次' : '',
      })),
      sourceTime: times.length ? Math.min(...times) : null,
      note: entries.length ? '' : label(data.message).split(/<br\s*\/?\s*>/i)[0],
    }
  }
  if (data.status !== undefined && String(data.status) !== '0') throw new Error('Invalid MTR Bus status')
  const entry = list(data.busStop).find(row => row.busStopId === stop.id)
  return {
    rows: entry ? list(entry.bus).map(row => {
      const rawSeconds = String(row.arrivalTimeInSecond) === '108000' ? row.departureTimeInSecond : row.arrivalTimeInSecond
      const seconds = rawSeconds === null || rawSeconds === '' ? NaN : Number(rawSeconds)
      return {
        arrival: Number.isFinite(seconds) && seconds >= 0 && seconds < 108000 ? now + seconds * 1000 : NaN,
        remark: [String(row.isDelayed) === '1' ? '延誤' : '', label(row.busRemark), String(row.isScheduled) === '1' ? '預定班次' : ''].filter(Boolean).join(' · '),
        providerId: label(row.busId) ? 'mtr:' + label(row.busId) : undefined,
      }
    }) : [],
    sourceTime: sourceTime(hkTime(data.routeStatusTime)),
    note: label(entry?.busStopRemark) || label(data.routeStatusRemarkTitle),
    refreshMs: Math.max(30, Number(data.appRefreshTimeInSecond) || 60) * 1000,
  }
}

export async function fetchBusEta(item: BusRoute, stop: Stop, signal: AbortSignal): Promise<BusEta> {
  const { route, company } = item
  const id = encodeURIComponent(stop.id)
  const number = encodeURIComponent(route.route)
  const endpoints = {
    kmb: 'https://data.etabus.gov.hk/v1/transport/kmb/eta/' + id + '/' + number + '/' + encodeURIComponent(route.serviceType),
    ctb: 'https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/' + id + '/' + number,
    gmb: 'https://data.etagmb.gov.hk/eta/route-stop/' + encodeURIComponent(route.gtfsId) + '/' + id,
    nlb: 'https://rt.data.gov.hk/v2/transport/nlb/stop.php?' +
      new URLSearchParams({ action: 'estimatedArrivals', routeId: route.nlbId, stopId: stop.id, language: 'zh' }),
    lrtfeeder: 'https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule',
  }
  const options = company === 'lrtfeeder' ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: 'zh', routeName: route.route }),
  } : {}
  const response = await fetch(endpoints[company], { ...options, signal, cache: 'no-store' })
  if (!response.ok) {
    const retry = response.headers.get('Retry-After')
    const retryMs = retry === null ? 0 : (Number.isFinite(Number(retry)) ? Number(retry) * 1000 : Date.parse(retry) - Date.now())
    throw Object.assign(new Error('ETA HTTP ' + response.status), { retryMs: response.status === 429 ? Math.max(60_000, retryMs || 0) : 0 })
  }
  return parseOperatorEta(item, stop, await response.json(), Date.now())
}
