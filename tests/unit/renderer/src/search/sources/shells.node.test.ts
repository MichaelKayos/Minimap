import { describe, expect, it, vi } from 'vitest'
import type { SearchHit } from '@src/renderer/src/search/app-search'
import { shellSource } from '@src/renderer/src/search/sources/shells'

const signal = new AbortController().signal

function source() {
  const open = vi.fn()
  const shells = shellSource({
    read: () => [
      { id: 'sh1', title: 'npm run dev', folder: 'Minimap', ended: 'beendet (Code 1)' },
      { id: 'sh2', title: 'pwsh', folder: 'Minimap/src', ended: undefined }
    ],
    open
  })
  return { open, shells }
}

describe('Quelle „Terminals“ (suche/03)', () => {
  it('die Shells mit Titel und Startordner; beendete hinten mit ihrem Zustand als Wort', () => {
    const hits = source().shells.search('', signal) as SearchHit[]
    expect(hits.map(({ id }) => id)).toEqual(['sh2', 'sh1'])
    expect(hits[0]).toMatchObject({ icon: 'terminal', context: 'Minimap/src', beside: true })
    expect(hits[1]).toMatchObject({ faded: true, status: { word: 'beendet (Code 1)', tone: 'status-ended' } })
  })

  it('öffnet hier oder daneben', () => {
    const { shells, open } = source()
    const [hit] = shells.search('pwsh', signal) as SearchHit[]
    shells.open(hit!, 'beside')
    expect(open).toHaveBeenCalledWith('sh2', 'beside')
  })
})
