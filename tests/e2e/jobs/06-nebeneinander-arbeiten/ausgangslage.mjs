// Ausgangslage für Job 06 „Nebeneinander arbeiten“ (job.md): Nordlicht, dazu Sessions im Hintergrund
// (je Journey mit eigener attachId) und drei Dateien im Projekt. Das nachgebaute `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs) schreibt jede Eingabe in `eingabe-<attachId>`; die Shell
// ist `tests/e2e/fixtures/fake-shell.cjs`.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, e2eRoot, find, findAll, inPage, pointer, test } from '../../support/harness.mjs'
import { goTo, project } from '../../support/shared.mjs'
import {
  attachStarted,
  restoreAgents,
  runInBackground as runSessions,
  setSettings,
  writeSettingsFile
} from '../../support/start-state.mjs'

export { received } from '../../support/start-state.mjs'

const layoutsFile = join(e2eRoot, 'profile', 'layouts.json')
export const settingsFile = join(e2eRoot, 'profile', 'settings.json')
const libraryFile = join(e2eRoot, 'profile', 'workspace-library.json')

/** Die Dateien des Jobs im Projekt, mit ihrem Inhalt. */
export const second = 'zweite-notiz.md'
export const third = 'dritte-notiz.md'
export const note = 'notiz.txt'
const files = { [second]: 'zwei', [third]: 'drei', [note]: 'notiz' }

/** Die Sessions aus Nordlicht, die im Hintergrund laufen können. */
export const sessions = {
  first: { title: sessionTitles.finished, id: '00000000-0000-4000-8000-000000000003' },
  second: { title: sessionTitles.review, id: '00000000-0000-4000-8000-000000000001' }
}

/** Was in `layouts.json` für die Umgebung steht. */
export const remembered = async () => {
  const stored = JSON.parse(await readFile(layoutsFile, 'utf8').catch(() => '{}'))
  return Object.entries(stored).find(([key]) => key !== 'version')?.[1]
}
/** Die Inhalte der Felder im gemerkten Baum, in Lesereihenfolge. */
export const panesOf = (node) => (node.kind === 'pane' ? [node.content] : node.children.flatMap(panesOf))
/** Die Shells, die der Hauptprozess für dieses Fenster hält. */
export const keptShells = () => inPage(async () => (await window.minimap.shell.kept()).map(({ shellId }) => shellId))

// Finden. Felder, Kopfzeilen und Terminals haben keinen zugänglichen Namen; die Gründe stehen je Zeile.
export const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
export const openTile = (title) => byRole('button', `Session öffnen: ${title}`)
export const fields = () => findAll('section[data-pane]')
// ohne Namen: Das aktive Feld trägt nur eine Klasse und einen Rahmen, keinen Namen.
export const activeField = () => find('section.active[data-pane]')
// ohne Namen: Das Terminal einer Session im Feld hat keinen Namen, nur seine Eingabe.
export const sessionTerminal = (within) => find('.pane:not(.preview)', within)
export const terminalInput = (within) => byRole('textbox', 'Terminal input', sessionTerminal(within))
export const divider = () => byRole('separator', 'Teiler zwischen den Feldern')
/** Die Vorschau über der Randzone, an der das neue Feld entstünde, mit ihrem Text („Rechts öffnen“). */
export const zonePreview = (side) => find(`[data-target="${side}"]`)
export const closeField = (field) => byRole('button', 'Feld schließen', field)
/** „Gehe zu › Workspace“, wie der Bereich im Ribbon: öffnet den aktiven Workspace mit seiner Anordnung. */
export const openWorkspace = () => goTo('workspace')
// ohne Namen: Die Überschrift des Rasters; das Raster steht, solange sie sichtbar ist.
export const gridHeading = () => find('h1=Sessions')
// ohne Namen: Die Rückfrage hat keinen festen Titel, nur ihre Frage.
export const askDialog = () => find('dialog.ask-dialog')
/** Der Text der Datei im Feld `field`. */
export const editorIn = (field) => byRole('textbox', 'Text der Datei', field)

/** Die Lage des Hauptbereichs, damit eine Stelle am Rand messbar ist. */
export const contentBox = () =>
  inPage(() => {
    // ohne Namen: Der Inhaltsbereich hat keine Rolle, gemessen wird seine Box in inPage.
    const { x, y, width, height } = document.querySelector('.content').getBoundingClientRect()
    return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
  })

/**
 * Beginnt, `source` zu ziehen, und bleibt über `x`, `y` stehen. Loslassen kommt später
 * (`releaseInput`); der Schritt prüft mit `expect`, was über der Stelle erscheint.
 */
export async function dragAndHold(source, x, y) {
  await pointer.moveTo(source)
  await pointer.down()
  await pointer.moveBy(12, 0)
  await pointer.move(Math.round(x), Math.round(y))
}

/** Hält über der Randzone `side` des Hauptbereichs, 80 px vor der Kante, im Streifen des Feldes. */
export async function dragToEdge(source, side) {
  const content = await contentBox()
  const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
  await dragAndHold(source, x, content.y + content.height / 2)
}

/** Breite und Reiter der Seitenleiste, wie `seedFixtures` sie anlegt: keine gewählt. */
const seededSidebar = { sidebarWidth: null, sidebarTabs: {} }

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe`: nach jeder Journey `agents.json` der Vorlage,
 * die Dateien des Jobs und Breite und Reiter der Seitenleiste zurück (über die App, denn der Hauptprozess
 * liest `settings.json` nur einmal, und in die Datei für den nächsten Start); am Ende die Dateien löschen.
 * Mit `startPage` (aus `nordlicht()`) beginnt jede Journey ohne `workspace-library.json`, und der
 * Use Case endet ohne sie: Die Bibliothek liest die Umgebung beim Öffnen; ohne Fenster lässt sie sich löschen.
 * @param {{ startPage?: () => Promise<unknown> }} [options]
 */
export function useStartState({ startPage } = {}) {
  test.beforeAll(() => writeFiles())
  if (startPage) {
    test.beforeEach(async () => {
      await startPage()
      await rm(libraryFile, { force: true })
    })
  }
  test.afterEach(async () => {
    await restoreAgents()
    await writeFiles()
    await setSettings(seededSidebar).catch((error) =>
      console.warn(`Seitenleiste nicht über die App zurückgesetzt: ${error?.message ?? error}`)
    )
    await writeSettingsFile(seededSidebar)
  })
  test.afterAll(async () => {
    await Promise.all(Object.keys(files).map((name) => rm(join(project, name), { force: true })))
    if (startPage) {
      await startPage()
      await rm(libraryFile, { force: true })
    }
  })

  /** Die Sessions laufen für diese Journey im Hintergrund, je Session eine attachId; vor `openProject()`. */
  const runInBackground = (attachIds) =>
    runSessions(...Object.entries(attachIds).map(([key, attachId]) => ({ sessionId: sessions[key].id, attachId })))

  return { runInBackground, attachStarted }
}

const scratch = join(project, '.scratch')
/** Das Feature Alpha unter `.scratch/` mit dem Ticket „Zwei“, das die Session `sessionId` nennt; vor `openProject()`. */
export async function ticketWithSession(sessionId) {
  const issues = join(scratch, 'alpha', 'issues')
  await mkdir(issues, { recursive: true })
  await writeFile(join(scratch, 'alpha', 'spec.md'), '# Alpha\n')
  await writeFile(
    join(issues, '02-zwei.md'),
    `---\nsessions: ["${sessionId}"]\n---\n# 02: Zwei\n\n**Status:** ready-for-agent\n`
  )
}
/** Entfernt, was `ticketWithSession` angelegt hat. */
export const removeTickets = () => rm(scratch, { recursive: true, force: true })

function writeFiles() {
  return Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(project, name), text)))
}
