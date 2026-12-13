import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { fixtureDb, publicOrigin } from './fixtures'
import { defaultTrip, MINUTE } from '../src/model'

const catalogueUrl = /https:\/\/(?:data\.hkbus\.app\/|hkbus\.github\.io\/hk-bus-crawling\/)routeFareList\.min\.json$/
const mapTiles = 'https://tile.openstreetmap.org/**'
const routing = 'https://valhalla1.openstreetmap.de/route?*'
const kmb = 'https://data.etabus.gov.hk/v1/transport/kmb/eta/**'
const capture = process.env.HK_SCREENSHOTS === '1'
const routeKey = JSON.stringify(['1+1+CHUK YUEN ESTATE+STAR FERRY', 'kmb'])
const station = '60F1DDDCB555E319'

function line(points: number[][]) {
  const previous = [0, 0]
  return points.map(point => point.map((coordinate, index) => {
    const current = Math.round(coordinate * 1e6)
    const delta = current - previous[index]
    previous[index] = current
    let value = delta < 0 ? ~(delta << 1) : delta << 1
    let chars = ''
    while (value >= 32) {
      chars += String.fromCharCode((value & 31 | 32) + 63)
      value >>= 5
    }
    return chars + String.fromCharCode(value + 63)
  }).join('')).join('')
}

async function mockData(context: BrowserContext, options: { denied?: boolean; walkFails?: boolean; old?: boolean; empty?: boolean; now?: number } = {}) {
  if (!options.denied) {
    await context.grantPermissions(['geolocation'])
    await context.setGeolocation({ latitude: publicOrigin.lat, longitude: publicOrigin.lng, accuracy: 12 })
  }
  await context.route(catalogueUrl, route => route.fulfill({
    json: fixtureDb,
    headers: { 'access-control-allow-origin': '*' },
  }))
  if (!capture) await context.route(mapTiles, route => route.fulfill({
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQImWNgAAIAAAUAAeImBZsAAAAASUVORK5CYII=', 'base64'),
  }))
  await context.route(routing, async route => {
    if (options.walkFails) return route.fulfill({ status: 503, body: 'Temporarily unavailable' })
    const request = JSON.parse(new URL(route.request().url()).searchParams.get('json')!)
    const [{ lat, lon }, end] = request.locations
    const shape = line([[lat, lon], [22.32425, 114.17592], [22.32486, 114.17541], [end.lat, end.lon]])
    const isWinner = end.lon === 114.17448
    await route.fulfill({ json: { trip: { summary: { time: isWinner ? 300 : 390, length: isWinner ? .32 : .51 }, legs: [{ shape }] } } })
  })
  let batch = 0
  const now = options.now ?? Date.now()
  await context.route(kmb, async route => {
    const id = new URL(route.request().url()).pathname.split('/')[5]
    const seq = id === 'KNIGHT' ? 1 : id === 'MOKO' ? 3 : 2
    const times = batch === 0 ? [4, 16, 28] : [28, 17, 4]
    const timestamp = new Date(now - (options.old ? 6 * MINUTE : 0)).toISOString()
    await route.fulfill({
      json: {
        generated_timestamp: timestamp,
        data: options.empty ? [] : times.map((minutes, order) => ({
          route: '1', dir: 'O', seq, service_type: 1, eta: new Date(now + minutes * MINUTE).toISOString(),
          data_timestamp: timestamp, rmk_tc: minutes === 17 ? '延誤' : minutes === 28 ? '預定班次' : '',
          eta_seq: order + 1,
        })),
      },
    })
    batch += 1
  })
  return () => batch
}

const navigation = (page: Page) => page.getByRole('navigation', { name: '主要導覽' })
const routeButton = (page: Page) => page.getByRole('button', { name: /九巴／龍運 往 尖沙咀碼頭/ }).first()
const screenshot = async (page: Page, name: string) => {
  if (!capture) return
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'docs/' + name + '.png', animations: 'disabled', scale: 'css' })
}

test('mobile search, direction, automatic walking, buffer, saved favourite and fresh ETA', async ({ context, page }) => {
  const etaRequests = await mockData(context)
  await page.goto('.')
  await expect(page.getByText('位置已鎖定')).toBeVisible()
  await navigation(page).getByRole('link', { name: '路線' }).click()
  await expect(page).toHaveURL(/\/HK-Bus-LeaveNow\/#routes$/)
  await expect(page.getByRole('heading', { name: '選擇路線' })).toBeVisible()
  await expect(page.getByText('附近車站路線')).toBeVisible()
  await page.getByRole('searchbox').fill('1')
  await expect(page.getByText('往 竹園邨')).toBeVisible()
  await expect(page.getByText('服務類別 2')).toBeVisible()
  await routeButton(page).click()
  await expect(page.getByText('拔萃男書院，太子道西')).toBeVisible()
  await expect(page.getByText('步行路線 · 320 米 · 5 分鐘')).toBeVisible()
  await expect(page.getByText('仲可以留多', { exact: true })).toBeVisible()
  await expect(page.getByText('建議班次')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveText(/^0[78]:[0-5][0-9]$/)
  const time = await page.getByRole('timer').textContent()
  await expect(page.getByRole('timer')).not.toHaveText(time!)
  await screenshot(page, 'countdown')
  await page.getByRole('button', { name: '增加緩衝時間' }).click()
  await expect(page.getByRole('timer')).toHaveText(/^0[67]:[0-5][0-9]$/)
  await page.getByRole('button', { name: '儲存常用' }).click()
  await page.getByLabel('常用路線名稱').fill('返工')
  await page.getByRole('button', { name: '儲存路線' }).click()
  await expect(page.getByRole('heading', { name: '返工' })).toBeVisible()
  await expect(page.getByText('緩衝 4 分鐘')).toBeVisible()
  await screenshot(page, 'favourites')
  await page.reload()
  await expect(page.getByRole('heading', { name: '返工' })).toBeVisible()
  await page.getByRole('button', { name: /九巴／龍運 往 尖沙咀碼頭/ }).click()
  await expect(page.getByText('延誤')).toBeVisible()
  expect(etaRequests()).toBeGreaterThan(1)
  await expect(page).toHaveURL(/#countdown$/)
})

test('mobile route keypad searches numbers and letters, switches input modes, and stays above navigation', async ({ context, page }) => {
  await mockData(context)
  const sample = fixtureDb.routeList['1+1+CHUK YUEN ESTATE+STAR FERRY']
  const routes = [
    ['1A', '中秀茂坪'], ['33', '荃灣西站'], ['277X', '藍田站'], ['A43', '機場'],
    ['E21', '大角咀'], ['N269', '美孚'], ['B1', '落馬洲站'], ['C4', '測試路線'],
    ['K52', '測試路線'], ['M47', '測試路線'], ['P960', '測試路線'], ['R8', '測試路線'],
    ['S56', '東涌站'], ['Y2', '測試路線'], ['Z2', '測試路線'],
  ]
  await context.route(catalogueUrl, route => route.fulfill({ json: {
    ...fixtureDb,
    routeList: {
      ...fixtureDb.routeList,
      ...Object.fromEntries(routes.map(([number, zh]) => [number, { ...sample, route: number, dest: { zh, en: number } }])),
      gmb: { ...sample, route: '33', co: ['gmb'], gtfsId: '2000001', bound: { gmb: 'O' },
        stops: { gmb: sample.stops.kmb }, dest: { zh: '海港城', en: 'Harbour City' } },
    },
  } }))
  await page.goto('./#routes')
  const query = page.getByRole('searchbox')
  const keypad = page.getByRole('group', { name: '路線鍵盤' })
  const press = (key: string) => keypad.getByRole('button', { name: key, exact: true }).tap()
  await expect(keypad).toBeHidden()
  await query.tap()
  await expect(query).toHaveAttribute('inputmode', 'none')
  await press('1')
  await press('A')
  await expect(query).toHaveValue('1A')
  await expect(page.getByRole('button', { name: /往 中秀茂坪/ })).toBeVisible()
  if (capture) {
    await press('退格')
    await expect(page.getByText('服務類別 2')).toBeVisible()
    await screenshot(page, 'routes')
    await press('A')
  }
  await page.setViewportSize({ width: 320, height: 568 })
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme })
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const panel = await keypad.boundingBox()
    const nav = await navigation(page).boundingBox()
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(nav!.y + 1)
    expect(nav!.y + nav!.height).toBeLessThanOrEqual(568)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
  await press('退格')
  await expect(query).toHaveValue('1')
  await press('清除')
  await press('3')
  await press('3')
  const categories = page.getByRole('group', { name: '交通工具' })
  const rows = page.locator('.route-row')
  await expect(rows).toHaveCount(1)
  await categories.getByRole('button', { name: '小巴', exact: true }).tap()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('海港城')
  await categories.getByRole('button', { name: '全部', exact: true }).tap()
  await expect(rows).toHaveCount(2)
  await press('收起鍵盤')
  await expect(keypad).toBeHidden()
  await expect(query).toHaveValue('33')
  await query.tap()
  for (const number of ['277X', 'A43', 'E21', 'N269', 'Z2']) {
    await press('清除')
    for (const key of number) await press(key)
    await expect(query).toHaveValue(number)
    await expect(rows).toHaveCount(1)
  }
  await press('系統鍵盤')
  await expect(keypad).toBeHidden()
  await expect(query).toBeFocused()
  await expect(query).toHaveAttribute('inputmode', 'search')
  await query.fill('藍田')
  await expect(rows.first()).toContainText('277X')
  await page.getByRole('button', { name: '使用路線鍵盤' }).tap()
  await expect(keypad).toBeVisible()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('1A')
  await expect(query).toHaveValue('1A')
  await rows.first().tap()
  await expect(page).toHaveURL(/#countdown$/)
  await expect(keypad).toBeHidden()
  await navigation(page).getByRole('link', { name: '路線' }).tap()
  await query.tap()
  await navigation(page).getByRole('link', { name: '常用' }).tap()
  await expect(keypad).toBeHidden()
  await page.goBack()
  await expect(query).toBeVisible()
  await expect(keypad).toBeHidden()
  await page.goForward()
  await expect(page.getByRole('heading', { name: '常用路線' })).toBeVisible()
})

test('route category filters nearby and search results and survives reload', async ({ context, page }) => {
  await mockData(context)
  const sharedNumber = fixtureDb.routeList['1+1+CHUK YUEN ESTATE+STAR FERRY']
  await context.route(catalogueUrl, route => route.fulfill({ json: {
    ...fixtureDb,
    routeList: {
      ...fixtureDb.routeList,
      minibus: { ...sharedNumber, co: ['gmb'], gtfsId: '2000001', bound: { gmb: 'O' },
        stops: { gmb: sharedNumber.stops.kmb } },
    },
  } }))
  await page.goto('.')
  await expect(page.getByText('位置已鎖定')).toBeVisible()
  await navigation(page).getByRole('link', { name: '路線' }).click()
  const group = page.getByRole('group', { name: '交通工具' })
  const bus = group.getByRole('button', { name: '巴士', exact: true })
  const minibus = group.getByRole('button', { name: '小巴', exact: true })
  const all = group.getByRole('button', { name: '全部', exact: true })
  const rows = page.locator('.route-row')
  const count = page.locator('.section-heading > span')
  await expect(bus).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: '附近車站路線' })).toBeVisible()
  await expect(rows).toHaveCount(3)
  await expect(count).toHaveText('3 條')
  await minibus.click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('專線小巴')
  await expect(count).toHaveText('1 條')
  await all.click()
  await expect(rows).toHaveCount(4)
  const query = page.getByRole('searchbox')
  await query.fill('1')
  await expect(count).toHaveText('5 條')
  await bus.click()
  await expect(query).toHaveValue('1')
  await expect(count).toHaveText('4 條')
  await expect(rows.filter({ hasText: '服務類別 2' })).toHaveCount(1)
  await minibus.click()
  await expect(query).toHaveValue('1')
  await expect(count).toHaveText('1 條')
  await expect(rows.first()).toContainText('專線小巴')
  await page.reload()
  await expect(minibus).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('專線小巴')
})

test('manual departure offers the next reachable bus and tapping a compatible marker locks it', async ({ context, page }) => {
  await mockData(context)
  await page.goto('.')
  await navigation(page).getByRole('link', { name: '路線' }).click()
  await page.getByRole('searchbox').fill('1')
  await routeButton(page).click()
  await expect(page.getByText('建議班次')).toBeVisible()
  const departures = page.locator('.departure-row')
  await departures.first().click()
  await expect(page.getByText('趕唔切呢班車')).toBeVisible()
  await page.getByRole('button', { name: /改搭 .* 班次/ }).click()
  await expect(page.getByText('仲可以留多', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '放大地圖' }).click()
  await page.getByRole('dialog').locator('[title="選擇車站：勵德街"]').click()
  await page.getByRole('button', { name: '關閉', exact: true }).click()
  await expect(page.getByText('上車站 · 已鎖定')).toBeVisible()
  await expect(page.getByText('勵德街', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /上車站/ }).click()
  await page.getByRole('button', { name: '自動選站' }).click()
  await expect(page.getByText('上車站 · 自動選站')).toBeVisible()
})

test('shade is collapsed by default, works in both themes, and uses zero additional requests', async ({ context, page }) => {
  const morning = Date.parse('2026-03-20T00:00:00Z')
  await mockData(context, { now: morning })
  await page.clock.setFixedTime(morning)
  await page.addInitScript(({ routeKey, trip, station }) => {
    if (!localStorage.getItem('hk-bus-leavenow:v1')) {
      localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
        trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]) },
        manualOrigin: null, theme: 'system', favourites: [],
      }))
    }
  }, { routeKey, trip: defaultTrip, station })
  await page.goto('.')
  const card = page.locator('.shade-card')
  const toggle = card.locator('summary')
  const range = card.locator('.shade-range').first()
  const alighting = card.getByLabel('落車站')
  await expect(page.getByRole('timer')).toHaveText('08:00')
  await expect(toggle).toContainText('建議坐右邊')
  await expect(card).not.toHaveAttribute('open')
  await expect(alighting).toBeHidden()
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  const track = (request: { url(): string }) => requests.push(request.url())
  context.on('request', track)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await screenshot(page, 'shade-collapsed-dark')
  await toggle.click()
  await expect(range).toHaveText('預測範圍：上車站至尖沙咀碼頭')
  await expect(card.getByRole('img', { name: /巴士座位示意圖/ })).toBeVisible()
  await expect(card.locator('.shade-shares')).toContainText('%')
  await expect(alighting.locator('option')).toHaveCount(2)
  await expect(card.getByText('右邊較曬', { exact: true })).toBeVisible()
  if (capture) {
    await card.evaluate(element => element.scrollIntoView({ block: 'center' }))
    await card.screenshot({ path: 'docs/shade-expanded-dark.png', scale: 'css' })
  }
  await alighting.selectOption({ label: '第 3 站 · 協和小學，MOKO' })
  await expect(range).toHaveText('預測範圍：上車站至協和小學，MOKO')
  await toggle.click()
  await expect(alighting).toBeHidden()
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await toggle.scrollIntoViewIfNeeded()
  await screenshot(page, 'shade-collapsed-light')
  await toggle.press('Enter')
  await expect(alighting).toBeVisible()
  if (capture) {
    await card.evaluate(element => element.scrollIntoView({ block: 'center' }))
    await card.screenshot({ path: 'docs/shade-expanded-light.png', scale: 'css' })
  }
  await page.waitForLoadState('networkidle')
  expect(requests).toEqual([])
  context.off('request', track)
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.reload()
  await expect(toggle).toContainText('避曬建議')
  await expect(card).not.toHaveAttribute('open')
  await toggle.click()
  await expect(range).toHaveText('預測範圍：上車站至協和小學，MOKO')
  await page.getByRole('button', { name: /上車站/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /勵德街/ }).click()
  await expect(card).not.toHaveAttribute('open')
  await toggle.click()
  await expect(range).toHaveText('預測範圍：上車站至尖沙咀碼頭')
})

test('277X shade defaults to the selected direction’s terminal in stop order', async ({ context, page }) => {
  await mockData(context)
  const base = fixtureDb.routeList['1+1+CHUK YUEN ESTATE+STAR FERRY']
  const terminal = (zh: string) => ({ en: zh, zh })
  await context.route(catalogueUrl, route => route.fulfill({ json: {
    ...fixtureDb,
    routeList: {
      outbound: { ...base, route: '277X', dest: terminal('藍田站'),
        stops: { kmb: ['60F1DDDCB555E319', 'KNIGHT', 'MOKO', 'LAM'] } },
      inbound: { ...base, route: '277X', dest: terminal('粉嶺(聯和墟)'), bound: { kmb: 'I' },
        stops: { kmb: ['60F1DDDCB555E319', 'MOKO', 'KNIGHT', 'LUEN'] } },
    },
    stopList: {
      ...fixtureDb.stopList,
      LAM: { ...fixtureDb.stopList.FERRY, name: terminal('藍田站') },
      LUEN: { ...fixtureDb.stopList.ESTATE, name: terminal('聯和墟總站') },
    },
  } }))
  await page.goto('.')
  const card = page.locator('.shade-card')
  const alighting = card.getByLabel('落車站')
  async function choose(direction: RegExp) {
    await navigation(page).getByRole('link', { name: '路線' }).click()
    await page.getByRole('searchbox').fill('277X')
    await page.getByRole('button', { name: direction }).click()
    await card.locator('summary').click()
  }
  await choose(/277X.*往 藍田站/)
  await expect(alighting.locator('option')).toHaveText(['第 2 站 · 勵德街', '第 3 站 · 協和小學，MOKO', '藍田站'])
  await expect(alighting.locator('option:checked')).toHaveText('藍田站')
  await alighting.selectOption({ label: '第 2 站 · 勵德街' })
  await choose(/277X.*往 粉嶺/)
  await expect(alighting.locator('option')).toHaveText(['第 2 站 · 協和小學，MOKO', '第 3 站 · 勵德街', '聯和墟總站'])
  await expect(alighting.locator('option:checked')).toHaveText('聯和墟總站')
  await expect(card.locator('.shade-range').first()).toHaveText('預測範圍：上車站至聯和墟總站')
})

test('ETA suspends in the background and recovers from HTTP failure, delay, cancellation, and removal', async ({ context, page }) => {
  await mockData(context)
  await page.clock.install()
  await page.addInitScript(({ routeKey, trip, station }) => {
    localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
      trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]), walkOverride: 5 },
    }))
  }, { routeKey, trip: defaultTrip, station })
  const base = Date.now()
  let state: 'initial' | 'error' | 'delayed' | 'cancelled' | 'removed' = 'initial'
  let requests = 0
  await context.route(kmb, async route => {
    requests++
    if (state === 'error') return route.fulfill({ status: 503 })
    const timestamp = new Date(await page.evaluate(() => Date.now())).toISOString()
    const minutes = state === 'initial' ? [16, 28] : state === 'delayed' ? [17, 28] : state === 'cancelled' ? [17, 18, 28] : [28]
    await route.fulfill({ json: { data: minutes.map(minute => ({
      route: '1', dir: 'O', seq: 2, service_type: 1, data_timestamp: timestamp,
      eta: new Date(base + minute * MINUTE).toISOString(), rmk_tc: minute === 17 ? state === 'cancelled' ? '取消' : '延誤' : '',
    })) } })
  })
  await page.goto('.')
  const timer = page.getByRole('timer')
  await expect(timer).toHaveText(/^0[78]:/)
  const visibility = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, value })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await visibility(true)
  const lastTick = await timer.textContent()
  await page.clock.fastForward(35_000)
  expect(requests).toBe(1)
  await expect(timer).toHaveText(lastTick!)
  state = 'error'
  await visibility(false)
  await expect(page.getByText('更新暫時失敗', { exact: true })).toBeVisible()
  await expect(page.locator('.timemark')).toContainText('上次')
  await expect(timer).not.toHaveText('—:—')
  state = 'delayed'
  await page.clock.fastForward(31_000)
  await expect(page.locator('.departure-row[aria-pressed="true"]')).toContainText('延誤')
  await expect(timer).not.toHaveText('—:—')
  await expect(page.getByText('更新暫時失敗', { exact: true })).toBeHidden()
  state = 'cancelled'
  await page.clock.fastForward(31_000)
  await expect(page.getByText('呢班車暫時冇預報', { exact: true })).toBeVisible()
  await expect(timer).toHaveText('—:—')
  await page.getByRole('button', { name: /改搭/ }).click()
  await expect(timer).not.toHaveText('—:—')
  state = 'removed'
  await page.clock.fastForward(31_000)
  await expect(page.getByText('呢班車暫時冇預報', { exact: true })).toBeVisible()
  await expect(timer).toHaveText('—:—')
  await page.getByRole('button', { name: /改搭/ }).click()
  await expect(timer).not.toHaveText('—:—')
})

test('KMB polling keeps a scheduled or fresh selected departure across five refreshes', async ({ context, page }) => {
  await mockData(context)
  const base = Date.parse('2026-12-13T11:49:00+08:00')
  await page.clock.install({ time: base })
  await page.addInitScript(({ routeKey, trip, station, origin }) => {
    localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
      trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]), walkOverride: 9, buffer: 4 },
      manualOrigin: origin,
    }))
  }, { routeKey, trip: defaultTrip, station, origin: publicOrigin })
  const requests: string[] = []
  let releaseRefresh!: () => void
  const pending = new Promise<void>(resolve => { releaseRefresh = resolve })
  await context.route(kmb, async route => {
    requests.push(route.request().url())
    const cycle = requests.length
    if (cycle === 2) await pending
    const timestamp = await page.evaluate(() => Date.now())
    const row = (minute: number, time: number, remark = '', english = '') => ({
      route: '1', dir: 'O', seq: 2, service_type: 1,
      eta: new Date(base + minute * MINUTE).toISOString(),
      data_timestamp: new Date(time).toISOString(), rmk_tc: remark, rmk_en: english,
    })
    await route.fulfill({ json: {
      generated_timestamp: new Date(cycle === 8 ? base : timestamp).toISOString(),
      data: [
        row(27, base - MINUTE, cycle === 1 ? '預定班次' : '原定班次', 'Scheduled Bus'),
        row(32, cycle === 7 ? base : timestamp, '預報 ' + cycle),
        row(37, base - MINUTE),
        row(42, timestamp, '取消'),
      ],
    } })
  })
  await page.goto('.')
  const timer = page.getByRole('timer')
  const rows = page.locator('.departure-row')
  const selected = page.locator('.departure-row[aria-pressed="true"]')
  await expect(timer).toHaveText(/^1[34]:/)
  await expect(selected).toContainText('12:16')
  await page.clock.fastForward(31_000)
  try {
    await expect.poll(() => requests.length).toBe(2)
    await expect(timer).not.toHaveText('—:—')
  } finally {
    releaseRefresh()
  }
  await expect(selected).toContainText('原定班次')
  await expect(timer).not.toHaveText('—:—')
  await expect(rows.filter({ hasText: '12:26' })).toBeDisabled()
  await expect(rows.filter({ hasText: '12:31' })).toHaveCount(0)
  await rows.filter({ hasText: '12:21' }).click()

  for (let cycle = 3; cycle <= 6; cycle++) {
    await page.clock.fastForward(31_000)
    await expect.poll(() => requests.length).toBe(cycle)
    await expect(timer).not.toHaveText('—:—')
    await expect(selected).toContainText('預報 ' + cycle)
    await expect(selected).toContainText('12:21')
    await expect(page.locator('.stop-row')).toContainText('拔萃男書院')
  }
  expect(new Set(requests)).toEqual(new Set(['https://data.etabus.gov.hk/v1/transport/kmb/eta/' + station + '/1/1']))
  await page.clock.fastForward(31_000)
  await expect(page.getByText('ETA 資料未能更新', { exact: true })).toBeVisible()
  await expect(timer).toHaveText('—:—')
  await expect(selected).toBeDisabled()
  const scheduled = rows.filter({ hasText: '12:16' })
  await expect(scheduled).toBeEnabled()
  await scheduled.click()
  await expect(timer).not.toHaveText('—:—')
  await page.clock.fastForward(31_000)
  await expect(timer).toHaveText('—:—')
  await expect(scheduled).toBeDisabled()
})

test('ETA keeps the last snapshot through failures, expires it, and respects timeout and Retry-After', async ({ context, page }) => {
  await mockData(context)
  await page.clock.install()
  await page.addInitScript(({ routeKey, trip, station }) => {
    localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
      trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]), walkOverride: 5 },
    }))
  }, { routeKey, trip: defaultTrip, station })
  const base = Date.now()
  let requests = 0
  await context.route(kmb, async route => {
    requests++
    if (requests === 2) return route.fulfill({ status: 503 })
    if (requests === 3) return // Leave the request pending so the app times out.
    if (requests === 4) return route.fulfill({ status: 429, headers: {
      'Retry-After': '120', 'Access-Control-Expose-Headers': 'Retry-After',
    } })
    const timestamp = new Date(await page.evaluate(() => Date.now())).toISOString()
    await route.fulfill({ json: {
      generated_timestamp: timestamp,
      data: [{ route: '1', dir: 'O', seq: 2, service_type: 1, data_timestamp: timestamp,
        eta: new Date(base + 28 * MINUTE).toISOString() }],
    } })
  })
  await page.goto('.')
  const timer = page.getByRole('timer')
  const temporary = page.getByText('更新暫時失敗', { exact: true })
  const unavailable = page.getByText('ETA 資料未能更新', { exact: true })
  await expect(timer).toHaveText(/^(19|20):/)
  const initialUpdate = (await page.locator('.timemark').textContent())!.slice(-5)
  await page.clock.fastForward(31_000)
  await expect(temporary).toBeVisible()
  await expect(page.locator('.timemark')).toHaveText('上次 ' + initialUpdate)
  await expect(timer).not.toHaveText('—:—')
  await page.clock.fastForward(31_000)
  await expect.poll(() => requests).toBe(3)
  await page.clock.fastForward(11_000)
  await expect(timer).not.toHaveText('—:—')
  await page.clock.fastForward(19_000)
  await expect(unavailable).toBeVisible()
  await expect(timer).toHaveText('—:—')
  expect(requests).toBe(3)
  await page.clock.fastForward(12_000)
  await expect.poll(() => requests).toBe(4)
  await page.clock.fastForward(75_000)
  expect(requests).toBe(4)
  await page.clock.fastForward(46_000)
  await expect.poll(() => requests).toBe(5)
  await expect(timer).not.toHaveText('—:—')
  await expect(temporary).toBeHidden()
  await expect(page.locator('.departure-row[aria-pressed="true"]')).toHaveCount(1)
})

test('Valhalla Retry-After suppresses queued candidates and explicit retries until expiry', async ({ context, page }) => {
  await mockData(context)
  await page.clock.install()
  const requests: number[] = []
  await context.route(routing, async route => {
    requests.push(await page.evaluate(() => Date.now()))
    if (requests.length === 1) await route.fulfill({ status: 429, headers: {
      'Retry-After': '120', 'Access-Control-Expose-Headers': 'Retry-After',
    } })
    else await route.fallback()
  })
  await page.goto('.')
  await navigation(page).getByRole('link', { name: '路線' }).click()
  await page.getByRole('searchbox').fill('尖沙咀碼頭')
  await routeButton(page).click()
  await expect(page.getByText(/只顯示直線距離/)).toBeVisible()
  const retry = async () => {
    await page.getByRole('button', { name: /^上車站/ }).click()
    await page.getByRole('button', { name: '重試步行路線' }).click()
  }
  await page.clock.fastForward(61_000)
  await retry()
  await expect(page.getByText(/只顯示直線距離/)).toBeVisible()
  expect(requests).toHaveLength(1)
  await page.clock.fastForward(60_000)
  await retry()
  await expect(page.getByText('步行路線 · 320 米 · 5 分鐘')).toBeVisible()
  expect(requests).toHaveLength(4)
  for (let i = 1; i < requests.length; i++) expect(requests[i] - requests[i - 1]).toBeGreaterThanOrEqual(1000)
})

test('idle pause survives foreground and resume refreshes ETA without another walk', async ({ context, page }) => {
  await mockData(context)
  const requests = { eta: 0, walk: 0 }
  page.on('request', request => {
    const host = new URL(request.url()).hostname
    if (host === 'data.etabus.gov.hk') requests.eta++
    if (host === 'valhalla1.openstreetmap.de') requests.walk++
  })
  const arrival = new Date(Date.now() + 90 * MINUTE).toISOString()
  await context.route(kmb, async route => {
    const now = await page.evaluate(() => Date.now())
    const timestamp = new Date(now).toISOString()
    await route.fulfill({ json: {
      generated_timestamp: timestamp,
      data: [{ route: '1', dir: 'O', seq: 2, service_type: 1,
        eta: arrival, data_timestamp: timestamp }],
    } })
  })
  await page.clock.install()
  await page.addInitScript(({ routeKey, trip, station, publicOrigin }) => {
    localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
      trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]) },
      manualOrigin: publicOrigin, theme: 'dark', favourites: [],
    }))
  }, { routeKey, trip: defaultTrip, station, publicOrigin })
  await page.goto('.')
  const resume = page.getByRole('button', { name: '繼續更新', exact: true })
  const timer = page.getByRole('timer')
  await expect(timer).toHaveText(/^\d{2}:\d{2}$/)
  await page.waitForLoadState('networkidle')
  const walking = requests.walk
  expect(walking).toBe(1)

  await page.clock.fastForward(29 * MINUTE)
  await expect.poll(() => requests.eta).toBeGreaterThan(1)
  await page.getByRole('button', { name: '增加緩衝時間' }).click()
  await page.clock.fastForward(2 * MINUTE)
  await expect(resume).toBeHidden()
  await expect(timer).toHaveText(/^\d{2}:\d{2}$/)

  await page.clock.fastForward(29 * MINUTE)
  await expect(page.getByText('長時間未有操作，已暫停更新。')).toBeVisible()
  await expect(timer).toHaveText('—:—')
  await expect(page.getByText(/舊資料/)).toBeVisible()
  const pausedCount = requests.eta
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(3 * MINUTE)
  await page.getByRole('button', { name: '增加緩衝時間' }).click()
  await expect(resume).toBeVisible()
  expect(requests.eta).toBe(pausedCount)

  await resume.click()
  await expect.poll(() => requests.eta).toBe(pausedCount + 1)
  await expect(timer).toHaveText(/^\d{2}:\d{2}$/)
  await expect(resume).toBeHidden()
  expect(requests.walk).toBe(walking)
})

type GpsMock = {
  watches: { success: PositionCallback; failure: PositionErrorCallback; options: PositionOptions }[]
  cleared: number[]
}
declare global {
  interface Window { gpsMock: GpsMock }
}

async function openWithMockGps(context: BrowserContext, page: Page) {
  await mockData(context)
  await page.clock.install()
  const origins: { lat: number; lon: number }[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.hostname === 'valhalla1.openstreetmap.de') origins.push(JSON.parse(url.searchParams.get('json')!).locations[0])
  })
  await page.addInitScript(({ routeKey, trip, station }) => {
    localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
      trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]) },
    }))
    const mock: GpsMock = { watches: [], cleared: [] }
    window.gpsMock = mock
    navigator.geolocation.watchPosition = (success, failure, options) => mock.watches.push({ success, failure: failure!, options: options! })
    navigator.geolocation.clearWatch = id => { mock.cleared.push(id) }
  }, { routeKey, trip: defaultTrip, station })
  await page.goto('.')
  await expect.poll(() => page.evaluate(() => window.gpsMock.watches.length)).toBe(1)
  expect(await page.evaluate(() => window.gpsMock.watches[0].options))
    .toEqual({ enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 })
  return {
    origins,
    cleared: () => page.evaluate(() => window.gpsMock.cleared),
    fix: (accuracy: number, lat = publicOrigin.lat, id = 1) => page.evaluate(({ accuracy, lat, lng, id }) => {
      window.gpsMock.watches[id - 1].success({ coords: { latitude: lat, longitude: lng, accuracy } } as GeolocationPosition)
    }, { accuracy, lat, lng: publicOrigin.lng, id }),
    fail: (code: number, id = 1) => page.evaluate(({ code, id }) => {
      window.gpsMock.watches[id - 1].failure({ code } as GeolocationPositionError)
    }, { code, id }),
  }
}

for (const accuracies of [[20], [140, 80, 25]]) {
  test('GPS locks at the accurate fix (' + accuracies.join(' → ') + ' m) and ignores late fixes', async ({ context, page }) => {
    const gps = await openWithMockGps(context, page)
    for (const accuracy of accuracies.slice(0, -1)) {
      await gps.fix(accuracy, publicOrigin.lat + 0.001)
      await page.clock.fastForward(2000)
      await expect(page.getByRole('button', { name: '定位中…' })).toBeVisible()
      await expect(page.locator('.map-origin')).toHaveCount(0)
      expect(gps.origins).toHaveLength(0)
      expect(await gps.cleared()).toEqual([])
    }
    await gps.fix(accuracies.at(-1)!)
    await expect(page.getByRole('button', { name: '位置已鎖定 · 約 ' + accuracies.at(-1) + ' 米' })).toBeVisible()
    expect(await gps.cleared()).toEqual([1])
    await expect(page.getByText('步行路線 · 320 米 · 5 分鐘')).toBeVisible()
    await gps.fix(3, publicOrigin.lat + 0.002)
    await page.clock.fastForward(20_000)
    expect(gps.origins).toEqual([{ lat: publicOrigin.lat, lon: publicOrigin.lng }])
    expect(await gps.cleared()).toEqual([1])
  })
}

for (const accuracy of [45, 100]) {
  test('GPS deadline uses the best ' + accuracy + ' m fix with the required confirmation', async ({ context, page }) => {
    const gps = await openWithMockGps(context, page)
    await gps.fix(accuracy)
    await gps.fix(accuracy + 25, publicOrigin.lat + 0.001)
    await page.clock.fastForward(10_000)
    await expect(page.getByRole('button', { name: '定位中…' })).toBeVisible()
    expect(gps.origins).toHaveLength(0)
    await page.clock.fastForward(5000)
    if (accuracy > 60) {
      await page.setViewportSize({ width: 320, height: 568 })
      await page.getByRole('button', { name: '定位精度較低' }).click()
      await expect(page.getByText(/裝置估算誤差約 100 米/)).toBeVisible()
      await expect(page.getByRole('button', { name: '重新定位' })).toBeVisible()
      await expect(page.getByRole('button', { name: '手動揀位置' })).toBeVisible()
      await expect(page.locator('.map-origin')).toHaveCount(0)
      expect(gps.origins).toHaveLength(0)
      await gps.fix(5, publicOrigin.lat + 0.002)
      await page.getByRole('button', { name: '使用此位置' }).click()
    }
    await expect(page.getByRole('button', { name: '位置已鎖定 · 約 ' + accuracy + ' 米' })).toBeVisible()
    if (accuracy > 60) expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    expect(await gps.cleared()).toEqual([1])
    await expect(page.getByText('步行路線 · 320 米 · 5 分鐘')).toBeVisible()
    expect(gps.origins).toEqual([{ lat: publicOrigin.lat, lon: publicOrigin.lng }])
  })
}

test('GPS rejects coarse fixes and a timed-out retry without accepting cancelled callbacks', async ({ context, page }) => {
  const gps = await openWithMockGps(context, page)
  await gps.fix(190)
  await gps.fix(151)
  await page.clock.fastForward(15_000)
  await page.getByRole('button', { name: '定位未夠準確' }).click()
  await page.getByRole('button', { name: '重新定位' }).click()
  await expect.poll(() => page.evaluate(() => window.gpsMock.watches.length)).toBe(2)
  await gps.fix(5) // A callback from the expired watch must not affect the retry.
  await gps.fail(3, 2)
  await expect(page.getByRole('button', { name: 'GPS 未能定位' })).toBeVisible()
  expect(await gps.cleared()).toEqual([1, 2])
  expect(gps.origins).toHaveLength(0)
})

test('GPS manual selection cancels an active retry and ignores its late callback', async ({ context, page }) => {
  const gps = await openWithMockGps(context, page)
  const locating = page.getByRole('button', { name: '定位中…' })
  await locating.click()
  await page.getByRole('button', { name: '重新定位' }).click()
  await expect.poll(gps.cleared).toEqual([1])
  await expect.poll(() => page.evaluate(() => window.gpsMock.watches.length)).toBe(2)
  await gps.fix(140, publicOrigin.lat, 2)
  await locating.click()
  await page.getByRole('button', { name: '手動揀位置' }).click()
  await page.getByRole('button', { name: '使用呢個位置' }).click()
  await expect(page.getByRole('button', { name: '手動位置' })).toBeVisible()
  await expect.poll(gps.cleared).toEqual([1, 2])
  await gps.fix(3, publicOrigin.lat + 0.002, 2)
  await page.clock.fastForward(15_000)
  await expect(page.getByRole('button', { name: '手動位置' })).toBeVisible()
  expect(gps.origins).toHaveLength(1)
  expect(gps.origins[0].lat).not.toBe(publicOrigin.lat + 0.002)
})

test('locks GPS for the session and routes again only after explicit relocation', async ({ context, page }) => {
  const etaRequests = await mockData(context)
  const origins: { lat: number; lon: number }[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.hostname === 'valhalla1.openstreetmap.de') {
      origins.push(JSON.parse(url.searchParams.get('json')!).locations[0])
    }
  })
  await page.clock.install()
  await page.addInitScript(({ routeKey, trip, station }) => {
    if (!localStorage.getItem('hk-bus-leavenow:v1')) {
      localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
        trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]) },
        manualOrigin: null, theme: 'dark', favourites: [],
      }))
    }
    const geolocation = navigator.geolocation
    const watchPosition = geolocation.watchPosition.bind(geolocation)
    let fixes = 0
    geolocation.watchPosition = (...args) => {
      document.documentElement.dataset.gpsFixes = String(++fixes)
      return watchPosition(...args)
    }
  }, { routeKey, trip: defaultTrip, station })
  await page.goto('.')
  const gps = page.getByRole('button', { name: '位置已鎖定' })
  const marker = page.locator('.map-origin')
  const root = page.locator('html')
  await expect(gps).toBeVisible()
  await expect(page.getByText('步行路線 · 320 米 · 5 分鐘')).toBeVisible()
  await expect(page.getByText('建議班次')).toBeVisible()
  await expect(marker).toBeVisible()
  expect(origins).toEqual([{ lat: publicOrigin.lat, lon: publicOrigin.lng }])

  // Move the device roughly 17 m, inside the old 80 m threshold.
  const moved = { latitude: publicOrigin.lat + 0.00015, longitude: publicOrigin.lng, accuracy: 12 }
  await context.setGeolocation(moved)
  await page.getByRole('button', { name: '增加緩衝時間' }).click()
  await page.locator('.departure-row').last().click()
  const countdown = await page.getByRole('timer').textContent()
  await page.clock.fastForward(61_000)
  await expect(page.getByRole('timer')).not.toHaveText(countdown!)
  await expect.poll(etaRequests).toBeGreaterThan(1)
  await expect(root).toHaveAttribute('data-gps-fixes', '1')

  const etaBeforeForeground = etaRequests()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(11_000)
  await expect.poll(etaRequests).toBeGreaterThan(etaBeforeForeground)
  await expect(root).toHaveAttribute('data-gps-fixes', '1')
  await expect(marker).toBeVisible()
  expect(origins).toHaveLength(1)

  await gps.click()
  await page.getByRole('button', { name: '重新定位', exact: true }).click()
  await expect(root).toHaveAttribute('data-gps-fixes', '2')
  await expect(gps).toBeVisible()
  await expect.poll(() => origins).toEqual([
    { lat: publicOrigin.lat, lon: publicOrigin.lng },
    { lat: moved.latitude, lon: moved.longitude },
  ])
  await expect(marker).toBeVisible()
  await expect(page.getByText('步行路線 · 320 米 · 5 分鐘')).toBeVisible()
})

test('leaving manual location mode never restores an old GPS fix after permission is denied', async ({ context, page }) => {
  await mockData(context)
  await page.addInitScript(origin => {
    let attempts = 0
    navigator.geolocation.watchPosition = (resolve, reject) => {
      if (attempts++ === 0) resolve({ coords: { latitude: origin.lat, longitude: origin.lng, accuracy: 12 } } as GeolocationPosition)
      else reject?.({ code: 1 } as GeolocationPositionError)
      return attempts
    }
  }, publicOrigin)
  await page.goto('.')
  await page.getByRole('button', { name: '位置已鎖定' }).click()
  await page.getByRole('button', { name: '手動揀位置' }).click()
  await page.getByRole('button', { name: '使用呢個位置' }).click()
  await page.getByRole('button', { name: '手動位置' }).click()
  await page.getByRole('button', { name: '轉用 GPS 定位' }).click()
  await expect(page.getByRole('button', { name: 'GPS 未授權' })).toBeVisible()
  await expect(page.locator('.map-origin')).toHaveCount(0)
})

test('walking cache rejects corrupt paths, reuses a valid response, and expires old entries', async ({ context, page }) => {
  await mockData(context)
  let requests = 0
  page.on('request', request => {
    if (new URL(request.url()).hostname === 'valhalla1.openstreetmap.de') requests++
  })
  await page.addInitScript(({ routeKey, trip, station, origin }) => {
    if (localStorage.getItem('hk-bus-leavenow:v1')) return
    localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
      trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]) },
      manualOrigin: origin, theme: 'dark', favourites: [],
    }))
    const key = JSON.stringify(['https://valhalla1.openstreetmap.de/route', origin.lat, origin.lng, 22.32495, 114.17448, 4.5])
    localStorage.setItem('hk-bus-leavenow:walk:v1', JSON.stringify([
      { key, time: Date.now(), walk: { seconds: 300, metres: 320, path: null } },
    ]))
  }, { routeKey, trip: defaultTrip, station, origin: publicOrigin })
  await page.goto('.')
  const walked = page.getByText('步行路線 · 320 米 · 5 分鐘')
  await expect(walked).toBeVisible()
  expect(requests).toBe(1)
  await page.reload()
  await expect(walked).toBeVisible()
  expect(requests).toBe(1)
  await page.evaluate(() => {
    const key = 'hk-bus-leavenow:walk:v1'
    const [entry] = JSON.parse(localStorage.getItem(key)!)
    entry.time -= 8 * 24 * 60 * 60 * 1000
    localStorage.setItem(key, JSON.stringify([entry]))
  })
  await page.reload()
  await expect(walked).toBeVisible()
  expect(requests).toBe(2)
})

test('GPS denial, manual origin and stop, routing failure and persistent walking override', async ({ context, page }) => {
  await mockData(context, { denied: true, walkFails: true })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        watchPosition: (_: unknown, reject: (error: { code: number }) => void) => { reject({ code: 1 }); return 1 },
        clearWatch: () => undefined,
      },
    })
  })
  await page.goto('.')
  await page.getByRole('button', { name: 'GPS 未授權' }).click()
  await page.getByRole('button', { name: '手動揀位置' }).click()
  await page.getByRole('button', { name: '使用呢個位置' }).click()
  await expect(page.getByRole('button', { name: '手動位置' })).toBeVisible()
  await navigation(page).getByRole('link', { name: '路線' }).click()
  await page.getByRole('searchbox').fill('尖沙咀碼頭')
  await routeButton(page).click()
  await page.getByRole('button', { name: /上車站/ }).click()
  await expect(page.getByRole('dialog').getByText('洗衣街')).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button', { name: /協和小學/ }).click()
  await expect(page.getByText('上車站 · 已鎖定')).toBeVisible()
  await expect(page.getByText(/只顯示直線距離/)).toBeVisible()
  await expect(page.getByText('需要步行時間')).toBeVisible()
  await page.getByRole('button', { name: '設定步行時間' }).click()
  await page.getByLabel('手動步行時間（分鐘）').fill('6')
  await page.getByRole('button', { name: '儲存步行設定' }).click()
  await page.getByRole('button', { name: '關閉', exact: true }).click()
  await expect(page.getByText('手動步行')).toBeVisible()
  await expect(page.getByRole('timer')).not.toHaveText('—:—')
  await page.reload()
  await expect(page.getByText('手動步行')).toBeVisible()
  await expect(page.getByText('協和小學，MOKO')).toBeVisible()
  await page.setViewportSize({ width: 320, height: 780 })
  await page.getByRole('button', { name: '設定', exact: true }).click()
  await page.getByLabel('外觀').selectOption('light')
  await page.getByRole('button', { name: '關閉', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

for (const scenario of [{ old: true, expected: 'ETA 資料未能更新' }, { empty: true, expected: '暫時未有班次' }]) {
  test(scenario.expected + ' never displays zero minutes', async ({ context, page }) => {
    await mockData(context, scenario)
    await page.addInitScript(({ routeKey, trip, station, origin }) => {
      localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
        trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 1]), walkOverride: 5 },
        manualOrigin: origin, theme: 'dark', favourites: [],
      }))
    }, { routeKey, trip: defaultTrip, station, origin: publicOrigin })
    await page.goto('.')
    await expect(page.getByText(scenario.expected, { exact: true })).toBeVisible()
    await expect(page.getByRole('timer')).toHaveText('—:—')
  })
}

test('closing the expanded map immediately after zoom leaves no pending Leaflet error', async ({ context, page }) => {
  await mockData(context)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('.')
  await page.getByRole('button', { name: '放大地圖' }).click()
  await page.getByRole('button', { name: '放大', exact: true }).click()
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => {
    document.querySelector<HTMLButtonElement>('dialog button[aria-label="關閉"]')!.click()
    resolve()
  })))
  await page.waitForTimeout(300) // Leaflet's zoom transition fallback runs after 250 ms.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('mobile browser zoom stays fixed while Leaflet handles touch gestures', async ({ context, page }) => {
  await mockData(context)
  await page.goto('.')
  await expect(page.getByRole('button', { name: '位置已鎖定' })).toBeVisible()
  const cdp = await context.newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  async function pinch(x: number, y: number) {
    await touch('touchStart', [{ x: x - 22, y }, { x: x + 22, y }])
    for (const radius of [35, 50, 66, 82]) {
      await touch('touchMove', [{ x: x - radius, y }, { x: x + radius, y }])
    }
    await touch('touchEnd', [])
  }
  const scale = () => page.evaluate(() => window.visualViewport?.scale)
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /maximum-scale=1, user-scalable=no/)
  await expect(page.locator('body')).toHaveCSS('touch-action', 'pan-x pan-y')
  await pinch(190, 520)
  await page.touchscreen.tap(190, 520)
  await page.touchscreen.tap(190, 520)
  expect(await scale()).toBe(1)

  await page.getByRole('button', { name: '放大地圖' }).tap()
  const dialog = page.getByRole('dialog')
  const map = dialog.locator('.map-canvas')
  await expect(map).toHaveCSS('touch-action', 'none')
  await expect.poll(() => map.locator('.leaflet-tile-loaded').count()).toBeGreaterThan(0)
  const zoom = () => map.locator('.leaflet-tile-loaded').evaluateAll(tiles =>
    Math.max(...tiles.map(tile => Number(new URL((tile as HTMLImageElement).src).pathname.split('/')[1]))))
  const box = (await map.boundingBox())!
  const x = Math.round(box.x + box.width / 2)
  const y = Math.round(box.y + box.height / 2)
  const initialZoom = await zoom()
  await pinch(x, y)
  await expect.poll(zoom).toBeGreaterThan(initialZoom)
  await expect(map.locator('.leaflet-zoom-anim')).toHaveCount(0)
  const pinchedZoom = await zoom()
  await dialog.getByRole('button', { name: '縮小', exact: true }).tap()
  await expect.poll(zoom).toBeLessThan(pinchedZoom)
  await expect(map.locator('.leaflet-zoom-anim')).toHaveCount(0)
  const beforeDoubleTap = await zoom()
  await page.touchscreen.tap(x, y)
  await page.touchscreen.tap(x, y)
  await expect.poll(zoom).toBeGreaterThan(beforeDoubleTap)
  await expect(map.locator('.leaflet-zoom-anim')).toHaveCount(0)
  const pane = map.locator('.leaflet-map-pane')
  const beforePan = await pane.getAttribute('style')
  await touch('touchStart', [{ x, y }])
  for (const shift of [15, 30, 55, 80]) await touch('touchMove', [{ x: x - shift, y }])
  await touch('touchEnd', [])
  await expect(pane).not.toHaveAttribute('style', beforePan!)
  expect(await scale()).toBe(1)
  await dialog.getByRole('button', { name: '關閉', exact: true }).tap()
  await page.setViewportSize({ width: 412, height: 530 })
  await touch('touchStart', [{ x: 200, y: 440 }])
  for (const y of [410, 380, 345, 300]) await touch('touchMove', [{ x: 200, y }])
  await touch('touchEnd', [])
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
})

test('standalone manifest, icons, scoped service worker and offline navigation on the repository subpath', async ({ context, page, request }) => {
  await mockData(context)
  await page.goto('.')
  await expect(page).toHaveTitle('留多陣 · LeaveNow HK')
  await expect(page.getByRole('link', { name: '留多陣 LeaveNow 首頁' })).toHaveText('留多陣LeaveNow')
  const manifest = await request.get('manifest.webmanifest')
  expect(manifest.ok()).toBeTruthy()
  const metadata = await manifest.json()
  expect(metadata).toMatchObject({ id: './', name: '留多陣 LeaveNow HK', short_name: '留多陣', scope: './', start_url: './', display: 'standalone' })
  for (const icon of metadata.icons) expect((await request.get(icon.src)).ok()).toBeTruthy()
  expect((await request.get('apple-touch-icon-mint.png')).ok()).toBeTruthy()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? '')).toMatch(/\/HK-Bus-LeaveNow\/sw\.js$/)
  await page.reload()
  await navigation(page).getByRole('link', { name: '路線' }).click()
  await expect(page.getByRole('heading', { name: '選擇路線' })).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('目前離線，到站預報暫停更新。')).toBeVisible()
  const icons = ['icon-mint.svg', 'apple-touch-icon-mint.png', ...metadata.icons.map((icon: { src: string }) => icon.src)]
  expect(await page.evaluate(async urls => Promise.all(urls.map(async url => (await fetch(url)).ok)), icons))
    .toEqual(icons.map(() => true))
  await expect(page.getByText('往 尖沙咀碼頭').first()).toBeVisible()
  await navigation(page).getByRole('link', { name: '常用' }).click()
  await expect(page.getByRole('heading', { name: '常用路線' })).toBeVisible()
})

test('live browser: upstream catalogue, KMB ETA and Valhalla pedestrian geometry', async ({ context, page }) => {
  test.skip(process.env.HK_LIVE !== '1', 'Live verification is opt-in to respect public API limits.')
  await context.route(mapTiles, route => route.abort())
  await page.addInitScript(({ routeKey, trip, station, origin }) => {
    localStorage.setItem('hk-bus-leavenow:v1', JSON.stringify({
      trip: { ...trip, routeKey, lockedStop: JSON.stringify([station, 13]) },
      manualOrigin: origin, theme: 'dark', favourites: [],
    }))
  }, { routeKey, trip: defaultTrip, station, origin: publicOrigin })
  const walkResponse = page.waitForResponse(response => response.url().startsWith('https://valhalla1.openstreetmap.de/route?'))
  const etaResponse = page.waitForResponse(response => response.url().startsWith('https://data.etabus.gov.hk/v1/transport/kmb/eta/'))
  await page.goto('.')
  await expect(page.getByText(/拔萃男書院/).first()).toBeVisible({ timeout: 18_000 })
  await expect(page.getByText(/步行路線 · [\d.]+ 米 · \d+ 分鐘/)).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('.leaflet-overlay-pane path').first()).toBeVisible()
  const [pedestrian, kmb] = await Promise.all([walkResponse, etaResponse])
  expect(pedestrian.ok()).toBeTruthy()
  expect(kmb.ok()).toBeTruthy()
  const walkData = await pedestrian.json()
  const etaData = await kmb.json()
  expect(walkData.trip.summary.time).toBeGreaterThan(0)
  expect(Array.isArray(etaData.data)).toBeTruthy()
  await expect(page.getByText(/更新 \d{2}:\d{2}/)).toBeVisible()
  console.log('Live browser walker:', walkData.trip.summary.length, 'km,', walkData.trip.summary.time, 'seconds; KMB timestamp:', etaData.generated_timestamp, 'rows:', etaData.data.length)
})
