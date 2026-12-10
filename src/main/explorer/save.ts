/**
 * Schreibt, was der Editor der Vorschau meldet, in eine Datei der Umgebung:
 * über `update` des Datei-Ports (technik/166), also über eine Temp-Datei, die
 * die Datei ersetzt. Die Datei ist zu jedem Zeitpunkt der alte oder der neue
 * Stand. Ein harter Verweis auf sie zeigt danach auf den alten Stand (dateien/25).
 */
import { PREVIEW_TEXT_BYTES, type FileSaveResult } from '../../shared/explorer'
import type { FileReason } from '../../shared/file-problem'
import { messages } from '../../shared/i18n/current'
import { saveProblemText } from '../../shared/explorer/save-problem'
import { editorShape, encodeLike, type LineEnding } from '../../shared/text-shape'
import type { EnvironmentFiles } from '../ports/environment-files'

const failed = (message: string): FileSaveResult => ({ ok: false, reason: 'failed', message })
const changed = (): FileSaveResult => ({ ok: false, reason: 'changed', message: messages().failures.save.changed })

/** Der erste Zeilenumbruch gibt vor, welcher gilt. Ohne einen: LF (`editorShape`). */
export const lineEndingOf = (text: string): LineEnding => editorShape.shapeOf(text).eol

/** Darf die App die vorhandene Datei ändern? Umbenennen fragt nicht nach den Rechten der Datei, nur nach denen ihres Ordners. */
async function mayChange(files: EnvironmentFiles, environmentPath: string, entry: string): Promise<boolean> {
  const found = await files.stat(environmentPath, entry)
  return 'reason' in found || found.writable
}

/** Wo der Eintrag liegt, als Satz: ein Verweis nach draußen oder ins Leere, draußen, oder sein Ordner fehlt. */
async function placeText(files: EnvironmentFiles, environmentPath: string, entry: string): Promise<string> {
  const text = messages().failures.save
  const found = await files.resolve(environmentPath, entry)
  if (found.kind === 'link') return found.to === 'outside' ? text.linkOutside : text.linkMissing
  return found.kind === 'outside' ? text.outside : text.folderGone
}

/** Was `refusal` über den Eintrag weiß. */
interface Refusing {
  files: EnvironmentFiles
  environmentPath: string
  entry: string
  overwrite: boolean
}

/** Eine Datei, die inzwischen zu groß oder kein Text ist, hat der Editor so nicht geladen: ohne `overwrite` eine Änderung. */
const notLoaded = ({ overwrite }: Refusing): FileSaveResult =>
  overwrite ? failed(messages().failures.save.notSaved) : changed()

/** Gründe mit eigener Antwort; die übrigen nennt `saveProblemText`. */
const REFUSALS: Partial<Record<FileReason, (refusing: Refusing) => FileSaveResult | Promise<FileSaveResult>>> = {
  changed,
  exists: changed,
  'too-large': notLoaded,
  'not-text': notLoaded,
  'not-a-file': async ({ files, environmentPath, entry }) =>
    failed(
      (await files.kind(environmentPath, entry)) === 'folder'
        ? messages().failures.save.isFolder
        : messages().failures.save.notAFile
    ),
  outside: async ({ files, environmentPath, entry }) => failed(await placeText(files, environmentPath, entry)),
  missing: async ({ files, environmentPath, entry }) => failed(await placeText(files, environmentPath, entry))
}

/**
 * Die Meldung, wenn `update` nicht schreiben konnte. Nur dann fragt die App
 * nach, wo der Eintrag liegt: Ein Verweis nach draußen oder ins Leere und ein
 * Ordner haben eigene Sätze.
 */
async function refusal(refusing: Refusing, reason: FileReason): Promise<FileSaveResult> {
  const answer = REFUSALS[reason]
  return answer ? answer(refusing) : failed(saveProblemText(reason, messages().failures.save))
}

/**
 * Der Pfad und der Text kommen aus der Oberfläche. `expectedHash` ist der Stand,
 * den der Editor geladen hat (SHA-1 der Bytes), `null`: Es sollte keine Datei
 * da sein. Ist die Datei jetzt anders, schreibt die App nur mit `overwrite`.
 * Fehlt sie, entsteht sie neu. Zeilenenden, BOM und letzter Zeilenumbruch
 * folgen der Datei (`encodeLike`). Ein Aufruf von `update`; davor nur die
 * Frage, ob die Datei selbst schreibgeschützt ist.
 */
export async function saveFile(
  files: EnvironmentFiles,
  environmentPath: string,
  entry: unknown,
  text: unknown,
  expectedHash: unknown,
  overwrite: unknown
): Promise<FileSaveResult> {
  if (typeof text !== 'string' || (expectedHash !== null && typeof expectedHash !== 'string')) {
    return failed(messages().failures.save.invalidInput)
  }
  if (typeof entry !== 'string') return failed(messages().failures.save.invalidPath)
  if (!(await mayChange(files, environmentPath, entry))) return failed(messages().failures.save.noPermission)
  let refused: 'changed' | 'too-large' | undefined
  let bytes = new Uint8Array()
  const result = await files.update(
    environmentPath,
    entry,
    (current) => {
      // Gelesen als UTF-8 ohne Verlust: die Bytes der Datei, auch mit BOM.
      const before = current === undefined ? undefined : Buffer.from(current, 'utf8')
      refused = undefined
      if (before && overwrite !== true && files.hash.sha1OfBytes(before) !== expectedHash) {
        refused = 'changed'
        return undefined
      }
      // Eine leere Datei gibt keine Form vor.
      const shaped = encodeLike(text, before?.length ? before : undefined)
      bytes = Buffer.from(shaped, 'utf8')
      if (bytes.length > PREVIEW_TEXT_BYTES) {
        refused = 'too-large'
        return undefined
      }
      return shaped
    },
    { create: true, maxBytes: PREVIEW_TEXT_BYTES }
  )
  if (refused === 'changed') return changed()
  if (refused === 'too-large') return failed(messages().failures.save.tooLarge)
  if ('reason' in result)
    return refusal({ files, environmentPath, entry, overwrite: overwrite === true }, result.reason)
  return { ok: true, hash: files.hash.sha1OfBytes(bytes) }
}
