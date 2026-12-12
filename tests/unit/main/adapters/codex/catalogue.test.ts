import { afterEach, expect, it, vi } from 'vitest'
import { planModels } from '@src/main/adapters/codex/catalogue'

afterEach(() => {
  vi.unstubAllGlobals()
})

function respond(body: unknown, status = 200) {
  const request = vi.fn(async () => Response.json(body, { status }))
  vi.stubGlobal('fetch', request)
  return request
}

it('fragt mit dem Abo-Token ohne Weiterleitung an und übernimmt nur gelistete Modelle', async () => {
  const request = respond({
    models: [
      { slug: 'eins', visibility: 'list' },
      { slug: 'intern', visibility: 'hidden' },
      { slug: 'zwei', visibility: 'list' }
    ]
  })
  expect(await planModels('test-token')).toEqual({ value: ['eins', 'zwei'] })
  expect(request).toHaveBeenCalledWith(
    'https://api.openai.com/v1/models',
    expect.objectContaining({ headers: { Authorization: 'Bearer test-token' }, redirect: 'error' })
  )
})

it.each([
  [401, 'revoked'],
  [403, 'not-entitled'],
  [429, 'rate-limited'],
  [503, 'offline']
])('meldet bei HTTP %i den Grund %s', async (status, reason) => {
  respond({}, status)
  expect(await planModels('token')).toEqual({ reason })
})

it('unterscheidet fehlende Freigaben von einer ungültigen Modellliste', async () => {
  respond({ models: [{ slug: 'intern', visibility: 'hidden' }] })
  expect(await planModels('token')).toEqual({ reason: 'not-entitled' })
  respond({ models: [{ visibility: 'list' }] })
  expect(await planModels('token')).toEqual({ reason: 'invalid-result' })
})

it('meldet eine abgebrochene Verbindung als offline', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Verbindung abgebrochen')))
  expect(await planModels('token')).toEqual({ reason: 'offline' })
})
