// Job 07 „Backlog steuern“, Use Case 8 (job.md). Übernommen aus dem alten Fall 22b-session-baum-menue,
// Fall 22b-b (testing/44 → 212 → 218). Das Ticket nennt seine Session im Frontmatter (`sessions:`);
// der Hauptprozess liest es aus `.scratch/` und meldet es über den Dateiwächter.
import { writeFile } from 'node:fs/promises'
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, expect, test } from '../../support/harness.mjs'
import { goTo, ribbonArea, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, board, details, ticket, ticketTwo } from './ausgangslage.mjs'

/** Die laufende Session der Vorlage, „Dateiliste überarbeiten“. */
const running = '00000000-0000-4000-8000-000000000002'
const heading = () => byRole('treeitem', /^Alpha, Ticket 02 Zwei/)
const sessionRow = () => byRole('treeitem', new RegExp(`^${sessionTitles.active}, `))
const ticketDetails = () => byRole('heading', '#02 Zwei', details())

/** Zurück ins Raster; der Bereich Sessions folgt der Seite, der Baum steht wieder da. */
async function backToGrid() {
  await goTo('backToGrid')
  await expect(byRole('heading', 'Sessions')).toBeVisible()
  await expect(heading()).toBeVisible()
}

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Ticket aus dem Session-Baum öffnen', () => {
    useStartState()

    test('Titel und „Ticket öffnen“ führen aus dem Session-Baum zu den Details des Tickets im Board', async () => {
      await test.step('Ticket „Zwei“ nennt die laufende Session, Umgebung Nordlicht öffnen, Bereich „Sessions“', async () => {
        await writeFile(ticket('02-zwei.md'), `---\nsessions: ["${running}"]\n---\n${ticketTwo}`)
        await openProject()
        await sidebarTab('workspace').click()
        await expect(heading()).toBeVisible({ timeout: 20_000 })
      })

      await test.step('Titel der Überschrift anklicken: die Details von #02 im Board Alpha', async () => {
        // ohne Namen: Der Titel ist ein eigener Klickbereich in der Zeile des Baums, ohne eigene Rolle.
        await heading().locator('.ticket-title').click()
        await expect(board()).toBeVisible()
        await expect(ticketDetails()).toBeVisible()
        // Die Seitenleiste folgt dem Board in den Bereich Feature Backlog (app-rahmen/65).
        await expect(ribbonArea('features')).toHaveAttribute('aria-current', 'true')
      })

      await test.step('Gehe zu › Zurück zu den Sessions: der Baum steht wieder da, die Überschrift aufgeklappt', async () => {
        await backToGrid()
        await expect(heading()).toHaveAttribute('aria-expanded', 'true')
      })

      await test.step('Rechtsklick auf die Überschrift: „Ticket öffnen“ steht vorn im Menü', async () => {
        await heading().click({ button: 'right' })
        await expect(byRole('menu', /^Aktionen für „Alpha, Ticket 02 Zwei/)).toBeVisible()
        await expect(byRole('menu', /^Aktionen für/).getByRole('menuitem')).toHaveText([
          /^Ticket öffnen/,
          /^Neue Session hier starten/,
          /^Zuklappen/
        ])
      })

      await test.step('„Ticket öffnen“: die Details von #02', async () => {
        await byRole('menuitem', 'Ticket öffnen').click()
        await expect(ticketDetails()).toBeVisible()
      })

      await test.step('Rechtsklick auf die Session des Tickets: auch ihr Menü bietet „Ticket öffnen“', async () => {
        await backToGrid()
        await sessionRow().click({ button: 'right' })
        await expect(byRole('menuitem', 'Ticket öffnen')).toBeVisible()
      })

      await test.step('„Ticket öffnen“ aus dem Menü der Session: die Details von #02', async () => {
        await byRole('menuitem', 'Ticket öffnen').click()
        await expect(ticketDetails()).toBeVisible()
      })
    })
  })
})
