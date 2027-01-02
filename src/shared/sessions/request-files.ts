/**
 * Die Dateien einer wartenden Anfrage, für die Frage nach Zugangsdaten (agenten-zugriff/73). Claude und Ollama nennen
 * eine Datei und legen die Änderung daneben (`change`). Codex legt Namen und Diffs in einen Text; welche Zeilen darin
 * Namen sind, sagt der Text allein nicht. Der Adapter nennt die Dateien darum eigens (`files`).
 */
import type { NativeSnapshot } from './native-session'

type Request = Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]

interface RequestFiles {
  /** Die Namen ohne Inhalt, je Datei eine Zeile. */
  names: string
  /** Je Datei ihr Name dazu und ihre Pfade, auch der alte einer Umbenennung; `undefined`, wenn sie nicht feststehen. */
  files: { name: string; paths: string[] }[] | undefined
}

/** `undefined`, wenn die Anfrage keine Datei betrifft. */
export function requestFiles({ kind, subject, change, files }: Request): RequestFiles | undefined {
  if (files?.length) {
    const named = files.map(({ path, previous }) =>
      previous ? { name: `${previous} → ${path}`, paths: [path, previous] } : { name: path, paths: [path] }
    )
    return { names: named.map(({ name }) => name).join('\n'), files: named }
  }
  if (kind !== 'file' && !change) return undefined
  if (change || !(/[\r\n]/.test(subject) || subject.includes(' → ')))
    return { names: subject, files: [{ name: subject, paths: [subject] }] }
  // Die erste Zeile ist immer ein Name.
  return { names: subject.split(/[\r\n]/, 1)[0]!, files: undefined }
}

/**
 * Welche Dateien einer Anfrage Zugangsdaten enthalten, mit Namen; `unclear`, wenn nicht feststeht, welche Dateien sie
 * betrifft. So fragen das Handy, das deren Inhalt nicht zeigt, und die Erlaubnis, die für sie nicht gilt (370).
 */
export async function credentialsAsked(
  request: Request,
  isCredential: (path: string) => Promise<boolean>
): Promise<'unclear' | string[]> {
  const asked = requestFiles(request)
  if (!asked) return []
  if (!asked.files) return 'unclear'
  const listed = await Promise.all(asked.files.map(async ({ paths }) => Promise.all(paths.map(isCredential))))
  return asked.files.filter((_file, index) => listed[index]!.includes(true)).map(({ name }) => name)
}
