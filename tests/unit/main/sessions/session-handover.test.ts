import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { HistoryEntry } from '@src/shared/session'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { sessionHandover } from '@src/main/sessions/session-handover'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/projekt')
const parts = { ask: true, latest: true, files: true }
const request = { sessionId: sid('vorlage'), prompt: 'Weiter', parts }

function setup(history: HistoryEntry[] | Error, cwd: string | undefined = '/projekt') {
  const deps = {
    promptText: catalogueTexts('de'),
    cwdInEnvironment: vi.fn(async () => (cwd ? absolutePath(cwd) : undefined)),
    historyOf: vi.fn(async (_id: string, authorize: () => Promise<boolean>) => {
      if (!(await authorize())) return { reason: 'denied' as const }
      if (history instanceof Error) throw history
      return { value: history }
    })
  }
  return deps
}
const history: HistoryEntry[] = [
  { kind: 'message', role: 'user', text: 'Bau es' },
  { kind: 'tool', name: 'Edit', subagent: false, target: 'a.ts' },
  { kind: 'message', role: 'assistant', text: 'Gebaut' }
]

describe('sessionHandover', () => {
  it('setzt die erste Nachricht aus dem Verlauf der Vorlage zusammen', async () => {
    const reply = await sessionHandover(setup(history), root, request)
    expect(reply).toEqual({ value: expect.stringMatching(/^Weiter\n[^]*> Bau es\n[^]*> Gebaut\n[^]*> a\.ts$/) })
  })

  it('liest ohne gewählten Teil keinen Verlauf', async () => {
    const deps = setup(history)
    const none = { ask: false, latest: false, files: false }
    expect(await sessionHandover(deps, root, { ...request, parts: none })).toEqual({ value: 'Weiter' })
    expect(deps.historyOf).not.toHaveBeenCalled()
  })

  it.each([
    ['ohne Transkript', () => setup([])],
    ['mit einem Lesefehler', () => setup(new Error('EACCES'))]
  ])('nennt %s den Grund, statt zu werfen', async (_name, deps) => {
    expect(await sessionHandover(deps(), root, request)).toEqual({ reason: 'no-history' })
  })

  it('gibt aus einer fremden Umgebung nichts heraus', async () => {
    const deps = { ...setup(history), cwdInEnvironment: vi.fn(async () => undefined) }
    expect(await sessionHandover(deps, root, request)).toEqual({ reason: 'no-history' })
  })
})
