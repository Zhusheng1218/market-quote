const quoteFields = [
  'price', 'change', 'changePct', 'open', 'previousClose', 'high', 'low',
  'volumeShares', 'turnoverCny', 'turnoverRate', 'peRatio', 'marketCapCny',
] as const

export type QuoteValues = Record<(typeof quoteFields)[number], number | null>

export interface HistoryPoint {
  date: string
  close: number
}

export interface MarketQuote {
  symbol: string
  code: string
  exchange: string | null
  name: string | null
  currency: string | null
  source: string | null
  asOf: string | null
  quote: QuoteValues
  history: HistoryPoint[]
}

type QuoteResult =
  | { kind: 'ready'; data: MarketQuote }
  | { kind: 'invalid' | 'empty' | 'failure' }

const apiOrigin = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
export const apiDocsUrl = apiOrigin + '/docs'

export function normalizeSymbol(value: string): string | null {
  const symbol = value.normalize('NFKC').trim().toUpperCase()
  return /^(?:(?:SSE|SZSE):)?[0-9]{6}$/.test(symbol) ? symbol : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() || null : null
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readHistory(value: unknown): HistoryPoint[] {
  if (!Array.isArray(value)) return []
  const points = new Map<string, HistoryPoint>()
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.date !== 'string') continue
    const date = entry.date
    const timestamp = Date.parse(date)
    const close = numberOrNull(entry.close)
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(timestamp)
      && new Date(timestamp).toISOString().slice(0, 10) === date && close !== null) {
      points.set(date, { date, close })
    }
  }
  return Array.from(points.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function readMarketQuote(body: Record<string, unknown>, requested: string): MarketQuote | null {
  const rawQuote = isRecord(body.quote) ? body.quote : {}
  const quote = Object.fromEntries(
    quoteFields.map((field) => [field, numberOrNull(rawQuote[field])]),
  ) as QuoteValues
  const history = readHistory(body.history)
  const name = textOrNull(body.name)
  const reportedSymbol = typeof body.symbol === 'string' ? normalizeSymbol(body.symbol) : null
  const reportedCode = typeof body.code === 'string' && /^[0-9]{6}$/.test(body.code) ? body.code : null

  if (!name && !reportedCode && !reportedSymbol && history.length === 0
    && quoteFields.every((field) => quote[field] === null)) return null

  const code = reportedCode ?? (reportedSymbol ?? requested).slice(-6)
  const exchange = textOrNull(body.exchange) ?? (reportedSymbol?.includes(':') ? reportedSymbol.split(':')[0] : null)
  const timestamp = textOrNull(body.asOf)

  return {
    symbol: reportedSymbol ?? (exchange === 'SSE' || exchange === 'SZSE' ? exchange + ':' + code : code),
    code,
    exchange,
    name,
    currency: textOrNull(body.currency),
    source: textOrNull(body.source),
    asOf: timestamp && Number.isFinite(Date.parse(timestamp)) ? timestamp : null,
    quote,
    history,
  }
}

export async function fetchQuote(symbol: string, signal: AbortSignal): Promise<QuoteResult> {
  const query = new URLSearchParams({ symbol })
  const response = await fetch(apiOrigin + '/api/v1/quote?' + query, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  if (response.status === 204) return { kind: 'empty' }

  const content = await response.text()
  if (response.ok && !content.trim()) return { kind: 'empty' }
  const body: unknown = JSON.parse(content)
  if (response.ok) {
    if (body === null || (Array.isArray(body) && body.length === 0)) return { kind: 'empty' }
    if (isRecord(body)) {
      const data = readMarketQuote(body, symbol)
      return data ? { kind: 'ready', data } : { kind: 'empty' }
    }
  }
  const error = isRecord(body) && isRecord(body.error) ? body.error.code : null
  if (response.status === 400 && error === 'INVALID_SYMBOL') return { kind: 'invalid' }
  if (response.status === 404 && error === 'SYMBOL_NOT_FOUND') return { kind: 'empty' }
  return { kind: 'failure' }
}
