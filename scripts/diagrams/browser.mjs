// Macht aus einem SVG ein PNG und aus einer Seite ein PDF, mit dem Chrome, Edge oder Chromium, das auf dem Rechner schon
// da ist. Ohne Browser gibt es keines von beiden; der Aufrufer nennt dann das SVG oder die Seite.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** Wo ein Browser auf Chromium-Basis üblicherweise liegt, der eigene Pfad aus `MINIMAP_DIAGRAM_BROWSER` zuerst. */
function candidates(platform, env) {
  const own = env.MINIMAP_DIAGRAM_BROWSER ? [env.MINIMAP_DIAGRAM_BROWSER] : []
  if (platform === 'win32') {
    const roots = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean)
    const programs = ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']
    return [...own, ...programs.flatMap((program) => roots.map((root) => join(root, program)))]
  }
  if (platform === 'darwin')
    return [
      ...own,
      ...['Google Chrome', 'Microsoft Edge', 'Chromium'].map((app) => `/Applications/${app}.app/Contents/MacOS/${app}`)
    ]
  // Playwright legt unter diesem Ordner einen Verweis auf sein Chromium ab, etwa in Containern.
  const playwright = env.PLAYWRIGHT_BROWSERS_PATH ? [join(env.PLAYWRIGHT_BROWSERS_PATH, 'chromium')] : []
  const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']
  const folders = (env.PATH ?? '').split(delimiter).filter(Boolean)
  return [...own, ...names.flatMap((name) => folders.map((folder) => join(folder, name))), ...playwright]
}

/** Der erste vorhandene Browser oder `undefined`. */
export const findBrowser = (platform = process.platform, env = process.env, exists = existsSync) =>
  candidates(platform, env).find((path) => exists(path))

/**
 * Öffnet `html` ohne Fenster im eigenen Profil und lässt den Browser mit `flags` die Datei `out` schreiben; `false`, wenn
 * keine entstand.
 */
async function capture(browser, html, flags, out) {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-diagram-'))
  try {
    const page = join(folder, 'picture.html')
    await writeFile(page, html)
    await rm(out, { force: true })
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--disable-background-networking',
      '--disable-component-update',
      // Eigenes Profil: Ein laufender Browser des Nutzers bleibt unberührt.
      `--user-data-dir=${join(folder, 'profile')}`,
      ...flags,
      // Als root (Container) startet Chromium nur ohne Sandbox; die Seite ist unsere eigene und ohne Skript.
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      pathToFileURL(page).href
    ]
    await run(browser, args, { timeout: 60_000, windowsHide: true })
    return (await stat(out)).size > 0
  } catch {
    return false
  } finally {
    // Unter Windows hält der Browser sein Profil noch kurz offen.
    await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
  }
}

/** Schreibt `picture` als PNG in doppelter Auflösung nach `out`; `false`, wenn der Browser keines geliefert hat. */
export function writePng(browser, { svg, width, height }, out) {
  const style = 'html{overflow:hidden}body{margin:0}svg{display:block}'
  const html = `<!doctype html><meta charset="utf-8"><style>${style}</style>${svg}`
  const flags = ['--force-device-scale-factor=2', `--window-size=${width},${height}`, `--screenshot=${out}`]
  return capture(browser, html, flags, out)
}

/** Druckt die Seite `html` (ohne Skript und fremde Quellen) nach `out`; Format und Ränder nennt ihr `@page`. */
export const writePdf = (browser, html, out) =>
  capture(browser, html, ['--no-pdf-header-footer', `--print-to-pdf=${out}`], out)
