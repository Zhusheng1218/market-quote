import { apiDocsUrl, type MarketQuote } from '../../api/quote'
import { formatMarketTime, priceFormat } from './format'

export function DataNotes({ quote, isSelected }: { quote: MarketQuote | undefined; isSelected: boolean }) {
  return (
    <section className="data-notes" aria-labelledby="data-title">
      <header className="section-header">
        <h2 id="data-title">数据说明</h2>
        <a href={apiDocsUrl} target="_blank" rel="noreferrer">接口文档</a>
      </header>
      <dl>
        <div><dt>数据来源</dt><dd>{quote?.source === 'MOCK' ? 'MOCK · 模拟行情' : quote?.source ?? '—'}</dd></div>
        <div><dt>{isSelected ? '当前标的行情时间' : '样例行情时间'}</dt><dd>{quote?.asOf
          ? <time dateTime={quote.asOf}>{formatMarketTime(quote.asOf)} 北京时间</time> : '—'}</dd></div>
        <div><dt>价格</dt><dd>元 / 股</dd></div>
        <div><dt>成交量</dt><dd>股</dd></div>
        <div><dt>成交额</dt><dd>人民币元</dd></div>
      </dl>
    </section>
  )
}

export function KeyPricePoints({ snapshot }: { snapshot: MarketQuote }) {
  const { history, currency } = snapshot
  let highest = history[0]
  let lowest = history[0]
  for (const point of history) {
    if (point.close > highest.close) highest = point
    if (point.close < lowest.close) lowest = point
  }
  const points = [
    { label: '区间最高收盘', point: highest },
    { label: '区间最低收盘', point: lowest },
    { label: '最近收盘', point: history.at(-1) },
  ]

  return (
    <section className="key-points" aria-labelledby="points-title">
      <header className="section-header">
        <h2 id="points-title">关键点位</h2>
        <span>基于返回的收盘价序列</span>
      </header>
      <dl>
        {points.map(({ label, point }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <strong>{point ? priceFormat.format(point.close) + (currency === 'CNY' ? ' 元' : '') : '—'}</strong>
              {point && <time dateTime={point.date}>{point.date}</time>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
