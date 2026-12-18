import { expect, test } from '@playwright/test'
import { join } from 'node:path'

const folder = '.scratch/dateien/assets/markdown-experience'
const documentFile = (page, name) => page.getByRole('treeitem', { name, exact: true })

async function openDocs(page) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await documentFile(page, 'docs').click()
  return page.locator('.file-preview')
}

async function captureTheme(page, info, theme, width) {
  const name = theme + '-' + width + '.png'
  const path =
    process.env.MARKDOWN_REVIEW === '1' && info.project.name === 'chromium' ? join(folder, name) : info.outputPath(name)
  await page.screenshot({ path, animations: 'disabled' })
  await info.attach(name, { path, contentType: 'image/png' })
}

test('Reader der Galerie in drei Themes und zwei Fenstergrößen', async ({ page }, info) => {
  test.slow()
  const file = await openDocs(page)
  await documentFile(page, 'Pegelbuch.md').click()
  const aa = file.locator('.reader-button')
  const article = file.locator('article[data-profile="file"]')
  await expect(article.locator('h1')).toHaveText('Pegelbuch')
  await expect(article.locator('pre.shiki')).toBeVisible()
  const chart = article.getByRole('img', { name: 'Messverlauf' })
  await expect(chart).toHaveAttribute('data-loaded', 'true')
  await expect(chart).toHaveAttribute('src', /^blob:/)
  for (const width of [1280, 1030]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['minimap', 'paper', 'light']) {
      await aa.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Lesedarstellung' })
      await dialog.locator('select[name="theme"]').selectOption(theme)
      await page.keyboard.press('Escape')
      await expect(aa).toBeFocused()
      await expect(file.locator('.body')).toHaveAttribute('data-reader-theme', theme)
      await expect(file.locator('.preview-bar [role="status"]')).toHaveText('gespeichert')
      await expect(chart).toBeVisible()
      expect(await article.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
      await expect(aa).toHaveCSS('outline-style', 'solid')
      await article.evaluate((el) => el.ownerDocument.fonts.ready.then(() => undefined))
      await captureTheme(page, info, theme, width)
    }
  }
})

test('Schmales Feld bei 200 % und reduzierter Bewegung behält Tastaturzugang, Text und Fehlergrund', async ({
  page
}) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const file = await openDocs(page)
  await documentFile(page, 'Messregeln.md').click()
  await expect(file.locator('article table')).toBeVisible()
  const style = await page.addStyleTag({ content: 'html { zoom: 2 } .file-preview { width: 320px }' })
  await expect(file).toHaveCSS('width', '320px')
  await expect(file.locator('aside.document-rail')).toHaveCount(0)
  for (const selector of ['.preview-bar', '.body', '.reading-position']) {
    const dimensions = await file.locator(selector).evaluate((el) => [el.clientWidth, el.scrollWidth])
    expect(dimensions[1], selector).toBe(dimensions[0])
  }
  const toggle = file.locator('.outline-toggle')
  await toggle.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Gliederung' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(file.locator('.body')).toHaveCSS('scroll-behavior', 'auto')
  const transition = await file
    .locator('.properties > summary')
    .evaluate((node) => node.ownerDocument.defaultView.getComputedStyle(node, '::before').transitionDuration)
  expect(transition).toBe('0s')
  await style.evaluate((el) => el.remove())
  await documentFile(page, 'Fehler.md').click()
  await expect(file.locator('article pre')).toContainText('flowchart')
  await expect(file.locator('.diagram-error')).toContainText('Diagramm nicht darstellbar')
})

// Innerhalb des Browsers vom Klick bis zum zweiten Bild nach dem Ziel, ohne Playwright-Rundreise.
async function measure(trigger, selector) {
  return trigger.evaluate((button, target) => {
    const doc = button.ownerDocument
    const win = doc.defaultView
    return new Promise((resolve) => {
      const start = win.performance.now()
      const frame = () => {
        if (doc.querySelector(target))
          win.requestAnimationFrame(() => resolve(Math.round(win.performance.now() - start)))
        else win.requestAnimationFrame(frame)
      }
      button.click()
      win.requestAnimationFrame(frame)
    })
  }, selector)
}

test('Aufwand für Öffnen und Moduswechsel protokollieren', async ({ page, browser }) => {
  test.slow()
  const file = await openDocs(page)
  const modes = file.locator('.modes button')
  const results = []
  for (let run = 1; run <= 6; run++) {
    const open = await measure(documentFile(page, 'Pegelbuch.md'), '.file-preview article img[data-loaded]')
    const source = await measure(
      file.locator('[data-mode="source"]'),
      '.file-preview .cm-content[contenteditable="true"]'
    )
    const read = await measure(modes.first(), '.file-preview article img[data-loaded]')
    const large = await measure(documentFile(page, '1000-Zeilen.md'), '.file-preview article h2:nth-of-type(100)')
    results.push({ run, open, source, read, large })
  }
  console.log('Reader (ms)', browser.version(), JSON.stringify(results))
  await expect(file.locator('article h2')).toHaveCount(100)
})

test('Bilder öffnen, zoomen, verschieben, kopieren und per Tastatur wechseln', async ({ page }, info) => {
  test.slow()
  const file = await openDocs(page)
  await documentFile(page, 'Bildfolge.md').click()
  const first = file.getByRole('button', { name: 'Bild vergrößern · Pegel 1' })
  await expect(first).toBeVisible()
  await first.focus()
  await page.keyboard.press('Enter')
  const viewer = page.getByRole('dialog', { name: 'Pegel 1' })
  await expect(viewer).toBeVisible()
  await expect(viewer.locator('figcaption')).toHaveText('Wasserstand am Steg')
  await viewer.locator('.original').click()
  await expect(viewer.locator('img')).toHaveCSS('width', '960px')
  await viewer.locator('.zoom-in').click()
  await viewer.locator('.zoom-in').click()
  await expect(viewer.locator('img')).toHaveCSS('width', '1500px')
  const stage = viewer.locator('.image-stage')
  const box = await stage.boundingBox()
  if (!box) throw new Error('Bildfläche fehlt')
  const left = await stage.evaluate((el) => el.scrollLeft)
  await page.mouse.move(box.x + 400, box.y + 100)
  await page.mouse.down()
  await page.mouse.move(box.x + 300, box.y + 100, { steps: 5 })
  await page.mouse.up()
  await expect.poll(() => stage.evaluate((el) => el.scrollLeft)).toBeGreaterThan(left)
  await viewer.locator('.fit').click()
  await viewer.locator('.copy-image').click()
  await expect(viewer.getByText('Bild kopiert', { exact: true })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  const next = page.getByRole('dialog', { name: 'Pegel 2' })
  await expect(next.locator('figcaption')).toHaveText('Wasserstand am Ufer')
  await page.screenshot({ path: info.outputPath('bildbetrachter.png') })
  await page.keyboard.press('Escape')
  await expect(first).toBeFocused()
  await first.click()
  await viewer.locator('.show-file').click()
  await expect(viewer).toBeHidden()
  await expect(documentFile(page, 'chart.svg')).toBeVisible()
})
