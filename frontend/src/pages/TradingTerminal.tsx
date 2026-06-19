import React, { useState, useEffect, useRef, useCallback, memo } from 'react'
import { useBinanceMarket } from '../hooks/useBinanceMarket'
import type { AggTrade, OrderBook, Ticker } from '../hooks/useBinanceMarket'

// ─── Color palette (matches PHP page) ─────────────────────────────────────
const C = {
  bg:     '#0b0e11', bg2: '#161a1e', bg3: '#1e2329',
  border: '#2b3139', accent: '#a855f7',
  green:  '#0ecb81', red: '#f6465d',
  text:   '#eaecef', muted: '#848e9c', yellow: '#f0b90b',
}

// ─── Symbol list ─────────────────────────────────────────────────────────
const POPULAR_SYMBOLS = [
  'BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT',
  'ADAUSDT','DOGEUSDT','AVAXUSDT','DOTUSDT','LINKUSDT',
  'LTCUSDT','MATICUSDT','ATOMUSDT','NEARUSDT','APTUSDT',
  'ARBUSDT','OPUSDT','INJUSDT','SEIUSDT','SUIUSDT',
  'AAVEUSDT','UNIUSDT','FILUSDT','VETUSDT','TRXUSDT',
  'XLMUSDT','ALGOUSDT','FTMUSDT','SANDUSDT','MANAUSDT',
]

// ─── Symbol Search Picker ──────────────────────────────────────────────────
function SymbolPicker({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const [open, setOpen]         = useState(false)
  const [query, setQuery]       = useState('')
  const containerRef            = useRef<HTMLDivElement>(null)
  const inputRef                = useRef<HTMLInputElement>(null)

  const filtered = query
    ? POPULAR_SYMBOLS.filter(s => s.includes(query.toUpperCase()))
    : POPULAR_SYMBOLS

  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false); setQuery('')
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
  }, [open])

  return (
    <div ref={containerRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 6, background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 6, color: C.text, fontSize: 14, fontWeight: 700, padding: '5px 10px', cursor: 'pointer' }}
      >
        {value}
        <span style={{ fontSize: 10, color: C.muted }}>▼</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: '110%', left: 0, width: 200, background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 8, zIndex: 1000, boxShadow: '0 8px 32px rgba(0,0,0,.5)', overflow: 'hidden' }}>
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Поиск символа..."
            style={{ width: '100%', padding: '8px 12px', background: C.bg2, border: 'none', borderBottom: `1px solid ${C.border}`, color: C.text, fontSize: 12, outline: 'none', boxSizing: 'border-box' }}
          />
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {filtered.map(s => (
              <button
                key={s}
                onClick={() => { onChange(s); setOpen(false); setQuery('') }}
                style={{ display: 'block', width: '100%', padding: '7px 12px', background: s === value ? 'rgba(168,85,247,.15)' : 'transparent', border: 'none', color: s === value ? C.accent : C.text, fontSize: 12, fontWeight: s === value ? 700 : 400, cursor: 'pointer', textAlign: 'left' }}
              >
                {s}
              </button>
            ))}
            {!filtered.length && (
              <div style={{ padding: '10px 12px', color: C.muted, fontSize: 12 }}>Не найдено</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Types ────────────────────────────────────────────────────────────────
interface Profile  { id: string; name: string; category: string }
interface Position {
  symbol: string; positionAmt: string; entryPrice: string
  markPrice: string; unrealizedProfit: string
  liquidationPrice: string; isolatedMargin: string
}
interface OOrder {
  symbol: string; orderId: number; time: number
  type: string; side: string; price: string
  origQty: string; executedQty: string; status: string
}
interface TradeRecord {
  time: number; symbol: string; side: string
  price: string; qty: string; realizedPnl: string; commission: string
}
interface PnlRecord {
  time: number; incomeType: string; symbol: string; income: string; asset: string
}
interface ToastItem { id: number; msg: string; type: 'success' | 'error' | 'info' }
type OrderType  = 'MARKET' | 'LIMIT' | 'STOP_LIMIT' | 'STOP_MARKET' | 'TAKE_PROFIT' | 'TAKE_PROFIT_MARKET' | 'TRAILING_STOP_MARKET'
type Side       = 'BUY' | 'SELL'
type MarginType = 'CROSSED' | 'ISOLATED'
type Market     = 'futures' | 'spot'
type BottomTab  = 'positions' | 'orders' | 'history' | 'pnl'

// ─── Helpers ───────────────────────────────────────────────────────────────
function fmtPrice(v: number | string): string {
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (!n || isNaN(n)) return '—'
  if (n >= 1000) return n.toLocaleString('ru', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (n >= 1)    return n.toFixed(4)
  return n.toFixed(6)
}
function fmtVol(v: number | string): string {
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (!n || isNaN(n)) return '—'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K'
  return n.toFixed(2)
}

// ─── TradingView Chart ─────────────────────────────────────────────────────
const TradingViewChart = memo(function TradingViewChart({
  symbol, market,
}: { symbol: string; market: Market }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetRef    = useRef<{ remove(): void } | null>(null)

  useEffect(() => {
    function initWidget() {
      if (!containerRef.current) return
      widgetRef.current?.remove()
      widgetRef.current = null
      containerRef.current.innerHTML = ''
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const TV = (window as any).TradingView
      if (!TV) return
      widgetRef.current = new TV.widget({
        autosize:          true,
        symbol:            'BINANCE:' + symbol + (market === 'futures' ? '.P' : ''),
        interval:          '15',
        timezone:          'Europe/Moscow',
        theme:             'dark',
        style:             '1',
        locale:            'ru',
        toolbar_bg:        C.bg2,
        enable_publishing: false,
        hide_side_toolbar: false,
        allow_symbol_change: true,
        save_image:        false,
        container_id:      'tv-chart-react',
        withdateranges:    true,
        hide_top_toolbar:  false,
        // User can add RSI/MACD manually via TradingView's indicator panel
      })
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).TradingView) {
      initWidget()
    } else {
      let script = document.getElementById('tv-js-script') as HTMLScriptElement | null
      if (!script) {
        script = document.createElement('script')
        script.id  = 'tv-js-script'
        script.src = 'https://s3.tradingview.com/tv.js'
        document.head.appendChild(script)
      }
      script.addEventListener('load', initWidget)
      return () => script!.removeEventListener('load', initWidget)
    }

    return () => { widgetRef.current?.remove(); widgetRef.current = null }
  }, [symbol, market])

  return (
    <div
      ref={containerRef}
      id="tv-chart-react"
      style={{ width: '100%', height: '100%' }}
    />
  )
})

// ─── Order Book ────────────────────────────────────────────────────────────
function OrderBookPanel({ orderBook, onPriceClick }: { orderBook: OrderBook; onPriceClick?: (p: string) => void }) {
  const asks  = orderBook.asks.slice(0, 10).reverse()  // ascending → reverse so best ask is at bottom
  const bids  = orderBook.bids.slice(0, 10)            // descending — best bid first
  const qtys  = [...asks, ...bids].map(([, q]) => parseFloat(q))
  const maxQ  = qtys.length ? Math.max(...qtys) : 1



  function Row({ entry, side }: { entry: [string, string]; side: 'ask' | 'bid' }) {
    const [p, q] = entry
    const pf = parseFloat(p), qf = parseFloat(q)
    const pct = Math.min(Math.round((qf / maxQ) * 100), 100)
    return (
      <div
        onClick={() => onPriceClick?.(p)}
        style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '2px 10px', fontSize: 12, cursor: onPriceClick ? 'pointer' : 'default' }}
      >
        <div style={{
          position: 'absolute', inset: 0, right: 'auto',
          width: pct + '%',
          background: side === 'ask' ? 'rgba(246,70,93,.09)' : 'rgba(14,203,129,.09)',
        }} />
        <span style={{ color: side === 'ask' ? C.red : C.green, position: 'relative', fontWeight: 500 }}>{fmtPrice(pf)}</span>
        <span style={{ textAlign: 'center', position: 'relative', color: C.muted }}>{qf.toFixed(4)}</span>
        <span style={{ textAlign: 'right', position: 'relative', color: C.muted }}>{fmtPrice(pf * qf)}</span>
      </div>
    )
  }

  return (
    <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', borderRight: `1px solid ${C.border}` }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, padding: '6px 10px', borderBottom: `1px solid ${C.border}`, textTransform: 'uppercase', letterSpacing: '.5px', flexShrink: 0 }}>
        Стакан ордеров
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '4px 10px', fontSize: 10, color: C.muted, borderBottom: `1px solid ${C.border}` }}>
        <span>Цена</span><span style={{ textAlign: 'center' }}>Кол-во</span><span style={{ textAlign: 'right' }}>Сумма</span>
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {asks.length === 0 && (
          <div style={{ padding: '20px 10px', textAlign: 'center', color: C.muted, fontSize: 12 }}>Подключение...</div>
        )}
        {asks.map((e, i) => <Row key={i} entry={e} side="ask" />)}
        <div style={{ height: 1, background: C.border, flexShrink: 0 }} />
        {bids.map((e, i) => <Row key={i} entry={e} side="bid" />)}
      </div>
    </div>
  )
}

// ─── Recent Trades ─────────────────────────────────────────────────────────
function TradesFeedPanel({ trades }: { trades: AggTrade[] }) {
  return (
    <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, padding: '6px 10px', borderBottom: `1px solid ${C.border}`, textTransform: 'uppercase', letterSpacing: '.5px', flexShrink: 0 }}>
        Последние сделки
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '4px 10px', fontSize: 10, color: C.muted, borderBottom: `1px solid ${C.border}` }}>
        <span>Цена</span><span style={{ textAlign: 'center' }}>Кол-во</span><span style={{ textAlign: 'right' }}>Время</span>
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {trades.length === 0 && (
          <div style={{ padding: '20px 10px', textAlign: 'center', color: C.muted, fontSize: 12 }}>
            Подключение...
          </div>
        )}
        {trades.map((t, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', padding: '2px 10px', fontSize: 12 }}>
            <span style={{ color: t.isBuyerMaker ? C.red : C.green }}>{fmtPrice(t.price)}</span>
            <span style={{ textAlign: 'center' }}>{parseFloat(t.qty).toFixed(4)}</span>
            <span style={{ textAlign: 'right', color: C.muted }}>{new Date(t.time).toLocaleTimeString('ru')}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Ticker Strip ──────────────────────────────────────────────────────────
function TickerStrip({ ticker, market }: { ticker: Ticker; market: Market }) {
  const pct     = parseFloat(ticker.priceChangePercent)
  const pctStr  = ticker.priceChangePercent ? (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%' : '—'
  const pctColor = !ticker.priceChangePercent ? C.text : pct >= 0 ? C.green : C.red

  let fundingStr = '—'
  if (market === 'futures' && ticker.fundingRate !== undefined) {
    const rate = (parseFloat(ticker.fundingRate) * 100).toFixed(4)
    if (ticker.nextFundingTime) {
      const ms = ticker.nextFundingTime - Date.now()
      const h  = Math.floor(ms / 3600000)
      const m  = Math.floor((ms % 3600000) / 60000)
      fundingStr = `${rate}% / ${h}ч ${m}м`
    } else {
      fundingStr = `${rate}%`
    }
  }

  const item = (label: string, value: string, color = C.text) => (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <span style={{ fontSize: 10, color: C.muted }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color }}>{value || '—'}</span>
    </div>
  )

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, flex: 1, overflow: 'hidden', padding: '0 8px' }}>
      {item('Последняя цена', fmtPrice(ticker.lastPrice))}
      {item('24ч Изм.', pctStr, pctColor)}
      {item('24ч Макс.', fmtPrice(ticker.highPrice))}
      {item('24ч Мин.', fmtPrice(ticker.lowPrice))}
      {item('24ч Объём', fmtVol(ticker.volume))}
      {item('Фандинг / Осталось', fundingStr)}
    </div>
  )
}

// ─── Bottom Panel (positions, orders, history, pnl) ────────────────────────
interface BottomPanelProps {
  tab: BottomTab
  setTab: (t: BottomTab) => void
  positions: Position[]
  openOrders: OOrder[]
  history: TradeRecord[]
  pnl: PnlRecord[]
  onClosePos: (sym: string, side: string, qty: string) => void
  onCancelOrd: (sym: string, id: number, type: string) => void
}

function BottomPanel({
  tab, setTab, positions, openOrders, history, pnl,
  onClosePos, onCancelOrd,
}: BottomPanelProps) {
  const tabStyle = (t: BottomTab) => ({
    padding: '8px 16px', border: 'none', background: 'transparent', cursor: 'pointer',
    color: tab === t ? C.accent : C.muted,
    fontSize: 12, fontWeight: 600,
    borderBottom: tab === t ? `2px solid ${C.accent}` : '2px solid transparent',
    transition: 'all .15s',
  })

  const thStyle: React.CSSProperties = { padding: '6px 10px', textAlign: 'left', fontWeight: 600, color: C.muted, fontSize: 11, background: C.bg2, borderBottom: `1px solid ${C.border}` }
  const tdStyle: React.CSSProperties = { padding: '6px 10px', fontSize: 12, borderBottom: `1px solid ${C.border}` }
  const empty = (cols: number, msg: string) => (
    <tr><td colSpan={cols} style={{ ...tdStyle, color: C.muted, textAlign: 'center', padding: '14px 10px' }}>{msg}</td></tr>
  )

  return (
    <div style={{ height: 220, background: C.bg2, borderTop: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
      <div style={{ display: 'flex', borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
        {(['positions','orders','history','pnl'] as BottomTab[]).map(t => (
          <button key={t} style={tabStyle(t)} onClick={() => setTab(t)}>
            {t === 'positions' ? `Позиции (${positions.length})`
             : t === 'orders' ? `Ордера (${openOrders.length})`
             : t === 'history' ? 'История'
             : 'PnL'}
          </button>
        ))}
      </div>
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {tab === 'positions' && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Символ','Сторона','Кол-во','Вход','Марк','Ликвид.','Маржа','PnL','ROE',''].map((h, i) => (
                  <th key={i} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!positions.length && empty(10, 'Нет открытых позиций')}
              {positions.map((p, i) => {
                const amt  = parseFloat(p.positionAmt || '0')
                const pnl  = parseFloat(p.unrealizedProfit || '0')
                const entry = parseFloat(p.entryPrice || '0')
                const side  = amt > 0 ? 'LONG' : 'SHORT'
                const roe   = entry > 0 ? ((pnl / (Math.abs(amt) * entry)) * 100).toFixed(2) : '—'
                const color = pnl >= 0 ? C.green : C.red
                return (
                  <tr key={i}>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{p.symbol}</td>
                    <td style={{ ...tdStyle, color: amt > 0 ? C.green : C.red, fontWeight: 700 }}>{side}</td>
                    <td style={tdStyle}>{Math.abs(amt)}</td>
                    <td style={tdStyle}>{fmtPrice(entry)}</td>
                    <td style={tdStyle}>{fmtPrice(p.markPrice)}</td>
                    <td style={{ ...tdStyle, color: C.red }}>{fmtPrice(p.liquidationPrice)}</td>
                    <td style={tdStyle}>{fmtPrice(p.isolatedMargin)}</td>
                    <td style={{ ...tdStyle, color, fontWeight: 700 }}>{pnl >= 0 ? '+' : ''}{pnl.toFixed(4)} USDT</td>
                    <td style={{ ...tdStyle, color }}>{roe}%</td>
                    <td style={tdStyle}>
                      <button
                        onClick={() => onClosePos(p.symbol, amt > 0 ? 'SELL' : 'BUY', String(Math.abs(amt)))}
                        style={{ padding: '3px 8px', borderRadius: 4, border: `1px solid ${C.red}`, background: 'rgba(246,70,93,.12)', color: C.red, fontSize: 10, cursor: 'pointer' }}
                      >Закрыть</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {tab === 'orders' && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Время','Символ','Тип','Сторона','Цена','Кол-во','Исполнено','Статус',''].map((h, i) => (
                  <th key={i} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!openOrders.length && empty(9, 'Нет открытых ордеров')}
              {openOrders.map((o, i) => (
                <tr key={i}>
                  <td style={{ ...tdStyle, color: C.muted }}>{o.time ? new Date(o.time).toLocaleString('ru') : '—'}</td>
                  <td style={{ ...tdStyle, fontWeight: 700 }}>{o.symbol}</td>
                  <td style={tdStyle}>{o.type}</td>
                  <td style={{ ...tdStyle, color: o.side === 'BUY' ? C.green : C.red }}>{o.side}</td>
                  <td style={tdStyle}>{fmtPrice(o.price)}</td>
                  <td style={tdStyle}>{o.origQty || '—'}</td>
                  <td style={tdStyle}>{o.executedQty || '—'}</td>
                  <td style={tdStyle}>{o.status || '—'}</td>
                  <td style={tdStyle}>
                    <button
                      onClick={() => onCancelOrd(o.symbol, o.orderId, o.type || '—')}
                      style={{ padding: '3px 8px', borderRadius: 4, border: `1px solid ${C.border}`, background: 'transparent', color: C.muted, fontSize: 10, cursor: 'pointer' }}
                    >Отменить</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'history' && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Время','Символ','Тип','Сторона','Цена','Кол-во','Реализ. PnL','Комиссия'].map((h, i) => (
                  <th key={i} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!history.length && empty(8, 'История пуста')}
              {history.map((t, i) => {
                const pnlVal = parseFloat(t.realizedPnl || '0')
                return (
                  <tr key={i}>
                    <td style={{ ...tdStyle, color: C.muted }}>{t.time ? new Date(t.time).toLocaleString('ru') : '—'}</td>
                    <td style={tdStyle}>{t.symbol}</td>
                    <td style={tdStyle}>Trade</td>
                    <td style={{ ...tdStyle, color: t.side === 'BUY' ? C.green : C.red }}>{t.side}</td>
                    <td style={tdStyle}>{fmtPrice(t.price)}</td>
                    <td style={tdStyle}>{t.qty}</td>
                    <td style={{ ...tdStyle, color: pnlVal >= 0 ? C.green : C.red }}>{pnlVal.toFixed(4)}</td>
                    <td style={tdStyle}>{parseFloat(t.commission || '0').toFixed(6)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {tab === 'pnl' && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Дата','Тип','Символ','Сумма'].map((h, i) => (
                  <th key={i} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!pnl.length && empty(4, 'Нет данных PnL')}
              {pnl.map((p, i) => {
                const val = parseFloat(p.income || '0')
                return (
                  <tr key={i}>
                    <td style={{ ...tdStyle, color: C.muted }}>{p.time ? new Date(p.time).toLocaleString('ru') : '—'}</td>
                    <td style={tdStyle}>{p.incomeType}</td>
                    <td style={tdStyle}>{p.symbol}</td>
                    <td style={{ ...tdStyle, color: val >= 0 ? C.green : C.red, fontWeight: 700 }}>
                      {val >= 0 ? '+' : ''}{val.toFixed(4)} {p.asset || 'USDT'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

// ─── Toast system ──────────────────────────────────────────────────────────
function Toasts({ items }: { items: ToastItem[] }) {
  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, display: 'flex', flexDirection: 'column', gap: 8, zIndex: 9999 }}>
      {items.map(t => (
        <div key={t.id} style={{
          padding: '10px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
          background: t.type === 'success' ? 'rgba(14,203,129,.15)' : t.type === 'error' ? 'rgba(246,70,93,.15)' : 'rgba(168,85,247,.15)',
          border: `1px solid ${t.type === 'success' ? 'rgba(14,203,129,.4)' : t.type === 'error' ? 'rgba(246,70,93,.4)' : 'rgba(168,85,247,.4)'}`,
          color: t.type === 'success' ? C.green : t.type === 'error' ? C.red : C.accent,
          animation: 'slideInToast .2s ease',
        }}>
          {t.msg}
        </div>
      ))}
    </div>
  )
}

// ─── Modal ─────────────────────────────────────────────────────────────────
interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  icon: string
  iconType: 'danger' | 'warning' | 'info'
  children: React.ReactNode
  actions: React.ReactNode
}
function Modal({ open, onClose, title, icon, iconType, children, actions }: ModalProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    if (open) window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null
  const iconBg = iconType === 'danger' ? 'rgba(246,70,93,.15)' : iconType === 'warning' ? 'rgba(240,185,11,.12)' : 'rgba(168,85,247,.15)'
  const iconBd = iconType === 'danger' ? 'rgba(246,70,93,.25)' : iconType === 'warning' ? 'rgba(240,185,11,.25)' : 'rgba(168,85,247,.25)'

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <div style={{ background: '#13102a', border: '1px solid rgba(168,85,247,.25)', borderRadius: 16, padding: '28px 28px 22px', width: 360, maxWidth: '90vw', boxShadow: '0 24px 64px rgba(0,0,0,.7)' }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, marginBottom: 16, background: iconBg, border: `1px solid ${iconBd}` }}>
          {icon}
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9', marginBottom: 8 }}>{title}</div>
        <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.6, marginBottom: 20 }}>{children}</div>
        <div style={{ display: 'flex', gap: 10 }}>{actions}</div>
      </div>
    </div>
  )
}

const ModalBtn = ({ onClick, variant, children }: {
  onClick: () => void
  variant: 'cancel' | 'danger' | 'confirm-buy' | 'confirm-sell'
  children: React.ReactNode
}) => {
  const styles: Record<string, React.CSSProperties> = {
    cancel:        { background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.1)', color: '#94a3b8' },
    danger:        { background: 'rgba(246,70,93,.2)',    border: `1px solid rgba(246,70,93,.4)`,    color: C.red },
    'confirm-buy': { background: 'rgba(14,203,129,.2)',   border: `1px solid rgba(14,203,129,.4)`,   color: C.green },
    'confirm-sell':{ background: 'rgba(246,70,93,.2)',    border: `1px solid rgba(246,70,93,.4)`,    color: C.red },
  }
  return (
    <button onClick={onClick} style={{ flex: 1, padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer', ...styles[variant] }}>
      {children}
    </button>
  )
}

function ModalDetail({ rows }: { rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.07)', borderRadius: 8, padding: '10px 14px', marginTop: 10 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: i < rows.length - 1 ? 6 : 0 }}>
          <span style={{ color: '#64748b' }}>{r.label}</span>
          <span style={{ color: r.color || '#f1f5f9', fontWeight: 600 }}>{r.value}</span>
        </div>
      ))}
    </div>
  )
}

// ─── Main component ─────────────────────────────────────────────────────────
export function TradingTerminal() {
  const [symbol,     setSymbol]     = useState('BTCUSDT')
  const [market,     setMarketS]    = useState<Market>('futures')
  const [profiles,   setProfiles]   = useState<Profile[]>([])
  const [profileId,  setProfileId]  = useState('')
  const [csrfToken,  setCsrfToken]  = useState('')

  // Order form
  const [side,       setSide_]      = useState<Side>('BUY')
  const [orderType,  setOrderType_] = useState<OrderType>('MARKET')
  const [marginType, setMarginType_]= useState<MarginType>('CROSSED')
  const [leverage,   setLeverage]   = useState(20)
  const [tpslOpen,   setTpslOpen]   = useState(false)
  const [qty,        setQty]        = useState('')
  const [price,      setPrice]      = useState('')
  const [stopPrice,  setStopPrice]  = useState('')
  const [tp,         setTp]         = useState('')
  const [sl,         setSl]         = useState('')
  const [usdtAmt,    setUsdtAmt]    = useState('')

  // Account data
  const [positions,  setPositions]  = useState<Position[]>([])
  const [openOrders, setOpenOrders] = useState<OOrder[]>([])
  const [history,    setHistory]    = useState<TradeRecord[]>([])
  const [pnl,        setPnl]        = useState<PnlRecord[]>([])
  const [bottomTab,  setBottomTab]  = useState<BottomTab>('positions')

  // User Data Stream
  const [listenKey,        setListenKey]        = useState('')
  const [listenCategory,   setListenCategory]   = useState('PROD')

  // Price flash when ticker updates
  const [priceFlash, setPriceFlash] = useState<'up' | 'down' | null>(null)
  const prevPriceRef = useRef(0)

  // UI
  const [toasts, setToasts]           = useState<ToastItem[]>([])
  const [modal,  setModal]            = useState<null | 'order' | 'closePos' | 'cancelOrd'>(null)
  const [modalData, setModalData]     = useState<Record<string, string>>({})
  const confirmCbRef = useRef<() => Promise<void>>(() => Promise.resolve())

  // Reset order form when symbol changes
  useEffect(() => {
    setQty(''); setPrice(''); setStopPrice(''); setTp(''); setSl(''); setUsdtAmt('')
  }, [symbol])

  // Market data
  const { orderBook, trades, ticker, wsConnected } = useBinanceMarket(symbol, market)
  const lastPrice = parseFloat(ticker.lastPrice) || 0

  // Flash the order-form price on each tick
  useEffect(() => {
    if (!lastPrice) return
    const prev = prevPriceRef.current
    prevPriceRef.current = lastPrice
    if (prev && prev !== lastPrice) {
      setPriceFlash(lastPrice > prev ? 'up' : 'down')
      const t = setTimeout(() => setPriceFlash(null), 400)
      return () => clearTimeout(t)
    }
  }, [lastPrice])

  // ─ Helpers ─────────────────────────────────────────────────────────────
  const toast = useCallback((msg: string, type: ToastItem['type'] = 'info') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, msg, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }, [])

  const lapiPost = useCallback(async (path: string, body: Record<string, unknown>) => {
    const r = await fetch(path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
      body: JSON.stringify(body),
    })
    return r.json()
  }, [csrfToken])

  const getEffectivePrice = useCallback(() => {
    if (orderType === 'MARKET') return lastPrice
    return parseFloat(price) || lastPrice
  }, [orderType, price, lastPrice])

  const calcTotal = useCallback(() => {
    const q = parseFloat(qty) || 0
    const p = getEffectivePrice()
    const total  = q * p
    const margin = total / leverage
    const fee    = total * 0.0004
    return { total, margin, fee }
  }, [qty, getEffectivePrice, leverage])

  // ─ Init: fetch profiles + CSRF ────────────────────────────────────────
  useEffect(() => {
    fetch('/lapi/init', {
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
    })
      .then(r => {
        if (r.status === 401 || r.status === 403) {
          window.location.href = '/login'
          return null
        }
        return r.json()
      })
      .then(d => {
        if (!d) return
        setCsrfToken(d.csrf || '')
        const profs: Profile[] = d.profiles || []
        setProfiles(profs)
        if (profs.length) setProfileId(String(profs[0].id))
      })
      .catch(() => { window.location.href = '/login' })
  }, [])

  // ─ Account snapshot (positions + orders) ──────────────────────────────
  const fetchAccount = useCallback(async () => {
    if (!profileId) return
    try {
      const r = await fetch(`/lapi/account/${profileId}?light=1`, { credentials: 'include' })
      if (!r.ok) return
      const d = await r.json()
      setPositions(d.activePositions || [])
      setOpenOrders(d.openOrders || [])
    } catch {/* ignore */}
  }, [profileId])

  // Keep a ref so WS closures always call the latest version
  const fetchAccountRef = useRef(fetchAccount)
  useEffect(() => { fetchAccountRef.current = fetchAccount }, [fetchAccount])

  // Initial snapshot as soon as a profile is selected (guarantees data even if listenKey fails)
  useEffect(() => {
    if (profileId) fetchAccount()
  }, [profileId, fetchAccount])

  // ─ Get listenKey when profile + csrf are ready ─────────────────────────
  useEffect(() => {
    if (!profileId || !csrfToken) return
    setListenKey('')
    fetch(`/lapi/stream-key/${profileId}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-TOKEN': csrfToken, 'Accept': 'application/json' },
    })
      .then(r => r.json())
      .then(d => {
        if (d.listenKey) {
          setListenKey(d.listenKey)
          setListenCategory(d.category || 'PROD')
        }
      })
      .catch(() => {})
  }, [profileId, csrfToken])

  // ─ listenKey keepalive (Binance expires it after 60 min) ───────────────
  useEffect(() => {
    if (!profileId || !listenKey || !csrfToken) return
    const id = setInterval(() => {
      fetch(`/lapi/stream-keepalive/${profileId}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'X-CSRF-TOKEN': csrfToken },
      }).catch(() => {})
    }, 25 * 60 * 1000)
    return () => clearInterval(id)
  }, [profileId, listenKey, csrfToken])

  // ─ User Data Stream WebSocket ──────────────────────────────────────────
  useEffect(() => {
    if (!listenKey) {
      // No key yet — do an initial REST load anyway
      fetchAccountRef.current()
      return
    }

    let active = true
    let ws: WebSocket | null = null
    let retryTimer: ReturnType<typeof setTimeout>

    // Always start with a fresh snapshot
    fetchAccountRef.current()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const isDev = (import.meta as any).env?.DEV === true
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host  = isDev ? `${window.location.hostname}:8080` : window.location.host
    const tn    = listenCategory === 'TEST' ? '&testnet=1' : ''
    const url   = `${proto}//${host}/ws/account?key=${listenKey}${tn}`

    function connect() {
      if (!active) return
      ws = new WebSocket(url)

      ws.onerror = () => ws?.close()

      ws.onclose = () => {
        if (active) retryTimer = setTimeout(connect, 5000)
      }

      ws.onmessage = ({ data: raw }) => {
        if (!active) return
        try {
          const ev = JSON.parse(raw) as Record<string, unknown>
          const eventType = ev.e as string

          if (eventType === 'ORDER_TRADE_UPDATE') {
            const o = ev.o as Record<string, unknown>
            const status = o.X as string
            const ord: OOrder = {
              symbol:      o.s as string,
              orderId:     o.i as number,
              time:        o.T as number,
              type:        o.o as string,
              side:        o.S as string,
              price:       o.p as string,
              origQty:     o.q as string,
              executedQty: o.z as string,
              status,
            }

            if (status === 'NEW' || status === 'PARTIALLY_FILLED') {
              setOpenOrders(prev => {
                const idx = prev.findIndex(x => x.orderId === ord.orderId)
                if (idx >= 0) { const c = [...prev]; c[idx] = ord; return c }
                return [ord, ...prev]
              })
            } else if (status === 'FILLED' || status === 'CANCELED' || status === 'EXPIRED') {
              setOpenOrders(prev => prev.filter(x => x.orderId !== ord.orderId))
              if (status === 'FILLED') {
                const trade: TradeRecord = {
                  time:        o.T as number,
                  symbol:      o.s as string,
                  side:        o.S as string,
                  price:       o.L as string,
                  qty:         o.l as string,
                  realizedPnl: o.rp as string,
                  commission:  '0',
                }
                setHistory(prev => [trade, ...prev.slice(0, 99)])
                // positions/balances change after a fill — refresh snapshot
                setTimeout(() => fetchAccountRef.current(), 800)
              }
            }
          } else if (eventType === 'ACCOUNT_UPDATE') {
            // Positions changed — refresh snapshot to get markPrice / liquidation data
            fetchAccountRef.current()
          }
        } catch {/* ignore malformed frames */}
      }
    }

    connect()

    return () => {
      active = false
      clearTimeout(retryTimer)
      ws?.close()
      ws = null
    }
  }, [listenKey, listenCategory])

  // ─ History / PnL tabs ──────────────────────────────────────────────────
  useEffect(() => {
    if (!profileId) return
    if (bottomTab === 'history') {
      fetch(`/lapi/account/${profileId}?tab=trade_history&symbol=${symbol}`, { credentials: 'include' })
        .then(r => r.json()).then(d => setHistory(d.tradeHistory || [])).catch(() => {})
    }
    if (bottomTab === 'pnl') {
      fetch(`/lapi/account/${profileId}?tab=income`, { credentials: 'include' })
        .then(r => r.json()).then(d => setPnl(d.income || [])).catch(() => {})
    }
  }, [bottomTab, profileId, symbol])

  // ─ Order actions ───────────────────────────────────────────────────────
  const handleSubmitOrder = useCallback(() => {
    if (!profileId) { toast('Выберите профиль', 'error'); return }
    const qtyVal = parseFloat(qty)
    if (!qtyVal || qtyVal <= 0) { toast('Введите количество', 'error'); return }
    const { total } = calcTotal()
    const isBuy = side === 'BUY'
    setModalData({
      title: `Подтвердить ${side} ордер`,
      symbol, side: isBuy ? 'BUY / LONG' : 'SELL / SHORT',
      sideColor: isBuy ? C.green : C.red,
      type: orderType, qty: qtyVal.toFixed(6) + ' ' + symbol.replace('USDT', ''),
      total: total > 0 ? fmtPrice(total) + ' USDT' : '—',
      lev: leverage + '×',
    })
    confirmCbRef.current = async () => {
      const payload: Record<string, unknown> = {
        symbol, side,
        order_type: orderType,
        quantity: qtyVal, margin_type: marginType, leverage,
      }
      // Limit price
      if (['LIMIT','STOP_LIMIT','TAKE_PROFIT'].includes(orderType))
        payload.price = parseFloat(price) || undefined
      // Stop / trigger price
      if (['STOP_LIMIT','STOP_MARKET','TAKE_PROFIT','TAKE_PROFIT_MARKET'].includes(orderType))
        payload.stop_price = parseFloat(stopPrice) || undefined
      // Trailing stop callback rate
      if (orderType === 'TRAILING_STOP_MARKET')
        payload.callback_rate = parseFloat(stopPrice) || undefined
      if (tpslOpen) {
        payload.tp = parseFloat(tp) || undefined
        payload.sl = parseFloat(sl) || undefined
      }
      try {
        const d = await lapiPost(`/lapi/order/${profileId}`, payload)
        if (d.success) {
          toast(`Ордер ${side} исполнен!`, 'success')
          setQty(''); setUsdtAmt('')
          setTimeout(fetchAccount, 1500)
        } else {
          toast(d.error || 'Ошибка ордера', 'error')
        }
      } catch { toast('Ошибка сети', 'error') }
    }
    setModal('order')
  }, [profileId, qty, side, orderType, symbol, marginType, leverage, price, tp, sl, tpslOpen, calcTotal, toast, lapiPost, fetchAccount])

  const handleClosePos = useCallback((sym: string, closeSide: string, posQty: string) => {
    setModalData({ sym, closeSide, posQty })
    confirmCbRef.current = async () => {
      try {
        const d = await lapiPost(`/lapi/close/${profileId}`, { symbol: sym, side: closeSide, quantity: posQty })
        d.success ? toast('Позиция закрыта', 'success') : toast(d.error, 'error')
        if (d.success) setTimeout(fetchAccount, 1500)
      } catch { toast('Ошибка сети', 'error') }
    }
    setModal('closePos')
  }, [profileId, lapiPost, toast, fetchAccount])

  const handleCancelOrd = useCallback((sym: string, ordId: number, ordType: string) => {
    setModalData({ sym, ordId: String(ordId), ordType })
    confirmCbRef.current = async () => {
      try {
        const d = await lapiPost(`/lapi/cancel/${profileId}`, { symbol: sym, order_id: ordId })
        d.success ? toast('Ордер отменён', 'success') : toast(d.error, 'error')
        if (d.success) setTimeout(fetchAccount, 1500)
      } catch { toast('Ошибка сети', 'error') }
    }
    setModal('cancelOrd')
  }, [profileId, lapiPost, toast, fetchAccount])

  const handleConfirm = useCallback(async () => {
    setModal(null)
    await confirmCbRef.current()
  }, [])

  // ─ Calc qty from USDT ──────────────────────────────────────────────────
  const calcQtyFromUsdt = useCallback((usdt: string) => {
    const u = parseFloat(usdt) || 0
    const p = getEffectivePrice()
    if (p > 0) setQty(((u * leverage) / p).toFixed(6))
  }, [getEffectivePrice, leverage])

  // ─ Set qty percentage ─────────────────────────────────────────────────
  const setPct = useCallback((pct: number) => {
    const balance = 100
    if (!lastPrice) return
    const notional = balance * (pct / 100) * leverage
    const q = notional / lastPrice
    setQty(q.toFixed(6))
    setUsdtAmt((balance * pct / 100).toFixed(2))
  }, [lastPrice, leverage])

  // ─ Styles ──────────────────────────────────────────────────────────────
  const { total, margin, fee } = calcTotal()
  const baseAsset = symbol.replace('USDT', '')

  const inputStyle: React.CSSProperties = {
    flex: 1, padding: '7px 10px', background: C.bg3, border: `1px solid ${C.border}`,
    borderRadius: 6, color: C.text, fontSize: 13, outline: 'none',
  }
  const labelStyle: React.CSSProperties = { fontSize: 11, color: C.muted, marginBottom: 4, display: 'block' }
  const fieldStyle: React.CSSProperties = { marginBottom: 8 }
  const pctBtnStyle: React.CSSProperties = {
    padding: '4px 0', background: C.bg3, border: `1px solid ${C.border}`,
    borderRadius: 4, color: C.muted, fontSize: 11, cursor: 'pointer', flex: 1,
  }
  const levBtnStyle: React.CSSProperties = {
    ...pctBtnStyle, padding: '3px 6px', flex: 'unset',
  }

  const profileBadge = profiles.find(p => String(p.id) === profileId)

  // ─── Render ─────────────────────────────────────────────────────────────
  return (
    <>
      {/* Global animation */}
      <style>{`
        @keyframes slideInToast { from { opacity:0; transform:translateX(20px) } to { opacity:1; transform:translateX(0) } }
        @keyframes flashUp   { 0%,100% { background:transparent } 30% { background:rgba(14,203,129,.18) } }
        @keyframes flashDown { 0%,100% { background:transparent } 30% { background:rgba(246,70,93,.18)  } }
        ::-webkit-scrollbar { width:4px; height:4px }
        ::-webkit-scrollbar-track { background:${C.bg} }
        ::-webkit-scrollbar-thumb { background:${C.border}; border-radius:4px }
        select option { background:${C.bg3} }
        input:focus { border-color:${C.accent} !important; outline:none }
        select:focus { border-color:${C.accent} !important; outline:none }
      `}</style>

      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: C.bg, color: C.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", fontSize: 13, overflow: 'hidden' }}>

        {/* ─── TOP BAR ─────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', height: 52, background: C.bg2, borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
          <a href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', flexShrink: 0 }}>
            <span style={{ fontSize: 13, fontWeight: 700, background: 'linear-gradient(to right, #a855f7, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              TRADING HELPER
            </span>
          </a>

          <div style={{ width: 1, height: 28, background: C.border, flexShrink: 0 }} />

          {/* Symbol picker with search */}
          <SymbolPicker value={symbol} onChange={setSymbol} />

          {/* Market toggle */}
          <div style={{ display: 'flex', background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 6, overflow: 'hidden', flexShrink: 0 }}>
            {(['futures','spot'] as Market[]).map(m => (
              <button
                key={m}
                onClick={() => setMarketS(m)}
                style={{ padding: '5px 12px', border: 'none', background: market === m ? C.accent : 'transparent', color: market === m ? '#fff' : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                {m === 'futures' ? 'Futures' : 'Spot'}
              </button>
            ))}
          </div>

          {/* Ticker strip */}
          <TickerStrip ticker={ticker} market={market} />

          {/* WS status */}
          <div style={{ flexShrink: 0, width: 8, height: 8, borderRadius: '50%', background: wsConnected ? C.green : C.red, boxShadow: `0 0 6px ${wsConnected ? C.green : C.red}` }} />

          <div style={{ width: 1, height: 28, background: C.border, flexShrink: 0 }} />

          {/* Profile selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <span style={{ fontSize: 11, color: C.muted }}>Профиль:</span>
            <select
              value={profileId}
              onChange={e => setProfileId(e.target.value)}
              style={{ background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 6, color: C.text, fontSize: 12, padding: '5px 8px', cursor: 'pointer' }}
            >
              {!profiles.length && <option value="">Нет профилей</option>}
              {profiles.map(p => (
                <option key={p.id} value={String(p.id)}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
            {profileBadge && (
              <span style={{
                fontSize: 10, padding: '2px 6px', borderRadius: 4, fontWeight: 700,
                background: profileBadge.category === 'PROD' ? 'rgba(246,70,93,.15)' : 'rgba(240,185,11,.12)',
                color: profileBadge.category === 'PROD' ? C.red : C.yellow,
                border: `1px solid ${profileBadge.category === 'PROD' ? 'rgba(246,70,93,.3)' : 'rgba(240,185,11,.3)'}`,
              }}>
                {profileBadge.category}
              </span>
            )}
          </div>
        </div>

        {/* ─── MAIN AREA ───────────────────────────────────────────────── */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

          {/* Left column: chart + market data */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0 }}>
            {/* Chart */}
            <div style={{ flex: 1, minHeight: 0 }}>
              <TradingViewChart symbol={symbol} market={market} />
            </div>

            {/* Order book + recent trades */}
            <div style={{ display: 'flex', height: 240, borderTop: `1px solid ${C.border}`, flexShrink: 0 }}>
              <OrderBookPanel orderBook={orderBook} onPriceClick={p => { setPrice(p); setOrderType_('LIMIT') }} />
              <TradesFeedPanel trades={trades} />
            </div>
          </div>

          {/* Right column: order form */}
          <div style={{ width: 300, background: C.bg2, borderLeft: `1px solid ${C.border}`, overflowY: 'auto', flexShrink: 0, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>

            {/* Market label */}
            <div style={{ fontSize: 12, fontWeight: 700, color: C.accent, paddingBottom: 4, borderBottom: `1px solid ${C.border}` }}>
              {market === 'futures' ? 'Futures Perpetual' : 'Spot'}
            </div>

            {/* Real-time price */}
            {(() => {
              const pct    = parseFloat(ticker.priceChangePercent) || 0
              const color  = pct >= 0 ? C.green : C.red
              const flash  = priceFlash === 'up' ? 'flashUp .4s ease' : priceFlash === 'down' ? 'flashDown .4s ease' : undefined
              return (
                <div style={{ borderRadius: 6, padding: '8px 10px', border: `1px solid ${C.border}`, animation: flash }}>
                  <div style={{ fontSize: 10, color: C.muted, marginBottom: 4 }}>Рыночная цена</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: 22, fontWeight: 700, color, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.5px' }}>
                      {lastPrice > 0 ? fmtPrice(lastPrice) : '—'}
                    </span>
                    {ticker.priceChangePercent && (
                      <span style={{ fontSize: 11, fontWeight: 600, color }}>
                        {pct >= 0 ? '+' : ''}{pct.toFixed(2)}%
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 3 }}>
                    {ticker.priceChange
                      ? `${pct >= 0 ? '+' : ''}${parseFloat(ticker.priceChange).toFixed(2)} USDT за 24ч`
                      : symbol}
                  </div>
                </div>
              )
            })()}

            {!profiles.length && (
              <div style={{ color: C.red, fontSize: 12, padding: 8, background: 'rgba(246,70,93,.1)', borderRadius: 6, border: '1px solid rgba(246,70,93,.2)' }}>
                Войдите в систему для торговли
              </div>
            )}

            {/* Margin type */}
            {market === 'futures' && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, color: C.muted }}>Тип маржи</span>
                <div style={{ display: 'flex', background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 6, overflow: 'hidden' }}>
                  {(['CROSSED','ISOLATED'] as MarginType[]).map(m => (
                    <button key={m} onClick={() => setMarginType_(m)}
                      style={{ padding: '4px 10px', border: 'none', background: marginType === m ? C.accent : 'transparent', color: marginType === m ? '#fff' : C.muted, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                      {m === 'CROSSED' ? 'Кросс' : 'Изолир.'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Leverage */}
            {market === 'futures' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 11, color: C.muted }}>Плечо</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button onClick={() => setLeverage(l => Math.max(1, l - 1))} style={{ ...levBtnStyle, width: 24, textAlign: 'center' }}>−</button>
                    <span style={{ fontSize: 14, fontWeight: 700, color: C.accent, minWidth: 40, textAlign: 'center' }}>{leverage}×</span>
                    <button onClick={() => setLeverage(l => Math.min(125, l + 1))} style={{ ...levBtnStyle, width: 24, textAlign: 'center' }}>+</button>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[1,5,10,20,50,75,100,125].map(lv => (
                    <button key={lv} onClick={() => setLeverage(lv)} style={{ ...pctBtnStyle, fontSize: 10, padding: '3px 0' }}>{lv}×</button>
                  ))}
                </div>
              </>
            )}

            {/* Buy / Sell */}
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setSide_('BUY')} style={{
                flex: 1, padding: '8px', border: 'none', borderRadius: 6, fontWeight: 700, fontSize: 13, cursor: 'pointer',
                background: side === 'BUY' ? C.green : 'rgba(14,203,129,.12)',
                color: side === 'BUY' ? '#000' : C.green,
              }}>BUY / LONG</button>
              <button onClick={() => setSide_('SELL')} style={{
                flex: 1, padding: '8px', border: 'none', borderRadius: 6, fontWeight: 700, fontSize: 13, cursor: 'pointer',
                background: side === 'SELL' ? C.red : 'rgba(246,70,93,.12)',
                color: side === 'SELL' ? '#fff' : C.red,
              }}>SELL / SHORT</button>
            </div>

            {/* Order type — dropdown */}
            {(() => {
              const ORDER_TYPES: { value: OrderType; label: string; desc: string }[] = [
                { value: 'MARKET',               label: 'Market',              desc: 'Исполняется по рыночной цене' },
                { value: 'LIMIT',                label: 'Limit',               desc: 'Исполняется по заданной цене или лучше' },
                { value: 'STOP_LIMIT',           label: 'Stop-Limit',          desc: 'Стоп-цена активирует лимитный ордер' },
                { value: 'STOP_MARKET',          label: 'Stop-Market',         desc: 'Стоп-цена активирует рыночный ордер' },
                { value: 'TAKE_PROFIT',          label: 'Take Profit',         desc: 'Фиксирует прибыль по лимитной цене' },
                { value: 'TAKE_PROFIT_MARKET',   label: 'Take Profit Market',  desc: 'Фиксирует прибыль по рыночной цене' },
                { value: 'TRAILING_STOP_MARKET', label: 'Trailing Stop',       desc: 'Следящий стоп с callback-ставкой' },
              ]
              const current = ORDER_TYPES.find(o => o.value === orderType)!
              return (
                <div style={fieldStyle}>
                  <label style={labelStyle}>Тип ордера</label>
                  <select
                    value={orderType}
                    onChange={e => setOrderType_(e.target.value as OrderType)}
                    style={{ ...inputStyle, flex: 'unset', width: '100%', cursor: 'pointer' }}
                  >
                    {ORDER_TYPES.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <span style={{ fontSize: 10, color: C.muted, marginTop: 3, display: 'block' }}>{current.desc}</span>
                </div>
              )
            })()}

            {/* Trigger / Stop price — for all stop/take-profit/trailing types */}
            {['STOP_LIMIT','STOP_MARKET','TAKE_PROFIT','TAKE_PROFIT_MARKET','TRAILING_STOP_MARKET'].includes(orderType) && (
              <div style={fieldStyle}>
                <label style={labelStyle}>
                  {orderType === 'TRAILING_STOP_MARKET' ? 'Callback-ставка (%)' : 'Триггер-цена'}
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="number"
                    value={stopPrice}
                    onChange={e => setStopPrice(e.target.value)}
                    placeholder={orderType === 'TRAILING_STOP_MARKET' ? '1.0' : '0.00'}
                    style={inputStyle}
                  />
                  <span style={{ padding: '7px 8px', color: C.muted, fontSize: 12, flexShrink: 0 }}>
                    {orderType === 'TRAILING_STOP_MARKET' ? '%' : 'USDT'}
                  </span>
                </div>
              </div>
            )}

            {/* Limit price — for LIMIT, STOP_LIMIT, TAKE_PROFIT */}
            {['LIMIT','STOP_LIMIT','TAKE_PROFIT'].includes(orderType) && (
              <div style={fieldStyle}>
                <label style={labelStyle}>Цена ордера</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="number" value={price} onChange={e => setPrice(e.target.value)} placeholder="0.00" style={inputStyle} />
                  <span style={{ padding: '7px 8px', color: C.muted, fontSize: 12 }}>USDT</span>
                </div>
              </div>
            )}

            {/* Quantity */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Количество ({baseAsset})</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="number" value={qty} onChange={e => setQty(e.target.value)} placeholder="0.000" style={inputStyle} />
                <span style={{ padding: '7px 8px', color: C.muted, fontSize: 12 }}>{baseAsset}</span>
              </div>
            </div>

            {/* Percent buttons */}
            <div style={{ display: 'flex', gap: 4 }}>
              {[25, 50, 75, 100].map(p => (
                <button key={p} onClick={() => setPct(p)} style={pctBtnStyle}>{p}%</button>
              ))}
            </div>

            {/* USDT input */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Или введите сумму в USDT</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="number"
                  value={usdtAmt}
                  onChange={e => { setUsdtAmt(e.target.value); calcQtyFromUsdt(e.target.value) }}
                  placeholder="10.00"
                  style={inputStyle}
                />
                <span style={{ padding: '7px 8px', color: C.muted, fontSize: 12 }}>USDT</span>
              </div>
            </div>

            {/* TP/SL toggle */}
            <div
              onClick={() => setTpslOpen(v => !v)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '4px 0' }}
            >
              <span style={{ fontSize: 12, color: C.muted }}>Take Profit / Stop Loss</span>
              <div style={{ width: 36, height: 20, borderRadius: 10, background: tpslOpen ? C.accent : C.border, position: 'relative', transition: 'background .2s' }}>
                <div style={{ position: 'absolute', width: 14, height: 14, borderRadius: '50%', background: '#fff', top: 3, left: tpslOpen ? 19 : 3, transition: 'left .2s' }} />
              </div>
            </div>

            {tpslOpen && (
              <>
                <div style={fieldStyle}>
                  <label style={labelStyle}>Take Profit (цена)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="number" value={tp} onChange={e => setTp(e.target.value)} placeholder="0.00" style={inputStyle} />
                    <span style={{ padding: '7px 8px', color: C.muted, fontSize: 12 }}>USDT</span>
                  </div>
                </div>
                <div style={fieldStyle}>
                  <label style={labelStyle}>Stop Loss (цена)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="number" value={sl} onChange={e => setSl(e.target.value)} placeholder="0.00" style={inputStyle} />
                    <span style={{ padding: '7px 8px', color: C.muted, fontSize: 12 }}>USDT</span>
                  </div>
                </div>
              </>
            )}

            {/* Summary */}
            <div style={{ background: C.bg3, borderRadius: 6, padding: '10px', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {[
                ['Стоимость',  total  > 0 ? fmtPrice(total)  + ' USDT' : '— USDT'],
                ['Маржа',      margin > 0 ? fmtPrice(margin) + ' USDT' : '— USDT'],
                ['Комиссия',   fee    > 0 ? fmtPrice(fee)    + ' USDT' : '— USDT'],
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: C.muted }}>{label}</span>
                  <span style={{ fontWeight: 600 }}>{val}</span>
                </div>
              ))}
            </div>

            {/* Submit */}
            <button
              onClick={handleSubmitOrder}
              style={{
                padding: '12px', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: 'pointer',
                background: side === 'BUY' ? C.green : C.red,
                color: side === 'BUY' ? '#000' : '#fff',
                marginTop: 4,
              }}
            >
              {side === 'BUY' ? 'Открыть BUY / LONG' : 'Открыть SELL / SHORT'}
            </button>
          </div>
        </div>

        {/* ─── BOTTOM PANEL ───────────────────────────────────────────── */}
        <BottomPanel
          tab={bottomTab} setTab={setBottomTab}
          positions={positions} openOrders={openOrders}
          history={history} pnl={pnl}
          onClosePos={handleClosePos} onCancelOrd={handleCancelOrd}
        />
      </div>

      {/* ─── MODALS ──────────────────────────────────────────────────── */}
      <Modal open={modal === 'order'} onClose={() => setModal(null)}
        title={modalData.title || 'Подтвердить ордер'} icon="📋" iconType="info"
        actions={<>
          <ModalBtn variant="cancel" onClick={() => setModal(null)}>Отмена</ModalBtn>
          <ModalBtn variant={modalData.side?.includes('BUY') ? 'confirm-buy' : 'confirm-sell'} onClick={handleConfirm}>
            {modalData.side?.includes('BUY') ? 'Открыть LONG' : 'Открыть SHORT'}
          </ModalBtn>
        </>}
      >
        Проверьте параметры перед отправкой:
        <ModalDetail rows={[
          { label: 'Пара',       value: modalData.symbol || '—' },
          { label: 'Сторона',    value: modalData.side   || '—', color: modalData.sideColor },
          { label: 'Тип',        value: modalData.type   || '—' },
          { label: 'Количество', value: modalData.qty    || '—' },
          { label: 'Стоимость',  value: modalData.total  || '—' },
          { label: 'Плечо',      value: modalData.lev    || '—' },
        ]} />
      </Modal>

      <Modal open={modal === 'closePos'} onClose={() => setModal(null)}
        title="Закрыть позицию" icon="⚠" iconType="danger"
        actions={<>
          <ModalBtn variant="cancel" onClick={() => setModal(null)}>Отмена</ModalBtn>
          <ModalBtn variant="danger" onClick={handleConfirm}>Закрыть позицию</ModalBtn>
        </>}
      >
        Вы уверены, что хотите закрыть позицию?
        <ModalDetail rows={[
          { label: 'Символ', value: modalData.sym   || '—' },
          { label: 'Сторона', value: modalData.closeSide || '—', color: modalData.closeSide === 'SELL' ? C.green : C.red },
          { label: 'Объём',  value: modalData.posQty || '—' },
        ]} />
      </Modal>

      <Modal open={modal === 'cancelOrd'} onClose={() => setModal(null)}
        title="Отменить ордер" icon="✕" iconType="warning"
        actions={<>
          <ModalBtn variant="cancel" onClick={() => setModal(null)}>Оставить</ModalBtn>
          <ModalBtn variant="danger" onClick={handleConfirm}>Отменить ордер</ModalBtn>
        </>}
      >
        Вы уверены, что хотите отменить ордер?
        <ModalDetail rows={[
          { label: 'Символ',   value: modalData.sym   || '—' },
          { label: 'ID ордера', value: modalData.ordId || '—' },
          { label: 'Тип',      value: modalData.ordType || '—' },
        ]} />
      </Modal>

      {/* ─── TOASTS ──────────────────────────────────────────────────── */}
      <Toasts items={toasts} />
    </>
  )
}
