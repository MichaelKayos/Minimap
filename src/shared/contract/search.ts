/** Vertrag für den Bereich Suche. */
import type { FileSearchChunk } from '../explorer'
import { event, message, none, type } from './define'
import { requestId } from './values'

export const search = {
  /** Im Menü wurde „Datei suchen“ gewählt, auch mit dem Kürzel. */
  requested: event('search.requested', type<void>()),
  /**
   * Liest alle Dateien der Umgebung. Sie kommen in Stücken über `files`, darum
   * vorher dort anmelden. Eine frühere Liste dieses Fensters endet.
   */
  start: message('search.start', { in: requestId }),
  stop: message('search.stop', { in: none }),
  files: event('search.files', type<FileSearchChunk>())
}
