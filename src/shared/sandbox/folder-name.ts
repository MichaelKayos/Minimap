/**
 * Die Namen im Sandbox-Ordner (ADR 0048): `sandbox-<6 Zeichen>` für eine fertige Sandbox, `.anlegen-<6 Zeichen>` für
 * eine, die gerade entsteht oder deren Anlegen abbrach, `.loeschen-<6 Zeichen>` für eine, die gerade verschwindet oder
 * deren Löschen abbrach. Ihre Worktrees liegen daneben, mit `.worktrees` am Namen.
 */

/** 32 Zeichen, je Byte also ohne Schieflage; ohne `l`, `o`, `0` und `1`, die sich verlesen. */
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'

/** So viele Zeichen hat eine Kennung. */
export const SANDBOX_ID_LENGTH = 6

export const SANDBOX_ID = /^[a-km-np-z2-9]{6}$/

/** Die Kennung zu zufälligen Bytes, je Zeichen eines. */
export const sandboxIdFrom = (bytes: Uint8Array): string =>
  Array.from(bytes.subarray(0, SANDBOX_ID_LENGTH), (byte) => ALPHABET.charAt(byte % ALPHABET.length)).join('')

export const sandboxFolderName = (id: string): string => `sandbox-${id}`
export const stagingFolderName = (id: string): string => `.anlegen-${id}`
export const deletedFolderName = (id: string): string => `.loeschen-${id}`
/** Der Ordner am neuen Ort, in dem eine Kopie entsteht, bis sie geprüft ist. `token`: je Versuch ein anderer. */
export const keepingFolderName = (id: string, token: string): string => `.behalten-${id}-${token}`
/** Der Ordner neben einer Sandbox, in dem ihre Worktrees liegen, zu ihrem Namen vor oder nach dem Umbenennen. */
export const worktreesFolderName = (folderName: string): string => `${folderName}.worktrees`

const idAfter = (prefix: string, folderName: string): string | undefined => {
  const id = folderName.startsWith(prefix) ? folderName.slice(prefix.length) : ''
  return SANDBOX_ID.test(id) ? id : undefined
}

/** Die Kennung im Namen eines Sandbox-Ordners; `undefined` für jeden anderen Namen. */
export const sandboxIdOf = (folderName: string): string | undefined => idAfter('sandbox-', folderName)
/** Die Kennung im Namen eines Ordners, der beim Anlegen übrig blieb. */
export const stagingIdOf = (folderName: string): string | undefined => idAfter('.anlegen-', folderName)
/** Die Kennung im Namen eines Ordners, der beim Löschen übrig blieb; nicht für den Ordner seiner Worktrees. */
export const deletedIdOf = (folderName: string): string | undefined => idAfter('.loeschen-', folderName)
