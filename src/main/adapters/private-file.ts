/**
 * Dateien nur für den eigenen Nutzer in den Nutzerdaten (Token des Endpunkts `mcp-http/token-file.ts`, Client-Tokens
 * `app-data/client-token-file.ts`): Rechte 0600, der Ordner 0700. Geschrieben über eine neue Datei mit `wx` und
 * `rename`, damit nie ein halber Inhalt und nie eine Datei mit weiteren Rechten dasteht. Unter Windows gelten die
 * Rechte des Benutzerprofils.
 */
import { randomUUID } from 'node:crypto'
import { chmod, mkdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

/** Nimmt Gruppe und anderen jedes Recht; was nicht geht, bleibt, wie es war. */
export async function tightenPrivateFile(file: string): Promise<void> {
  const mode = await stat(file).then(
    (stats) => stats.mode,
    () => undefined
  )
  if (mode !== undefined && (mode & 0o077) !== 0) await chmod(file, 0o600).catch(() => undefined)
}

/** Schreibt `text` ganz oder gar nicht; `false`, wenn Ordner, Datei oder `rename` scheitern. */
export async function writePrivateFile(file: string, text: string): Promise<boolean> {
  const temp = `${file}.${randomUUID()}`
  try {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 })
    await writeFile(temp, text, { flag: 'wx', mode: 0o600 })
    await rename(temp, file)
    return true
  } catch {
    await unlink(temp).catch(() => undefined)
    return false
  }
}
