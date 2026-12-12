import { describe, expect, it } from 'vitest'
import { Failed, failureOf, ipcError, remoteFailure } from '../../../src/shared/failure'

describe('failureOf', () => {
  it('behält die Art eines Failed', () => {
    expect(failureOf(new Failed('busy', 'Gerade nicht.'))).toEqual({ kind: 'busy', message: 'Gerade nicht.' })
    const trust = { kind: 'workspace-trust', message: 'Bestätigen.' } as const
    expect(failureOf(new Failed(trust))).toEqual(trust)
  })

  it('macht aus jedem anderen Fehler einen unerwarteten, mit seiner Meldung', () => {
    expect(failureOf(new Error('kaputt'))).toEqual({ kind: 'unexpected', message: 'kaputt' })
    expect(failureOf('Text')).toEqual({ kind: 'unexpected', message: 'Text' })
  })
})

describe('remoteFailure', () => {
  const marked = ipcError(new Failed('gone', 'Die Session gibt es nicht mehr.')).message

  it('liest einen markierten Fehler', () => {
    const failure = { kind: 'gone', message: 'Die Session gibt es nicht mehr.' }
    expect(remoteFailure(new Error(marked))).toEqual(failure)
    expect(remoteFailure(marked)).toEqual(failure)
  })

  it('markiert einen Fehler ohne Art als unexpected', () => {
    expect(remoteFailure(ipcError(new Error('kaputt')))).toEqual({ kind: 'unexpected', message: 'kaputt' })
    expect(remoteFailure(ipcError('Text'))).toEqual({ kind: 'unexpected', message: 'Text' })
  })

  it('gibt bei einem fremden Fehler nichts', () => {
    expect(remoteFailure(new Error('Die Datei fehlt.'))).toBeUndefined()
    expect(remoteFailure(new Error('minimap-failure:kein JSON'))).toBeUndefined()
    expect(
      remoteFailure(new Error('Text mit minimap-failure:{"kind":"gone","message":"x"} mitten drin'))
    ).toBeUndefined()
  })

  it('sucht nicht hinter einem Vorsatz: Den nimmt der Transport weg', () => {
    expect(remoteFailure(new Error(`Error invoking remote method 'sessions.resume': Error: ${marked}`))).toBeUndefined()
  })

  it('nimmt nur eine bekannte Art an', () => {
    expect(remoteFailure(new Error('minimap-failure:{"kind":"erfunden","message":"x"}'))).toBeUndefined()
    expect(remoteFailure(new Error('minimap-failure:{"kind":"toString","message":"x"}'))).toBeUndefined()
  })

  it('gibt ohne Fehler nichts', () => {
    expect(remoteFailure(undefined)).toBeUndefined()
    expect(remoteFailure(null)).toBeUndefined()
    expect(remoteFailure({ message: marked })).toBeUndefined()
  })
})
