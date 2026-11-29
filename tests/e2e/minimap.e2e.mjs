import { $, $$, browser, expect } from '@wdio/globals'
import { Key } from 'webdriverio'
import { rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { lastReply, liveFilename, projectName, sessionTitles } from './fixtures.mjs'

const project = join(process.env.MINIMAP_E2E_ROOT, projectName)
const projectCard = () => $(`button*=${projectName}`)
const explorerRow = (name) => $(`[role="treeitem"]*=${name}`)
const sessionHeading = (title) => $(`h2=${title}`)
const backToGrid = () => $('button=◀ Raster')

async function capture(name) {
  const directory = process.env.MINIMAP_E2E_SCREENSHOTS
  if (!directory) return
  await browser.sendCommand('Emulation.setDeviceMetricsOverride', {
    width: 1200,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false
  })
  try {
    await browser.execute(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    })
    await browser.saveScreenshot(join(directory, `${name}.png`))
  } finally {
    await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
  }
}

describe('Minimap mit dem Beispielprojekt Nordlicht', () => {
  let startWindow

  before(async () => {
    await expect($('h1=Minimap')).toBeDisplayed()
    startWindow = await browser.getWindowHandle()
  })

  afterEach(async () => {
    for (const handle of await browser.getWindowHandles()) {
      if (handle === startWindow) continue
      await browser.switchToWindow(handle)
      await browser.closeWindow()
    }
    await browser.switchToWindow(startWindow)
  })

  after(async () => {
    // ChromeDriver wartet auf das Ende von Electron. Der Node-Inspector muss
    // vorher getrennt sein, sonst kann Electron beim Beenden auf ihn warten.
    const inspectorUrl = await browser.electron.execute(() => process.getBuiltinModule('node:inspector').url())
    if (!inspectorUrl) return
    try {
      await browser.electron.execute(() => {
        setImmediate(() => process.getBuiltinModule('node:inspector').close())
      })
    } catch (error) {
      // Das Schließen kann dem letzten CDP-Antwortpaket zuvorkommen.
      if (error.message !== 'WebSocket connection has been closed') throw error
    }
    const endpoint = new URL('/json/list', inspectorUrl.replace(/^ws:/, 'http:'))
    await browser.waitUntil(async () => {
      try {
        await (await fetch(endpoint, { signal: AbortSignal.timeout(1000) })).body?.cancel()
        return false
      } catch (error) {
        if (error.cause?.code !== 'ECONNREFUSED') throw error
        return true
      }
    }, { timeoutMsg: 'Der Electron-Main-Inspector hat sich nicht beendet.' })
  })

  async function switchToProjectWindow() {
    await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2, {
      timeoutMsg: 'Das Umgebungsfenster wurde nicht geöffnet.'
    })
    const projectWindow = (await browser.getWindowHandles()).find((handle) => handle !== startWindow)
    await browser.switchToWindow(projectWindow)
    await expect($('[aria-label="Sessions je Status"]')).toBeDisplayed()
    return projectWindow
  }

  async function openProject() {
    await projectCard().click()
    return switchToProjectWindow()
  }

  it('öffnet die Umgebung einmal und zeigt Sessions nach Status', async () => {
    await expect(projectCard()).toHaveText(expect.stringContaining('3 Sessions'))
    if (process.env.MINIMAP_E2E_SCREENSHOTS) {
      // Der temporäre Pfad kann den lokalen Benutzernamen enthalten.
      await browser.execute((name) => {
        const paths = Array.from(document.querySelectorAll('.card .path'))
        const path = paths.find((el) => el.textContent.endsWith(name))
        if (!path) throw new Error('Pfad der Beispielumgebung fehlt.')
        path.textContent = `/Projekte/${name}`
      }, projectName)
      await capture('startseite')
    }

    const projectWindow = await openProject()
    const counts = $('[aria-label="Sessions je Status"]')
    await expect(counts).toHaveText(expect.stringContaining('1 braucht dich'))
    await expect(counts).toHaveText(expect.stringContaining('1 läuft'))
    await expect(counts).toHaveText(expect.stringContaining('1 beendet'))
    await expect(sessionHeading(sessionTitles.finished)).toBeDisplayed()
    const titles = await $$('main h2').map((heading) => heading.getText())
    expect(titles).toEqual([sessionTitles.review, sessionTitles.active, sessionTitles.finished])
    await expect(explorerRow('README.md')).toBeDisplayed()
    await capture('session-raster')

    await browser.switchToWindow(startWindow)
    // Die echte IPC-Verarbeitung läuft weiter. Nur der native Finder-Dialog liefert einen Testordner.
    const dialog = await browser.electron.mock('dialog', 'showOpenDialog')
    try {
      await dialog.mockResolvedValue({ canceled: false, filePaths: [project] })
      await $('button*=Ordner öffnen').click()
      await browser.waitUntil(async () => (await dialog.calls).length === 1)
      await browser.waitUntil(async () => browser.electron.execute((electron, title) =>
        electron.BrowserWindow.getFocusedWindow()?.getTitle() === title, projectName
      ), { timeoutMsg: 'Das bestehende Umgebungsfenster wurde nicht in den Vordergrund geholt.' })
      expect((await browser.getWindowHandles()).sort()).toEqual([startWindow, projectWindow].sort())
    } finally {
      await dialog.mockRestore()
    }
  })

  it('zeigt das Transkript und führt archivierte Sessions im Archiv', async () => {
    await openProject()
    await sessionHeading(sessionTitles.finished).click()
    const history = $('[aria-label="Verlauf"]')
    await expect(history).toHaveText(expect.stringContaining(lastReply))
    await expect($(`h1=${sessionTitles.finished}`)).toBeDisplayed()
    await capture('leseansicht')

    await backToGrid().click()
    await $('button=Archiv').click()
    await expect($('h1=Archiv')).toBeDisplayed()
    await expect($(`li=${sessionTitles.archived}`)).toBeDisplayed()
    await backToGrid().click()
    await expect(sessionHeading(sessionTitles.finished)).toBeDisplayed()
  })

  it('aktualisiert den Explorer und öffnet den Dialog für eine neue Session', async () => {
    await openProject()
    await explorerRow('docs').click()
    await expect(explorerRow('Konzept.md')).toBeDisplayed()

    const file = join(project, 'docs', liveFilename)
    try {
      await writeFile(file, '# Eine neue Datei im Beispielprojekt\n')
      await expect(explorerRow(liveFilename)).toBeDisplayed()
    } finally {
      await rm(file, { force: true })
    }
    await expect(explorerRow(liveFilename)).not.toBeDisplayed()
    await $('button[aria-label="Alle zuklappen"]').click()
    await expect(explorerRow('Konzept.md')).not.toBeDisplayed()

    await browser.action('key').down(Key.Alt).perform(true)
    try {
      await $('button*=Neue Session').click()
    } finally {
      await browser.action('key').up(Key.Alt).perform()
    }
    const form = $('dialog[open]')
    await expect(form.$('h1')).toHaveText('Neue Session')
    await expect(form.$('button*=Starten')).toBeEnabled()
    await capture('neue-session')
    await browser.keys(Key.Escape)
    await expect(form).not.toBeDisplayed()
  })

  const preview = () => $('[aria-label="Inhalt der Datei"]')
  const coloredCode = () => preview().$('.code span[style*="color"]')

  async function expectGrid() {
    await expect(preview()).not.toBeExisting()
    await expect(sessionHeading(sessionTitles.finished)).toBeDisplayed()
  }

  it('zeigt Markdown und Code in der Vorschau und führt zurück ins Raster', async () => {
    await openProject()
    await explorerRow('README.md').click()
    await expect($('h1=README.md')).toBeDisplayed()
    await expect(preview().$('article h1')).toHaveText('Nordlicht')
    await $('button=Quelltext').click()
    await expect(preview()).toHaveText(expect.stringContaining('# Nordlicht'))
    await expect(coloredCode()).toBeDisplayed()
    await $('button=Gerendert').click()
    await expect(preview().$('article h1')).toHaveText('Nordlicht')
    await browser.keys(Key.Escape)
    await expectGrid()

    await explorerRow('src').click()
    await explorerRow('navigation.ts').click()
    await expect($('header .path')).toHaveText('src/navigation.ts')
    await expect(coloredCode()).toBeDisplayed()
    await expect(preview().$('.code')).toHaveText('export const views = ["Start", "Projekt"]')
    await backToGrid().click()
    await expectGrid()
  })

  it('führt aus Markdown und SVG nichts aus und bleibt in der App', async () => {
    const markdown = join(project, 'Fremd.md')
    const svg = join(project, 'fremd.svg')
    const script = 'window.top.fremd = true'
    await writeFile(markdown, [
      `<script>${script}</script>`,
      `<img src="x" onerror="${script}">`,
      '![Bild aus dem Netz](https://example.invalid/pixel.png)',
      '[Netzlink](https://example.invalid/seite)',
      '[Dateilink](README.md)'
    ].join('\n\n'))
    await writeFile(svg, `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30" onload="${script}"><script>${script}</script><image href="https://example.invalid/pixel.png"/><rect width="40" height="30" fill="red"/></svg>`)
    const external = await browser.electron.mock('shell', 'openExternal')
    try {
      await external.mockResolvedValue()
      const windowHandle = await openProject()
      const address = await browser.getUrl()

      await explorerRow('Fremd.md').click()
      await expect(preview().$('article')).toHaveText(expect.stringContaining('<script>'))
      await expect(preview().$('article img')).not.toBeExisting()
      await preview().$('a=Dateilink').click()
      await preview().$('a=Netzlink').click()
      await browser.waitUntil(async () => {
        await external.update()
        return external.mock.calls.length > 0
      }, { timeoutMsg: 'Der Netzlink ging nicht an den Browser.' })
      expect(external.mock.calls).toEqual([['https://example.invalid/seite']])

      // Auch ein Versuch der Seite selbst führt nicht weg.
      await browser.execute(() => { window.location.href = 'woanders.html' })
      // Dass nichts geschieht, lässt sich nur abwarten.
      await browser.pause(500)
      expect(await browser.getUrl()).toBe(address)
      // Das Fenster bleibt dabei verbunden: Die Vorschau lädt weiter neu.
      await writeFile(markdown, 'Danach noch verbunden')
      await expect(preview().$('article')).toHaveText('Danach noch verbunden')

      // Ein Selektor, der auf `.svg` endet, gälte als Bilddatei.
      await $('[role="treeitem"][title="fremd.svg"]').click()
      const image = preview().$('img')
      await expect(image).toBeDisplayed()
      await browser.waitUntil(async () => (await image.getProperty('naturalWidth')) === 40)
      expect(await browser.execute(() => window.fremd)).toBe(null)
      expect(await browser.execute(() => performance.getEntriesByType('resource')
        .filter((entry) => entry.name.startsWith('http')).length)).toBe(0)
      expect((await browser.getWindowHandles()).sort()).toEqual([startWindow, windowHandle].sort())
    } finally {
      await external.mockRestore()
      await Promise.all([rm(markdown, { force: true }), rm(svg, { force: true })])
    }
  })

  it('lädt die Vorschau neu und öffnet anderes im Standardprogramm', async () => {
    const note = join(project, 'Notiz.txt')
    const binary = join(project, 'daten.pdf')
    const large = join(project, 'gross.log')
    const outside = join(project, 'draussen.txt')
    await writeFile(note, 'erste Fassung')
    await writeFile(binary, '%PDF-1.7')
    await writeFile(large, 'Zeile aus dem Protokoll\n'.repeat(60_000))
    await symlink(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), outside)
    // Es startet kein Programm.
    const openPath = await browser.electron.mock('shell', 'openPath')
    try {
      await openPath.mockResolvedValue('')
      await openProject()
      await explorerRow('Notiz.txt').click()
      await expect(preview()).toHaveText('erste Fassung')
      await writeFile(note, 'zweite Fassung')
      await expect(preview()).toHaveText('zweite Fassung')
      await rm(note)
      await expect(preview()).toHaveText(expect.stringContaining('gibt es nicht'))

      await explorerRow('daten.pdf').click()
      await expect(preview()).toHaveText(expect.stringContaining('Keine Vorschau'))
      await $('button=Im Standardprogramm öffnen').click()
      await browser.waitUntil(async () => {
        await openPath.update()
        return openPath.mock.calls.length === 1
      })
      expect(openPath.mock.calls).toEqual([[binary]])

      await explorerRow('gross.log').click()
      await expect($('p*=nur der Anfang')).toBeDisplayed()
      await expect($('button=Im Standardprogramm öffnen')).toBeDisplayed()

      await explorerRow('draussen.txt').click()
      await expect(preview()).toHaveText(expect.stringContaining('außerhalb der Umgebung'))
      await expect($('button=Im Standardprogramm öffnen')).not.toBeExisting()
      await browser.keys(Key.Escape)
      await expectGrid()
    } finally {
      await openPath.mockRestore()
      await Promise.all([note, binary, large, outside].map((file) => rm(file, { force: true })))
    }
  })
})
