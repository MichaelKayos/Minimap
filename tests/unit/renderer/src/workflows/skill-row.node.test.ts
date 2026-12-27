import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import type { SkillInstallState, SkillStatus, SkillTargetStatus } from '@src/shared/workflows/skill'
import { skillRow, skillRowDetail, skillRowWords } from '@src/renderer/src/workflows/skill-dialog'

const l = de.workflows.skillDialog
function target(target: 'claude' | 'agents', status: SkillInstallState): SkillTargetStatus {
  return {
    target,
    folder: 'e2e-review',
    status,
    token: 'w-' + target,
    removeToken: 'r-' + target,
    changes: [],
    removes: [],
    rename: null,
    errors: [],
    hints: [],
    language: null,
    unchanged: status.state === 'current',
    lost: null
  }
}
const status = (claude: SkillInstallState, agents: SkillInstallState): SkillStatus => ({
  name: 'x',
  targets: [target('claude', claude), target('agents', agents)]
})
const missing = { state: 'missing' } as const
const current = { state: 'current' } as const
const outdated = (installed: string) => ({ state: 'outdated', installed }) as const
const edited = { state: 'modified', reason: 'edited' } as const
const foreign = { state: 'foreign', reason: 'unmarked' } as const
const both = ['claude', 'agents'] as const

describe('Zeile des Skills: fehlende Ziele (workflows/32, S4, S15)', () => {
  it('zählt geschriebene gegen erwartete Ziele: verbundene und eigene', () => {
    const row = skillRow(status(current, missing), both)
    expect(row).toMatchObject({ word: 'current', written: 1, expected: 2 })
    expect(skillRowWords(row!, l)).toBe('Skill · aktuell · 1 von 2')
  })

  it('nennt keine Zahl, wenn jedes erwartete Ziel einen Skill hat', () => {
    expect(skillRowWords(skillRow(status(current, current), both)!, l)).toBe('Skill · aktuell')
    expect(skillRowWords(skillRow(status(current, missing), ['claude'])!, l)).toBe('Skill · aktuell')
  })

  it('ein eigener Skill in einem nicht verbundenen Ziel zählt mit', () => {
    const row = skillRow(status(current, current), ['agents'])
    expect(row).toMatchObject({ written: 2, expected: 2 })
  })

  it('ohne Antwort zu den Anbietern keine Zahl', () => {
    expect(skillRowWords(skillRow(status(current, missing), undefined)!, l)).toBe('Skill · aktuell')
  })

  it('fremde Ordner zählen nicht als geschrieben', () => {
    expect(skillRow(status(current, foreign), both)).toMatchObject({ written: 1, expected: 2 })
  })

  it('ohne eigenen Skill kein Wort', () => {
    expect(skillRowWords(skillRow(status(missing, missing), both)!, l)).toBeUndefined()
  })
})

describe('Zeile des Skills: installierte Fassung', () => {
  it('nennt beim veralteten Skill die installierte Fassung', () => {
    expect(skillRowWords(skillRow(status(outdated('v1'), outdated('v1')), both)!, l)).toBe('Skill · veraltet · v1')
    expect(skillRowWords(skillRow(status(outdated('v1'), missing), both)!, l)).toBe('Skill · veraltet · v1 · 1 von 2')
  })

  it('nennt keine Fassung, wenn die Ziele uneins sind oder keine tragen', () => {
    expect(skillRow(status(outdated('v1'), outdated('v2')), both)?.from).toBeUndefined()
    expect(skillRowWords(skillRow(status(outdated(''), missing), ['claude'])!, l)).toBe('Skill · veraltet')
  })

  it('ein aktuelles Ziel neben einem veralteten ändert die Fassung nicht', () => {
    expect(skillRow(status(current, outdated('v1')), both)?.from).toBe('v1')
  })

  it('abweichend nennt keine Fassung', () => {
    expect(skillRowWords(skillRow(status(edited, outdated('v1')), both)!, l)).toBe('Skill · abweichend')
  })
})

describe('Zeile des Skills: Zustand je Ziel', () => {
  it('nennt jedes eigene und jedes erwartete Ziel mit seinem Zustand', () => {
    const row = skillRow(status(current, missing), both)!
    expect(skillRowDetail(row, l)).toBe('.claude/skills/ · aktuell, .agents/skills/ · nicht eingerichtet')
    const old = skillRow(status(outdated('v1'), missing), ['claude'])!
    expect(skillRowDetail(old, en.workflows.skillDialog)).toBe('.claude/skills/ · outdated · installed v1')
  })
})
