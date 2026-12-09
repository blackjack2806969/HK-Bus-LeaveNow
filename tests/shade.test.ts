import assert from 'node:assert/strict'
import test from 'node:test'
import { compass, downstreamStops, estimateShade, sideExposure, solarPosition } from '../src/shade.ts'
import { MINUTE, stopKey, type Stop } from '../src/model.ts'

const point = { lat: 22.32, lng: 114.17 }
const start = Date.parse('2026-03-20T04:30:00Z')
const stop = (seq: number, lat: number, lng: number, id = String(seq)): Stop =>
  ({ seq, id, name: id, point: { lat, lng } })
const north = [stop(0, 22.32, 114.17), stop(1, 22.33, 114.17)]
const east = { azimuth: 90, altitude: 35 }
const west = { azimuth: 270, altitude: 35 }

test('SunCalc 2 compass degrees put the Hong Kong sun east in the morning and south at solar noon', () => {
  const morning = solarPosition(new Date('2026-03-20T00:00:00Z'), point)
  const midday = solarPosition(new Date(start), point)
  assert(morning.azimuth > 75 && morning.azimuth < 115)
  assert(midday.azimuth > 160 && midday.azimuth < 200)
  assert(midday.altitude > 55)
  assert.equal(compass(-10), 350)
  assert.equal(compass(360), 0)
})

test('compass headings give correct side exposure when reversed or crossing north', () => {
  assert(sideExposure(0, east) > .8)
  assert(sideExposure(180, east) < -.8)
  assert(sideExposure(0, west) < -.8)
  assert(sideExposure(350, { azimuth: 10, altitude: 35 }) > 0)
  assert(sideExposure(10, { azimuth: 350, altitude: 35 }) < 0)
  assert.equal(estimateShade(north, 0, 1, start, 0, () => east)?.recommendation, 'left')
  const south = north.toReversed().map((entry, seq) => ({ ...entry, seq }))
  assert.equal(estimateShade(south, 0, 1, start, 0, () => east)?.recommendation, 'right')
})

test('night, head-on sun and sunlight directly behind have no misleading side share', () => {
  assert.equal(sideExposure(0, { azimuth: 90, altitude: -1 }), 0)
  const night = estimateShade(north, 0, 1, start, 0, () => ({ azimuth: 90, altitude: -2 }))
  assert.equal(night?.recommendation, 'night')
  assert.equal(night?.timeline[0].side, 'night')
  assert.equal(night?.leftShare, null)
  for (const azimuth of [0, 180]) {
    const prediction = estimateShade(north, 0, 1, start, 0, () => ({ azimuth, altitude: 45 }))
    assert.equal(prediction?.recommendation, 'even')
    assert.equal(prediction?.leftShare, null)
    assert.equal(prediction?.timeline[0].side, 'even')
  }
})

test('journey start follows the ETA, weights longer segments and honours the alighting sequence', () => {
  const route = [...north, stop(2, 22.36, 114.17)]
  const samples: number[] = []
  const sun = (at: Date) => {
    samples.push(at.getTime())
    return samples.length === 1 ? east : west
  }
  const full = estimateShade(route, 0, 2, start, 20, sun)!
  assert.equal(full.recommendation, 'right')
  assert(full.leftShare! > 65)
  assert.deepEqual(full.timeline.map(segment => segment.side), ['right', 'left'])
  assert(Math.abs(full.timeline.reduce((time, segment) => time + segment.duration, 0) - 20 * MINUTE) < 1)
  assert.equal(samples[0], Math.floor(start + full.timeline[0].duration / 2))
  assert.equal(samples[1], Math.floor(start + full.timeline[0].duration + full.timeline[1].duration / 2))
  const shortened = estimateShade(route, 0, 1, start, 20, () => east)
  assert.equal(shortened?.recommendation, 'left')
  assert.equal(shortened?.timeline.length, 1)
  assert.deepEqual(downstreamStops(route, 1).map(entry => entry.seq), [2])
})

test('approximately equal exposure and same-name circular stops remain distinct by sequence', () => {
  const loop = [stop(0, 22.32, 114.17, 'A'), north[1], stop(2, 22.3201, 114.17, 'A')]
  assert.notEqual(stopKey(loop[0]), stopKey(loop[2]))
  assert.deepEqual(downstreamStops(loop, 0).map(entry => entry.seq), [1, 2])
  const prediction = estimateShade(loop, 0, 2, start, 0, () => east)
  assert.equal(prediction?.recommendation, 'even')
  assert.equal(prediction?.leftShare, 50)
  assert.deepEqual(prediction?.timeline.map(segment => segment.side), ['right', 'left'])
})

test('invalid ETA, invalid coordinates, gaps and zero-length geometry produce no estimate', () => {
  assert.equal(estimateShade(north, 0, 1, NaN, 0), null)
  assert.equal(estimateShade(north, 0, 1, Infinity, 0), null)
  assert.equal(estimateShade(north, 0, 1, 9e16, 0), null)
  assert.equal(estimateShade(north, 1, 0, start, 0), null)
  assert.equal(estimateShade([north[0], stop(2, 22.34, 114.17)], 0, 2, start, 0), null)
  assert.equal(estimateShade([north[0], stop(1, NaN, 114.17)], 0, 1, start, 0), null)
  assert.equal(estimateShade([north[0], { ...north[0], seq: 1 }], 0, 1, start, 0), null)
})
