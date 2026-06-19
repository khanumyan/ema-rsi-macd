import type { Signal } from '@/types'
import { useTrading } from '@/context/TradingContext'
import clsx from 'clsx'

interface SignalCardProps {
  signal: Signal
}

export function SignalCard({ signal }: SignalCardProps) {
  const { dispatch } = useTrading()
  const isBuy = signal.type === 'BUY'

  const borderColor = isBuy ? 'border-l-buy' : 'border-l-sell'
  const bgColor = isBuy ? 'bg-buy-dim' : 'bg-sell-dim'
  const typeColor = isBuy ? 'text-buy-text' : 'text-sell-text'

  const prob = isBuy ? signal.long_probability : signal.short_probability
  const rrRatio = Math.abs(signal.take_profit - signal.price) / Math.abs(signal.stop_loss - signal.price)

  return (
    <div
      onClick={() => dispatch({ type: 'SELECT_SYMBOL', symbol: signal.symbol })}
      className={clsx(
        'border-l-2 rounded-r border border-border cursor-pointer hover:bg-bg-elevated transition-colors p-3',
        borderColor, bgColor,
      )}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={clsx('font-bold text-sm', typeColor)}>
            {isBuy ? '▲ BUY' : '▼ SELL'}
          </span>
          <span className="font-bold text-slate-100 text-sm">{signal.symbol}</span>
          <StrengthBadge strength={signal.strength} />
        </div>
        <span className="text-muted text-xs">{timeAgo(signal.created_at)}</span>
      </div>

      {/* Price row */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-slate-100 font-bold num text-sm">{formatPrice(signal.price)}</span>
        <span className="text-muted text-xs num">RR {rrRatio.toFixed(2)}x</span>
      </div>

      {/* SL / TP */}
      <div className="flex gap-4 mb-2">
        <div className="flex-1">
          <div className="text-xs text-muted mb-0.5">Stop Loss</div>
          <div className="text-sell text-xs num font-medium">{formatPrice(signal.stop_loss)}</div>
        </div>
        <div className="flex-1">
          <div className="text-xs text-muted mb-0.5">Take Profit</div>
          <div className="text-buy text-xs num font-medium">{formatPrice(signal.take_profit)}</div>
        </div>
        <div className="flex-1">
          <div className="text-xs text-muted mb-0.5">Probability</div>
          <div className={clsx('text-xs num font-bold', typeColor)}>{prob.toFixed(0)}%</div>
        </div>
      </div>

      {/* Indicators */}
      <div className="flex gap-3 text-xs text-muted mb-2 num">
        <span>RSI <span className={rsiColor(signal.rsi)}>{signal.rsi.toFixed(1)}</span></span>
        <span>MACD <span className={signal.macd_histogram > 0 ? 'text-buy' : 'text-sell'}>{signal.macd.toFixed(6)}</span></span>
        <span>ATR <span className="text-slate-400">{signal.atr.toFixed(4)}</span></span>
      </div>

      {/* Reason */}
      {signal.reason && (
        <div className="text-xs text-muted/70 border-t border-border/50 pt-1 mt-1 truncate">
          {signal.reason}
        </div>
      )}
    </div>
  )
}

function StrengthBadge({ strength }: { strength: Signal['strength'] }) {
  const styles: Record<Signal['strength'], string> = {
    STRONG: 'bg-strong/20 text-strong border border-strong/30',
    MEDIUM: 'bg-medium/20 text-medium border border-medium/30',
    WEAK: 'bg-muted/20 text-muted border border-muted/30',
  }
  return (
    <span className={clsx('text-xs px-1.5 py-0.5 rounded font-bold', styles[strength])}>
      {strength}
    </span>
  )
}

function rsiColor(rsi: number): string {
  if (rsi <= 30) return 'text-buy-text'
  if (rsi >= 70) return 'text-sell-text'
  return 'text-slate-300'
}

function formatPrice(price: number): string {
  if (price >= 1000) return price.toLocaleString('en', { maximumFractionDigits: 2 })
  if (price >= 1) return price.toFixed(4)
  return price.toFixed(6)
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  return `${Math.floor(m / 60)}h ago`
}
