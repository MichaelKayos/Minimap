/** Die Skill-Gruppe in „Projekt einrichten …“: Zustandswort und Agent je Zeile (setup-onboarding/07). */
import { describe, expect, it } from 'vitest'
import type { SetupPlanItem } from '@src/shared/setup/model'
import { skillRows, skillState } from '@src/renderer/src/setup/plan-groups'

const folder = (path: string, action: SetupPlanItem['action']): SetupPlanItem => ({ path, kind: 'skill', action })
const claude = (action: SetupPlanItem['action']) => folder('.claude/skills/minimap-tickets', action)
const agents = (action: SetupPlanItem['action']) => folder('.agents/skills/minimap-tickets', action)

describe('skillState', () => {
  it('zeigt ohne Haken nichts', () => {
    expect(skillState(false, [claude('create'), agents('create')])).toEqual({ kind: 'none' })
  })

  it('zeigt mit Haken ohne Plan nichts', () => {
    expect(skillState(true, [])).toEqual({ kind: 'none' })
  })

  it('zählt die neuen Ordner', () => {
    expect(skillState(true, [claude('create'), agents('create')])).toEqual({ kind: 'new', created: 2 })
    expect(skillState(true, [claude('create'), agents('skip')])).toEqual({ kind: 'new', created: 1 })
  })

  it('sagt „schon da“, wenn kein Ordner fehlt', () => {
    expect(skillState(true, [claude('skip'), agents('skip')])).toEqual({ kind: 'present' })
  })
})

describe('skillRows', () => {
  it('ordnet jeder Zeile den Agenten zu, der den Ordner liest', () => {
    const rows = skillRows([claude('create'), agents('skip')])
    expect(rows.map((row) => (row.kind === 'item' ? row.agent : undefined))).toEqual(['claude', 'agents'])
  })

  it('lässt den Agenten bei fremdem Pfad weg', () => {
    expect(skillRows([folder('elsewhere/x', 'create')])).toEqual([
      { kind: 'item', item: folder('elsewhere/x', 'create') }
    ])
  })
})
