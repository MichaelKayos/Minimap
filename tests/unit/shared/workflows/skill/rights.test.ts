/**
 * Rechte einer Aufgabe im Skill und in der portablen Projektion (cli-aufrufe/51, Q10): `workspace` und das
 * gespeicherte `edit` sind dasselbe Profil und verdrängen keine andere Einstellung.
 */
import { describe, expect, it } from 'vitest'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { portable } from '@src/shared/workflows/portable'
import { workflowSkill } from '@src/shared/workflows/skill'
import { definitionSettings, taskSettings } from '@src/shared/workflows/skill/read'

const box = { x: 0, y: 0, width: 100, height: 60 }
const own = { model: 'opus', timeout: 7, wait: { kind: 'timer', minutes: 5 }, completion: 'confirmation' }

const workflow = (rights: string): WorkflowDefinition => ({
  id: 'wf-r',
  name: 'Rechte',
  version: '1',
  settings: { rights, model: 'sonnet' },
  lanes: [],
  nodes: [
    { ...box, id: 's', kind: 'start' },
    {
      ...box,
      id: 'p',
      kind: 'prompt',
      name: 'Bauen',
      settings: { rights, model: 'opus', timeout: 7, prompt: 'Baue.', completion: 'confirmation' }
    },
    { ...box, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'f0', sourceId: 's', targetId: 'p' },
    { id: 'f1', sourceId: 'p', targetId: 'e' }
  ]
})

describe.each(['workspace', 'edit'])('Rechte „%s“', (rights) => {
  it('die Aufgabe behält Modell, Zeitlimit, Warten und Rechte', () => {
    const node = { ...box, id: 'p', kind: 'prompt', settings: { ...own, rights } } as WorkflowNode
    expect(taskSettings(node)).toMatchObject({ ...own, rights: 'workspace' })
    expect(definitionSettings(workflow(rights))).toMatchObject({ rights: 'workspace', model: 'sonnet' })
  })

  it('der Export als Skill nennt sie', () => {
    const skill = workflowSkill({ definition: workflow(rights), language: 'de', target: 'claude' })
    if ('reason' in skill) throw new Error(skill.reason)
    const text = skill.files.map((file) => file.text).join('\n')
    // Das Modell steht nie im Skill; der Export meldet, dass es entfällt.
    expect(skill.notes).toContainEqual({ kind: 'dropped', elementId: 'p', setting: 'model' })
    expect(text).toContain('7 Minuten')
    expect(text).toContain('Dateien ändern')
  })

  it('Export, Import und Vergleich nennen sie workspace', () => {
    const doc = portable(workflow(rights))
    expect(doc?.settings?.['rights']).toBe('workspace')
    expect(doc?.nodes[1]?.settings).toMatchObject({ rights: 'workspace', model: 'opus', timeout: 7 })
  })
})
