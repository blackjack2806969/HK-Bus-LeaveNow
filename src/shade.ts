import { getPosition } from 'suncalc'
import { distance, MINUTE } from './model.ts'
import type { Point, Stop } from './model.ts'

const rad = Math.PI / 180
type Exposure = 'left' | 'right' | 'even' | 'night'
type SolarPosition = { azimuth: number; altitude: number }

export const compass = (degrees: number) => ((degrees % 360) + 360) % 360

export function solarPosition(at: Date, point: Point): SolarPosition {
  const { azimuth, altitude } = getPosition(at, point.lat, point.lng)
  // SunCalc 2 reports degrees clockwise from north, unlike SunCalc 1.
  return { azimuth: compass(azimuth), altitude }
}

export function sideExposure(heading: number, sun: SolarPosition): number {
  if (sun.altitude <= 0) return 0
  return Math.sin(compass(sun.azimuth - heading) * rad) * Math.cos(sun.altitude * rad)
}

function exposureSide(value: number): Exposure {
  return value > .2 ? 'right' : value < -.2 ? 'left' : 'even'
}

export function downstreamStops(stops: Stop[], boardingSeq: number) {
  return stops.filter(stop => stop.seq > boardingSeq)
}

function valid(point: Point) {
  return !!point && Number.isFinite(point.lat) && Math.abs(point.lat) <= 90 &&
    Number.isFinite(point.lng) && Math.abs(point.lng) <= 180
}

export function estimateShade(
  stops: Stop[], boardingSeq: number, alightingSeq: number, boardingTime: number,
  journeyMinutes: number, sunAt = solarPosition,
) {
  if (!Number.isFinite(new Date(boardingTime).getTime()) || alightingSeq <= boardingSeq) return null
  const legs = stops.slice(1).map((end, index) => {
    const start = stops[index]
    const a = start.point
    const b = end.point
    if (end.seq !== start.seq + 1 || !valid(a) || !valid(b)) return null
    const metres = distance(a, b)
    const lng = (b.lng - a.lng) * rad
    const from = a.lat * rad
    const to = b.lat * rad
    const heading = compass(Math.atan2(Math.sin(lng) * Math.cos(to),
      Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(lng)) / rad)
    return {
      from: start.seq, to: end.seq, heading, metres,
      middle: { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 },
      // shortcut: estimate city bus travel at 18 km/h plus stop time until segment timings are available.
      weight: metres > 1 ? (25 + metres / 5) * 1000 : 0,
    }
  })
  const first = stops.findIndex(stop => stop.seq === boardingSeq)
  const last = stops.findIndex(stop => stop.seq === alightingSeq)
  if (first < 0 || last <= first) return null
  const path = legs.slice(first, last)
  if (path.some(leg => !leg)) return null
  const totalWeight = legs.reduce((total, leg) => total + (leg?.weight ?? 0), 0)
  const scale = journeyMinutes > 0 && Number.isFinite(journeyMinutes) && totalWeight && legs.every(Boolean)
    ? journeyMinutes * MINUTE / totalWeight : 1

  const timeline: { side: Exposure; duration: number }[] = []
  let elapsed = 0
  let daylight = 0
  let left = 0
  let right = 0
  let sunDirection: number | null = null
  for (const leg of path) {
    if (!leg || !leg.weight) continue
    const duration = leg.weight * scale
    const sun = sunAt(new Date(boardingTime + elapsed + duration / 2), leg.middle)
    if (!Number.isFinite(sun.azimuth) || !Number.isFinite(sun.altitude)) return null
    const exposure = sideExposure(leg.heading, sun)
    const side = sun.altitude <= 0 ? 'night' : exposureSide(exposure)
    if (side !== 'night') {
      daylight += duration
      sunDirection ??= compass(sun.azimuth - leg.heading)
      left += Math.max(0, -exposure) * duration
      right += Math.max(0, exposure) * duration
    }
    const previous = timeline.at(-1)
    if (previous?.side === side) previous.duration += duration
    else timeline.push({ side, duration })
    elapsed += duration
  }
  if (!elapsed) return null
  const total = left + right
  const measurable = daylight > 0 && total / daylight >= .2
  const recommendation: Exposure = !daylight ? 'night' : measurable && Math.abs(left - right) / total >= .1
    ? right > left ? 'left' : 'right'
    : 'even'
  return {
    recommendation,
    leftShare: measurable ? Math.round(left / total * 20) * 5 : null,
    timeline,
    sunDirection,
  }
}
