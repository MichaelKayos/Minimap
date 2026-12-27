import { test, expect } from '@playwright/test'

// Ab beforeinput im Browser bis zum ersten Bild nach einem Frame mit dem neuen Text.
// Keine Zeitmessung über den Playwright-Transport.
for (const name of ['Pegelbuch.md', '1000-Zeilen.md']) {
  test('Eingabe bis Vorschau für ' + name, async ({ page, browser }) => {
    test.slow()
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/')
    await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
    await page.getByRole('treeitem', { name, exact: true }).click()
    const file = page.locator('.file-preview')
    await file.locator('[data-mode=split]').click()
    const source = file.locator('.cm-content')
    const heading = file.locator('.split-reader article :is(h1,h2)').first()
    await expect(heading).toBeVisible()
    await source.click()
    await source.press('ControlOrMeta+Home')
    await source.press('End')
    const samples = []
    for (let run = 1; run <= 6; run++) {
      const marker = ' LAUF' + run
      await source.evaluate((element, token) => {
        const doc = element.ownerDocument
        const win = doc.defaultView
        element.removeAttribute('data-latency')
        element.addEventListener(
          'beforeinput',
          () => {
            const start = win.performance.now()
            function frame() {
              if (doc.querySelector('.split-reader article :is(h1,h2)')?.textContent?.includes(token)) {
                win.requestAnimationFrame(() =>
                  element.setAttribute('data-latency', String(Math.round(win.performance.now() - start)))
                )
              } else if (element.isConnected) win.requestAnimationFrame(frame)
            }
            win.requestAnimationFrame(frame)
          },
          { once: true }
        )
      }, marker)
      await page.keyboard.insertText(marker)
      await expect(heading).toContainText(marker)
      await expect(source).toHaveAttribute('data-latency', /^\d+$/)
      samples.push(Number(await source.getAttribute('data-latency')))
    }
    console.log('Vorschau (ms)', browser.version(), name, JSON.stringify(samples))
  })
}
