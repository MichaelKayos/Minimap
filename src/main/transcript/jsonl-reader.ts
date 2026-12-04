/**
 * JSONL-Leser: liest aus Transkripten, was die Kachel zeigt. Das Zeilenformat
 * ist intern und kann sich mit jedem Release ändern. Darum liest er nur wenige
 * Felder, prüft jedes davon und übergeht alles, was er nicht versteht.
 */
import { open } from 'node:fs/promises'
import { originOfEntrypoint, type Origin } from '../../shared/session'
import { asTyped, continuationLine, MARKERS, messageLine, textOf } from './transcript-lines'

export interface TranscriptSummary {
  model?: string
  /** Aus dem `entrypoint` der jüngsten Zeile, die ihn nennt. */
  origin?: Origin
  lastMessage?: string
  /** Die letzten Nachrichten, die älteste zuerst. */
  recentMessages?: string[]
  /** Die ID, unter der die Unterhaltung weiterläuft. Danach sprach hier niemand mehr. */
  continuedIn?: string
}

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
  // Von hinten, denn gesucht ist jeweils das Letzte.
  const lines = text.split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    if (summary.model && summary.lastMessage && recentMessages.length >= RECENT_MESSAGE_COUNT) {
      break
    }
    if (!spoken) summary.continuedIn ??= continuationLine(lines[i]!)
    const found = messageLine(lines[i]!)
    if (!found) continue
    const { role, message, entrypoint } = found
    summary.origin ??= originOfEntrypoint(entrypoint)
    // „<synthetic>“ steht an Zeilen, die Claude Code ohne Model erzeugt hat.
    const { model } = message
    if (role === 'assistant' && typeof model === 'string' && model !== '<synthetic>') {
      summary.model ??= model || undefined
    }
    const raw = textOf(message.content)
    const messageText = shorten(role === 'user' ? asTyped(raw) : raw)
    const isMessage = !!messageText && !MARKERS.test(messageText)
    // Eine Antwort zählt auch ohne Text, etwa nur mit einem Werkzeug-Aufruf.
    spoken ||= role === 'assistant' || isMessage
    if (isMessage) {
      summary.lastMessage ??= messageText
      if (recentMessages.length < RECENT_MESSAGE_COUNT) recentMessages.unshift(messageText)
    }
  }
  if (recentMessages.length) summary.recentMessages = recentMessages
  return summary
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
        const isComplete =
          summary.model &&
          summary.lastMessage &&
          (summary.recentMessages?.length ?? 0) >= RECENT_MESSAGE_COUNT
        if (start === 0 || isComplete) return summary
      }
    } finally {
      await handle.close()
    }
  } catch {
    return {}
  }
}
