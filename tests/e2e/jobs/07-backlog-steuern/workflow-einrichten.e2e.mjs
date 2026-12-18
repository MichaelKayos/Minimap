// Job 07 „Backlog steuern“, Use Case 7 (job.md).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectWindows, showStartPage, startTitle } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  backlog,
  column,
  featureRow,
  featuresDir,
  localConfig,
  openBacklog,
  openBoard
} from './ausgangslage.mjs'

const dialog = () => byRole('dialog', 'Workflow konfigurieren')

nordlicht(({ openProject, start }) => {
  test.describe('Backlog steuern › Workflow einrichten', () => {
    useStartState()

    test('Tickets aus dem eigenen Basisordner stehen in der umbenannten Spalte, auch nach dem Wiederöffnen', async () => {
      await test.step('Umgebung Nordlicht öffnen, im Feature Backlog „Workflow konfigurieren“', async () => {
        await mkdir(join(featuresDir, 'gamma', 'issues'), { recursive: true })
        await writeFile(join(featuresDir, 'gamma', 'issues', '01-g.md'), '# 01: G\n\n**Status:** claimed\n')
        await openProject()
        await openBacklog()
        await find('button*=Workflow konfigurieren', backlog()).click()
        await expect(dialog()).toBeVisible()
      })

      await test.step('Basisordner docs/features eingeben', async () => {
        await byRole('textbox', 'Pfad im Ordner', dialog()).fill('docs/features')
        await expect(dialog()).toContainText('Ordner gefunden.')
      })

      await test.step('Spalte 4 in „Umsetzen“ umbenennen', async () => {
        await byRole('textbox', 'Name der Spalte 4', dialog()).fill('Umsetzen')
        await expect(byRole('textbox', 'Name der Spalte 4', dialog())).toHaveValue('Umsetzen')
      })

      await test.step('Speichern', async () => {
        await find('button*=Speichern', dialog()).click()
        await expect(featureRow('Gamma')).toBeVisible()
      })

      await test.step('Feature Gamma öffnen', async () => {
        await featureRow('Gamma').click()
        await expect(column('Umsetzen', 'Gamma')).toContainText('G')
      })

      await test.step('Fenster schließen, Nordlicht wieder öffnen', async () => {
        // Erst die Startseite, dann das Fenster der Umgebung schließen: Der Treiber braucht ein offenes Fenster.
        start.window = await showStartPage()
        await host.window.closeAllExcept(startTitle)
        await expectWindows(startTitle)
        await openProject()
        await openBoard('Gamma')
        await expect(column('Umsetzen', 'Gamma')).toContainText('G')
      })

      await test.step('Die Konfiguration liegt im Profil', async () => {
        const config = await readFile(localConfig, 'utf8')
        expect(config).toContain('docs/features')
      })
    })
  })
})
