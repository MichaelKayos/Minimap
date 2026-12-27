/** Eine Datei der App-Daten als `ProfileDocument`. */
import type { AppData, AppFile } from '../../ports/app-data'
import type { ProfileDocument } from '../../ports/profile-document'
import { isRecord } from '../../../shared/util/as-object'
import { contentOf, usableContent, type StoredRead } from '../../ports/stored-content'

export const profileDocument = (data: Pick<AppData, 'read' | 'update'>, file: AppFile): ProfileDocument => ({
  read: () => data.read(file),
  update: (change) => data.update(file, change)
})

type Table = Record<string, unknown> | undefined

/**
 * Beide Stände als einer: Was nur der frühere hat, bleibt, sonst gilt der neue. Was der neue hat, steht hinten in seiner
 * Folge: Wer nur die jüngsten Einträge behält (`withSessionConfig`), verliert so zuerst die früheren.
 */
function merged(former: Table, own: Table): Table {
  if (!former || !own) return own ?? former
  const onlyFormer = Object.entries(former).filter(([key]) => !Object.hasOwn(own, key))
  return { ...Object.fromEntries(onlyFormer), ...own }
}

/**
 * Eine Tabelle, die `former` ablöst: Einträge, die nur die frühere Datei hat, zählen weiter, sonst gewinnt die neue. So
 * geht nichts verloren, was eine ältere Fassung nach einem Downgrade in die frühere schrieb. Diese bleibt, wie sie ist;
 * das nächste Schreiben nimmt ihre Einträge mit. Solange es die neue nicht gibt, scheitert es mit dem Grund, wenn die
 * frühere nicht lesbar ist, statt ihren Inhalt zu verdecken; eine kaputte gilt als leer.
 */
export function succeedingDocument(
  data: Pick<AppData, 'read' | 'update'>,
  file: AppFile,
  former: AppFile
): ProfileDocument {
  const isMissing = (read: StoredRead) => read.ok && read.value === undefined
  return {
    read() {
      const own = data.read(file)
      if (!own.ok) return own
      const before = data.read(former)
      return isMissing(own) ? before : { ok: true, value: merged(contentOf(before), own.value) }
    },
    update(change) {
      const inherited = usableContent(data.read(former))
      if (inherited.reason && isMissing(data.read(file))) return { ok: false, reason: inherited.reason }
      const entries = inherited.reason ? undefined : inherited.value
      return data.update(file, (current) => change(merged(entries, isRecord(current) ? current : undefined)))
    }
  }
}
