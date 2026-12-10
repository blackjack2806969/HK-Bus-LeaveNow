import { useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, BusFront, ChevronRight, Delete, Keyboard, LocateFixed, Search, X } from 'lucide-react'
import type { EtaDb } from 'hk-bus-eta'
import { distance, operators } from './model'
import type { BusRoute, Point } from './model'

const categories = { bus: '巴士', minibus: '小巴', all: '全部' } as const
type Category = keyof typeof categories
const preferredLetters = 'ABCEKMNPRSX'
const digits = '123456789'
const categoryKey = 'hk-bus-leavenow:route-category:v1'

const scrub = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s/g, '')

export function RouteDetail({ item, className }: { item: BusRoute; className?: string }) {
  const { route, company } = item
  const type = Number(route.serviceType)
  return <div className={className ?? 'route-detail'}>
    <div className="route-meta"><span>{operators[company]}</span>{type > 1 && <span>服務類別 {type}</span>}{item.variant && <span>{item.variant}</span>}</div>
    <strong>往 {route.dest.zh || route.dest.en}</strong>
    <small>{route.orig.zh || route.orig.en} <ArrowRight size={12} /> {route.dest.zh || route.dest.en}</small>
  </div>
}

export function Routes({ routes, db, origin, selected, choose, openLocation, catalogueError, retry }: {
  routes: BusRoute[]
  db?: EtaDb
  origin: Point | null
  selected: string
  choose: (item: BusRoute) => void
  openLocation: () => void
  catalogueError: boolean
  retry: () => void
}) {
  const [query, setQuery] = useState('')
  const [keyboard, setKeyboard] = useState<'closed' | 'keypad' | 'native'>('closed')
  const input = useRef<HTMLInputElement>(null)
  const keypadOpen = keyboard === 'keypad'
  const letters = useMemo(() => {
    const order = preferredLetters + 'DFGHIJLOQTUVWYZ'
    const available = new Set(routes.flatMap(item => item.route.route.toUpperCase().match(/[A-Z]/g) ?? []))
    return [...order].filter(letter => available.has(letter))
  }, [routes])

  function updateQuery(value: string) {
    setQuery(value)
    setLimit(30)
  }

  function dismissKeypad() {
    input.current?.blur()
    setKeyboard('closed')
  }

  function switchKeyboard() {
    const field = input.current!
    const next = keypadOpen ? 'native' : 'keypad'
    // Set the input mode before focusing, within the tap gesture used by Safari.
    field.blur()
    field.inputMode = next === 'native' ? 'search' : 'none'
    field.focus()
    setKeyboard(next)
  }
  const [category, setCategory] = useState<Category>(() => {
    try {
      const value = localStorage.getItem(categoryKey)
      if (value === 'bus' || value === 'minibus' || value === 'all') return value
    } catch {
      // The filter still works if device storage is unavailable.
    }
    return 'bus'
  })
  const [filter, setFilter] = useState<'nearby' | 'all'>(origin ? 'nearby' : 'all')
  const [limit, setLimit] = useState(30)
  const nearby = useMemo(() => {
    const result = new Map<string, number>()
    if (!origin || !db) return result
    const near = new Map<string, number>()
    for (const [id, stop] of Object.entries(db.stopList)) {
      if (!stop.location) continue
      const metres = distance(origin, stop.location)
      if (metres <= 800) near.set(id, metres)
    }
    for (const item of routes) {
      const stops = item.route.stops[item.company]
      const best = Math.min(...stops.slice(0, -1).map(id => near.get(id) ?? Infinity))
      if (best !== Infinity) result.set(item.key, best)
    }
    return result
  }, [routes, db, origin])
  const term = scrub(query)
  const searching = !!term
  const list = routes.filter(item => {
    if (category !== 'all' && (item.company === 'gmb') !== (category === 'minibus')) return false
    const { route } = item
    if (searching) return [route.route, route.orig.zh, route.orig.en, route.dest.zh, route.dest.en].some(s => scrub(s).includes(term))
    return filter === 'all' || nearby.has(item.key)
  })
  if (searching) list.sort((a, b) => Number(scrub(b.route.route) === term) - Number(scrub(a.route.route) === term))
  else if (filter === 'nearby') list.sort((a, b) => nearby.get(a.key)! - nearby.get(b.key)!)

  function chooseCategory(value: Category) {
    setCategory(value)
    setLimit(30)
    try {
      localStorage.setItem(categoryKey, value)
    } catch {
      // Keep the in-memory selection if device storage is unavailable.
    }
  }

  return <section className="page routes-page">
    <div className="route-search-content">
      <div className="page-heading"><h1>選擇路線</h1><p>揀巴士路線同方向，再搵合適嘅車站。</p></div>
      <div className="search"><Search size={21} /><input ref={input} type="search" placeholder="搜尋路線編號或目的地" value={query}
        inputMode={keyboard === 'native' ? 'search' : 'none'} autoComplete="off"
        onFocus={() => { if (keyboard === 'closed') setKeyboard('keypad') }}
        onClick={() => { if (keyboard === 'closed') setKeyboard('keypad') }}
        onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) dismissKeypad() }}
        onChange={event => updateQuery(event.target.value)} aria-label="搜尋路線編號或目的地" />
        {query && <button type="button" aria-label="清除搜尋" onClick={() => updateQuery('')}><X size={18} /></button>}
        {keyboard === 'native' && <button type="button" onClick={switchKeyboard}
          aria-label="使用路線鍵盤" title="使用路線鍵盤"><Keyboard size={21} /></button>}
      </div>
      <div className="segmented route-categories" role="group" aria-label="交通工具">
        {(Object.keys(categories) as Category[]).map(value => <button type="button" key={value}
          className={category === value ? 'active' : ''} aria-pressed={category === value}
          onClick={() => chooseCategory(value)}>{categories[value]}</button>)}
      </div>
      {!searching && <div className="segmented" aria-label="路線範圍">
        <button type="button" className={filter === 'nearby' ? 'active' : ''} onClick={() => { setFilter('nearby'); setLimit(30) }}><LocateFixed size={16} /> 附近路線</button>
        <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => { setFilter('all'); setLimit(30) }}><BusFront size={16} /> 全部路線</button>
      </div>}
      <div className="section-heading"><h2>{searching ? '搜尋結果' : filter === 'nearby' ? '附近車站路線' : '所有路線'}</h2>{db && <span>{list.length} 條</span>}</div>
      {!db ? <div className="empty card">{catalogueError ? '路線資料未能載入。' : '載入香港巴士路線…'}{catalogueError && <button className="secondary" onClick={retry}>再試一次</button>}</div>
        : !list.length ? <div className="empty card">
          {filter === 'nearby' && !searching && !origin ? <>設定出發位置先可以睇附近路線。<button className="secondary" onClick={openLocation}>設定位置</button></> : searching || filter === 'all' ? '搵唔到相符嘅路線。' : '附近 800 米內未有路線。'}
        </div> : <div className="route-list card">
          {list.slice(0, limit).map(item => <button type="button" className="route-row" key={item.key} aria-pressed={selected === item.key} onClick={() => choose(item)}>
            <span className="route-number">{item.route.route}</span>
            <RouteDetail item={item} />
            {filter === 'nearby' && !searching && <small>{Math.round(nearby.get(item.key)!)} 米</small>}
            <ChevronRight size={18} />
          </button>)}
        </div>}
      {list.length > limit && <button className="secondary load-more" type="button" onClick={() => setLimit(limit + 30)}>顯示更多 <ArrowDown size={16} /></button>}
    </div>
    {keypadOpen && <div className="route-keypad" role="group" aria-label="路線鍵盤">
      <div className="route-keypad-top">
        <button type="button" onClick={switchKeyboard}><Keyboard size={16} /> 系統鍵盤</button>
        <button type="button" onClick={dismissKeypad}>收起鍵盤 <ArrowDown size={16} /></button>
      </div>
      <div className="route-keypad-keys">
        <div className="route-keypad-digits">
          {[...digits].map(digit => <button type="button" key={digit} onClick={() => updateQuery(query + digit)}>{digit}</button>)}
          <button type="button" onClick={() => updateQuery('')}>清除</button>
          <button type="button" onClick={() => updateQuery(query + '0')}>0</button>
          <button type="button" aria-label="退格" onClick={() => updateQuery([...query].slice(0, -1).join(''))}><Delete size={21} /></button>
        </div>
        <div className="route-keypad-letters" role="group" aria-label="路線字母">
          {letters.map(letter => <button type="button" key={letter} onClick={() => updateQuery(query + letter)}>{letter}</button>)}
        </div>
      </div>
    </div>}
  </section>
}
