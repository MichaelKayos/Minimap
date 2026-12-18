/**
 * Remotes und Zeitpunkt des letzten Fetch für die Git-Leiste (git-integration/08,
 * I7, I14): reine Funktionen ohne Git-Aufruf. Die Remotes kommen aus den
 * `[remote "<name>"]`-Abschnitten von `.git/config`, geprüft gegen `isSafeRefName`.
 */
import { isSafeRefName } from './ref-name'

/** Stand des letzten Fetch (`FETCH_HEAD` mtime in ms, sonst `null`) und bekannte Remotes. */
export interface GitSyncInfo {
  fetchedAt: number | null
  remotes: string[]
}

const REMOTE_SECTION = /^\s*\[\s*remote\s+"([^"]+)"\s*\]/gm

/** Alle gültigen Remote-Namen aus dem Text einer `.git/config`, in Reihenfolge ohne Duplikate. */
export function remotesFromConfig(text: string): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const match of text.matchAll(REMOTE_SECTION)) {
    const name = match[1]?.trim() ?? ''
    if (!name || seen.has(name) || !isSafeRefName(name)) continue
    seen.add(name)
    names.push(name)
  }
  return names
}
