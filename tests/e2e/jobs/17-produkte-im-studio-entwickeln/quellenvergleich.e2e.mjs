// Job 17, Use Case 14. Ein lokaler Quellstand ist kein bestandener Testlauf.
import { mkdir, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, byRole, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'
import { useStartState } from './ausgangslage.mjs'

const source = join(project, 'src', 'shared', 'studio')
const rule = join(source, 'marking-definition.ts')
nordlicht(({ openProject }) => {
  test.describe('Produkte im Studio entwickeln › Vergleichsstand prüfen', () => {
    useStartState()
    let placed = false
    test.afterEach(async () => {
      if (!placed) return
      await rm(rule, { force: true })
      for (const folder of [source, join(project, 'src', 'shared'), join(project, 'src')])
        await rmdir(folder).catch(() => undefined)
      placed = false
    })
    test('Nach einer externen Änderung bleibt der gespeicherte Vergleichsstand erhalten', async () => {
      await test.step('Lokale Beispielregel in Nordlicht prüfen', async () => {
        await mkdir(source, { recursive: true })
        await writeFile(rule, 'export const markingTable = { gap: 30 }', { flag: 'wx' })
        placed = true
        await openProject()
        await sidebarTab('studio').click()
        await byRole('button', 'Produktmodell').click()
        await byRole('button', 'Laufzeiten').click()
        await byRole('button', 'Quellen prüfen').click()
        await byRole('button', 'Als Vergleichsstand vormerken').click()
        await byRole('button', 'Änderungen speichern').click()
        await expect(find('span=Gespeichert · Fassung 1')).toBeVisible()
        await byRole('button', '← Zurück zum Studio').click()
      })
      await test.step('Außerhalb des Modells die Regel ändern und erneut vergleichen', async () => {
        await writeFile(rule, 'export const markingTable = { gap: 32 }')
        await byRole('button', 'Produktmodell').click()
        await byRole('button', 'Laufzeiten').click()
        await byRole('button', 'Quellen prüfen').click()
        await expect(find('div=Markierungsregel erneut testen.')).toBeVisible()
        await byRole('button', 'Erneut prüfen').click()
        await expect(find('div=Markierungsregel erneut testen.')).toBeVisible()
        await byRole('button', '← Zurück zum Studio').click()
      })
    })
  })
})
