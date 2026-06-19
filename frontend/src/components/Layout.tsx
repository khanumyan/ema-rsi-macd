import type { ReactNode } from 'react'
import type { ConnectionStatus } from '@/types'
import { LiveTicker } from './LiveTicker'
import clsx from 'clsx'

interface LayoutProps {
  children: ReactNode
  connectionStatus: ConnectionStatus
}

const statusColors: Record<ConnectionStatus, string> = {
  connected: 'bg-buy text-bg-base',
  connecting: 'bg-strong text-bg-base animate-pulse',
  disconnected: 'bg-sell text-white',
}

const statusLabels: Record<ConnectionStatus, string> = {
  connected: '● LIVE',
  connecting: '◎ CONNECTING',
  disconnected: '○ OFFLINE',
}

export function Layout({ children, connectionStatus }: LayoutProps) {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-border bg-bg-card shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-accent font-bold text-lg tracking-widest">⚡ TRADING</span>
          <span className="text-muted text-xs">EMA + RSI + MACD</span>
        </div>
        <div className="flex items-center gap-3">
          <span className={clsx('text-xs px-2 py-0.5 rounded font-bold', statusColors[connectionStatus])}>
            {statusLabels[connectionStatus]}
          </span>
          <span className="text-muted text-xs num">
            {new Date().toLocaleTimeString()}
          </span>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-56 border-r border-border bg-bg-card flex flex-col shrink-0 overflow-hidden">
          <div className="px-3 py-2 border-b border-border">
            <span className="text-xs font-bold text-muted uppercase tracking-wider">Live Prices</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            <LiveTicker />
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  )
}
