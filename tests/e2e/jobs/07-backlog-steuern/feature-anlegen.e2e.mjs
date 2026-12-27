// Job 07 „Backlog steuern“, Use Case 2 (job.md). Die Session startet das nachgebaute `claude --bg` im
// Terminal (tests/e2e/fixtures/fake-claude-bg.cjs), das nach dem Vertrauen fragt.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backToGrid } from '../../support/shared.mjs'
import { answerTrust, useStartState, backlog, column, openBacklog, scratch, ticketChip } from './ausgangslage.mjs'

const dialog = () => byRole('dialog', 'Neues Feature')
const feature = join(scratch, 'beta-aendern')

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Feature anlegen', () => {
    useStartState()

    test('Das neue Feature liegt mit spec.md und erstem Ticket in .scratch, und eine Session hängt am Ticket', async () => {
      await test.step('Umgebung Nordlicht öffnen, im Feature Backlog „Neues Feature“ wählen', async () => {
        await openProject()
        await openBacklog()
        await find('button*=Neues Feature', backlog()).click()
        await expect(dialog()).toBeVisible()
      })

      await test.step('Name „Beta Ändern“ eingeben', async () => {
        await byRole('textbox', 'Name', dialog()).fill('Beta Ändern')
        await expect(dialog()).toContainText('.scratch/beta-aendern/spec.md · issues/')
      })

      await test.step('„Anlegen + Feature klären“', async () => {
        // Der Knopf heißt nach der Standard-Vorlage des Einstiegs (session-templates/05).
        await find('button*=Anlegen + Feature klären', dialog()).click()
        await expect(dialog()).not.toBeAttached()
      })

      await test.step('Dem Ordner vertrauen', async () => {
        // Im Ordner läuft schon die Terminal-Session aus Nordlicht; der Start fragt trotzdem nicht nach
        // (ADR 0024). Die nachgebaute CLI verlangt nach dem ersten Versuch einen Start im Terminal.
        await answerTrust('j')
        await expect(ticketChip('01', 'Beta Ändern')).toBeVisible()
        await expect(find('[role="alertdialog"]')).not.toBeAttached()
      })

      await test.step('Zurück ins Board', async () => {
        await backToGrid()
        await expect(column('Eingang', 'Beta Ändern')).toContainText('Erstes Konzept')
      })

      await test.step('spec.md und das Ticket mit der Session liegen im Ordner', async () => {
        await expect
          .poll(async () => {
            const spec = await readFile(join(feature, 'spec.md'), 'utf8').catch(() => '')
            const concept = await readFile(join(feature, 'issues', '01-erstes-konzept.md'), 'utf8').catch(() => '')
            // Ein Ticket in der Triage bleibt in der Spalte seines Status: kein `stage` (workflow-board/32).
            return {
              title: spec.includes('title: "Beta Ändern"'),
              session: /sessions: \["[^"]+"\]/.test(concept),
              stage: concept.includes('stage:')
            }
          })
          .toEqual({ title: true, session: true, stage: false })
      })
    })
  })
})
