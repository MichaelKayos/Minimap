/**
 * Der Startdienst der CLI-Aufrufe (cli-aufrufe/02, ADR 0045): setzt den Aufruf eines Wegs aus dem Katalog zusammen
 * (`composeCall`) und startet ihn über den Port `AgentCli`, je Art des Wegs (cli-aufrufe/03): über Pipes, einmal ausgeführt
 * mit der Umgebung der Plattform oder als Befehl für die PTY. Kein Anbieter baut Argumente selbst.
 * Programm und Umgebung löst die Plattform hinter dem Port auf (cli-aufrufe/07); die gespeicherten Abweichungen je Weg
 * (`stored`, cli-aufrufe/08) fragt jeder Start neu, so wirkt eine Änderung auf den nächsten Start; ebenso die
 * wirksame Abbildung eines Profils (`profile`, cli-aufrufe/29), die die Prüfungen der Adapter nehmen. Die Abweichungen
 * der Profile eines Wegs mit `profilesFrom` kommen von jenem Weg (Q44: `claude --bg` folgt dem Terminalprofil).
 *
 * Hat ein Weg von Claude Zusatzargumente, fragt der Dienst vor dem Start `claude --help` (Probe des Katalogs); ein
 * Flag, das die Hilfe nicht nennt, ist `flag-unknown`. Der Befehl für die PTY entsteht ohne Warten: Er nimmt die
 * Hilfe der letzten Probe, die `terminalHelp` vor dem Start frisch hält (höchstens `HELP_AGE` alt, je Abweichung der
 * Probe); ohne eine gilt „nicht prüfbar“.
 *
 * Nennen die Zusätze eines Wegs Vorlagenvariablen (cli-aufrufe/35, Q26), gibt der Dienst jedem Aufruf ihren Kontext
 * (`callTemplate`): Datum und Sprache, die Umgebung aus dem Startordner, darüber, was der Aufrufer weiß; Branch und
 * Basis liest er über `branches` im Startordner, wenn die Zusätze sie nennen. Der Befehl für die PTY wartet nicht:
 * Er nimmt Branch und Basis nur aus dem Kontext des Aufrufers (`fillStartInput`).
 */
import { composeCall } from '../../shared/cli-calls/compose'
import { inheritance } from '../../shared/cli-calls/environment'
import { effectiveProfile, withProfileSource } from '../../shared/cli-calls/profile-overrides'
import type {
  CallPlan,
  CallRequest,
  CallValues,
  PathOverrides,
  ProfileId,
  StoredOverrides
} from '../../shared/cli-calls/types'
import { cliCallPath } from '../../shared/cli-calls/catalog'
import { withCallTemplate, withGitTemplate, type ReadBranches } from '../../shared/cli-calls/template'
import type { AgentCli, CliCalls } from '../ports/agent-cli'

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

/** Der Aufruf, wenn er sich zusammensetzen lässt und der Port ihn so startet, wie der Aufrufer es will. */
function planned(path: string, { overrides = {}, ...perCall }: CallRequest, wanted: Launcher) {
  const plan = composeCall(path, overrides, perCall)
  if ('reason' in plan) return plan
  return launcher(plan) === wanted ? plan : unsupported
}

const unsupported = { reason: 'path-unsupported' } as const

/** Die gespeicherten Abweichungen, darüber die des Aufrufs; die Abbildung je Profil Wert für Wert. */
function merged(own: PathOverrides, given: PathOverrides | undefined): PathOverrides {
  if (!given) return own
  const profiles: Partial<Record<ProfileId, CallValues>> = { ...own.profiles }
  for (const [id, values] of Object.entries(given.profiles ?? {}) as [ProfileId, CallValues][])
    profiles[id] = { ...profiles[id], ...values }
  return {
    entries: { ...own.entries, ...given.entries },
    extra: [...(own.extra ?? []), ...(given.extra ?? [])],
    env: [...(own.env ?? []), ...(given.env ?? [])],
    profiles
  }
}

const HELP_LIMIT = 131072
/** Wie lange die Hilfe für den Befehl der PTY gilt; danach fragt `terminalHelp` neu (etwa nach einem Update). */
const HELP_AGE = 5 * 60_000

export function createCliCalls(cli: AgentCli, given: StoredOverrides = () => ({}), branches?: ReadBranches): CliCalls {
  let lastHelp: { text: string; probe: string; at: number } | undefined
  // Die Abweichungen der Profile eines Wegs mit `profilesFrom` kommen von jenem Weg (Q44).
  const stored: StoredOverrides = (path) => withProfileSource(path, given)

  /**
   * `claude --help` über die Probe des Katalogs mit ihren Abweichungen (etwa `safe-mode`, Q29); `undefined`, wenn sie
   * sich nicht lesen lässt.
   */
  async function claudeHelp(): Promise<string | undefined> {
    const overrides = stored('claude.probe')
    const probe = composeCall(
      'claude.probe',
      overrides,
      withCallTemplate({ values: { help: 'present' }, overrides }, undefined)
    )
    if ('reason' in probe) return undefined
    let text = ''
    const options = { deadline: Date.now() + 10000, signal: AbortSignal.timeout(10000) }
    const result = await cli.spawn(probe, options, (part) => {
      if (text.length <= HELP_LIMIT) text += part
    })
    if ('reason' in result || result.exitCode !== 0 || !/(^|\s)--?[A-Za-z]/.test(text)) return undefined
    lastHelp = { text, probe: JSON.stringify(overrides), at: Date.now() }
    return text
  }

  const checked = (path: string, request: CallRequest): CallRequest => ({
    ...request,
    overrides: merged(stored(path), request.overrides)
  })
  const needsHelp = (path: string, request: CallRequest) =>
    request.help === undefined && !!request.overrides?.extra?.length && cliCallPath(path)?.provider === 'claude'

  /** Die Hilfe der letzten Probe, solange sie jung ist und die Abweichungen der Probe gleich sind. */
  const freshHelp = () =>
    lastHelp && Date.now() - lastHelp.at < HELP_AGE && lastHelp.probe === JSON.stringify(stored('claude.probe'))
      ? lastHelp.text
      : undefined

  async function prepared(path: string, given: CallRequest, cwd: string | undefined): Promise<CallRequest> {
    const request = await withGitTemplate(path, checked(path, given), cwd, branches)
    if (!needsHelp(path, request)) return request
    const help = await claudeHelp().catch(() => undefined)
    return help === undefined ? request : { ...request, help }
  }

  return {
    pipes: cli.pipes ?? true,
    profile: (path, chosen) => effectiveProfile(path, chosen, stored(path)),
    overrides: stored,
    async start(path, request, options, stdout) {
      const plan = planned(path, await prepared(path, request, options.cwd), 'spawn')
      return 'reason' in plan ? plan : cli.spawn(plan, options, stdout)
    },
    async run(path, request, options) {
      const plan = planned(path, await prepared(path, request, options?.cwd), 'run')
      if ('reason' in plan) return plan
      return cli.run ? cli.run(plan, options) : unsupported
    },
    terminalHelp(path) {
      if (!needsHelp(path, checked(path, { values: {} })) || freshHelp() !== undefined) return undefined
      return claudeHelp().then(
        () => undefined,
        () => undefined
      )
    },
    terminal(path, given) {
      const request = withCallTemplate(checked(path, given), undefined)
      const help = needsHelp(path, request) ? lastHelp?.text : undefined
      const plan = planned(path, help === undefined ? request : { ...request, help }, 'terminal')
      if ('reason' in plan) return plan
      return cli.terminal ? cli.terminal(plan) : unsupported
    }
  }
}

/**
 * Ein Startdienst, der schon gebaut ist, mit den gespeicherten Abweichungen je Weg (cli-aufrufe/08): Der Zusammenbau
 * kennt sie erst nach den Teilen der Plattform (`AppParts.claudeCalls`). Ohne `stored` bleibt er, wie er ist.
 */
export function withStoredOverrides(calls: CliCalls, given?: StoredOverrides): CliCalls {
  if (!given) return calls
  const stored: StoredOverrides = (path) => withProfileSource(path, given)
  const withStored = (path: string, request: CallRequest): CallRequest => ({
    ...request,
    overrides: merged(stored(path), request.overrides)
  })
  return {
    pipes: calls.pipes,
    profile: (path, chosen) => effectiveProfile(path, chosen, stored(path)),
    overrides: (path) => merged(stored(path), calls.overrides(path)),
    start: (path, request, options, stdout) => calls.start(path, withStored(path, request), options, stdout),
    run: (path, request, options) => calls.run(path, withStored(path, request), options),
    terminalHelp: (path) => calls.terminalHelp(path),
    terminal: (path, request) => calls.terminal(path, withStored(path, request))
  }
}

export type { ReadBranches } from '../../shared/cli-calls/template'
export { createProgramLookup, type ProgramLookup } from './programs'
export { createCliCallOverrides, type CliCallOverrides } from './overrides'
