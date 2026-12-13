import test from 'node:test'
import assert from 'node:assert/strict'
import {
  automaticCandidates, bufferValue, defaultTrip, etaIsStale, leaveIn, matchDepartures, MINUTE,
  readPreferences, recommend, routeCatalogue, routeStops, savePreferences, stopIdFromKey, stopKey, usableDepartures,
} from '../src/model.ts'
import { ctbVariantIsAmbiguous, parseOperatorEta } from '../src/eta.ts'
import { fixtureDb, publicOrigin } from './fixtures.ts'

const now = Date.parse('2026-06-15T06:00:00+08:00')
const arrival = (minutes: number) => now + minutes * MINUTE
const trips = [4, 16, 28].map(minutes => ({ id: String(minutes), arrival: arrival(minutes), remark: '' }))
const routes = routeCatalogue(fixtureDb)
const selected = routes.find(route => route.company === 'kmb' && route.route.bound.kmb === 'O' && route.route.serviceType === '1')!
const stops = routeStops(selected, fixtureDb.stopList)
const sampleStop = stops[1]

test('absolute leave time reflects walking duration and one-minute buffer changes', () => {
  assert.equal(leaveIn(arrival(16), 300, 3, now), 8 * MINUTE)
  assert.equal(leaveIn(arrival(16), 300, 4, now + 1000), 7 * MINUTE - 1000)
  assert.equal(leaveIn(arrival(16), 360, 3, now), 7 * MINUTE)
  assert.equal(bufferValue(16), 15)
  assert.equal(bufferValue(-1), 0)
})

test('recommends the earliest reachable departure and handles no reachable departure', () => {
  assert.equal(recommend(trips, 300, 3, now)?.id, '16')
  assert.equal(recommend(trips, 300, 3, arrival(25)), undefined)
  assert.equal(recommend(trips, null, 3, now), undefined)
  assert.equal(recommend([], 0, 0, now), undefined)
})

test('tracks no update separately from stale and offline snapshots', () => {
  assert.equal(etaIsStale(null, now, false), false)
  assert.equal(etaIsStale(now - 89_000, now, true), false)
  assert.equal(etaIsStale(now - 90_000, now, true), true)
  assert.equal(etaIsStale(now, now, false), true)
})

test('cleans invalid and cancelled arrivals, keeping provider delayed updates', () => {
  const rows = usableDepartures([
    { arrival: NaN, remark: '未有資料' },
    { arrival: arrival(4), remark: '取消' },
    { arrival: arrival(16), remark: '延誤' },
    { arrival: arrival(-5), remark: '' },
    { arrival: arrival(16), remark: '延誤' },
  ], now)
  assert.deepEqual(rows, [{ arrival: arrival(16), remark: '延誤' }])
})

test('matches a small adjustment and stable provider ID, rejecting competing matches', () => {
  const one = matchDepartures(trips, [{ arrival: arrival(17), remark: '延誤' }], now, () => 'new')
  assert.equal(one[0].id, '16')
  const uncertain = matchDepartures(trips, [
    { arrival: arrival(15), remark: '' }, { arrival: arrival(17), remark: '' },
  ], now, () => 'new')
  assert.deepEqual(uncertain.map(row => row.id), ['new', 'new'])
  const delayed = matchDepartures([{ ...trips[0], providerId: 'bus' }],
    [{ arrival: arrival(27), remark: '延誤', providerId: 'bus' }], now, () => 'new')
  assert.equal(delayed[0].id, '4')
})

test('an explicitly cancelled ETA cannot transfer the selected departure ID to a nearby prediction', () => {
  const incoming = [
    { arrival: arrival(16), remark: '取消' },
    { arrival: arrival(17), remark: '' },
    { arrival: arrival(28), remark: '' },
  ]
  const rows = matchDepartures(trips, incoming, now, () => 'new')
  assert.deepEqual(rows.map(row => row.id), ['new', '28'])
})

test('compatible stops and shortlist preserve direction, operator and service type', () => {
  assert.equal(routes.length, 4)
  assert(!stops.some(stop => stop.id === 'OPPOSITE'))
  const shortlist = automaticCandidates(stops, publicOrigin)
  assert(shortlist.some(stop => stop.id === sampleStop.id))
  assert(shortlist.length <= 3)
  assert.equal(stopIdFromKey(stopKey(sampleStop)), sampleStop.id)
  assert.equal(stopIdFromKey('bad'), '')
})

test('KMB accepts only the chosen direction, boarding sequence and service type', () => {
  const valid = { route: '1', dir: 'O', seq: 2, service_type: 1, eta: new Date(arrival(16)).toISOString() }
  const data = [valid, { ...valid, dir: 'I' }, { ...valid, service_type: 2 }, { ...valid, seq: 3 }]
  const parsed = parseOperatorEta(selected, sampleStop, { data }, now)
  assert.equal(parsed.rows.length, 1)
  assert.equal(parsed.rows[0].arrival, arrival(16))
  assert.throws(() => parseOperatorEta(selected, sampleStop, { data: null }, now))
})

test('KMB keeps per-row prediction timestamps and dates explicit timetable rows by the response', () => {
  const row = { route: '1', dir: 'O', seq: 2, service_type: 1 }
  const old = new Date(now - 2 * MINUTE).toISOString()
  const result = parseOperatorEta(selected, sampleStop, {
    generated_timestamp: new Date(now).toISOString(),
    data: [
      { ...row, eta: new Date(arrival(16)).toISOString(), data_timestamp: old, rmk_tc: '延誤' },
      { ...row, eta: new Date(arrival(18)).toISOString(), data_timestamp: old, rmk_tc: '原定班次' },
      { ...row, eta: new Date(arrival(20)).toISOString(), data_timestamp: old, rmk_en: 'Scheduled Bus' },
      { ...row, eta: new Date(arrival(22)).toISOString() },
    ],
  }, now)
  assert.equal(result.sourceTime, now)
  assert.deepEqual(result.rows.map(row => row.sourceTime), [now - 2 * MINUTE, now, now, null])
})

test('Citybus suppresses variants that the published ETA cannot separate', () => {
  const ctb = routes.find(route => route.company === 'ctb')!
  const [stop] = routeStops(ctb, fixtureDb.stopList)
  const conflicting = { ...ctb, key: 'variant', route: { ...ctb.route, stops: { ...ctb.route.stops, ctb: ['CTB', 'MOKO', 'HV'] } } }
  assert(ctbVariantIsAmbiguous(ctb, stop, [ctb, conflicting]))
  assert(!ctbVariantIsAmbiguous(ctb, stop, routes))
})

test('local preferences persist saved routes, walking overrides, buffer and location', () => {
  let value: string | null = null
  const storage = { getItem: () => value, setItem: (_: string, data: string) => { value = data } }
  assert.deepEqual(readPreferences(storage).trip, defaultTrip)
  const trip = { ...defaultTrip, routeKey: selected.key, lockedStop: stopKey(sampleStop), walkOverride: 8, buffer: 6 }
  const prefs = { trip, favourites: [{ ...trip, label: '返工', id: 'f1' }], manualOrigin: publicOrigin, theme: 'light' as const }
  assert(savePreferences(prefs, storage))
  assert.deepEqual(readPreferences(storage), prefs)
  value = '{'
  assert.deepEqual(readPreferences(storage).trip, defaultTrip)
})

test('corrupt preferences recover field by field and unavailable storage uses defaults', () => {
  const good = { ...defaultTrip, routeKey: selected.key, id: 'f1', label: '返工', buffer: 0, walkOverride: 0 }
  const restored = readPreferences({ getItem: () => JSON.stringify({
    trip: { routeKey: selected.key, lockedStop: [], speed: 4.5, buffer: '3', walkOverride: 'bad' },
    favourites: [null, { label: 'no id' }, good],
    manualOrigin: { lat: 22.3, lng: 'bad' },
    theme: 'light',
  }) })
  assert.deepEqual(restored, {
    trip: { ...defaultTrip, routeKey: selected.key },
    favourites: [good], manualOrigin: null, theme: 'light',
  })
  const unavailable = () => { throw new Error('Storage disabled') }
  assert.deepEqual(readPreferences({ getItem: unavailable }).trip, defaultTrip)
  assert.equal(savePreferences(restored, { setItem: unavailable }), false)
})
