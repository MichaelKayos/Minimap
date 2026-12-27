import { describe, expect, it } from 'vitest'
import { validateWorkflow } from '@src/shared/workflows/validation'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { workflowSkill, type WorkflowSkill } from '@src/shared/workflows/skill'
import { expectedPath, skillCases } from './fixture.testutil'

const known: Record<string, string> = { 'wf-doku': 'doku-aktualisieren' }

function build(definition: unknown, language: 'de' | 'en', target: 'claude' | 'agents'): WorkflowSkill {
  const skill = workflowSkill({
    definition,
    language,
    target,
    calledSkill: (id) => known[id],
    standards: ['AGENTS.md']
  })
  if ('reason' in skill) throw new Error(skill.reason)
  return skill
}

describe('Fixtures je Elementart', () => {
  it('hat Fälle', () => {
    expect(skillCases.length).toBeGreaterThanOrEqual(8)
  })

  it.each(skillCases)('%s ist eine gültige veröffentlichte Fassung', (_, definition) => {
    expect(validateWorkflow(definition as WorkflowDefinition).findings).toEqual([])
  })

  it.each(skillCases)('%s ergibt die erwarteten Dateien (de)', async (name, definition) => {
    for (const file of build(definition, 'de', 'agents').files)
      await expect(file.text).toMatchFileSnapshot(expectedPath(name, 'de', file.path))
  })

  it.each(skillCases.filter(([name]) => name === 'projekt-aufsetzen' || name === 'rueckfrage'))(
    '%s ergibt die erwarteten Dateien (en)',
    async (name, definition) => {
      for (const file of build(definition, 'en', 'agents').files)
        await expect(file.text).toMatchFileSnapshot(expectedPath(name, 'en', file.path))
    }
  )
})
