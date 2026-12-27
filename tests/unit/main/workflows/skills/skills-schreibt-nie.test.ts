/**
 * Minimap schreibt nie beim Öffnen, beim Start oder bei einer Veröffentlichung (workflows/31): Veröffentlichen,
 * Auflisten, Öffnen und das Lesen des Skill-Zustands lassen `.claude/` und `.agents/` des Projekts unberührt.
 */
import { describe, expect, it } from 'vitest'
import { createWorkflowLibrary, createWorkflowSkills } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { writeBpmn } from '@src/shared/workflows/bpmn'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { memoryFiles } from '@tests/fakes/memory-files'
import lang from '@fixtures/workflows/skill/lang/definition.json'
import { targets, tokens } from './skills.testutil'

const ROOT = absolutePath('/projekt')
const SKILL_ORDNER = /^\.(claude|agents)\//

function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

function aufbau() {
  const { version: _, ...draft } = lang as unknown as WorkflowDefinition
  const metadata = { id: 'process', targetNamespace: 'urn:projekt', isExecutable: 'false' }
  const files = memoryFiles({ '.minimap/workflows/Review.bpmn': value(writeBpmn(draft, metadata)).text })
  const library = createWorkflowLibrary(files, ROOT)
  const published = async (id: string, version: string) => {
    const found = await library.version({ id, version })
    return 'reason' in found ? undefined : found.definition
  }
  const skills = createWorkflowSkills({ files, published }, ROOT)
  const veroeffentlichen = async (version: string) =>
    value(await library.publish({ ...value(await library.open({ file: 'Review.bpmn' })), version }))
  /** Alle Dateien unter `.claude/` und `.agents/` mit ihrem Inhalt. */
  const skillDateien = () =>
    Object.fromEntries(
      [...files.contents()]
        .filter(([path]) => SKILL_ORDNER.test(path))
        .map(([path, bytes]) => [path, new TextDecoder().decode(bytes)])
    )
  return { library, skills, veroeffentlichen, skillDateien }
}

describe('Minimap schreibt nie in die Skill-Ordner', () => {
  it('Veröffentlichen, Auflisten, Öffnen und Skill-Zustand legen weder .claude/ noch .agents/ an', async () => {
    const { library, skills, veroeffentlichen, skillDateien } = aufbau()
    await veroeffentlichen('v1')
    value(await library.list())
    value(await library.open({ file: 'Review.bpmn' }))
    for (const language of ['de', 'en'] as const) {
      const state = targets(await skills.status({ id: lang.id, version: 'v1', language }))
      expect(Object.keys(state).sort()).toEqual(['agents', 'claude'])
      expect(Object.values(state).map((target) => target.status.state)).toEqual(['missing', 'missing'])
    }
    expect(skillDateien()).toEqual({})
  })

  it('mit installiertem Skill bleiben beide Ordner beim Veröffentlichen von v2 und Lesen Byte für Byte gleich', async () => {
    const { library, skills, veroeffentlichen, skillDateien } = aufbau()
    await veroeffentlichen('v1')
    const request = { id: lang.id, version: 'v1', language: 'de' as const }
    await skills.write({ ...request, replace: false, targets: tokens(targets(await skills.status(request))) })
    const vorher = skillDateien()
    expect(Object.keys(vorher).some((path) => path.startsWith('.claude/'))).toBe(true)
    expect(Object.keys(vorher).some((path) => path.startsWith('.agents/'))).toBe(true)

    await veroeffentlichen('v2')
    value(await library.list())
    value(await library.open({ file: 'Review.bpmn' }))
    for (const language of ['de', 'en'] as const) {
      value(await skills.status({ id: lang.id, version: 'v2', language }))
      value(await skills.status({ id: lang.id, version: 'v1', language }))
    }
    expect(skillDateien()).toEqual(vorher)
  })
})
