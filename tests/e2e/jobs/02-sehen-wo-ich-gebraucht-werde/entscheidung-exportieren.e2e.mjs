// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 11 (job.md, agent-driven-interactions/24, Gesamtreview I19). Die
// Frage kommt aus `interactions.json` im Profil; „Exportieren“ fragt über den Speicherdialog des Systems
// (`chooseSaveFile`, im Hauptprozess ersetzt) und schreibt über den echten Adapter auf die Platte. Nur HTML und JSON:
// PDF und PNG brauchen das unsichtbare Fenster der Darstellung, das export-limits.test.ts und export.test.ts abdecken.
// Inhalt und Auswahl im Einzelnen prüfen document.test.ts, html.test.ts und InteractionExport.test.ts.
import { access, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { host } from '../../support/driver.mjs'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { storedQuestion, writeDecisions } from '../../support/decisions.mjs'
import { removeDecisions, sessionId, useStartState } from './ausgangslage.mjs'

/** Eine Frage als Kurztyp `choice`, wie der Speicher sie nach `create_interaction` hält. */
const choice = {
  type: 'choice',
  question: 'Wer soll zuerst testen?',
  options: [
    { id: 'pilot', label: 'Pilotteam' },
    { id: 'all', label: 'Alle Nutzer' }
  ]
}

/** Die Frage der wartenden Session als Kurztyp im Speicher. */
function quickQuestion(id, content, title) {
  const record = storedQuestion(id, sessionId(1), { title })
  const revisions = record.revisions.map((revision) => ({
    ...revision,
    interaction: { ...revision.interaction, level: 'quick', content }
  }))
  return { ...record, revisions }
}

/** Die Ziele des Exports im Profil, nicht in Nordlicht: Ein Export landet nur, wo der Nutzer ihn ablegt. */
const existing = join(e2eRoot, 'export-bestehend.json')
const fresh = join(e2eRoot, 'export-neu')

const main = () => page().getByRole('main')
const dialog = () => byRole('dialog', 'Exportieren')
const outcome = () => dialog().getByRole('status')

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Eine Entscheidung exportieren', () => {
    useStartState()
    test.afterEach(async () => {
      await removeDecisions()
      await rm(existing, { force: true })
      await rm(fresh, { force: true })
      await rm(`${fresh}.html`, { force: true })
    })
    test.afterAll(async () => {
      // Der Speicher hält die gelesenen Fragen bis zum Ende der App; die nächsten Fälle sollen keine sehen.
      await restartApp()
    })

    // 1. Der Agent fragt „Wer soll zuerst testen?“ → auf der Seite „Entscheidungen“ die Frage mit „Exportieren“.
    // 2. „Exportieren“ → der Dialog nennt die Formate, „Ohne App · Statische Ansicht“.
    // 3. JSON, „Exportieren“, im Speicherdialog abbrechen → „Abgebrochen“, die bestehende Datei ist unverändert.
    // 4. JSON, „Exportieren“, die bestehende Datei wählen → „Exportiert“, die Datei ist der Exportstand der Frage.
    // 5. HTML, „Exportieren“, einen Namen ohne Endung wählen → „Exportiert“, die Datei mit „.html“ trägt den Stand.
    test('Abbrechen lässt die bestehende Datei unverändert, Exportieren schreibt den Stand der Frage', async () => {
      await test.step('Der Agent fragt: die Frage auf der Seite „Entscheidungen“ mit „Exportieren“', async () => {
        await writeDecisions({ 'export-1': quickQuestion('export-1', choice, 'Wer soll zuerst testen?') })
        await writeFile(existing, 'alt')
        await restartAndOpenProject()
        await byRole('button', /^Entscheidungen/, main()).click()
        await byRole('navigation', 'Fragen', main())
          .getByRole('button', { name: /^Wer soll zuerst testen/ })
          .click()
        await expect(byRole('button', 'Exportieren', main())).toBeVisible()
      })

      // Erst nach dem Neustart: Der Ersatz lebt im laufenden Hauptprozess.
      const save = await host.mockDialog('chooseSaveFile')
      try {
        await test.step('„Exportieren“: der Dialog nennt Formate und die Grenzen ohne App', async () => {
          await byRole('button', 'Exportieren', main()).click()
          await expect(byRole('radio', 'JSON', dialog())).toBeVisible()
          await expect(dialog()).toContainText('Statische Ansicht')
        })

        await test.step('JSON, im Speicherdialog abbrechen: „Abgebrochen“, die Datei bleibt, wie sie war', async () => {
          await save.resolveWith(null)
          await byRole('radio', 'JSON', dialog()).check()
          await byRole('button', /^Exportieren/, dialog()).click()
          await expect(outcome()).toHaveText('Abgebrochen')
          expect(await readFile(existing, 'utf8')).toBe('alt')
        })

        await test.step('JSON auf die bestehende Datei: „Exportiert“, darin der Stand der Frage', async () => {
          await save.resolveWith(existing)
          await byRole('button', /^Exportieren/, dialog()).click()
          await expect(outcome()).toHaveText('Exportiert')
          const written = JSON.parse(await readFile(existing, 'utf8'))
          expect(written).toMatchObject({
            format: 'minimap-interaction-export',
            interactionId: 'export-1',
            contentType: 'choice',
            selection: { answers: false, quizKey: false, quizAttempts: false }
          })
          expect(JSON.stringify(written)).not.toContain('sessionId')
        })

        await test.step('HTML unter einem Namen ohne Endung: die Datei mit „.html“ trägt denselben Stand', async () => {
          await save.resolveWith(fresh)
          await byRole('radio', 'HTML', dialog()).check()
          await byRole('button', /^Exportieren/, dialog()).click()
          await expect(outcome()).toHaveText('Exportiert')
          await expect(access(fresh)).rejects.toThrow()
          const html = await readFile(`${fresh}.html`, 'utf8')
          expect(html).toContain('<meta name="minimap-interaction-export" content="export-1/v1">')
          expect(html).toContain('Wer soll zuerst testen?')
        })
      } finally {
        await save.restore()
      }
    })
  })
})
