import { describe, expect, it } from 'vitest'
import {
  keptShellLost,
  openOptions,
  streamAfterDrawn,
  streamAfterOpen,
  streamAtStart,
  streamOnChunk
} from '@src/renderer/src/terminal/shell-stream'

describe('Antworten des Terminals an die Shell (terminal/48)', () => {
  it('eine gehaltene oder schon verbundene Shell wartet auf ihren Live-Abschnitt, eine neue nicht', () => {
    expect(streamAtStart({ fromReload: true })).toBe('waiting')
    expect(streamAtStart({ connected: true })).toBe('waiting')
    expect(streamAtStart({ connected: false })).toBe('live')
    expect(streamAtStart(undefined)).toBe('live')
  })

  it('eine markierte Wiedergabe sperrt bis zu ihrem Ende; eine leere beendet sie sofort', () => {
    expect(streamOnChunk('waiting', 'replay', true)).toBe('replay')
    expect(streamOnChunk('waiting', 'replay', false)).toBe('live')
    expect(streamOnChunk('live', 'replay', true)).toBe('replay')
  })

  it('der erste Live-Abschnitt beendet das Warten, eine laufende Wiedergabe nicht', () => {
    expect(streamOnChunk('waiting', 'live', true)).toBe('live')
    expect(streamOnChunk('replay', 'live', true)).toBe('replay')
    expect(streamOnChunk('live', 'live', false)).toBe('live')
  })

  it('ist die Wiedergabe gezeichnet, gehen Antworten wieder an die Shell; ein Live-Stück ändert nichts', () => {
    expect(streamAfterDrawn('replay', 'replay')).toBe('live')
    expect(streamAfterDrawn('replay', 'live')).toBe('replay')
    expect(streamAfterDrawn('waiting', 'live')).toBe('waiting')
  })

  it('nach dem Öffnen wartet nur eine gehaltene Shell weiter', () => {
    expect(streamAfterOpen('waiting', false)).toBe('live')
    expect(streamAfterOpen('waiting', true)).toBe('waiting')
    expect(streamAfterOpen('replay', false)).toBe('replay')
  })

  it('schickt Ordner, Worktree und `retained` nur mit, wenn der Eintrag sie hat', () => {
    expect(openOptions(undefined)).toEqual({})
    expect(openOptions({ startIn: '', worktree: '' })).toEqual({})
    expect(openOptions({ startIn: 'src', worktree: '/wt', fromReload: true })).toEqual({
      folder: 'src',
      worktree: '/wt',
      retained: true
    })
  })

  it('eine gehaltene Shell, deren Öffnen abgebrochen wird, gilt als verloren; eine neue nie', () => {
    const cancelled = { ok: false, reason: 'cancelled' } as const
    expect(keptShellLost({ retained: true }, cancelled)).toBe(true)
    expect(keptShellLost({}, cancelled)).toBe(false)
    expect(keptShellLost({ retained: true }, { ok: false, reason: 'no-folder' })).toBe(false)
    expect(keptShellLost({ retained: true }, { ok: true, shell: 'pwsh', folder: '/p' })).toBe(false)
  })
})
