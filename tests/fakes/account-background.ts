/**
 * Sessions der Ersatz-CLI je Konto im E2E (mehrere-konten/08): Ein Auftrag mit `ACCOUNT_PROMPT` gelingt sofort. Seine
 * Session steht in der Liste des Kontos, in dessen Ordner `claude --bg` lief: beim ersten in `agents.json`, bei einem
 * weiteren (`CLAUDE_CONFIG_DIR`) in einer eigenen Datei seines Ordners.
 */
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ShellResult } from '../../src/main/ports/claude-cli'
import { parsedJson } from '../../src/shared/workflow/repo-config'

const ACCOUNT_PROMPT = 'Konto-Ersatz'
const ACCOUNT_AGENTS = 'e2e-agents.json'

type Env = Readonly<Record<string, string | undefined>> | undefined

async function sessionsIn(file: string): Promise<unknown[]> {
  const read = parsedJson(await readFile(file, 'utf8').catch(() => '[]'))
  return Array.isArray(read) ? read : []
}

export function fakeAccountBackground(firstList: string) {
  const furtherList = (env: Env) => env?.['CLAUDE_CONFIG_DIR'] && join(env['CLAUDE_CONFIG_DIR'], ACCOUNT_AGENTS)
  return {
    /** `claude agents` eines weiteren Kontos; `undefined`: Die Frage gilt dem ersten. */
    async list(env: Env): Promise<ShellResult | undefined> {
      const file = furtherList(env)
      if (!file) return undefined
      return { stdout: JSON.stringify(await sessionsIn(file)), stderr: '', exitCode: 0 }
    },
    /** `claude --bg` mit `ACCOUNT_PROMPT`; `undefined`: ein anderer Auftrag. */
    async start(args: readonly string[], cwd: string | undefined, env: Env): Promise<ShellResult | undefined> {
      if (!args.some((arg) => arg.includes(ACCOUNT_PROMPT))) return undefined
      const file = furtherList(env) ?? firstList
      const sessionId = randomUUID()
      const id = 'konto' + sessionId.slice(0, 8)
      const name = args.find((arg) => arg.startsWith('--name='))?.slice('--name='.length)
      const agent = {
        ...{ sessionId, id, ...(name && { name }), kind: 'background', status: 'idle', cwd },
        startedAt: Date.now()
      }
      await writeFile(file, JSON.stringify([...(await sessionsIn(file)), agent]))
      return { stdout: 'backgrounded · ' + id, stderr: '', exitCode: 0 }
    }
  }
}
