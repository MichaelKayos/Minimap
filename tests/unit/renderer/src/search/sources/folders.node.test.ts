import { describe, expect, it, vi } from 'vitest'
import { folderSource } from '@src/renderer/src/search/sources/folders'

const folders = [
  { name: 'minimap', path: '/projekte/minimap', openedAt: 2 },
  { name: 'notizen', path: '/projekte/notizen', openedAt: 1, missing: true as const }
]

describe('folderSource (suche/05, Q26)', () => {
  it('nennt ohne Eingabe alle Ordner, fehlende zurückgenommen', () => {
    const hits = folderSource({ folders: () => folders, open: vi.fn() }).search('')
    expect(hits.map(({ id, context, faded }) => [id, context, faded])).toEqual([
      ['/projekte/minimap', '/projekte/minimap', false],
      ['/projekte/notizen', '/projekte/notizen', true]
    ])
  })

  it('findet unscharf nach Namen und öffnet den Pfad', () => {
    const open = vi.fn()
    const source = folderSource({ folders: () => folders, open })
    const [hit, ...rest] = source.search('noti')
    expect(rest).toEqual([])
    expect(hit!.parts.some(({ match }) => match)).toBe(true)
    source.open(hit!, 'here')
    expect(open).toHaveBeenCalledExactlyOnceWith('/projekte/notizen')
  })
})
