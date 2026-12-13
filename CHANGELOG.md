# Changelog

## 1.1.12

- Keep counting down with a still-fresh ETA after a temporary refresh failure, and show the last successful update time.
- Check KMB live predictions per departure. Use the response time for explicitly marked timetable departures, while retaining the 90-second freshness limit.
- Prevent an explicitly cancelled departure from passing its selection to a nearby prediction.

## 1.1.11

- Watch GPS for up to 15 seconds to find a better indoor fix. Lock immediately at 30 m reported uncertainty or less, or consider the best fix at the deadline.
- Show reported uncertainty for a locked GPS fix and ask for confirmation when it exceeds 60 m and is at most 150 m. Routing starts only after an origin is accepted.

## 1.1.10

- Recover valid settings and favourites when local data contains malformed entries, and refetch invalid walking-cache entries.
- Discard the old GPS fix when switching from a manual location back to GPS.
- Suspend countdown ticks while the app is hidden and refresh the clock when it becomes visible.
- Prevent a Leaflet error when closing or replacing a map during a zoom.

## 1.1.9

- Add a compact route-search keypad with catalogue-based letters and a switch to the system keyboard for destination search.

## 1.1.8

- Filter nearby and searched routes by bus, minibus, or all operators, and remember the selection.

## 1.1.7

- Use 「仲可以留多」 for the remaining countdown duration.

## 1.1.6

- Use location-neutral wording in the countdown.

## 1.1.5

- Refresh the bus-and-countdown icon in mint and forest green, with a thicker stroke and new asset URLs.
## 1.1.4

- Prevent accidental page zoom while preserving Leaflet gestures and normal page scrolling.
## 1.1.3

- Introduce 留多陣 as the Traditional Chinese product name alongside LeaveNow HK.

## 1.1.2

- Pause ETA polling after 30 minutes of inactivity and fetch fresh ETA on explicit resume.
## 1.1.1

- Show the selected direction’s destination stop as the default alighting stop.

## 1.1.0

- Added an expandable 避曬建議 card under the countdown with a seat recommendation, a sun-direction diagram and a time-weighted exposure timeline.
- Added optional downstream alighting-stop selection. The app remembers the selection for the matching boarding route and stop on this device.
- Predictions use the selected ETA, ordered stop coordinates and SunCalc in the browser. The feature adds zero network requests.

## 1.0.1

- Locked the GPS origin for each session and added explicit relocation.
- Kept ETA updates independent of walking-route requests.

## 1.0.0

- Released the mobile departure countdown, route search, favourites, walking routes and PWA.
