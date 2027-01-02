/** Das Manifest einer Nutzer-Erweiterung mit zwei eigenen Ereignissen (erweiterungen/16), eines davon ohne Felder. */
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'

export function ownEventsManifest(id: string): ExtensionManifest {
  const read = readManifest({
    id,
    name: id,
    version: '1.0.0',
    minAppVersion: '0.1.0',
    events: {
      gezaehlt: {
        title: 'counted',
        payload: { art: { type: 'choice', options: ['ticket', 'datei'] }, ziel: { type: 'id' } }
      },
      fertig: { title: 'done', payload: {} }
    },
    messages: { en: { counted: 'Counted', done: 'Done' } }
  })
  if ('reason' in read) throw new Error(read.issues.join(', '))
  return read.manifest
}
