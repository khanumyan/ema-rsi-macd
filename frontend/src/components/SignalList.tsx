import { useTrading } from '@/context/TradingContext'
import { SignalCard } from './SignalCard'

export function SignalList() {
  const { state: { signals } } = useTrading()

  if (signals.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted text-sm p-8 text-center">
        <div>
          <div className="text-4xl mb-3">📡</div>
          <div>Waiting for signals...</div>
          <div className="text-xs mt-1">STRONG and MEDIUM signals will appear here</div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2">
      {signals.map((sig) => (
        <SignalCard key={sig.id} signal={sig} />
      ))}
    </div>
  )
}
