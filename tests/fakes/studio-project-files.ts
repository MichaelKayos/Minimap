/**
 * Projektdateien im Speicher für den Schreibweg des Studios (agent-driven-interactions/48): genau die Teile von
 * `EnvironmentFiles`, die eine Übergabe ins Studio braucht (Ordner anlegen, exklusiv schreiben, entfernen, lesen),
 * mit Einsicht in die geschriebenen Dateien und Ordner.
 */
import type { EnvironmentFiles } from '@src/main/ports/environment-files'

const encode = (text: string) => new TextEncoder().encode(text)

export function studioProjectFiles(initial: Record<string, string> = {}) {
  const files = new Map<string, Uint8Array>(Object.entries(initial).map(([path, text]) => [path, encode(text)]))
  const folders = new Set<string>()
  const port: Pick<EnvironmentFiles, 'makeFolder' | 'createExclusive' | 'remove' | 'readText'> = {
    makeFolder: async (_env, entry) => {
      if (folders.has(entry)) return 'exists'
      folders.add(entry)
      return 'created'
    },
    createExclusive: async (_env, entry, data) => {
      if (files.has(entry)) return { reason: 'exists' }
      files.set(entry, typeof data === 'string' ? encode(data) : data)
      return { version: `v-${entry}` }
    },
    remove: async (_env, entry) => {
      for (const path of [...files.keys()]) if (path.startsWith(`${entry}/`)) files.delete(path)
      folders.delete(entry)
      return 'removed'
    },
    readText: async (_env, entry) => {
      const data = files.get(entry)
      return data ? { text: new TextDecoder().decode(data), version: `v-${entry}` } : { reason: 'missing' }
    }
  }
  const text = (path: string) => new TextDecoder().decode(files.get(path))
  return { port, files, folders, text }
}
