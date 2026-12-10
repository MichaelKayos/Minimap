import { describe, expect, it } from 'vitest'
import { forgetLink, pendingLinks, rememberLink } from '@src/shared/workflow/pending-links'
import { sid } from '@tests/fakes/session-id'

/** Wie `MAX_PENDING_LINKS` in pending-links.ts. */
const MAX_PENDING_LINKS = 100

let counter = 0
const environment = (): string => `/env/pending-${++counter}`

describe('Ausstehende Verknüpfungen von Ticket und Session', () => {
  it('merkt eine gescheiterte Verknüpfung, bis sie gelingt, und vergisst sie dann', () => {
    const env = environment()
    expect(pendingLinks(env)).toEqual([])
    expect(rememberLink(env, { sessionId: sid('s1'), path: '.scratch/a/issues/01-x.md', stage: 'build' })).toEqual([
      { sessionId: 's1', path: '.scratch/a/issues/01-x.md', stage: 'build' }
    ])
    // Für alle Fenster der Umgebung und nach einem Neuladen: dieselbe Liste.
    expect(pendingLinks(env)).toHaveLength(1)
    expect(forgetLink(env, sid('s1'))).toEqual([])
    expect(pendingLinks(env)).toEqual([])
  })

  it('wiederholt: Ein erneut gescheiterter Versuch ersetzt den alten und rückt ans Ende', () => {
    const env = environment()
    rememberLink(env, { sessionId: sid('s1'), path: 'a.md' })
    rememberLink(env, { sessionId: sid('s2'), path: 'b.md' })
    expect(rememberLink(env, { sessionId: sid('s1'), path: 'c.md', stage: 'verify' })).toEqual([
      { sessionId: 's2', path: 'b.md' },
      { sessionId: 's1', path: 'c.md', stage: 'verify' }
    ])
  })

  it('schreibt keine Spalte, wenn es keine gibt', () => {
    const env = environment()
    const [link] = rememberLink(env, { sessionId: sid('s1'), path: 'a.md' })
    expect(link).toEqual({ sessionId: 's1', path: 'a.md' })
    expect(link).not.toHaveProperty('stage')
  })

  it('trennt die Umgebungen und ignoriert das Vergessen von Unbekanntem', () => {
    const a = environment()
    const b = environment()
    rememberLink(a, { sessionId: sid('s1'), path: 'a.md' })
    expect(pendingLinks(b)).toEqual([])
    expect(forgetLink(b, sid('s1'))).toEqual([])
    expect(forgetLink(a, sid('unbekannt'))).toHaveLength(1)
  })

  it('hält höchstens MAX_PENDING_LINKS; die ältesten fallen weg', () => {
    const env = environment()
    for (let i = 0; i < MAX_PENDING_LINKS + 5; i++) rememberLink(env, { sessionId: sid(`s${i}`), path: `${i}.md` })
    const links = pendingLinks(env)
    expect(links).toHaveLength(MAX_PENDING_LINKS)
    expect(links[0]?.sessionId).toBe('s5')
    expect(links.at(-1)?.sessionId).toBe(`s${MAX_PENDING_LINKS + 4}`)
  })

  it('behält bei einem Feature die Marke feature und schreibt sie sonst nicht (sessions/54)', () => {
    const env = environment()
    expect(rememberLink(env, { sessionId: sid('s1'), path: '.scratch/a', feature: true })).toEqual([
      { sessionId: 's1', path: '.scratch/a', feature: true }
    ])
    const [, plain] = rememberLink(env, { sessionId: sid('s2'), path: 'b.md', feature: undefined })
    expect(plain).not.toHaveProperty('feature')
  })
})
