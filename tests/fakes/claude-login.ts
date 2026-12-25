/**
 * Die Anmeldung der Ersatz-CLI im E2E (mehrere-konten/07): Jeder Ordner ist angemeldet, bis die Datei `SIGNED_OUT`
 * darin liegt. `claude auth login` und `logout` im Terminal ändern sie (`fake-claude-login.cjs`).
 */
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { AgentCliResult } from '../../src/main/ports/agent-cli'
import type { TerminalCommand } from '../../src/main/ports/agent-provider'
import type { ShellResult } from '../../src/main/ports/claude-cli'
import { authHelp, loginHelp } from './claude-auth-help'

export const SIGNED_OUT = 'e2e-abgemeldet'
const script = resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-claude-login.cjs')

const status = (folder: string): string =>
  JSON.stringify(
    existsSync(join(folder, SIGNED_OUT))
      ? { loggedIn: false }
      : { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }
  )

/** `firstFolder`: der Ordner des ersten Kontos; ein weiteres nennt seinen in `CLAUDE_CONFIG_DIR`. */
export function fakeClaudeLogin(firstFolder: string) {
  const folderOf = (env?: Readonly<Record<string, string | undefined>>) => env?.['CLAUDE_CONFIG_DIR'] ?? firstFolder
  return {
    /** `claude auth …` über Pipes. */
    print(env: Readonly<Record<string, string>> | undefined, stdout: (text: string) => void): AgentCliResult {
      stdout(status(folderOf(env)))
      return { exitCode: 0, stderr: '' }
    },
    /** Die Hilfe von `claude auth`; `undefined`: ein anderer Aufruf. */
    help(args: readonly string[]): ShellResult | undefined {
      if (args[0] !== 'auth' || !args.includes('--help')) return undefined
      return { stdout: args.includes('login') ? loginHelp() : authHelp(), stderr: '', exitCode: 0 }
    },
    /** `claude auth login` oder `logout` im Terminal; `undefined`: ein anderer Befehl. */
    terminal(call: readonly string[], node: string): TerminalCommand | undefined {
      if (call[0] !== 'auth') return undefined
      return {
        file: node,
        args: [script, firstFolder, SIGNED_OUT, ...call.slice(1)],
        env: process.env,
        startMarker: null
      }
    }
  }
}
