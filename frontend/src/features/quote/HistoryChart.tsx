import { useEffect, useRef } from 'react'

import type { HistoryPoint } from '../../api/quote'
import { priceFormat } from './format'

function scaleStep(span: number) {
  const ideal = Math.max(span / 4, 0.01)
  const magnitude = 10 ** Math.floor(Math.log10(ideal))
  const multiplier = [1, 2, 2.5, 5, 10].find((value) => value * magnitude >= ideal) ?? 10
  return Math.max(0.01, multiplier * magnitude)
}

function drawHistory(canvas: HTMLCanvasElement, history: HistoryPoint[]) {
  const { width, height } = canvas.getBoundingClientRect()
  if (width < 120 || height < 80) return
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 3)
  canvas.width = Math.round(width * pixelRatio)
  canvas.height = Math.round(height * pixelRatio)

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  ctx.font = '12px "Segoe UI", "Microsoft YaHei", sans-serif'

  const prices = history.map(({ close }) => close)
  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  const span = maximum - minimum
  const step = scaleStep(span)
  const floor = Math.floor((minimum - step * 0.15) / step) * step
  const ceiling = Math.ceil((maximum + step * 0.15) / step) * step
  const left = Math.ceil(ctx.measureText(priceFormat.format(ceiling)).width) + 17
  const right = width - 12
  const top = 12
  const bottom = height - 28
  const toX = (index: number) => left + index * (right - left) / (history.length - 1)
  const toY = (price: number) => bottom - (price - floor) * (bottom - top) / (ceiling - floor)

  ctx.lineWidth = 1
  ctx.strokeStyle = '#e5ebf3'
  ctx.fillStyle = '#5c6a80'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  const tickCount = Math.round((ceiling - floor) / step)
  for (let tick = 0; tick <= tickCount; tick++) {
    const price = floor + step * tick
    const y = Math.round(toY(price)) + 0.5
    ctx.beginPath()
    ctx.moveTo(left, y)
    ctx.lineTo(right, y)
    ctx.stroke()
    ctx.fillText(priceFormat.format(price), left - 9, y)
  }

  const last = history.length - 1
  const markers = width < 375 ? [0, last] : [0, Math.floor(last / 2), last]
  ctx.textBaseline = 'top'
  for (const index of markers) {
    const x = Math.round(toX(index)) + 0.5
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x, bottom)
    ctx.stroke()
    ctx.textAlign = index === 0 ? 'left' : index === last ? 'right' : 'center'
    ctx.fillText(history[index].date.slice(5), x, bottom + 9)
  }

  function tracePrices(context: CanvasRenderingContext2D) {
    context.beginPath()
    context.moveTo(toX(0), toY(prices[0]))
    for (let index = 1; index < prices.length; index++) {
      context.lineTo(toX(index), toY(prices[index]))
    }
  }

  const fill = ctx.createLinearGradient(0, top, 0, bottom)
  fill.addColorStop(0, '#2479f437')
  fill.addColorStop(1, '#2479f404')
  tracePrices(ctx)
  ctx.lineTo(toX(last), bottom)
  ctx.lineTo(toX(0), bottom)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()

  tracePrices(ctx)
  ctx.strokeStyle = '#1769de'
  ctx.lineWidth = 2.5
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(toX(last), toY(prices[last]), 4, 0, 2 * Math.PI)
  ctx.fillStyle = '#1769de'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#fff'
  ctx.stroke()
}

interface HistoryChartProps {
  history: HistoryPoint[]
  name: string
  currency: string
  source: string
}

export function HistoryChart({ history, name, currency, source }: HistoryChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const first = history[0]
  const last = history[history.length - 1]
  const summary = name + '收盘走势，' + first.date + '至' + last.date
    + '，最后收盘价' + priceFormat.format(last.close) + '元。'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const draw = () => drawHistory(canvas, history)
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [history])

  return (
    <figure className="history-card" aria-labelledby="history-title">
      <div className="history-heading">
        <div>
          <h3 id="history-title">收盘价走势</h3>
          <p><span className="chart-swatch" aria-hidden="true" />收盘价 · 人民币元</p>
        </div>
        <span className="chart-count">{history.length} 个示例日期</span>
      </div>
      <canvas ref={canvasRef} className="history-chart" role="img" aria-label={summary} />
      <figcaption>
        <span>{first.date} 至 {last.date}</span>
        <span>末点 {priceFormat.format(last.close)} {currency} · {source === 'MOCK' ? '模拟' : source}</span>
      </figcaption>
    </figure>
  )
}
