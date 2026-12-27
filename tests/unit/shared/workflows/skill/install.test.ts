/**
 * Zustand eines Skill-Ordners je Ziel (workflows/31, S4, S5): rein aus Marker, Fassung und
 * Fingerabdruck, mit festem Vorrang.
 */
import { describe, expect, it } from 'vitest'
import { assembleSkill, type SkillFile } from '@src/shared/workflows/skill'
import { readSkillMarker, skillInstallState, type SkillStateInput } from '@src/shared/workflows/skill/install'

function skill(version = 'v1', name = 'review', workflow = 'wf-review', disable = false): SkillFile[] {
  return assembleSkill({
    name,
    description: 'Prüft eine Änderung. Use when reviewing.',
    metadata: { 'minimap-workflow': workflow, 'minimap-version': version },
    disableModelInvocation: disable,
    body: '# Review\n',
    references: [{ path: 'references/plan.md', text: '# Plan\n' }]
  })
}

const input = (read: SkillStateInput['read'], over: Partial<SkillStateInput> = {}): SkillStateInput => ({
  workflowId: 'wf-review',
  version: 'v1',
  target: 'agents',
  folder: 'review',
  derived: 'review',
  read,
  expected: skill(),
  ...over
})

const folder = (files: SkillFile[]) => ({ kind: 'folder' as const, files })
const edit = (files: SkillFile[], path: string, text: string) =>
  files.map((file) => (file.path === path ? { ...file, text } : file))

describe('Zustand eines Ziels', () => {
  it('ohne Ordner: nicht eingerichtet', () => {
    expect(skillInstallState(input({ kind: 'missing' }))).toEqual({ state: 'missing' })
  })

  it('gleiche Bytes: aktuell, auch mit CRLF aus einem Checkout', () => {
    expect(skillInstallState(input(folder(skill())))).toEqual({ state: 'current' })
    const crlf = skill().map((file) => ({ ...file, text: file.text.replace(/\n/g, '\r\n') }))
    expect(skillInstallState(input(folder(crlf)))).toEqual({ state: 'current' })
  })

  it('ältere Fassung mit intaktem Fingerabdruck: veraltet, mit der eingerichteten Fassung', () => {
    expect(skillInstallState(input(folder(skill('v0')), { version: 'v1' }))).toEqual({
      state: 'outdated',
      installed: 'v0'
    })
  })

  it('gleiche Fassung in einer anderen Sprache: aktuell; in keiner Sprache dieselben Bytes: veraltet', () => {
    const other = assembleSkill({
      name: 'review',
      description: 'Reviews a change. Use when reviewing.',
      metadata: { 'minimap-workflow': 'wf-review', 'minimap-version': 'v1' },
      disableModelInvocation: false,
      body: '# Review\n',
      references: []
    })
    expect(skillInstallState(input(folder(other)))).toEqual({ state: 'outdated', installed: 'v1' })
    expect(skillInstallState(input(folder(other), { others: [other] }))).toEqual({ state: 'current' })
  })

  it('von Hand geändert: abweichend mit Grund edited, vor jeder Fassung', () => {
    const changed = edit(skill('v0'), 'references/plan.md', '# Plan, von Hand\n')
    expect(skillInstallState(input(folder(changed)))).toEqual({ state: 'modified', reason: 'edited' })
    const extra = [...skill(), { path: 'notes.md', text: 'eigene Notiz' }]
    expect(skillInstallState(input(folder(extra)))).toEqual({ state: 'modified', reason: 'edited' })
  })

  it('eine von Hand gesetzte, gelöschte oder geänderte Zeile disable-model-invocation: abweichend', () => {
    // Die Zeile zählt nicht zum Fingerabdruck; ob sie in die Kopie gehört, entscheidet das Ziel.
    const added = (files: SkillFile[]) =>
      files.map((file) =>
        file.path === 'SKILL.md'
          ? { ...file, text: file.text.replace('\nmetadata:', '\ndisable-model-invocation: true\nmetadata:') }
          : file
      )
    const edited = { state: 'modified', reason: 'edited' }
    expect(skillInstallState(input(folder(added(skill()))))).toEqual(edited)
    expect(skillInstallState(input(folder(added(skill('v0')))))).toEqual(edited)
    const claude = skill('v1', 'review', 'wf-review', true)
    const claudeInput = (files: SkillFile[]) => input(folder(files), { target: 'claude', expected: claude })
    expect(skillInstallState(claudeInput(claude))).toEqual({ state: 'current' })
    expect(skillInstallState(claudeInput(skill()))).toEqual(edited)
    const changed = edit(claude, 'SKILL.md', claude[0]!.text.replace('invocation: true', 'invocation: false'))
    expect(skillInstallState(claudeInput(changed))).toEqual(edited)
    expect(skillInstallState(input(folder(claude), { target: 'claude', version: 'v2' }))).toEqual({
      state: 'outdated',
      installed: 'v1'
    })
  })

  it('umbenannter Workflow: abweichend mit Grund renamed, der Name bleibt', () => {
    expect(skillInstallState(input(folder(skill('v0')), { derived: 'neuer-name' }))).toEqual({
      state: 'modified',
      reason: 'renamed'
    })
  })

  it('Ordner gleichen Namens ohne Marker oder für einen anderen Workflow: fremd mit eigenem Grund', () => {
    expect(skillInstallState(input(folder([{ path: 'SKILL.md', text: '---\nname: review\n---\n' }])))).toEqual({
      state: 'foreign',
      reason: 'unmarked'
    })
    expect(skillInstallState(input(folder([{ path: 'README.md', text: 'x' }])))).toEqual({
      state: 'foreign',
      reason: 'unmarked'
    })
    expect(skillInstallState(input(folder(skill('v1', 'review', 'wf-anderer'))))).toEqual({
      state: 'foreign',
      reason: 'other-workflow'
    })
    expect(skillInstallState(input({ kind: 'blocked', reason: 'link' }))).toEqual({ state: 'foreign', reason: 'link' })
  })
})

describe('Marker', () => {
  it('liest Workflow und Fassung aus metadata, sonst nichts', () => {
    const [skillMd] = skill('v2')
    expect(readSkillMarker(skillMd!.text)).toEqual({ workflow: 'wf-review', version: 'v2' })
    expect(readSkillMarker('---\nname: x\nmetadata:\n  minimap-workflow: ""\n---\n')).toBeUndefined()
    expect(readSkillMarker('kein Frontmatter')).toBeUndefined()
  })
})
