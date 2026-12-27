// Job 07 „Backlog steuern“, Use Case 5 (job.md).
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { useStartState, cardTitle, details, fileMatches, openBoard, ticket } from './ausgangslage.mjs'

const references = () => byRole('region', 'Dateireferenzen', details())
const file = ticket('02-zwei.md')

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Datei an ein Ticket hängen', () => {
    useStartState()

    test('README.md hängt als Referenz am Ticket und öffnet sich in der Vorschau', async () => {
      await test.step('Umgebung Nordlicht öffnen, Board Alpha, Bereich „Dateien“', async () => {
        await openProject()
        await openBoard()
        // Das Board bleibt im Hauptbereich stehen, die Seitenleiste zeigt den Explorer.
        await sidebarTab('explorer').click()
        await expect(byRole('treeitem', 'README.md')).toBeVisible()
      })

      await test.step('Ticket „Zwei“ öffnen', async () => {
        await cardTitle('Zwei').click()
        await expect(references()).toContainText('0 verknüpft')
      })

      await test.step('README.md aus dem Explorer aufs Ticket ziehen', async () => {
        await byRole('treeitem', 'README.md').dragTo(references())
        await expect(references()).toContainText('1 verknüpft')
      })

      await test.step('Die Referenz steht in der Datei', async () => {
        await fileMatches(file, (text) => text.includes('references: ["README.md"]\n'))
      })

      await test.step('„Pfad eingeben …“: docs/fehlt.md hinzufügen', async () => {
        await byRole('button', 'Pfad eingeben …', references()).click()
        await byRole('textbox', 'Pfad im Ordner', references()).fill('docs/fehlt.md')
        await byRole('button', 'Hinzufügen', references()).click()
        // Eine Datei, die es nicht gibt, trägt das Wort „fehlt“.
        await expect(find('li*=docs/fehlt.md', references())).toContainText('fehlt')
      })

      await test.step('Die Referenz auf docs/fehlt.md entfernen', async () => {
        await byRole('button', 'Dateireferenz docs/fehlt.md entfernen', references()).click()
        await fileMatches(file, (text) => text.includes('references: ["README.md"]\n'))
      })

      await test.step('Referenz README.md öffnen', async () => {
        await find('button*=README.md', references()).click()
        await expect(find('[aria-label="Inhalt der Datei"]')).toBeVisible()
      })
    })
  })
})
