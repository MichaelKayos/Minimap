// Job 03 „Mit einer Session arbeiten“, Use Case 8 (job.md), übernommen von testing/46 (13-links-absichern):
// Schutz bei Links aus der Ausgabe. Die Links schreibt das nachgebaute `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs); den Browser ersetzt `host.mockShell('openUrl')`. Ob ein
// Pfad eine Datei ist, prüft der Hauptprozess echt.
import { Key, byRole, exists, expect, find, keys, page, pointer, restartApp, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { removeDecisions, storedQuestion, writeDecisions } from '../../support/decisions.mjs'
import { preview, readmeShot, expectFirstFrame, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { textCenter } from '../../support/terminal-text.mjs'
import {
  useStartState,
  openTile,
  received,
  sessionId,
  sessionPane,
  sessionTitle,
  terminalInput
} from './ausgangslage.mjs'

const question = () => byRole('alertdialog', 'Link öffnen?')
// ohne Namen: Den Handzeiger über einem Dateilink setzt xterm als Klasse, ohne zugänglichen Namen.
const handPointer = () => find('.xterm-cursor-pointer', sessionPane())

/** Die Mitte eines Textes im Terminal der Session, in Koordinaten des Fensters. */
const centerOf = (text) => textCenter('.pane:not(.preview) .host', text)

/**
 * Fährt über `text`, bis `shown` wahr ist (xterm meldet das Darüberfahren nur beim Wechsel der Zelle,
 * darum erst auf eine leere Zelle derselben Zeile). Gibt die Stelle zurück.
 */
async function hover(text, shown) {
  let point
  await expect
    .poll(
      async () => {
        if (point && (await shown())) return true
        point = await centerOf(text)
        if (!point) return false
        await pointer.move(point.x + 300, point.y)
        await pointer.move(point.x, point.y, { duration: 50 })
        return false
      },
      { intervals: [300], timeout: 10_000 }
    )
    .toBe(true)
  return point
}

/** Drücken und Loslassen auf demselben Link, wie xterm es will. */
async function clickAt(point) {
  await pointer.move(point.x, point.y)
  await pointer.down()
  await pointer.up()
}

/** Die Seite „Entscheidungen“ im Hauptbereich und die Frage, die sie zeigt. */
const main = () => page().getByRole('main')
const decisionsHeading = () => byRole('heading', 'Entscheidungen', main())
const shownDecision = () => byRole('navigation', 'Fragen', main()).locator('[aria-current="true"]')
/** Der Eintrag der gezeigten Frage mit ihrer Session. */
const shownEntry = () =>
  byRole('navigation', 'Fragen', main())
    .getByRole('listitem')
    .filter({ has: page().locator('[aria-current="true"]') })

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Mit einer Session arbeiten › Links aus der Ausgabe öffnen', () => {
    const { runInBackground, attachStarted } = useStartState()
    let external
    let seeded = false
    test.beforeEach(async () => {
      external = await host.mockShell('openUrl')
      await external.resolveWith(undefined)
    })
    test.afterEach(() => external.restore())
    test.afterAll(async () => {
      if (!seeded) return
      await removeDecisions()
      // Der Speicher hält die gelesenen Fragen bis zum Ende der App; die nächsten Fälle sollen keine sehen.
      await restartApp()
    })

    /** Umgebung Nordlicht öffnen und die Session mit `attachId` im Vollbild zeigen. */
    async function openSession(attachId) {
      await runInBackground(attachId)
      await openProject()
      await attachStarted(attachId)
      await openTile(sessionTitle).click()
    }

    test('Vor einem Link, dessen Text ein anderes Ziel nennt, fragt die App; ein ehrlicher öffnet direkt', async () => {
      const tooltip = () => byRole('tooltip', 'https://evil.example.net/x')
      await test.step('Umgebung Nordlicht öffnen, Kachel öffnen', async () => {
        await openSession('link18')
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('Über „docs.example.com/hilfe“ fahren: daneben steht das echte Ziel', async () => {
        await hover('docs.example.com/hilfe', () => exists(tooltip()))
        await expect(tooltip()).toBeVisible()
      })

      await test.step('Klicken: die Rückfrage nennt das Ziel, „Abbrechen“ vorgewählt', async () => {
        await clickAt(await centerOf('docs.example.com/hilfe'))
        await expect(byRole('button', 'Abbrechen Esc', question())).toBeFocused()
        await readmeShot('link-rueckfrage')
      })

      await test.step('Die Rückfrage zeigt die Adresse', async () => {
        await expect(find('code', question())).toHaveText('https://evil.example.net/x')
      })

      await test.step('Esc: die Tastatur ist wieder im Terminal', async () => {
        await keys(Key.Escape)
        await expect(terminalInput()).toBeFocused()
        await expectFirstFrame()
      })

      await test.step('Nichts ging an den Browser', async () => {
        expect(await external.calls()).toEqual([])
      })

      await test.step('Noch einmal klicken, „Im Browser öffnen“', async () => {
        await clickAt(await hover('docs.example.com/hilfe', () => exists(tooltip())))
        await byRole('button', 'Im Browser öffnen', question()).click()
        await expect.poll(() => external.calls()).toEqual([['https://evil.example.net/x']])
      })

      await test.step('„https://example.com/gleich“ klicken: öffnet ohne Rückfrage', async () => {
        const honest = () => byRole('tooltip', 'https://example.com/gleich')
        await clickAt(await hover('https://example.com/gleich', () => exists(honest())))
        await expect
          .poll(() => external.calls())
          .toEqual([['https://evil.example.net/x'], ['https://example.com/gleich']])
      })
    })

    test('Ein Dateipfad aus der Ausgabe öffnet die Datei im Feld daneben und zeigt sie im Explorer', async () => {
      await test.step('Umgebung Nordlicht öffnen, Ribbon „Dateien“, Kachel öffnen', async () => {
        await openSession('datei55')
        await sidebarTab('explorer').click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('Über „src/navigation.ts“ fahren: ein Link mit Handzeiger, ohne Tooltip', async () => {
        await hover('src/navigation.ts', () => exists(handPointer()))
        await expect(byRole('tooltip', /./)).toHaveCount(0)
      })

      await test.step('Klicken: die Datei steht im Feld daneben', async () => {
        await clickAt(await centerOf('src/navigation.ts'))
        await expect(byRole('textbox', 'Text der Datei', preview())).toHaveValue(
          'export const views = ["Start", "Projekt"]\n'
        )
      })

      await test.step('Das Terminal der Session bleibt daneben', async () => {
        await expect(sessionPane()).toBeVisible()
      })

      await test.step('Der Explorer zeigt die Datei gewählt', async () => {
        await expect(byRole('treeitem', 'navigation.ts · im Feld')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('Nichts ging an den Browser', async () => {
        expect(await external.calls()).toEqual([])
      })
    })

    // agent-driven-interactions/34: Zwei Verweise im selben Terminal öffnen je ihre eigene Frage, ein Verweis auf die
    // Frage einer anderen Session öffnet nichts. Der Eintrag im Sessionkopf bleibt und führt zur zuletzt gezeigten.
    test('Ein Verweis auf eine Entscheidung öffnet genau diese; „Zur Session“ führt zurück ins Terminal', async () => {
      await test.step('Fragen der Session gespeichert, Nordlicht neu öffnen, Kachel öffnen: im Kopf „Entscheidung Offen“', async () => {
        seeded = true
        await writeDecisions({
          navigation: storedQuestion('navigation', sessionId, { title: 'Navigation vergleichen' }),
          'quiz-1': storedQuestion('quiz-1', sessionId, { title: 'Quiz Grundlagen', purpose: 'quiz' }),
          fremd: storedQuestion('fremd', '00000000-0000-4000-8000-000000000001', { title: 'Fremde Frage' })
        })
        await runInBackground('verweis34')
        await restartAndOpenProject()
        // Der Ersatz für den Browser hing an der beendeten App; die neue bekommt ihren eigenen.
        external = await host.mockShell('openUrl')
        await external.resolveWith(undefined)
        await attachStarted('verweis34')
        await openTile(sessionTitle).click()
        await expect(byRole('button', 'Entscheidung Offen')).toBeVisible()
      })

      await test.step('„Mein Entwurf“ tippen, ohne Enter: der Entwurf steht in der Eingabe der Session', async () => {
        // Erst wenn die Ausgabe zu sehen ist, geht Getipptes als Tastatur durch.
        await hover('Navigation vergleichen', () => exists(handPointer()))
        await terminalInput().focus()
        await keys('Mein Entwurf')
        await expect.poll(() => received('verweis34')).toBe('Mein Entwurf')
      })

      await test.step('„Navigation vergleichen“ (OSC 8) klicken: die Seite „Entscheidungen“ zeigt genau diese Frage', async () => {
        await clickAt(await hover('Navigation vergleichen', () => exists(handPointer())))
        await expect(decisionsHeading()).toBeVisible()
        await expect(shownDecision()).toHaveAttribute('data-interaction', 'navigation')
      })

      // agent-driven-interactions/46: Teilnehmer, ID, Version und Entwurf bleiben, das Öffnen sendet nichts.
      await test.step('Die Frage gehört dieser Session, in Version 1; das Öffnen sendete nichts', async () => {
        await expect(byRole('button', `Zur Session ${sessionTitle}`, shownEntry())).toBeVisible()
        await expect(find('=Version 1', main())).toBeVisible()
        expect(await received('verweis34')).toBe('Mein Entwurf')
        expect(await external.calls()).toEqual([])
      })

      await test.step('„Zur Session“: zurück im Terminal derselben Session, der Entwurf geht weiter', async () => {
        await byRole('button', 'Zur Session', main()).click()
        await expect(decisionsHeading()).toHaveCount(0)
        await expect(sessionPane()).toBeVisible()
        await terminalInput().focus()
        await keys(' weiter')
        await expect.poll(() => received('verweis34')).toBe('Mein Entwurf weiter')
      })

      await test.step('Den sichtbaren Verweis auf das Quiz klicken: die Seite zeigt das Quiz', async () => {
        await clickAt(await hover('minimap://interaction/quiz-1', () => exists(handPointer())))
        await expect(shownDecision()).toHaveAttribute('data-interaction', 'quiz-1')
        await byRole('button', 'Zur Session', main()).click()
        await expect(decisionsHeading()).toHaveCount(0)
        await expect(sessionPane()).toBeVisible()
      })

      await test.step('„Fremde Frage“ klicken: nichts öffnet, nichts geht an den Browser', async () => {
        await clickAt(await hover('Fremde Frage', () => exists(handPointer())))
        await expect(decisionsHeading()).toHaveCount(0)
        await expect(sessionPane()).toBeVisible()
        expect(await external.calls()).toEqual([])
      })

      await test.step('Der Eintrag im Sessionkopf öffnet die zuletzt gezeigte Frage der Session', async () => {
        await byRole('button', 'Quiz Offen').click()
        await expect(shownDecision()).toHaveAttribute('data-interaction', 'quiz-1')
      })
    })
  })
})
