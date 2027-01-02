/**
 * Port „Ein Feld eines Fensters mit einer Vorschau“ (git/13, workflow-board/83): Darüber stellt eine Operation, die `slot`
 * nimmt, die Vorschau eines Feldes um. Umgesetzt in `src/main/app/preview-fields.ts`; ohne Fenster gibt es kein Feld.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { PaneId } from '../../shared/pane'

import type { Disposable } from './disposable'
import type { PreviewRead } from './file-watching'

/** Folgt dem Dateiinhalt mit der Sicht des Aufrufers bis zum Wechsel des Feldes. */
export type FollowFile = (entry: EntryPath, on: (preview: PreviewRead) => void) => Disposable

/** Welche Datei die Vorschau eines Feldes zeigt. */
interface ShownFile {
  /** Der Ordner, aus dem sie kommt: die Umgebung oder ein Worktree. */
  root: AbsolutePath
  entry: EntryPath
  /** Als geltende Fassung eines Tickets eingerichtet, nicht als Datei, die jemand selbst öffnete. */
  ticketCopy: boolean
}

/** Ein Feld im Hauptbereich eines Fensters der Umgebung. */
interface PreviewField {
  /** Der Schalter „Seite mitsenden“ des Fensters; `false`, solange es noch nichts gemeldet hat. */
  readonly included: boolean
  shown(): ShownFile | undefined
  /** Beginnt eine Anfrage; die Funktion sagt nach dem Warten, ob das Feld inzwischen anderes meldete. */
  begin(): () => boolean
  /** Liest mit dem bisherigen Leser neu, was das Feld zeigt; eine laufende Anfrage (`begin`) gilt weiter. */
  showAgain(): void
  /** Zeigt ab jetzt diese Datei und folgt ihr; mit `undefined` zeigt das Feld keine Vorschau mehr. */
  show(file: ShownFile | undefined, follow?: FollowFile): void
}

export interface PreviewFields {
  /** Ohne `windowId` das zuletzt fokussierte Fenster der Umgebung. */
  field(
    environment: AbsolutePath,
    slot: PaneId,
    windowId: string | undefined
  ): PreviewField | Refused<'no-window' | 'outside-scope'>
}
