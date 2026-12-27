// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 12 (job.md, agent-driven-interactions/18, Fund aus 05: Die Leiste
// „Markierungen“ lag über der Fußzeile des Rahmens und nahm „Senden“ den Mausklick). Die Frage kommt als Kurztyp
// `choice` mit drei Markierungen (Ereignisse `feedback`) aus `interactions.json` im Profil. Das Fenster der E2E ist
// niedrig (window-size.mjs): Rahmen und Rückmeldung passen nicht übereinander, ohne dass einer nachgibt. Markieren,
// Liste und Leiste im Einzelnen prüfen InteractionFeedback.test.ts und InteractionMarkers.test.ts, die gewählte
// Option nach dem Senden QuickChoice.test.ts.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { storedQuestion, writeDecisions } from '../../support/decisions.mjs'
import { removeDecisions, sessionId, useStartState } from './ausgangslage.mjs'

const id = 'markiert-1'
const choice = {
  type: 'choice',
  question: 'Welche Variante?',
  options: [
    { id: 'a', label: 'Variante A' },
    { id: 'b', label: 'Variante B' }
  ]
}
/** Eine Markierung der ganzen Seite, wie der Rahmen sie als Ereignis `feedback` speichert. */
const marker = (sequence) => ({
  contract: 1,
  interactionId: id,
  version: 1,
  sequence,
  eventId: `${id}-m${sequence}`,
  kind: 'feedback',
  payload: { anchor: 'page', comment: `Markierung ${sequence}: bitte prüfen` }
})

/** Die Frage der wartenden Session als Kurztyp mit drei Markierungen im Speicher. */
function markedQuestion() {
  const record = storedQuestion(id, sessionId(1), { title: 'Variante wählen' })
  const revisions = record.revisions.map((revision) => ({
    ...revision,
    interaction: { ...revision.interaction, level: 'quick', content: choice, events: [1, 2, 3].map(marker) }
  }))
  return { ...record, revisions }
}

const decisionsFile = join(e2eRoot, 'profile', 'interactions.json')
const eventsOf = async () => {
  const file = JSON.parse(await readFile(decisionsFile, 'utf8'))
  return Object.values(file.environments)[0].interactions[id].revisions.at(-1).interaction.events
}

const main = () => page().getByRole('main')
const frame = () => byRole('region', 'Variante wählen', main())
const feedback = () => byRole('region', 'Markierungen', main())
const send = () => byRole('button', /^Senden/, frame())

/** Ob ein Mausklick in die Mitte von `locator` das Element selbst trifft und nicht etwas, das darüber liegt. */
async function hitAtCenter(locator) {
  await locator.scrollIntoViewIfNeeded()
  return locator.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
    return hit !== null && element.contains(hit)
  })
}

/** Unterkante von `upper` bis Oberkante von `lower` in CSS-Pixeln; negativ heißt, sie überlappen. */
async function gapBetween(upper, lower) {
  const [top, bottom] = [await upper.boundingBox(), await lower.boundingBox()]
  return (bottom?.y ?? 0) - ((top?.y ?? 0) + (top?.height ?? 0))
}

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Eine markierte Frage beantworten', () => {
    useStartState()
    test.afterEach(removeDecisions)
    test.afterAll(async () => {
      // Der Speicher hält die gelesenen Fragen bis zum Ende der App; die nächsten Fälle sollen keine sehen.
      await restartApp()
    })

    // 1. Der Agent fragt „Welche Variante?“, drei Markierungen → unter dem Rahmen „Markierungen“ mit drei Einträgen.
    // 2. „Variante B“ → „Senden“ frei; die Rückmeldung beginnt unter „Senden“, der Klick trifft den Knopf.
    // 3. „Senden“ mit der Maus → im Profil genau eine Antwort `b` nach den drei Markierungen.
    // 4. → „Gesendet“ unter der Wahl, „Variante B“ bleibt gewählt; die Rückmeldung beginnt darunter.
    test('„Senden“ bleibt neben den Markierungen klickbar, die Wahl steht nach dem Senden', async () => {
      await test.step('Der Agent fragt mit drei Markierungen: „Markierungen“ unter dem Rahmen', async () => {
        await writeDecisions({ [id]: markedQuestion() })
        await restartAndOpenProject()
        await byRole('button', /^Entscheidungen/, main()).click()
        await byRole('navigation', 'Fragen', main())
          .getByRole('button', { name: /^Variante wählen/ })
          .click()
        await expect(feedback().getByRole('listitem')).toHaveCount(3)
      })

      await test.step('„Variante B“: „Senden“ frei, die Rückmeldung liegt darunter, der Klick trifft den Knopf', async () => {
        await byRole('radio', /Variante B/, frame()).check()
        await expect(send()).toBeEnabled()
        expect(await gapBetween(send(), feedback())).toBeGreaterThanOrEqual(0)
        expect(await hitAtCenter(send())).toBe(true)
      })

      await test.step('„Senden“ mit der Maus: im Profil genau eine Antwort „b“ nach den Markierungen', async () => {
        await send().click()
        await expect
          .poll(async () => (await eventsOf()).map((event) => event.kind))
          .toEqual(['feedback', 'feedback', 'feedback', 'answer'])
        expect((await eventsOf()).at(-1).payload).toEqual({ optionId: 'b' })
      })

      await test.step('Danach: „Gesendet“, „Variante B“ bleibt gewählt, die Rückmeldung beginnt darunter', async () => {
        const sent = frame().getByText('Gesendet', { exact: true })
        await expect(sent).toBeVisible()
        await expect(byRole('radio', /Variante B/, frame())).toBeChecked()
        await expect(byRole('radio', /Variante B/, frame())).toBeDisabled()
        expect(await gapBetween(sent, feedback())).toBeGreaterThanOrEqual(0)
      })
    })
  })
})
