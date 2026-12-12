import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { renameBlock, sessionRank, sessionStatuses, unknownRank } from '@src/shared/session'

const de = messagesFor('de')
const en = messagesFor('en')

describe('renameBlock: warum sich eine Session nicht umbenennen lässt', () => {
  it('in einem Terminal außerhalb der App sagt der Grund, was dort zu tippen ist', () => {
    expect(renameBlock({ location: 'terminal', status: 'running' }, de)).toBe('Im Terminal /rename tippen.')
    expect(renameBlock({ location: 'terminal', status: 'running' }, en)).toBe('Type /rename in the terminal.')
  })

  it('in einer anderen App nennt der Grund diese App', () => {
    expect(renameBlock({ location: 'terminal', status: 'free', hostApp: 'desktop' }, de)).toBe(
      'Läuft in der Claude-Desktop-App, dort umbenennen.'
    )
    expect(renameBlock({ location: 'terminal', status: 'free', hostApp: 'vscode' }, de)).toBe(
      'Läuft in VS Code, dort umbenennen.'
    )
  })

  it('mit der App angehängt geht es bei frei, läuft und braucht dich', () => {
    expect(renameBlock({ location: 'app', status: 'free' }, de)).toBeUndefined()
    expect(renameBlock({ location: 'app', status: 'running' }, de)).toBeUndefined()
    expect(renameBlock({ location: 'app', status: 'needs-you' }, de)).toBeUndefined()
    expect(renameBlock({ location: 'app', status: undefined }, de)).toBe('Geht, sobald die Session frei ist.')
  })

  it('im Hintergrund ohne angehängte App geht es erst nach dem Anhängen', () => {
    expect(renameBlock({ location: 'background', status: 'free' }, de)).toBe('Geht, sobald die App angehängt ist.')
  })

  it('läuft die Session nirgends, schreibt die App den Titel selbst: nichts sperrt', () => {
    expect(renameBlock({ location: 'nowhere', status: 'ended' }, de)).toBeUndefined()
  })

  it('ein unbekannter Ort sperrt mit eigenem Grund', () => {
    expect(renameBlock({ location: undefined as never, status: 'free' }, de)).toBe(
      'Der Ort der Session ist noch unbekannt.'
    )
  })
})

describe('sessionRank', () => {
  it('ordnet die Status vom dringendsten zum unwichtigsten', () => {
    const byRank = [...sessionStatuses].sort((a, b) => sessionRank[a] - sessionRank[b])
    expect(byRank).toEqual(['needs-you', 'free', 'running', 'ended'])
  })

  it('stellt „Status unbekannt“ zwischen „läuft“ und „beendet“', () => {
    expect(unknownRank).toBeGreaterThan(sessionRank.running)
    expect(unknownRank).toBeLessThan(sessionRank.ended)
  })

  it('gibt jedem Status einen eigenen Rang', () => {
    expect(new Set(Object.values(sessionRank)).size).toBe(sessionStatuses.length)
  })
})
