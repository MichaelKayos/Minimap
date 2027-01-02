/**
 * Suchläufe einer Umgebung (dateien/96). Je Suchart ersetzt ein neuer Lauf nur den desselben Abonnenten.
 * Das zurückgegebene `dispose` beendet nur diesen Lauf, auch wenn schon sein Nachfolger läuft.
 * Mit der Umgebung enden alle Läufe und es beginnt keiner mehr.
 */
import type { FileSearchChunk } from '../../shared/explorer'
import type { TextSearchChunk } from '../../shared/text-search'
import type { Disposable } from './disposable'

export interface FileSearch {
  /** Das Ende der Umgebung, auch wenn gerade keine Meldung ansteht. */
  readonly ended?: AbortSignal
  /** Mit `wait` wartet die Suche nach jedem Zwischenstand, bis der Leser Platz hat. */
  start(
    subscriber: object,
    searchId: number,
    emit: (chunk: FileSearchChunk) => void,
    wait?: () => Promise<void>
  ): Disposable
}

export interface TextSearches {
  /** Das Ende der Umgebung, auch wenn gerade keine Meldung ansteht. */
  readonly ended?: AbortSignal
  start(
    subscriber: object,
    input: { searchId: number; query: string },
    emit: (chunk: TextSearchChunk) => void
  ): Disposable
}
