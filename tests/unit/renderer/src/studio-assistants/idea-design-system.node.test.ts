import { describe, expect, it } from 'vitest'
import type { IdeaVersion } from '@src/shared/contract/ideation'
import { IDEA_DESIGN_LIMIT_BYTES } from '@src/shared/studio/design-system'
import type { DesignSystemEntry } from '@src/shared/studio/design-systems-model'
import {
  ideaDesignOptions,
  ideaDesignProblem,
  preselectedDesignSystem
} from '@src/renderer/src/studio-assistants/idea-design-system'

const ds = (n: number) => `ds-01m9ka00000000000${String.fromCharCode(97 + n)}`
const entry = (n: number, fields: Partial<DesignSystemEntry> = {}): DesignSystemEntry => ({
  id: ds(n),
  folder: `.minimap/studio/design-systems/${ds(n)}`,
  hasPreview: true,
  ...fields
})
const snapshot = {
  default: ds(2),
  systems: [entry(0, { name: 'Marketing' }), entry(1, { name: 'Admin' }), entry(2, { name: 'Kundenportal' })]
}
const version = (designSystem?: string | null): IdeaVersion => ({
  id: '00000000-0000-4000-8000-000000000001',
  idea: 'Idee',
  createdAt: '2026-12-18T09:00:00.000Z',
  path: '.minimap/studio/ideas/00000000-0000-4000-8000-000000000001/index.html',
  ...(designSystem !== undefined && { designSystem })
})

describe('Auswahl „Designsystem“ im Ideenschritt (design-systems/11, D19)', () => {
  it('Standard zuerst, dann nach Namen; ohne Namen die ID; ungültige markiert', () => {
    const options = ideaDesignOptions({
      ...snapshot,
      systems: [...snapshot.systems, entry(3, { invalid: 'missing-colors' })]
    })
    expect(options.map(({ name }) => name)).toEqual(['Kundenportal', 'Admin', ds(3), 'Marketing'])
    expect(options.map(({ isDefault }) => isDefault)).toEqual([true, false, false, false])
    expect(options.find(({ id }) => id === ds(3))?.invalid).toBe(true)
  })

  it('vorbelegt ist der Standard; ohne Standard „Keins“', () => {
    expect(preselectedDesignSystem(snapshot)).toBe(ds(2))
    expect(preselectedDesignSystem({ ...snapshot, default: null })).toBeNull()
    expect(preselectedDesignSystem({ ...snapshot, default: ds(7) })).toBeNull()
  })

  it('eine Rückmeldung behält das Designsystem der Ausgangsfassung, auch „Keins“', () => {
    expect(preselectedDesignSystem(snapshot, version(ds(0)))).toBe(ds(0))
    expect(preselectedDesignSystem(snapshot, version(null))).toBeNull()
    expect(preselectedDesignSystem(snapshot, version())).toBeNull()
    expect(preselectedDesignSystem(snapshot, version(ds(7)))).toBeNull()
  })

  it('genau 24 KB gehen, ein Byte mehr ist „zu groß“ mit aufgerundeter Größe (D12)', () => {
    const at = (bytes: number) => ({ default: null, systems: [entry(0, { designBytes: bytes })] })
    expect(ideaDesignProblem(at(IDEA_DESIGN_LIMIT_BYTES), ds(0))).toBeUndefined()
    expect(ideaDesignProblem(at(IDEA_DESIGN_LIMIT_BYTES + 1), ds(0))).toEqual({
      kind: 'too-large',
      size: 25,
      limit: 24
    })
    expect(ideaDesignProblem(at(IDEA_DESIGN_LIMIT_BYTES + 1), null)).toBeUndefined()
  })

  it('ungültige Tokens erzeugen nichts (D20)', () => {
    const invalid = { default: null, systems: [entry(0, { invalid: 'invalid-tokens' })] }
    expect(ideaDesignProblem(invalid, ds(0))).toEqual({ kind: 'invalid' })
  })
})
