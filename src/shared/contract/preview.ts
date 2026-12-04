/** Vertrag für den Bereich Vorschau. */
import * as v from 'valibot'
import type { PreviewUpdate } from '../explorer'
import { event, message, request, type } from './define'
import { path } from './values'

export const preview = {
  /**
   * Die Datei in der Vorschau einer Hälfte, relativ zur Umgebung, ohne `path`
   * keine. Ihr Inhalt kommt über `update`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  show: message('preview.show', {
    in: v.object({ slot: v.picklist(['primary', 'secondary']), path: v.optional(path) })
  }),
  update: event('preview.update', type<PreviewUpdate>()),
  /** Öffnet die Datei im Standardprogramm. Scheitert es, kommt der Grund. */
  openFile: request('preview.open-file', { in: path, out: type<string | undefined>() })
}
