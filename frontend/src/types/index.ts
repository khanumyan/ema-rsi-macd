export type SignalType = 'BUY' | 'SELL' | 'HOLD'
export type SignalStrength = 'STRONG' | 'MEDIUM' | 'WEAK'
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected'

export interface Signal {
  id: string
  symbol: string
  type: SignalType
  strength: SignalStrength
  price: number
  rsi: number
  ema_fast: number
  ema_slow: number
  macd: number
  macd_signal: number
  macd_histogram: number
  atr: number
  stop_loss: number
  take_profit: number
  long_score: number
  short_score: number
  long_probability: number
  short_probability: number
  reason: string
  created_at: string
}

export interface Candle {
  t: number   // open time ms
  o: number
  h: number
  l: number
  c: number
  v: number
  T: number   // close time ms
}

export interface WSMessage {
  type: 'price' | 'signal' | 'snapshot'
  symbol?: string
  price?: number
  time?: number
  signal?: Signal
  prices?: Record<string, number>
  signals?: Signal[]
}

export interface SymbolInfo {
  symbol: string
  price: number
}
