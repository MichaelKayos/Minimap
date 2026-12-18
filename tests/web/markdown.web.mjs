// Die echte Dateivorschau im Browser, einschließlich des Workers und der Inhalte aus fixtures/markdown.
import { expect, test } from '@playwright/test'

async function checkWideBlocks(article) {
  for (const selector of ['table', 'pre']) {
    const block = article.locator(selector).last()
    expect(await block.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
    await expect(block).toHaveCSS('overflow-x', 'auto')
  }
}

test('Workspace: Lesefläche in schmalen und breiten Feldern', async ({ page }) => {
  await page.setViewportSize({ width: 1840, height: 900 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'leseprobe.md' }).click()
  const preview = page.locator('.file-preview')
  const article = preview.locator('article[data-profile="file"]')
  await expect(article.locator('h1').first()).toHaveText('Am Fluss')
  await expect(article).toHaveCSS('font-size', '15px')
  // WebKit gibt die berechnete Höhe teils als 22.799999px zurück.
  await expect
    .poll(async () =>
      parseFloat(await article.evaluate((el) => el.ownerDocument.defaultView.getComputedStyle(el).lineHeight))
    )
    .toBeCloseTo(22.8, 3)
  await expect(article).toHaveCSS('padding-top', '24px')
  for (const [level, size] of ['30px', '22.5px', '18.75px', '16.875px'].entries()) {
    const heading = article.locator('h' + (level + 1)).first()
    await expect(heading).toHaveCSS('font-size', size)
    await expect(heading).toHaveCSS('border-bottom-width', '0px')
  }
  for (const width of [320, 1280]) {
    const style = await page.addStyleTag({ content: '.file-preview { width: ' + width + 'px; }' })
    await expect(preview).toHaveCSS('width', width + 'px')
    // Die Gliederung wechselt nach dem ResizeObserver-Aufruf ins Overlay.
    if (width === 320) await expect(preview.locator('aside.document-rail')).toHaveCount(0)
    const body = preview.locator('.body').first()
    await expect
      .poll(() =>
        body.evaluate((element) => ({
          overflow: element.scrollWidth - element.clientWidth,
          unused: element.clientWidth - element.querySelector('article').offsetWidth
        }))
      )
      .toEqual({ overflow: 0, unused: 0 })
    await checkWideBlocks(article)
    await style.evaluate((element) => element.remove())
  }
})

test('Aa lädt alle Leseschriften lokal und lässt die Bedienelemente in der App-Schrift', async ({ page }) => {
  const foreign = []
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, (route) => {
    foreign.push(route.request().url())
    return route.abort()
  })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'leseprobe.md' }).click()
  const article = page.locator('.file-preview article[data-profile="file"]')
  await expect(article.locator('h1').first()).toHaveText('Am Fluss')
  const button = page.getByRole('button', { name: 'Lesedarstellung' })
  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Lesedarstellung' })
  for (const [choice, family] of Object.entries({ sans: 'Inter', serif: 'Source Serif 4', mono: 'JetBrains Mono' })) {
    await dialog.locator('select[name=font]').selectOption(choice)
    await expect(article).toHaveCSS('font-family', new RegExp(family))
    const loaded = await article.evaluate(async (element, face) => {
      const fonts = element.ownerDocument.fonts
      const styles = await Promise.all(['normal', 'italic'].map((style) => fonts.load(style + ' 15px "' + face + '"')))
      return styles.every((list) => list.some((font) => font.status === 'loaded'))
    }, family)
    expect(loaded).toBe(true)
    await expect(dialog).not.toHaveCSS('font-family', new RegExp(family))
  }
  await dialog.getByRole('checkbox', { name: 'Wortzahl und Lesezeit anzeigen' }).check()
  await expect(article.locator('.reading-stats')).toBeVisible()
  await dialog.getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(article.locator('.reading-stats')).toBeHidden()
  await expect(article).toHaveCSS('font-family', /Inter/)
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  expect(foreign).toEqual([])
})
