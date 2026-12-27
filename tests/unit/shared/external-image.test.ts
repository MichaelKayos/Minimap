import { describe, expect, it } from 'vitest'
import { imageGrants, withImageDecision } from '@src/shared/external-image'

describe('Freigaben externer Bilder (app-rahmen/75, Entscheidung 23)', () => {
  const all = {
    '/a': { 'b.example.org': 'block', 'a.example.org': 'allow' },
    '/z': { 'x.example.org': 'allow' }
  } as const

  it('setzt eine Entscheidung je Host und Ordner, ohne die anderen Ordner zu ändern', () => {
    expect(withImageDecision({}, '/a', 'c.example.org', 'allow')).toEqual({ '/a': { 'c.example.org': 'allow' } })
    expect(withImageDecision(all, '/a', 'a.example.org', 'block')['/a']).toEqual({
      'a.example.org': 'block',
      'b.example.org': 'block'
    })
    expect(withImageDecision(all, '/a', 'a.example.org', 'block')['/z']).toBe(all['/z'])
  })

  it('löscht einen Host; der letzte Host nimmt den Ordner ganz heraus', () => {
    expect(withImageDecision(all, '/a', 'a.example.org', undefined)).toEqual({
      '/a': { 'b.example.org': 'block' },
      '/z': { 'x.example.org': 'allow' }
    })
    expect(withImageDecision(all, '/z', 'x.example.org', undefined)).toEqual({ '/a': all['/a'] })
    expect(withImageDecision(all, '/leer', 'x.example.org', undefined)).toEqual(all)
  })

  it('listet die Freigaben eines Ordners nach Host', () => {
    expect(imageGrants(all, '/a')).toEqual([
      { host: 'a.example.org', decision: 'allow' },
      { host: 'b.example.org', decision: 'block' }
    ])
    expect(imageGrants(all, '/fehlt')).toEqual([])
  })

  it('sortiert die Hosts natürlich: bilder-2 vor bilder-10 (app-rahmen/85)', () => {
    const hosts = {
      '/a': { 'bilder-10.example.org': 'allow', 'bilder-2.example.org': 'block', 'a.example.org': 'allow' }
    } as const
    expect(imageGrants(hosts, '/a').map(({ host }) => host)).toEqual([
      'a.example.org',
      'bilder-2.example.org',
      'bilder-10.example.org'
    ])
  })
})
