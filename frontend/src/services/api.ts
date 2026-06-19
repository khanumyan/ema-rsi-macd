import axios from 'axios'
import type { Signal, Candle, SymbolInfo } from '@/types'

const api = axios.create({ baseURL: '/api' })

export async function fetchSignals(limit = 50): Promise<Signal[]> {
  const { data } = await api.get<Signal[]>(`/signals?limit=${limit}`)
  return data ?? []
}

export async function fetchPrices(): Promise<Record<string, number>> {
  const { data } = await api.get<Record<string, number>>('/prices')
  return data ?? {}
}

export async function fetchCandles(symbol: string): Promise<Candle[]> {
  const { data } = await api.get<Candle[]>(`/candles/${symbol}`)
  return data ?? []
}

export async function fetchSymbols(): Promise<SymbolInfo[]> {
  const { data } = await api.get<SymbolInfo[]>('/symbols')
  return data ?? []
}

export async function fetchHealth(): Promise<{ status: string; symbols_count: number; clients: number }> {
  const { data } = await api.get('/health')
  return data
}
