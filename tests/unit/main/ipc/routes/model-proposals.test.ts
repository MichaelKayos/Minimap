import { catalogueTexts } from '@src/shared/prompts/text-of'
import { createTurns } from '@src/main/ipc/plugins/studio-assistants/turns'
import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ideation } from '@src/shared/contract/ideation'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection } from '@src/main/ports/connection'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'
import { ConnectionScope } from '@src/main/page/connection-scope'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeIdeation } from '@src/main/ipc/plugins/studio-assistants/ideation'

const root = absolutePath('/testordner')
const input = { environment: root, idea: 'Eine Anfrage', revision: 4, types: ['Lieferung'] }
const entry = {
  role: 'Gestaltung',
  idea: 'Paket',
  target: 'Bestellung',
  author: 'A',
  assumption: 'Wann?',
  fields: [{ title: 'Ende', kind: 'date' }]
}
function setup() {
  const turns = createTurns()
  const page = fakePage(1)
  const scope = new ConnectionScope(vi.fn())
  const env = { name: 'Test', path: root }
  const review = vi.fn<NonNullable<NativeAgentProvider['review']>>(async () => ({
    value: JSON.stringify([entry, entry])
  }))
  const native = { ...fakeNativeProvider('complete', 'claude'), review }
  const dialog = vi.fn(async () => 1)
  const allowed = vi.fn(() => true)
  const { call } = routeHarness<WindowConnection>((router) =>
    routeIdeation(router, {
      turns,
      promptText: catalogueTexts('en'),
      dialog: { message: dialog },
      registry: { environmentOf: () => env },
      scopeOf: () => scope,
      files: environmentFiles,
      lease: async (_id, action) => action(),
      provider: undefined,
      providers: { resolve: () => ({ instanceId: 'claude', native }) },
      policy: { allows: allowed }
    })
  )
  return { turns, request: () => call(ideation.proposals, input, page), env, scope, dialog, review, allowed }
}
it('zeigt den genauen Kontext und sendet weder Projektordner noch Dateiinhalte an die isolierte Sitzung', async () => {
  const { request, dialog, review } = setup()
  const result = await request()
  expect(result).toHaveProperty('body')
  const data = JSON.stringify({ idea: input.idea, revision: 4, types: input.types })
  expect(dialog).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ defaultId: 0, detail: expect.stringContaining(data) })
  )
  const params = review.mock.calls[0]?.[0]
  expect(params?.prompt).toContain(data)
  expect(params?.prompt).not.toContain(root)
  expect(params).not.toHaveProperty('cwd')
})
it('verlangt eine ausdrückliche Freigabe und prüft die Umgebung danach erneut', async () => {
  const { request, dialog, review, env, allowed } = setup()
  dialog.mockResolvedValueOnce(0)
  expect(await request()).toEqual({ reason: 'denied' })
  allowed.mockReturnValueOnce(false)
  expect(await request()).toEqual({ reason: 'denied' })
  dialog.mockImplementationOnce(async () => {
    env.path = absolutePath('/fremd')
    return 1
  })
  expect(await request()).toEqual({ reason: 'denied' })
  expect(review).not.toHaveBeenCalled()
})
it('weist ungültige Antworten ab und bricht beim Schließen des Fensters ab', async () => {
  const { request, scope, review } = setup()
  review.mockResolvedValueOnce({ value: '[{}]' })
  expect(await request()).toEqual({ reason: 'invalid' })
  review.mockImplementationOnce(async ({ signal, allowed }) => {
    scope.dispose()
    expect(signal.aborted).toBe(true)
    expect(allowed()).toBe(false)
    return { value: JSON.stringify([entry, entry]) }
  })
  expect(await request()).toEqual({ reason: 'cancelled' })
})

it('zählt Vorschläge als laufende Arbeit und verwirft die Antwort beim Abschalten', async () => {
  const { request, turns, review } = setup()
  review.mockImplementationOnce(async ({ signal }) => {
    expect(turns.count()).toBe(1)
    turns.dispose()
    expect(signal.aborted).toBe(true)
    return { value: JSON.stringify([entry, entry]) }
  })
  expect(await request()).toEqual({ reason: 'cancelled' })
  expect(turns.count()).toBe(0)
})
