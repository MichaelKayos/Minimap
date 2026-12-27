/**
 * Skill eines archivierten Workflows (workflows/32, S16) gegen die echte Bibliothek: Archivieren trifft nur den
 * Entwurf; die veröffentlichte Fassung bleibt gültig, ihr Skill also lesbar, aktualisierbar und entfernbar.
 */
import { describe, expect, it } from 'vitest'
import { createWorkflowLibrary, createWorkflowSkills } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { writeBpmn } from '@src/shared/workflows/bpmn'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { memoryFiles } from '@tests/fakes/memory-files'
import lang from '@fixtures/workflows/skill/lang/definition.json'
import { results, targets, tokens } from './skills.testutil'

const ROOT = absolutePath('/projekt')
function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

describe('Skill eines archivierten Workflows', () => {
  it('Archivieren trifft nur den Entwurf: die Fassung bleibt, ihr Skill aktuell und entfernbar', async () => {
    const { version: _, ...draft } = lang as unknown as WorkflowDefinition
    const metadata = { id: 'process', targetNamespace: 'urn:projekt', isExecutable: 'false' }
    const files = memoryFiles({ '.minimap/workflows/Review.bpmn': value(writeBpmn(draft, metadata)).text })
    const library = createWorkflowLibrary(files, ROOT)
    const published = async (id: string, version: string) => {
      const found = await library.version({ id, version })
      return 'reason' in found ? undefined : found.definition
    }
    const skills = createWorkflowSkills({ files, published }, ROOT)
    value(await library.publish({ ...value(await library.open({ file: 'Review.bpmn' })), version: 'v1' }))
    const request = { id: lang.id, version: 'v1', language: 'de' as const }
    await skills.write({ ...request, replace: false, targets: tokens(targets(await skills.status(request))) })
    value(await library.archive({ ...value(await library.open({ file: 'Review.bpmn' })), archived: true }))
    const { items } = value(await library.list())
    expect(items.map((item) => [item.version ?? null, item.archived])).toEqual(
      expect.arrayContaining([
        [null, true],
        ['v1', false]
      ])
    )
    const state = targets(await skills.status(request))
    expect(state['agents']?.status).toEqual({ state: 'current' })
    const removes = Object.values(state).map(({ target, folder, removeToken }) => ({
      target,
      folder,
      token: removeToken
    }))
    expect(results(await skills.remove({ id: lang.id, replace: false, targets: removes }))).toEqual({
      claude: 'ok',
      agents: 'ok'
    })
  })
})
