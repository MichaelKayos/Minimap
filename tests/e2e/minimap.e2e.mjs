import { $, $$, browser, expect } from '@wdio/globals'
import { Key } from 'webdriverio'
import { rm, writeFile } from 'node:fs/promises'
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

  it('zeigt einen konkreten Befehl für die fehlende Workspace-Bestätigung', async () => {
    await openProject()
    await $('button*=Neue Session').click()
    await expect($('h2=Ordner in Claude Code bestätigen')).toBeDisplayed()

    const command = process.platform === 'win32'
      ? `Set-Location -LiteralPath '${project.replaceAll("'", "''")}'; if ($?) { claude }`
      : `cd -- '${project.replaceAll("'", "'\\''")}' && claude`
    await expect($('pre code')).toHaveText(command)
    // Die Testsession schreibt dabei nichts in die Zwischenablage des Nutzers.
    await browser.execute(() => {
      navigator.clipboard.writeText = async (text) => { document.body.dataset.copiedCommand = text }
    })
    await $('button=Befehl kopieren').click()
    await expect($('[role="status"]')).toHaveText('Befehl kopiert.')
    await expect($('body')).toHaveAttribute('data-copied-command', command)
    await expect($('button=Erneut versuchen')).toBeDisplayed()
  })
})
