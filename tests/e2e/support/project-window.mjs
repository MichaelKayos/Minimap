// Das Fenster der Umgebung „Polarstern“ der zweiten Stufe (tests/e2e/run.mjs, `prepareReal`): Die
// Gäste des Studios laden nur in einem Fenster mit Umgebung (design-studio/11).
// Die Fenster werden über ihren Titel gefunden, nicht über einen gemerkten Griff: Öffnet die
// Startseite die Umgebung, schließt sie sich (`openEnvironment`), und schließt unter Windows und
// Linux das letzte Fenster, endet die App (`window-all-closed`). Deshalb öffnet `closeProject` erst
// die Startseite und schließt dann die Umgebung.
import { join } from 'node:path'
import { clickClosingWindow, e2eRoot, find, switchTo, waitUntil, windows } from './harness.mjs'
import { host } from './driver.mjs'

/** Der Ordner der Umgebung. */
export const projectFolder = join(e2eRoot, 'Polarstern')

/** Ein Renderer braucht unter Windows unter Last länger; dieselbe Frist wie beim App-Start. */
const newWindowTimeout = 30_000

/** Ob `candidate` die Startseite zeigt; ein Fenster, das gerade zugeht, zählt nicht. */
const showsStart = (candidate) =>
  candidate
    .locator('h1.page-title', { hasText: 'Startseite' })
    .count()
    .then(
      (count) => count > 0,
      () => false
    )

/** Die offene Startseite, sonst `undefined`. */
async function startWindow() {
  for (const candidate of windows()) if (await showsStart(candidate)) return candidate
  return undefined
}

/** Das offene Fenster der Umgebung, sonst `undefined`. Der Titel steht im Hauptprozess (`window-title.ts`). */
async function projectWindow() {
  if (!(await host.window.titles()).some((title) => title.startsWith('Polarstern'))) return undefined
  for (const candidate of windows()) if (!(await showsStart(candidate))) return candidate
  return undefined
}

/** Das nächste Fenster, das nicht unter `known` ist. */
const newWindow = (known, timeoutMsg) =>
  waitUntil(() => windows().find((candidate) => !known.includes(candidate)), { timeout: newWindowTimeout, timeoutMsg })

/**
 * Die Startseite; ist sie zu, öffnet sie das Menü „Datei › Startseite“. Wechselt nicht hinein.
 * Ob sie offen ist, sagt der Titel im Hauptprozess: Gleich nach dem Start steht ihre Überschrift noch nicht.
 */
export async function showStartPage() {
  if (!(await host.window.titles()).includes('Minimap')) await host.menu.click(['Datei', 'Startseite'])
  return waitUntil(startWindow, { timeout: newWindowTimeout, timeoutMsg: 'Die Startseite öffnete sich nicht.' })
}

/** Macht das Fenster der Umgebung zum aktuellen; ist es zu, öffnet es die Startseite. Liefert das Fenster. */
export async function openProject() {
  const open = await projectWindow()
  if (open) return switchTo(open)
  await switchTo(await showStartPage())
  const known = windows()
  // Die Startseite schließt sich, sobald das Fenster der Umgebung da ist.
  await clickClosingWindow(find('button*=Polarstern'))
  return switchTo(await newWindow(known, 'Die Umgebung öffnete kein Fenster.'))
}

/** Schließt das Fenster der Umgebung, wenn es offen ist; die Startseite bleibt als aktuelles Fenster. */
export async function closeProject() {
  const start = await showStartPage()
  if (await projectWindow()) await host.window.close('Polarstern')
  await waitUntil(async () => !(await projectWindow()), { timeoutMsg: 'Das Fenster der Umgebung blieb offen.' })
  return switchTo(start)
}
