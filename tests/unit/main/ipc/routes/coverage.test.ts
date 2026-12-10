import { beforeAll, describe, expect, it, vi } from 'vitest'
import { contract } from '../../../../../src/shared/contract'
import { app } from '../../../../../src/shared/contract/app'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { createWindowScopes } from '../../../../../src/main/page/window-scope'
import { routeAll, type RouteDependencies } from '../../../../../src/main/ipc/routes/all'

// Die Route des Workflows legt beim Anmelden Beobachter an: hier nicht.
vi.mock('../../../../../src/main/workflow/watch', () => ({ onRepoConfigChange: vi.fn(), onTemplatesChange: vi.fn() }))

/** Zeichnet auf, welche Kanäle einen Handler bekommen, und zählt jeden. */
function recordingRouter(): { router: AppRouter; registered: Map<string, number> } {
  const registered = new Map<string, number>()
  const record = (entry: { channel: string }) => {
    registered.set(entry.channel, (registered.get(entry.channel) ?? 0) + 1)
    return { dispose() {} }
  }
  return { router: { handle: record, on: record } as unknown as AppRouter, registered }
}

const entries = Object.values(contract).flatMap((section) => Object.values(section))
const handled = entries
  .filter((entry) => entry.kind === 'request' || entry.kind === 'message')
  .map((entry) => entry.channel)

describe('Jeder Eintrag des Vertrags hat genau einen Handler (A9)', () => {
  let registered: Map<string, number>

  beforeAll(() => {
    const recording = recordingRouter()
    registered = recording.registered
    // Abhängigkeiten sind Fakes: Die Routen halten sie nur, bis eine Anfrage kommt.
    routeAll(recording.router, {
      platform: { id: 'linux' },
      cli: {},
      data: {},
      sessionIdOf: () => undefined,
      pty: {},
      sessions: {},
      windows: {},
      files: {},
      scopes: createWindowScopes(() => {}),
      system: {},
      appFiles: { file: (name: string) => `/profil/${name}` },
      claudeReady: {},
      opener: {}
    } as unknown as RouteDependencies)
  })

  it('jede Anfrage und jede Nachricht ist genau einmal angemeldet, auch app.answerLeave', () => {
    expect(handled.length).toBeGreaterThan(50)
    expect(handled).toContain('app.answer-leave')
    const wrong = handled
      .filter((channel) => registered.get(channel) !== 1)
      .map((channel) => `${channel}: ${registered.get(channel) ?? 0}x`)
    expect(wrong).toEqual([])
  })

  it('nichts ist angemeldet, was der Vertrag nicht kennt; Ereignisse haben keinen Handler, auch leaveRequested', () => {
    expect(app.leaveRequested.kind).toBe('event')
    expect(handled).not.toContain(app.leaveRequested.channel)
    expect([...registered.keys()].filter((channel) => !handled.includes(channel))).toEqual([])
  })
})
