/**
 * Ein Kern zum Nachspielen über einen Strom von Rahmen (erweiterungen/12): grüßt mit `welcome`, beantwortet Anfragen
 * aus `answers` je Kanal und hält jede Nachricht in der Reihenfolge des Eingangs. Für Tests des Erweiterungs-Hosts,
 * die den Kern nicht importieren (Zone `extension-host` kennt nur shared). Den echten Router hinter dem Adapter
 * prüfen `tests/unit/main/ipc/extension-host-port.test.ts` und die Aufsicht in `tests/unit/main/ipc/plugins/`.
 */
import type { FrameStream } from '@src/shared/contract/frames'
import { isRecord } from '@src/shared/util/as-object'

export function fakeCore(stream: FrameStream<unknown>, answers: Readonly<Record<string, (input: unknown) => unknown>>) {
  const messages: Array<{ channel: string; input: unknown }> = []
  stream.receive({
    frame(frame) {
      if (!isRecord(frame)) return
      const { type, channel, id, input } = frame as { type: string; channel: string; id: number; input: unknown }
      if (type === 'hello')
        stream.post({
          type: 'welcome',
          connection: 'extension-host:1',
          boot: { host: { id: 'linux' }, language: 'de' }
        })
      if (type === 'req') stream.post({ type: 'res', id, output: answers[channel]?.(input) })
      if (type === 'msg') messages.push({ channel, input })
    },
    closed: () => {}
  })
  return {
    messages,
    /** Ein Ereignis an den Host, wie `Connection.send`. */
    send: (channel: string, value: unknown) => stream.post({ type: 'evt', channel, value }),
    close: () => stream.close('closed')
  }
}
