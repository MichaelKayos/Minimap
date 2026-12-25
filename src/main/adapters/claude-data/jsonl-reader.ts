/**
 * JSONL-Leser: liest aus Transkripten, was die Kachel zeigt. Das Zeilenformat
 * ist intern und kann sich mit jedem Release ändern. Darum liest er nur wenige
 * Felder, prüft jedes davon und übergeht alles, was er nicht versteht.
 */
import { createReadStream } from 'node:fs'
import { open } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { originOfEntrypoint } from '../../../shared/session'
import type { TranscriptSummary } from '../../ports/claude-data'
import {
  asTyped,
  continuationLine,
  jobOfLine,
  MARKERS,
  messageLine,
  textOf,
  turnEnd
} from '../../../shared/claude-data/transcript-lines'

const MAX_MESSAGE_LENGTH = 300

/** Der Text als eine Zeile, höchstens so lang, wie eine Kachel ihn zeigen kann. */
function shorten(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > MAX_MESSAGE_LENGTH ? `${line.slice(0, MAX_MESSAGE_LENGTH)}…` : line
}

/** So viele letzte Nachrichten hält die Zusammenfassung fest. */
const RECENT_MESSAGE_COUNT = 6

export function summarizeTranscript(text: string): TranscriptSummary {
  const summary: TranscriptSummary = {}
  const recentMessages: string[] = []
  /** Es kam schon ein Beitrag. Was davor steht, ist überholt. */
  let spoken = false
  /** Wie der letzte Zug endet; die erste Zeile von hinten, die es sagt. */
  let ending: ReturnType<typeof turnEnd>
  // Von hinten, denn gesucht ist jeweils das Letzte.
  const lines = text.split('\n')
  for (let i = lines.length - 1; i >= 0 && !isComplete(summary, recentMessages.length); i--) {
    if (!spoken) summary.continuedIn ??= continuationLine(lines[i]!)
    const found = messageLine(lines[i]!)
    if (!found) continue
    ending ??= turnEnd(found)
    if (!Number.isNaN(found.at)) summary.lastMessageAt ??= found.at
    spoken = takeMessage(summary, recentMessages, found) || spoken
  }
  if (recentMessages.length) summary.recentMessages = recentMessages
  if (ending === 'interrupted') summary.lastTurnInterrupted = true
  return summary
}

/** Model, letzte Nachricht und genug letzte Nachrichten sind gefunden. */
function isComplete(summary: TranscriptSummary, recentCount: number): boolean {
  return !!summary.model && !!summary.lastMessage && recentCount >= RECENT_MESSAGE_COUNT
}

/**
 * Nimmt aus einem Beitrag, was der Zusammenfassung noch fehlt. `true`: Er
 * zählt als Beitrag; eine Antwort auch ohne Text, etwa nur mit einem Werkzeug-Aufruf.
 */
function takeMessage(
  summary: TranscriptSummary,
  recentMessages: string[],
  { role, message, entrypoint, background }: NonNullable<ReturnType<typeof messageLine>>
): boolean {
  summary.origin ??= originOfEntrypoint(entrypoint)
  if (background) summary.background = true
  // „<synthetic>“ steht an Zeilen, die Claude Code ohne Model erzeugt hat.
  const { model } = message
  if (role === 'assistant' && typeof model === 'string' && model !== '<synthetic>') {
    summary.model ??= model || undefined
  }
  const raw = textOf(message['content'])
  const messageText = shorten(role === 'user' ? asTyped(raw) : raw)
  const isMessage = !!messageText && !MARKERS.test(messageText)
  if (isMessage) {
    summary.lastMessage ??= messageText
    if (recentMessages.length < RECENT_MESSAGE_COUNT) recentMessages.unshift(messageText)
  }
  return role === 'assistant' || isMessage
}

const FIRST_TAIL_BYTES = 64 * 1024

/**
 * Liest von einer Transkript-Datei nur so viel vom Ende, wie nötig ist, denn
 * Transkripte werden groß. Ist die Datei nicht lesbar, fehlen alle Angaben.
 */
export async function readTranscriptSummary(file: string): Promise<TranscriptSummary> {
  try {
    const handle = await open(file, 'r')
    try {
      const { size } = await handle.stat()
      for (let length = FIRST_TAIL_BYTES; ; length *= 8) {
        const start = Math.max(0, size - length)
        const buffer = Buffer.alloc(size - start)
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, start)
        // Eine angeschnittene erste Zeile ist kein JSON und wird übergangen.
        const summary = summarizeTranscript(buffer.toString('utf8', 0, bytesRead))
        if (start === 0 || isComplete(summary, summary.recentMessages?.length ?? 0)) return summary
      }
    } finally {
      await handle.close()
    }
  } catch {
    return {}
  }
}

/** Der Job eines Transkripts, und ob sich daran nichts mehr ändert. */
export interface TranscriptJob {
  job?: string | undefined
  /** Der Anfang ist geschrieben: Ein Job, der jetzt fehlt, kommt nicht mehr. */
  settled: boolean
}

/** Weiter als bis hierher steht der Prompt-Schnappschuss nie. */
const MAX_HEAD_BYTES = 4 * 1024 * 1024

/**
 * Liest den Anfang eines Transkripts bis zum Prompt-Schnappschuss, der den Job
 * nennt. Er steht vor der ersten Antwort des Models; danach sucht der Leser
 * nicht weiter. Ist die Datei nicht lesbar, fehlt der Job.
 */
export async function readTranscriptJob(file: string): Promise<TranscriptJob> {
  const stream = createReadStream(file, { encoding: 'utf8', end: MAX_HEAD_BYTES - 1 })
  const lines = createInterface({ input: stream, crlfDelay: Infinity })
  try {
    for await (const line of lines) {
      const job = jobOfLine(line)
      if (job) return { job, settled: true }
      if (messageLine(line)?.role === 'assistant') return { settled: true }
    }
    return { settled: stream.bytesRead >= MAX_HEAD_BYTES }
  } catch {
    return { settled: false }
  } finally {
    lines.close()
    stream.destroy()
  }
}
