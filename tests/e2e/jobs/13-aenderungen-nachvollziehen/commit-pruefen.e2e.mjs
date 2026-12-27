// Job 13 „Änderungen nachvollziehen“, Use Case 2 (job.md). git antwortet aus Aufzeichnungen
// (`git-antworten.json`, tests/fakes/platform.ts); echt sind IPC, Fenster und Fokus der Taste Esc.
import { Key, byRole, expect, keys, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, gitBar, gitToggle, main, topShort } from './ausgangslage.mjs'

const commitRow = () => byRole('button', /Karte zeichnen/, byRole('list', 'Verlauf von main', gitBar()))
const details = () => byRole('region', `Commit ${topShort}`, gitBar())
const changedFile = () => byRole('button', 'geändert karte.md 2 Zeilen hinzu, 1 weg', details())
const diffTitle = () => byRole('heading', 'karte.md', main())

nordlicht(({ openProject }) => {
  test.describe('Änderungen nachvollziehen › Einen Commit prüfen', () => {
    const { makeRepo } = useStartState()

    test('Nachricht, Autor und Diff eines Commits stehen da, Esc und ✕ führen zur Ansicht davor', async () => {
      await test.step('Umgebung Nordlicht als Repo auf main öffnen, Git-Leiste öffnen', async () => {
        await makeRepo()
        await openProject()
        await gitToggle().click()
        await expect(commitRow()).toHaveAttribute('aria-expanded', 'false')
      })

      await test.step('Commit „Karte zeichnen“ anklicken', async () => {
        await commitRow().click()
        await expect(details()).toContainText('Mit Legende.')
      })

      await test.step('Die Details nennen Autor und geänderte Datei', async () => {
        await expect(details()).toContainText('Ada Lovelace')
        await expect(changedFile()).toBeVisible()
      })

      await test.step('karte.md anklicken', async () => {
        await changedFile().click()
        await expect(diffTitle()).toBeVisible()
      })

      await test.step('Der Diff zeigt, was der Commit entfernt und hinzugefügt hat', async () => {
        await expect(byRole('row', 'Alte Zeile 2 entfernt alt', main())).toBeVisible()
        await expect(byRole('row', 'Neue Zeile 2 hinzugefügt neu', main())).toBeVisible()
        await expect(byRole('row', 'Neue Zeile 3 hinzugefügt Legende', main())).toBeVisible()
      })

      await test.step('Esc', async () => {
        await keys(Key.Escape)
        await expect(diffTitle()).not.toBeAttached()
        await expect(byRole('heading', 'Sessions', main())).toBeVisible()
      })

      await test.step('karte.md noch einmal anklicken', async () => {
        await changedFile().click()
        await expect(diffTitle()).toBeVisible()
      })

      await test.step('„Feld schließen“', async () => {
        await byRole('button', 'Feld schließen', main()).click()
        await expect(diffTitle()).not.toBeAttached()
        await expect(byRole('heading', 'Sessions', main())).toBeVisible()
      })
    })
  })
})
