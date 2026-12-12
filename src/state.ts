import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchEtaDb, type EtaDb } from 'hk-bus-eta'
import { fetchBusEta } from './eta'
import { automaticCandidates, isPoint, matchDepartures, stopKey, usableDepartures } from './model'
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

type Fix = { point: Point; accuracy: number }
type Gps =
  | { status: 'ready' | 'approximate'; fix: Fix }
  | { status: 'locating' | 'denied' | 'inaccurate' | 'unavailable'; fix?: undefined }
const GPS_WINDOW_MS = 15_000

export function useOrigin(manual: Point | null) {
  const [gps, setGps] = useState<Gps>({ status: 'locating' })
  const [requested, setRequested] = useState(0)
  useEffect(() => {
    if (manual) {
      setGps({ status: 'locating' })
      return
    }
    const geolocation = navigator.geolocation
    if (!geolocation) {
      setGps({ status: 'unavailable' })
      return
    }
    setGps({ status: 'locating' })
    let active = true
    let watch: number | undefined
    let best: Fix | undefined
    const deadline = Date.now() + GPS_WINDOW_MS
    function stop() {
      if (!active) return
      active = false
      clearTimeout(timer)
      if (watch !== undefined) geolocation.clearWatch(watch)
    }
    function finish(result: Gps) {
      if (!active) return
      stop()
      setGps(result)
    }
    function finishBest() {
      if (!best) finish({ status: 'unavailable' })
      else if (best.accuracy <= 60) finish({ status: 'ready', fix: best })
      else if (best.accuracy <= 150) finish({ status: 'approximate', fix: best })
      else finish({ status: 'inaccurate' })
    }
    const timer = setTimeout(finishBest, GPS_WINDOW_MS)
    try {
      watch = geolocation.watchPosition(({ coords }) => {
        if (!active) return
        if (Date.now() >= deadline) {
          finishBest()
          return
        }
        const point = { lat: coords.latitude, lng: coords.longitude }
        const accuracy = coords.accuracy
        if (!isPoint(point) || !Number.isFinite(accuracy) || accuracy < 0) return
        if (!best || accuracy < best.accuracy) best = { point, accuracy }
        if (accuracy <= 30) finish({ status: 'ready', fix: best })
      }, error => {
        if (error.code === 1) finish({ status: 'denied' })
        else if (error.code === 3) finishBest()
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: GPS_WINDOW_MS })
      if (!active) geolocation.clearWatch(watch)
    } catch {
      finish({ status: 'unavailable' })
    }
    return stop
  }, [manual, requested])

  return {
    origin: manual ?? (gps.status === 'ready' ? gps.fix.point : null),
    status: manual ? 'manual' as const : gps.status,
    accuracy: manual ? undefined : gps.fix?.accuracy,
    retry: () => {
      setGps({ status: 'locating' })
      setRequested(previous => previous + 1)
    },
    acceptApproximate: () => setGps(current => current.status === 'approximate'
      ? { status: 'ready', fix: current.fix }
      : current),
  }
}

type StopPlan = { stop?: Stop; walk?: Walk; routing: 'loading' | 'ready' | 'unavailable' }
const noPlan: StopPlan = { routing: 'unavailable' }

export function useStopPlan(stops: Stop[], origin: Point | null, trip: Trip) {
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
  }, [key, stops, origin, locked, trip.speed])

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

const ETA_IDLE_MS = 30 * 60_000

export function useEtaIdle() {
  const deadline = useRef(Date.now() + ETA_IDLE_MS)
  const [paused, setPaused] = useState(false)
  const [resumedAt, setResumedAt] = useState(0)
  const isIdle = useCallback(() => Date.now() >= deadline.current, [])
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function check() {
      clearTimeout(timer)
      if (isIdle()) setPaused(true)
      else timer = setTimeout(check, deadline.current - Date.now())
    }
    function interact(event: Event) {
      if (!event.isTrusted || isIdle()) return
      deadline.current = Date.now() + ETA_IDLE_MS
      check()
    }
    const events = ['pointerdown', 'click', 'keydown', 'input', 'wheel']
    for (const event of events) document.addEventListener(event, interact, { capture: true, passive: true })
    document.addEventListener('visibilitychange', check)
    check()
    return () => {
      clearTimeout(timer)
      for (const event of events) document.removeEventListener(event, interact, true)
      document.removeEventListener('visibilitychange', check)
    }
  }, [isIdle, resumedAt])

  return { paused, resumedAt, isIdle, resume: () => {
    const now = Date.now()
    deadline.current = now + ETA_IDLE_MS
    setResumedAt(now)
    setPaused(false)
  } }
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

export function useEta(route: BusRoute | undefined, stop: Stop | undefined, blocked: boolean, paused: boolean, isIdle: () => boolean) {
  const [eta, setEta] = useState(initialEta)
  const refreshRef = useRef<() => void>(() => undefined)
  const epoch = useRef(0)
  const retryLimit = useRef<{ key: string; until: number } | undefined>(undefined)
  const key = route && stop && !blocked ? JSON.stringify([route.key, stopKey(stop)]) : ''
  useEffect(() => {
    if (!route || !stop || !key || paused) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    let controller: AbortController | undefined
    let cooldown = retryLimit.current?.key === key ? retryLimit.current.until : 0
    let earliest = cooldown
    let interval = 30_000
    let lastAttempt = 0

    function schedule() {
      clearTimeout(timer)
      if (active && !isIdle() && !document.hidden && navigator.onLine) {
        timer = setTimeout(update, Math.max(100, earliest - Date.now()))
      }
    }

    async function update() {
      if (!active || isIdle() || document.hidden || !navigator.onLine || controller) return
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
        if (!active || isIdle()) return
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
        if (!active || isIdle()) return
        cooldown = Date.now() + ((error as { retryMs?: number }).retryMs ?? 0)
        retryLimit.current = { key, until: cooldown }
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
  }, [key, route, stop, paused, isIdle])
  return { ...(eta.key === key ? eta : initialEta), refresh: () => refreshRef.current() }
}
