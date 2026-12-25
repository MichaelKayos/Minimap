/** Pfade in den Sandbox-Modulen, für den Port `SandboxFolders`. */
import { isAbsolute, join } from 'node:path'
import * as v from 'valibot'
import { absolutePathSchema, type AbsolutePath } from '../../shared/brands'

/** Ein Ordner unter einem geprüften; ohne weitere Teile der Ordner selbst. */
export const folderIn = (folder: string, ...parts: readonly string[]): AbsolutePath =>
  v.parse(absolutePathSchema, join(folder, ...parts))

/** Ein Pfad von anderswo, etwa der Ordner, den ein Programm für seine Session nennt; nur ein voller gilt. */
export function fullPath(value: unknown): AbsolutePath | undefined {
  const read = v.safeParse(absolutePathSchema, value)
  return read.success && isAbsolute(read.output) ? read.output : undefined
}
