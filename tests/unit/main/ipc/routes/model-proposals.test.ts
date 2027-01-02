import { catalogueTexts } from '@src/shared/prompts/text-of'
import { createTurns } from '@src/main/ipc/plugins/studio-assistants/turns'
import { it, expect, vi } from 'vitest'
import { testSessionRegister } from '@tests/fakes/session-service'
import { isolatedAssistants } from '@src/main/sessions'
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
  const register = testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: vi.fn() }
  )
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
      isolatedAssistants: isolatedAssistants(register, () => native),
      policy: { allows: allowed }
    })
  )
  return {
    register,
    native,
    turns,
    request: () => call(ideation.proposals, input, page),
    env,
    scope,
    dialog,
    review,
    allowed
  }
}
it('zeigt den genauen Kontext und sendet weder Projektordner noch Dateiinhalte an die isolierte Sitzung', async () => {
  const { request, dialog, review, register } = setup()
  review.mockImplementationOnce(async ({ sessionId }) => {
    expect(register.get(sessionId)).toMatchObject({
      place: { environment: root },
      lifecycle: 'live',
      activity: 'running',
      origin: { singleTurn: 'assistant' }
    })
    return { value: JSON.stringify([entry, entry]) }
  })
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
  const { records } = register.snapshot()
  expect(records).toMatchObject([{ id: params?.sessionId, lifecycle: 'ended', reason: 'exited' }])
  expect(JSON.stringify(records)).not.toMatch(/Eine Anfrage|Bestellung|Lieferung/)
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
  const { request, turns, review, register } = setup()
  review.mockImplementationOnce(async ({ signal }) => {
    expect(turns.count()).toBe(1)
    expect(turns.count(root)).toBe(1)
    expect(turns.count(absolutePath('/anders'))).toBe(0)
    turns.dispose()
    expect(signal.aborted).toBe(true)
    return { value: JSON.stringify([entry, entry]) }
  })
  expect(await request()).toEqual({ reason: 'cancelled' })
  expect(turns.count()).toBe(0)
  expect(register.snapshot().records).toMatchObject([{ reason: 'stopped' }])
})

it('verweigert den Wechsel der isolierten Funktion während der Einwilligung', async () => {
  const { request, native, register, dialog, review } = setup()
  const replacement = vi.fn<NonNullable<NativeAgentProvider['review']>>(async () => ({ value: '[]' }))
  dialog.mockImplementationOnce(async () => {
    native.review = replacement
    return 1
  })
  expect(await request()).toEqual({ reason: 'denied' })
  expect(review).not.toHaveBeenCalled()
  expect(replacement).not.toHaveBeenCalled()
  expect(register.snapshot().records).toEqual([])
})

it('prüft die Einwilligung nach der Anmeldung im Register vor dem Modellaufruf erneut', async () => {
  const { request, register, allowed, review } = setup()
  register.subscribe(() => allowed.mockReturnValue(false))
  expect(await request()).toEqual({ reason: 'cancelled' })
  expect(review).not.toHaveBeenCalled()
  expect(register.snapshot().records).toMatchObject([{ reason: 'stopped' }])
})

it('unterscheidet sensible Antworten von Anbieterfehlern und beendet beide als Fehler', async () => {
  const { request, register, review } = setup()
  review.mockResolvedValueOnce({ value: 'Bearer test' })
  expect(await request()).toEqual({ reason: 'sensitive' })
  review.mockResolvedValueOnce({ reason: 'invalid' })
  expect(await request()).toEqual({ reason: 'unavailable' })
  expect(register.snapshot().records).toMatchObject([{ reason: 'failed' }, { reason: 'failed' }])
})
