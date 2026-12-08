import { useEffect, useRef, useState } from 'react'
import { fetchEtaDb, type EtaDb } from 'hk-bus-eta'
import { fetchBusEta } from './eta'
import { automaticCandidates, distance, matchDepartures, stopKey, usableDepartures } from './model'
import type { BusRoute, Departure, Point, Stop, Trip } from './model'
import { routingEnabled, walkingRoute, type Walk } from './walking'

export function useCatalogue() {
  const [db, setDb] = useState<EtaDb>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setError(false)
    const deadline = setTimeout(() => { if (active) setError(true) }, 15_000)
    const serviceWorker = navigator.serviceWorker
    const ready = import.meta.env.PROD && serviceWorker && !serviceWorker.controller
      ? Promise.race([serviceWorker.ready, new Promise(resolve => setTimeout(resolve, 1200))])
      : Promise.resolve()
    ready.then(fetchEtaDb).then(value => {
      if (!value?.routeList || !value.stopList || !Object.keys(value.routeList).length) throw new Error('Empty route catalogue')
      if (active) {
        setError(false)
        setDb(value)
      }
    }).catch(() => { if (active) setError(true) }).finally(() => clearTimeout(deadline))
    return () => {
      clearTimeout(deadline)
      active = false
    }
  }, [attempt])
  return { db, error, retry: () => setAttempt(attempt + 1) }
}

export function useNetwork() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

type GeoStatus = 'locating' | 'ready' | 'denied' | 'inaccurate' | 'unavailable'
export function useOrigin(manual: Point | null) {
  const [anchor, setAnchor] = useState<Point | null>(null)
  const [coords, setCoords] = useState<Point | null>(null)
  const [status, setStatus] = useState<GeoStatus>('locating')
  const [requested, setRequested] = useState(0)
  useEffect(() => {
    if (manual) return
    if (!navigator.geolocation) {
      setStatus('unavailable')
      return
    }
    let active = true
    let pending = false
    function fix() {
      if (pending || document.hidden) return
      pending = true
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        pending = false
        if (!active) return
        const point = { lat: coords.latitude, lng: coords.longitude }
        setCoords(point)
        if (coords.accuracy > 150) {
          setStatus('inaccurate')
          return
        }
        setStatus('ready')
        setAnchor(previous => previous && distance(previous, point) < 80 ? previous : point)
      }, error => {
        pending = false
        if (!active) return
        setStatus(error.code === 1 ? 'denied' : 'unavailable')
        if (error.code === 1) {
          setAnchor(null)
          setCoords(null)
        }
      }, { enableHighAccuracy: true, maximumAge: 20_000, timeout: 12_000 })
    }
    setStatus('locating')
    fix()
    const interval = setInterval(fix, 60_000)
    document.addEventListener('visibilitychange', fix)
    return () => {
      active = false
      clearInterval(interval)
      document.removeEventListener('visibilitychange', fix)
    }
  }, [manual, requested])
  return { origin: manual ?? anchor, location: manual ?? coords, status: manual ? 'manual' as const : status, retry: () => setRequested(requested + 1) }
}

type StopPlan = { stop?: Stop; walk?: Walk; routing: 'loading' | 'ready' | 'unavailable' }
const noPlan: StopPlan = { routing: 'unavailable' }

export function useStopPlan(stops: Stop[], origin: Point | null, trip: Trip, online: boolean) {
  const locked = stops.find(stop => stopKey(stop) === trip.lockedStop)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<{ key: string; plan: StopPlan }>()
  const key = JSON.stringify([trip.routeKey, locked && stopKey(locked), origin, trip.speed, retry])
  useEffect(() => {
    if (!stops.length || !origin) return
    const candidates = locked ? [locked] : automaticCandidates(stops, origin)
    if (!candidates.length || !routingEnabled) return
    const controller = new AbortController()
    const signal = controller.signal
    async function calculate() {
      let winner: StopPlan | undefined
      for (const stop of candidates) {
        if (signal.aborted) return
        try {
          const walk = await walkingRoute(origin!, stop.point, trip.speed, signal)
          if (!winner?.walk || walk.seconds < winner.walk.seconds) winner = { stop, walk, routing: 'ready' }
        } catch {
          // Check the next shortlisted stop if this one has no pedestrian route.
        }
      }
      if (!signal.aborted) setResult({ key, plan: winner ?? { stop: candidates[0], routing: 'unavailable' } })
    }
    void calculate()
    return () => controller.abort()
  }, [key, stops, origin, locked, trip.speed, online])

  let plan = noPlan
  if (result?.key === key) {
    plan = result.plan
  } else if (origin && stops.length) {
    const nearest = locked ?? automaticCandidates(stops, origin)[0]
    plan = { stop: routingEnabled && !locked ? undefined : nearest, routing: routingEnabled && nearest ? 'loading' : 'unavailable' }
  } else if (locked) {
    plan = { stop: locked, routing: 'unavailable' }
  }
  return { ...plan, locked, retry: () => setRetry(retry + 1) }
}

type EtaState = {
  key: string
  departures: Departure[]
  updatedAt: number | null
  sourceTime: number | null
  error: boolean
  loading: boolean
  note?: string
}
const initialEta: EtaState = { key: '', departures: [], updatedAt: null, sourceTime: null, error: false, loading: true }

export function useEta(route: BusRoute | undefined, stop: Stop | undefined, blocked: boolean) {
  const [eta, setEta] = useState(initialEta)
  const refreshRef = useRef<() => void>(() => undefined)
  const epoch = useRef(0)
  const key = route && stop && !blocked ? JSON.stringify([route.key, stopKey(stop)]) : ''
  useEffect(() => {
    if (!route || !stop || !key) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    let controller: AbortController | undefined
    let earliest = 0
    let interval = 30_000
    let lastAttempt = 0
    let cooldown = 0

    function schedule() {
      clearTimeout(timer)
      if (active && !document.hidden && navigator.onLine) {
        timer = setTimeout(update, Math.max(100, earliest - Date.now()))
      }
    }

    async function update() {
      if (!active || document.hidden || !navigator.onLine || controller) return
      if (Date.now() < earliest) {
        schedule()
        return
      }
      clearTimeout(timer)
      lastAttempt = Date.now()
      controller = new AbortController()
      const current = controller
      const timeout = setTimeout(() => current.abort(), 10_000)
      try {
        const result = await fetchBusEta(route!, stop!, current.signal)
        if (!active) return
        const now = Date.now()
        const rows = usableDepartures(result.rows, now)
        interval = result.refreshMs ?? 30_000
        earliest = now + interval
        setEta(previous => ({
          key,
          updatedAt: now,
          sourceTime: result.sourceTime,
          departures: matchDepartures(previous.key === key ? previous.departures : [], rows, () => String(++epoch.current)),
          error: false,
          loading: false,
          note: result.note,
        }))
      } catch (error) {
        if (!active) return
        cooldown = Date.now() + ((error as { retryMs?: number }).retryMs ?? 0)
        earliest = Math.max(Date.now() + interval, cooldown)
        setEta(previous => ({ ...(previous.key === key ? previous : initialEta), key, error: true, loading: false }))
      } finally {
        clearTimeout(timeout)
        controller = undefined
        schedule()
      }
    }

    function foreground() {
      if (document.hidden) {
        clearTimeout(timer)
      } else {
        if (route?.company !== 'lrtfeeder') earliest = Math.max(cooldown, lastAttempt + (lastAttempt ? 10_000 : 0))
        void update()
      }
    }

    refreshRef.current = foreground
    document.addEventListener('visibilitychange', foreground)
    window.addEventListener('online', foreground)
    void update()
    return () => {
      active = false
      clearTimeout(timer)
      controller?.abort()
      document.removeEventListener('visibilitychange', foreground)
      window.removeEventListener('online', foreground)
      refreshRef.current = () => undefined
    }
  }, [key, route, stop])
  return { ...(eta.key === key ? eta : initialEta), refresh: () => refreshRef.current() }
}
