import { normalizeSymbol, type MarketQuote } from '../../api/quote'

const storageKey = 'market-quote:recent'
const limit = 5

interface RecentQuote {
  symbol: string
  name: string | null
}

function codeOf(symbol: string) {
  return symbol.slice(-6)
}

export function readRecentQuotes(): RecentQuote[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(saved)) return []
    const seen = new Set<string>()
    const recent: RecentQuote[] = []
    for (const item of saved) {
      const symbol = typeof item?.symbol === 'string' ? normalizeSymbol(item.symbol) : null
      if (!symbol || seen.has(codeOf(symbol))) continue
      seen.add(codeOf(symbol))
      recent.push({ symbol, name: typeof item.name === 'string' ? item.name : null })
      if (recent.length === limit) break
    }
    return recent
  } catch {
    return []
  }
}

export function rememberQuote(entries: RecentQuote[], quote: MarketQuote): RecentQuote[] {
  const symbol = normalizeSymbol(quote.symbol) ?? quote.code
  return [
    { symbol, name: quote.name },
    ...entries.filter((entry) => codeOf(entry.symbol) !== quote.code),
  ].slice(0, limit)
}

export function saveRecentQuotes(entries: RecentQuote[]) {
  try {
    if (entries.length) localStorage.setItem(storageKey, JSON.stringify(entries))
    else localStorage.removeItem(storageKey)
  } catch {
    // In-memory history still works when storage is unavailable.
  }
}
