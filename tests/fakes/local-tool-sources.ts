/**
 * Ersatz für Minimaps eigene Quellen der Schleife (Ports `ExtensionToolCalls`, `StudioToolCalls` und der
 * Mail-Handler eines Laufs, `src/main/ports/local-tools.ts`): Jeder Aufruf steht in `calls`; `granted` schaltet das
 * Recht der Session je Quelle, auch mitten im Lauf.
 */
import type { MailToolAction, NativeReply } from '../../src/main/ports/native-agent-provider'
import type { ExtensionToolCalls, LocalToolSources, StudioToolCalls } from '../../src/main/ports/local-tools'

export function fakeLocalToolSources() {
  const calls: { source: 'extensions' | 'studio' | 'mail'; name: string; input: unknown; callId?: string }[] = []
  const granted = { extensions: true, studio: true }
  const extensions: ExtensionToolCalls = {
    available: async () => granted.extensions,
    async call(_folder, tool, input) {
      calls.push({ source: 'extensions', name: tool, input })
      if (!granted.extensions) return { reason: 'not-granted' }
      if (tool === 'build_extension') return { reason: 'build-failed', detail: { tail: 'Fehler' } }
      return { ok: true, result: { tool, valid: true } }
    }
  }
  const studio: StudioToolCalls = {
    granted: () => granted.studio,
    async report(_session, input) {
      calls.push({ source: 'studio', name: 'report_result', input })
      return granted.studio ? { ok: true, result: { recorded: true } } : { reason: 'revoked' }
    }
  }
  async function mail(callId: string, action: MailToolAction): Promise<NativeReply<string>> {
    calls.push({ source: 'mail', name: action.kind, input: action, callId })
    if (action.kind === 'list') return { value: JSON.stringify({ targets: [] }) }
    if (action.kind === 'send') return { value: JSON.stringify({ id: 'auftrag' }) }
    return { reason: 'permission-required' }
  }
  const sources: LocalToolSources = { extensions, studio }
  return { sources, mail, calls, granted }
}
