// Der Projekt-Workflow .minimap/workflows/pr-lebenszyklus.bpmn: freie Stufen um eine Drehscheibe, je ein Skill, Entscheidungen bei Menschen;
// vor jeder Wahl holt ein Agent den Stand von main und fragt, wie es weitergeht.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readBpmn } from '@src/shared/workflows/bpmn'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { startWorkflow } from '@src/shared/workflows/engine'
import { next, ok, ref } from '../engine/graph.testutil'

function definition() {
  const read = readBpmn(readFileSync(join(process.cwd(), '.minimap', 'workflows', 'pr-lebenszyklus.bpmn'), 'utf8'))
  if ('reason' in read) throw new Error(read.reason)
  return read.definition
}

const HUB = 'wahl'
const GATEWAY = 'wohin'
const BACK = 'zurueck'
const FETCH = 'holen'
const INTERVIEW = 'interview'
const STAGES = ['ideation', 'design', 'refinement', 'in-development', 'in-review']

function target(value: string) {
  const flow = definition().flows.find((f) => f.sourceId === GATEWAY && f.condition === `${HUB}.ziel == "${value}"`)
  return flow?.targetId
}

describe('Projekt-Workflow PR-Lebenszyklus', () => {
  it('ist ein Entwurf und besteht die Modellprüfung ohne Befund', () => {
    expect(definition().version).toBeUndefined()
    expect(validateWorkflow(definition()).findings).toEqual([])
  })

  it('nennt je Schritt seinen Skill', () => {
    const skills = definition().nodes.flatMap((n) =>
      typeof n.settings?.['skill'] === 'string' ? [n.settings['skill']] : []
    )
    expect(skills).toEqual([
      'start-pr',
      'continue-pr',
      'continue-pr',
      'ready-for-orchestrator',
      'implement-feature',
      'prepare-pr-review',
      'ready-for-feedback-pr',
      'block-pr',
      'prove-pr-done'
    ])
  })

  it('erreicht von der Drehscheibe jede Stufe, und jede Stufe setzt sich mit stage-pr und führt zurück', () => {
    const { nodes, flows } = definition()
    expect(flows).toContainEqual(expect.objectContaining({ sourceId: HUB, targetId: GATEWAY }))
    for (const [index, stage] of STAGES.entries()) {
      const id = target(stage)
      const task = nodes.find((n) => n.id === id)
      expect(task?.settings?.['prompt']).toContain('`stage-pr ' + stage + '`')
      expect(flows.find((f) => f.sourceId === GATEWAY && f.targetId === id)?.name).toBe(`${index + 1} ${stage}`)
      expect(flows.filter((f) => f.sourceId === id).map((f) => f.targetId)).toEqual([BACK])
    }
  })

  it('holt nach dem Start und auf jedem Rückweg erst den Stand von main und fragt, bevor die Stufe gewählt wird', () => {
    const { nodes, flows } = definition()
    const into = (id: string) => flows.filter((f) => f.targetId === id).map((f) => f.sourceId)
    const out = (id: string) => flows.filter((f) => f.sourceId === id).map((f) => [f.targetId, f.condition])
    expect(into(FETCH)).toEqual(['starten', BACK])
    expect(out('starten')).toEqual([[FETCH, undefined]])
    expect(out(BACK)).toEqual([[FETCH, undefined]])
    expect(out(FETCH)).toEqual([[INTERVIEW, undefined]])
    expect(out(INTERVIEW)).toEqual([[HUB, undefined]])
    expect(into(HUB)).toEqual([INTERVIEW])
    for (const id of [FETCH, INTERVIEW]) {
      const task = nodes.find((n) => n.id === id)
      expect(task?.kind).toBe('prompt')
      expect(task?.settings?.['skill']).toBe('continue-pr')
    }
    expect(nodes.find((n) => n.id === FETCH)?.name).toBe('Stand von main holen')
    expect(nodes.find((n) => n.id === INTERVIEW)?.name).toBe('Wie weiter? (Interview)')
  })

  it('erreicht Zwischenstand und Blocker jederzeit, ohne die Stufe zu ändern', () => {
    const { nodes, flows } = definition()
    for (const [value, skill] of [
      ['feedback', 'ready-for-feedback-pr'],
      ['blocked', 'block-pr']
    ] as const) {
      const task = nodes.find((n) => n.id === target(value))
      expect(task?.settings?.['skill']).toBe(skill)
      expect(task?.settings?.['prompt']).not.toContain('stage-pr')
      expect(flows.filter((f) => f.sourceId === task?.id).map((f) => f.targetId)).toEqual([BACK])
    }
  })

  it('verlässt die Drehscheibe über Fertig belegen und Urteil zum Merge, sonst zurück', () => {
    const { nodes, flows } = definition()
    const next = (id: string) => flows.filter((f) => f.sourceId === id).map((f) => [f.targetId, f.condition])
    expect(target('done')).toBe('abnahme')
    expect(flows.find((f) => f.targetId === 'abnahme')?.name).toBe('6 done')
    expect(next('abnahme')).toEqual([['urteil', undefined]])
    expect(next('urteil')).toEqual([['belegt', undefined]])
    expect(next('belegt')).toEqual([
      ['mergen', 'urteil.fertig == true'],
      [BACK, undefined]
    ])
    expect(next('mergen')).toEqual([['ende', undefined]])
    expect(nodes.find((n) => n.id === 'ende')?.kind).toBe('end')
  })

  it('verzweigt nur an Ergebnissen von Menschen, mit genau einem Rückweg ohne Bedingung', () => {
    const { nodes, flows } = definition()
    const humans = nodes.filter((n) => n.kind === 'human')
    expect(humans.map((n) => n.name)).toEqual(['Nächste Stufe wählen', 'Urteil freigeben', 'Mergen'])
    const fromGateway = flows.filter((f) => f.sourceId === GATEWAY)
    const conditions = fromGateway.flatMap((f) => (f.condition ? [f.condition] : []))
    expect(new Set(conditions).size).toBe(conditions.length)
    expect(conditions).toHaveLength(STAGES.length + 3)
    expect(fromGateway.filter((f) => !f.condition).map((f) => f.targetId)).toEqual([BACK])
    const decided = flows.flatMap((f) => (f.condition ? [f.condition.split('.')[0]] : []))
    expect(decided.every((id) => humans.some((n) => n.id === id))).toBe(true)
  })

  it('läuft in der Engine vor und zurück: Bauen, zurück zum Entwurf, dann fertig und gemergt', () => {
    const def = definition()
    let { state, commands } = ok(startWorkflow(def, 'r'))
    const visited: string[] = []
    const resume = [undefined, undefined]
    for (const outputs of [
      undefined,
      ...resume,
      { ziel: 'in-development' },
      undefined,
      ...resume,
      { ziel: 'design' },
      undefined,
      ...resume,
      { ziel: 'tippfehler' },
      ...resume,
      { ziel: 'done' },
      undefined,
      { fertig: true },
      undefined
    ]) {
      visited.push(commands[0]?.nodeId ?? '')
      ;({ state, commands } = next(def, state, { kind: 'complete', ...ref(state), ...(outputs ? { outputs } : {}) }))
    }
    const choice = [FETCH, INTERVIEW, HUB]
    expect(visited).toEqual([
      'starten',
      ...choice,
      'bauen',
      ...choice,
      'entwerfen',
      ...choice,
      ...choice,
      'abnahme',
      'urteil',
      'mergen'
    ])
    expect(state.status).toBe('completed')
  })
})
