/**
 * Wo `claude` unter Windows liegt und wie es ohne Shell startet (ADR 0007):
 * `claude.exe` direkt; `claude.cmd`, wie es npm anlegt, über das Ziel darin
 * (`cli.js` mit Node oder eine `.exe`). `cmd.exe` könnte Argumente mit
 * Zeilenumbruch nicht weitergeben und würde `%`, `^` und `&` in Nachrichten auswerten.
 */
import { readFileSync, statSync } from 'node:fs'
import { delimiter, dirname, isAbsolute, join } from 'node:path'

export interface ClaudeLaunch {
  /** Was im PATH gefunden wurde, für die Prüfung beim Start. */
  found: string
  /** Was tatsächlich gestartet wird. */
  file: string
  /** Kommen vor die Argumente für `claude`, etwa das Skript für Node. */
  prefixArgs: string[]
}

function isFile(file: string): boolean {
  try {
    return statSync(file, { throwIfNoEntry: false })?.isFile() ?? false
  } catch {
    // Ein nicht zugänglicher Eintrag soll die weitere Suche nicht blockieren.
    return false
  }
}

/** Die Ordner aus dem PATH, ohne relative: Der Arbeitsordner kann zu einem fremden Projekt gehören. */
function searchFolders(pathValue: string, home: string): string[] {
  return [...pathValue.split(delimiter), join(home, '.local', 'bin')]
    .map((entry) => entry.trim().replace(/^"(.*)"$/, '$1'))
    .filter((entry) => entry && isAbsolute(entry))
}

/** Das Ziel, das eine `claude.cmd` mit `%*` aufruft, relativ zu ihrem Ordner. */
function shimTarget(cmdFile: string): string | undefined {
  let text: string
  try {
    text = readFileSync(cmdFile, 'utf8')
  } catch {
    return undefined
  }
  const targets = [...text.matchAll(/"%~?dp0%?\\([^"%]+)"\s*%\*/g)].map((match) => match[1]!)
  const target = targets.at(-1)
  return target ? join(dirname(cmdFile), target) : undefined
}

function launchOfShim(cmdFile: string, folders: string[]): ClaudeLaunch | undefined {
  const target = shimTarget(cmdFile)
  if (!target || !isFile(target)) return undefined
  if (/\.exe$/i.test(target)) return { found: cmdFile, file: target, prefixArgs: [] }
  if (!/\.[cm]?js$/i.test(target)) return undefined
  // Wie die Batch-Datei selbst: erst das node.exe daneben, sonst das aus dem PATH.
  const node = [dirname(cmdFile), ...folders].map((folder) => join(folder, 'node.exe')).find(isFile)
  return node ? { found: cmdFile, file: node, prefixArgs: [target] } : undefined
}

export function findClaudeLaunch(pathValue: string, home: string): ClaudeLaunch | undefined {
  const folders = searchFolders(pathValue, home)
  for (const folder of folders) {
    const exe = join(folder, 'claude.exe')
    if (isFile(exe)) return { found: exe, file: exe, prefixArgs: [] }
    const cmd = join(folder, 'claude.cmd')
    if (isFile(cmd)) {
      const launch = launchOfShim(cmd, folders)
      if (launch) return launch
    }
  }
  return undefined
}
