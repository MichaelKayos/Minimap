/**
 * Aufzeichnung (cli-aufrufe/42): was Minimap einem Modell als Werkzeugergebnis schreibt.
 * - Die Schleife von Ollama (`adapters/ollama/run.ts`): die Nachrichten `tool` je Fall (abgelehnt, Freigabe
 *   unterbrochen, nicht freigebbar, Schrittgrenze, unterbrochen, abgebrochene Antwort, voller Kontext, unbekanntes
 *   Werkzeug), aufgenommen aus dem Kontext des Laufs.
 * - Der Satz je Grund eines Werkzeugs (`toolReasonMessage`).
 * - Die eigenen Werkzeuge (`main/local-agent/`): leere Datei, Ausschnitt mit und ohne Zahl der Zeilen, langer und
 *   leerer Ordner, keine und zu viele Treffer, bearbeitet und angelegt.
 * - Claude Code: die Zeile `control_response` einer Ablehnung (`adapters/claude-native/decisions.ts`).
 * Englisch ist der Wortlaut von vor dem Umzug in den Katalog, Deutsch ist neu (P2). Die Texte kommen über
 * `createPrompts` wie in der App; ein Pfad mit `{{…}}` und `$&` bleibt wörtlich.
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import type { AbsolutePath } from '@src/shared/brands'
import { LANGUAGES, type Language } from '@src/shared/i18n'
import type { PromptTextOf } from '@src/shared/prompts/text-of'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'
import { createPrompts } from '@src/main/prompts'
import { TOOL_REASONS, toolReasonMessage } from '@src/shared/local-agent/tools'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { pathPlatformFor } from '@src/shared/path-containment'
import { runLoop } from '@src/main/adapters/ollama/run'
import type { OllamaContext } from '@src/main/adapters/ollama/context-store'
import type { OllamaApi, OllamaChatDone, OllamaReply, OllamaToolCall } from '@src/main/ports/ollama-api'
import type { ToolRegistry, ToolStep } from '@src/main/ports/local-tools'
import { createToolRegistry, ownTools } from '@src/main/local-agent'
import { numberedLines } from '@src/main/local-agent/text'
import { decisions } from '@src/main/adapters/claude-native/decisions'
import { fakeToolRegistry } from '@tests/fakes/local-tools'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeTextSearch, lineMatch } from '@tests/fakes/text-search'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

/** Die Texte in `language` wie in der App, ohne Abweichungen. */
function textIn(language: Language): PromptTextOf {
  const appData = { read: () => ({ ok: true as const, value: {} }), update: () => ({ ok: true as const }) }
  const prompts = createPrompts({
    file: jsonCallFiles(appData).prompts,
    language: () => language,
    log: { info: () => {}, warn: () => {} }
  })
  return (id) => prompts.filled(id)
}

const folder = '/arbeit' as AbsolutePath
const done: OllamaReply<OllamaChatDone> = { value: { doneReason: 'stop', promptTokens: 10, outputTokens: 1 } }

interface Round {
  calls?: OllamaToolCall[]
  reply?: OllamaReply<OllamaChatDone>
}

/** Ein Ersatz für `/api/chat`, der je Runde die genannten Aufrufe streamt und dann endet. */
function chatOf(rounds: Round[]): Pick<OllamaApi, 'chat'> {
  let index = 0
  return {
    async chat(_request, _signal, part) {
      const round = rounds[index++] ?? {}
      for (const call of round.calls ?? []) part({ kind: 'tool-call', ...call })
      return round.reply ?? done
    }
  }
}

interface Case {
  rounds: Round[]
  /** Das Register des Laufs; bekommt den Abbruch des Laufs, etwa um ihn mitten in einem Werkzeug zu unterbrechen. */
  registry?: (controller: AbortController) => ToolRegistry
  ask?: (controller: AbortController) => Promise<'approve' | 'deny'>
}

/** Die Inhalte der Nachrichten `tool` nach einem Lauf. */
async function toolMessages({ rounds, registry, ask }: Case, text: PromptTextOf): Promise<string[]> {
  const controller = new AbortController()
  const context: OllamaContext = { model: null, messages: [] }
  await runLoop(
    {
      api: chatOf(rounds),
      registry: registry?.(controller),
      readOnly: false,
      model: { name: 'm', size: 0, tools: true, thinking: false, contextLength: null },
      think: false,
      contextLength: 8192,
      system: 'S',
      text,
      cwd: folder,
      context,
      save: async () => true,
      emit: () => {},
      ask: () => (ask ? ask(controller) : Promise.resolve('deny')),
      signal: controller.signal
    },
    'Auftrag'
  )
  return context.messages.flatMap((message) => (message.role === 'tool' ? [message.content] : []))
}

const call = (name: string, args: Record<string, unknown> = {}, id = 'c1'): OllamaToolCall => ({
  id,
  name,
  arguments: args
})
const edit = call('edit_file', { path: 'a.txt', old: 'alt', new: 'neu' })
const fake = () => fakeToolRegistry().registry

/** Ein Register, dessen Werkzeuge den Lauf unterbrechen: Der nächste Aufruf läuft nicht mehr. */
function interrupting(controller: AbortController): ToolRegistry {
  const registry = fake()
  return {
    list: registry.list,
    async call(name, input, context): Promise<ToolStep> {
      controller.abort()
      return registry.call(name, input, context)
    }
  }
}

const cases: Record<string, Case> = {
  'unbekanntes-werkzeug': { rounds: [{ calls: [call('gibt_es_nicht')] }, {}], registry: fake },
  abgelehnt: { rounds: [{ calls: [edit] }, {}], registry: fake },
  'freigabe-unterbrochen': {
    rounds: [{ calls: [edit] }],
    registry: fake,
    ask: async (controller) => {
      controller.abort()
      return 'deny'
    }
  },
  'nicht-freigebbar': { rounds: [{ calls: [call('edit_file', { path: 'a.txt' })] }, {}], registry: fake },
  schrittgrenze: { rounds: [{ calls: [call('read_file', { path: 'a.txt' })] }] },
  unterbrochen: {
    rounds: [{ calls: [call('read_file', { path: 'a.txt' }), call('read_file', { path: 'b.txt' }, 'c2')] }],
    registry: interrupting
  },
  'antwort-abgebrochen': { rounds: [{ calls: [call('read_file')], reply: { reason: 'server-gone' } }] },
  'antwort-abgebrochen-beim-unterbrechen': { rounds: [{ calls: [call('read_file')], reply: { reason: 'canceled' } }] },
  'kontext-voll': {
    rounds: [
      { calls: [call('read_file')], reply: { value: { doneReason: 'length', promptTokens: 10, outputTokens: 1 } } }
    ]
  }
}

describe.each(LANGUAGES)('Werkzeugergebnisse der Schleife von Ollama (%s)', (language) => {
  it('je Fall die Nachrichten `tool`', async () => {
    const recorded: Record<string, string[]> = {}
    for (const [name, item] of Object.entries(cases)) recorded[name] = await toolMessages(item, textIn(language))
    expectGolden(`tool-results/schleife.${language}.json`, recorded)
  })
})

describe.each(LANGUAGES)('Gründe der Werkzeuge (%s)', (language) => {
  it('je Grund der Satz an das Modell', () => {
    const text = textIn(language)
    const recorded = Object.fromEntries(TOOL_REASONS.map((reason) => [reason, toolReasonMessage(reason, text)]))
    expectGolden(`tool-results/gruende.${language}.json`, recorded)
  })
})

describe.each(LANGUAGES)('Ergebnisse der eigenen Werkzeuge (%s)', (language) => {
  it('Hinweise und Bestätigungen', async () => {
    const said = textIn(language)
    const many = Object.fromEntries(Array.from({ length: 320 }, (_, index) => [`f${index}.txt`, '']))
    const files = memoryFiles({ ...many, 'a.txt': 'alt\n', 'leer.txt': '', 'leer/.gitignore': '*\n', 'src/a.ts': '' })
    const search = fakeTextSearch()
    const registry = createToolRegistry(ownTools({ files, search }))
    const text = async (step: Promise<ToolStep>): Promise<string> => {
      const done = await step
      const result = done.kind === 'result' ? done.result : await done.apply()
      if ('reason' in result) throw new Error(result.reason)
      return result.text
    }
    const run = (name: string, input: unknown) => registry.call(name, input, { folder, text: said })
    const lastLine = (value: string) => value.split('\n').at(-1)!

    const none = run('search', { pattern: 'x' })
    await Promise.resolve()
    search.runs[0]!.end()
    const noMatches = await text(none)
    const full = run('search', { pattern: 'x' })
    await Promise.resolve()
    for (let file = 0; file < 20; file++)
      search.runs[1]!.emit(...Array.from({ length: 3 }, (_, line) => lineMatch(`f${file}.ts`, line + 1, 'x', 'x')))
    const stopped = lastLine(await text(full))

    const recorded = {
      'leere-datei': await text(run('read_file', { path: 'leer.txt' })),
      'zeilen-von': numberedLines({ lines: ['a', 'b'], more: true, total: 10 }, 4, said),
      'zeilen-mehr': numberedLines({ lines: ['a', 'b'], more: true }, 4, said),
      'weitere-eintraege': lastLine(await text(run('list_dir', {}))),
      'leerer-ordner': await text(run('list_dir', { path: 'leer' })),
      'keine-treffer': noMatches,
      'nach-treffern-gestoppt': stopped,
      bearbeitet: await text(run('edit_file', { path: 'a.txt', old: 'alt', new: 'neu' })),
      angelegt: await text(run('write_file', { path: 'src/{{path}} $&.ts', content: 'x' }))
    }
    expectGolden(`tool-results/eigene-werkzeuge.${language}.json`, recorded)
  })
})

describe.each(LANGUAGES)('Ablehnung an Claude Code (%s)', (language) => {
  let root: string | undefined
  afterEach(async () => {
    if (root) await rm(root, { recursive: true, force: true })
  })

  it('die Zeile `control_response` einer abgelehnten Anfrage', async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-ablehnung-')))
    const cwd = join(root, 'projekt')
    await mkdir(cwd)
    const input = parse(nativeStart, {
      sessionId: 'a502d1e5-f2ec-4d09-9f67-ee0db2f8f028',
      runId: 'run',
      config: { cwd, model: 'sonnet', effort: null, profile: 'approval' },
      references: [],
      prompt: 'Prüfen'
    })
    const write = vi.fn((_line: string | null) => true)
    const channel = decisions(input, () => {}, vi.fn(), pathPlatformFor(process.platform), textIn(language))
    channel.onInput(write)
    channel.control({
      type: 'control_request',
      request_id: 'request',
      request: {
        subtype: 'can_use_tool',
        tool_use_id: 'action',
        tool_name: 'Write',
        input: { file_path: '../aus.md', content: 'x' }
      }
    })
    expectGolden(`tool-results/claude-ablehnung.${language}.txt`, write.mock.calls.at(-1)?.[0] ?? '')
  })
})

describe('Abweichungen des Nutzers', () => {
  it('wirken im nächsten Werkzeugergebnis; Werte bleiben wörtlich, auch mit Platzhaltern', async () => {
    const en = textIn('en')
    const own: PromptTextOf = (id: PromptTextId) =>
      id === 'ollama.result.error'
        ? 'Fehler [{{message}}]'
        : id === 'ollama.result.created'
          ? 'Neu: {{path}}'
          : id === 'ollama.result.declined'
            ? 'Nein.'
            : en(id)
    expect(toolReasonMessage('missing', own)).toBe('Fehler [The file or folder does not exist.]')
    expect(await toolMessages(cases['abgelehnt']!, own)).toEqual(['Nein.'])
    const files = memoryFiles({ 'src/a.ts': '' })
    const registry = createToolRegistry(ownTools({ files, search: fakeTextSearch() }))
    const step = await registry.call(
      'write_file',
      { path: 'src/{{message}} $& $1.ts', content: 'x' },
      { folder, text: own }
    )
    expect(step.kind === 'approval' && (await step.apply())).toEqual({ text: 'Neu: src/{{message}} $& $1.ts' })
  })
})
