/**
 * Vorschau und Start stimmen in den Zusätzen überein (cli-aufrufe/35, Nachtrag Q26): Für jeden Weg des Katalogs
 * (außer Minimaps eigenen) sind die gefüllten Zusatzargumente und Zusatzvariablen der Vorschau, wie die Einstellungen
 * sie zeigen (`previewCall` mit `previewTemplate`), dieselben wie im Aufruf, den der echte Einstieg des Wegs
 * zusammensetzt (Startdienst, `codexCall`, Terminal von `agy`, Kontingent). Kennt ein Weg eine Variable nicht, nennt
 * die Vorschau sie, und der Start lehnt ab. Die Werte, die erst der Start kennt, haben hier die Form der Platzhalter.
 */
import { describe, expect, it } from 'vitest'
import { createCliCalls, type ReadBranches } from '@src/main/cli-calls'
import { codexCall } from '@src/main/adapters/codex/call'
import { createGeminiDirectTerminal } from '@src/main/adapters/gemini-provider/interactive'
import type { AgentCli } from '@src/main/ports/agent-cli'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { composeCall } from '@src/shared/cli-calls/compose'
import { inheritance } from '@src/shared/cli-calls/environment'
import { previewCall } from '@src/shared/cli-calls/preview'
import { callTemplate, previewTemplate } from '@src/shared/cli-calls/template'
import type { CallEntry, CallPath, CallPlan, CallRequest, CallValues, PathOverrides } from '@src/shared/cli-calls/types'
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

function requestOf(path: CallPath, overrides: PathOverrides): CallRequest {
  const input = path.input && { kind: path.input, value: '<prompt>', schema: '<schema>' }
  return { values: placeholderValues(path), ...(input && { input }), overrides }
}

/** Ein Port, der den Aufruf festhält, statt zu starten. */
function capturing(plans: CallPlan[]): AgentCli {
  return {
    spawn: async (plan) => (plans.push(plan), { exitCode: 1, stderr: '' }),
    run: async (plan) => (plans.push(plan), { stdout: '', stderr: '', exitCode: 1 }),
    terminal: (plan) => (plans.push(plan), { file: 'x', args: [...plan.args], env: {}, startMarker: null })
  }
}

/** Über den Startdienst, je Art des Wegs; die Wege der PTY mit dem Kontext des Starts. */
async function viaService(path: CallPath, overrides: PathOverrides): Promise<Composed> {
  const plans: CallPlan[] = []
  const calls = createCliCalls(capturing(plans), () => ({}), branches)
  const request = requestOf(path, overrides)
  const options = { cwd, deadline: Date.now() + 1000, signal: new AbortController().signal }
  const viaRun = path.mode === 'run' && typeof inheritance(path.id) !== 'object'
  const result =
    path.mode === 'terminal'
      ? calls.terminal(path.id, { ...request, template: startContext })
      : viaRun
        ? await calls.run(path.id, request, { cwd })
        : await calls.start(path.id, request, options, () => {})
  // Vor einem Weg mit Zusatzargumenten fragt der Dienst `claude --help` (Probe); der Aufruf des Wegs kommt danach.
  return 'reason' in result ? result : plans.at(-1)!
}

async function viaCodex(path: CallPath, overrides: PathOverrides): Promise<Composed> {
  const [platform] = (path.systems?.[0] ?? 'linux-x64').split('-')
  const system = { ...requestOf(path, overrides) }
  const id = path.id as Parameters<typeof codexCall>[0]
  // Das Programm gibt es hier nicht: Ohne lesbare Hilfe gilt „nicht prüfbar“.
  return codexCall(id, '/nicht/da/codex', system, platform!, { cwd, branches })
}

async function viaAgyTerminal(_path: CallPath, overrides: PathOverrides): Promise<Composed> {
  const terminal = createGeminiDirectTerminal(
    async () => '/bin/agy',
    () => '/daten',
    'linux',
    { overrides: () => overrides, branches }
  )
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

/** Kontingent und Proben ohne Startdienst: wie `quota/index.ts`, mit Datum und Sprache der App. */
async function viaApp(path: CallPath, overrides: PathOverrides): Promise<Composed> {
  const { overrides: given = {}, ...perCall } = requestOf(path, overrides)
  return composeCall(path.id, given, { ...perCall, template: callTemplate(undefined) })
}

const ENTRY: Record<string, (path: CallPath, overrides: PathOverrides) => Promise<Composed>> = {
  'codex.chat': viaCodex,
  'codex.terminal': viaCodex,
  'codex.quota': viaCodex,
  'codex.probe': viaCodex,
  'antigravity.terminal': viaAgyTerminal,
  'antigravity.quota': viaApp,
  'antigravity.probe': viaApp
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
    const preview = previewCall(path.id, overrides, undefined, undefined, template)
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
