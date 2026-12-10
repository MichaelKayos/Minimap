import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  expect,
  expectOnlyWindows,
  find,
  inPage,
  innerText,
  page,
  pause,
  settleBlockedNavigation,
  test,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, explorerRow, preview, coloredCode, copyWholePreview, closeOtherFields } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test('nummeriert die Zeilen in Code und Text, aber nicht in gerendertem Markdown', async () => {
    const plain = join(project, 'zeilen.txt')
    const code = join(project, 'lang.ts')
    const markdown = join(project, 'block.md')
    const longLine = `export const lang = "${'x'.repeat(400)}"`
    await writeFile(plain, 'eins\n\ndrei\n')
    await writeFile(markdown, '# Block\n\n```ts\nconst a = 1\nconst b = 2\n```\n')
    await writeFile(
      code,
      ['// Kopf', longLine, ...Array.from({ length: 10 }, (_, i) => `const z${i} = ${i}`)].join('\n')
    )
    const gutter = () => find('.gutter', preview())
    try {
      await openProject()

      await explorerRow('zeilen.txt').click()
      await expect(gutter()).toHaveText('1\n2\n3', innerText)
      await expect(find('.code', preview())).toHaveText('eins\n\ndrei', innerText)
      expect((await copyWholePreview()).trim()).toBe('eins\n\ndrei')

      await explorerRow('lang.ts').click()
      await closeOtherFields()
      await expect(coloredCode()).toBeVisible()
      await expect(gutter()).toHaveText(Array.from({ length: 12 }, (_, i) => i + 1).join('\n'), innerText)
      // Die letzte Nummer steht auf der Höhe der letzten Zeile.
      expect(
        await inPage(() => {
          const gutterText = document.querySelector('.gutter').firstChild
          const range = document.createRange()
          range.setStart(gutterText, gutterText.length - 2)
          range.setEnd(gutterText, gutterText.length)
          const lines = document.querySelectorAll('.code .line')
          const code = document.createTreeWalker(lines[11], NodeFilter.SHOW_TEXT).nextNode()
          const codeRange = document.createRange()
          codeRange.setStart(code, 0)
          codeRange.setEnd(code, 1)
          return Math.abs(range.getBoundingClientRect().top - codeRange.getBoundingClientRect().top)
        })
      ).toBeLessThan(1)
      const copied = await copyWholePreview()
      expect(copied).not.toMatch(/^\s*\d/m)
      expect(copied).toContain(longLine)
      // Waagerecht gescrollt, bleibt die Spalte am linken Rand.
      const leftBefore = (await gutter().boundingBox()).x
      await inPage(() => {
        document.querySelector('[aria-label="Inhalt der Datei"]').scrollLeft = 300
      })
      expect(await inPage(() => document.querySelector('[aria-label="Inhalt der Datei"]').scrollLeft)).toBeGreaterThan(
        0
      )
      expect((await gutter().boundingBox()).x).toBe(leftBefore)

      await explorerRow('block.md').click()
      await closeOtherFields()
      await expect(find('article pre span[style*="color"]', preview())).toBeVisible()
      await expect(gutter()).not.toBeAttached()
      // Auch Code-Blöcke im gerenderten Markdown bleiben ohne Nummern.
      expect(
        await inPage(
          () =>
            getComputedStyle(document.querySelector('[aria-label="Inhalt der Datei"] article .line'), '::before')
              .content
        )
      ).toBe('none')
      // Der Text füllt die Breite der Vorschau bis auf den Innenrand, ohne Lesebreite.
      expect(
        await inPage(() => {
          const body = document.querySelector('[aria-label="Inhalt der Datei"]')
          const article = body.querySelector('article')
          return {
            fits: article.getBoundingClientRect().width >= body.clientWidth - 2,
            max: getComputedStyle(article).maxWidth
          }
        })
      ).toEqual({ fits: true, max: 'none' })

      await explorerRow('README.md').click()
      await closeOtherFields()
      await expect(find('article h1', preview())).toHaveText('Nordlicht', innerText)
      await expect(gutter()).not.toBeAttached()
      await find('button=Quelltext').click()
      await expect(gutter()).toHaveText('1\n2\n3', innerText)
    } finally {
      await Promise.all([plain, code, markdown].map((file) => rm(file, { force: true })))
    }
  })

  test('führt aus Markdown und SVG nichts aus und bleibt in der App', async () => {
    const markdown = join(project, 'Fremd.md')
    const svg = join(project, 'fremd.svg')
    const script = 'window.top.fremd = true'
    await writeFile(
      markdown,
      [
        `<script>${script}</script>`,
        `<img src="x" onerror="${script}">`,
        '![Bild aus dem Netz](https://example.invalid/pixel.png)',
        '[Netzlink](https://example.invalid/seite)',
        '[Dateilink](README.md)'
      ].join('\n\n')
    )
    await writeFile(
      svg,
      `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30" onload="${script}"><script>${script}</script><image href="https://example.invalid/pixel.png"/><rect width="40" height="30" fill="red"/></svg>`
    )
    const external = await host.mockShell('openUrl')
    try {
      await external.resolveWith(undefined)
      const windowHandle = await openProject()
      const address = page().url()

      await explorerRow('Fremd.md').click()
      await expect(find('article', preview())).toContainText('<script>', innerText)
      await expect(find('article img', preview())).not.toBeAttached()
      await find('a=Dateilink', preview()).click()
      await find('a=Netzlink', preview()).click()
      await waitUntil(async () => (await external.calls()).length > 0, {
        timeoutMsg: 'Der Netzlink ging nicht an den Browser.'
      })
      expect(await external.calls()).toEqual([['https://example.invalid/seite']])

      // Auch ein Versuch der Seite selbst führt nicht weg.
      await inPage(() => {
        window.location.href = 'woanders.html'
      })
      // Dass nichts geschieht, lässt sich nur abwarten.
      await pause(500)
      expect(page().url()).toBe(address)
      await settleBlockedNavigation()
      // Das Fenster bleibt dabei verbunden: Die Vorschau lädt weiter neu.
      await writeFile(markdown, 'Danach noch verbunden')
      await expect(find('article', preview())).toHaveText('Danach noch verbunden', innerText)

      // Ein Selektor, der auf `.svg` endet, gälte als Bilddatei.
      await find('[role="treeitem"][title="fremd.svg"]').click()
      await closeOtherFields()
      const image = find('img', preview())
      await expect(image).toBeVisible()
      await waitUntil(async () => (await image.evaluate((node) => node.naturalWidth)) === 40)
      // `?? null`: wdio lieferte für undefined null, Playwright liefert undefined.
      expect(await inPage(() => window.fremd ?? null)).toBe(null)
      expect(
        await inPage(
          () => performance.getEntriesByType('resource').filter((entry) => entry.name.startsWith('http')).length
        )
      ).toBe(0)
      expectOnlyWindows(windowHandle)
    } finally {
      await external.restore()
      await Promise.all([rm(markdown, { force: true }), rm(svg, { force: true })])
    }
  })
})
