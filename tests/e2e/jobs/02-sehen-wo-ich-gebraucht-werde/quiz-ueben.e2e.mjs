// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 8 (job.md, agent-driven-interactions/28). Ein veröffentlichtes Quiz
// aus `interactions.json` im Profil kommt über Hauptprozess und IPC ins Fenster; jeder Schritt im Quiz ist eine Aktion
// an den Hauptprozess, der Hinweis, Lösung, Erklärung und Beleg erst nach der passenden Aktion herausgibt und die
// Versuche in der Ansicht der Frage im Profil hält. Wertung, Freigabe und Pflichtfehler im Einzelnen prüfen
// quiz-run.test.ts, quiz-runs.test.ts und QuizBlock.test.ts.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { removeDecisions, seedQuiz, useStartState } from './ausgangslage.mjs'

const main = () => page().getByRole('main')
const quiz = () => byRole('region', 'Quiz', main())
const button = (name) => byRole('button', name, quiz())
const radio = (name) => byRole('radio', name, quiz())
const answerField = () => byRole('textbox', 'Antwort', quiz())
const position = () => quiz().getByText(/^(Lernen|Selbsttest)( · Wiederholung)? · \d+ von \d+$/)
const alert = () => quiz().getByRole('alert')
// ohne Namen: Die Liste der Versuche ist ein aufklappbarer Block ohne eigene Rolle.
const history = () => quiz().locator('[data-test="quiz-history"]')

/** Die gespeicherten Versuche des Quiz in `interactions.json` (Grenze: Profil). */
async function storedAttempts() {
  const file = JSON.parse(await readFile(join(e2eRoot, 'profile', 'interactions.json'), 'utf8'))
  const records = Object.values(file.environments)[0].interactions['quiz-28'].revisions
  return records.at(-1).view.quiz?.attempts ?? []
}

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Ein Quiz lernen und prüfen', () => {
    useStartState()
    test.beforeAll(seedQuiz)
    test.afterAll(async () => {
      await removeDecisions()
      // Der Speicher hält die gelesenen Fragen bis zum Ende der App; die nächsten Fälle sollen keine sehen.
      await restartApp()
    })

    /** Nordlicht öffnen, „Entscheidungen“, das Quiz wählen. */
    async function openQuiz() {
      await restartAndOpenProject()
      await byRole('button', 'Entscheidungen', main()).click()
      await byRole('navigation', 'Fragen', main())
        .getByRole('button', { name: /^Fragen im Rahmen/ })
        .click()
      await expect(quiz()).toBeVisible()
    }

    test('Lernen zeigt Hinweis und Lösung nach der Aktion, der Selbsttest erst nach der Abgabe; die Wiederholung bleibt neben dem ersten Versuch', async () => {
      await test.step('Quiz unter „Lernen und prüfen“ wählen: „2 Aufgaben“, „Bestanden ab 50 %“, „Quiz starten“', async () => {
        await openQuiz()
        await expect(quiz()).toContainText('2 Aufgaben')
        await expect(quiz()).toContainText('Bestanden ab 50 %')
        await expect(button('Quiz starten')).toBeVisible()
      })

      await test.step('Lernen, „Quiz starten“: „Lernen · 1 von 2“, kein Hinweis zu sehen', async () => {
        await radio('Lernen').check()
        await button('Quiz starten').click()
        await expect(position()).toHaveText('Lernen · 1 von 2')
        await expect(quiz()).not.toContainText('Es geht um den Stand beim Agenten.')
      })

      await test.step('„Antwort prüfen“ ohne Antwort: „Antwort fehlt“ an der Aufgabe', async () => {
        await button('Antwort prüfen').click()
        await expect(alert()).toHaveText('Antwort fehlt')
        await expect(quiz()).not.toContainText('Lösung')
      })

      await test.step('„Hinweis anzeigen“: der Hinweis steht, noch keine Lösung', async () => {
        await button('Hinweis anzeigen').click()
        await expect(quiz()).toContainText('Es geht um den Stand beim Agenten.')
        await expect(quiz()).not.toContainText('Ausstehend heißt')
      })

      await test.step('Falsche Antwort prüfen: „Falsch“ mit Lösung, Erklärung und Beleg', async () => {
        await radio('Die Frage ist abgelehnt.').check()
        await expect(alert()).toHaveCount(0)
        await button('Antwort prüfen').click()
        await expect(quiz()).toContainText('Lösung')
        await expect(quiz()).toContainText('Der Agent hat noch kein Ergebnis.')
        await expect(quiz()).toContainText('Ausstehend heißt: noch keine Antwort zugestellt.')
        await expect(quiz()).toContainText('specs/vertrag.md')
      })

      await test.step('„Weiter“, „1“ prüfen, „Auswertung“: „1 von 2 Punkten“, „Bestanden“', async () => {
        await button('Weiter').click()
        await expect(position()).toHaveText('Lernen · 2 von 2')
        await answerField().fill('1')
        await button('Antwort prüfen').click()
        await expect(quiz()).toContainText('Richtig')
        await button('Auswertung').click()
        await expect(byRole('heading', '1 von 2 Punkten', quiz())).toBeVisible()
        await expect(quiz()).toContainText('Bestanden')
      })

      await test.step('„Fehler wiederholen“: nur die falsche Aufgabe, mit eigenem Nenner', async () => {
        await button('Fehler wiederholen').click()
        await expect(position()).toHaveText('Lernen · Wiederholung · 1 von 1')
        await radio('Der Agent hat noch kein Ergebnis.').check()
        await button('Antwort prüfen').click()
        await button('Auswertung').click()
        await expect(byRole('heading', '1 von 1 Punkt', quiz())).toBeVisible()
      })

      await test.step('Versuche: der erste steht unverändert neben seiner Wiederholung', async () => {
        await history().getByText('Versuche (2)').click()
        await expect(history().getByRole('listitem')).toHaveText([
          'Versuch 1 · Lernen · 1 von 2 Punkten · Bestanden',
          'Versuch 2 · Wiederholung von Versuch 1 · 1 von 1 Punkt · Bestanden'
        ])
      })

      await test.step('„Neuer Versuch“ im Selbsttest: kein Hinweis, keine Rückmeldung vor der Abgabe', async () => {
        await button('Neuer Versuch').click()
        await radio('Selbsttest').check()
        await button('Quiz starten').click()
        await expect(position()).toHaveText('Selbsttest · 1 von 2')
        await expect(button('Hinweis anzeigen')).toHaveCount(0)
        await radio('Die Frage ist abgelehnt.').check()
        await button('Weiter').click()
        await button('Zurück').click()
        await expect(radio('Die Frage ist abgelehnt.')).toBeChecked()
        await expect(quiz()).not.toContainText('Lösung')
      })

      await test.step('Übersicht ohne zweite Antwort, „Abgeben“: „Antwort fehlt“ an der Aufgabe, „Ändern“ führt hin', async () => {
        await button('Weiter').click()
        await button('Zur Übersicht').click()
        await expect(quiz()).toContainText('1 Antwort fehlt')
        await button('Abgeben').click()
        await expect(alert()).toHaveText('Antwort fehlt')
        await quiz().getByRole('button', { name: 'Ändern' }).nth(1).click()
        await expect(position()).toHaveText('Selbsttest · 2 von 2')
      })

      await test.step('„1“, „Zur Übersicht“, „Abgeben“: „1 von 2 Punkten“, jetzt mit Lösung', async () => {
        await answerField().fill('1')
        await button('Zur Übersicht').click()
        await button('Abgeben').click()
        await expect(byRole('heading', '1 von 2 Punkten', quiz())).toBeVisible()
        await expect(quiz()).toContainText('Lösung')
      })

      await test.step('Im Profil drei Versuche; nach dem Neustart steht die Auswertung mit „Versuche (3)“', async () => {
        await expect.poll(async () => (await storedAttempts()).length).toBe(3)
        await openQuiz()
        await expect(byRole('heading', '1 von 2 Punkten', quiz())).toBeVisible()
        await expect(history()).toContainText('Versuche (3)')
      })
    })
  })
})
