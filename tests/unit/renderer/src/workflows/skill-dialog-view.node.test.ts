import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { lineDiff } from '@src/shared/util/line-diff'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { SkillInstallState, SkillTargetStatus } from '@src/shared/workflows/skill'
import {
  agentLabel,
  dialogPreselect,
  diffGroups,
  elementNames,
  hintLines,
  skillFindings,
  splitShared
} from '@src/renderer/src/workflows/skill-dialog-view'

const l = de.workflows.skillDialog
const box = { x: 0, y: 0, width: 10, height: 10 }
const definition: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  nodes: [
    { ...box, kind: 'prompt', id: 'draft', name: 'Entwurf' },
    { ...box, kind: 'human', id: 'check', name: 'Prüfen' },
    { ...box, kind: 'exclusive', id: 'gw' }
  ],
  flows: [
    { id: 'f1', sourceId: 'check', targetId: 'draft' },
    { id: 'f2', sourceId: 'gw', targetId: 'draft', condition: 'abgelehnt' },
    { id: 'f3', sourceId: 'gw', targetId: 'check' }
  ],
  lanes: []
}

describe('elementNames', () => {
  it('nennt Knoten beim Namen und Flüsse als Quelle → Ziel, sonst nach Bedingung, sonst die ID', () => {
    const name = elementNames(definition)
    expect(name('draft')).toBe('Entwurf')
    expect(name('gw')).toBe('gw')
    expect(name('f1')).toBe('Prüfen → Entwurf')
    expect(name('f2')).toBe('abgelehnt')
    expect(name('f3')).toBe('f3')
    expect(name('fehlt')).toBe('fehlt')
    expect(elementNames(undefined)('draft')).toBe('draft')
  })
})

describe('hintLines', () => {
  it('fasst entfallene Einstellungen eines Elements in eine Zeile und nennt Namen statt IDs', () => {
    const name = elementNames(definition)
    const hints = [
      { reason: 'setting-dropped', elementId: 'draft', setting: 'effort' },
      { reason: 'loop-without-limit', flowId: 'f1' },
      { reason: 'setting-dropped', elementId: 'draft', setting: 'model' },
      { reason: 'setting-dropped', elementId: 'check', setting: 'model' },
      { reason: 'file-missing', elementId: 'check', path: 'docs/a.md' },
      { reason: 'placeholder-command', elementId: 'check', command: '<Testbefehl>' }
    ] as const
    expect(hintLines(hints, name, l)).toEqual([
      'Modell, Aufwand entfallen · Entwurf',
      'Grenze setzen · Prüfen → Entwurf',
      'Modell entfällt · Prüfen',
      'Datei fehlt · docs/a.md · Prüfen',
      'Platzhalter ersetzen · <Testbefehl> · Prüfen'
    ])
    expect(hintLines(hints.slice(0, 1), name, en.workflows.skillDialog)).toEqual(['Effort dropped · Entwurf'])
  })
})

describe('splitShared', () => {
  it('zeigt, was alle Ziele teilen, einmal und je Ziel nur den Rest', () => {
    expect(
      splitShared([
        ['a', 'b'],
        ['b', 'c']
      ])
    ).toEqual({ shared: ['b'], own: [['a'], ['c']] })
    expect(splitShared([['a']])).toEqual({ shared: [], own: [['a']] })
    expect(splitShared([])).toEqual({ shared: [], own: [] })
  })
})

describe('agentLabel', () => {
  it('nennt die Agenten je Ordner aus den Namen der Anbieter', () => {
    expect(agentLabel('claude', de.providerSettings, l)).toBe('Claude Code')
    expect(agentLabel('agents', de.providerSettings, l)).toBe('Codex · Gemini · weitere')
  })
})

const missing: SkillInstallState = { state: 'missing' }
const edited: SkillInstallState = { state: 'modified', reason: 'edited' }
function target(name: 'claude' | 'agents', after: string, status = missing): SkillTargetStatus {
  return {
    target: name,
    folder: 'review',
    status,
    token: 't',
    removeToken: 'r',
    changes: [{ path: 'SKILL.md', change: 'added', diff: lineDiff('', after) }],
    removes: ['SKILL.md'],
    rename: null,
    errors: [],
    hints: [],
    language: null,
    unchanged: false,
    lost: null
  }
}

describe('diffGroups', () => {
  it('zeigt gleichen Inhalt einmal mit beiden Pfaden und trennt nur, was abweicht', () => {
    const same = [target('claude', 'a\n'), target('agents', 'a\n')]
    expect(diffGroups(same, ['claude', 'agents'], 'save').map((group) => group.paths)).toEqual([
      ['.claude/skills/review/', '.agents/skills/review/']
    ])
    const other = [target('claude', 'a\nb\n'), target('agents', 'a\n')]
    expect(diffGroups(other, ['claude', 'agents'], 'save').map((group) => group.paths)).toEqual([
      ['.claude/skills/review/'],
      ['.agents/skills/review/']
    ])
  })

  it('zeigt keinen Diff für ungewählte Ziele und beim Entfernen', () => {
    const both = [target('claude', 'a\n'), target('agents', 'a\n')]
    expect(diffGroups(both, ['agents'], 'save').map((group) => group.paths)).toEqual([['.agents/skills/review/']])
    expect(diffGroups(both, ['claude', 'agents'], 'remove')).toEqual([])
  })

  it('zeigt beim Entfernen eines abweichenden Ordners die Handarbeit, die wegfällt', () => {
    const lost = [{ path: 'SKILL.md', change: 'changed' as const, diff: target('claude', 'x\n').changes[0]!.diff }]
    const targets = [{ ...target('claude', 'a\n', edited), lost }, target('agents', 'a\n')]
    expect(diffGroups(targets, ['claude', 'agents'], 'remove')).toEqual([
      { paths: ['.claude/skills/review/'], changes: lost, lost: true }
    ])
  })
})

describe('dialogPreselect', () => {
  it('wählt beim Entfernen einen abweichenden Ordner nicht vor, einen veralteten schon', () => {
    const targets = [target('claude', 'a\n', edited), target('agents', 'a\n', { state: 'outdated', installed: 'v1' })]
    expect(dialogPreselect(targets, ['claude', 'agents'], 'remove')).toEqual(['agents'])
  })
})

describe('skillFindings', () => {
  it('meldet geteilte Hinweise einmal und je Ziel nur, was abweicht; gesperrte Ziele melden nichts', () => {
    const loop = { reason: 'loop-without-limit', flowId: 'f1' } as const
    const claude = {
      ...target('claude', 'a\n'),
      hints: [loop],
      errors: [{ reason: 'key-not-allowed', key: 'x' } as const]
    }
    const agents = { ...target('agents', 'a\n'), hints: [loop] }
    const found = skillFindings([claude, agents], 'save', elementNames(definition), l)
    expect(found.shared).toEqual({ errors: [], hints: ['Grenze setzen · Prüfen → Entwurf'] })
    expect(found.own).toEqual({
      claude: { errors: ['Schlüssel nicht erlaubt · x'], hints: [] },
      agents: { errors: [], hints: [] }
    })
    const foreign = { ...agents, status: { state: 'foreign', reason: 'unmarked' } as const }
    expect(skillFindings([claude, foreign], 'save', elementNames(definition), l).shared.hints).toEqual([])
    expect(skillFindings([claude, agents], 'remove', elementNames(definition), l).own).toEqual({})
  })
})
