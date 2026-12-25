/**
 * Ein Pfad nach dem Auflösen von Verweisen (Symlinks, Junctions), auch wenn es
 * ihn noch nicht gibt: `realpath` des tiefsten Ordners, den es schon gibt, der
 * Rest angehängt. Genutzt von der Grenze der Werkzeuge „extensions“ und vom
 * Import fremder Anforderungen (Port `markdown-source`, `realFolder`).
 */
import { realpath } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { absolutePath, type AbsolutePath } from '../../../shared/brands'

/** Der Weg bis zum tiefsten Ordner, den es gibt, aufgelöst; der Rest wird angehängt. `undefined`: nichts aufzulösen. */
export async function resolvedThroughLinks(path: string): Promise<string | undefined> {
  const missing: string[] = []
  let at = path
  for (;;) {
    const real = await realpath(at).catch(() => undefined)
    if (real !== undefined) return join(real, ...missing.reverse())
    const parent = dirname(at)
    if (parent === at) return undefined
    missing.push(basename(at))
    at = parent
  }
}

/** Ein Ordner nach dem Auflösen aller Verweise; lässt er sich nicht auflösen, wie er genannt ist. */
export const realFolder = (folder: AbsolutePath): Promise<AbsolutePath> =>
  realpath(folder).then(absolutePath, () => folder)
