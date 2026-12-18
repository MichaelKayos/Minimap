/**
 * Die Grenze der Werkzeuge „extensions“ (erweiterungen/17, Q36, Q6): Geschrieben wird nur in den Ordner der einen
 * Erweiterung. Ein Ziel liegt darin, wenn es nach dem Auflösen von Links (`realpath` des tiefsten Ordners, den es
 * schon gibt) im aufgelösten Ordner liegt; `..` hinaus und ein Link nach draußen sind `outside`. Die Gurte der API
 * gelten auch hier: nichts unter `.claude/`, keine `.mcp.json`, keine `CLAUDE.md` (`blocked`), weder als Ziel noch
 * als Ordner der Erweiterung selbst.
 */
import { lstat, realpath } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { blockedWrite } from '../../../shared/extension-api/guards'
import { CLI_NAME } from '../../../shared/plugins/define'

type Refusal = { reason: 'no-folder' | 'blocked' | 'outside' }

/**
 * Liegt `path` in `folder`? Mit den Regeln des Systems, auf dem der Prozess läuft (`node:path`); beide sind
 * aufgelöst, darum vergleicht `relative` dieselbe Schreibweise.
 */
export const inside = (folder: string, path: string): boolean => {
  const rel = relative(folder, path)
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

/** Ordnernamen der Gurte (Q6), in jeder Tiefe; klein verglichen wie dort. */
const BLOCKED_FOLDERS = ['.claude', '.claude-plugin']

/** Der Weg bis zum tiefsten Ordner, den es gibt, aufgelöst; der Rest wird angehängt. */
async function resolvedThroughLinks(path: string): Promise<string | undefined> {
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

/**
 * Ob der Ordner der Erweiterung taugt: absolut, sein Name eine Kennung wie die der Erweiterung, kein Teil unter
 * einem gesperrten Ordner. Gibt den aufgelösten Ordner zurück.
 */
export async function extensionFolder(folder: string | undefined): Promise<{ folder: string } | Refusal> {
  if (!folder || !isAbsolute(folder) || !CLI_NAME.test(basename(folder))) return { reason: 'no-folder' }
  const real = await resolvedThroughLinks(resolve(folder))
  if (real === undefined) return { reason: 'no-folder' }
  const parts = real.toLowerCase().split(/[/\\]/)
  if (parts.some((part) => BLOCKED_FOLDERS.includes(part))) return { reason: 'blocked' }
  return { folder: real }
}

/**
 * Das Ziel `entry` (relativ zum Ordner der Erweiterung) als Pfad, wenn das Werkzeug dorthin schreiben darf. `folder`
 * ist schon aufgelöst (`extensionFolder`).
 */
export async function writeTarget(folder: string, entry: string): Promise<{ path: string } | Refusal> {
  if (isAbsolute(entry)) return { reason: 'outside' }
  if (blockedWrite(entry)) return { reason: 'blocked' }
  const target = resolve(folder, entry)
  if (!inside(folder, target)) return { reason: 'outside' }
  // Ein Link am Ziel selbst zählt wie einer davor: `realpath` folgt ihm, wenn es ihn gibt.
  const link = await lstat(target).catch(() => undefined)
  const real = link?.isSymbolicLink()
    ? await realpath(target).catch(() => undefined)
    : await resolvedThroughLinks(target)
  if (real === undefined || !inside(folder, real)) return { reason: 'outside' }
  if (blockedWrite(relative(folder, real).split(sep).join('/'))) return { reason: 'blocked' }
  return { path: real }
}
