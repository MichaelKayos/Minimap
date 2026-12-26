/**
 * Eine Datei vom Handy als Text für den Agenten (remote-control/52). Nur Text: Was sich nicht als UTF-8 lesen lässt, etwa
 * ein PDF, geht nicht mit. Den Namen nimmt der Rechner nur mit einer bekannten Endung; andere bekommen `.txt` dahinter.
 */
import * as v from 'valibot'
import { FILE_CHARS, remoteFileName, type RemoteFile } from '../../../../shared/remote/images'

/** Ein Name ohne Zeichen, die der Rechner ablehnt, einmalig unter den schon angehängten. */
function attachedName(name: string, taken: readonly string[]): string {
  const plain: string = [...name]
    .map((char) => (char.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(char) ? '-' : char))
    .join('')
  const accepted: boolean = v.is(remoteFileName, plain)
  const known = accepted ? plain : `${plain.slice(0, 180) || 'datei'}.txt`
  const dot = known.lastIndexOf('.')
  for (let at = 1; ; at++) {
    const next = at === 1 ? known : `${known.slice(0, dot)}-${at}${known.slice(dot)}`
    if (!taken.includes(next)) return next
  }
}

export async function readTextFile(
  file: Blob,
  attached: readonly RemoteFile[]
): Promise<RemoteFile | { reason: 'file' | 'large' }> {
  if (file.size > 4 * FILE_CHARS) return { reason: 'large' }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    if (text.includes('\0')) return { reason: 'file' }
    if (text.length > FILE_CHARS) return { reason: 'large' }
    const name = attachedName(
      'name' in file && typeof file.name === 'string' ? file.name : '',
      attached.map((item) => item.name)
    )
    return { name, text }
  } catch {
    return { reason: 'file' }
  }
}
