/**
 * Der Startdienst der CLI-Aufrufe (cli-aufrufe/02, ADR 0045): `prepare` bereitet den Aufruf eines Wegs vor
 * (`prepare.ts`, cli-aufrufe/52), `start`, `run` und `terminal` starten ihn über den Port `AgentCli`, je Art des Wegs
 * (cli-aufrufe/03): über Pipes, einmal ausgeführt mit der Umgebung der Plattform oder als Befehl für die PTY. Wer
 * selbst startet (App Server von Codex, die PTY von Codex und `agy`), nimmt nur den vorbereiteten Aufruf. Kein Anbieter
 * baut Argumente oder Umgebung selbst.
 *
 * Die gespeicherten Abweichungen je Weg (cli-aufrufe/08) fragt jeder Start neu, so wirkt eine Änderung auf den nächsten
 * Start; ebenso die wirksame Abbildung eines Profils (`profile`, cli-aufrufe/29), die die Prüfungen der Adapter nehmen.
 */
import { inheritance } from '../../shared/cli-calls/environment'
import { effectiveProfile } from '../../shared/cli-calls/profile-overrides'
import type { CallPlan, StoredOverrides } from '../../shared/cli-calls/types'
import type { ReadBranches } from '../../shared/cli-calls/template'
import type { AgentCli, CallPrograms, CliCalls } from '../ports/agent-cli'
import { callPreparation, type CallPlatform } from './prepare'
import { noPrograms } from './programs'

type Launcher = 'spawn' | 'run' | 'terminal'

/**
 * Wie der Port einen Aufruf startet: `pipe` über Pipes, `terminal` als Befehl für die PTY; `run` über Pipes, wenn der
 * Weg nur die Allowlist erbt (bei Claude `claude -p`: Proben, Kontingent, Commit-Vorschlag), sonst einmal mit der
 * ganzen Umgebung (`--bg`, Befehle der Sessions).
 */
function launcher(plan: CallPlan): Launcher {
  if (plan.mode !== 'run') return plan.mode === 'pipe' ? 'spawn' : 'terminal'
  return typeof inheritance(plan.path) === 'object' ? 'spawn' : 'run'
}

const unsupported = { reason: 'path-unsupported' } as const

export function createCliCalls(
  cli: AgentCli,
  stored: StoredOverrides = () => ({}),
  branches?: ReadBranches,
  programs: CallPrograms = noPrograms,
  platform?: CallPlatform
): CliCalls {
  const preparation = callPreparation({ stored, branches, programs, platform })
  const { prepare, overrides } = preparation

  return {
    ...preparation,
    pipes: cli.pipes ?? true,
    profile: (path, chosen) => effectiveProfile(path, chosen, overrides(path)),
    async start(path, request, options, stdout) {
      const plan = await prepare(path, request, options.cwd)
      if ('reason' in plan) return plan
      if (launcher(plan) !== 'spawn') return unsupported
      if (options.mayStart && !(await options.mayStart())) return { reason: 'canceled' }
      return cli.spawn(plan, options, stdout)
    },
    async run(path, request, options) {
      const plan = await prepare(path, request, options?.cwd)
      if ('reason' in plan) return plan
      if (!cli.run || launcher(plan) !== 'run') return unsupported
      options?.beforeRun?.()
      return cli.run(plan, options)
    },
    terminal: (plan) => (cli.terminal && launcher(plan) === 'terminal' ? cli.terminal(plan) : unsupported)
  }
}

export type { ReadBranches } from '../../shared/cli-calls/template'
export { callPreparation, type CallPreparation } from './prepare'
export { createProgramLookup, noPrograms, type ProgramLookup } from './programs'
export { createCliCallOverrides, type CliCallOverrides } from './overrides'
export { createCliCallStore } from './store'
export { cloudTerminal } from './cloud-terminal'
