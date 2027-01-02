/**
 * Welche Funde einer Suche ein Agent sehen darf (agenten-zugriff/65, M2-68). ripgrep ist ein fremder Prozess und geht
 * über Pfade: Tauscht jemand während der Suche einen Ordner gegen einen Verweis, liest es dahinter. Darum gilt ein Fund
 * nur, wenn der Datei-Port, wie der Agent ihn sieht, ihn danach selbst findet: denselben Text in der Datei oder, ohne
 * Text, die Datei in ihrem Ordner. Dass ripgrep fremde Dateien liest, verhindert das nicht; es kommt nur nichts davon
 * heraus.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Größere Dateien durchsucht ripgrep nicht (`adapters/ripgrep/`). */
const SEARCHED_BYTES = 4 * 1024 * 1024
const AT_ONCE = 8

interface Find {
  path: string
  text?: string
}
type Files = Pick<EnvironmentFiles, 'list' | 'readBytes'>

const entryOf = (path: string): EntryPath | undefined =>
  path === '' ? ROOT_ENTRY : childEntry(ROOT_ENTRY, ...path.split('/'))

/** Die Schrift einer Datei, wie ripgrep sie erkennt: UTF-16 nur an der BOM, sonst UTF-8. */
function decoded(data: Uint8Array): string {
  const encoding = { '255,254': 'utf-16le', '254,255': 'utf-16be' }[data.subarray(0, 2).join()] ?? 'utf-8'
  return new TextDecoder(encoding).decode(data)
}

/** Der Text einer Datei als Prüfung, ob er einen Fund enthält. */
async function textCheck(files: Files, folder: AbsolutePath, path: string): Promise<(find: Find) => boolean> {
  const entry = entryOf(path)
  const read = entry && (await files.readBytes(folder, entry, SEARCHED_BYTES))
  if (!read || 'reason' in read) return () => false
  const content = decoded(read.data)
  return ({ text }) => text !== undefined && content.includes(text)
}

const cut = (path: string): number => path.lastIndexOf('/')
const parentOf = (path: string): string => path.slice(0, Math.max(0, cut(path)))

/** Die Dateien eines Ordners als Prüfung, ob ein Fund dabei ist. */
async function nameCheck(files: Files, folder: AbsolutePath, path: string): Promise<(find: Find) => boolean> {
  const entry = entryOf(path)
  const listed = entry === undefined ? undefined : await files.list(folder, entry)
  if (!Array.isArray(listed)) return () => false
  const names = new Set(listed.filter(({ kind }) => kind === 'file').map(({ name }) => name))
  return (find) => names.has(find.path.slice(cut(find.path) + 1))
}

export async function confirmedFinds<T extends Find>(
  files: Files,
  folder: AbsolutePath,
  finds: readonly T[],
  signal?: AbortSignal
): Promise<T[]> {
  const byText = finds.some(({ text }) => text !== undefined)
  const placeOf = byText ? ({ path }: Find) => path : ({ path }: Find) => parentOf(path)
  const checkOf = byText ? textCheck : nameCheck
  const checks = new Map<string, (find: Find) => boolean>()
  const places = [...new Set(finds.map(placeOf))]
  while (places.length && !signal?.aborted)
    await Promise.all(
      places.splice(0, AT_ONCE).map(async (path) => checks.set(path, await checkOf(files, folder, path)))
    )
  return finds.filter((find) => checks.get(placeOf(find))?.(find) === true)
}
