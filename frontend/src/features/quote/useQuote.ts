import { useEffect, useRef, useState } from 'react'

import { fetchQuote, normalizeSymbol, type MarketQuote } from '../../api/quote'

type QuoteState =
  | { kind: 'idle' | 'invalid' }
  | { kind: 'loading' | 'empty' | 'failure'; symbol: string }
  | { kind: 'ready'; data: MarketQuote }

interface ActiveRequest {
  symbol: string
  controller: AbortController
  timer: number
}

export const invalidInputMessage = '请输入有效的六位股票代码，例如 600519。'
const timeoutMs = 15_000

export function useQuote() {
  const [state, setState] = useState<QuoteState>({ kind: 'idle' })
  const active = useRef<ActiveRequest | null>(null)

  useEffect(() => {
    return () => {
      const pending = active.current
      if (pending) {
        active.current = null
        window.clearTimeout(pending.timer)
        pending.controller.abort()
      }
    }
  }, [])

  async function query(raw: string) {
    const symbol = normalizeSymbol(raw)
    const pending = active.current
    if (pending && symbol === pending.symbol) return
    if (pending) {
      active.current = null
      window.clearTimeout(pending.timer)
      pending.controller.abort()
    }

    if (!symbol) {
      setState({ kind: 'invalid' })
      return
    }
    const controller = new AbortController()
    const request = {
      symbol,
      controller,
      timer: window.setTimeout(() => controller.abort(), timeoutMs),
    }
    active.current = request
    setState({ kind: 'loading', symbol })

    try {
      const result = await fetchQuote(symbol, controller.signal)
      if (active.current !== request) return
      if (result.kind === 'ready') setState(result)
      else if (result.kind === 'invalid') setState({ kind: 'invalid' })
      else setState({ kind: result.kind, symbol })
    } catch {
      if (active.current === request) setState({ kind: 'failure', symbol })
    } finally {
      window.clearTimeout(request.timer)
      if (active.current === request) active.current = null
    }
  }

  function clearInvalid() {
    setState((current) => current.kind === 'invalid' ? { kind: 'idle' } : current)
  }

  return { state, query, clearInvalid }
}
