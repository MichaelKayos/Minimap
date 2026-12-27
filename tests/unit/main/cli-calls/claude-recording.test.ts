/**
 * Aufzeichnung der Aufrufe von Claude nativ (cli-aufrufe/02): Argument für Argument der Stand nach der Arbeit an
 * `claudeSafeMode` unter `fixtures/cli-aufrufe/<weg>/<fall>.json`, aufgezeichnet vor der Migration auf den Startdienst
 * und seither über ihn verglichen.
 * Den Wortlaut des Prompts prüft das Prompt-Modul (cli-aufrufe/16); hier steht er als undurchsichtiger Wert `<prompt>`.
 * Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { printCall } from '@src/main/adapters/claude-native/request'
import { createCliCalls } from '@src/main/cli-calls'
import { accountCalls } from '@src/main/adapters/claude-account'
import type { CallPlan } from '@src/shared/cli-calls/types'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { pipeOnly } from '@tests/fakes/cli-calls'
import { printArgs } from '@tests/fakes/print-args'
import { safeStored } from '@tests/fakes/safe-mode'

const ROOT = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe')
const sessionId = '8205d849-41ed-46ae-b51c-d64d21359215'
const config = { cwd: '/projekt', model: 'default', effort: null, profile: 'read-only' }
const server = { command: '/opt/Minimap/minimap', args: ['--minimap-mcp-server=minimap', '--user-data-dir=/d/server'] }

interface Case {
  config?: object
  resume?: boolean
  sealed?: boolean
  server?: boolean
  safeMode?: boolean
}

/** Fall → Eingabe; der Weg ergibt sich aus `sealed`. */
const cases: Record<string, Case> = {
  lesen: {},
  freigabe: { config: { profile: 'approval' } },
  'freigabe-shell': { config: { profile: 'approval', shell: true } },
  arbeitsordner: { config: { profile: 'workspace' } },
  voll: { config: { profile: 'full' } },
  'lesen-server': { server: true },
  'freigabe-server': { config: { profile: 'approval' }, server: true },
  'voll-server': { config: { profile: 'full' }, server: true },
  'lesen-abgesichert': { safeMode: true },
  'voll-abgesichert': { config: { profile: 'full' }, safeMode: true },
  'fortsetzen-modell-effort': { config: { model: 'haiku', effort: 'medium' }, resume: true },
  pruefung: { sealed: true },
  // Die Prüfung nimmt die Einstellung `claudeSafeMode` nicht und nie den Server `minimap`.
  'pruefung-server': { sealed: true, server: true },
  'lesen-server-abgesichert': { server: true, safeMode: true }
}

function expectRecorded(name: string, value: unknown) {
  const file = join(ROOT, name + '.json')
  const bytes = JSON.stringify(value, null, 2) + '\n'
  if (process.env['UPDATE_GOLDEN'] === '1') {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  expect(bytes, 'Aufzeichnung ' + name).toBe(readFileSync(file, 'utf8'))
}

/** Startet über den Startdienst und hält den Aufruf am Port fest, statt einen Prozess zu starten. */
async function started(start: ReturnType<typeof parse<typeof nativeStart>>, item: Case, folder?: string) {
  const plans: CallPlan[] = []
  const plain = createCliCalls(
    pipeOnly(async (plan) => {
      plans.push(plan)
      return { exitCode: 0, stderr: '' }
    }),
    item.safeMode ? safeStored : undefined
  )
  const calls = folder
    ? accountCalls(
        plain,
        {
          accessOf: () => ({ folder, inherited: false }),
          admit: () => undefined,
          readable: () => true,
          reachable: async () => true
        },
        'konto'
      )
    : plain
  const { path, request } = printCall(start, item.resume ?? false, item.sealed, item.server ? server : undefined, {
    kind: 'stream-json',
    value: '<prompt>'
  })
  const options = { deadline: Date.now() + 1000, signal: new AbortController().signal }
  expect(await calls.start(path, request, options, () => {})).toEqual({ exitCode: 0, stderr: '' })
  expect(plans).toHaveLength(1)
  return plans[0]!
}

it.each(Object.entries(cases))('Aufruf %s wie aufgezeichnet', async (name, item) => {
  const start = parse(nativeStart, {
    sessionId,
    runId: 'lauf',
    config: { ...config, ...item.config },
    prompt: 'Text',
    references: []
  })
  const { path, args, stdin, env } = await started(start, item)
  expect(path).toBe(item.sealed ? 'claude.sealed-review' : 'claude.chat')
  expect(env).toEqual({})
  expectRecorded(path.replace('.', '-') + '/' + name, { path, args, stdin })
  if (!item.safeMode)
    expect(printArgs(start, item.resume ?? false, item.sealed, item.server ? server : undefined)).toEqual(args)
})

it.each([{}, { sealed: true }])('Aufruf in einem weiteren Konto nennt seinen Ordner: %o', async (item: Case) => {
  const start = parse(nativeStart, { sessionId, runId: 'lauf', config, prompt: 'Text', references: [] })
  const { path, args, stdin, env } = await started(start, item, '/konten/arbeit')
  expect(env).toEqual({ CLAUDE_CONFIG_DIR: '/konten/arbeit' })
  expectRecorded(path.replace('.', '-') + '/konto', { path, args, env, stdin })
})
