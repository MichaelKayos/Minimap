/**
 * Was ein Ablegen auf dem Terminal einer Shell einfügt (terminal/59, Plan
 * `.scratch/terminal/specs/shell.md`, Entscheidung 24): absolute Pfade in der
 * Schreibweise der Shell (`shell-quote.ts`). Anders als im Terminal einer Session
 * (`@pfad`, `clipboard-paste.ts`) auch für Einträge aus dem Baum der absolute Pfad.
 */
import type { HostInfo } from '../../../shared/host'
import { pathsForShell, quoteStyleOf } from '../../../shared/terminal/shell-quote'

/** Der absolute Pfad eines Eintrags des Baums (relativ zur Umgebung, mit `/`). `''` ist die Wurzel selbst. */
export function entryOnDisk(root: string, entry: string, system: HostInfo['id']): string {
  if (entry === '') return root
  const separator = system === 'win32' ? '\\' : '/'
  const parts = system === 'win32' ? entry.replaceAll('/', '\\') : entry
  return `${root.replace(/[\\/]+$/, '')}${separator}${parts}`
}

/**
 * Der Text fürs Ablegen: der Eintrag aus dem Baum dieses Fensters, sonst die
 * Dateien von außen (`files`, erst dann gelesen). `shell`: ihr Name wie in der
 * Kopfzeile; `root`: der Ordner der Umgebung. `undefined`: nichts einzufügen.
 */
export function shellDropText(
  shell: { shell: string | undefined; system: HostInfo['id']; root: string | undefined },
  entry: string | undefined,
  files: () => string[]
): string | undefined {
  const style = quoteStyleOf(shell.shell, shell.system)
  if (entry === undefined) return pathsForShell(style, files())
  return shell.root === undefined ? undefined : pathsForShell(style, [entryOnDisk(shell.root, entry, shell.system)])
}
