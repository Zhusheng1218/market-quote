export interface QuoteValues {
  price: number
  change: number
  changePct: number
  open: number
  previousClose: number
  high: number
  low: number
  volumeShares: number
  turnoverCny: number
}

export interface HistoryPoint {
  date: string
  close: number
}

export interface MarketQuote {
  symbol: string
  code: string
  exchange: 'SSE' | 'SZSE'
  name: string
  currency: 'CNY'
  source: string
  asOf: string
  quote: QuoteValues
  history: HistoryPoint[]
}

type QuoteResult =
  | { kind: 'ready'; data: MarketQuote }
  | { kind: 'invalid' | 'empty' | 'failure' }

const quoteFields = [
  'price', 'change', 'changePct', 'open', 'previousClose', 'high', 'low',
  'volumeShares', 'turnoverCny',
] as const

const apiOrigin = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
export const apiDocsUrl = apiOrigin + '/docs'

export function normalizeSymbol(value: string): string | null {
  const symbol = value.normalize('NFKC').trim().toUpperCase()
  return /^(?:(?:SSE|SZSE):)?[0-9]{6}$/.test(symbol) ? symbol : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isHistoryPoint(value: unknown): value is HistoryPoint {
  return isRecord(value)
    && typeof value.date === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value.date)
    && isFiniteNumber(value.close)
}

function isMarketQuote(value: unknown): value is MarketQuote {
  if (!isRecord(value)) return false

  const { symbol, code, exchange, currency, name, source, asOf, quote, history } = value
  return typeof code === 'string'
    && /^[0-9]{6}$/.test(code)
    && (exchange === 'SSE' || exchange === 'SZSE')
    && symbol === exchange + ':' + code
    && currency === 'CNY'
    && typeof name === 'string'
    && name.length > 0
    && typeof source === 'string'
    && source.length > 0
    && typeof asOf === 'string'
    && Number.isFinite(Date.parse(asOf))
    && isRecord(quote)
    && quoteFields.every((field) => isFiniteNumber(quote[field]))
    && Number.isInteger(quote.volumeShares)
    && Array.isArray(history)
    && history.length === 30
    && history.every(isHistoryPoint)
}

export async function fetchQuote(symbol: string, signal: AbortSignal): Promise<QuoteResult> {
  const query = new URLSearchParams({ symbol })
  const response = await fetch(apiOrigin + '/api/v1/quote?' + query, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  const body: unknown = await response.json()

  if (response.ok && isMarketQuote(body)) return { kind: 'ready', data: body }
  const error = isRecord(body) && isRecord(body.error) ? body.error.code : null
  if (response.status === 400 && error === 'INVALID_SYMBOL') return { kind: 'invalid' }
  if (response.status === 404 && error === 'SYMBOL_NOT_FOUND') return { kind: 'empty' }
  return { kind: 'failure' }
}
