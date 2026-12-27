// Job 07 „Backlog steuern“, Use Case 12 (job.md). Echt sind das Ziehen im Fenster und `.minimap/workflow.json`
// auf der Platte; Tastatur, Menü, Zurückspringen und „lokal gespeichert“ prüft
// tests/unit/renderer/src/components/workflow/FeatureList.priority.test.ts.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, innerText, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import { backlog, openBacklog, useStartState } from './ausgangslage.mjs'

const configFile = join(project, '.minimap', 'workflow.json')
const epic = (id, title) => ({ id, title, description: '', features: [] })
/** Die Karte eines Epics im Feature Backlog, über ihren Titel. */
const epicCard = (title) => find(`button*=${title}`, backlog())
const savedEpics = async () => JSON.parse(await readFile(configFile, 'utf8')).epics?.map(({ id }) => id)

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Backlog ordnen', () => {
    useStartState()

    // 1. `.minimap/workflow.json` mit den Epics „Wegenetz“ und „Dorfleben“, Umgebung Nordlicht öffnen,
    //    „Feature Backlog“ → Wegenetz vor Dorfleben.
    // 2. „Dorfleben“ auf die obere Hälfte von „Wegenetz“ ziehen → Dorfleben vor Wegenetz.
    // 3. `workflow.json` → `epics` in der neuen Reihenfolge.
    test('Die gezogene Reihenfolge der Epics steht in .minimap/workflow.json', async () => {
      await test.step('Umgebung Nordlicht öffnen, „Feature Backlog“ wählen', async () => {
        await mkdir(join(project, '.minimap'), { recursive: true })
        await writeFile(
          configFile,
          JSON.stringify({ version: 1, epics: [epic('wegenetz', 'Wegenetz'), epic('dorfleben', 'Dorfleben')] })
        )
        await openProject()
        await openBacklog()
        await expect(backlog()).toContainText(/Wegenetz[\s\S]*Dorfleben/, innerText)
      })

      await test.step('„Dorfleben“ vor „Wegenetz“ ziehen', async () => {
        // Die obere Hälfte des Ziels heißt davor.
        await epicCard('Dorfleben').dragTo(epicCard('Wegenetz'), { targetPosition: { x: 24, y: 4 } })
        await expect(backlog()).toContainText(/Dorfleben[\s\S]*Wegenetz/, innerText)
      })

      await test.step('Die Reihenfolge steht in workflow.json', async () => {
        await expect.poll(savedEpics).toEqual(['dorfleben', 'wegenetz'])
      })
    })
  })
})
