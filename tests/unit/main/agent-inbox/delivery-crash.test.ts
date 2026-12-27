import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { rolldown } from 'rolldown'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { crashFixture, type CrashProvider } from './delivery-crash-fixture'

const wait = { timeout: 10_000, interval: 50 }
// Längstens so lange darf der Kindprozess bis zur Persistenzgrenze brauchen.
const killAfter = 8_000
// Die Frist des Tests liegt über der Summe der inneren Fristen (Kindprozess, zweimal `waitFor`). Vorher lag sie mit
// 12 s darunter: Unter Last in der Windows-CI kam dann eine nackte Zeitüberschreitung statt der Meldung, welcher
// Schritt hing (testing/61).
const testTimeout = killAfter + 2 * wait.timeout + 5_000

// Jeder Abbruch braucht weiterhin einen eigenen Prozess. Nur das Auflösen
// und Übersetzen desselben TypeScript-Baums geschieht einmal vor der Serie.
let workerSource: URL
let buildDir: string
beforeAll(async () => {
  buildDir = await mkdtemp(join(tmpdir(), 'minimap-inbox-kill-worker-'))
  const file = join(buildDir, 'fixture.mjs')
  workerSource = pathToFileURL(file)
  const bundle = await rolldown({
    input: fileURLToPath(new URL('./delivery-crash-fixture.ts', import.meta.url)),
    platform: 'node',
    preserveEntrySignatures: 'strict',
    resolve: {
      alias: {
        '@src': fileURLToPath(new URL('../../../../src', import.meta.url)),
        '@tests': fileURLToPath(new URL('../../..', import.meta.url))
      }
    },
    plugins: [
      {
        name: 'worker-pfad',
        load(id) {
          if (id.endsWith('?modulePath')) return 'export default ' + JSON.stringify(id.slice(0, -'?modulePath'.length))
          return null
        }
      }
    ]
  })
  try {
    await bundle.write({ file, format: 'esm', codeSplitting: false })
  } finally {
    await bundle.close()
  }
})
afterAll(async () => {
  if (buildDir) await rm(buildDir, { recursive: true, force: true })
})

const worker = `
const { crashFixture } = await import(process.argv[1])
const fixture = await crashFixture(process.argv[2], process.argv[3], process.argv[4])
await fixture.seed()
await fixture.observe(true)
`

async function killAt(directory: string, boundary: string, provider: CrashProvider) {
  const child = spawn(
    process.execPath,
    ['--input-type=module', '--eval', worker, workerSource.href, directory, boundary, provider],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    }
  )
  const finished = once(child, 'close')
  let error = ''
  let output = ''
  child.stderr.setEncoding('utf8').on('data', (part: string) => {
    error += part
  })
  child.stdout.setEncoding('utf8').on('data', (part: string) => {
    output += part
    if (output.includes('Persistenzgrenze erreicht\n')) child.kill('SIGKILL')
  })
  const timeout = setTimeout(() => child.kill('SIGKILL'), killAfter)
  try {
    expect(await finished, error).toEqual([null, 'SIGKILL'])
    expect(output, error).toContain('Persistenzgrenze erreicht')
  } finally {
    clearTimeout(timeout)
  }
}

const boundaries: {
  boundary: string
  status: string | undefined
  starts: number
  answers: number
  delegated?: boolean
  bundled?: boolean
}[] = [
  { boundary: 'before-queued', status: undefined, starts: 0, answers: 0 },
  { boundary: 'torn-queued', status: undefined, starts: 0, answers: 0 },
  { boundary: 'after-queued', status: 'completed', starts: 1, answers: 1 },
  { boundary: 'before-running', status: 'completed', starts: 1, answers: 1 },
  { boundary: 'torn-running', status: 'completed', starts: 1, answers: 1 },
  { boundary: 'after-running', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:before-approval', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:after-approval', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:torn-approval', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:before-answer', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:after-answer', status: 'uncertain', starts: 0, answers: 1 },
  { boundary: 'permission:before-awaiting_approval', status: 'uncertain', starts: 0, answers: 1 },
  { boundary: 'permission:after-awaiting_approval', status: 'awaiting_approval', starts: 0, answers: 1 },
  { boundary: 'delegate:before-answer', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'delegate:after-answer', status: 'completed', starts: 1, answers: 1, delegated: true },
  { boundary: 'delegate:after-completed', status: 'completed', starts: 1, answers: 1, delegated: true },
  { boundary: 'bundle:after-queued', status: 'completed', starts: 1, answers: 1, bundled: true },
  { boundary: 'bundle:before-running', status: 'completed', starts: 1, answers: 1, bundled: true },
  { boundary: 'bundle:torn-running', status: 'completed', starts: 1, answers: 1, bundled: true },
  { boundary: 'bundle:after-running', status: 'uncertain', starts: 0, answers: 0, bundled: true },
  { boundary: 'bundle:before-answer', status: 'uncertain', starts: 0, answers: 0, bundled: true },
  { boundary: 'bundle:after-answer', status: 'completed', starts: 0, answers: 1, bundled: true },
  { boundary: 'bundle:torn-completed', status: 'completed', starts: 0, answers: 1, bundled: true },
  { boundary: 'bundle:after-completed', status: 'completed', starts: 0, answers: 1, bundled: true },
  { boundary: 'before-answer', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'after-answer', status: 'completed', starts: 0, answers: 1 },
  { boundary: 'before-completed', status: 'completed', starts: 0, answers: 1 },
  { boundary: 'torn-completed', status: 'completed', starts: 0, answers: 1 },
  { boundary: 'after-completed', status: 'completed', starts: 0, answers: 1 }
]
/** Das Journal hält in einer eigenen Zeile fest, dass der Anbieter die Session bestätigt hat. */
const ownSession: typeof boundaries = ['before-session', 'torn-session', 'after-session'].map((boundary) => ({
  boundary,
  status: 'uncertain',
  starts: 0,
  answers: 0
}))
const kills: ({ provider: CrashProvider } & (typeof boundaries)[number])[] = [
  ...[...boundaries, ...ownSession].map((entry) => ({ provider: 'claude-code' as const, ...entry })),
  ...[...boundaries, ...ownSession].map((entry) => ({ provider: 'codex' as const, ...entry })),
  ...[...boundaries, ...ownSession].map((entry) => ({ provider: 'ollama' as const, ...entry })),
  // Was `agy` bei einer abgelehnten Berechtigung meldet, ist nicht gemessen (agent-inbox/60).
  ...[...boundaries, ...ownSession]
    .filter(({ boundary }) => !boundary.startsWith('permission:'))
    .map((entry) => ({ provider: 'gemini' as const, ...entry }))
]

it.each(kills)(
  '$provider: stellt nach einem Prozess-Kill an $boundary nur bekannte Arbeit wieder her',
  async ({ provider, boundary, status, starts, answers, delegated, bundled }) => {
    const directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-inbox-kill-')))
    try {
      await killAt(directory, boundary, provider)
      const fixture = await crashFixture(directory, undefined, provider)
      try {
        await fixture.observe(false)
        // Unter Last in der Windows-CI brauchte der Wiederanlauf mehr als die Standardfrist von 1 s.
        await vi.waitFor(() => expect(fixture.engine.snapshot().deliveries[0]?.status).toBe(status), wait)
        if (delegated) {
          await vi.waitFor(
            () =>
              expect(fixture.engine.snapshot().deliveries.find(({ recipient }) => recipient === 'relay')).toMatchObject(
                {
                  status: 'completed',
                  attempt: 1
                }
              ),
            wait
          )
        }
        const messages = await fixture.observe(false)
        expect(fixture.starts).toHaveLength(starts)
        expect(messages.filter(({ from }) => from === 'agent:tester')).toHaveLength(answers)
        expect(fixture.engine.snapshot().deliveries).toHaveLength(delegated || bundled ? 2 : Number(Boolean(status)))
        // Beide Nachrichten eines Bündels haben denselben Ausgang: keine verloren, keine zweimal gestartet.
        if (bundled) expect(fixture.engine.snapshot().deliveries[1]?.status).toBe(status)
      } finally {
        await fixture.engine.close()
      }
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  },
  testTimeout
)
