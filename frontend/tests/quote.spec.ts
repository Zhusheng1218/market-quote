import { expect, test, type Page } from '@playwright/test'

function isQuoteRequest(url: string, symbol?: string) {
  const target = new URL(url)
  return target.pathname === '/api/v1/quote'
    && (symbol === undefined || target.searchParams.get('symbol') === symbol)
}

function sampleCard(page: Page, code: string) {
  return page.getByRole('region', { name: '样例概览' }).getByRole('button', { name: new RegExp(code + '$') })
}

async function openOverview(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('region', { name: '样例概览' })).toHaveAttribute('aria-busy', 'false')
}

test('renders the real API response after a keyboard submission', async ({ page }) => {
  const errors: string[] = []
  const requests: string[] = []
  page.on('pageerror', (error) => { errors.push(error.message) })
  page.on('request', (request) => {
    if (isQuoteRequest(request.url())) requests.push(request.url())
  })
  await openOverview(page)
  await expect(page.getByRole('heading', { name: '等待查询' })).toBeVisible()
  expect(requests.map((url) => new URL(url).searchParams.get('symbol')).sort())
    .toEqual(['000001', '300750', '600519'])
  requests.length = 0

  const input = page.getByLabel('股票代码')
  await input.fill('600519')
  const response = page.waitForResponse((candidate) => isQuoteRequest(candidate.url(), '600519'))
  await input.press('Enter')
  const actual = await response
  expect(actual.status()).toBe(200)
  const body = await actual.json()
  expect(body.symbol).toBe('SSE:600519')
  expect(body.source).toBe('MOCK')
  expect(body.history).toHaveLength(30)
  await expect(page.getByRole('heading', { name: '贵州茅台' })).toBeVisible()
  await expect(page.getByRole('region', { name: '贵州茅台', exact: true }).getByText('1,480.00', { exact: false })).toBeVisible()
  await expect(page.getByRole('region', { name: '贵州茅台', exact: true }).getByText('+0.85%', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: /贵州茅台收盘走势/ })).toBeVisible()
  expect(requests).toHaveLength(1)
  expect(errors).toEqual([])
})

test('handles invalid input, unknown symbols and normalized input', async ({ page }) => {
  await openOverview(page)
  const input = page.getByLabel('股票代码')
  let count = 0
  page.on('request', (request) => { if (isQuoteRequest(request.url())) count++ })
  await input.fill('12ABC')
  await page.getByRole('button', { name: '查询', exact: true }).click()
  await expect(input).toBeFocused()
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(count).toBe(0)

  await input.fill('999999')
  const missing = page.waitForResponse((candidate) => isQuoteRequest(candidate.url(), '999999'))
  await input.press('Enter')
  expect((await missing).status()).toBe(404)
  await expect(page.getByRole('heading', { name: '未找到股票' })).toBeVisible()
  await expect(input).toHaveValue('999999')

  await input.fill('  szse:０００００１  ')
  await input.press('Enter')
  await expect(page.getByRole('heading', { name: '平安银行' })).toBeVisible()
  await expect(page.getByText('SZSE:000001', { exact: true })).toBeVisible()
})

test('retries the last submitted code after a connection failure', async ({ page }) => {
  await openOverview(page)
  await page.route((url) => isQuoteRequest(url.href, '600519'), (route) => route.abort(), { times: 1 })
  await sampleCard(page, '600519').click()
  await expect(page.getByRole('heading', { name: '行情暂不可用' })).toBeVisible()
  await page.getByLabel('股票代码').fill('300750')

  const response = page.waitForResponse((candidate) => isQuoteRequest(candidate.url(), '600519'))
  await page.getByRole('button', { name: '重试' }).click()
  expect((await response).status()).toBe(200)
  await expect(page.getByRole('heading', { name: '贵州茅台' })).toBeVisible()
})

test('ignores duplicate requests and retains the most recent symbol', async ({ page }) => {
  await openOverview(page)
  let release = () => {}
  const gate = new Promise<void>((resolve) => { release = resolve })
  const requested: string[] = []
  page.on('request', (request) => {
    if (isQuoteRequest(request.url(), '600519')) requested.push(request.url())
  })
  await page.route((url) => isQuoteRequest(url.href, '600519'), async (route) => {
    await gate
    // The application may already have canceled the old browser request.
    await route.continue().catch(() => {})
  })

  try {
    await sampleCard(page, '600519').click()
    await expect(page.getByRole('heading', { name: '正在查询' })).toBeVisible()
    await page.getByRole('button', { name: '查询', exact: true }).click()
    await sampleCard(page, '300750').click()
    await expect(page.getByRole('heading', { name: '宁德时代' })).toBeVisible()
    expect(requested).toHaveLength(1)
  } finally {
    release()
  }
  await expect(page.getByRole('heading', { name: '宁德时代' })).toBeVisible()
})

test('shows the summary and chart without horizontal overflow at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await openOverview(page)
  await sampleCard(page, '600519').click()
  await expect(page.getByRole('heading', { name: '贵州茅台' })).toBeVisible()
  await expect(page.getByRole('img', { name: /贵州茅台收盘走势/ })).toBeVisible()
  const hasOverflow = await page.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth
  )
  expect(hasOverflow).toBe(false)
})

test('loads all three real quotes and persists recent queries until cleared', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => { errors.push(error.message) })
  await openOverview(page)
  const samples = [
    { code: '600519', name: '贵州茅台', symbol: 'SSE:600519' },
    { code: '000001', name: '平安银行', symbol: 'SZSE:000001' },
    { code: '300750', name: '宁德时代', symbol: 'SZSE:300750' },
  ]
  const history = page.getByRole('region', { name: '查询历史' })

  for (const sample of samples) {
    const response = page.waitForResponse((candidate) => isQuoteRequest(candidate.url(), sample.code))
    await sampleCard(page, sample.code).click()
    expect((await response).status()).toBe(200)
    await expect(page.getByLabel('股票代码')).toHaveValue(sample.code)
    await expect(page.getByRole('heading', { name: sample.name })).toBeVisible()
    await expect(page.getByRole('img', { name: new RegExp(sample.name + '收盘走势') })).toBeVisible()
    await expect(history.getByRole('button', { name: '重新查询 ' + sample.symbol })).toBeVisible()
  }

  await page.reload()
  await expect(history.getByRole('listitem')).toHaveCount(3)
  const repeated = page.waitForResponse((candidate) => isQuoteRequest(candidate.url(), samples[0].symbol))
  await history.getByRole('button', { name: '重新查询 SSE:600519' }).click()
  expect((await repeated).status()).toBe(200)
  await expect(history.getByRole('listitem').first()).toContainText('600519')
  await expect(history.getByRole('listitem')).toHaveCount(3)
  await history.getByRole('button', { name: '清空历史' }).click()
  await expect(history.getByText('暂无记录')).toBeVisible()
  await page.reload()
  await expect(history.getByRole('listitem')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('shows date and close at the crosshair and supports keyboard navigation', async ({ page }) => {
  await openOverview(page)
  await sampleCard(page, '600519').click()
  const canvas = page.getByRole('img', { name: /贵州茅台收盘走势/ })
  await expect(canvas).toBeVisible()
  const size = (await canvas.boundingBox())!
  await canvas.hover({ position: { x: size.width / 2, y: size.height / 2 } })
  const tooltip = page.getByRole('tooltip')
  await expect(tooltip).toContainText(/2025-\d{2}-\d{2}/)
  await expect(page.locator('.crosshair-x')).toBeVisible()
  await expect(page.locator('.crosshair-y')).toBeVisible()

  const plot = page.getByRole('group', { name: '走势读数' })
  await plot.press('End')
  await expect(tooltip).toContainText('2025-04-11')
  await expect(tooltip).toContainText('1,480.00 元')
  await plot.press('ArrowLeft')
  await expect(tooltip).toContainText('2025-04-10')
  await expect(tooltip).toContainText('1,467.50 元')
  await plot.press('Escape')
  await expect(tooltip).toHaveCount(0)
})

test('renders optional and missing fields, a single point, and empty responses', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => { errors.push(error.message) })
  await page.route((url) => isQuoteRequest(url.href, '600519'), (route) => route.fulfill({
    json: { code: '600519', quote: { turnoverRate: 1.25, volumeShares: 0 }, history: null, asOf: 'invalid-date' },
  }))
  await page.route((url) => isQuoteRequest(url.href, '000001'), (route) => route.fulfill({
    json: { code: '000001', history: [{ date: '2025-04-11', close: 11.27 }] },
  }))
  await page.route((url) => isQuoteRequest(url.href, '300750'), (route) => route.fulfill({ status: 204 }))
  await openOverview(page)
  await sampleCard(page, '600519').click()
  const card = page.getByRole('region', { name: '600519', exact: true })
  await expect(card.locator('.quote-price')).toHaveText('—')
  await expect(card.getByText('换手率')).toBeVisible()
  await expect(card.getByText('1.25%', { exact: true })).toBeVisible()
  await expect(card.getByText('0股', { exact: true })).toBeVisible()
  await expect(card.locator('time')).toHaveCount(0)
  await expect(page.getByText('暂无走势数据')).toBeVisible()
  await page.getByRole('button', { name: '查看详情' }).click()
  const points = page.getByRole('region', { name: '关键点位' })
  await expect(points.locator('dl strong')).toHaveText(['—', '—', '—'])
  await expect(page.getByText('暂无走势数据')).toBeVisible()
  await page.getByRole('button', { name: '返回总览' }).click()

  await sampleCard(page, '000001').click()
  const plot = page.getByRole('group', { name: '走势读数' })
  await plot.press('End')
  await expect(page.getByRole('tooltip')).toContainText('11.27')

  await sampleCard(page, '300750').click()
  await expect(page.getByRole('heading', { name: '未找到股票' })).toBeVisible()
  expect(errors).toEqual([])
})

test('shows backend sample prices and switches between overview and local details', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => { pageErrors.push(error.message) })
  await openOverview(page)
  await expect(sampleCard(page, '600519')).toContainText('1,480.00')
  await expect(sampleCard(page, '000001')).toContainText('-0.79%')
  await expect(sampleCard(page, '300750')).toContainText('0.00%')
  await expect(page.getByRole('region', { name: '查询历史' }).getByText('暂无记录')).toBeVisible()
  const notes = page.getByRole('region', { name: '数据说明' })
  await expect(notes).toContainText('MOCK')
  await expect(notes).toContainText('2025/04/11 15:00')
  await expect(notes.getByRole('link', { name: '接口文档' })).toHaveAttribute('href', /\/docs$/)

  const requests: string[] = []
  page.on('request', (request) => { if (isQuoteRequest(request.url())) requests.push(request.url()) })
  const response = page.waitForResponse((candidate) => isQuoteRequest(candidate.url(), '600519'))
  await sampleCard(page, '600519').click()
  expect((await response).status()).toBe(200)
  const detailButton = page.getByRole('button', { name: '查看详情' })
  await expect(detailButton).toBeVisible()
  const overviewCanvas = page.getByRole('img', { name: /贵州茅台收盘走势/ })
  const overviewWidth = (await overviewCanvas.boundingBox())!.width
  const overviewUrl = page.url()

  await detailButton.click()
  await expect(page.getByRole('heading', { name: '贵州茅台详情' })).toBeFocused()
  expect(page.url()).toBe(overviewUrl)
  const stock = page.getByRole('region', { name: '贵州茅台', exact: true })
  for (const label of ['换手率', '市盈率', '市值']) {
    await expect(stock.locator('dl.metrics > div').filter({ hasText: label })).toHaveText(label + '—')
  }
  const points = page.getByRole('region', { name: '关键点位' })
  await expect(points.locator('dl > div').filter({ hasText: '区间最高收盘' })).toContainText('1,492.00 元')
  await expect(points.locator('dl > div').filter({ hasText: '区间最低收盘' })).toContainText('1,412.00 元')
  await expect(points.locator('dl > div').filter({ hasText: '最近收盘' })).toContainText('1,480.00 元')
  const detailWidth = (await overviewCanvas.boundingBox())!.width
  expect(detailWidth).toBeGreaterThan(overviewWidth)

  await page.setViewportSize({ width: 360, height: 800 })
  await expect(points).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)
  await page.getByRole('button', { name: '返回总览' }).click()
  await expect(detailButton).toBeFocused()
  await expect(page.getByLabel('股票代码')).toHaveValue('600519')
  await expect(page.getByRole('heading', { name: '贵州茅台', exact: true })).toBeVisible()
  expect(requests).toHaveLength(1)
  expect(pageErrors).toEqual([])
})
