import { isPoint } from './model.ts'
import type { Point } from './model.ts'

export type Walk = { seconds: number; metres: number; path: Point[]; cached: boolean }
export const routingContact = (import.meta.env.VITE_ROUTING_CONTACT ?? '').trim()
export const routingEnabled = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(routingContact)
const endpoint = import.meta.env.VITE_ROUTING_URL || 'https://valhalla1.openstreetmap.de/route'
const storageKey = 'hk-bus-leavenow:walk:v1'
const MAX_AGE = 7 * 24 * 60 * 60 * 1000
type CachedWalk = { key: string; time: number; walk: Walk }

let queue: Promise<unknown> = Promise.resolve()
let nextRequest = 0
let cooldown = 0

function cache(): CachedWalk[] {
  try {
    const entries: CachedWalk[] = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    const now = Date.now()
    return entries.filter(entry => typeof entry?.key === 'string' && Number.isFinite(entry.time) &&
      entry.time <= now && now - entry.time < MAX_AGE)
  } catch {
    return []
  }
}

function decodeShape(encoded: string): Point[] {
  const points: Point[] = []
  let offset = 0
  let lat = 0
  let lng = 0
  function component() {
    let result = 0
    for (let shift = 0; shift <= 30 && offset < encoded.length; shift += 5) {
      const value = encoded.charCodeAt(offset++) - 63
      if (value < 0 || value > 63) break
      result |= (value & 31) << shift
      if (value < 32) return result & 1 ? ~(result >> 1) : result >> 1
    }
    throw new Error('Invalid pedestrian geometry')
  }
  while (offset < encoded.length) {
    lat += component()
    lng += component()
    const point = { lat: lat / 1e6, lng: lng / 1e6 }
    if (Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) throw new Error('Invalid pedestrian geometry')
    points.push(point)
  }
  if (points.length < 2) throw new Error('Empty pedestrian geometry')
  return points
}

function walkKey(origin: Point, destination: Point, speed: number) {
  return JSON.stringify([endpoint, origin.lat, origin.lng, destination.lat, destination.lng, speed].map(value =>
    typeof value === 'number' ? Number(value.toFixed(5)) : value,
  ))
}

export function walkingRoute(origin: Point, destination: Point, speed: number, signal: AbortSignal): Promise<Walk> {
  const key = walkKey(origin, destination, speed)
  const work = queue.then(async () => {
    signal.throwIfAborted()
    const entry = cache().find(entry => entry.key === key)
    const saved = entry?.walk
    if (entry && saved && Number.isFinite(saved.seconds) && saved.seconds >= 0 &&
        Number.isFinite(saved.metres) && saved.metres >= 0 &&
        Array.isArray(saved.path) && saved.path.length >= 2 && saved.path.every(isPoint)) return { ...saved, cached: Date.now() - entry.time > 24 * 60 * 60 * 1000 || !navigator.onLine }
    if (!routingEnabled || !navigator.onLine || Date.now() < cooldown) throw new Error('Pedestrian routing unavailable')
    await new Promise(resolve => setTimeout(resolve, Math.max(0, nextRequest - Date.now())))
    signal.throwIfAborted()
    nextRequest = Date.now() + 1100
    const query = new URLSearchParams({ json: JSON.stringify({
      locations: [origin, destination].map(point => ({ lat: point.lat, lon: point.lng })),
      costing: 'pedestrian',
      costing_options: { pedestrian: { walking_speed: speed, use_ferry: 0 } },
      units: 'kilometers',
    }) })
    const controller = new AbortController()
    const cancel = () => controller.abort()
    signal.addEventListener('abort', cancel, { once: true })
    const timeout = setTimeout(cancel, 7500)
    try {
      const response = await fetch(endpoint + '?' + query, { signal: controller.signal })
      if (response.status === 429) {
        const retry = response.headers.get('Retry-After')
        const wait = retry === null ? 0 : Number.isFinite(Number(retry)) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()
        cooldown = Date.now() + Math.max(60_000, wait || 0)
      }
      if (!response.ok) throw new Error('Walking HTTP ' + response.status)
      const { trip } = await response.json()
      const seconds = trip?.summary?.time
      const metres = trip?.summary?.length * 1000
      const shape = trip?.legs?.[0]?.shape
      if (!Number.isFinite(seconds) || seconds < 0 || !Number.isFinite(metres) || metres < 0 || typeof shape !== 'string') {
        throw new Error('Walking route unavailable')
      }
      const walk = { seconds: Math.ceil(seconds), metres: Math.round(metres), path: decodeShape(shape), cached: false }
      try {
        localStorage.setItem(storageKey, JSON.stringify([{ key, time: Date.now(), walk }, ...cache().filter(old => old.key !== key)].slice(0, 24)))
      } catch {
        // The route still works if the device cannot cache it.
      }
      return walk
    } finally {
      clearTimeout(timeout)
      signal.removeEventListener('abort', cancel)
    }
  })
  queue = work.catch(() => undefined)
  return work
}
