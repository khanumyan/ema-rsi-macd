import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { TradingProvider, useTrading } from '@/context/TradingContext'
import { useWebSocket } from '@/hooks/useWebSocket'
import { Layout } from '@/components/Layout'
import { Dashboard } from '@/components/Dashboard'
import { fetchSignals, fetchPrices } from '@/services/api'
import { TradingTerminal } from '@/pages/TradingTerminal'

function SignalsDashboard() {
  const { dispatch, handleWSMessage } = useTrading()
  const { status } = useWebSocket({ onMessage: handleWSMessage })

  useEffect(() => {
    dispatch({ type: 'SET_CONNECTION', status })
  }, [status, dispatch])

  useEffect(() => {
    Promise.all([fetchSignals(100), fetchPrices()]).then(([signals, prices]) => {
      dispatch({ type: 'SET_SNAPSHOT', prices, signals })
    })
  }, [dispatch])

  return (
    <Layout connectionStatus={status}>
      <Dashboard />
    </Layout>
  )
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        {/* Trading terminal — served by nginx only for /trading */}
        <Route path="/trading" element={<TradingTerminal />} />

        {/* Signals dashboard (wrapped in trading context) */}
        <Route
          path="/signals"
          element={
            <TradingProvider>
              <SignalsDashboard />
            </TradingProvider>
          }
        />

        {/* Unknown SPA paths fall back to the terminal, not "/" which is Laravel */}
        <Route path="*" element={<Navigate to="/trading" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
