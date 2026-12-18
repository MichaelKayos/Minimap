// Job 07 „Backlog steuern“, Use Case 4 (job.md).
import { readFile, writeFile } from 'node:fs/promises'
import { byRole, expect, inPage, innerText, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { lockTicket, readmeShot } from '../../support/shared.mjs'
import {
  useStartState,
  cardTitle,
  column,
  details,
  fileMatches,
  leftovers,
  openBoard,
  readTicket,
  ticket,
  ticketTwo
} from './ausgangslage.mjs'

const columnSelect = () => byRole('combobox', 'Workflow-Spalte', details())
const criterion = (label) => byRole('checkbox', label, details())
const file = ticket('02-zwei.md')

/** Umgebung Nordlicht, Board Alpha, die Details von #02. */
async function openTicketTwo(openProject) {
  await openProject()
  await openBoard()
  await cardTitle('Zwei').click()
  await expect(byRole('heading', '#02 Zwei', details())).toBeVisible()
}

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Ticket durch die Spalten bewegen', () => {
    useStartState()

    test('Das Ticket wandert nach „Bauen“, schließt sich und öffnet sich wieder, und die Datei folgt', async () => {
      await test.step('Umgebung Nordlicht öffnen, Board Alpha', async () => {
        await openProject()
        await openBoard()
        await expect(column('Bereit')).toContainText('Zwei')
      })

      await test.step('Ticket „Zwei“ öffnen', async () => {
        await cardTitle('Zwei').click()
        // Der Kommentar hinter dem Status bleibt sichtbar.
        await expect(details()).toContainText('mit Kommentar', innerText)
        await readmeShot('workflow-ticket')
      })

      await test.step('Spalte „Bauen“ wählen', async () => {
        await columnSelect().selectOption({ label: 'Bauen' })
        await expect(column('Bauen')).toContainText('Zwei')
      })

      await test.step('Die Spalte steht als stage in der Datei, der Rest bleibt', async () => {
        await fileMatches(
          file,
          // Das neue Frontmatter steht vorn, mit einer Leerzeile danach; der Rest bleibt Zeichen für Zeichen.
          (text) =>
            text.startsWith('---\nstage: build\n---\n') &&
            text.replace(/^---\nstage: build\n---\n\n?/, '') === ticketTwo
        )
      })

      await test.step('Kriterien a und b abhaken', async () => {
        await criterion('a').check()
        await expect(criterion('a')).toBeChecked()
        await criterion('b').check()
        await expect(byRole('button', 'Ticket schließen …', details())).not.toHaveAttribute('aria-disabled', 'true')
      })

      await test.step('„Ticket schließen …“', async () => {
        await byRole('button', 'Ticket schließen …', details()).click()
        await expect(byRole('dialog', '#02 schließen?')).toBeVisible()
      })

      await test.step('Schließen bestätigen', async () => {
        await byRole('button', 'Schließen', byRole('dialog', '#02 schließen?')).click()
        await expect(column('Geschlossen')).toContainText('Zwei')
      })

      await test.step('Die Datei ist resolved und merkt den Status davor', async () => {
        await fileMatches(
          file,
          (text) =>
            /\*\*Status:\*\* resolved\n/.test(text) && text.includes('resolved_from:') && text.includes('- [x] b')
        )
      })

      await test.step('„Wieder öffnen“', async () => {
        await byRole('button', 'Wieder öffnen', details()).click()
        await expect(column('Bauen')).toContainText('Zwei')
      })

      await test.step('Die Datei hat den Status von vorher zurück', async () => {
        await fileMatches(
          file,
          (text) => text.includes('**Status:** ready-for-agent — mit Kommentar') && !text.includes('resolved_from')
        )
      })
    })

    // Unter Windows scheitert das Ersetzen an der schreibgeschützten Datei, sonst am Ordner (`lockTicket`).
    test('Ist das Ticket schreibgeschützt, bleibt die Datei, und das Ticket nennt den Grund', async () => {
      let unlock = async () => {}
      try {
        await test.step('Umgebung Nordlicht öffnen, Ticket „Zwei“ im Board Alpha', async () => {
          await openTicketTwo(openProject)
          await expect(columnSelect()).toHaveValue('ready')
        })

        await test.step('Ticket schreibschützen, Spalte „Nachprüfen“ wählen', async () => {
          unlock = await lockTicket(file)
          await columnSelect().selectOption({ label: 'Nachprüfen' })
          await expect(details()).toContainText('Speichern gescheitert', innerText)
        })

        await test.step('Die Auswahl zeigt wieder die Spalte aus der Datei', async () => {
          await expect(columnSelect()).toHaveValue('ready')
        })

        await test.step('Die Datei ist unverändert, keine temporäre Datei bleibt', async () => {
          expect({ text: await readTicket('02-zwei.md'), leftovers: await leftovers() }).toEqual({
            text: ticketTwo,
            leftovers: []
          })
        })
      } finally {
        await unlock()
      }
    })

    // Das Board hält neue Stände an (`minimapHoldWorkflow`, testarchitektur/63): Sonst meldete der Dateiwächter
    // die Änderung von außen womöglich vor dem Klick, und es gäbe keinen Konflikt.
    test('Hat sich die Datei von außen geändert, schreibt Minimap nichts und wendet die Änderung auf dem neuen Stand an', async () => {
      const outside = ticketTwo.replace('## Comments\n', '## Comments\n\nVon außen.\n')
      try {
        await test.step('Umgebung Nordlicht öffnen, Ticket „Zwei“ im Board Alpha', async () => {
          await openTicketTwo(openProject)
          await expect(criterion('a')).not.toBeChecked()
        })

        await test.step('Datei von außen ändern, Kriterium a abhaken', async () => {
          await inPage(() => window.minimapHoldWorkflow(true))
          await writeFile(file, outside)
          await criterion('a').click()
          await expect(details()).toContainText('inzwischen geändert', innerText)
        })

        await test.step('Die Datei hat nur die Änderung von außen', async () => {
          expect(await readFile(file, 'utf8')).toBe(outside)
        })

        await test.step('„Auf neuem Stand anwenden“', async () => {
          await inPage(() => window.minimapHoldWorkflow(false))
          await byRole('button', 'Auf neuem Stand anwenden', details()).click()
          await fileMatches(file, (text) => text.includes('- [x] a') && text.includes('Von außen.'))
        })
      } finally {
        await inPage(() => window.minimapHoldWorkflow(false))
      }
    })
  })
})
