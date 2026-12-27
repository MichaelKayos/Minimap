// Job 17 „Produkte im Studio entwickeln“, Use Case 2 (job.md).
import { host } from '../../support/driver.mjs'
import { byRole, expect, find, inPage, page, test, waitUntil } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab, withDialogs } from '../../support/shared.mjs'
import { useStartState } from './ausgangslage.mjs'

const idea = 'Ideen direkt im Arbeitsfluss festhalten'
const changed = 'Ideen beim Wechsel festhalten'
const answer = 'Erster Versuch mit der schmalen Ansicht'

/** „Idee ausarbeiten“ im Studio in der Seitenleiste; die Titelleiste hat den Knopf nicht mehr (erweiterungen/31). */
const studioButton = () => byRole('button', 'Idee ausarbeiten', byRole('complementary', 'Seitenleiste'))
/** Reiter Studio, „Idee ausarbeiten“: der einzige Einstieg ins Interview. */
async function openInterview() {
  await sidebarTab('studio').click()
  await studioButton().click()
}
/** Das Eingabefeld des Interviews: erst für die Idee, im Gespräch für die Antwort. */
const input = () => byRole('textbox', /^(Beschreibe deine Idee|Deine Antwort) …$/, find('main'))
/** Der Gesprächsverlauf des Interviews, ein Protokoll ohne eigenen Namen. */
const conversation = () => page().getByRole('log')
/** Der Feature-Entwurf neben dem Gespräch. */
const draft = () =>
  page()
    .getByRole('complementary')
    .filter({ has: page().getByRole('heading', { name: 'Feature-Entwurf', exact: true }) })

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Produkte im Studio entwickeln › Ideation-Interview führen', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen, im schmalen Fenster Studio, „Idee ausarbeiten“ → das Interview mit
    //    fokussiertem Eingabefeld, „Senden“ ganz sichtbar, nichts läuft seitlich über; das Studio in der Seitenleiste.
    // 2. Idee eingeben, Enter, die Rückfrage ablehnen → die Idee steht lokal im Feature-Entwurf.
    // 3. „Erneut versuchen“, die Rückfrage erlauben → „Welche Richtung möchtest du verfolgen?“ im Gespräch.
    // 4. „Später sortieren“ antworten → „Was ist heute das Problem?“, ohne weitere Rückfrage (zwei insgesamt).
    // 5. Antwort eintippen, Abschnitt „Idee“ bearbeiten und speichern → der Entwurf zeigt die neue Idee, die Antwort
    //    bleibt im Eingabefeld.
    // 6. App neu starten, Studio, „Idee ausarbeiten“, das Interview fortsetzen → Entwurf, Gespräch und ungesendete Antwort
    //    sind wieder da.
    // Ersatzteile: Die Fragen des Interviews liefert die Ersatz-CLI (`tests/fakes/studio-idea.ts`).
    test('Das Interview geht nach dem Neustart mit Entwurf, Gespräch und ungesendeter Antwort weiter', async () => {
      await test.step('Umgebung Nordlicht öffnen, im schmalen Fenster „Idee ausarbeiten“', async () => {
        await openProject()
        await host.viewport.set(1030, 820)
        await waitUntil(() => inPage(() => window.innerWidth === 1030 && window.innerHeight === 820))
        await openInterview()
        await expect(input()).toBeFocused()
        await expect(byRole('button', 'Idee ausarbeiten', byRole('complementary', 'Seitenleiste'))).toBeVisible()
        const send = byRole('button', 'Senden', find('main'))
        await expect(send).toBeVisible()
        await expect(send).toBeInViewport({ ratio: 1 })
        // ohne Namen: Die Spalten des Interviews sind ein Layout-Container ohne Rolle.
        const columns = find('.studio-interview .conversation')
        expect(await columns.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(false)
        await host.viewport.clear()
      })

      await withDialogs(async ({ message }) => {
        await test.step('Idee eingeben, Enter, die Rückfrage ablehnen', async () => {
          await message.resolveWith(0)
          await input().fill(idea)
          await input().press('Enter')
          await expect(draft()).toContainText(idea)
          await expect(byRole('button', 'Erneut versuchen', find('main'))).toBeVisible()
        })

        await test.step('„Erneut versuchen“ und erlauben', async () => {
          await message.resolveWith(1)
          await byRole('button', 'Erneut versuchen', find('main')).click()
          await expect(conversation()).toContainText('Welche Richtung möchtest du verfolgen?')
        })

        await test.step('„Später sortieren“ antworten', async () => {
          await input().fill('Später sortieren')
          await input().press('Enter')
          await expect(conversation()).toContainText('Was ist heute das Problem?')
          expect(await message.calls()).toHaveLength(2)
        })
      })

      await test.step('Antwort eintippen, Abschnitt „Idee“ bearbeiten und speichern', async () => {
        await input().fill(answer)
        await byRole('button', 'Idee', draft()).click()
        const editor = byRole('dialog', 'Idee')
        await byRole('textbox', 'Idee', editor).fill(changed)
        await byRole('button', 'Speichern', editor).click()
        await expect(editor).toHaveCount(0)
        await expect(draft()).toContainText(changed)
        await expect(input()).toHaveValue(answer)
      })

      await test.step('App neu starten, „Idee ausarbeiten“, das Interview fortsetzen', async () => {
        await restartAndOpenProject()
        await openInterview()
        await byRole('button', new RegExp(`^${changed}`), find('main')).click()
        await expect(draft()).toContainText(changed)
        await expect(conversation()).toContainText(idea)
        await expect(input()).toHaveValue(answer)
      })
    })
  })
})
