/**
 * Die Dateikopien je Gast (Ticket 10): Beim Öffnen eines Gastes kopiert `provide` die freigegebenen Dateien
 * seiner Frage (`FileGrants`) und merkt sich Ordner und Typen für das Schema der Gäste (`GuestCopies`). Endet
 * der Gast, enden seine Kopien. Eine Datei mit einer Endung, die das Schema nicht ausliefert, wird nicht gezeigt.
 *
 * Projektinhalte mit Art (Ticket 19, `project-content.ts`) kommen zusätzlich über `minimap.file(id)` in die Seite
 * (`shared`): Text gelesen aus der Kopie, nie aus dem Projekt, höchstens `TEXT_COPY_BYTES`; ein Bild mit seiner
 * Adresse. Eine Kopie, die sich nicht als Text lesen lässt oder zu groß ist, steht dort mit ihrem Grund
 * (`unavailable`), damit die Seite ihn statt `not-granted` bekommt.
 */
import { grantedFileUrl } from '../../shared/interactions/guest-package'
import type { Interaction } from '../../shared/interactions/interaction'
import {
  copyTypeOf,
  isTextCopy,
  TEXT_COPY_BYTES,
  type CopyUnavailable,
  type SharedCopy
} from '../../shared/interactions/project-content'
import type { GuestCopies, InteractionFileCopies } from '../ports/interaction-packages'
import type { FileGrants } from './file-grants'

const utf8 = new TextDecoder('utf-8', { fatal: true })

/** Der Text einer Kopie; nicht als UTF-8 lesbar `undefined`. */
function textOf(bytes: Uint8Array): string | undefined {
  try {
    return utf8.decode(bytes)
  } catch {
    return undefined
  }
}

export function createGuestCopies(
  copies: Pick<InteractionFileCopies, 'read' | 'drop'>,
  grants: Pick<FileGrants, 'provide'>
): GuestCopies & { provide(interaction: Interaction, instance: string): Promise<void> } {
  const own = new Map<string, { root: string; types: ReadonlyMap<string, string> }>()
  const sharedOf = new Map<string, Readonly<Record<string, SharedCopy>>>()
  return {
    async provide(interaction, instance) {
      const provided = await grants.provide(interaction, instance)
      if (!provided) return
      const types = new Map<string, string>()
      const shared: Record<string, SharedCopy> = {}
      for (const file of provided.files) {
        const type = copyTypeOf(file)
        if (!type) continue
        types.set(file.id, type)
        if (file.kind === 'image') shared[file.id] = { kind: 'image', path: file.path, url: grantedFileUrl(file.id) }
        else if (file.kind && isTextCopy(file)) {
          const read = await copies.read(provided.root, file.id, TEXT_COPY_BYTES)
          const part = textPartOf(read)
          if (part) shared[file.id] = { kind: file.kind, path: file.path, ...part }
        }
      }
      own.set(instance, { root: provided.root, types })
      sharedOf.set(instance, shared)
    },
    of: (instance) => own.get(instance),
    shared: (instance) => sharedOf.get(instance),
    read: (root, fileId, limit) => copies.read(root, fileId, limit),
    released(instance) {
      own.delete(instance)
      sharedOf.delete(instance)
      void copies.drop(instance)
    }
  }
}

/** Der Text einer gelesenen Kopie oder warum es keinen gibt; eine fehlende Datei entfällt ganz (Review B34). */
function textPartOf(
  read: Awaited<ReturnType<InteractionFileCopies['read']>>
): { text: string } | { unavailable: CopyUnavailable } | undefined {
  if ('reason' in read) return read.reason === 'missing' ? undefined : { unavailable: 'too-large' }
  const text = textOf(read)
  return text === undefined ? { unavailable: 'not-text' } : { text }
}
