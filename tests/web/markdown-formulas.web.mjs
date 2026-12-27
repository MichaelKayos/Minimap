import { expect, test } from '@playwright/test'

test('KaTeX kommt erst bei einer Formel, bleibt lokal und lässt breite Gleichungen einzeln rollen', async ({
  page
}, info) => {
  test.slow()
  const external = []
  const resources = []
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, (route) => {
    external.push(route.request().url())
    return route.abort()
  })
  page.on('request', (request) => {
    if (/katex/i.test(request.url())) resources.push(request.url())
  })
  await page.goto('/')
  const file = (name) => page.getByRole('treeitem', { name, exact: true })
  await file('docs').click()
  await file('Pegelbuch.md').click()
  const article = page.locator('.file-preview article[data-profile="file"]')
  await expect(article.locator('h1')).toHaveText('Pegelbuch')
  expect(resources).toEqual([])
  await file('Formeln.md').click()
  await expect(article.locator('h1')).toHaveText('Formelsatz')
  await expect(article.locator('li .katex')).toHaveCount(2)
  await expect(article.locator('.callout .katex')).toHaveCount(1)
  await expect(article.locator('.math-source')).toHaveText('$\\frac{x}$')
  await expect(article).toContainText('Ein Los kostet $5, zwei kosten $10.')
  await expect(article.locator('pre code')).toContainText('$E=mc^2$')
  await page.addStyleTag({ content: '.file-preview { width:320px }' })
  const formula = article.locator('.katex-display').last()
  await expect(formula).toHaveCSS('overflow-x', 'auto')
  await expect.poll(() => resources.some((url) => /\.woff2/i.test(url))).toBe(true)
  await article.evaluate((element) => element.ownerDocument.fonts.ready.then(() => undefined))
  expect(await formula.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  expect(await article.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  expect(external).toEqual([])
  await page.screenshot({ path: info.outputPath('formelsatz.png') })
})
