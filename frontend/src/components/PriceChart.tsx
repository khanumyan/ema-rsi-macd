import { useEffect, useRef, useState } from 'react'
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  ColorType,
} from 'lightweight-charts'
import { fetchCandles } from '@/services/api'
import type { Candle } from '@/types'

interface PriceChartProps {
  symbol: string
}

export function PriceChart({ symbol }: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Create chart once
  useEffect(() => {
    if (!containerRef.current) return

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0d0f17' },
        textColor: '#6b7280',
      },
      grid: {
        vertLines: { color: '#1e2130' },
        horzLines: { color: '#1e2130' },
      },
      crosshair: {
        vertLine: { color: '#2d3250', labelBackgroundColor: '#141720' },
        horzLine: { color: '#2d3250', labelBackgroundColor: '#141720' },
      },
      rightPriceScale: { borderColor: '#1e2130' },
      timeScale: { borderColor: '#1e2130', timeVisible: true },
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
    })

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00c07f',
      downColor: '#e84545',
      borderUpColor: '#00c07f',
      borderDownColor: '#e84545',
      wickUpColor: '#00c07f',
      wickDownColor: '#e84545',
    })

    chartRef.current = chart
    seriesRef.current = candleSeries

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        })
      }
    })
    observer.observe(containerRef.current)

    return () => {
      observer.disconnect()
      chart.remove()
    }
  }, [])

  // Load data when symbol changes
  useEffect(() => {
    if (!seriesRef.current) return
    setLoading(true)
    setError(null)

    fetchCandles(symbol)
      .then((candles: Candle[]) => {
        if (!seriesRef.current) return
        const data: CandlestickData[] = candles.map((c) => ({
          time: Math.floor(c.t / 1000) as CandlestickData['time'],
          open: c.o,
          high: c.h,
          low: c.l,
          close: c.c,
        }))
        seriesRef.current.setData(data)
        chartRef.current?.timeScale().fitContent()
        setLoading(false)
      })
      .catch((e) => {
        setError(String(e))
        setLoading(false)
      })
  }, [symbol])

  return (
    <div className="flex-1 relative overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-bg-base/80">
          <div className="text-muted text-sm">Loading chart...</div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-sell text-sm">Error: {error}</div>
        </div>
      )}
    </div>
  )
}
