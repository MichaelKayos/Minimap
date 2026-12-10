import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

/**
 * claude.exe im PATH oder in ~/.local/bin, wie die App ohne npm-Shim (nur Windows).
 * @returns {string | undefined}
 */
export function findClaudeExe() {
  return [...(process.env.PATH ?? '').split(delimiter), join(homedir(), '.local', 'bin')]
    .map((entry) => join(entry.trim().replace(/^"(.*)"$/, '$1'), 'claude.exe'))
    .find((file) => existsSync(file))
}
