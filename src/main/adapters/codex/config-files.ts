/**
 * Nennt eine Konfiguration von Codex einen Server `minimap` mit `url` (agenten-zugriff/27)? Codex mischt gleichnamige
 * Einträge Schlüssel für Schlüssel; mit `url` aus der Datei und `command` aus dem Startbefehl startet es nicht. Dann
 * geht ein Terminal ohne den eigenen Eintrag und behält den des Nutzers. Nur gelesen: die Datei im Ordner von Codex und
 * `.codex/config.toml` im Arbeitsordner und darüber, bis zur Wurzel des Repositorys.
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { parse } from 'smol-toml'
import { AGENT_API_SERVER } from '../../../shared/agent-api/server-identity'
import { asObject } from '../../../shared/util/as-object'

async function hasUrl(file: string): Promise<boolean> {
  try {
    const servers = asObject(asObject(parse(await readFile(file, 'utf8')))['mcp_servers'])
    return 'url' in asObject(servers[AGENT_API_SERVER.name])
  } catch {
    // Ohne Datei oder mit unlesbarer gibt es keinen Eintrag, den Codex dazumischte.
    return false
  }
}

/** Die Ordner von `cwd` aufwärts bis zu dem mit `.git`; ohne Repository nur `cwd`. */
function projectFolders(cwd: string): string[] {
  const folders: string[] = []
  for (let folder = cwd; ; folder = dirname(folder)) {
    folders.push(folder)
    if (existsSync(join(folder, '.git'))) return folders
    if (dirname(folder) === folder) return [cwd]
  }
}

/** `codexHome`: der Ordner von Codex, sonst `~/.codex`. */
export async function namesMinimapUrl(cwd: string, codexHome: string): Promise<boolean> {
  const files = [
    join(codexHome, 'config.toml'),
    ...projectFolders(cwd).map((folder) => join(folder, '.codex', 'config.toml'))
  ]
  return (await Promise.all(files.map(hasUrl))).includes(true)
}
