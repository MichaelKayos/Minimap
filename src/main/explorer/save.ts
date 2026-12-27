/**
 * Schreibt, was der Editor der Vorschau meldet, in eine Datei der Umgebung:
 * über `update` des Datei-Ports (architecture/90), also über eine Temp-Datei, die
 * die Datei ersetzt. Die Datei ist zu jedem Zeitpunkt der alte oder der neue
 * Stand. Ein harter Verweis auf sie zeigt danach auf den alten Stand (dateien/25).
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { isMarkdownName, PREVIEW_TEXT_BYTES, type FileSaveResult } from '../../shared/explorer'
import type { FileReason } from '../../shared/file-problem'
import { messages } from '../../shared/i18n/current'
import { saveProblemText } from '../../shared/explorer/save-problem'
import { editorShape, encodeLike, stripBom, toLf, type LineEnding } from '../../shared/text-shape'
import type { EnvironmentFiles } from '../ports/environment-files'

const failed = (message: string): FileSaveResult => ({ ok: false, reason: 'failed', message })
const changed = (): FileSaveResult => ({ ok: false, reason: 'changed', message: messages().failures.save.changed })

/** Eine seit dem Vergleich gelöschte Markdown-Datei erst nach Bestätigung neu anlegen. */
function conflicts(
  files: EnvironmentFiles,
  entry: EntryPath,
  before: Uint8Array | undefined,
  expected: string | null
): boolean {
  return before ? files.hash.sha1OfBytes(before) !== expected : expected !== null && isMarkdownName(entry)
}

/** Der erste Zeilenumbruch gibt vor, welcher gilt. Ohne einen: LF (`editorShape`). */
export const lineEndingOf = (text: string): LineEnding => editorShape.shapeOf(text).eol

/** Wo der Eintrag liegt, als Satz: ein Verweis nach draußen oder ins Leere, draußen, oder sein Ordner fehlt. */
async function placeText(files: EnvironmentFiles, environmentPath: AbsolutePath, entry: EntryPath): Promise<string> {
  const text = messages().failures.save
  const found = await files.resolve(environmentPath, entry)
  if (found.kind === 'link') return found.to === 'outside' ? text.linkOutside : text.linkMissing
  return found.kind === 'outside' ? text.outside : text.folderGone
}

/** Was `refusal` über den Eintrag weiß. */
interface Refusing {
  files: EnvironmentFiles
  environmentPath: AbsolutePath
  entry: EntryPath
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
 * folgen der Datei (`encodeLike`). Ein Aufruf von `update`, sonst nichts
 * am Port, was den Zustand der Datei liest (außer für die Meldung im Fehlerfall).
 */
export async function saveFile(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  text: unknown,
  expectedHash: unknown,
  overwrite: unknown,
  remember?: (previous: string) => boolean
): Promise<FileSaveResult> {
  if (typeof text !== 'string' || (expectedHash !== null && typeof expectedHash !== 'string')) {
    return failed(messages().failures.save.invalidInput)
  }
  let refused: 'changed' | 'too-large' | undefined
  let bytes = new Uint8Array()
  let previous: string | undefined
  const result = await files.update(
    environmentPath,
    entry,
    (current) => {
      // Gelesen als UTF-8 ohne Verlust: die Bytes der Datei, auch mit BOM.
      const before = current === undefined ? undefined : Buffer.from(current, 'utf8')
      refused = undefined
      if (overwrite !== true && conflicts(files, entry, before, expectedHash)) {
        refused = 'changed'
        return undefined
      }
      // Eine leere Datei gibt keine Form vor.
      const shaped = encodeLike(text, before, isMarkdownName(entry))
      bytes = Buffer.from(shaped, 'utf8')
      if (bytes.length > PREVIEW_TEXT_BYTES) {
        refused = 'too-large'
        return undefined
      }
      previous = current === shaped ? undefined : current
      return shaped
    },
    { create: true, maxBytes: PREVIEW_TEXT_BYTES }
  )
  if (refused === 'changed') return changed()
  if (refused === 'too-large') return failed(messages().failures.save.tooLarge)
  if ('reason' in result)
    return refusal({ files, environmentPath, entry, overwrite: overwrite === true }, result.reason)
  const hash = files.hash.sha1OfBytes(bytes)
  if (remember && previous !== undefined && !remember(toLf(stripBom(previous))))
    return { ok: true, hash, historyFailed: true }
  return { ok: true, hash }
}
