/**
 * Das Protokoll der Schreibzugriffe (user-interface/15): Ein Transport um den falschen Transport, der jede Anfrage und
 * Nachricht meldet, die im Backend etwas ändern würde. Was ändert, steht am Eintrag des Vertrags (`reads` in
 * src/shared/contract/define.ts). Bei Dateien kommen Pfad und Inhalt dazu, damit das Panel zeigt, was wohin ginge.
 */
import { contractEntries } from '@src/shared/contract'
import type { Transport } from '@src/shared/contract/client'
import { isRecord } from '@src/shared/util/as-object'

/** Ein Schreibzugriff: Kanal und Nutzlast, bei einer Datei auch Pfad und Inhalt. */
export interface WriteEntry {
  channel: string
  payload: unknown
  path?: string
  content?: string
}

const writing = new Set(
  contractEntries.filter((entry) => entry.kind !== 'event' && !entry.reads).map((entry) => entry.channel)
)

function entryOf(channel: string, payload: unknown): WriteEntry {
  if (!isRecord(payload) || typeof payload['path'] !== 'string') return { channel, payload }
  const content = [payload['text'], payload['content']].find((value) => typeof value === 'string')
  return typeof content === 'string'
    ? { channel, payload, path: payload['path'], content }
    : { channel, payload, path: payload['path'] }
}

export function logWrites(transport: Transport, record: (entry: WriteEntry) => void): Transport {
  const note = (channel: string, input: unknown): void => {
    if (writing.has(channel)) record(entryOf(channel, structuredClone(input)))
  }
  return {
    ...transport,
    invoke: (channel, input) => {
      note(channel, input)
      return transport.invoke(channel, input)
    },
    send: (channel, input) => {
      note(channel, input)
      transport.send(channel, input)
    }
  }
}
