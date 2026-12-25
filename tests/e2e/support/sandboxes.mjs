/** Die Sandbox-Projekte des Testprofils (ADR 0048), für Job 01 und 12. */
import { existsSync } from 'node:fs'
import { readdir, rename, rm } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { e2eRoot, inPage } from './harness.mjs'

/** Der Sandbox-Ordner des Testprofils. */
export const sandboxes = join(e2eRoot, 'profile', 'Sandboxes')

/** Die Namen im Sandbox-Ordner; leer, solange es ihn nicht gibt. */
export const sandboxFolders = async () => (existsSync(sandboxes) ? (await readdir(sandboxes)).sort() : [])

/** Der Ordnername der Umgebung im aktuellen Fenster. */
export const shownFolder = () => inPage(() => window.minimap.app.environment()).then(({ path }) => basename(path))

/**
 * Für `afterAll`: Erst aus „Zuletzt geöffnet“, dann fort. Die Startseite der Journeys danach zeigt nur Nordlicht, auch
 * wenn eine Journey davor scheiterte. Ein Fenster hält seinen Ordner unter Windows noch kurz, nachdem es zu ist.
 */
export async function clearSandboxes() {
  await inPage(async () => {
    for (const { name, path } of await window.minimap.environments.recent())
      if (name.startsWith('Sandbox · ')) await window.minimap.environments.forget(path)
  })
  // Erst beiseite: Liest ein Fenster gerade noch, trifft es keine halb gelöschte. Hält es sie, geht nur das Löschen.
  for (const name of await sandboxFolders())
    await rename(join(sandboxes, name), join(sandboxes, `fort-${name}`)).catch(() => {})
  await rm(sandboxes, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
