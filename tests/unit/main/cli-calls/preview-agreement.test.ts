/**
 * Vorschau und Start stimmen in den Zusätzen überein (cli-aufrufe/35, Nachtrag Q26): Für jeden Weg des Katalogs
 * (außer Minimaps eigenen) sind die gefüllten Zusatzargumente und Zusatzvariablen der Vorschau, wie die Einstellungen
 * sie zeigen (`previewCall` mit `previewTemplate`), dieselben wie im Aufruf, den der echte Einstieg des Wegs
 * zusammensetzt (Startdienst, vorbereiteter Aufruf für Codex, Terminal und Proben von `agy`). Kennt ein Weg eine Variable nicht, nennt
 * die Vorschau sie, und der Start lehnt ab. Die Werte, die erst der Start kennt, haben hier die Form der Platzhalter.
 */
import { describe, expect, it } from 'vitest'
import { createCliCalls, type ReadBranches } from '@src/main/cli-calls'
import { createGeminiCli } from '@src/main/adapters/gemini-provider/cli'
import { createGeminiDirectTerminal } from '@src/main/adapters/gemini-provider/interactive'
import type { PlatformId } from '@src/main/ports/host-platform'
import type { AgentCli, CliCalls } from '@src/main/ports/agent-cli'
import { agyCalls } from '@tests/fakes/agy-calls'
import { codexCalls } from '@tests/fakes/codex-calls'
import { programsOver } from '@tests/fakes/programs'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { inheritance } from '@src/shared/cli-calls/environment'
import { previewCall } from '@src/shared/cli-calls/preview'
import { previewTemplate } from '@src/shared/cli-calls/template'
import type { CallEntry, CallPath, CallPlan, PerCall, CallValues, PathOverrides } from '@src/shared/cli-calls/types'
import { processLanguage } from '@src/shared/i18n/current'
import { isoDay } from '@src/shared/template-variables/app'
import { environmentContext } from '@src/shared/template-variables/environment'
import type { AbsolutePath } from '@src/shared/brands'
import type { StartInput } from '@src/shared/sessions/provider-io'

const cwd = '/projekte/minimap'
const git = { branch: '<branch>', base: '<base>' }
const branches: ReadBranches = async () => git
const environment = environmentContext(cwd)
/** Was der Schritt des Starts (`fillStartInput`) den Wegen der PTY mitgibt; das Modell kommt aus den Werten. */
const startContext = { environment, git }

type Composed = CallPlan | { reason: string }

/** Die Werte je Aufruf in der Form der Vorschau: jeder Eintrag je Aufruf mit Platzhalter `<kennung>`. */
function placeholderValues(path: CallPath): CallValues {
  const settable = (entry: CallEntry) =>
    entry.kind !== 'env' && !entry.takes && (entry.role === 'call' || (entry.role === 'protocol' && entry.perCall))
  const json = (entry: CallEntry) => entry.kind === 'settings-key' || entry.kind === 'config' || entry.kind === 'rpc'
  return Object.fromEntries(
    path.entries
      .filter(settable)
      .map((entry) => [entry.id, { value: json(entry) ? JSON.stringify('<' + entry.id + '>') : '<' + entry.id + '>' }])
  )
}

function requestOf(path: CallPath): PerCall {
  const input = path.input && { kind: path.input, value: '<prompt>', schema: '<schema>' }
  return { values: placeholderValues(path), ...(input && { input }) }
}

/** Ein Port, der den Aufruf festhält, statt zu starten. */
function capturing(plans: CallPlan[]): AgentCli {
  return {
    spawn: async (plan) => (plans.push(plan), { exitCode: 1, stderr: '' }),
    run: async (plan) => (plans.push(plan), { stdout: '', stderr: '', exitCode: 1 }),
    terminal: (plan) => (plans.push(plan), { file: 'x', args: [...plan.args], env: {}, startMarker: null })
  }
}

/** Vorbereitet, dann als Befehl der PTY, für jeden Weg `terminal` (`claude.terminal`, `claude.sign-in`). */
async function viaTerminal(calls: CliCalls, path: string, request: PerCall) {
  const prepared = await calls.prepare(path, request)
  return 'reason' in prepared ? prepared : calls.terminal(prepared)
}

/** Über den Startdienst, je Art des Wegs; die Wege der PTY mit dem Kontext des Starts. */
async function viaService(path: CallPath, overrides: PathOverrides): Promise<Composed> {
  const plans: CallPlan[] = []
  const calls = createCliCalls(
    capturing(plans),
    () => overrides,
    branches,
    programsOver({ find: async () => ({ file: '/bin/cli' }) })
  )
  const request = requestOf(path)
  const options = { cwd, deadline: Date.now() + 1000, signal: new AbortController().signal }
  const viaRun = path.mode === 'run' && typeof inheritance(path.id) !== 'object'
  const result =
    path.mode === 'terminal'
      ? await viaTerminal(calls, path.id, { ...request, template: startContext })
      : viaRun
        ? await calls.run(path.id, request, { cwd })
        : await calls.start(path.id, request, options, () => {})
  // Vor einem Weg mit Zusatzargumenten fragt der Dienst `claude --help` (Probe); der Aufruf des Wegs kommt danach.
  return 'reason' in result ? result : plans.at(-1)!
}

/** Codex startet selbst und nimmt den vorbereiteten Aufruf (cli-aufrufe/52). */
async function viaCodex(path: CallPath, overrides: PathOverrides): Promise<Composed> {
  const [id = 'linux'] = (path.systems?.[0] ?? 'linux-x64').split('-') as [PlatformId]
  // Ohne lesbare Hilfe gilt „nicht prüfbar“.
  return codexCalls({ id, branches, stored: () => overrides }).prepare(path.id, requestOf(path), cwd)
}

async function viaAgyTerminal(_path: CallPath, overrides: PathOverrides): Promise<Composed> {
  const terminal = createGeminiDirectTerminal(agyCalls({ stored: () => overrides, branches }), () => '/daten', 'linux')
  const input = { prompt: '<prompt>', model: '<model>', template: startContext } as unknown as StartInput
  const started = await terminal.startCommand(input, cwd as AbsolutePath)
  if (!started.ok) return { reason: 'value-invalid' }
  const { args, env } = started.value
  const variables = Object.entries(env).filter((pair): pair is [string, string] => pair[1] !== undefined)
  return {
    path: 'antigravity.terminal',
    provider: 'antigravity',
    mode: 'terminal',
    args,
    env: Object.fromEntries(variables),
    stdin: ''
  }
}

/** Eine Probe von `agy` über den echten Runner bis zum Prozess, den der Test festhält. */
async function viaAgyProbe(path: CallPath, overrides: PathOverrides): Promise<Composed> {
  let started: Composed = { reason: 'value-invalid' }
  const cli = createGeminiCli(agyCalls({ stored: () => overrides }), {
    run: async (_binary, args, options) => {
      started = { path: path.id, provider: path.provider, mode: path.mode, args, env: { ...options.env }, stdin: '' }
      return { ok: true, stdout: '', stderr: '', exitCode: 0 }
    }
  })
  await cli.authStatus()
  return started
}

const ENTRY: Record<string, (path: CallPath, overrides: PathOverrides) => Promise<Composed>> = {
  'codex.chat': viaCodex,
  'codex.turn': viaCodex,
  'codex.terminal': viaCodex,
  'codex.quota': viaCodex,
  'codex.probe': viaCodex,
  'antigravity.terminal': viaAgyTerminal,
  'antigravity.probe': viaAgyProbe
}

const between = (args: readonly string[]) => args.slice(args.indexOf('ANFANG') + 1, args.lastIndexOf('ENDE'))

const ALL = [
  '{{umgebung}}/{{branch}}',
  '{{projekt}}-{{base}}',
  '{{modell}}',
  '{{datum}}',
  '{{sprache}}',
  '{{anbieter}}'
]
const APP = ['{{datum}}-{{sprache}}', '{{anbieter}}', '{{ticket-titel}}']

const paths = CLI_CALL_PATHS.filter((path) => path.provider !== 'minimap')

describe.each([
  ['alle acht Variablen', ALL],
  ['nur Variablen der App', APP]
])('Vorschau gleich Start, %s (Q26)', (_name, texts) => {
  it.each(paths.map((path) => [path.id, path] as const))('%s', async (_id, path) => {
    // Codex-Chat gibt es nur unter Windows x64; auf anderer Architektur ist der Weg `path-unsupported`.
    if (path.systems && !path.systems.some((system) => system.endsWith('-' + process.arch))) return
    const overrides: PathOverrides = {
      extra: ['ANFANG', ...texts, 'ENDE'],
      env: texts.map((value, index) => ({ name: 'ZUSATZ_' + index, value }))
    }
    const template = previewTemplate(environment, { date: isoDay(new Date()), language: processLanguage() })
    const preview = previewCall(path.id, overrides, undefined, template)
    const started = await (ENTRY[path.id] ?? viaService)(path, overrides)
    if ('reason' in preview) throw new Error(preview.reason)
    if (preview.unavailable) {
      expect(started).toEqual({ reason: preview.unavailable.reason })
      return
    }
    if ('reason' in started) throw new Error(started.reason)
    expect(between(started.args)).toEqual(between(preview.args))
    const extraEnv = Object.fromEntries(preview.env.filter((v) => !v.fixed).map(({ name, value }) => [name, value]))
    expect(Object.keys(extraEnv).length).toBeGreaterThan(0)
    expect(started.env).toMatchObject(extraEnv)
  })
})
