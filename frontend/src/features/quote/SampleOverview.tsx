import { useCallback, useEffect, useState } from 'react'

import { fetchQuote, type MarketQuote } from '../../api/quote'
import { formatSigned, priceFormat } from './format'

const codes = ['600519', '000001', '300750']
const timeoutMs = 15_000

type Sample =
  | { code: string; kind: 'loading' | 'empty' | 'failure' }
  | { code: string; kind: 'ready'; data: MarketQuote }

export function useSampleQuotes() {
  const [samples, setSamples] = useState<Sample[]>(() => codes.map((code) => ({ code, kind: 'loading' })))

  useEffect(() => {
    const controller = new AbortController()
    let mounted = true

    function update(sample: Sample) {
      if (mounted) {
        setSamples((current) => current.map((item) =>
          item.code === sample.code && item.kind === 'loading' ? sample : item
        ))
      }
    }

    // Defer startup so a Strict Mode setup/cleanup cycle does not dispatch duplicate fetches.
    const start = window.setTimeout(() => {
      const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
      void Promise.all(codes.map(async (code) => {
        try {
          const result = await fetchQuote(code, controller.signal)
          if (result.kind === 'ready') update({ code, kind: 'ready', data: result.data })
          else update({ code, kind: result.kind === 'empty' ? 'empty' : 'failure' })
        } catch {
          update({ code, kind: 'failure' })
        }
      })).finally(() => window.clearTimeout(timeout))
    }, 0)

    return () => {
      mounted = false
      window.clearTimeout(start)
      controller.abort()
    }
  }, [])

  const reflectQuote = useCallback((quote: MarketQuote) => {
    setSamples((current) => current.map((item) =>
      item.code === quote.code ? { code: item.code, kind: 'ready', data: quote } : item
    ))
  }, [])

  return { samples, reflectQuote }
}

export function latestTimedSample(samples: Sample[]) {
  let latest: MarketQuote | undefined
  let latestTime = -Infinity
  for (const sample of samples) {
    if (sample.kind !== 'ready' || !sample.data.asOf) continue
    const time = Date.parse(sample.data.asOf)
    if (time > latestTime) {
      latest = sample.data
      latestTime = time
    }
  }
  return latest ?? samples.find((sample) => sample.kind === 'ready')?.data
}

export function SampleOverview({ samples, onQuery }: { samples: Sample[]; onQuery: (code: string) => void }) {
  return (
    <section className="sample-overview" aria-labelledby="sample-title" aria-busy={samples.some((sample) => sample.kind === 'loading')}>
      <header className="section-header">
        <h2 id="sample-title">样例概览</h2>
        <span>点击卡片查询</span>
      </header>
      <ul className="sample-grid">
        {samples.map((sample) => {
          const data = sample.kind === 'ready' ? sample.data : null
          const price = data?.quote.price ?? null
          const change = data?.quote.changePct ?? null
          const tone = change === null || change === 0 ? 'flat' : change > 0 ? 'rise' : 'fall'
          return (
            <li key={sample.code}>
              <button
                className="sample-card"
                type="button"
                aria-label={data?.name ? data.name + ' ' + sample.code : '查询 ' + sample.code}
                onClick={() => onQuery(sample.code)}
              >
                <span className="sample-identity">
                  <span className="sample-name">{data?.name ?? '—'}</span>
                  <span className="symbol-code">{sample.code}</span>
                </span>
                {sample.kind === 'loading' ? <span className="skeleton-block sample-skeleton" aria-hidden="true" /> : (
                  <span className="sample-numbers">
                    <span><span className="sample-label">现价</span><strong>{price === null
                      ? '—' : (data?.currency === 'CNY' ? '¥' : '') + priceFormat.format(price)}</strong></span>
                    <span><span className="sample-label">涨跌幅</span><strong className={tone}>{change === null ? '—' : formatSigned(change) + '%'}</strong></span>
                  </span>
                )}
                {sample.kind !== 'ready' && <span className="sample-status">{sample.kind === 'loading' ? '正在加载样例'
                  : sample.kind === 'empty' ? '暂无样例行情' : '暂不可用，点击回查'}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
