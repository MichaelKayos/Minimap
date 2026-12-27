/**
 * Konformitätssuite für Adapter des Ports `ImportPlanner` (workflow-board/60):
 * Der Worker-Adapter und der Ersatz im selben Prozess rechnen dasselbe wie die
 * reinen Funktionen und geben eine Quelle nach `release` frei.
 */
import { describe, expect, it } from 'vitest'
import type { ImportPlanner } from '../../src/main/ports/import-planner'
import { planImport } from '../../src/shared/workflow/import/plan'
import { importPreview } from '../../src/shared/workflow/import/preview'
import { surveyImport } from '../../src/shared/workflow/import/survey'
import { defaultImportMapping } from '../../src/shared/workflow/import/survey-model'

const files = [
  { path: 'Epic.md', text: '---\ntype: Epic\n---\nE' },
  { path: 'Feature.md', text: '---\ntype: Feature\nparent: "[[Epic]]"\n---\nF' },
  { path: 'PBI.md', text: '---\ntype: PBI\nparent: "[[Feature]]"\nstatus: Done\n---\nP' }
]
const existing = { featureFolders: [], epics: [], importedFrom: [] }
const labels = { withoutFeature: 'Ohne Feature' }

export function importPlannerConformance(name: string, create: () => ImportPlanner): void {
  describe(`ImportPlanner (${name})`, () => {
    it('Übersicht, Vorschau und Plan wie die reinen Funktionen', async () => {
      const source = await create().open(files)
      if ('reason' in source) throw new Error(source.reason)
      const survey = surveyImport(files)
      expect(await source.survey()).toEqual(survey)
      expect(await source.survey({ ...survey.fields, type: 'kind' })).toEqual(
        surveyImport(files, { ...survey.fields, type: 'kind' })
      )
      const args = { mapping: defaultImportMapping(survey), existing, labels }
      const plan = planImport({ files, ...args })
      expect(await source.plan(args)).toEqual(plan)
      expect(await source.preview(args)).toEqual('reason' in plan ? plan : importPreview(plan))
      source.release()
    })

    it('nach release antwortet die Quelle mit failed, andere Quellen bleiben', async () => {
      const planner = create()
      const first = await planner.open(files)
      const second = await planner.open(files)
      if ('reason' in first || 'reason' in second) throw new Error('nicht geöffnet')
      first.release()
      expect(await first.survey()).toEqual({ reason: 'failed' })
      expect(await second.survey()).toEqual(surveyImport(files))
      second.release()
      const again = await planner.open(files)
      expect('reason' in again).toBe(false)
    })
  })
}
