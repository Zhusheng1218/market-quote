import type { MarketQuote } from '../../api/quote'
import { formatMarketTime, formatSigned, priceFormat, sharesFormat } from './format'

export function QuoteCard({ snapshot }: { snapshot: MarketQuote }) {
  const { quote } = snapshot
  const direction = quote.change > 0 ? 'rise' : quote.change < 0 ? 'fall' : 'flat'
  const directionName = { rise: '上涨', fall: '下跌', flat: '持平' }[direction]
  const metrics = [
    ['今开', priceFormat.format(quote.open), '元'],
    ['昨收', priceFormat.format(quote.previousClose), '元'],
    ['最高', priceFormat.format(quote.high), '元'],
    ['最低', priceFormat.format(quote.low), '元'],
    ['成交量', sharesFormat.format(quote.volumeShares), '股'],
    ['成交额', priceFormat.format(quote.turnoverCny), '元'],
  ]

  return (
    <section className="quote-card" aria-labelledby="security-name">
      <div className="security-meta">
        <span className="market-chip">{snapshot.exchange === 'SSE' ? '上交所' : '深交所'}</span>
        <span className="symbol-code">{snapshot.symbol}</span>
      </div>
      <h3 id="security-name">{snapshot.name}</h3>
      <div className="quote-price"><span>¥</span>{priceFormat.format(quote.price)}</div>
      <p className={'price-change ' + direction}>
        <span className="direction">{directionName}</span>
        <span>{formatSigned(quote.change)} 元</span>
        <span>{formatSigned(quote.changePct)}%</span>
      </p>
      <p className="quote-time">
        <span>{snapshot.source === 'MOCK' ? '模拟数据' : snapshot.source}</span>
        <time dateTime={snapshot.asOf}>{formatMarketTime(snapshot.asOf)} 北京时间</time>
      </p>
      <dl className="metrics">
        {metrics.map(([name, value, unit]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}<span>{unit}</span></dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
