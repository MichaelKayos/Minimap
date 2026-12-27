import { describe, expect, it } from 'vitest'
import { epicSessionsFrom, knownEpicSessions, withEpicSession } from '@src/shared/workflow/epic-sessions'
import { sid, sids } from '../../../fakes/session-id'

const env = '/projekte/alpha'

describe('epicSessionsFrom', () => {
  it('liest je Epic die Session-IDs der Umgebung', () => {
    const stored = { [env]: { kosten: ['s1', 's2'] }, '/anderer': { x: ['s9'] } }
    expect(epicSessionsFrom(stored, env, 'posix')).toEqual({ kosten: sids('s1', 's2') })
  })

  it('eine ungültige Datei, eine fehlende Umgebung oder eine Liste statt Objekt gilt als leer', () => {
    expect(epicSessionsFrom(undefined, env, 'posix')).toEqual({})
    expect(epicSessionsFrom('kaputt', env, 'posix')).toEqual({})
    expect(epicSessionsFrom([{ kosten: ['s1'] }], env, 'posix')).toEqual({})
    expect(epicSessionsFrom({ [env]: ['s1'] }, env, 'posix')).toEqual({})
    expect(epicSessionsFrom({ '/anderer': { kosten: ['s1'] } }, env, 'posix')).toEqual({})
  })

  it('lässt ungültige Epic-IDs, Listen und Session-IDs weg, ohne den Rest zu verlieren', () => {
    const stored = { [env]: { 'Kein Epic': ['s1'], kosten: ['s2', 7, '', 's2'], leer: 'nein', ohne: [] } }
    expect(epicSessionsFrom(stored, env, 'posix')).toEqual({ kosten: sids('s2') })
  })
})

describe('Umgebung unter Windows ohne Groß und klein', () => {
  const stored = { 'C:\\Work\\App': { kosten: ['s1'] }, 'c:/work/app': { kosten: ['s2'] }, 'C:\\Andere': { x: ['s9'] } }

  it('liest jede Schreibweise des Ordners, unter posix nur die genaue', () => {
    expect(epicSessionsFrom(stored, 'c:\\work\\APP', 'win32')).toEqual({ kosten: sids('s1', 's2') })
    expect(epicSessionsFrom(stored, 'c:\\work\\APP', 'posix')).toEqual({})
  })

  it('schreibt unter die erste Schreibweise und fasst die übrigen zusammen', () => {
    expect(withEpicSession(stored, 'c:\\work\\APP', 'kosten', sid('s3'), 'win32')).toEqual({
      'C:\\Work\\App': { kosten: ['s1', 's2', 's3'] },
      'C:\\Andere': { x: ['s9'] }
    })
  })
})

describe('withEpicSession', () => {
  it('legt Umgebung und Epic an und lässt andere Umgebungen, wie sie sind', () => {
    const other = { '/anderer': { x: ['s9'], unbekannt: 3 } }
    expect(withEpicSession(other, env, 'kosten', sid('s1'), 'posix')).toEqual({ ...other, [env]: { kosten: ['s1'] } })
  })

  it('hängt eine neue Session ans Ende; eine schon verknüpfte ändert nichts', () => {
    const stored = { [env]: { kosten: ['s1'] } }
    expect(withEpicSession(stored, env, 'kosten', sid('s2'), 'posix')).toEqual({ [env]: { kosten: ['s1', 's2'] } })
    expect(withEpicSession(stored, env, 'kosten', sid('s1'), 'posix')).toBeUndefined()
  })

  it('eine ungültige Datei beginnt leer', () => {
    expect(withEpicSession('kaputt', env, 'kosten', sid('s1'), 'posix')).toEqual({ [env]: { kosten: ['s1'] } })
  })

  it('behält je Epic höchstens die neuesten Sessions', () => {
    const stored = { [env]: { kosten: ['s1', 's2', 's3'] } }
    expect(withEpicSession(stored, env, 'kosten', sid('s4'), 'posix', 3)).toEqual({
      [env]: { kosten: ['s2', 's3', 's4'] }
    })
  })

  it('schreibt nichts für eine ungültige Epic-ID', () => {
    expect(withEpicSession({}, env, 'Kein Epic', sid('s1'), 'posix')).toBeUndefined()
  })
})

describe('knownEpicSessions', () => {
  it('ein gelöschtes oder unbekanntes Epic fällt weg: Seine Sessions sind wieder ohne Ticket', () => {
    const links = { kosten: sids('s1'), weg: sids('s2') }
    expect(knownEpicSessions(links, new Set(['kosten', 'neu']))).toEqual({ kosten: sids('s1') })
  })
})
