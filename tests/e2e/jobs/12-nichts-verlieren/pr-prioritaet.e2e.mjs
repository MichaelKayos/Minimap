// Job 12 „Nichts verlieren“, Use Case 7. Der zweite Prozess lädt die Reihenfolge aus dem Profil.
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { goTo } from '../../support/shared.mjs'
import { usePullRequestRecords } from './ausgangslage.mjs'

const rank = (position, title) => byRole('button', `Rang ${position} · ${title}`)

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Nichts verlieren › Priorität von Pull Requests', () => {
    const prepare = usePullRequestRecords()
    /**
     * 1. Nordlicht mit zwei lokalen Entwürfen öffnen → beide stehen in der PR-Liste.
     * 2. Den zweiten PR vor den ersten ziehen → er steht auf Rang 1.
     * 3. App mit demselben Profil neu starten → die geänderte Reihenfolge bleibt sichtbar.
     */
    test('Der vorgezogene Pull Request bleibt nach dem Neustart auf Rang 1', async () => {
      test.setTimeout(120_000)
      await test.step('Lokale Entwürfe im Projekt öffnen', async () => {
        await prepare()
        await openProject()
        await goTo('pull-requests')
        await expect(rank(1, 'CSV-Export')).toBeVisible()
        await expect(rank(2, 'Exportvorschau')).toBeEnabled()
      })
      await test.step('Exportvorschau auf Rang 1 verschieben', async () => {
        await rank(2, 'Exportvorschau').dragTo(rank(1, 'CSV-Export'), { targetPosition: { x: 8, y: 3 } })
        await expect(rank(1, 'Exportvorschau')).toBeVisible()
        await expect(rank(2, 'CSV-Export')).toBeVisible()
      })
      await test.step('Neu starten und die gespeicherte Reihenfolge lesen', async () => {
        await restartAndOpenProject()
        await goTo('pull-requests')
        await expect(rank(1, 'Exportvorschau')).toBeVisible()
        await expect(rank(2, 'CSV-Export')).toBeVisible()
      })
    })
  })
})
