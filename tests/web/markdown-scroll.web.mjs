import { expect, test } from '@playwright/test'

async function nextLayout(page) {
  await page.evaluate(
    () => new Promise((done) => globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(done)))
  )
}

test('Editor und Reader folgen dem aktiven Absatz, auch nach einem späten Bild', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1550, height: 940 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: '1000-Zeilen.md', exact: true }).click()
  const file = page.locator('.file-preview')
  await file.locator('[data-mode=split]').click()
  const editor = file.locator('.cm-scroller')
  const reader = file.locator('.split-reader')
  const active = reader.locator('[data-current-block]')
  await expect(reader.locator('article h2')).toHaveCount(100)
  await expect(active).toHaveCount(1)
  await editor.evaluate((element) => {
    element.scrollTop = element.scrollHeight * 0.35
  })
  await expect.poll(() => reader.evaluate((element) => element.scrollTop)).toBeGreaterThan(200)
  await expect(active).toBeInViewport()
  const fromEditor = await editor.evaluate((element) => element.scrollTop)
  await reader.evaluate((element) => {
    element.scrollTop = element.scrollHeight * 0.7
  })
  await expect.poll(() => editor.evaluate((element) => element.scrollTop)).toBeGreaterThan(fromEditor + 300)
  const before = await reader.evaluate((element) => element.scrollTop)
  const id = await active.getAttribute('data-source-block')
  if (!id) throw new Error('Aktiver Absatz fehlt')
  // CodeMirror misst die neu sichtbaren Zeilen erst nach dem Sprung.
  await nextLayout(page)
  const sourcePosition = await editor.evaluate((element) => element.scrollTop)
  // Ein Bild erhält erst nach der ersten Darstellung seine Höhe. Keine Netzanforderung.
  await reader.evaluate((element) => {
    const image = globalThis.document.createElement('img')
    image.alt = ''
    image.style.display = 'block'
    image.style.height = '300px'
    element.querySelector('article')?.prepend(image)
  })
  await expect.poll(() => reader.evaluate((element) => element.scrollTop)).toBeGreaterThan(before + 250)
  await expect(active).toHaveAttribute('data-source-block', id)
  await expect.poll(() => editor.evaluate((element) => element.scrollTop)).toBeCloseTo(sourcePosition, -1)
  const sync = file.locator('[name=scroll-sync]')
  await sync.uncheck()
  const still = await reader.evaluate((element) => element.scrollTop)
  await editor.evaluate((element) => {
    element.scrollTop = 0
  })
  await expect(active).toHaveCount(0)
  await nextLayout(page)
  expect(await reader.evaluate((element) => element.scrollTop)).toBe(still)
  await sync.check()
  await expect.poll(() => reader.evaluate((element) => element.scrollTop)).toBe(0)
})
