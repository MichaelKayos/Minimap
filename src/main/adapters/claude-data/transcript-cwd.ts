/**
 * Der Arbeitsordner einer Session aus ihrem Transkript, wenn das Agent SDK ihn
 * nicht nennt. Das SDK sucht `cwd` nur in den ersten 64 KiB. Beginnt ein
 * Transkript ohne Kopfzeilen mit einer Nachricht samt Bild, etwa nach `/clear`
 * in der Desktop-App, steht das Feld erst hinter den Bilddaten. Das Format ist
 * intern: Gelesen wird nur der Wert des ersten Feldes `cwd`.
 */
import { open, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { SessionId } from '../../../shared/brands'

const MARKER = Buffer.from('"cwd":"')
const CHUNK_BYTES = 256 * 1024
/** Weiter liest die App nicht. Bilder in der ersten Nachricht sind selten größer. */
const MAX_BYTES = 32 * 1024 * 1024
/** Länger ist kein Pfad. */
const VALUE_BYTES = 8 * 1024

/** Der Text ab `start` bis zum ersten Anführungszeichen ohne Escape, als JSON-String gelesen. */
function stringAt(buffer: Buffer, start: number): string | undefined {
  for (let i = start; i < buffer.length; i++) {
    const byte = buffer[i]
    if (byte === 0x5c) i++
    else if (byte === 0x22) {
      try {
        const value: unknown = JSON.parse(`"${buffer.toString('utf8', start, i)}"`)
        return typeof value === 'string' && value ? value : undefined
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

/** Der erste Wert von `cwd` in der Datei, gesucht in Stücken bis `maxBytes`. */
export async function readTranscriptCwd(file: string, maxBytes = MAX_BYTES): Promise<string | undefined> {
  const handle = await open(file, 'r')
  try {
    const chunk = Buffer.alloc(CHUNK_BYTES)
    // Das Ende des vorigen Stücks, falls die Marke über die Grenze reicht.
    let carry = Buffer.alloc(0)
    for (let position = 0; position < maxBytes;) {
      const length = Math.min(chunk.length, maxBytes - position)
      const { bytesRead } = await handle.read(chunk, 0, length, position)
      if (!bytesRead) return undefined
      const window = Buffer.concat([carry, chunk.subarray(0, bytesRead)])
      const found = window.indexOf(MARKER)
      if (found >= 0) {
        const valueAt = position - carry.length + found + MARKER.length
        const value = Buffer.alloc(VALUE_BYTES)
        const { bytesRead: valueBytes } = await handle.read(value, 0, value.length, valueAt)
        return stringAt(value.subarray(0, valueBytes), 0)
      }
      carry = Buffer.from(window.subarray(Math.max(0, window.length - MARKER.length + 1)))
      position += bytesRead
    }
    return undefined
  } finally {
    await handle.close()
  }
}

/**
 * Findet zu Sessions ohne Arbeitsordner das Transkript unter `projects/` und
 * liest ihn daraus. Ein Fund bleibt; ohne Fund liest die App erst wieder, wenn
 * die Datei gewachsen ist.
 */
export function transcriptCwds(claudeDir: string) {
  const known = new Map<string, { cwd?: string | undefined; size: number }>()

  async function fileOf(sessionId: SessionId): Promise<{ file: string; size: number } | undefined> {
    const projects = join(claudeDir, 'projects')
    const folders = await readdir(projects, { withFileTypes: true }).catch(() => [])
    for (const folder of folders) {
      if (!folder.isDirectory()) continue
      const file = join(projects, folder.name, `${sessionId}.jsonl`)
      const found = await stat(file).catch(() => undefined)
      if (found?.isFile()) return { file, size: found.size }
    }
    return undefined
  }

  return async function cwdOf(sessionId: SessionId): Promise<string | undefined> {
    const before = known.get(sessionId)
    if (before?.cwd) return before.cwd
    const located = await fileOf(sessionId)
    if (!located) return undefined
    if (before && before.size === located.size) return undefined
    const cwd = await readTranscriptCwd(located.file).catch(() => undefined)
    known.set(sessionId, { cwd, size: located.size })
    return cwd
  }
}
