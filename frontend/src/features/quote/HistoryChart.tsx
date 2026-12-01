import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import type { HistoryPoint } from '../../api/quote'
import { priceFormat } from './format'

interface Plot {
  width: number
  height: number
  left: number
  right: number
  top: number
  bottom: number
  points: { x: number; y: number }[]
}

function scaleStep(span: number) {
  const ideal = Math.max(span / 4, 0.01)
  const magnitude = 10 ** Math.floor(Math.log10(ideal))
  const multiplier = [1, 2, 2.5, 5, 10].find((value) => value * magnitude >= ideal) ?? 10
  return Math.max(0.01, multiplier * magnitude)
}

function drawHistory(canvas: HTMLCanvasElement, history: HistoryPoint[]): Plot | null {
  const { width, height } = canvas.getBoundingClientRect()
  if (width < 120 || height < 80) return null
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 3)
  canvas.width = Math.round(width * pixelRatio)
  canvas.height = Math.round(height * pixelRatio)

  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  ctx.font = '12px "Segoe UI", "Microsoft YaHei", sans-serif'

  const prices = history.map(({ close }) => close)
  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  const step = scaleStep(maximum - minimum)
  const floor = Math.floor((minimum - step * 0.15) / step) * step
  const ceiling = Math.ceil((maximum + step * 0.15) / step) * step
  if (!Number.isFinite(ceiling - floor) || ceiling <= floor) return null

  const left = Math.ceil(ctx.measureText(priceFormat.format(ceiling)).width) + 15
  const right = width - 12
  const top = 12
  const bottom = height - 29
  const last = history.length - 1
  const points = prices.map((price, index) => ({
    x: last === 0 ? (left + right) / 2 : left + index * (right - left) / last,
    y: bottom - (price - floor) * (bottom - top) / (ceiling - floor),
  }))

  ctx.lineWidth = 1
  ctx.strokeStyle = '#273347'
  ctx.fillStyle = '#a1aec5'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  const tickCount = Math.round((ceiling - floor) / step)
  for (let tick = 0; tick <= tickCount; tick++) {
    const price = floor + step * tick
    const y = Math.round(bottom - (price - floor) * (bottom - top) / (ceiling - floor)) + 0.5
    ctx.beginPath()
    ctx.moveTo(left, y)
    ctx.lineTo(right, y)
    ctx.stroke()
    ctx.fillText(priceFormat.format(price), left - 8, y)
  }

  const markers = new Set(width < 375 ? [0, last] : [0, Math.floor(last / 2), last])
  ctx.textBaseline = 'top'
  for (const index of markers) {
    const x = Math.round(points[index].x) + 0.5
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x, bottom)
    ctx.stroke()
    ctx.textAlign = last === 0 ? 'center' : index === 0 ? 'left' : index === last ? 'right' : 'center'
    ctx.fillText(history[index].date.slice(5), x, bottom + 8)
  }

  function tracePrices(context: CanvasRenderingContext2D) {
    context.beginPath()
    context.moveTo(points[0].x, points[0].y)
    for (const { x, y } of points.slice(1)) context.lineTo(x, y)
  }

  if (last > 0) {
    const fill = ctx.createLinearGradient(0, top, 0, bottom)
    fill.addColorStop(0, '#54a5f54a')
    fill.addColorStop(1, '#397fd702')
    tracePrices(ctx)
    ctx.lineTo(points[last].x, bottom)
    ctx.lineTo(points[0].x, bottom)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()

    tracePrices(ctx)
    ctx.strokeStyle = '#70bdff'
    ctx.lineWidth = 2.5
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  ctx.beginPath()
  ctx.arc(points[last].x, points[last].y, 4, 0, 2 * Math.PI)
  ctx.fillStyle = '#83cbff'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#111b2b'
  ctx.stroke()
  return { width, height, left, right, top, bottom, points }
}

interface HistoryChartProps {
  history: HistoryPoint[]
  name: string
  currency: string | null
  source: string | null
}

interface Selection {
  index: number
  keyboard: boolean
}

const tooltipWidth = 152
const tooltipHeight = 65

export function HistoryChart({ history, name, currency, source }: HistoryChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [plot, setPlot] = useState<Plot | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const first = history[0]
  const lastIndex = history.length - 1
  const last = history[lastIndex]
  const active = selection ? history[selection.index] : null
  const position = plot && selection ? plot.points[selection.index] : null
  const unit = currency === 'CNY' ? '元' : currency
  const priceLabel = (price: number) => [priceFormat.format(price), unit].filter(Boolean).join(' ')
  const summary = first
    ? name + '收盘走势，' + first.date + ' 至 ' + last.date + '，最后收盘价 ' + priceLabel(last.close)
    : name + '暂无收盘走势'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const draw = () => setPlot(drawHistory(canvas, history))
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [history])

  function trackPoint(event: PointerEvent<HTMLDivElement>) {
    if (!plot) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - bounds.left
    const y = event.clientY - bounds.top
    if (x < plot.left - 8 || x > plot.right + 8 || y < plot.top - 8 || y > plot.bottom + 8) {
      setSelection(null)
      return
    }
    const index = Math.max(0, Math.min(lastIndex, Math.round((x - plot.left) * lastIndex / (plot.right - plot.left))))
    setSelection((current) => current?.index === index && !current.keyboard ? current : { index, keyboard: false })
  }

  function navigatePoints(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      setSelection(null)
      return
    }
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    setSelection((current) => {
      const index = current?.index ?? (event.key === 'ArrowLeft' ? lastIndex + 1 : -1)
      switch (event.key) {
        case 'Home': return { index: 0, keyboard: true }
        case 'End': return { index: lastIndex, keyboard: true }
        case 'ArrowLeft': return { index: Math.max(0, index - 1), keyboard: true }
        default: return { index: Math.min(lastIndex, index + 1), keyboard: true }
      }
    })
  }

  return (
    <figure className="history-card" aria-labelledby="history-title">
      <div className="history-heading">
        <div>
          <h3 id="history-title">收盘价走势</h3>
          <p><span className="chart-swatch" aria-hidden="true" />收盘价{unit && ' · ' + unit}</p>
        </div>
        {first && <span className="chart-count">{history.length} 个示例日期</span>}
      </div>
      {first ? (
        <>
          <p id="chart-instructions" className="sr-only">使用左右方向键逐日查看收盘价。按 Escape 隐藏读数。</p>
          <div
            className="chart-plot"
            role="group"
            aria-label="走势读数"
            aria-describedby="chart-instructions"
            tabIndex={0}
            onPointerMove={(event) => { if (event.pointerType !== 'touch') trackPoint(event) }}
            onPointerDown={trackPoint}
            onPointerLeave={(event) => { if (event.pointerType !== 'touch' && !selection?.keyboard) setSelection(null) }}
            onPointerCancel={() => setSelection(null)}
            onKeyDown={navigatePoints}
            onBlur={() => setSelection(null)}
          >
            <canvas ref={canvasRef} className="history-chart" role="img" aria-label={summary} />
            {plot && active && position && (
              <>
                <div className="chart-crosshair" aria-hidden="true">
                  <span className="crosshair-x" style={{ left: plot.left, top: position.y, width: plot.right - plot.left }} />
                  <span className="crosshair-y" style={{ left: position.x, top: plot.top, height: plot.bottom - plot.top }} />
                  <span className="crosshair-dot" style={{ left: position.x, top: position.y }} />
                </div>
                <div
                  role="tooltip"
                  className="chart-tooltip"
                  style={{
                    left: Math.max(4, Math.min(position.x + 14, plot.width - tooltipWidth - 4)),
                    top: Math.max(4, Math.min(position.y - tooltipHeight - 8, plot.height - tooltipHeight - 4)),
                  }}
                >
                  <time>{active.date}</time>
                  <strong>{priceLabel(active.close)}</strong>
                </div>
              </>
            )}
          </div>
          <p className="sr-only" aria-live="polite">{selection?.keyboard && active
            ? active.date + '，收盘 ' + priceLabel(active.close) : ''}</p>
          <figcaption>
            <span>{first.date} 至 {last.date}</span>
            <span>末点 {priceLabel(last.close)}{source === 'MOCK' ? ' · 模拟' : ''}</span>
          </figcaption>
        </>
      ) : <p className="chart-empty">暂无走势数据</p>}
    </figure>
  )
}
