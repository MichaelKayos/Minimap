import { describe, expect, it } from 'vitest'
import { restoredSidebar, toStoredSidebar } from '@src/renderer/src/frame/sidebar-memory'
import { isReadOnly } from '@src/renderer/src/stores/terminals'
import { sid } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'

const running = session({ id: 'a', location: 'app' })
const facts = {
  sessions: [running],
  shells: new Set(['shell-1']),
  openIds: [],
  readOnly: isReadOnly,
  inPane: () => false
}
const storedSession = { kind: 'session', id: sid('a'), reading: false } as const

describe('toStoredSidebar', () => {
  it('merkt Session und Shell, sonst nichts', () => {
    expect(toStoredSidebar({ kind: 'session', id: sid('a'), reading: true })).toEqual({
      kind: 'session',
      id: 'a',
      reading: true
    })
    expect(toStoredSidebar({ kind: 'shell', shell: 'shell-1' })).toEqual({ kind: 'shell', shell: 'shell-1' })
    expect(toStoredSidebar(undefined)).toBeNull()
    expect(toStoredSidebar({ kind: 'workflowRun', runId: 'r', title: 'Lauf' })).toBeNull()
  })
})

describe('restoredSidebar', () => {
  it('stellt eine Session der Umgebung wieder her, die sich öffnen lässt', () => {
    expect(restoredSidebar(storedSession, facts)).toEqual({ kind: 'session', session: running })
  })

  it('stellt eine Shell wieder her, die das Fenster noch hat', () => {
    expect(restoredSidebar({ kind: 'shell', shell: 'shell-1' }, facts)).toEqual({ kind: 'shell', shell: 'shell-1' })
  })

  it('folgt einer Session, die eine neue ID trägt', () => {
    const successor = session({ id: 'b', location: 'app', replaces: ['a'] })
    expect(restoredSidebar(storedSession, { ...facts, sessions: [successor] })).toEqual({
      kind: 'session',
      session: successor
    })
  })

  it('zeigt nichts ohne gemerkte Wahl', () => {
    expect(restoredSidebar(null, facts)).toBeUndefined()
    expect(restoredSidebar(undefined, facts)).toBeUndefined()
  })

  it('zeigt nichts, wenn die Session verschwunden ist, etwa weil sie zu einem anderen Projekt gehört', () => {
    expect(restoredSidebar(storedSession, { ...facts, sessions: [] })).toBeUndefined()
  })

  it('zeigt nichts für eine archivierte oder nicht zu öffnende Session', () => {
    const archived = session({ id: 'a', location: 'app', archived: true })
    expect(restoredSidebar(storedSession, { ...facts, sessions: [archived] })).toBeUndefined()
    expect(restoredSidebar(storedSession, { ...facts, sessions: [session({ id: 'a' })] })).toBeUndefined()
  })

  it('zeigt nichts für eine Shell, die es nicht mehr gibt', () => {
    expect(restoredSidebar({ kind: 'shell', shell: 'shell-9' }, facts)).toBeUndefined()
  })

  it('zeigt nichts, was schon im Arbeitsbereich steht', () => {
    const inPane = { ...facts, inPane: () => true }
    expect(restoredSidebar(storedSession, inPane)).toBeUndefined()
    expect(restoredSidebar({ kind: 'shell', shell: 'shell-1' }, inPane)).toBeUndefined()
  })
})
