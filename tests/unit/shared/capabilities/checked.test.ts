/**
 * Fremde Anbieter, geprüft mit den Schemas der Fähigkeit (erweiterungen/26): Ungültige Eingabe, ungültige Antwort und
 * Wurf ergeben `unavailable`, ohne Wurf nach außen; das Protokoll nennt nur die Art. Bei einer Methode, die schreibt,
 * gilt nach dem Start ihres Codes `writes.maybe` (erweiterungen/35).
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { capabilities } from '@src/shared/capabilities'
import { checkedAnswer, checkedImpl } from '@src/shared/capabilities/checked'

const profile = { id: 'reviewer', name: 'Reviewer', body: '' }

describe('checkedImpl (erweiterungen/26)', () => {
  it('gibt eine gültige Antwort weiter, geprüft mit dem Schema', () => {
    const log = { error: vi.fn() }
    const impl = checkedImpl('agent-directory', 'renderer', { profiles: () => ({ value: [profile] }) }, log)
    expect(impl?.profiles()).toMatchObject({ value: [{ id: 'reviewer', name: 'Reviewer' }] })
    expect(log.error).not.toHaveBeenCalled()
  })

  it('ungültige Antwort, Wurf und fehlende Methode ergeben unavailable; ins Protokoll nur die Art', () => {
    const log = { error: vi.fn() }
    const secret = new TypeError('Geheimnis')
    const impl = checkedImpl(
      'agent-directory',
      'renderer',
      {
        profiles: () => [profile],
        defaults: () => {
          throw secret
        }
      },
      log
    )
    expect(impl?.profiles()).toEqual({ reason: 'unavailable' })
    expect(impl?.defaults()).toEqual({ reason: 'unavailable' })
    expect(log.error.mock.calls.flat().join(' ')).not.toContain('Geheimnis')
    expect(log.error.mock.calls.flat()).toContain('agent-directory.defaults: TypeError')
    const empty = checkedImpl('agent-directory', 'renderer', {}, log)
    expect(empty?.profiles()).toEqual({ reason: 'unavailable' })
  })

  it('asynchron: ungültige Eingabe ergibt unavailable, ein abgelehntes Promise bei deliver (schreibt) uncertain, ein Grund der Menge bleibt', async () => {
    const log = { error: vi.fn() }
    const message = { environment: absolutePath('/p'), text: 'Hallo', target: 'human:local' }
    const uncertain = checkedImpl('message-delivery', 'main', { deliver: async () => ({ reason: 'uncertain' }) }, log)
    expect(await uncertain?.deliver(message)).toEqual({ reason: 'uncertain' })
    const rejected = checkedImpl('message-delivery', 'main', { deliver: () => Promise.reject(new Error('x')) }, log)
    // Nach dem Start ihres Codes: vielleicht geschrieben (erweiterungen/35, Entscheidung 2).
    expect(await rejected?.deliver(message)).toEqual({ reason: 'uncertain' })
    expect(await uncertain?.deliver({ ...message, target: '' })).toEqual({ reason: 'unavailable' })
  })

  it('fehlt eine Komponente, gibt es keine Umsetzung', () => {
    const log = { error: vi.fn() }
    expect(checkedImpl('worktree-view', 'renderer', { top: {} }, log)).toBeUndefined()
    expect(checkedImpl('worktree-view', 'renderer', 'kaputt', log)).toBeUndefined()
    expect(checkedImpl('worktree-view', 'renderer', { top: {}, below: {} }, log)).toEqual({ top: {}, below: {} })
  })
})

describe('checkedAnswer (erweiterungen/35)', () => {
  const deliver = capabilities['message-delivery'].main.methods.deliver

  it('gültiger Wert und eigener Grund gehen durch; fremder Grund, falsche Form und undefined sind bei deliver uncertain, bei einer lesenden Methode unavailable', () => {
    const log = { error: vi.fn() }
    expect(checkedAnswer('d', deliver, { value: { threadId: 't' } }, log)).toEqual({ value: { threadId: 't' } })
    expect(checkedAnswer('d', deliver, { reason: 'uncertain' }, log)).toEqual({ reason: 'uncertain' })
    expect(log.error).not.toHaveBeenCalled()
    for (const raw of [{ reason: 'kaputt' }, { value: { threadId: '' } }, undefined, 'geheim'])
      expect(checkedAnswer('d', deliver, raw, log)).toEqual({ reason: 'uncertain' })
    expect(log.error.mock.calls.flat()).toEqual(Array(4).fill('d: ungültige Antwort'))
    const profiles = capabilities['agent-directory'].renderer.methods.profiles
    expect(checkedAnswer('p', profiles, 'geheim', log)).toEqual({ reason: 'unavailable' })
  })
})

describe('Wurf nach dem Start und this (erweiterungen/35)', () => {
  const message = { environment: absolutePath('/p'), text: 'Hallo', target: 'human:local' }

  it('ein synchroner Wurf in deliver ist uncertain, eine ungültige Antwort ebenso; fehlt die Methode, unavailable', async () => {
    const log = { error: vi.fn() }
    const throwing = checkedImpl(
      'message-delivery',
      'main',
      {
        deliver: () => {
          throw new TypeError('x')
        }
      },
      log
    )
    expect(await throwing?.deliver(message)).toEqual({ reason: 'uncertain' })
    const invalid = checkedImpl('message-delivery', 'main', { deliver: async () => ({ value: {} }) }, log)
    expect(await invalid?.deliver(message)).toEqual({ reason: 'uncertain' })
    expect(await checkedImpl('message-delivery', 'main', {}, log)?.deliver(message)).toEqual({ reason: 'unavailable' })
  })

  it('die Methode läuft mit this = Objekt des Anbieters', async () => {
    const provider = {
      threadId: 'aus-this',
      async deliver(this: { threadId: string }) {
        return { value: { threadId: this.threadId } }
      }
    }
    const impl = checkedImpl('message-delivery', 'main', provider, { error: vi.fn() })
    expect(await impl?.deliver(message)).toEqual({ value: { threadId: 'aus-this' } })
  })
})
