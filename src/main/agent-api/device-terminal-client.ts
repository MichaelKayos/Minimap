/** Die HTTPS-Antwort nimmt den ersten Stand des Stroms, die Ereignisadresse folgt seinen Änderungen. */
import * as v from 'valibot'
import { remoteRefused, remoteView, type RemoteAction, type RemoteReceipt } from '../../shared/remote'
import type { DeviceConnection } from '../ports/device-gate'
import type { Disposable } from '../ports/disposable'

export function terminalClient(gate: DeviceConnection | undefined, id: string, authorized: () => boolean) {
  async function input(fields: object): Promise<RemoteReceipt> {
    if (!gate) return { reason: 'gone' }
    const result = await gate.call('remote.input', { session: id, ...fields }, { deviceCurrent: authorized })
    if (!('reason' in result)) return { value: true }
    if (result.reason === 'no-window') return { reason: 'closed' }
    if (result.reason === 'rate-limited') return { reason: 'busy' }
    // Auch ein Entzug mitten im Senden. Was schon eingefügt war, bleibt dann ohne Enter im Terminal stehen.
    if (result.reason === 'no-access' || result.reason === 'access-revoked') return { reason: 'forbidden' }
    const known = v.safeParse(remoteRefused, result)
    return known.success ? known.output : { reason: 'gone' }
  }
  async function read() {
    const controller = new AbortController()
    try {
      const stream = await gate?.subscribe('remote.screen', { session: id }, { signal: controller.signal })
      if (!stream || 'reason' in stream) return
      for await (const part of stream) {
        if (!('snapshot' in part)) return
        const result = v.safeParse(remoteView, part.snapshot)
        return result.success ? result.output : undefined
      }
    } finally {
      controller.abort()
    }
  }
  function watch(changed: () => void, ended: (() => void) | undefined, overview: () => Disposable) {
    const controller = new AbortController()
    let fallback: Disposable | undefined
    let received = false
    const denied = (reason: string) => ['access-revoked', 'no-access', 'no-caller'].includes(reason)
    async function listen(): Promise<boolean> {
      const stream = await gate?.subscribe('remote.screen', { session: id }, { signal: controller.signal })
      if (!stream) return false
      if ('reason' in stream) return denied(stream.reason)
      for await (const part of stream) {
        if (controller.signal.aborted) return false
        if ('reason' in part) return denied(part.reason)
        if ('change' in part || 'snapshot' in part) {
          received = true
          changed()
        }
      }
      return false
    }
    // Zwischen Wahl der Quelle und erstem Stand kann das Terminal verschwinden. Ohne Stand
    // würde ein Schließen die Handyseite immer wieder zum selben leeren Strom verbinden.
    function finish(revoked: boolean) {
      if (controller.signal.aborted) return
      if (received || revoked || !authorized()) ended?.()
      else fallback = overview()
    }
    void listen().then(finish, () => finish(false))
    return {
      dispose() {
        controller.abort()
        fallback?.dispose()
      }
    }
  }
  return {
    read,
    watch,
    send: (prompt: string, sequence: number) => input({ kind: 'prompt', prompt, sequence }),
    async act(action: RemoteAction): Promise<RemoteReceipt> {
      if (action.decision === 'key') return input({ kind: 'key', key: action.key, sequence: action.sequence })
      if (action.decision === 'type') return input({ kind: 'text', text: action.text, sequence: action.sequence })
      return { reason: 'unsuited' }
    }
  }
}
