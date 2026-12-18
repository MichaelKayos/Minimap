// Ausgangslage für Job 14 „Abläufe für Agenten entwerfen“ (job.md): Nordlicht ohne `.minimap/workflows/`.
// Was eine Journey dort anlegt, ob von außen oder über die App (Entwurf, veröffentlichte Fassung), löscht
// `afterEach` wieder und stellt die Seitenleiste auf „Dateien“ zurück.
import { copyFile, mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { byRole, exists, expect, find, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { project, ribbonArea, sidebarTab } from '../../support/shared.mjs'

/** Der Ordner der Abläufe im Projekt. */
const workflowFolder = join(project, '.minimap', 'workflows')
/** Ein Ablauf im Ordner, nach seinem Dateinamen. */
export const workflowFile = (name) => join(workflowFolder, name)
export const readWorkflow = (name) => readFile(workflowFile(name), 'utf8')
/** Die veröffentlichten Fassungen im Ordner (`<Prüfsumme>.published.bpmn`). */
export const publishedFiles = async () =>
  (await readdir(workflowFolder).catch(() => [])).filter((name) => name.endsWith('.published.bpmn'))
/** Das Journal der Läufe im Profil der App. */
export const readRuns = async () => readFile(join(await host.paths.userData(), 'workflow-runs.json'), 'utf8')

const approvalFixture = fileURLToPath(new URL('../../../../fixtures/workflows/human-approval.bpmn', import.meta.url))

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  test.beforeEach(async () => {
    await rm(workflowFolder, { recursive: true, force: true })
  })
  test.afterEach(async () => {
    await rm(workflowFolder, { recursive: true, force: true })
    if (await exists(ribbonArea('explorer')).catch(() => false)) await sidebarTab('explorer').click()
  })

  /** Legt den Ablauf „E2E Review“ (Start, Aufgabe „Review“ mit Bestätigung, Ende) von außen an. */
  async function placeApproval(name = 'E2E-Review.bpmn') {
    await mkdir(workflowFolder, { recursive: true })
    await copyFile(approvalFixture, workflowFile(name))
  }

  return { placeApproval }
}

/**
 * Die Seite „Workflows“ über den Bereich Workflows im Ribbon. `afterEach` stellt Dateien ein, darum ist
 * Workflows vorher nicht gewählt, und der Klick zeigt die Seite.
 */
export async function openWorkflows() {
  await sidebarTab('workflows').click()
  await expect(byRole('heading', 'Workflows', find('main'))).toBeVisible()
}

/** Die Zeichenfläche des Editors mit Palette, Diagramm und Inspektor; der Bereich der Seitenleiste heißt ebenso. */
export const canvas = () => byRole('region', 'Workflows', find('main'))
export const palette = () => byRole('complementary', 'Elemente', canvas())
export const inspector = () => byRole('complementary', 'Inspektor', canvas())
export const monitor = () => byRole('region', 'Laufmonitor')
