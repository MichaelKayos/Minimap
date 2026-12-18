import { expect, test } from '@playwright/test'

test('Mermaid bleibt offline, zeigt eine breite Zeichnung im Vollbild und exportiert beide Formen', async ({
  page
}, info) => {
  test.slow()
  const external = []
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, (route) => {
    external.push(route.request().url())
    return route.abort()
  })
  await page.goto('/')
  const file = (name) => page.getByRole('treeitem', { name, exact: true })
  await file('docs').click()
  await file('Diagramme.md').click()
  const block = page.locator('figure.diagram')
  await expect(block.locator('select')).toBeVisible()
  await block.locator('select').selectOption('paper')
  await expect(block.locator('svg')).toHaveCSS('background-color', 'rgb(246, 239, 223)')
  await expect(block.locator('svg a, svg image, svg foreignObject')).toHaveCount(0)
  await block.locator('.diagram-source').click()
  await expect(block.locator('pre')).toContainText('flowchart LR')
  await block.locator('.diagram-copy').click()
  await expect(block.getByRole('status')).toContainText('Quelle kopiert')
  await block.locator('.diagram-source').click()
  await block.locator('.diagram-full').click()
  const viewer = page.locator('dialog.image-viewer')
  await expect(viewer).toBeVisible()
  await viewer.locator('.original').click()
  const stage = viewer.locator('.image-stage')
  expect(await stage.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  await viewer.locator('.fit').click()
  await page.screenshot({ path: info.outputPath('diagramm.png') })
  await page.keyboard.press('Escape')
  await expect(block.locator('.diagram-full')).toBeFocused()
  for (const format of ['svg', 'png']) {
    await block.locator('.diagram-' + format).click()
    const dialog = page.locator('dialog.diagram-export')
    await dialog.locator('input').fill('Fluss')
    await dialog.locator('button.primary').click()
    await expect(block.getByRole('status')).toContainText('Fluss.' + format)
  }
  await file('Fehler.md').click()
  await expect(page.locator('.diagram-error')).toContainText('Zeile 2')
  expect(external).toEqual([])
})
