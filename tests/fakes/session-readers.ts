/** Eine Session der Umgebung für die gemeinsamen Proben des Katalogs, ohne Fenster. */
import { testSessionRegister } from './session-service'
import type { NativeSessions } from '@src/main/sessions'
import { fileContent } from '@src/main/sessions/native-context'
import type { AbsolutePath } from '@src/shared/brands'
import { sid } from './session-id'

export function sessionReaders(environment: AbsolutePath, entries: string[] = []) {
  const register = testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: () => {} }
  )
  register.start({
    handle: sid('s1'),
    place: { environment, cwd: environment },
    provider: 'codex',
    kind: 'native',
    holder: 'core',
    origin: { source: 'app' }
  })
  // Für die vier Zugänge dieselbe laufende Session. Die echten Adapter prüft session-turns.test.ts.
  const snapshot = {
    phase: 'active',
    providerId: 'codex',
    sessionId: sid('s1'),
    runId: 'run',
    sequence: 1,
    config: { profile: 'approval' },
    pending: [
      {
        kind: 'file',
        requestId: 'r',
        actionId: 'a',
        subject: 'Plan',
        choices: ['Privat'],
        change: { operation: 'edit', preview: 'Vorschau' }
      }
    ]
  }
  const accept = async () => ({ value: true })
  const feature = {
    version: '1',
    models: [{ id: 'm', efforts: [], defaultEffort: null }],
    profiles: ['read-only'],
    features: { interrupt: 'confirmed', steer: 'confirmed' }
  }
  const events: unknown[] = []
  const decisions = ['approve', 'deny']
  const listeners = new Set<(event: unknown) => void>()
  const native = {
    fileContent,
    sendTurn: accept,
    availableDecisions: () => decisions,
    overview: { list: () => ({ revision: 1, sessions: [{ id: snapshot.sessionId, kind: 'native' }] }) },
    find: () => ({
      value: {
        snapshot,
        start: accept,
        interrupt: accept,
        steer: async ({ text }: { text: string }) => {
          events.push({ kind: 'text-delta', text, sequence: ++snapshot.sequence, runId: snapshot.runId })
          return accept()
        },
        answer: accept,
        replay: () => ({ events }),
        subscribe: (listener: (event: unknown) => void) => {
          listeners.add(listener)
          return {
            dispose() {
              listeners.delete(listener)
            }
          }
        }
      }
    }),
    canProbe: () => true,
    discover: async () => ({ value: { kind: 'list', items: [] } }),
    folders: async () => ({ value: [] }),
    folderSkills: async () => ({ value: [] }),
    folderFiles: async () => ({ value: entries }),
    providerFor: () => ({
      connection: async () => ({ state: 'ready', subscription: false, accountId: 'user' }),
      inspectRuntime: async () => ({ version: '1.2.3', protocol: 'read-only', reason: null }),
      capabilities: async () => ({ value: feature })
    }),
    permittedOptions: () => feature
  } as unknown as NativeSessions
  return {
    events,
    decisions,
    request: snapshot.pending[0]!,
    notifyRequest() {
      const event = { kind: 'requested', request: snapshot.pending[0], runId: 'run', sequence: ++snapshot.sequence }
      for (const listener of listeners) listener(event)
    },
    native: () => native,
    register,
    commands: {
      start: async () => ({ ok: true, value: { session: sid('s1') } }) as const,
      edit: async () => ({ ok: true, value: { session: sid('s1') } }) as const
    },
    refresh: async () => {},
    history: async () => [{ kind: 'message', role: 'user', text: 'Hallo' }] as const
  }
}

/** Eine aktive Nutzer-Erweiterung mit den im Test deklarierten Aufrufen. */
export function pluginCalls(...calls: string[]) {
  return {
    isOpen: () => true,
    contributed: {
      operations: [],
      handlerFor: () => undefined,
      onChange: () => ({ dispose() {} }),
      instructionsFor: () => [],
      callsOf: () => calls
    }
  }
}
