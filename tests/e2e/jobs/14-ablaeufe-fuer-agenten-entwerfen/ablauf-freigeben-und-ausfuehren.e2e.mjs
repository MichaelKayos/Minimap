// Job 14 „Abläufe für Agenten entwerfen“, Use Case 2 (job.md).
import { join } from 'node:path'
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { expect, byRole, test, e2eRoot, restartApp } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  inspector,
  monitor,
  openWorkflows,
  publishedFiles,
  readRuns,
  workflowFile,
  useStartState
} from './ausgangslage.mjs'

const publishDialog = () => byRole('dialog', 'Veröffentlichen')
const startDialog = () => byRole('dialog', 'Lauf starten')
/** Das Statuswort des Laufs, die erste Statuszeile im Laufmonitor (sie trägt keinen eigenen Namen). */
const runStatus = () => monitor().getByRole('status').first()
const evidence = 'Abnahme im Monitor geprüft'

/** Der letzte Lauf im Journal: Ablauf, Entscheidungen und Zustand am letzten Prüfpunkt. */
async function lastRun() {
  const { runs } = JSON.parse(await readRuns())
  const checkpoints = runs.at(-1)?.run.checkpoints ?? []
  return {
    workflowId: checkpoints.at(-1)?.state.workflowId,
    decisions: checkpoints.filter((point) => point.kind === 'answer').map((point) => point.decision),
    status: checkpoints.at(-1)?.state.status
  }
}

nordlicht(({ openProject }) => {
  test.describe('Abläufe für Agenten entwerfen › Ablauf freigeben und ausführen', () => {
    const { placeApproval } = useStartState()
    const guard = join(e2eRoot, 'profile', 'extensions', 'laufwache')
    test.beforeEach(async () => {
      await mkdir(join(guard, 'dist'), { recursive: true })
      await writeFile(
        join(guard, 'extension.json'),
        JSON.stringify({
          id: 'laufwache',
          name: 'Laufwache',
          version: '1.0.0',
          minAppVersion: '0.1.0',
          main: 'dist/main.js',
          intercepts: { run: { reasons: [] } },
          messages: { en: {} }
        })
      )
      await writeFile(
        join(guard, 'dist', 'main.js'),
        "export default {activate({api}) { api.workflows.intercept('run', () => ({allow:true})) }}"
      )
      await restartApp()
    })
    test.afterEach(async () => {
      await rm(guard, { recursive: true, force: true })
      await restartApp()
    })

    test('Die veröffentlichte Fassung liegt im Projekt, und der Lauf schließt nach der Bestätigung im Monitor ab', async () => {
      await test.step('„E2E Review“ von außen anlegen, Umgebung Nordlicht öffnen, Workflows im Ribbon', async () => {
        await placeApproval()
        await openProject()
        await openWorkflows()
        await expect(byRole('button', /^E2E Review Entwurf/)).toBeVisible()
      })

      await test.step('Den Entwurf öffnen', async () => {
        await byRole('button', /^E2E Review Entwurf/).click()
        await expect(byRole('heading', 'E2E Review')).toBeVisible()
      })

      await test.step('„Veröffentlichen“', async () => {
        await byRole('button', 'Veröffentlichen').click()
        await expect(byRole('textbox', 'Zielfassung', publishDialog())).toHaveValue('v1')
      })

      await test.step('Im Dialog „Veröffentlichen“ bestätigen', async () => {
        await byRole('button', 'Veröffentlichen', publishDialog()).click()
        await expect(byRole('button', 'Lauf starten')).toBeVisible()
        await expect(publishDialog()).not.toBeAttached()
      })

      await test.step('Die Fassung liegt unveränderlich neben dem Entwurf', async () => {
        const published = await publishedFiles()
        expect(published).toHaveLength(1)
        expect(await readFile(workflowFile(published[0]), 'utf8')).toContain('id="E2E_Human_Approval"')
      })

      await test.step('„Lauf starten“', async () => {
        await byRole('button', 'Lauf starten').click()
        await expect(byRole('button', 'Freigeben und starten', startDialog())).toBeDisabled()
      })

      await test.step('Das Recht für den Menschen freigeben und starten', async () => {
        await byRole('checkbox', /^Mensch · /, startDialog()).check()
        await byRole('button', 'Freigeben und starten', startDialog()).click()
        await expect(byRole('button', 'laufwache für diesen Lauf freigeben')).toBeVisible()
        await expect.poll(lastRun).toMatchObject({ status: 'blocked' })
      })

      await test.step('Nur für diesen Lauf die Prüfung freigeben', async () => {
        await byRole('button', 'laufwache für diesen Lauf freigeben').click()
        await expect(runStatus()).toHaveText('Wartet')
      })

      await test.step('„Bestätigen“ wählen und den Nachweis eintragen', async () => {
        await byRole('combobox', 'Entscheidung', inspector()).selectOption({ label: 'Bestätigen' })
        await byRole('textbox', 'Nachweis oder Begründung', inspector()).fill(evidence)
        await expect(byRole('button', 'Entscheidung abgeben', inspector())).toBeEnabled()
      })

      await test.step('„Entscheidung abgeben“', async () => {
        await byRole('button', 'Entscheidung abgeben', inspector()).click()
        await expect(runStatus()).toHaveText('Abgeschlossen')
      })

      await test.step('Der Laufbericht liegt als JSON und Markdown bereit', async () => {
        await expect(byRole('link', 'JSON', inspector())).toHaveAttribute('download', /\.json$/)
        await expect(byRole('link', 'Markdown', inspector())).toHaveAttribute('download', /\.md$/)
      })

      await test.step('Das Journal der Läufe im Profil hält den Lauf mit Bestätigung und Abschluss', async () => {
        await expect
          .poll(lastRun)
          .toMatchObject({ workflowId: 'E2E_Human_Approval', decisions: ['accept'], status: 'completed' })
      })
    })
  })
})
