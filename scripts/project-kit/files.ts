/**
 * Liest Dateien des Projekts, in dem das Kit liegt, und nur dort: Ein geklontes Projekt ist fremder Inhalt, und ein
 * Verweis darin (etwa auf einen Schlüssel im Benutzerordner) darf nicht in der Ausgabe landen. Darum gilt wie auf dem
 * Board der Pfad nach dem Auflösen aller Verweise. Schreibt nichts.
 */
import { lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { containsPath, pathPlatformFor } from '../../src/shared/path-containment'
import { visibleEntries } from '../../src/shared/workflow/board-folders'

/** Größer ist keine Datei, die ein Mensch pflegt; dieselbe Grenze wie auf dem Board. */
const MAX_BYTES = 1_000_000

/** Warum sich eine Datei nicht lesen ließ, je als Wort für Menschen. */
export const problemWords = {
  missing: 'fehlt',
  outside: 'führt aus dem Projekt hinaus',
  'not-folder': 'ist kein Ordner',
  'not-file': 'ist keine Datei',
  'too-large': 'ist zu groß',
  'not-text': 'ist kein Text in UTF-8',
  invalid: 'ist nicht gültig',
  'invalid-frontmatter': 'hat keinen gültigen Kopf',
  'invalid-fields': 'hat ungültige Felder',
  'id-mismatch': 'heißt nicht wie die Kennung darin',
  xml: 'ist kein lesbares XML',
  unsupported: 'enthält Elemente, die Minimap nicht kennt',
  integrity: 'passt nicht zur veröffentlichten Fassung im Namen',
  version: 'hat eine unbekannte Fassung',
  'unsupported-version': 'hat eine unbekannte Fassung',
  unreadable: 'lässt sich nicht öffnen'
} as const

export type ProblemReason = keyof typeof problemWords

/** Eine Datei oder ein Ordner, relativ zum Projekt, mit Grund. */
export interface Problem {
  file: string
  reason: ProblemReason
}

type Refused = { reason: ProblemReason }

export interface ProjectFiles {
  /** Der Name des Projektordners. */
  name: string
  text(path: string): { text: string } | Refused
  /** Ordner und Dateien ohne versteckte Einträge, sortiert; ein Verweis zählt zu beiden (`visibleEntries`). */
  entries(path: string): { folders: string[]; files: string[] } | Refused
  /** Steht dort ein Verweis, auch einer ins Leere? Der ließe sich sonst nicht von einem fehlenden Ordner unterscheiden. */
  isLink(path: string): boolean
}

function reasonOf(error: unknown): ProblemReason {
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  return code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unreadable'
}

const kindOf = (entry: { isSymbolicLink(): boolean; isDirectory(): boolean; isFile(): boolean }): string =>
  entry.isSymbolicLink() ? 'link' : entry.isDirectory() ? 'folder' : entry.isFile() ? 'file' : 'other'

/** Die Dateien des Projekts unter `folder` (absolut). */
export function projectFiles(folder: string): ProjectFiles {
  const root = realpathSync(folder)
  const platform = pathPlatformFor(process.platform)

  /** Ruft `read` mit dem echten Pfad, wenn er im Projekt liegt; ein Fehler des Systems wird zum Grund. */
  function inside<T>(path: string, read: (target: string) => T | Refused): T | Refused {
    try {
      const target = realpathSync(join(root, path))
      return containsPath(root, target, platform) ? read(target) : { reason: 'outside' }
    } catch (error) {
      return { reason: reasonOf(error) }
    }
  }

  return {
    name: basename(root),
    text: (path) =>
      inside(path, (target) => {
        const { size, isFile } = statOf(target)
        if (!isFile) return { reason: 'not-file' }
        if (size > MAX_BYTES) return { reason: 'too-large' }
        return decoded(readFileSync(target))
      }),
    entries: (path) =>
      inside(path, (target) =>
        statOf(target).isFolder
          ? visibleEntries(
              readdirSync(target, { withFileTypes: true }).map((entry) => ({ name: entry.name, kind: kindOf(entry) }))
            )
          : { reason: 'not-folder' }
      ),
    isLink: (path) => lstatSync(join(root, path), { throwIfNoEntry: false })?.isSymbolicLink() ?? false
  }
}

function statOf(target: string): { size: number; isFile: boolean; isFolder: boolean } {
  const stat = statSync(target)
  return { size: stat.size, isFile: stat.isFile(), isFolder: stat.isDirectory() }
}

function decoded(bytes: Uint8Array): { text: string } | Refused {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  } catch {
    return { reason: 'not-text' }
  }
}
