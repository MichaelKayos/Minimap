/**
 * JSONL-Leser: liest aus Transkripten, was die Kachel zeigt. Das Zeilenformat
 * ist intern und kann sich mit jedem Release ändern. Darum liest er nur wenige
 * Felder, prüft jedes davon und übergeht alles, was er nicht versteht.
 */
import { open } from 'node:fs/promises'
import { originOfEntrypoint } from '../../../shared/session'
import type { TranscriptSummary } from '../../ports/claude-data'
import { asTyped, continuationLine, MARKERS, messageLine, textOf } from '../../../shared/claude-data/transcript-lines'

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
  for (let i = lines.length - 1; i >= 0 && !isComplete(summary, recentMessages.length); i--) {
    if (!spoken) summary.continuedIn ??= continuationLine(lines[i]!)
    const found = messageLine(lines[i]!)
    if (found) spoken = takeMessage(summary, recentMessages, found) || spoken
  }
  if (recentMessages.length) summary.recentMessages = recentMessages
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
  { role, message, entrypoint }: NonNullable<ReturnType<typeof messageLine>>
): boolean {
  summary.origin ??= originOfEntrypoint(entrypoint)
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
