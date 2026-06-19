import { useTrading } from '@/context/TradingContext'
import { SignalList } from './SignalList'
import { PriceChart } from './PriceChart'

export function Dashboard() {
  const { state: { selectedSymbol } } = useTrading()

  return (
    <div className="flex h-full">
      {/* Signal feed */}
      <div className={`flex flex-col ${selectedSymbol ? 'w-96' : 'flex-1'} border-r border-border overflow-hidden transition-all`}>
        <div className="px-4 py-2 border-b border-border bg-bg-card shrink-0">
          <span className="text-xs font-bold text-muted uppercase tracking-wider">Signal Feed</span>
        </div>
        <SignalList />
      </div>

      {/* Chart panel */}
      {selectedSymbol && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b border-border bg-bg-card shrink-0 flex items-center justify-between">
            <span className="text-sm font-bold text-accent">{selectedSymbol}</span>
            <span className="text-xs text-muted">15m</span>
          </div>
          <PriceChart symbol={selectedSymbol} />
        </div>
      )}
    </div>
  )
}
