import { useEffect, useRef, useState, type FormEvent } from 'react'

import { apiDocsUrl } from './api/quote'
import { HistoryChart } from './features/quote/HistoryChart'
import { QuoteCard } from './features/quote/QuoteCard'
import { invalidInputMessage, useQuote } from './features/quote/useQuote'

const samples = [
  { code: '600519', name: '贵州茅台' },
  { code: '000001', name: '平安银行' },
  { code: '300750', name: '宁德时代' },
]

export function App() {
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const { state, query, clearInvalid } = useQuote()
  const invalid = state.kind === 'invalid'

  useEffect(() => {
    if (state.kind === 'invalid') inputRef.current?.focus()
  }, [state])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void query(input)
  }

  function searchSample(code: string) {
    setInput(code)
    void query(code)
  }

  const status = (() => {
    switch (state.kind) {
      case 'ready': return '已加载' + state.data.name + '的行情。'
      case 'loading': return '正在查询 ' + state.symbol + ' 的行情。'
      case 'empty': return '暂未收录该代码，请核对代码或试用示例。'
      case 'failure': return '暂时无法获取行情，请重试。'
      case 'invalid': return invalidInputMessage
      default: return ''
    }
  })()

  return (
    <>
      <a href="#quote-input" className="skip-link">跳到股票查询</a>
      <header className="masthead">
        <div className="page-width masthead-inner">
          <a href="/" className="brand" aria-label="行情台首页">
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
            行情台
          </a>
          <span className="data-chip"><span aria-hidden="true" />模拟数据</span>
        </div>
      </header>
      <main className="page-width">
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <p className="market-label">沪深 A 股</p>
            <h1 id="page-title">股票行情查询</h1>
            <p className="intro">输入股票代码，查看报价、涨跌与收盘走势。</p>
          </div>
          <form className="search-card" onSubmit={submit} noValidate>
            <label htmlFor="quote-input">股票代码</label>
            <div className="search-row">
              <div className={'search-field' + (invalid ? ' invalid' : '')}>
                <span className="search-icon" aria-hidden="true" />
                <input
                  id="quote-input"
                  ref={inputRef}
                  value={input}
                  placeholder="例如 600519"
                  autoComplete="off"
                  spellCheck={false}
                  autoCapitalize="characters"
                  enterKeyHint="search"
                  maxLength={32}
                  aria-invalid={invalid || undefined}
                  aria-describedby={invalid ? 'symbol-error' : 'sample-label'}
                  onChange={(event) => {
                    setInput(event.target.value)
                    clearInvalid()
                  }}
                />
              </div>
              <button className="primary-button" type="submit">查询</button>
            </div>
            {invalid && <p className="input-error" id="symbol-error">{invalidInputMessage}</p>}
            <div className="samples">
              <span id="sample-label">试试示例</span>
              <div className="sample-buttons">
                {samples.map(({ code, name }) => (
                  <button key={code} type="button" onClick={() => searchSample(code)}>
                    <span>{name}</span><span>{code}</span>
                  </button>
                ))}
              </div>
            </div>
          </form>
        </section>

        <section className="results" aria-labelledby="results-title">
          <header className="section-header">
            <h2 id="results-title">行情总览</h2>
            {state.kind === 'ready' && <span className="currency-label">人民币 · CNY</span>}
          </header>
          <p className="sr-only" role="status" aria-atomic="true">{status}</p>
          <div aria-busy={state.kind === 'loading'}>
            {state.kind === 'ready' ? (
              <div className="result-grid">
                <QuoteCard snapshot={state.data} />
                <HistoryChart
                  history={state.data.history}
                  name={state.data.name}
                  source={state.data.source}
                  currency={state.data.currency}
                />
              </div>
            ) : (
              <div className="result-placeholder">
                <div className="placeholder-content">
                  {state.kind === 'loading'
                    ? <span className="loader" aria-hidden="true" />
                    : <span className="quote-placeholder-icon" aria-hidden="true"><i /><i /><i /></span>}
                  <h3>{state.kind === 'loading' ? '正在查询'
                    : state.kind === 'failure' ? '行情暂不可用'
                    : state.kind === 'empty' ? '未找到股票'
                    : '等待查询'}</h3>
                  <p>{state.kind === 'idle' || state.kind === 'invalid'
                    ? '输入股票代码或点击上方示例，行情将在这里显示。'
                    : status}</p>
                  {state.kind === 'failure' && (
                    <button className="retry-button" onClick={() => searchSample(state.symbol)}>重试</button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <footer className="page-width footer">
        <p>模拟行情用于项目演示。</p>
        <a href={apiDocsUrl} target="_blank" rel="noreferrer">接口文档</a>
      </footer>
    </>
  )
}
