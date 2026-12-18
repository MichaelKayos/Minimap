// Job 03 „Mit einer Session arbeiten“, Use Case 8 (job.md), übernommen von testing/46 (13-links-absichern):
// Schutz bei Links aus der Ausgabe. Die Links schreibt das nachgebaute `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs); den Browser ersetzt `host.mockShell('openUrl')`. Ob ein
// Pfad eine Datei ist, prüft der Hauptprozess echt.
import { Key, byRole, exists, expect, find, keys, pointer, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { preview, readmeShot, expectFirstFrame, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { textCenter } from '../../support/terminal-text.mjs'
import { useStartState, openTile, sessionPane, sessionTitle, terminalInput } from './ausgangslage.mjs'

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

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Links aus der Ausgabe öffnen', () => {
    const { runInBackground, attachStarted } = useStartState()
    let external
    test.beforeEach(async () => {
      external = await host.mockShell('openUrl')
      await external.resolveWith(undefined)
    })
    test.afterEach(() => external.restore())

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
  })
})
