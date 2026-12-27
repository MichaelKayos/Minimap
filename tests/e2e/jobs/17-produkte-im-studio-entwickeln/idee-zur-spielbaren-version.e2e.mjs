// Job 17 „Produkte im Studio entwickeln“, Use Case 1 (job.md).
import { byRole, expect, find, test, waitUntil } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { withDialogs } from '../../support/shared.mjs'
import { useStartState } from './ausgangslage.mjs'
import { createFirstVersion, ideaInput, ideas, openIdeas, version } from './idee-und-research.mjs'

const idea = 'Datei verlassen, während noch ungespeicherte Änderungen vorliegen'
const feedback = 'Bitte ohne Rückfrage wechseln und den Entwurf behalten'
const insight = 'Gegenprobe mit zwei Dateien'
// Skripte in der Seite des Clickdummys (Gast des Studios), keine Selektoren der App.
const changeFile = "document.querySelector('#switch').click()"
const shownFile = "document.querySelector('h1').innerText"
const draft = "document.querySelector('textarea').value"

/**
 * Die Seite „Dateiwechsel v<version>“ im Studio: Entwurf eintippen und die Datei wechseln. Nur der im Fenster
 * eingehängte Gast zählt, auch wenn ein anderer Tab weiterlebt.
 */
async function play(number) {
  const id = await waitUntil(
    async () => {
      for (const guest of await host.browser.guests()) {
        if (!guest.url.startsWith('minimap-studio://page/')) continue
        if (!(await host.browser.act(guest.id, 'bounds'))) continue
        if ((await host.browser.run(guest.id, 'document.title')) === 'Dateiwechsel v' + number) return guest.id
      }
      return undefined
    },
    { timeoutMsg: 'Studio zeigt v' + number + ' nicht.' }
  )
  const run = (script) => host.browser.run(Number(id), script)
  await run(draft + " = 'Mein Entwurf'")
  await run(changeFile)
  return run
}

/** v1 fragt vor dem Wechsel nach und verwirft den Entwurf auf Wunsch. */
async function expectQuestion() {
  const run = await play(1)
  expect(await run(shownFile)).toBe('A.txt')
  expect(await run("document.querySelector('dialog[open]')?.innerText")).toContain('Entwurf verwerfen?')
  await run("document.querySelector('#discard').click()")
  expect(await run(shownFile)).toBe('B.txt')
  await run(changeFile)
  expect(await run(draft)).toBe('')
}

/** v2 wechselt ohne Rückfrage und hat den Entwurf beim Zurückwechseln wieder. */
async function expectRetainedDraft() {
  const run = await play(2)
  expect(await run(shownFile)).toBe('B.txt')
  expect(await run(draft)).toBe('')
  await run(changeFile)
  expect(await run(shownFile)).toBe('A.txt')
  expect(await run(draft)).toBe('Mein Entwurf')
}

nordlicht(({ openProject }) => {
  test.describe('Produkte im Studio entwickeln › Idee zur spielbaren Version entwickeln', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“ → Ansicht „Idee ausprobieren“, „Parallel recherchieren“ aus.
    // 2. Idee eingeben, „Parallel recherchieren“, „Clickdummy erstellen“, die Rückfrage erlauben → v1 im Studio fragt
    //    beim Dateiwechsel „Entwurf verwerfen?“; eine Rückfrage des Systems.
    // 3. Rückmeldung eintippen, die Erkenntnis der Recherche „Ins Feedback übernehmen“ → „Recherche abgeschlossen“,
    //    die Erkenntnis steht in der Rückmeldung.
    // 4. „Nächste Version erstellen“, die Rückfrage ablehnen → „Nicht freigegeben“, Rückmeldung und Verlauf unverändert.
    // 5. „Erneut versuchen“, die Rückfrage erlauben → v2 im Studio behält den Entwurf beim Dateiwechsel.
    // 6. Verlauf → „v1 → v2“ mit der Rückmeldung.
    // 7. „Version 1“ im Verlauf → v1 fragt wieder nach.
    // 8. „v1 → v2“ im Verlauf → v2 behält den Entwurf wieder.
    // Ersatzteile: Die Clickdummys und die Recherche liefert die Ersatz-CLI (`tests/fakes/studio-idea.ts`).
    test('Die Idee wird in v2 spielbar, und der Verlauf öffnet beide Versionen wieder', async () => {
      await withDialogs(async ({ message }) => {
        await test.step('Umgebung Nordlicht öffnen, Studio, „Idee ausprobieren“', async () => {
          await openProject()
          await openIdeas()
          await expect(byRole('checkbox', 'Parallel recherchieren', ideas())).not.toBeChecked()
        })

        await test.step('Idee eingeben, parallel recherchieren, Clickdummy erstellen und erlauben', async () => {
          await message.resolveWith(1)
          await byRole('checkbox', 'Parallel recherchieren', ideas()).check()
          await createFirstVersion(idea)
          await expectQuestion()
          expect(await message.calls()).toHaveLength(1)
        })

        await test.step('Rückmeldung eintippen und die Erkenntnis der Recherche übernehmen', async () => {
          await expect(find('strong=Recherche abgeschlossen', ideas())).toBeVisible()
          await ideaInput().fill(feedback)
          await byRole('button', 'Ins Feedback übernehmen', ideas()).click()
          await expect(ideaInput()).toHaveValue(feedback + '\n' + insight)
        })

        await test.step('Nächste Version erstellen und die Rückfrage ablehnen', async () => {
          await message.resolveWith(0)
          await byRole('button', 'Nächste Version erstellen', ideas()).click()
          await expect(find('p=Nicht freigegeben', ideas())).toBeVisible()
          await expect(ideaInput()).toHaveValue(feedback + '\n' + insight)
          await expect(version(1)).toBeVisible()
          await expect(version(2)).toHaveCount(0)
        })

        await test.step('Erneut versuchen und erlauben', async () => {
          await message.resolveWith(1)
          await byRole('button', 'Erneut versuchen', ideas()).click()
          await expectRetainedDraft()
        })

        await test.step('Der Verlauf zeigt v1 → v2 mit der Rückmeldung', async () => {
          await expect(version(2)).toContainText(feedback)
          await expect(version(2)).toHaveAttribute('aria-current', 'true')
        })

        await test.step('Version 1 im Verlauf öffnen', async () => {
          await version(1).click()
          await expect(version(1)).toHaveAttribute('aria-current', 'true')
          await expectQuestion()
        })

        await test.step('v1 → v2 im Verlauf öffnen', async () => {
          await version(2).click()
          await expect(version(2)).toHaveAttribute('aria-current', 'true')
          await expectRetainedDraft()
        })
      })
    })
  })
})
