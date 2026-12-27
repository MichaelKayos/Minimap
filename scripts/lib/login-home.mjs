// Ein HOME für Läufe, in denen Minimap `claude` über eine Login-Shell sucht
// (Linux, macOS), ohne dass die Profile des Nutzers mitspielen: Seine
// `~/.profile` oder `~/.zshrc` stellten sonst etwa `~/.local/bin` mit dem
// echten `claude` vor das nachgebaute (testing/10). Für den Starttest des
// Linux- und macOS-Pakets und die E2E-Stufe „real“.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const STARTUP_FILES = ['.profile', '.bash_profile', '.bashrc', '.zshenv', '.zprofile', '.zshrc']

/**
 * Legt `folder` mit leeren Startdateien für bash und zsh an und gibt die
 * Variablen dafür: Die Login-Shell übernimmt dann den PATH, wie er gesetzt ist.
 */
export function emptyLoginHome(folder) {
  mkdirSync(folder, { recursive: true })
  for (const file of STARTUP_FILES) writeFileSync(join(folder, file), '')
  return { HOME: folder, ZDOTDIR: folder }
}
