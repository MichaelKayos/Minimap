/**
 * Teil des JSONL-Lesers: was die Dateien über die Subagents einer Session sagen.
 * Beides ist intern und kann sich mit jedem Release ändern.
 *
 * `agent-<ID>.meta.json` bekommt `"finished": true`, wenn ein Subagent zu Ende
 * ist, auch nach einem Fehler. Stoppt ihn der Nutzer, steht dort stattdessen
 * `"stoppedByUser": true`. Stoppt ihn die Session, steht dort nichts. Das nennt
 * dann nur das Eltern-Transkript. Beim Fortsetzen fällt `finished` wieder weg.
 */
import { open, readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { SubagentStatus } from '../../shared/session'
import { cleanSessionName } from '../../shared/session-name'
import { isObject, parseLine, type Json } from './transcript-lines'

export interface SubagentMeta {
  /** Eine Zeile. Der Text stammt vom Model und ist nicht vertrauenswürdig. */
  name: string
  /** Die Datei selbst sagt, dass er zu Ende ist. */
  ended: boolean
}

/** Gilt, solange sich eine Datei noch nie ganz lesen ließ. */
export const UNREAD_META: SubagentMeta = { name: '–', ended: false }

export function isSubagentMetaName(fileName: string): boolean {
  return fileName.startsWith('agent-') && fileName.endsWith('.meta.json')
}

export function subagentIdOf(metaFile: string): string {
  return basename(metaFile, '.meta.json').slice('agent-'.length)
}

function nameOf(meta: Json): string {
  const [name, type, description] = [meta.name, meta.agentType, meta.description].map((value) =>
    typeof value === 'string' ? cleanSessionName(value) : ''
  )
  return name || [type, description].filter(Boolean).join(' · ') || UNREAD_META.name
}

/** `undefined`, wenn der Text nicht zu lesen ist, etwa weil er halb geschrieben ist. */
export function readSubagentMeta(text: string): SubagentMeta | undefined {
  const meta = parseLine(text)
  if (!meta) return undefined
  return { name: nameOf(meta), ended: meta.finished === true || meta.stoppedByUser === true }
}

/** `undefined`, wenn die Datei nicht oder noch nicht ganz zu lesen ist. */
export async function readSubagentMetaFile(file: string): Promise<SubagentMeta | undefined> {
  try {
    return readSubagentMeta(await readFile(file, 'utf8'))
  } catch {
    return undefined
  }
}

/**
 * Wann der Subagent begann, nach dem Alter seines Transkripts. `meta.json` taugt
 * dafür nicht: claude ersetzt die Datei beim Schreiben.
 */
export async function subagentStart(metaFile: string): Promise<number> {
  for (const file of [metaFile.replace(/\.meta\.json$/, '.jsonl'), metaFile]) {
    try {
      return (await stat(file)).birthtimeMs
    } catch {
      // Ohne eigenes Transkript zählt die Datei selbst.
    }
  }
  return 0
}

/** Das Letzte, was ein Eltern-Transkript über einen Subagent sagt. */
export interface Ending {
  /** Zeitpunkt in Millisekunden seit 1970. */
  at: number
  ended: boolean
}

/** Nach der ID des Subagents. */
export type Endings = Map<string, Ending>

/** `stopped` nennt die Doku, `claude` 2.1.326 schreibt dafür `killed`. */
const END_STATUSES = new Set(['completed', 'failed', 'killed', 'stopped'])

function tagContent(text: string, tag: string): string | undefined {
  return new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(text)?.[1]
}

/** Die `<task-notification>`, mit der ein Subagent sein Ende meldet. */
function notificationEnd(entry: Json): string | undefined {
  // Dieselbe Meldung steht noch einmal da, sobald die Session sie liest, dann
  // womöglich erst nach einem Fortsetzen. Nur beim Einreihen stimmt die Zeit.
  if (entry.type !== 'queue-operation' || entry.operation !== 'enqueue') return undefined
  const { content } = entry
  if (typeof content !== 'string' || !content.startsWith('<task-notification>')) return undefined
  // Ab hier steht Text vom Model, der Tags nachmachen kann.
  const [head = ''] = content.split('<summary>')
  const status = tagContent(head, 'status')
  return status && END_STATUSES.has(status) ? tagContent(head, 'task-id') : undefined
}

function eventOf(entry: Json): { id: string; ended: boolean } | undefined {
  const notified = notificationEnd(entry)
  if (notified) return { id: notified, ended: true }
  const result = entry.type === 'user' ? entry.toolUseResult : undefined
  if (!isObject(result)) return undefined
  if (typeof result.resumedAgentId === 'string') return { id: result.resumedAgentId, ended: false }
  if (typeof result.agentId !== 'string') return undefined
  if (result.status === 'async_launched') return { id: result.agentId, ended: false }
  if (result.status === 'completed') return { id: result.agentId, ended: true }
  return undefined
}

/**
 * Trägt in `endings` ein, was die Zeilen über Start und Ende sagen. Je Subagent
 * zählt der späteste Zeitpunkt: Nach `/bg` kopiert das neue Transkript alte
 * Zeilen, und die Reihenfolge der Dateien sagt dann nichts.
 */
export function collectEndings(text: string, endings: Endings): void {
  for (const line of text.split('\n')) {
    // Fast keine Zeile ist eine solche. So bleiben die großen ungeparst.
    const relevant =
      line.includes('<task-notification>') ||
      line.includes('"agentId"') ||
      line.includes('"resumedAgentId"')
    if (!relevant) continue
    const entry = parseLine(line)
    const event = entry && eventOf(entry)
    if (!event) continue
    const parsed = typeof entry.timestamp === 'string' ? Date.parse(entry.timestamp) : NaN
    addEnding(endings, event.id, { at: Number.isFinite(parsed) ? parsed : 0, ended: event.ended })
  }
}

export function addEnding(endings: Endings, id: string, ending: Ending): void {
  const known = endings.get(id)
  if (!known || ending.at >= known.at) endings.set(id, ending)
}

const CHUNK_BYTES = 1024 * 1024

/**
 * Liest ein Eltern-Transkript fortlaufend: Jeder Aufruf liest nur, was seit dem
 * letzten dazukam, denn Transkripte werden groß. Ist die Datei nicht lesbar,
 * bleibt der bisherige Stand.
 */
export function followEndings(file: string): () => Promise<Endings> {
  const endings: Endings = new Map()
  /** So weit ist die Datei gelesen, immer bis hinter eine ganze Zeile. */
  let offset = 0

  async function readOn(): Promise<void> {
    const handle = await open(file, 'r')
    try {
      const { size } = await handle.stat()
      if (size < offset) {
        offset = 0
        endings.clear()
      }
      let length = CHUNK_BYTES
      while (offset < size) {
        const buffer = Buffer.alloc(Math.min(length, size - offset))
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset)
        const end = buffer.subarray(0, bytesRead).lastIndexOf('\n') + 1
        if (end) {
          collectEndings(buffer.toString('utf8', 0, end), endings)
          offset += end
          length = CHUNK_BYTES
        } else if (bytesRead === buffer.length && offset + bytesRead < size) {
          // Die Zeile ist länger als der Ausschnitt.
          length *= 2
          // Auch, wenn die Datei während des Lesens kürzer wurde.
        } else break
      }
    } finally {
      await handle.close()
    }
  }

  let reading = Promise.resolve()
  return () => {
    // Nacheinander, sonst läsen zwei Aufrufe dieselbe Stelle.
    reading = reading.then(readOn).catch(() => {})
    return reading.then(() => new Map(endings))
  }
}

/** `ending` ist die Gegenprobe aus dem Eltern-Transkript. */
export function subagentStatus(
  meta: Pick<SubagentMeta, 'ended'>,
  ending: Ending | undefined,
  parentRuns: boolean
): SubagentStatus {
  if (meta.ended || ending?.ended) return 'finished'
  return parentRuns ? 'running' : 'unknown'
}
