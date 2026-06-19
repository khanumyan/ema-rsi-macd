import { useTrading } from '@/context/TradingContext'
import clsx from 'clsx'

export function LiveTicker() {
  const { state: { prices, selectedSymbol }, dispatch } = useTrading()

  const symbols = Object.entries(prices).sort(([a], [b]) => a.localeCompare(b))

  if (symbols.length === 0) {
    return (
      <div className="p-3 text-muted text-xs">
        Waiting for prices...
      </div>
    )
  }

  return (
    <ul>
      {symbols.map(([symbol, price]) => (
        <li
          key={symbol}
          onClick={() => dispatch({ type: 'SELECT_SYMBOL', symbol: selectedSymbol === symbol ? null : symbol })}
          className={clsx(
            'flex items-center justify-between px-3 py-1.5 cursor-pointer border-b border-border/50 hover:bg-bg-elevated transition-colors',
            selectedSymbol === symbol && 'bg-bg-elevated border-l-2 border-l-accent',
          )}
        >
          <span className="text-xs font-medium text-slate-300">
            {symbol.replace('USDT', '')}
            <span className="text-muted">/USDT</span>
          </span>
          <span className="text-xs num text-slate-100">
            {formatPrice(price)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function formatPrice(price: number): string {
  if (price >= 1000) return price.toLocaleString('en', { maximumFractionDigits: 2 })
  if (price >= 1) return price.toFixed(4)
  return price.toFixed(6)
}
