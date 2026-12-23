import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { scratch, ticket, ticketTwo, useStartState } from './ausgangslage.mjs'

nordlicht(({ openProject }) => {
  useStartState()
  test.describe('Backlog steuern › Projektbezug im Studio nachlesen', () => {
    // 1. Projektkarte im Ribbon öffnen, Alpha erscheint.
    // 2. Feature öffnen, Regel lesen, zur gewählten Karte zurückkehren.
    // 3. Im Nahbereich dieselbe Regel am Ticket öffnen, danach bleibt der Fokus erhalten.
    // 4. Fehlenden Bezug am anderen Ticket sehen. Beide Dateien bleiben unverändert.
    test('Eine Regel über Feature und Ticket öffnen und zur Auswahl zurückkehren', async () => {
      const spec = join(scratch, 'alpha', 'spec.md')
      const entry = ticket('02-zwei.md')
      const front = '---\nstudio: "studio:assignTarget"\n---\n'
      const feature = front + '# Alpha\n'
      const text = front + ticketTwo
      await writeFile(spec, feature)
      await writeFile(entry, text)
      await openProject()
      const featureButton = find('[data-id="feature:alpha"]')
      const open = byRole('button', 'Im Studio öffnen')
      const details = find('[data-entry="studio:assignTarget"]')
      const back = byRole('button', '← Zurück zur Projektkarte')
      await test.step('Projektkarte öffnen', async () => {
        await sidebarTab('projectMap').click()
        await expect(featureButton).toBeVisible()
      })
      await test.step('Feature im Studio nachlesen und zurückkehren', async () => {
        await featureButton.click()
        await open.click()
        await expect(details).toContainText('Ziel zuordnen')
        await back.click()
        await expect(featureButton).toHaveAttribute('aria-pressed', 'true')
      })
      await test.step('In der Nahansicht dieselbe Regel öffnen', async () => {
        await byRole('button', 'Nah').click()
        const current = find('[data-id="alpha/02"]')
        await current.click()
        await open.click()
        await expect(details).toContainText('Ziel zuordnen')
        await back.click()
        await expect(current).toHaveAttribute('aria-pressed', 'true')
        await expect(open).toBeFocused()
      })
      await test.step('Lücke anzeigen und Dateien prüfen', async () => {
        await find('[data-id="alpha/03"]').click()
        await open.click()
        await expect(byRole('complementary', 'Drei')).toContainText('noch keine Funktion')
        expect(await readFile(spec, 'utf8')).toBe(feature)
        expect(await readFile(entry, 'utf8')).toBe(text)
      })
    })
  })
})
