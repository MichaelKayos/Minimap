/**
 * Aufzeichnung (cli-aufrufe/14, umgestellt in 21): Ollama, eigene Schleife, in beiden Sprachen.
 * - Systemprompt aus `systemPrompt` (`adapters/ollama/prompt.ts`, Kodierer `shared/prompts/encode/ollama.ts`), mit
 *   festem Arbeitsordner, mit und ohne Werkzeuge, mit `AGENTS.md`, mit einer genau an der Grenze von 16 000 Zeichen und
 *   mit einer längeren, die der Schutzsatz kürzt (Kopf, `[…]`, Ende; bis 21 am Ende abgeschnitten).
 * - Der Körper der ersten Anfrage an `/api/chat` (`chatBody` in `chat-wire.ts`, Nachricht des Nutzers aus `userText`
 *   in `conversation.ts`), aufgenommen am Fake-Server wie in `loop.test.ts`. Der Arbeitsordner ist dort ein
 *   temporärer Ordner; er steht in der Aufzeichnung als `<arbeitsordner>`.
 * Englisch ist der Wortlaut von vor dem Umzug in den Katalog, Deutsch ist neu (P2). Die Texte kommen über
 * `createPrompts` wie in der App. Die Werkzeuge in der Anfrage kommen aus dem Ersatz des Registers
 * (`tests/fakes/local-tools.ts`), nicht aus dem echten. Bilder und Skills ergeben keinen Text (`encode/ollama.test.ts`).
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { afterEach, describe, expect, it } from 'vitest'
import { parse } from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { systemPrompt } from '@src/main/adapters/ollama/prompt'
import { createPrompts } from '@src/main/prompts'
import { LANGUAGES, type Language } from '@src/shared/i18n'
import type { AbsolutePath } from '@src/shared/brands'
import type { PromptTextOf } from '@src/shared/prompts/text-of'
import {
  chatBodies,
  cleanUp,
  folders,
  local,
  newSession,
  provider,
  recorder,
  server,
  startInput
} from '../../adapters/ollama/ollama-harness'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

afterEach(cleanUp)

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

const cwd = '/projekt' as AbsolutePath
const files = (text?: string) => ({
  readText: async () => (text === undefined ? { reason: 'missing' as const } : { text, version: 'v1' })
})
const tools = ['read_file', 'list_files', 'search', 'write_file', 'edit_file']

describe.each(LANGUAGES)('Systemprompt (%s)', (language) => {
  const text = textIn(language)

  it('ohne Werkzeuge und ohne AGENTS.md', async () => {
    const prompt = await systemPrompt(files(), { cwd, tools: [], writes: 'none' }, text)
    expectGolden(`ollama/system-ohne-werkzeuge.${language}.txt`, prompt)
  })

  it('nur lesend, mit AGENTS.md', async () => {
    const prompt = await systemPrompt(
      files('# Regeln\nKurz antworten.\n'),
      { cwd, tools: tools.slice(0, 3), writes: 'none' },
      text
    )
    expectGolden(`ollama/system-lesend-agents.${language}.txt`, prompt)
  })

  it('mit Einzelfreigabe und langer AGENTS.md, gekürzt mit Kopf, Marke und Ende', async () => {
    const agents = 'Regel. '.repeat(2300) + 'Letzte Regel.'
    const prompt = await systemPrompt(files(agents), { cwd, tools, writes: 'asked' }, text)
    expect(prompt).toContain('\n[…]\n')
    expect(prompt.endsWith('Letzte Regel.')).toBe(true)
    expectGolden(`ollama/system-schreibend-lang.${language}.txt`, prompt)
  })

  it('mit AGENTS.md genau an der Grenze von 16 000 Zeichen', async () => {
    const agents = 'Regel. '.repeat(2284) + 'Letzte Regel'
    expect(agents).toHaveLength(16_000)
    const prompt = await systemPrompt(files(agents), { cwd, tools, writes: 'asked' }, text)
    expectGolden(`ollama/system-agents-grenze.${language}.txt`, prompt)
  })
})

/** Ersetzt den temporären Arbeitsordner in allen Zeichenketten. */
function placeholder(value: unknown, folder: string): unknown {
  if (typeof value === 'string') return value.replaceAll(folder, '<arbeitsordner>')
  if (Array.isArray(value)) return value.map((item) => placeholder(item, folder))
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, placeholder(item, folder)]))
  return value
}

/** Der Körper der ersten Anfrage an `/api/chat` für einen Start mit Verweisen und ihren Inhalten. */
async function firstChat(
  prompt: string,
  references: unknown[],
  contents: { index: number; text: string }[],
  text?: PromptTextOf
): Promise<unknown> {
  const fake = await server()
  const { data, cwd: folder } = await folders()
  const made = provider(fake.port, data, undefined, undefined, text)
  const record = recorder()
  const sessionId = newSession()
  expect(await made.native.open({ sessionId, accountId: local, cwd: folder }, record.emit)).toHaveProperty('value')
  const input = parse(nativeStart, { ...startInput(sessionId, folder, prompt), references, contents })
  expect(await made.native.start(input)).toEqual({ value: true })
  await record.ended(input.runId)
  const [first] = chatBodies(fake.requests)
  return placeholder(first, folder)
}

it.each(LANGUAGES)('erste Anfrage an /api/chat mit Verweisen als JSON-Zeilen (%s)', async (language) => {
  const body = await firstChat(
    'Wie heißt das Projekt?',
    [
      { kind: 'file', entry: 'README.md' },
      { kind: 'quote', text: 'Zitat aus dem Gespräch' }
    ],
    [{ index: 0, text: '# Projekt\n' }],
    textIn(language)
  )
  expectGolden(`ollama/chat-verweise.${language}.json`, body)
})

it('erste Anfrage mit Zeilen, Prüfzeile und Anhang ohne Bild', async () => {
  const body = await firstChat(
    'Was steht da?',
    [
      { kind: 'lines', entry: 'src/main.ts', from: 2, to: 3 },
      {
        kind: 'review-line',
        sequence: 4,
        entry: 'src/main.ts',
        side: 'diff',
        version: 'v1',
        line: 7,
        text: 'Warum so?'
      },
      { kind: 'attachment', name: 'notizen.txt' }
    ],
    [
      { index: 0, text: 'zwei\ndrei\n' },
      { index: 2, text: 'Notiz' }
    ]
  )
  expectGolden('ollama/chat-zeilen-pruefzeile-anhang.en.json', body)
})
