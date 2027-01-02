// Job 07 „Backlog steuern“, Use Case 6 (job.md).
import { readFile, writeFile } from 'node:fs/promises'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backToGrid, project } from '../../support/shared.mjs'
import {
  agentsFile,
  useStartState,
  board,
  column,
  fileMatches,
  startedSession,
  openBoard,
  ticket,
  ticketChip,
  ticketTwo
} from './ausgangslage.mjs'

const file = ticket('02-zwei.md')
const picker = () => byRole('dialog', 'Session mit Vorlage starten')
const question = () => byRole('dialog', '#02 hat schon eine laufende Session')
/** Der Start an der Karte heißt nach der Standard-Vorlage: „<Vorlage>: Session für #02 starten“. */
const startButton = () => byRole('button', /: Session für #02 starten$/, column('Bereit'))
/** Die beendete Session „Startseite entwerfen“ aus Nordlicht, hier als laufende am Ticket. */
const live = {
  sessionId: '00000000-0000-4000-8000-000000000003',
  id: 'rueckfrage07',
  kind: 'background',
  status: 'idle'
}

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Session an einem Ticket starten', () => {
    useStartState()

    // `claude --bg` gelingt ohne Terminal mit dem Auftrag „langsamer Start“ (tests/fakes/platform.ts).
    test('Die Session startet mit eigenem Auftrag am Ticket, und das Ticket rückt nach „Bauen“', async () => {
      await test.step('Umgebung Nordlicht öffnen, Board Alpha', async () => {
        await openProject()
        await openBoard()
        await expect(column('Bereit')).toContainText('Zwei')
      })

      await test.step('Am Ticket „Zwei“ „Vorlage wählen …“', async () => {
        await byRole('button', 'Vorlage wählen …', column('Bereit')).click()
        await expect(picker()).toContainText('Für #02 Zwei')
      })

      await test.step('Den Auftrag ersetzen', async () => {
        await byRole('textbox', 'Prompt', picker()).fill('langsamer Start')
        await expect(byRole('textbox', 'Prompt', picker())).toHaveValue('langsamer Start')
      })

      await test.step('„Session starten“', async () => {
        // Der Knopf trägt die Taste im Namen.
        await find('button*=Session starten', picker()).click()
        // Im Ordner läuft schon die Terminal-Session aus Nordlicht; der Start fragt trotzdem nicht nach (ADR 0024).
        await expect(ticketChip('02')).toBeVisible()
      })

      await test.step('Zurück', async () => {
        await backToGrid()
        // Zurück führt ins Board, aus dem die Session kam, nicht ins Raster (workflow-board/38).
        await expect(board()).toBeVisible()
      })

      await test.step('Das Ticket steht in „Bauen“', async () => {
        await expect(column('Bauen')).toContainText('Zwei')
      })

      await test.step('Die Datei trägt Session und Spalte', async () => {
        const session = await startedSession('langsam')
        await fileMatches(file, (text) => text.includes(`sessions: ["${session}"]`) && text.includes('stage: build'))
      })
    })

    // Die laufende Session kommt von außen: ein Eintrag in agents.json, wie `claude agents` ihn meldet.
    test('Läuft schon eine Session am Ticket, führt die Rückfrage zu ihr und Zurück wieder ins Board', async () => {
      const linked = `---\nsessions: ["${live.sessionId}"]\n---\n${ticketTwo}`
      await test.step('Session am Ticket laufen lassen, Board Alpha öffnen', async () => {
        const agents = JSON.parse(await readFile(agentsFile, 'utf8'))
        await writeFile(agentsFile, JSON.stringify([...agents, { ...live, cwd: project, startedAt: Date.now() }]))
        await writeFile(file, linked)
        await openProject()
        await openBoard()
        // *frei* gilt erst nach fünf Sekunden ohne Ausgabe.
        await expect(column('Bereit')).toContainText('frei', { timeout: 20_000 })
      })

      await test.step('Session an „Zwei“ starten', async () => {
        await startButton().click()
        await expect(find('button*=Zur Session wechseln', question())).toBeFocused()
      })

      await test.step('„Zur Session wechseln“', async () => {
        await find('button*=Zur Session wechseln', question()).click()
        await expect(ticketChip('02')).toBeVisible()
      })

      await test.step('Zurück', async () => {
        await backToGrid()
        await expect(board()).toBeVisible()
      })

      await test.step('Die Datei hat keine zweite Session', async () => {
        expect(await readFile(file, 'utf8')).toBe(linked)
      })
    })
  })
})
