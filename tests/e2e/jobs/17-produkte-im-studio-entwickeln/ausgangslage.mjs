// Ausgangslage für Job 17 „Produkte im Studio entwickeln“ (job.md): Nordlicht ohne `.minimap/studio/` und
// ein Profil ohne Studio-Daten. Was eine Journey dort anlegt (Ideen und ihre Versionen, Personas, Notizen,
// Interviews, Freigaben), löscht `beforeEach` und `afterEach`, damit keine Journey auf eine andere baut
// und die übrigen Jobs (Git-Leiste, Suche, Dateien) keine Studio-Dateien in Nordlicht sehen.
import { mkdir, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { exists, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { project, ribbonArea, sidebarTab } from '../../support/shared.mjs'

/** Der Ordner des Studios im Projekt: Ideen mit ihren Versionen und Personas. */
const studioFolder = join(project, '.minimap', 'studio')
/** Der Ordner der Personas im Projekt. */
export const personaFolder = join(studioFolder, 'personas')
/** Eine Persona im Projekt, nach ihrer Kennung. */
export const personaFile = (id) => join(personaFolder, id + '.json')

/** Die Dateien des Studios im Profil der App (`src/main/ports/app-data.ts`). */
const profileFiles = [
  'studio.json',
  'studio-handoffs.json',
  'research-pool.json',
  'persona-evidence.json',
  'persona-drafts.json',
  'studio-interviews.json',
  // Die Tabs der Clickdummys: Sie zeigen in `.minimap/studio/` und kämen sonst in der nächsten Journey wieder.
  'browser-tabs.json'
]

/** Eine Datei des Studios im Profil der App, etwa `research-pool.json`. */
export const profileFile = async (name) => join(await host.paths.userData(), name)

async function clearStudio() {
  await rm(studioFolder, { recursive: true, force: true })
  // Nur ein leer zurückgebliebener `.minimap/`; einen mit Inhalt brauchen andere Jobs.
  await rmdir(join(project, '.minimap')).catch(() => undefined)
  const userData = await host.paths.userData()
  for (const name of profileFiles) await rm(join(userData, name), { force: true })
}

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  test.beforeEach(clearStudio)
  test.afterEach(async () => {
    await clearStudio()
    if (await exists(ribbonArea('explorer')).catch(() => false)) await sidebarTab('explorer').click()
  })
}

/** Legt eine Persona von außen an, im ersten Format ohne Verlauf (`schema: 1`). */
export async function placePersona(id, name) {
  await mkdir(personaFolder, { recursive: true })
  const text = JSON.stringify({ id, schema: 1, name, role: 'Lager', goal: 'Zählen', conditions: 'Lärm' })
  await writeFile(personaFile(id), text)
  return text
}
