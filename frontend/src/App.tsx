import { useEffect, useRef, useState, type FormEvent } from 'react'

import { HistoryChart } from './features/quote/HistoryChart'
import { QuoteCard } from './features/quote/QuoteCard'
import { DataNotes, KeyPricePoints } from './features/quote/QuoteContext'
import { readRecentQuotes, rememberQuote, saveRecentQuotes } from './features/quote/recent'
import { latestTimedSample, SampleOverview, useSampleQuotes } from './features/quote/SampleOverview'
import { invalidInputMessage, useQuote } from './features/quote/useQuote'

function LoadingQuote() {
  return (
    <div className="result-grid">
      <div className="quote-card skeleton-card">
        <h3>正在查询</h3>
        <div aria-hidden="true">
          <span className="skeleton-block skeleton-price" />
          <span className="skeleton-block skeleton-meta" />
          <div className="skeleton-metrics">
            {Array.from({ length: 6 }, (_, index) => <span className="skeleton-block" key={index} />)}
          </div>
        </div>
      </div>
      <div className="history-card skeleton-card" aria-hidden="true">
        <span className="skeleton-block skeleton-meta" />
        <div className="skeleton-chart"><span className="skeleton-block" /></div>
      </div>
    </div>
  )
}

export function App() {
  const [input, setInput] = useState('')
  const [recent, setRecent] = useState(readRecentQuotes)
  const [view, setView] = useState<'overview' | 'detail'>('overview')
  const inputRef = useRef<HTMLInputElement>(null)
  const detailTitleRef = useRef<HTMLHeadingElement>(null)
  const detailButtonRef = useRef<HTMLButtonElement>(null)
  const restoreOverviewFocus = useRef(false)
  const { state, query, clearInvalid } = useQuote()
  const { samples, reflectQuote } = useSampleQuotes()
  const invalid = state.kind === 'invalid'
  const selectedQuote = state.kind === 'ready' ? state.data : undefined
  const detailVisible = view === 'detail' && selectedQuote !== undefined

  useEffect(() => {
    if (state.kind === 'invalid') inputRef.current?.focus()
    if (state.kind === 'ready') {
      setRecent((entries) => rememberQuote(entries, state.data))
      reflectQuote(state.data)
    }
  }, [state, reflectQuote])

  useEffect(() => saveRecentQuotes(recent), [recent])

  useEffect(() => {
    if (detailVisible) detailTitleRef.current?.focus()
    else if (restoreOverviewFocus.current) {
      restoreOverviewFocus.current = false
      detailButtonRef.current?.focus()
    }
  }, [detailVisible])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void query(input)
  }

  function searchSymbol(symbol: string) {
    setInput(symbol)
    void query(symbol)
  }

  function returnToOverview() {
    restoreOverviewFocus.current = true
    setView('overview')
  }

  const status = (() => {
    switch (state.kind) {
      case 'ready': return '已加载 ' + (state.data.name ?? state.data.code) + ' 的行情。'
      case 'loading': return '正在查询 ' + state.symbol + ' 的行情。'
      case 'empty': return '暂未收录该代码，请核对代码或试用示例。'
      case 'failure': return '暂时无法获取行情，请重试。'
      case 'invalid': return invalidInputMessage
      default: return ''
    }
  })()

  const chart = selectedQuote && (
    <HistoryChart
      history={selectedQuote.history}
      name={selectedQuote.name ?? selectedQuote.code}
      source={selectedQuote.source}
      currency={selectedQuote.currency}
    />
  )

  return (
    <>
      <a href={detailVisible ? '#detail-title' : '#quote-input'} className="skip-link">{detailVisible ? '跳到个股详情' : '跳到股票查询'}</a>
      <header className="masthead">
        <div className="page-width masthead-inner">
          <a href="/" className="brand" aria-label="行情台首页" onClick={(event) => {
            if (detailVisible) {
              event.preventDefault()
              returnToOverview()
            }
          }}>
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
            行情台
          </a>
          <span className="data-chip"><span aria-hidden="true" />模拟数据</span>
        </div>
      </header>
      <main className="page-width">
        {detailVisible && selectedQuote ? (
          <section className="detail-view" aria-labelledby="detail-title">
            <header className="detail-heading">
              <div>
                <p className="market-label">个股详情</p>
                <h1 id="detail-title" tabIndex={-1} ref={detailTitleRef}>{selectedQuote.name ?? selectedQuote.code}详情</h1>
              </div>
              <button className="secondary-button" type="button" onClick={returnToOverview}>返回总览</button>
            </header>
            <QuoteCard snapshot={selectedQuote} detailed />
            <KeyPricePoints snapshot={selectedQuote} />
            {chart}
          </section>
        ) : (
          <>
            <section className="hero" aria-labelledby="page-title">
              <div className="hero-copy">
                <p className="market-label">沪深 A 股</p>
                <h1 id="page-title">股票行情查询</h1>
                <p className="intro">输入股票代码，查看报价、涨跌与收盘走势。</p>
              </div>
              <div className="search-card">
                <form onSubmit={submit} noValidate>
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
                        aria-describedby={invalid ? 'symbol-error' : undefined}
                        onChange={(event) => {
                          setInput(event.target.value)
                          clearInvalid()
                        }}
                      />
                    </div>
                    <button className="primary-button" type="submit">查询</button>
                  </div>
                  {invalid && <p className="input-error" id="symbol-error">{invalidInputMessage}</p>}
                </form>
                <section className="recent" aria-labelledby="recent-title">
                  <div className="recent-header">
                    <h2 id="recent-title">查询历史</h2>
                    <button
                      type="button"
                      className="clear-history"
                      disabled={recent.length === 0}
                      onClick={() => {
                        setRecent([])
                        inputRef.current?.focus()
                      }}
                    >清空历史</button>
                  </div>
                  {recent.length > 0 ? (
                    <ul className="recent-list">
                      {recent.map(({ symbol, name }) => (
                        <li key={symbol}>
                          <button
                            type="button"
                            aria-label={'重新查询 ' + symbol}
                            onClick={() => searchSymbol(symbol)}
                          >
                            <span className="symbol-code">{symbol.slice(-6)}</span><span>{name || '—'}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="recent-empty">暂无记录</p>}
                </section>
              </div>
            </section>

            <SampleOverview samples={samples} onQuery={searchSymbol} />

            <section className="results" aria-labelledby="results-title">
              <header className="section-header">
                <h2 id="results-title">行情总览</h2>
              </header>
              <p className="sr-only" role="status" aria-atomic="true">{status}</p>
              <div aria-busy={state.kind === 'loading'}>
                {selectedQuote ? (
                  <div className="result-grid">
                    <QuoteCard
                      snapshot={selectedQuote}
                      detailAction={<button
                        type="button"
                        ref={detailButtonRef}
                        className="secondary-button"
                        onClick={() => setView('detail')}
                      >查看详情</button>}
                    />
                    {chart}
                  </div>
                ) : state.kind === 'loading' ? <LoadingQuote /> : (
                  <div className="result-placeholder">
                    <div className="placeholder-content">
                      <span className="quote-placeholder-icon" aria-hidden="true"><i /><i /><i /></span>
                      <h3>{state.kind === 'failure' ? '行情暂不可用'
                        : state.kind === 'empty' ? '未找到股票'
                        : '等待查询'}</h3>
                      <p>{state.kind === 'idle' || state.kind === 'invalid'
                        ? '输入股票代码或点击上方样例，行情将在这里显示。'
                        : status}</p>
                      {state.kind === 'failure' && (
                        <button className="retry-button" onClick={() => searchSymbol(state.symbol)}>重试</button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        <DataNotes quote={selectedQuote ?? latestTimedSample(samples)} isSelected={selectedQuote !== undefined} />
      </main>
      <footer className="page-width footer"><p>模拟行情用于项目演示。</p></footer>
    </>
  )
}
