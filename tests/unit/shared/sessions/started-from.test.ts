import { describe, expect, it } from 'vitest'
import type { Session } from '@src/shared/session'
import { matchStarts, withStartedFrom } from '@src/shared/sessions/started-from'
import { session as buildSession } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'

const parentId = sid('aaaaaaaa-0000-4000-8000-000000000001')
const childId = sid('b2818665-0000-4000-8000-000000000002')
const start = { attachId: 'b2818665', commandAt: 1_000_000, resultAt: 1_010_000 }
const child = (createdAt?: number) => ({ id: childId, ids: [{ id: childId, createdAt }] })
const parent = { id: parentId, ids: [{ id: parentId }] }

describe('Zuordnung der Starts zu Sessions', () => {
  it('ordnet die Session mit passender ID der startenden zu', () => {
    expect(matchStarts([{ id: parentId, starts: [start] }], [parent, child()])).toEqual({ [childId]: parentId })
  })

  it('erkennt die Session auch an einer früheren ID (nach /bg)', () => {
    const renamed = {
      id: sid('ffffffff-0000-4000-8000-000000000009'),
      ids: [{ id: sid('ffffffff-0000-4000-8000-000000000009') }, { id: childId }]
    }
    expect(matchStarts([{ id: parentId, starts: [start] }], [parent, renamed])).toEqual({ [renamed.id]: parentId })
  })

  it('verlangt, dass die Session im Zeitfenster um den Aufruf entstand', () => {
    const starts = [{ id: parentId, starts: [start] }]
    expect(matchStarts(starts, [child(start.commandAt - 10_000)])).toEqual({ [childId]: parentId })
    expect(matchStarts(starts, [child(start.commandAt - 10_001)])).toEqual({})
    expect(matchStarts(starts, [child(start.resultAt + 60_000)])).toEqual({ [childId]: parentId })
    expect(matchStarts(starts, [child(start.resultAt + 60_001)])).toEqual({})
  })

  it('nimmt bei verschachtelten Aufrufen die innere Session, die zuletzt aufrief', () => {
    // Die äußere ruft `claude -p '… claude --bg …'` auf, die innere führt `claude --bg` aus.
    const outerId = sid('eeeeeeee-0000-4000-8000-000000000005')
    const outer = {
      id: outerId,
      starts: [{ ...start, commandAt: start.commandAt - 20_000, resultAt: start.resultAt + 5_000 }]
    }
    const inner = { id: parentId, starts: [start] }
    const candidates = [parent, { id: outerId, ids: [{ id: outerId }] }, child(start.commandAt + 1_000)]
    expect(matchStarts([outer, inner], candidates)).toEqual({ [childId]: parentId })
    expect(matchStarts([inner, outer], candidates)).toEqual({ [childId]: parentId })
  })

  it('macht keine Session zu ihrer eigenen Elternsession', () => {
    expect(matchStarts([{ id: childId, starts: [start] }], [child()])).toEqual({})
  })

  it('lässt bei gleichem Zeitpunkt die erste Elternsession gelten, auch ohne Zeitpunkte', () => {
    const otherId = sid('cccccccc-0000-4000-8000-000000000003')
    const other = { id: otherId, ids: [{ id: otherId }] }
    const first = { id: parentId, starts: [start] }
    const second = { id: otherId, starts: [start] }
    expect(matchStarts([first, second], [parent, other, child()])).toEqual({ [childId]: parentId })
    expect(matchStarts([second, first], [parent, other, child()])).toEqual({ [childId]: otherId })
    const untimed = { attachId: start.attachId }
    expect(
      matchStarts(
        [
          { id: otherId, starts: [untimed] },
          { id: parentId, starts: [untimed] }
        ],
        [child()]
      )
    ).toEqual({ [childId]: otherId })
  })

  it('nimmt ohne Aufruf den Zeitpunkt der Antwort', () => {
    const otherId = sid('cccccccc-0000-4000-8000-000000000003')
    const answered = { id: otherId, starts: [{ attachId: start.attachId, resultAt: start.commandAt + 1 }] }
    expect(matchStarts([{ id: parentId, starts: [start] }, answered], [child()])).toEqual({ [childId]: otherId })
    const silent = { id: otherId, starts: [{ attachId: start.attachId }] }
    expect(matchStarts([silent, { id: parentId, starts: [start] }], [child()])).toEqual({ [childId]: parentId })
  })

  it('ordnet mehrere Kinder aus mehreren Starts einer Session zu', () => {
    const secondId = sid('d0d0d0d0-0000-4000-8000-000000000004')
    const second = { id: secondId, ids: [{ id: secondId }] }
    const starts = [start, { ...start, attachId: 'd0d0d0d0' }]
    expect(matchStarts([{ id: parentId, starts }], [parent, child(), second])).toEqual({
      [childId]: parentId,
      [secondId]: parentId
    })
  })
})

function session(id: string, replaces?: string[]): Session {
  return buildSession({ id, cwd: '/p', ...(replaces ? { replaces } : {}) })
}

describe('startedFrom an den Sessions', () => {
  it('setzt es nur, wenn die Elternsession in der Liste steht, auch unter früherer ID', () => {
    const pairs = { [childId]: parentId, 'x-ohne-eltern': sid('fehlt') }
    const sessions = [session('p-neu', [parentId]), session(childId), session('x-ohne-eltern')]
    const [first, second, third] = withStartedFrom(sessions, pairs)
    expect(first!.startedFrom).toBeUndefined()
    expect(second!.startedFrom).toBe('p-neu')
    expect(third!.startedFrom).toBeUndefined()
  })
})
