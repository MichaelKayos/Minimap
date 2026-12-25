import { jsonRecents } from '@src/main/adapters/app-data/recents'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { RECENT_FOLDERS } from '@src/main/adapters/app-data/recents'
import { createAppData } from '@src/main/adapters/app-data'
import type { AppData } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'
import { RECENT_PER_KIND } from '@src/shared/recent-items'

let folder: string
let file: string
let data: AppData
const here = absolutePath('/projekte/minimap')
const there = absolutePath('/projekte/anderes')

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-recent-items-'))
  file = join(folder, 'recent-items.json')
  data = createAppData((name) => join(folder, name))
})

afterEach(() => rmSync(folder, { recursive: true, force: true }))

describe('listRecentItems', () => {
  it('ist ohne Datei und bei kaputtem Inhalt leer', () => {
    expect(jsonRecents(data).items.list(here)).toEqual([])
    writeFileSync(file, '{ kein json')
    expect(jsonRecents(data).items.list(here)).toEqual([])
  })

  it('übergeht fremde Einträge und nennt das Neueste zuerst', () => {
    writeFileSync(
      file,
      JSON.stringify({
        [here]: [
          { kind: 'file', id: 'a.md', openedAt: 1 },
          { kind: 'person', id: 'x', openedAt: 5 },
          { kind: 'ticket', openedAt: 4 },
          { kind: 'session', id: 's1', openedAt: 3 }
        ],
        [there]: 'kaputt'
      })
    )
    expect(jsonRecents(data).items.list(here)).toEqual([
      { kind: 'session', id: 's1', openedAt: 3 },
      { kind: 'file', id: 'a.md', openedAt: 1 }
    ])
    expect(jsonRecents(data).items.list(there)).toEqual([])
  })
})

describe('rememberRecentItem', () => {
  it('führt die Liste je Ordner, ohne Doppel, das Neueste zuerst', () => {
    jsonRecents(data).items.remember(here, { kind: 'file', id: 'a.md' }, 1)
    jsonRecents(data).items.remember(here, { kind: 'ticket', id: '.scratch/suche/issues/05.md' }, 2)
    jsonRecents(data).items.remember(there, { kind: 'file', id: 'b.md' }, 3)
    jsonRecents(data).items.remember(here, { kind: 'file', id: 'a.md' }, 4)
    expect(jsonRecents(data).items.list(here)).toEqual([
      { kind: 'file', id: 'a.md', openedAt: 4 },
      { kind: 'ticket', id: '.scratch/suche/issues/05.md', openedAt: 2 }
    ])
    expect(jsonRecents(data).items.list(there)).toEqual([{ kind: 'file', id: 'b.md', openedAt: 3 }])
  })

  // Schreibt je Eintrag wirklich auf die Platte, mit `flush`: auf ausgelasteten Rechnern langsam.
  it('begrenzt je Art und die Zahl der Ordner', { timeout: 30_000 }, () => {
    for (let index = 0; index < RECENT_PER_KIND + 3; index++) {
      jsonRecents(data).items.remember(here, { kind: 'file', id: `${index}.md` }, index)
    }
    expect(jsonRecents(data).items.list(here)).toHaveLength(RECENT_PER_KIND)
    expect(jsonRecents(data).items.list(here)[0]?.id).toBe(`${RECENT_PER_KIND + 2}.md`)
    for (let index = 0; index < RECENT_FOLDERS + 2; index++) {
      jsonRecents(data).items.remember(absolutePath(`/ordner/${index}`), { kind: 'action', id: 'save' }, 100 + index)
    }
    const stored = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    expect(Object.keys(stored).filter((key) => key !== 'version')).toHaveLength(RECENT_FOLDERS)
    expect(jsonRecents(data).items.list(here)).toEqual([])
    expect(jsonRecents(data).items.list(absolutePath(`/ordner/${RECENT_FOLDERS + 1}`))).toHaveLength(1)
  })
})
