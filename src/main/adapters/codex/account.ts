/**
 * Das eine Konto von Codex (mehrere-konten/11, Q12, D18): die Anmeldung der CLI in `~/.codex` oder im `CODEX_HOME` der
 * Umgebung. Minimap fragt nur `codex login status` und öffnet `codex login` und `codex logout` im Terminal. Die
 * Anmeldedaten liest es nie, und von der Antwort der CLI behält es nur, ob sie angemeldet ist: Sie kann einen gekürzten
 * API-Schlüssel enthalten.
 */
import { execFile } from 'node:child_process'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import * as v from 'valibot'
import { CODEX_LOGIN_STATUS, codexLoginCall } from '../../../shared/cli-calls/codex'
import type { LoginOptions } from '../../../shared/accounts/login'
import type { AccountLoginCommands } from '../../ports/account-login'
import type { CliCalls } from '../../ports/agent-cli'

type Calls = Pick<CliCalls, 'prepare'> & { programs: Pick<CliCalls['programs'], 'help'> }

const TIMEOUT_MS = 15_000
const signedOut = v.object({ code: v.literal(1), stderr: v.pipe(v.string(), v.regex(/^Not logged in\s*$/m)) })

/** Was `codex --help` als Befehl nennt. */
const offers = (help: string, command: string) => new RegExp(`^\\s+${command}(?:\\s|$)`, 'm').test(help)

export function codexAccount({ prepare, programs }: Calls) {
  /** Das `CODEX_HOME` des letzten Aufrufs; leer heißt für die CLI nicht gesetzt. */
  let home: string | undefined

  const commands: AccountLoginCommands = {
    async options(): Promise<LoginOptions | undefined> {
      const help = await programs.help('codex.sign-in').catch(() => undefined)
      if (help === undefined) return undefined
      return { methods: offers(help, 'login') ? ['subscription'] : [], signOut: offers(help, 'logout') }
    },
    async command(_id, action) {
      const plan = await prepare('codex.sign-in', { values: codexLoginCall(action) })
      if ('reason' in plan) return plan
      if (plan.program === undefined) return { reason: 'program-missing' }
      return { file: plan.program, args: [...plan.args], env: { ...plan.environment }, startMarker: null }
    }
  }

  return {
    commands,
    /** Der Ordner aus der Umgebung der CLI, sobald sie einmal gefragt wurde; `undefined`: `~/.codex`. */
    home: () => home,
    /** `unreachable`: Die CLI fehlt oder startet nicht. `undefined`: Sie antwortete nicht lesbar. */
    async signIn(): Promise<'signed-in' | 'signed-out' | 'unreachable' | undefined> {
      const plan = await prepare('codex.account', { values: CODEX_LOGIN_STATUS })
      if ('reason' in plan || plan.program === undefined) return 'unreachable'
      home = plan.environment['CODEX_HOME'] || undefined
      try {
        await promisify(execFile)(plan.program, [...plan.args], {
          cwd: tmpdir(),
          env: plan.environment,
          windowsHide: true,
          timeout: TIMEOUT_MS
        })
        return 'signed-in'
      } catch (error) {
        return v.is(signedOut, error) ? 'signed-out' : undefined
      }
    }
  }
}
