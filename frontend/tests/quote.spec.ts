import { expect, test } from '@playwright/test'

function isQuoteRequest(url: string, symbol?: string) {
  const target = new URL(url)
  return target.pathname === '/api/v1/quote'
    && (symbol === undefined || target.searchParams.get('symbol') === symbol)
}

test('renders the real API response after a keyboard submission', async ({ page }) => {
  const errors: string[] = []
  const requests: string[] = []
  page.on('pageerror', (error) => { errors.push(error.message) })
  page.on('request', (request) => {
    if (isQuoteRequest(request.url())) requests.push(request.url())
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '等待查询' })).toBeVisible()
  expect(requests).toHaveLength(0)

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
  await expect(page.getByText('1,480.00', { exact: false }).first()).toBeVisible()
  await expect(page.getByText('+0.85%', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: /贵州茅台收盘走势/ })).toBeVisible()
  expect(requests).toHaveLength(1)
  expect(errors).toEqual([])
})

test('handles invalid input, unknown symbols and normalized input', async ({ page }) => {
  await page.goto('/')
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
  await page.goto('/')
  await page.route((url) => isQuoteRequest(url.href, '600519'), (route) => route.abort(), { times: 1 })
  await page.getByRole('button', { name: /贵州茅台/ }).click()
  await expect(page.getByRole('heading', { name: '行情暂不可用' })).toBeVisible()
  await page.getByLabel('股票代码').fill('300750')

  const response = page.waitForResponse((candidate) => isQuoteRequest(candidate.url(), '600519'))
  await page.getByRole('button', { name: '重试' }).click()
  expect((await response).status()).toBe(200)
  await expect(page.getByRole('heading', { name: '贵州茅台' })).toBeVisible()
})

test('ignores duplicate requests and retains the most recent symbol', async ({ page }) => {
  await page.goto('/')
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
    await page.getByRole('button', { name: /贵州茅台/ }).click()
    await expect(page.getByRole('heading', { name: '正在查询' })).toBeVisible()
    await page.getByRole('button', { name: '查询', exact: true }).click()
    await page.getByRole('button', { name: /宁德时代/ }).click()
    await expect(page.getByRole('heading', { name: '宁德时代' })).toBeVisible()
    expect(requested).toHaveLength(1)
  } finally {
    release()
  }
  await expect(page.getByRole('heading', { name: '宁德时代' })).toBeVisible()
})

test('shows the summary and chart without horizontal overflow at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: /贵州茅台/ }).click()
  await expect(page.getByRole('heading', { name: '贵州茅台' })).toBeVisible()
  await expect(page.getByRole('img', { name: /贵州茅台收盘走势/ })).toBeVisible()
  const hasOverflow = await page.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth
  )
  expect(hasOverflow).toBe(false)
})
