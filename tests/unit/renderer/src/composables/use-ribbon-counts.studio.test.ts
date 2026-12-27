import { counts } from './ribbon-counts.testutil'
import { it, expect } from 'vitest'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import type { StudioEntry } from '@src/shared/studio/model'

it('zählt im Studio nur Prototypen, nicht die Dateien der Designsysteme (design-systems/05, D9)', async () => {
  const { counts: words } = await counts()
  const entry = (id: string, fields: Partial<Extract<StudioEntry, { kind: 'editable' }>> = {}): StudioEntry => ({
    kind: 'editable',
    file: `.minimap/studio/prototypes/${id}.json`,
    version: 'v1',
    id,
    name: id,
    createdAt: '2026-12-18T09:00:00.000Z',
    source: null,
    openNotes: 0,
    ...fields
  })
  useStudioStore().snapshot = {
    revision: 1,
    prototypes: [
      entry('pr-01m9k00000000000aa'),
      entry('pr-01m9k00000000000ab', {
        prototypeKind: 'design-system',
        designSystem: { id: 'ds-01m9ka00000000000a', guidanceHash: null }
      })
    ],
    problems: [],
    unset: []
  }
  expect(words.value.studio?.text).toBe('1')
})
