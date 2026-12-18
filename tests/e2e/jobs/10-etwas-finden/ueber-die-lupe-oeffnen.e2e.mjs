// Job 10 „Etwas finden“, Use Case 3 (job.md). Sessions liest der Hauptprozess aus den Transkripten,
// Tickets aus `.scratch/`, Chats aus `.minimap/chats/`; Aktionen führt er als Befehl aus. Im Abzweig
// kommt Strg+K als echter Tastendruck im Fenster an (erst die Seite, dann das Menü), die Eingabe der
// Session im nachgebauten `claude attach` (terminal-fixture.cjs).
import { projectName, sessionTitles } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, keys, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectFirstFrame } from '../../support/shared.mjs'
import { primaryModifier } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { waitForInboxFixture } from '../../support/inbox-fixture.mjs'
import {
  useStartState,
  chatId,
  chatTitle,
  hit,
  searchButton,
  received,
  searchDialog,
  searchField,
  searchTab,
  selectedHit,
  sessionTitle
} from './ausgangslage.mjs'

const attachId = 'suche10c'
const terminalInput = () => byRole('textbox', 'Terminal input')

/** Lupe anklicken und, sobald das Feld die Tastatur hat, `input` tippen. */
async function searchFor(input) {
  await searchButton().click()
  // Die Suche lädt beim ersten Öffnen nach: erst tippen, wenn das Feld den Fokus hat.
  await expect(searchField()).toBeFocused()
  await keys(input)
}

nordlicht(({ openProject }) => {
  test.describe('Etwas finden › Über die Lupe öffnen, was das Projekt hat', () => {
    const { make, seedChat, runInBackground, attachStarted } = useStartState()

    test('Archivierte Session, Ticket, Chat und Aktion öffnen sich aus der Suche wie mit einem Klick', async () => {
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, mit Ticket 42 und dem Chat „Projektübergabe“', async () => {
        await make('.scratch/ziel/spec.md', '# Ziel\n')
        await make(
          '.scratch/ziel/issues/42-gesucht.md',
          '# 42: Gesucht\n\n**What to build:** Über die Suche.\n\n**Status:** ready-for-agent\n'
        )
        await seedChat()
        await openProject()
        // Ein wiederverwendetes Fenster kann die Inbox noch ohne den Chat zeigen; die Suche liest sie je Eingabe einmal.
        await waitForInboxFixture(chatId)
        await expect(searchButton()).toBeVisible()
      })

      await test.step('Lupe, Titel der archivierten Session: sie ist markiert und „archiviert“', async () => {
        await searchFor(sessionTitles.archived)
        await expect(selectedHit(new RegExp(`^${sessionTitles.archived}.*archiviert`))).toBeVisible()
      })

      await test.step('Enter: die Session im Hauptbereich', async () => {
        await keys(Key.Enter)
        await expect(byRole('heading', sessionTitles.archived)).toBeVisible()
      })

      await test.step('Lupe, „#42“: der Reiter „Tickets“', async () => {
        await searchFor('#42')
        await expect(searchTab('Tickets')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('Ticket 42 ist markiert', async () => {
        await expect(selectedHit(/^#42 ?Gesucht/)).toBeVisible()
      })

      await test.step('Enter: das Ticket in den Ticket-Details', async () => {
        await keys(Key.Enter)
        await expect(byRole('complementary', 'Ticket-Details')).toContainText('Gesucht')
      })

      await test.step('Lupe, „Projektübergabe“: der Chat ist markiert', async () => {
        await searchFor(chatTitle)
        await expect(selectedHit(new RegExp(`^${chatTitle}`))).toBeVisible()
      })

      await test.step('Enter: der Chat in der Inbox', async () => {
        await keys(Key.Enter)
        await expect(byRole('region', chatTitle)).toBeVisible()
      })

      await test.step('Lupe, „feature backlog“: die Aktion ist markiert', async () => {
        await searchFor('feature backlog')
        // Erst die ganze Eingabe, dann die Wahl: sonst markiert die Suche einen Treffer für einen Teil davon.
        await expect(searchField()).toHaveValue('feature backlog')
        await expect(selectedHit(/^Feature Backlog/)).toBeVisible()
      })

      await test.step('Enter: das Feature Backlog', async () => {
        await keys(Key.Enter)
        await expect(byRole('heading', 'Feature Backlog')).toBeVisible()
      })
    })

    test('Aus dem Terminal gesucht, bekommt die Session weder Strg+K noch das Esc der Suche', async () => {
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, die Session läuft im Hintergrund', async () => {
        await runInBackground(attachId)
        await openProject()
        await attachStarted(attachId)
        await expect(byRole('button', `Session öffnen: ${sessionTitle}`)).toBeVisible()
      })

      await test.step('Kachel öffnen: die Tastatur ist im Terminal', async () => {
        await byRole('button', `Session öffnen: ${sessionTitle}`).click()
        await expect(terminalInput()).toBeFocused()
        await expectFirstFrame()
      })

      await test.step('Strg+K: die Suche mit dem Feld vorn', async () => {
        await host.window.pressKey(projectName, 'K', [primaryModifier])
        await expect(searchField()).toBeFocused()
      })

      await test.step('„nav“ tippen: navigation.ts steht unter den Treffern', async () => {
        await keys('nav')
        await expect(hit(/^navigation\.ts/)).toBeVisible()
      })

      await test.step('Esc: die Suche schließt, die Tastatur ist wieder im Terminal', async () => {
        await keys(Key.Escape)
        await expect(searchDialog()).not.toBeAttached()
        await expect(terminalInput()).toBeFocused()
      })

      await test.step('„x“ und Esc im Terminal: die Session bekommt genau diese beiden Tasten', async () => {
        // Ein Zeichen vor dem Esc: Kam Strg+K oder das Esc der Suche an, stünde es davor.
        await keys('x', Key.Escape)
        await expect.poll(() => received(attachId)).toBe('x\x1b')
      })
    })
  })
})
