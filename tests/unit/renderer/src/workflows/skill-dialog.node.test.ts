import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import type { SkillInstallState, SkillTargetStatus } from '@src/shared/workflows/skill'
import { newestPublished } from '@src/shared/workflows/newest-version'
import type { Entry } from '@src/shared/workflows/autopilots/library'
import {
  confirmText,
  connectedTargets,
  errorText,
  keepSelection,
  preselect,
  renamesFolder,
  skillEntries,
  skillFailures,
  skillMenu,
  skillPlan,
  skillRow,
  stateWords,
  targetLocked,
  targetWords
} from '@src/renderer/src/workflows/skill-dialog'

const l = de.workflows.skillDialog
const preview = { nodes: [], flows: [] }
const entry = (file: string, id: string, version?: string, archived = false): Entry => ({
  file,
  id,
  name: id,
  revision: '1',
  archived,
  preview,
  ...(version && { version })
})

function target(target: 'claude' | 'agents', status: SkillInstallState, more: Partial<SkillTargetStatus> = {}) {
  return {
    target,
    folder: 'e2e-review',
    status,
    token: 'w-' + target,
    removeToken: 'r-' + target,
    changes: [],
    removes: ['SKILL.md'],
    rename: null,
    errors: [],
    hints: [],
    language: status.state === 'current' ? ('de' as const) : null,
    unchanged: status.state === 'current',
    lost: null,
    ...more
  } satisfies SkillTargetStatus
}
const missing = { state: 'missing' } as const
const current = { state: 'current' } as const
const outdated = { state: 'outdated', installed: 'v1' } as const
const edited = { state: 'modified', reason: 'edited' } as const
const renamed = { state: 'modified', reason: 'renamed' } as const
const foreign = { state: 'foreign', reason: 'unmarked' } as const

describe('Zeile und Menü', () => {
  const items = [
    entry('a.bpmn', 'a'),
    entry('a1.published.bpmn', 'a', 'v2'),
    entry('a2.published.bpmn', 'a', 'v10'),
    entry('b.published.bpmn', 'b', 'v3', true),
    entry('c.bpmn', 'c')
  ]

  it('nimmt die neueste nicht archivierte Fassung, mit Zahlen geordnet', () => {
    expect(newestPublished(items, 'a')?.file).toBe('a2.published.bpmn')
    expect(newestPublished(items, 'b')).toBeUndefined()
    expect(skillEntries(items).map((item) => item.file)).toEqual(['a2.published.bpmn'])
  })

  it('zeigt das ungünstigere Wort und übergeht nicht eingerichtete und fremde Ziele', () => {
    const row = (a: SkillInstallState, b: SkillInstallState) =>
      skillRow({ name: 'x', targets: [target('claude', a), target('agents', b)] }, undefined)
    expect(row(current, missing)).toMatchObject({ word: 'current', installed: true, language: 'de' })
    expect(row(current, outdated)?.word).toBe('outdated')
    expect(row(edited, outdated)?.word).toBe('modified')
    expect(row(missing, foreign)).toMatchObject({ word: undefined, installed: false, language: undefined })
    expect(skillRow(undefined, undefined)).toBeUndefined()
    expect(skillRow({ reason: 'folder-not-open' }, undefined)).toBeUndefined()
  })

  it('ein Skill in der anderen Sprache ist aktuell und nennt seine Sprache; uneinig keine', () => {
    const english = { language: 'en' as const, unchanged: false }
    const row = (a: Partial<SkillTargetStatus>, b: Partial<SkillTargetStatus>) =>
      skillRow({ name: 'x', targets: [target('claude', current, a), target('agents', current, b)] }, undefined)
    expect(row(english, english)).toMatchObject({ word: 'current', installed: true, language: 'en' })
    expect(row(english, {})?.language).toBeUndefined()
    const old = skillRow(
      {
        name: 'x',
        targets: [target('claude', outdated, { language: 'en' }), target('agents', missing)]
      },
      undefined
    )
    expect(old).toMatchObject({ word: 'outdated', installed: true, language: 'en' })
  })

  const row = {
    word: undefined,
    installed: false,
    language: undefined,
    from: undefined,
    written: 0,
    expected: 0,
    targets: []
  }
  it('bietet Speichern ohne Skill, Aktualisieren und Entfernen mit Skill; ohne gelesene Zeile nichts', () => {
    expect(skillMenu(undefined)).toEqual([])
    expect(skillMenu({ ...row, word: undefined, installed: false })).toEqual(['save'])
    expect(skillMenu({ ...row, word: 'outdated', installed: true })).toEqual(['update', 'remove'])
  })
})

describe('Vorwahl der Ziele', () => {
  it('ordnet Claude Code `.claude/skills/` zu, Codex und Gemini `.agents/skills/`', () => {
    expect(connectedTargets(['claude'])).toEqual(['claude'])
    expect(connectedTargets(['codex'])).toEqual(['agents'])
    expect(connectedTargets(['gemini', 'claude', 'codex'])).toEqual(['claude', 'agents'])
    expect(connectedTargets([])).toEqual([])
  })

  it('Ollama liest keine Skills und wählt kein Ziel vor, ein unbekannter Anbieter auch nicht', () => {
    expect(connectedTargets(['ollama'])).toEqual([])
    expect(connectedTargets(['ollama', 'claude'])).toEqual(['claude'])
    expect(connectedTargets(['anderer-anbieter'])).toEqual([])
  })

  it('wählt beim Speichern nach den verbundenen Anbietern, nie fremd, aktuell oder abweichend', () => {
    const both = [target('claude', missing), target('agents', missing)]
    expect(preselect(both, ['claude'], 'save')).toEqual(['claude'])
    expect(preselect(both, ['agents'], 'save')).toEqual(['agents'])
    expect(preselect([target('claude', foreign), target('agents', current)], ['claude', 'agents'], 'save')).toEqual([])
    expect(preselect([target('claude', edited), target('agents', renamed)], ['claude', 'agents'], 'update')).toEqual([])
  })

  it('nimmt beim Aktualisieren jedes veraltete Ziel und beim Entfernen jedes eigene', () => {
    const targets = [target('claude', outdated), target('agents', missing)]
    expect(preselect(targets, [], 'update')).toEqual(['claude'])
    expect(preselect([target('claude', edited), target('agents', foreign)], [], 'remove')).toEqual(['claude'])
  })

  it('ein aktuelles Ziel in der anderen Sprache bleibt wählbar, wird aber nie vorgewählt', () => {
    const english = target('agents', current, { language: 'en', unchanged: false })
    expect(targetLocked(english, 'update')).toBe(false)
    expect(targetLocked(target('claude', current), 'update')).toBe(true)
    expect(preselect([target('claude', outdated), english], ['claude', 'agents'], 'update')).toEqual(['claude'])
    expect(targetWords(english, l)).toBe('aktuell · English')
    expect(targetWords(target('claude', current), l)).toBe('aktuell')
  })

  it('behält nach einer neuen Lesung nur, was noch wählbar ist', () => {
    expect(
      keepSelection(['claude', 'agents'], [target('claude', current), target('agents', outdated)], 'save')
    ).toEqual(['agents'])
  })
})

describe('Was Speichern schickt', () => {
  it('schickt Schreiben und Umbenennen getrennt, mit dem Stand des Diffs', () => {
    const rename = { folder: 'neu', changes: [] }
    const plan = skillPlan(
      [target('claude', missing), target('agents', renamed, { rename })],
      ['claude', 'agents'],
      'save'
    )
    expect(plan).toMatchObject({
      writes: [{ target: 'claude', token: 'w-claude' }],
      renames: [{ target: 'agents', token: 'w-agents' }],
      replace: false,
      ready: true
    })
  })

  it('überschreibt einen von Hand geänderten Ordner an Ort und Stelle, auch wenn der Name nicht mehr passt', () => {
    const changed = target('claude', edited, { rename: { folder: 'neu', changes: [] } })
    expect(renamesFolder(changed)).toBe(false)
    expect(skillPlan([changed], ['claude'], 'update')).toMatchObject({ renames: [], replace: true })
  })

  it('ersetzt einen abweichenden Ordner nur mit „Ersetzen“', () => {
    const plan = skillPlan([target('claude', edited)], ['claude'], 'update')
    expect(plan.replace).toBe(true)
    expect(confirmText('update', plan.replace, l)).toBe('Ersetzen')
    expect(confirmText('save', false, l)).toBe('Speichern')
  })

  it('sperrt bei Formfehlern, nicht bei Hinweisen, und schickt nie ein fremdes Ziel', () => {
    const error = { reason: 'too-many-lines', lines: 612 } as const
    const hint = { reason: 'loop-without-limit', flowId: 'zurueck' } as const
    expect(skillPlan([target('claude', missing, { errors: [error] })], ['claude'], 'save').ready).toBe(false)
    expect(skillPlan([target('claude', missing, { hints: [hint] })], ['claude'], 'save').ready).toBe(true)
    const plan = skillPlan([target('claude', foreign)], ['claude'], 'save')
    expect(plan).toMatchObject({ writes: [], ready: false })
  })

  it('entfernt mit dem Ordner und dem Stand fürs Entfernen', () => {
    const plan = skillPlan([target('claude', edited), target('agents', current)], ['claude', 'agents'], 'remove')
    expect(plan.removes).toEqual([
      { target: 'claude', folder: 'e2e-review', token: 'r-claude' },
      { target: 'agents', folder: 'e2e-review', token: 'r-agents' }
    ])
    expect(plan).toMatchObject({ writes: [], renames: [], replace: true, ready: true })
  })

  it('sammelt gescheiterte Ziele; eine fehlende Antwort zählt als nicht angekommen', () => {
    expect(skillFailures([{ results: [{ target: 'claude', ok: true }] }])).toEqual([])
    expect(skillFailures([{ results: [{ target: 'agents', reason: 'file-changed' }] }])).toEqual([
      { target: 'agents', reason: 'file-changed' }
    ])
    expect(skillFailures([undefined])).toBeUndefined()
    expect(skillFailures([{ reason: 'not-published' }])).toBeUndefined()
  })
})

describe('Wörter', () => {
  it('nennt den Zustand mit Grund oder installierter Fassung', () => {
    expect(stateWords(outdated, l)).toBe('veraltet · installiert v1')
    expect(stateWords(edited, l)).toBe('abweichend · von Hand geändert')
    expect(stateWords(foreign, l)).toBe('fremd · ohne Marker')
    expect(stateWords(current, l)).toBe('aktuell')
  })

  it('nennt Formfehler mit ihren Werten', () => {
    expect(errorText({ reason: 'too-many-lines', lines: 612 }, l)).toBe('SKILL.md zu lang · 612 / 500 Zeilen')
    expect(errorText({ reason: 'name-invalid' }, l)).toBe('Name ungültig')
  })
})
