/**
 * `status.set` der API v1 (erweiterungen/28, Entscheidung 6): ein Wort aus `contributes.status.words` geht an den
 * Weg zur Statusleiste, ein fremdes ist `unknown-word`, ohne Weg `not-running`, `undefined` nimmt es weg.
 */
import { describe, expect, it, vi } from 'vitest'
import { createExtensionApi, type ExtensionApiClient } from '@src/shared/extension-api/client'

const client = { extensionApi: {}, events: {} } as unknown as ExtensionApiClient
const repeat = () => () => undefined

describe('status.set (erweiterungen/28)', () => {
  it('ein bekanntes Wort geht an setStatus; undefined nimmt es weg (null)', async () => {
    const setStatus = vi.fn()
    const { api } = createExtensionApi(client, { id: 'zaehler', statusWords: ['counted'], setStatus }, repeat)
    expect(await api.status.set('counted')).toEqual({ set: true })
    expect(await api.status.set(undefined)).toEqual({ set: true })
    expect(setStatus.mock.calls).toEqual([['counted'], [null]])
  })

  it('ein Wort, das das Manifest nicht nennt, ist unknown-word, ohne Aufruf', async () => {
    const setStatus = vi.fn()
    const { api } = createExtensionApi(client, { id: 'zaehler', statusWords: ['counted'], setStatus }, repeat)
    expect(await api.status.set('cleared')).toEqual({ reason: 'unknown-word' })
    expect(setStatus).not.toHaveBeenCalled()
  })

  it('ohne Weg zur Statusleiste ist es not-running', async () => {
    const { api } = createExtensionApi(client, { id: 'zaehler', statusWords: ['counted'] }, repeat)
    expect(await api.status.set('counted')).toEqual({ reason: 'not-running' })
  })
})
