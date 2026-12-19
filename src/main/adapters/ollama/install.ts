/**
 * Sucht eine Ollama-Installation, wenn der Server nicht antwortet (Befund §6, macOS und Windows aus den Dokus).
 * Unter macOS erbt eine per Finder gestartete App nicht den PATH der Shell; deshalb feste Orte zuerst.
 * Startet nichts und liest nur, ob die Datei da ist.
 */
import { access } from 'node:fs/promises'
import { homedir } from 'node:os'
import { posix, win32 } from 'node:path'
import type { PlatformId } from '../../ports/host-platform'

type Variables = Readonly<Record<string, string | undefined>>

function pathDirs(system: PlatformId, variables: Variables): string[] {
  const separator = system === 'win32' ? ';' : ':'
  const value = variables['PATH'] ?? variables['Path'] ?? ''
  return value
    .split(separator)
    .map((dir) => dir.trim())
    .filter(Boolean)
}

/** Die geprüften Orte in fester Reihenfolge, ohne Dopplungen. */
export function installCandidates(system: PlatformId, variables: Variables, home: string): string[] {
  if (system === 'win32') {
    const local = variables['LOCALAPPDATA']
    const fixed = local ? [win32.join(local, 'Programs', 'Ollama', 'ollama.exe')] : []
    return [...new Set([...fixed, ...pathDirs(system, variables).map((dir) => win32.join(dir, 'ollama.exe'))])]
  }
  const fixed =
    system === 'darwin'
      ? [
          '/Applications/Ollama.app',
          posix.join(home, 'Applications', 'Ollama.app'),
          '/usr/local/bin/ollama',
          '/opt/homebrew/bin/ollama'
        ]
      : ['/usr/local/bin/ollama', '/usr/bin/ollama']
  return [...new Set([...fixed, ...pathDirs(system, variables).map((dir) => posix.join(dir, 'ollama'))])]
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file)
    return true
  } catch {
    return false
  }
}

/** Ob Ollama an einem der bekannten Orte liegt. `found` ist im Test ersetzbar. */
export async function ollamaInstalled(
  system: PlatformId,
  variables: Variables = process.env,
  home: string = homedir(),
  found: (file: string) => Promise<boolean> = exists
): Promise<boolean> {
  for (const file of installCandidates(system, variables, home)) if (await found(file)) return true
  return false
}
