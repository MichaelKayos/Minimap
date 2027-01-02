// Job 07 „Backlog steuern“, Use Case 3 (job.md).
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backToGrid, lockTicket } from '../../support/shared.mjs'
import {
  answerTrust,
  useStartState,
  board,
  column,
  details,
  fileMatches,
  startedSession,
  openBoard,
  startsWithoutQuestion,
  ticket,
  ticketChip
} from './ausgangslage.mjs'

const dialog = () => byRole('dialog', 'Neues Ticket')
const startBox = () => byRole('checkbox', 'Danach gleich eine Session am Ticket starten', dialog())
const linkFailed = 'Die Verknüpfung mit Alpha #04 ist gescheitert. Die Session läuft weiter.'

/** „Neues Ticket“ im Board Alpha, mit Haken für die Session. */
async function newTicketWithSession(title) {
  await byRole('button', 'Neues Ticket', board()).click()
  await startBox().check()
  await byRole('textbox', 'Titel', dialog()).fill(title)
  // Der Knopf heißt nach der Standard-Vorlage für neue Tickets (session-templates/05).
  await find('button*=Anlegen + Ticket bearbeiten', dialog()).click()
}

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Ticket anlegen', () => {
    useStartState()

    // `claude --bg` gelingt hier ohne Terminal: Der erste Auftrag „langsamer Start“ (tests/fakes/platform.ts).
    test('Das neue Ticket liegt in issues/, und die gestartete Session hängt daran', async () => {
      await test.step('Umgebung Nordlicht öffnen, Board Alpha', async () => {
        await startsWithoutQuestion()
        await openProject()
        await openBoard()
        await expect(column('Eingang')).toBeVisible()
      })

      await test.step('„Neues Ticket“ mit Haken für die Session', async () => {
        await byRole('button', 'Neues Ticket', board()).click()
        await startBox().check()
        await expect(startBox()).toBeChecked()
      })

      await test.step('Titel „Direkt“, „Anlegen + Ticket bearbeiten“', async () => {
        await byRole('textbox', 'Titel', dialog()).fill('Direkt')
        await find('button*=Anlegen + Ticket bearbeiten', dialog()).click()
        // Im Ordner läuft schon die Terminal-Session aus Nordlicht; der Start fragt trotzdem nicht nach (ADR 0024).
        await expect(ticketChip('04')).toBeVisible()
      })

      await test.step('Zurück ins Board', async () => {
        await backToGrid()
        // Zurück führt ins Board mit dem neuen Ticket (workflow-board/53).
        await expect(byRole('heading', '#04 Direkt', details())).toBeVisible()
      })

      await test.step('Das Ticket steht im Eingang', async () => {
        await expect(column('Eingang')).toContainText('Direkt')
      })

      await test.step('Die Datei trägt die Session, ohne stage', async () => {
        const session = await startedSession('langsam')
        await fileMatches(
          ticket('04-direkt.md'),
          (text) =>
            text.includes(`sessions: ["${session}"]`) &&
            text.includes('**Status:** needs-triage') &&
            !text.includes('stage:')
        )
      })
    })

    // Unter Windows scheitert das Schreiben an der schreibgeschützten Datei, sonst am Ordner (`lockTicket`).
    test('Scheitert die Verknüpfung am schreibgeschützten Ticket, holt „Erneut verknüpfen“ sie nach', async () => {
      let unlock = async () => {}
      try {
        await test.step('Umgebung Nordlicht öffnen, Board Alpha', async () => {
          await openProject()
          await openBoard()
          await expect(column('Eingang')).toBeVisible()
        })

        await test.step('Ticket „Vier“ mit Session anlegen', async () => {
          await newTicketWithSession('Vier')
          await expect(dialog()).not.toBeAttached()
        })

        await test.step('Ticket schreibschützen, dem Ordner vertrauen', async () => {
          await fileMatches(ticket('04-vier.md'), (text) => text.includes('# 04: Vier'))
          unlock = await lockTicket(ticket('04-vier.md'))
          await answerTrust('j')
          // Im Kopf der Session, neben dem Ticket, mit „Erneut verknüpfen“.
          await expect(byRole('status', linkFailed)).toBeVisible()
        })

        await test.step('Die Datei hat keine Session', async () => {
          await fileMatches(ticket('04-vier.md'), (text) => !text.includes('sessions:'))
        })

        await test.step('Schutz aufheben, zurück ins Board', async () => {
          await unlock()
          unlock = async () => {}
          await backToGrid()
          await expect(byRole('button', 'Erneut verknüpfen', details())).toBeVisible()
        })

        await test.step('„Erneut verknüpfen“', async () => {
          await byRole('button', 'Erneut verknüpfen', details()).click()
          await fileMatches(
            ticket('04-vier.md'),
            (text) => /sessions: \["[^"]+"\]/.test(text) && !text.includes('stage:')
          )
        })
      } finally {
        await unlock()
      }
    })
  })
})
