// Job 07 „Backlog steuern“, Use Case 13 (job.md). Echt sind der Klick im Fenster, IPC und die `spec.md` der
// Features auf der Platte samt Dateiwächter; „n/m“, gesperrte Schalter, Zurückspringen und Fehlertexte prüft
// tests/unit/renderer/src/components/workflow/FeatureList.autopilot.test.ts.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import { backlog, openBacklog, scratch, useStartState } from './ausgangslage.mjs'

const configFile = join(project, '.minimap', 'workflow.json')
const spec = (id) => join(scratch, id, 'spec.md')
/** Zwei Features im Epic „Wegenetz“; `useStartState` löscht `.scratch` und `.minimap` vor jeder Journey. */
const members = [
  { id: 'pfade', title: 'Pfade' },
  { id: 'bruecken', title: 'Brücken' }
]
const marked = async () =>
  Promise.all(members.map(async ({ id }) => /^autopilot: true$/m.test(await readFile(spec(id), 'utf8'))))

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Features dem Autopilot geben', () => {
    useStartState()

    // 1. `.minimap/workflow.json` mit dem Epic „Wegenetz“, zwei Features mit `epic: wegenetz`, Umgebung Nordlicht
    //    öffnen, „Feature Backlog“ → Schalter „Autopilot Wegenetz“ aus.
    // 2. Schalter „Autopilot Wegenetz“ klicken → an.
    // 3. Die `spec.md` beider Features → `autopilot: true`.
    // 4. Epic „Wegenetz“ öffnen → die Schalter „Autopilot Pfade“ und „Autopilot Brücken“ an.
    test('Der Schalter am Epic markiert alle seine Features in ihrer spec.md', async () => {
      await test.step('Umgebung Nordlicht öffnen, „Feature Backlog“ wählen', async () => {
        await mkdir(join(project, '.minimap'), { recursive: true })
        await writeFile(
          configFile,
          JSON.stringify({ version: 1, epics: [{ id: 'wegenetz', title: 'Wegenetz', description: '', features: [] }] })
        )
        for (const { id, title } of members) {
          await mkdir(join(scratch, id), { recursive: true })
          await writeFile(spec(id), `---\nepic: "wegenetz"\n---\n# ${title}\n`)
        }
        await openProject()
        await openBacklog()
        await expect(byRole('switch', 'Autopilot Wegenetz', backlog())).toHaveAttribute('aria-checked', 'false')
      })

      await test.step('Schalter „Autopilot Wegenetz“ einschalten', async () => {
        await byRole('switch', 'Autopilot Wegenetz', backlog()).click()
        await expect(byRole('switch', 'Autopilot Wegenetz', backlog())).toHaveAttribute('aria-checked', 'true')
      })

      await test.step('Beide Features tragen autopilot: true in ihrer spec.md', async () => {
        await expect.poll(marked).toEqual([true, true])
      })

      await test.step('Im Epic sind die Schalter beider Features an', async () => {
        await find('button*=Wegenetz', backlog()).click()
        for (const { title } of members) {
          await expect(byRole('switch', `Autopilot ${title}`)).toHaveAttribute('aria-checked', 'true')
        }
      })
    })
  })
})
