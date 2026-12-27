/**
 * Rendert eine Karte hell (1120 breit) und dunkel (700 breit) und legt `<seite>-light.png` und `<seite>-dark.png`
 * daneben. Meldet je Ansicht `ok` oder, dass die Seite selbst seitlich überläuft (Exit 1).
 *
 * Aufruf aus dem Repo: node shot.mjs <seite.html>
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

if (!process.argv[2]) throw new Error('Aufruf: node shot.mjs <seite.html>')
const file = path.resolve(process.argv[2])
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
try {
  await Promise.all(
    [['light', 1120], ['dark', 700]].map(async ([colorScheme, width]) => {
      const tab = await browser.newPage({ viewport: { width, height: 900 }, colorScheme })
      await tab.goto(pathToFileURL(file).href)
      const image = file.replace(/\.html$/, '') + `-${colorScheme}.png`
      await tab.screenshot({ path: image, fullPage: true })
      const actual = await tab.evaluate(() => globalThis.document.documentElement.scrollWidth)
      if (actual > width) process.exitCode = 1
      console.log(actual > width ? `läuft über (${actual} statt ${width})` : 'ok', image)
    })
  )
} finally {
  await browser.close()
}
