/** Index und Ansichten der Whiteboard-Bibliothek als JSON-Dateien im Profil (whiteboards/06). */
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import { contentOf, writeFailure } from '../../ports/stored-content'
import type { WhiteboardDocument, WhiteboardProfile } from '../../ports/whiteboard-profile'

function document(data: AppData, file: AppFile): WhiteboardDocument {
  return {
    name: file,
    read: () => contentOf(data.read(file)),
    change(apply) {
      const failure = writeFailure(data.update(file, (current) => apply(asObject(current)), { onCorrupt: 'preserve' }))
      if (!failure) return { ok: true }
      return { reason: failure === 'io' ? 'failed' : 'read-only' }
    }
  }
}

export const jsonWhiteboards = (data: AppData): WhiteboardProfile => ({
  index: document(data, APP_FILES.whiteboardsPersonal),
  views: document(data, APP_FILES.whiteboardViews)
})
