import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { QUICK_STYLE, type Board } from '@src/shared/whiteboard/board'
import type { ListedWhiteboard, UnreadableWhiteboard, WhiteboardReason } from '@src/shared/whiteboard/saved'
import {
  adopted,
  fileOf,
  isUnsaved,
  linked,
  unreadableOf,
  type PageState
} from '@src/renderer/src/whiteboard/page-file'

const board = (...ids: string[]): Board => ({
  strokes: ids.map((id) => ({ id, tool: 'pen', points: [0, 0, 9, 9], color: '#fff', ...QUICK_STYLE })),
  notes: []
})
const file = (name: string, version = 'v1'): ListedWhiteboard => ({
  path: entryPath(`Whiteboards/${name}.canvas`),
  name,
  version
})
const grid = { title: 'Sessions', view: { kind: 'kept', view: { kind: 'page', page: { kind: 'grid' } } } } as const
const [loaded, drawn, empty] = [board('a'), board('a', 'b'), board()]
const saved = (more: object = {}) => ({ file: file('Sessions'), board: loaded, ...more })

describe('Whiteboard und Datei: was ungespeichert ist', () => {
  it.each<[string, PageState, boolean]>([
    ['nichts gezeichnet', {}, false],
    ['alles wieder gelöscht, nie gespeichert', { board: empty }, false],
    ['gezeichnet, nie gespeichert', { board: drawn }, true],
    ['wie in der Datei', { board: loaded, saved: saved() }, false],
    ['nach dem Laden geändert', { board: drawn, saved: saved() }, true],
    ['nach dem Laden geleert', { board: empty, saved: saved() }, true],
    ['wie in der Datei, die es nicht mehr gibt', { board: loaded, saved: saved({ missing: true }) }, true],
    ['geleert, und die Datei gibt es nicht mehr', { board: empty, saved: saved({ missing: true }) }, false]
  ])('%s', (_case, state, expected) => {
    expect(isUnsaved(state)).toBe(expected)
  })
})

describe('Whiteboard und Datei: die richtige Datei', () => {
  const second = { ...file('Zweites'), page: grid }

  it('zuerst die eigene, sonst eine, die diese Seite nennt', () => {
    const files = [second, file('Sessions')]
    expect(fileOf({ board: loaded, saved: saved() }, files, () => true)?.name).toBe('Sessions')
    expect(fileOf({}, files, () => true)?.name).toBe('Zweites')
    expect(fileOf({}, files, () => false)).toBeUndefined()
  })

  it('eine unlesbare Datei der Seite hält das Speichern auf, eine fremde Canvas nicht', () => {
    const unreadable = (name: string, reason: WhiteboardReason): UnreadableWhiteboard[] => [
      { path: file(name).path, name, reason }
    ]
    const own = { board: loaded, saved: saved() }
    expect(unreadableOf(own, 'Sessions', unreadable('Sessions', 'not-a-whiteboard'))).toEqual({
      reason: 'not-a-whiteboard',
      blocks: true
    })
    expect(unreadableOf(own, 'Sessions', unreadable('Sessions 2', 'failed'))).toBeUndefined()
    expect(unreadableOf({}, 'Sessions', unreadable('Sessions 2', 'failed'))).toEqual({ reason: 'failed', blocks: true })
    expect(unreadableOf({}, 'Sessions', unreadable('Sessions', 'too-large'))).toEqual({
      reason: 'too-large',
      blocks: false
    })
    expect(unreadableOf({}, 'Sessions', unreadable('Sessions', 'not-a-whiteboard'))).toBeUndefined()
    expect(unreadableOf({}, 'Sessions', unreadable('Archiv', 'failed'))).toBeUndefined()
  })
})

describe('Whiteboard und Datei: wer gewinnt', () => {
  it('eine neuere Datei lädt nur, wenn niemand weitergezeichnet hat; sonst bleibt der gelesene Stand', () => {
    const newer = file('Umbenannt', 'v2')
    expect(linked({}, newer)).toEqual({ load: true })
    expect(linked({ board: loaded, saved: saved({ missing: true }) }, file('Sessions'))).toEqual({
      saved: saved(),
      load: false
    })
    expect(linked({ board: loaded, saved: saved() }, newer).load).toBe(true)
    expect(linked({ board: loaded, saved: saved({ cards: 2 }) }, file('Sessions')).saved).toMatchObject({ cards: 2 })
    expect(linked({ board: drawn, saved: saved() }, newer)).toEqual({
      saved: { file: file('Umbenannt', 'v1'), board: loaded },
      load: false
    })
  })

  it('nur was vor der ersten Datei gezeichnet war, kommt zu ihrem Inhalt dazu', () => {
    const read = { file: file('Sessions', 'v2'), board: board('x') }
    expect(adopted({ board: drawn }, read)?.board).toEqual(board('x', 'a', 'b'))
    expect(adopted({ board: empty }, read)).toEqual({ board: read.board, saved: read })
    expect(adopted({ board: loaded, saved: saved({ missing: true }) }, read)).toEqual({
      board: read.board,
      saved: read
    })
    expect(adopted({ board: drawn, saved: saved() }, read)).toBeUndefined()
  })
})
