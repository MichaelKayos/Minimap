// Ausgangslage für Job 10 „Etwas finden“ (job.md): Nordlicht und dazu, je Journey, Dateien, ein Ticket,
// ein Chat oder eine Session im Hintergrund. `afterEach` stellt alles zurück, auch nach einem Abbruch.
import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { Key, byRole, exists, expect, keys, test } from '../../support/harness.mjs'
import { project, ribbonArea, sidebarTab } from '../../support/shared.mjs'
import { attachStarted, restoreAgents, runInBackground } from '../../support/start-state.mjs'

export { received } from '../../support/start-state.mjs'

const inProject = (path) => join(project, ...path.split('/'))

/** Der Chat „Projektübergabe“ aus `fixtures/agent-inbox`. */
export const chatTitle = 'Projektübergabe'
export const chatId = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const chatFixture = fileURLToPath(new URL(`../../../../fixtures/agent-inbox/${chatId}`, import.meta.url))
const chatFolder = `.minimap/chats/${chatId}`

/** Die beendete Session aus Nordlicht (`seedFixtures`), die eine Journey im Hintergrund laufen lässt. */
export const sessionTitle = sessionTitles.finished

// Die Suche und ihre Teile, wie der Nutzer sie sieht. „Dateien“ und „Sessions“ heißen auch Bereiche
// im Ribbon: Alles der Suche steht darum im Dialog.
export const searchDialog = () => byRole('dialog', 'Suche')
export const searchField = () => byRole('combobox', 'Suchen', searchDialog())
export const searchTab = (name) => byRole('tab', name, searchDialog())
/** Ein Treffer, am Anfang seines Namens erkannt (dahinter stehen Ordner oder Zustand). */
export const hit = (start) => byRole('option', start, searchDialog())
/** Der markierte Treffer, am Anfang seines Namens erkannt. */
export const selectedHit = (start) => searchDialog().getByRole('option', { name: start, selected: true }).first()
/** Die Lupe in der Titelzeile. */
export const searchButton = () => byRole('button', 'Suchen')

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe` und gibt zurück, womit eine Journey ihre
 * Ausgangslage herstellt. `afterEach` schreibt `agents.json` zurück, löscht, was `make` und `seedChat`
 * anlegten, und stellt die Seitenleiste wieder auf „Dateien“ (der Bereich im Ribbon bleibt je Ordner im Profil).
 */
export function useStartState() {
  /** Pfade, die `afterEach` löscht: jeweils der oberste Ordner, den es vorher nicht gab. */
  const created = new Set()

  test.afterEach(async () => {
    await restoreAgents()
    // Unter Windows meldet `rm` dabei gelegentlich EPERM, vermutlich hält die App den Ordner kurz offen: erneut versuchen.
    await Promise.all(
      [...created].map((path) => rm(inProject(path), { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))
    )
    created.clear()
    // Eine Journey, die mit offener Suche endet oder abbrach: Die Suche liegt modal über der Seitenleiste.
    if (await exists(searchDialog()).catch(() => false)) {
      await keys(Key.Escape)
      await expect(searchDialog()).not.toBeAttached()
    }
    if (await exists(ribbonArea('explorer')).catch(() => false)) await sidebarTab('explorer').click()
  })

  /** Merkt sich den obersten Teil von `path`, den es noch nicht gibt; `afterEach` löscht ihn. */
  async function track(path) {
    const parts = path.split('/')
    for (let depth = 1; depth <= parts.length; depth++) {
      const part = parts.slice(0, depth).join('/')
      if (!(await stat(inProject(part)).catch(() => undefined))) {
        created.add(part)
        return
      }
    }
  }

  /** Legt die Datei `path` (relativ zu Nordlicht) mit `content` an. */
  async function make(path, content) {
    await track(path)
    await mkdir(dirname(inProject(path)), { recursive: true })
    await writeFile(inProject(path), content)
  }

  /** Der Chat „Projektübergabe“ liegt in `.minimap/chats/`, dazu die Nachrichten aus `extra` (Name → Inhalt). */
  async function seedChat(extra = {}) {
    await track(chatFolder)
    await mkdir(dirname(inProject(chatFolder)), { recursive: true })
    await cp(chatFixture, inProject(chatFolder), { recursive: true })
    for (const [name, content] of Object.entries(extra)) await writeFile(join(inProject(chatFolder), name), content)
  }

  return { make, track, seedChat, runInBackground, attachStarted }
}
