// Job 17 „Produkte im Studio entwickeln“, Use Case 4 (job.md).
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

const idea = 'Datei verlassen und den Entwurf prüfen'
const draft = 'Entwurf behalten'
const insight = 'Bitte ohne Rückfrage wechseln'
const feedback = draft + '\n' + insight

nordlicht(({ openProject }) => {
  test.describe('Produkte im Studio entwickeln › Erkenntnis ins Feedback übernehmen', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“, Idee eingeben, „Clickdummy erstellen“ erlauben
    //    → „Version 1“ im Verlauf.
    // 2. Rückmeldung eintippen, „Research“ → Research-Pool.
    // 3. „Notiz anlegen“: Beobachtung, Quelle „B-02“, Wortlaut mit Prüfzeichen, „Speichern“ → die Notiz ist offen.
    // 4. „Zurück zur Liste“, „Erkenntnis festhalten“, die Notiz als Original, eigene Erkenntnis, „Speichern“ → die
    //    Erkenntnis mit ihrem Original.
    // 5. „Übernahme prüfen“ → die Vorschau zeigt nur die Erkenntnis, nicht das Original.
    // 6. „Ins Feedback übernehmen“ → die Rückmeldung endet mit der Erkenntnis; nur die eine Rückfrage von Schritt 1.
    // 7. „Nächste Version erstellen“, die Rückfrage ablehnen → „Nicht freigegeben“, Rückmeldung und Version 1 bleiben.
    // 8. „Erneut versuchen“, erlauben → „v1 → v2“ mit der Rückmeldung, v2 in einem neuen Tab neben v1.
    // 9. `.minimap/studio/ideas/` → zwei Versionen, v2 mit genau der Rückmeldung; das Original steht in keiner.
    test('Die Erkenntnis kommt in v2, das Original bleibt lokal', async () => {
      const marker = 'Quelle-' + randomUUID()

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

        await test.step('Eine Beobachtung mit Prüfzeichen anlegen', async () => {
          await byRole('button', 'Notiz anlegen', pool()).click()
          await byRole('combobox', 'Art', pool()).selectOption('observation')
          await byRole('textbox', 'Quelle oder Fallkürzel', pool()).fill('B-02')
          await byRole('textbox', 'Wortlaut', pool()).fill(marker)
          await byRole('button', 'Speichern', pool()).click()
          await expect(byRole('button', 'Zurück zur Liste', pool())).toBeVisible()
          await expect(pool()).toContainText(marker)
        })

        await test.step('Eine Erkenntnis aus der Notiz festhalten', async () => {
          await byRole('button', 'Zurück zur Liste', pool()).click()
          await byRole('button', 'Erkenntnis festhalten', pool()).click()
          await byRole('checkbox', 'B-02 · ' + marker, pool()).check()
          await byRole('textbox', 'Eigene Erkenntnis', pool()).fill(insight)
          await byRole('button', 'Speichern', pool()).click()
          await expect(byRole('button', 'Übernahme prüfen', pool())).toBeVisible()
          await expect(pool()).toContainText('B-02 · ' + marker)
        })

        await test.step('„Übernahme prüfen“', async () => {
          await byRole('button', 'Übernahme prüfen', pool()).click()
          // ohne Namen: Die Vorschau ist ein Abschnitt ohne Überschrift; daneben stehen die Originale mit dem Prüfzeichen.
          const preview = find('[data-transfer-preview]', pool())
          await expect(preview).toContainText(insight)
          await expect(preview).not.toContainText(marker)
        })

        await test.step('„Ins Feedback übernehmen“', async () => {
          await byRole('button', 'Ins Feedback übernehmen', pool()).click()
          await expect(ideaInput()).toHaveValue(feedback)
          expect(await message.calls()).toHaveLength(1)
        })

        await test.step('Nächste Version erstellen und die Rückfrage ablehnen', async () => {
          await message.resolveWith(0)
          await byRole('button', 'Nächste Version erstellen', ideas()).click()
          await expect(find('p=Nicht freigegeben', ideas())).toBeVisible()
          await expect(ideaInput()).toHaveValue(feedback)
          await expect(version(1)).toHaveAttribute('aria-current', 'true')
          await expect(version(1)).toContainText(idea)
        })

        await test.step('Erneut versuchen und erlauben', async () => {
          await message.resolveWith(1)
          await byRole('button', 'Erneut versuchen', ideas()).click()
          await expect(version(2)).toHaveAttribute('aria-current', 'true')
          await expect(version(2)).toContainText(insight)
          await expect(prototypeTab('Dateiwechsel v2')).toHaveAttribute('aria-selected', 'true')
          await expect(prototypeTab('Dateiwechsel v1')).toBeVisible()
        })
      })

      await test.step('Die Versionen im Projekt tragen die Erkenntnis, nicht das Original', async () => {
        const saved = await savedVersions(idea)
        expect(saved).toHaveLength(2)
        const first = saved.find((item) => !item.parent)
        expect(first).toBeDefined()
        expect(saved.find((item) => item.parent === first.id)?.feedback).toBe(feedback)
        expect(JSON.stringify(saved)).not.toContain(marker)
      })
    })
  })
})
