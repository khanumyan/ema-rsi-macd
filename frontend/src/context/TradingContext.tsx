import { createContext, useContext, useReducer, useCallback, type ReactNode } from 'react'
import type { Signal, ConnectionStatus, WSMessage } from '@/types'

interface State {
  signals: Signal[]
  prices: Record<string, number>
  connectionStatus: ConnectionStatus
  selectedSymbol: string | null
}

type Action =
  | { type: 'ADD_SIGNAL'; signal: Signal }
  | { type: 'UPDATE_PRICE'; symbol: string; price: number }
  | { type: 'SET_SNAPSHOT'; prices: Record<string, number>; signals: Signal[] }
  | { type: 'SET_CONNECTION'; status: ConnectionStatus }
  | { type: 'SELECT_SYMBOL'; symbol: string | null }

const initialState: State = {
  signals: [],
  prices: {},
  connectionStatus: 'connecting',
  selectedSymbol: null,
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'ADD_SIGNAL':
      return {
        ...state,
        signals: [action.signal, ...state.signals].slice(0, 200),
      }
    case 'UPDATE_PRICE':
      return {
        ...state,
        prices: { ...state.prices, [action.symbol]: action.price },
      }
    case 'SET_SNAPSHOT':
      return {
        ...state,
        prices: action.prices,
        signals: action.signals,
      }
    case 'SET_CONNECTION':
      return { ...state, connectionStatus: action.status }
    case 'SELECT_SYMBOL':
      return { ...state, selectedSymbol: action.symbol }
    default:
      return state
  }
}

interface TradingContextValue {
  state: State
  dispatch: React.Dispatch<Action>
  handleWSMessage: (msg: WSMessage) => void
}

const TradingContext = createContext<TradingContextValue | null>(null)

export function TradingProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)

  const handleWSMessage = useCallback(
    (msg: WSMessage) => {
      switch (msg.type) {
        case 'signal':
          if (msg.signal) dispatch({ type: 'ADD_SIGNAL', signal: msg.signal })
          break
        case 'price':
          if (msg.symbol && msg.price !== undefined)
            dispatch({ type: 'UPDATE_PRICE', symbol: msg.symbol, price: msg.price })
          break
        case 'snapshot':
          dispatch({
            type: 'SET_SNAPSHOT',
            prices: msg.prices ?? {},
            signals: msg.signals ?? [],
          })
          break
      }
    },
    [],
  )

  return (
    <TradingContext.Provider value={{ state, dispatch, handleWSMessage }}>
      {children}
    </TradingContext.Provider>
  )
}

export function useTrading() {
  const ctx = useContext(TradingContext)
  if (!ctx) throw new Error('useTrading must be inside TradingProvider')
  return ctx
}
