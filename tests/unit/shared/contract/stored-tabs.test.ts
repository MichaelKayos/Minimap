/** Die gemerkten Tabs je Ordner (app-rahmen/95): Fassung 2, alter Eintrag und Rückweg zu älteren Fassungen. */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { app } from '@src/shared/contract/app'
import { MAX_STORED_PANES, storedLayout, type StoredLayout } from '@src/shared/contract/stored-layout'
import {
  legacyMirror,
  rememberedTabs,
  storedTabs,
  type StoredWindowTab,
  type StoredTabs
} from '@src/shared/contract/stored-tabs'
import { sid } from '@tests/fakes/session-id'

const twoPanes: StoredLayout = {
  root: {
    kind: 'split',
    direction: 'row',
    children: [
      { kind: 'pane', content: { kind: 'file', path: 'docs/notiz.md' } },
      { kind: 'pane', content: { kind: 'session', id: sid('a'), reading: true } }
    ],
    shares: [40, 60]
  },
  active: 1
}
const saved = '8f0d2c64-3b7e-4c1a-9a55-2f6c1e0b7d11'

const three: StoredTabs = {
  version: 2,
  tabs: [
    { kind: 'loose', view: { kind: 'page', page: { kind: 'board', feature: 'app-rahmen' } } },
    { kind: 'workspace', layout: twoPanes, number: 2 },
    { kind: 'saved', workspace: saved }
  ],
  front: 1,
  workspace: 1
}

/** So schreibt der Hauptprozess den Eintrag (`window-profile.ts`). */
const written = (stored: StoredTabs) => ({ ...legacyMirror(stored), ...stored })

describe('Fassung 2', () => {
  it('liest geschriebene Tabs unverändert zurück, auch über den Vertrag', () => {
    const entry = JSON.parse(JSON.stringify(written(three)))
    expect(rememberedTabs(entry)).toEqual({ tabs: three })
    expect(v.is(app.setLayout.input, three)).toBe(true)
    expect(v.is(app.setLayout.input, { layout: null, ifStored: three })).toBe(true)
  })

  it('ein kaputter Tab fällt weg; vorderer und zuletzt benutzter Tab rücken auf ihren Tab', () => {
    const entry = {
      ...three,
      tabs: [{ kind: 'kaputt' }, ...three.tabs, { kind: 'saved', workspace: 'keine-uuid' }],
      front: 2,
      workspace: 2
    }
    expect(rememberedTabs(entry)).toEqual({ tabs: three })
    // Fällt der vordere weg, steht sein rechter Nachbar vorn, am Ende der linke.
    expect(rememberedTabs({ ...entry, front: 0 })?.tabs.front).toBe(0)
    expect(rememberedTabs({ ...entry, front: 4 })?.tabs.front).toBe(2)
    expect(rememberedTabs({ ...entry, workspace: 0 })?.tabs.workspace).toBeUndefined()
  })

  it('ohne gültigen Tab, mit unbekannter Fassung oder kaputter Hülle gibt es nichts', () => {
    expect(rememberedTabs({ version: 2, tabs: [{ kind: 'kaputt' }], front: 0 })).toBeUndefined()
    expect(rememberedTabs({ ...three, version: 3 })).toBeUndefined()
    expect(rememberedTabs({ ...three, front: -1 })).toBeUndefined()
    expect(rememberedTabs('von morgen')).toBeUndefined()
    expect(rememberedTabs(null)).toBeUndefined()
  })

  it('die Felder aller Tabs zusammen bleiben in der Grenze; was darüber geht, fällt hinten weg', () => {
    const half = MAX_STORED_PANES / 2
    const many: StoredWindowTab[] = Array.from({ length: half + 1 }, () => ({ kind: 'workspace', layout: twoPanes }))
    const read = rememberedTabs({ version: 2, tabs: many, front: 0 })
    expect(read?.tabs.tabs).toHaveLength(half)
    expect(v.is(storedTabs, { version: 2, tabs: many.slice(0, half), front: 0 })).toBe(true)
    expect(v.is(storedTabs, { version: 2, tabs: many, front: 0 })).toBe(false)
    expect(v.is(storedTabs, { version: 2, tabs: [], front: 0 })).toBe(false)
    expect(v.is(storedTabs, { ...three, front: 3 })).toBe(false)
  })
})

describe('Fassung 1 (ein alter Eintrag)', () => {
  it('liest sich als ein unbenannter Workspace-Tab hinter dem Raster, auch mit `durable` oder `fixed`', () => {
    for (const legacy of [twoPanes, { ...twoPanes, durable: true as const }, { ...twoPanes, fixed: true as const }]) {
      expect(rememberedTabs(legacy)).toEqual({
        tabs: {
          version: 2,
          tabs: [
            { kind: 'loose', view: { kind: 'page', page: { kind: 'grid' } } },
            { kind: 'workspace', layout: legacy }
          ],
          front: 0,
          workspace: 1
        },
        legacy: true
      })
    }
  })

  it('ein kaputter alter Eintrag gibt nichts', () => {
    expect(rememberedTabs({ ...twoPanes, active: 5 })).toBeUndefined()
    expect(
      rememberedTabs({ root: { kind: 'pane', content: { kind: 'file', path: '/etc/passwd' } }, active: 0 })
    ).toBeUndefined()
  })
})

describe('Rückweg: eine ältere App liest den neuen Eintrag', () => {
  it('findet die Anordnung des zuletzt benutzten unbenannten Workspace-Tabs und übergeht den Rest', () => {
    const old = v.safeParse(storedLayout, JSON.parse(JSON.stringify(written(three))))
    expect(old.success && old.output).toEqual(twoPanes)
    const other: StoredLayout = { root: { kind: 'pane' }, active: 0 }
    const two = { ...three, tabs: [...three.tabs, { kind: 'workspace' as const, layout: other }], workspace: 3 }
    expect(legacyMirror(two)).toEqual(other)
    expect(legacyMirror({ ...two, workspace: 2 })).toEqual(twoPanes)
  })

  it('ohne unbenannten Workspace-Tab scheitert ihr Schema ohne Ausnahme: Sie zeigt nichts und überschreibt nichts', () => {
    const pages: StoredTabs = { version: 2, tabs: [three.tabs[0]!, three.tabs[2]!], front: 0 }
    expect(legacyMirror(pages)).toBeUndefined()
    expect(() => v.safeParse(storedLayout, written(pages))).not.toThrow()
    expect(v.safeParse(storedLayout, written(pages)).success).toBe(false)
  })
})
