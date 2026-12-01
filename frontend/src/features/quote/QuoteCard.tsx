import type { ReactNode } from 'react'

import type { MarketQuote } from '../../api/quote'
import { formatMarketTime, formatSigned, priceFormat, sharesFormat } from './format'

const emptyValue = '—'
const exchanges = new Map([['SSE', '上海证券交易所'], ['SZSE', '深圳证券交易所']])

interface QuoteCardProps {
  snapshot: MarketQuote
  detailed?: boolean
  detailAction?: ReactNode
}

export function QuoteCard({ snapshot, detailed = false, detailAction }: QuoteCardProps) {
  const Title = detailed ? 'h2' : 'h3'
  const { quote, exchange, currency, source, asOf } = snapshot
  const movement = quote.change ?? quote.changePct
  const direction = movement === null ? 'unknown' : movement > 0 ? 'rise' : movement < 0 ? 'fall' : 'flat'
  const directionName = { rise: '上涨', fall: '下跌', flat: '持平', unknown: '暂无涨跌' }[direction]
  const amountUnit = currency === 'CNY' ? '元' : currency ?? ''
  const metrics = [
    { label: '今开', value: quote.open, unit: amountUnit },
    { label: '昨收', value: quote.previousClose, unit: amountUnit },
    { label: '最高', value: quote.high, unit: amountUnit },
    { label: '最低', value: quote.low, unit: amountUnit },
    { label: '成交量', value: quote.volumeShares, unit: '股', formatter: sharesFormat },
    { label: '成交额', value: quote.turnoverCny, unit: '元' },
    { label: '换手率', value: quote.turnoverRate, unit: '%' },
  ]
  if (detailed) {
    metrics.push(
      { label: '市盈率', value: quote.peRatio, unit: '倍' },
      { label: '市值', value: quote.marketCapCny, unit: '元' },
    )
  }

  return (
    <section className={detailed ? 'quote-card detail-quote' : 'quote-card'} aria-labelledby="security-name">
      <div className="quote-summary">
        <div className="security-meta">
          <span className="symbol-code">{snapshot.symbol}</span>
          {detailAction}
        </div>
        <Title id="security-name">{snapshot.name ?? snapshot.code}</Title>
        <p className="quote-price">
          {quote.price === null ? emptyValue : (
            <>
              {currency === 'CNY' && <span>¥</span>}
              {priceFormat.format(quote.price)}
            </>
          )}
        </p>
        <p className={'price-change ' + direction}>
          <span className="direction">{directionName}</span>
          <span aria-label="涨跌额">{quote.change === null ? emptyValue : formatSigned(quote.change) + (amountUnit ? ' ' + amountUnit : '')}</span>
          <span aria-label="涨跌幅">{quote.changePct === null ? emptyValue : formatSigned(quote.changePct) + '%'}</span>
        </p>
      </div>

      <dl className="quote-details" aria-label="股票基础信息">
        <div><dt>交易所</dt><dd>{exchange ? exchanges.get(exchange) ?? exchange : emptyValue}</dd></div>
        <div><dt>币种</dt><dd>{currency === 'CNY' ? '人民币 · CNY' : currency ?? emptyValue}</dd></div>
        <div><dt>数据来源</dt><dd>{source === 'MOCK' ? '模拟数据' : source ?? emptyValue}</dd></div>
        <div><dt>更新时间</dt><dd>{asOf ? <time dateTime={asOf}>{formatMarketTime(asOf)} 北京时间</time> : emptyValue}</dd></div>
      </dl>

      <dl className="metrics" aria-label="行情指标">
        {metrics.map(({ label, value, unit, formatter = priceFormat }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value === null ? emptyValue : (
              <>{formatter.format(value)}{unit && <span>{unit}</span>}</>
            )}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
