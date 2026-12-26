/**
 * Der Weg der Handyseite zum Rechner: Anfragen und Änderungsmeldungen über HTTPS mit dem Zugang dieses Geräts. Kein
 * `api.*`: Auf dem Handy gibt es keinen Hauptprozess, nur den lokalen Server (src/main/adapters/remote-control).
 */
import { remoteHeaders, remoteItems } from '../../../../shared/remote'

export type Answer = { status: number; text: string } | { reason: 'offline' }

/** Länger als eine Anfrage: Ein Auftrag prüft am Rechner erst Terminal und Berechtigungen. */
const READ_MS = 8_000
const WRITE_MS = 60_000

const common = { credentials: 'omit', redirect: 'error' } as const

/** Mit `body` ein POST, sonst ein GET. `left` bricht ab, wenn niemand mehr auf die Antwort wartet. */
export async function request(token: string, path: string, body?: unknown, left?: AbortSignal): Promise<Answer> {
  const write = body !== undefined
  const late = AbortSignal.timeout(write ? WRITE_MS : READ_MS)
  try {
    const response = await fetch(path, {
      ...common,
      method: write ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: write ? JSON.stringify(body) : null,
      signal: left ? AbortSignal.any([left, late]) : late
    })
    return { status: response.status, text: await response.text() }
  } catch {
    return { reason: 'offline' }
  }
}

/** Was der Rechner beim Öffnen des Stroms über dieses Gerät sagt. */
interface DeviceInfo {
  label: string
  control: boolean
  start: boolean
  /** Ob der Rechner Pull Requests anbietet. */
  pulls: boolean
  /** Ob er die Inbox und ihre Agenten anbietet. */
  inbox: boolean
}

/**
 * Hört auf Änderungen, bis der Strom endet. Er meldet nur, dass sich etwas geändert hat; die Daten holt `request`.
 * `topic` leer: die Liste, sonst die ID einer Session.
 */
export async function follow(
  token: string,
  topic: string,
  signal: AbortSignal,
  on: { open(device: DeviceInfo): void; changed(): void }
): Promise<void> {
  try {
    const response = await fetch(remoteItems.events + topic, {
      ...common,
      headers: { Authorization: `Bearer ${token}` },
      signal
    })
    if (!response.ok || !response.body) return
    const { headers } = response
    on.open({
      label: headers.get(remoteHeaders.device) ?? '',
      control: headers.get(remoteHeaders.control) === 'true',
      start: headers.get(remoteHeaders.start) === 'true',
      pulls: headers.get(remoteHeaders.pulls) === 'true',
      inbox: headers.get(remoteHeaders.inbox) === 'true'
    })
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let rest = ''
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      const events = (rest + chunk.value).split('\n\n')
      rest = events.pop() ?? ''
      if (events.some((event) => event.startsWith('data:'))) on.changed()
    }
  } catch {
    // Abgebrochen oder Verbindung verloren: Wer zuhört, verbindet sich neu.
  }
}
