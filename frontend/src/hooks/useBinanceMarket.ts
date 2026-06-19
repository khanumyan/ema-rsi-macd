import { useState, useEffect } from 'react'

export interface OrderBook {
  asks: [string, string][]
  bids: [string, string][]
}

export interface AggTrade {
  price: string
  qty: string
  time: number
  isBuyerMaker: boolean
}

export interface Ticker {
  lastPrice: string
  priceChangePercent: string
  priceChange: string
  highPrice: string
  lowPrice: string
  volume: string
  fundingRate?: string
  nextFundingTime?: number
}

const EMPTY_TICKER: Ticker = {
  lastPrice: '', priceChangePercent: '', priceChange: '',
  highPrice: '', lowPrice: '', volume: '',
}

function buildWsUrl(symbol: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isDev = (import.meta as any).env?.DEV === true
  const host  = isDev
    ? `${window.location.hostname}:8080`
    : window.location.host
  return `${proto}//${host}/ws/stream/${symbol.toLowerCase()}?market=spot`
}

export function useBinanceMarket(symbol: string, market: 'futures' | 'spot') {
  const [orderBook,   setOrderBook]   = useState<OrderBook>({ asks: [], bids: [] })
  const [trades,      setTrades]      = useState<AggTrade[]>([])
  const [ticker,      setTicker]      = useState<Ticker>(EMPTY_TICKER)
  const [wsConnected, setWsConnected] = useState(false)

  // WebSocket — combined stream: ticker + depth + aggTrade
  useEffect(() => {
    // Each effect closure has its own `active` flag — no shared ref race condition.
    // Old closure's onclose fires with its own active=false, never reconnects to old symbol.
    let active = true
    let ws: WebSocket | null = null
    let retryTimer: ReturnType<typeof setTimeout>

    // Reset state immediately when symbol/market changes
    setOrderBook({ asks: [], bids: [] })
    setTrades([])
    setTicker(EMPTY_TICKER)
    setWsConnected(false)

    const url = buildWsUrl(symbol)

    function connect() {
      if (!active) return
      ws = new WebSocket(url)

      ws.onopen = () => { if (active) setWsConnected(true) }

      ws.onerror = () => ws?.close()

      ws.onclose = () => {
        if (active) setWsConnected(false)
        // Only retry if THIS closure is still active (symbol hasn't changed)
        if (active) retryTimer = setTimeout(connect, 3000)
      }

      ws.onmessage = ({ data: raw }) => {
        if (!active) return
        try {
          const { stream, data } = JSON.parse(raw) as {
            stream: string
            data: Record<string, unknown>
          }

          if (stream.includes('@ticker')) {
            setTicker(prev => ({
              ...prev,
              lastPrice:          data.c as string,
              priceChangePercent: data.P as string,
              priceChange:        data.p as string,
              highPrice:          data.h as string,
              lowPrice:           data.l as string,
              volume:             data.v as string,
            }))
          } else if (stream.includes('@depth')) {
            // Spot uses 'bids'/'asks', futures uses 'b'/'a'
            const asks = (data.a ?? data.asks) as [string, string][] | undefined
            const bids = (data.b ?? data.bids) as [string, string][] | undefined
            if (asks && bids) {
              setOrderBook({ asks, bids })
            }
          } else if (stream.includes('@aggTrade')) {
            setTrades(prev => [
              {
                price:        data.p as string,
                qty:          data.q as string,
                time:         data.T as number,
                isBuyerMaker: data.m as boolean,
              },
              ...prev.slice(0, 49),
            ])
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
  }, [symbol, market])

  // Funding rate — futures only, via REST every 30s
  useEffect(() => {
    if (market !== 'futures') {
      setTicker(prev => ({ ...prev, fundingRate: undefined, nextFundingTime: undefined }))
      return
    }

    let cancelled = false

    async function fetchFunding() {
      try {
        const r = await fetch(`https://fapi.binance.com/fapi/v1/premiumIndex?symbol=${symbol}`)
        const d = await r.json()
        if (!cancelled) {
          setTicker(prev => ({
            ...prev,
            fundingRate:     d.lastFundingRate as string,
            nextFundingTime: d.nextFundingTime as number,
          }))
        }
      } catch {/* non-critical */}
    }

    fetchFunding()
    const id = setInterval(fetchFunding, 30_000)
    return () => { cancelled = true; clearInterval(id) }
  }, [symbol, market])

  return { orderBook, trades, ticker, wsConnected }
}
