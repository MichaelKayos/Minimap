/**
 * Eine Datei öffnen, ohne einem Verweis am Ende zu folgen. Unter Windows gibt es
 * kein `O_NOFOLLOW`: Dort sieht die App vorher mit `lstat` nach und vergleicht
 * danach, ob sie dieselbe Datei geöffnet hat. So scheitert es wie unter macOS
 * und Linux mit `ELOOP`, auch wenn ein Verweis erst zwischendurch dort liegt.
 */
import { constants, type Stats } from 'node:fs'
import { lstat, open, type FileHandle } from 'node:fs/promises'

const loop = (path: string): NodeJS.ErrnoException =>
  Object.assign(new Error(`ELOOP: too many symbolic links encountered, open '${path}'`), { code: 'ELOOP', path })

const sameFile = (a: Stats, b: Stats): boolean => a.dev === b.dev && a.ino === b.ino

/** Wie `open(path, flags, mode)` mit `O_NOFOLLOW`; `O_NOFOLLOW` gehört nicht in `flags`. */
export async function openNoFollow(path: string, flags: number, mode?: number): Promise<FileHandle> {
  if (constants.O_NOFOLLOW !== undefined) return open(path, flags | constants.O_NOFOLLOW, mode)
  return openChecked(path, flags, mode)
}

/** Der Weg ohne `O_NOFOLLOW` (Windows): vorher `lstat`, danach derselbe Eintrag. Exportiert für den Test auf jedem System. */
export async function openChecked(path: string, flags: number, mode?: number): Promise<FileHandle> {
  // Mit `O_EXCL` legt `open` nur neu an und scheitert an allem, was schon dort liegt, auch an einem Verweis.
  if (flags & constants.O_CREAT && flags & constants.O_EXCL) return open(path, flags, mode)
  const before = await lstat(path)
  if (before.isSymbolicLink()) throw loop(path)
  const file = await open(path, flags, mode)
  try {
    if (!sameFile(before, await file.stat())) throw loop(path)
  } catch (error) {
    await file.close().catch(() => undefined)
    throw error
  }
  return file
}
