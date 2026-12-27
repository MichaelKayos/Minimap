/**
 * Aufzeichnung des Kontingents von Antigravity (`agy usage --json`, cli-aufrufe/05): Argumente und Startoptionen wie
 * vor der Migration auf den Katalog, unter `fixtures/cli-aufrufe/antigravity-quota/`. Statt eines Prozesses hält ein
 * Ersatz von `execFile` den Aufruf fest. Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it, vi } from 'vitest'

const started = vi.hoisted(() => [] as { file: string; args: readonly string[]; options: Record<string, unknown> }[])

vi.mock('node:child_process', async (original) => {
  const actual = await original<typeof import('node:child_process')>()
  const execFile = Object.assign(vi.fn(), {
    [promisify.custom]: (file: string, args: readonly string[], options: Record<string, unknown>) => {
      started.push({ file, args, options })
      return Object.assign(Promise.resolve({ stdout: '{}', stderr: '' }), { child: { stdin: { end() {} } } })
    }
  })
  return { ...actual, execFile }
})

const { agyCalls } = await import('@tests/fakes/agy-calls')
const { accountQuotas } = await import('@src/main/adapters/quota')

const environment = { PATH: '/usr/bin' }
const ROOT = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe')

function expectRecorded(name: string, value: unknown) {
  const file = join(ROOT, name + '.json')
  const bytes = JSON.stringify(value, null, 2) + '\n'
  if (process.env['UPDATE_GOLDEN'] === '1') {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  expect(bytes, 'Aufzeichnung ' + name).toBe(readFileSync(file, 'utf8'))
}

it('Kontingent wie aufgezeichnet', async () => {
  const root = await mkdtemp(join(tmpdir(), 'minimap-agy-quota-'))
  vi.stubEnv('LOCALAPPDATA', root)
  try {
    const binary = join(root, 'agy', 'bin', 'agy.exe')
    await mkdir(dirname(binary), { recursive: true })
    await writeFile(binary, '', { mode: 0o755 })
    const source = accountQuotas(agyCalls({ file: binary, environment: { ...environment, CLAUDECODE: '1' } })).find(
      (item) => item.id === 'antigravity'
    )
    const signal = new AbortController().signal
    expect(await source?.read(signal)).toEqual([])
    expect(started).toHaveLength(1)
    const [{ file, args, options }] = started as [(typeof started)[number]]
    expect(file).toBe(binary)
    const { cwd, signal: given, env, ...rest } = options
    expect(given).toBe(signal)
    // Die Aufzeichnung nennt nur, was zur Grundumgebung dazukommt: nichts; fremde Kennungen fehlen (security/12).
    expect(env).toEqual(environment)
    expectRecorded('antigravity-quota/nutzung', { args, cwd: cwd === tmpdir() ? '<tmp>' : cwd, options: rest })
  } finally {
    vi.unstubAllEnvs()
    await rm(root, { recursive: true, force: true })
  }
})
