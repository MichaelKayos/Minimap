// Job 17 „Produkte im Studio entwickeln“, Use Case 5 (job.md).
import { randomUUID } from 'node:crypto'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { withDialogs } from '../../support/shared.mjs'
import { useStartState } from './ausgangslage.mjs'
import {
  createFirstVersion,
  ideaInput,
  ideas,
  openIdeas,
  pool,
  prototypeTab,
  savedVersions,
  version
} from './idee-und-research.mjs'

const idea = 'Datei verlassen und das Zitat prüfen'
const draft = 'Bitte ohne Rückfrage wechseln'
const quote = 'Überblick\nfür März'
const feedback = draft + '\n' + quote

nordlicht(({ openProject }) => {
  test.describe('Produkte im Studio entwickeln › Interviewzitat ins Feedback übernehmen', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“, Idee eingeben, „Clickdummy erstellen“ erlauben
    //    → „Version 1“ im Verlauf.
    // 2. Rückmeldung eintippen, „Research“ → Research-Pool.
    // 3. „Notiz anlegen“: Interview, Kürzel „Kürzel77“, Wortlaut mit Zitat zwischen ANFANG77 und ENDE77,
    //    „Speichern“ → die Notiz ist offen.
    // 4. Das Zitat im Wortlaut markieren, „Originalzitat prüfen“ → die Vorschau zeigt genau den markierten Wortlaut.
    // 5. „Ins Feedback übernehmen“ → die Rückmeldung endet mit dem Zitat; nur die eine Rückfrage von Schritt 1.
    // 6. „Nächste Version erstellen“ → „v1 → v2“ mit dem Zitat, v2 in einem neuen Tab neben v1.
    // 7. `.minimap/studio/ideas/` → v2 trägt genau Rückmeldung und Zitat, ohne Kürzel und Ränder des Wortlauts.
    // 8. „Research“, die Notiz öffnen → ihr Wortlaut ist unverändert.
    test('Nur der markierte Wortlaut gelangt in die Version', async () => {
      const source = randomUUID() + 'ANFANG77' + quote + 'ENDE77'

      await withDialogs(async ({ message }) => {
        await test.step('Umgebung Nordlicht öffnen, Idee eingeben, Clickdummy erstellen und erlauben', async () => {
          await openProject()
          await openIdeas()
          await message.resolveWith(1)
          await createFirstVersion(idea)
          await expect(prototypeTab('Dateiwechsel v1')).toHaveAttribute('aria-selected', 'true')
        })

        await test.step('Rückmeldung eintippen, „Research“', async () => {
          await ideaInput().fill(draft)
          await byRole('button', 'Research', ideas()).click()
          await expect(pool()).toBeVisible()
        })

        await test.step('Eine Interviewnotiz anlegen', async () => {
          await byRole('button', 'Notiz anlegen', pool()).click()
          await byRole('combobox', 'Art', pool()).selectOption('interview')
          await byRole('textbox', 'Quelle oder Fallkürzel', pool()).fill('Kürzel77')
          await byRole('textbox', 'Wortlaut', pool()).fill(source)
          await byRole('button', 'Speichern', pool()).click()
          await expect(byRole('button', 'Zurück zur Liste', pool())).toBeVisible()
          await expect(find('p*=ANFANG77', pool())).toHaveText(source)
        })

        await test.step('Das Zitat markieren, „Originalzitat prüfen“', async () => {
          await find('p*=ANFANG77', pool()).evaluate((node) => {
            const text = node.firstChild
            const selection = document.getSelection()
            if (!text || !selection) throw new Error('Textauswahl fehlt')
            const start = (text.textContent ?? '').indexOf('ANFANG77') + 8
            selection.setBaseAndExtent(text, start, text, (text.textContent ?? '').length - 6)
          })
          await byRole('button', 'Originalzitat prüfen', pool()).click()
          // ohne Namen: Die Vorschau ist ein Abschnitt ohne Überschrift, das Zitat darin ein Absatz.
          await expect(find('[data-transfer-preview] p', pool())).toHaveText(quote)
        })

        await test.step('„Ins Feedback übernehmen“', async () => {
          await byRole('button', 'Ins Feedback übernehmen', pool()).click()
          await expect(ideaInput()).toHaveValue(feedback)
          expect(await message.calls()).toHaveLength(1)
        })

        await test.step('Nächste Version erstellen', async () => {
          await byRole('button', 'Nächste Version erstellen', ideas()).click()
          await expect(version(2)).toHaveAttribute('aria-current', 'true')
          await expect(version(2)).toContainText(draft)
          await expect(prototypeTab('Dateiwechsel v2')).toHaveAttribute('aria-selected', 'true')
          await expect(prototypeTab('Dateiwechsel v1')).toBeVisible()
        })
      })

      await test.step('Die Version im Projekt trägt nur das markierte Zitat', async () => {
        const saved = await savedVersions(idea)
        expect(saved).toHaveLength(2)
        const first = saved.find((item) => !item.parent)
        expect(first).toBeDefined()
        expect(saved.find((item) => item.parent === first.id)?.feedback).toBe(feedback)
        expect(JSON.stringify(saved)).not.toMatch(/ANFANG77|ENDE77|Kürzel77/)
      })

      await test.step('„Research“, die Notiz öffnen: Ihr Wortlaut ist unverändert', async () => {
        await byRole('button', 'Research', ideas()).click()
        await byRole('button', /^Interview\s*Kürzel77/, pool()).click()
        await expect(find('p*=ANFANG77', pool())).toHaveText(source)
      })
    })
  })
})
