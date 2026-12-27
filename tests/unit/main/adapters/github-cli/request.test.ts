/** Der Weg zur REST-API mit Grund (workflows/85): leere Antworten, „gibt es schon“ und fehlendes Recht. */
import { describe, expect, it, vi } from 'vitest'
import { createRequest, requestFailure, type GhRun } from '@src/main/adapters/github-cli/request'

const get = { method: 'GET', path: 'repos/org/demo/pulls/1' } as const

describe('Anfrage an GitHub', () => {
  it('gibt Felder immer als Text weiter, auch wenn sie wie eine Datei aussehen', async () => {
    const run = vi.fn<GhRun>(async () => '{"sha":"a"}')
    const fields = { message: '@geheim.txt', 'tagger[name]': 'Minimap' }
    expect(await createRequest(run)({ method: 'POST', path: 'repos/org/demo/git/tags', fields })).toEqual({
      value: { sha: 'a' }
    })
    expect(run.mock.calls).toEqual([
      [
        [
          'api',
          '--hostname',
          'github.com',
          '-X',
          'POST',
          'repos/org/demo/git/tags',
          '-f',
          'message=@geheim.txt',
          '-f',
          'tagger[name]=Minimap'
        ]
      ]
    ])
  })

  it('nimmt eine leere Antwort als gelungen, kaputtes JSON und ein fehlendes gh nicht', async () => {
    expect(await createRequest(async () => '\n')({ ...get, method: 'DELETE' })).toEqual({ value: undefined })
    expect(await createRequest(async () => '<html>')(get)).toEqual({ reason: 'unavailable' })
    expect(await createRequest(async () => undefined)(get)).toEqual({ reason: 'unavailable' })
  })

  it('hält einen Fehler mit `errors` im Körper für einen Fehler', async () => {
    const run = async () => {
      throw Object.assign(new Error('gh'), {
        code: 1,
        stdout: '{"message":"Validation Failed","errors":[{"code":"custom"}]}',
        stderr: 'gh: Validation Failed (HTTP 422)'
      })
    }
    expect(await createRequest(run)({ ...get, method: 'POST' })).toEqual({ reason: 'unavailable' })
  })
})

describe('Warum eine Anfrage scheitert', () => {
  it.each<[object, 'GET' | 'POST' | 'DELETE', string]>([
    [{ code: 1, stderr: 'gh: Reference already exists (HTTP 422)' }, 'POST', 'exists'],
    [{ code: 1, stderr: 'gh: Reference does not exist (HTTP 422)' }, 'DELETE', 'missing'],
    [{ code: 1, stderr: 'gh: Resource not accessible by integration (HTTP 403)' }, 'POST', 'forbidden'],
    [{ code: 1, stderr: 'gh: You have exceeded a secondary rate limit (HTTP 403)' }, 'POST', 'rate-limit'],
    [{ code: 1, stderr: 'gh: Not Found (HTTP 404)' }, 'POST', 'forbidden'],
    [{ code: 1, stderr: 'gh: Not Found (HTTP 404)' }, 'GET', 'missing'],
    [{ code: 1, stderr: 'gh: Bad credentials (HTTP 401)' }, 'POST', 'signed-out'],
    [{ code: 4, stderr: '' }, 'POST', 'signed-out'],
    [{ code: null, killed: true, stderr: '' }, 'POST', 'offline'],
    [{ code: 1, stderr: 'error connecting to api.github.com' }, 'POST', 'offline'],
    [{ code: 1, stderr: 'gh: Server Error (HTTP 500)' }, 'POST', 'unavailable']
  ])('%j bei %s: %s', (error, method, reason) => {
    expect(requestFailure(error, method)).toEqual({ reason })
  })
})
