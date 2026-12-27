// Wege durch „Idee ausprobieren“ und den Research-Pool im Reiter Studio, für die Use Cases 1, 3, 4 und 5 (job.md).
// Die Ersatz-CLI (`tests/fakes/studio-idea.ts`) antwortet nur auf Ideen mit „Datei verlassen“; eine Rückmeldung
// mit „ohne Rückfrage wechseln“ ergibt die Seite „Dateiwechsel v2“, sonst „Dateiwechsel v1“.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect } from '../../support/harness.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'

/** Die Seitenleiste der Umgebung. */
export const sidebar = () => byRole('complementary', 'Seitenleiste')
/** Die Ansicht „Idee ausprobieren“ in der Seitenleiste. */
export const ideas = () => byRole('region', 'Idee ausprobieren')
/** Der Research-Pool in der Seitenleiste. */
export const pool = () => byRole('region', 'Research-Pool')
/** Das Feld für die Idee, mit einer Version das Feld für die Rückmeldung. */
export const ideaInput = () => byRole('textbox', /^(Deine Idee|Was soll sich ändern\?)$/, ideas())
/** Eine Version im Verlauf: „Version 1“ oder eine Änderung „v1 → v2“. */
export const version = (number) =>
  byRole('button', number === 1 ? /^Version 1/ : new RegExp(`^v${number - 1} → v${number}`), ideas())
/** Ein Tab des Studios, nach dem Titel der Seite, in der Leiste „Browser-Tabs“ (nicht der Leiste über dem Hauptbereich). */
export const prototypeTab = (title) => byRole('tab', new RegExp(`^${title}`), byRole('tablist', 'Browser-Tabs'))

/** Reiter Studio, „Idee ausprobieren“: Die Ansicht steht in der Seitenleiste. */
export async function openIdeas() {
  await sidebarTab('studio').click()
  await byRole('button', 'Idee ausprobieren', sidebar()).click()
  await expect(ideas()).toBeVisible()
}

/**
 * Gibt die Idee ein und erstellt den ersten Clickdummy. Die Rückfrage des Systems beantwortet der Aufrufer
 * vorher mit `message.resolveWith(1)`.
 */
export async function createFirstVersion(idea) {
  await ideaInput().fill(idea)
  await byRole('button', 'Clickdummy erstellen', ideas()).click()
  await expect(version(1)).toHaveAttribute('aria-current', 'true')
  await expect(version(1)).toContainText(idea)
}

/** Die Kennung der offenen Notiz, wie sie unter ihr steht („Kennung …“). */
export async function shownNoteId() {
  const shown = pool().getByText(/^Kennung /)
  await expect(shown).toBeVisible()
  return (await shown.innerText()).replace(/^Kennung /, '').trim()
}

/** Die gespeicherten Versionen dieser Idee aus `.minimap/studio/ideas/<Version>/version.json`. */
export async function savedVersions(idea) {
  const folder = join(project, '.minimap', 'studio', 'ideas')
  const saved = []
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const raw = await readFile(join(folder, entry.name, 'version.json'), 'utf8').catch(() => undefined)
    if (!raw) continue
    const { version } = JSON.parse(raw)
    if (version.idea === idea) saved.push(version)
  }
  return saved
}
