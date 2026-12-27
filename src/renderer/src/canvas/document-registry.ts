/**
 * Ein Bearbeitungsstand je Canvas-Datei, gleich über welchen Einstieg (whiteboard-canvas/01,
 * Spec Entscheidungen 2 und 35): Explorer-Vorschau und Whiteboard-Bibliothek holen sich hier
 * dasselbe Dokument, statt je eines zu bauen, das gegen das andere schreibt. Der Schlüssel ist
 * Bereich, Wurzel und Pfad, nie der Einstieg. Das letzte Freigeben räumt ab; was dabei nicht
 * geschrieben werden konnte, bleibt für die nächste Ansicht stehen.
 */
import type { WhiteboardScope } from '../../../shared/contract/whiteboard-library'

/** Eine Canvas-Datei: Bereich und Pfad relativ zu dessen Wurzel. Die Explorer-Vorschau liegt im Projekt. */
export interface CanvasSource {
  scope: WhiteboardScope
  path: string
}

/** Der Pfad mit `/` und ohne `./`, damit Explorer und Bibliothek denselben Schlüssel bilden. */
function normalPath(path: string): string {
  return path
    .split(/[\\/]/)
    .filter((part) => part && part !== '.')
    .join('/')
}

/** Der Schlüssel einer Datei. Im Projekt gehört die Umgebung dazu, im persönlichen Bereich das Profil. */
export function documentKey(source: CanvasSource, environment: string | undefined): string {
  const root = source.scope === 'project' ? (environment ?? '') : ''
  return JSON.stringify([source.scope, root, normalPath(source.path)])
}

/** Wie eine Ansicht geht: `unsaved` heißt, ihr letztes Schreiben ist gescheitert; `discard` verwirft. */
export interface Release {
  unsaved: boolean
  discard?: boolean
}

/** Der Anteil einer Ansicht am gemeinsamen Dokument. */
export interface Held<D> {
  readonly document: D
  /** Gibt das Dokument frei; ein zweiter Aufruf bewirkt nichts. */
  release(how: Release): void
}

interface Entry<D> {
  document: D
  holders: number
}

export function createDocumentRegistry<D extends { dispose(): void }>() {
  const entries = new Map<string, Entry<D>>()

  /** Das Dokument zu `key`; gibt es keines, baut `create` es. */
  function acquire(key: string, create: () => D): Held<D> {
    let entry = entries.get(key)
    if (!entry) {
      entry = { document: create(), holders: 0 }
      entries.set(key, entry)
    }
    entry.holders++
    const held = entry
    let released = false
    return {
      document: held.document,
      release({ unsaved, discard = false }) {
        if (released) return
        released = true
        held.holders--
        if (held.holders > 0) return
        // Nicht geschrieben und nicht verworfen: Der Stand wartet auf die nächste Ansicht.
        if (unsaved && !discard) return
        held.document.dispose()
        if (entries.get(key) === held) entries.delete(key)
      }
    }
  }

  /** Das Dokument zu `key`, wenn es eines gibt, auch ein ungeschriebenes ohne Ansicht; baut keines. */
  function peek(key: string): D | undefined {
    return entries.get(key)?.document
  }

  return { acquire, peek }
}
