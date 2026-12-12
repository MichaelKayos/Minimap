import { describe, expect, it } from 'vitest'
import { followSessionList } from '@src/renderer/src/frame/sidebar-follow'
import { sid } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'

const item = { id: sid('a'), reading: false }
const facts = { inPane: () => false, readOnly: () => false }

describe('followSessionList', () => {
  it('behält die Session, solange sich nichts an ihr ändert', () => {
    expect(followSessionList(item, [session({ id: 'a' })], undefined, facts)).toEqual({ kind: 'keep' })
  })

  it('löst eine Session, die aus der Liste verschwindet, aber nicht eine, die noch nie darin stand', () => {
    expect(followSessionList(item, [], [session({ id: 'a' })], facts)).toEqual({ kind: 'clear' })
    expect(followSessionList(item, [], [], facts)).toEqual({ kind: 'keep' })
    expect(followSessionList(item, [], undefined, facts)).toEqual({ kind: 'keep' })
  })

  it('löst eine archivierte und eine im Arbeitsbereich geöffnete Session', () => {
    expect(followSessionList(item, [session({ id: 'a', archived: true })], undefined, facts)).toEqual({
      kind: 'clear'
    })
    expect(followSessionList(item, [session({ id: 'a' })], undefined, { ...facts, inPane: () => true })).toEqual({
      kind: 'clear'
    })
  })

  it('folgt einer neuen ID und dem Wechsel in die Leseansicht', () => {
    const renamed = session({ id: 'b', replaces: ['a'] })
    expect(followSessionList(item, [renamed], undefined, facts)).toEqual({ kind: 'update', session: renamed })
    const reading = session({ id: 'a' })
    expect(followSessionList(item, [reading], undefined, { ...facts, readOnly: () => true })).toEqual({
      kind: 'update',
      session: reading
    })
  })
})
