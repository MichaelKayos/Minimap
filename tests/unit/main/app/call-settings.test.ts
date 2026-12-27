/**
 * Abweichungen und Programme teilen sich `cli-calls.json` (cli-aufrufe/56): einmal gelesen, einmal gemeldet, und zwei
 * Änderungen zugleich bleiben beide.
 */
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { callSettings } from '@src/main/app/call-settings'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'

const FIXTURES = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe/cli-calls-json')
let folder: string
let data: AppData
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-call-settings-'))
  data = createAppData((file) => join(folder, file))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const fixture = (name: string) => copyFileSync(join(FIXTURES, name), join(folder, APP_FILES.cliCalls))
const stored = () => JSON.parse(readFileSync(join(folder, APP_FILES.cliCalls), 'utf8')) as unknown
const proxy = { part: 'env', variables: [{ name: 'HTTPS_PROXY', value: 'p' }] } as const

/** Die Teile wie im Zusammenbau; die Antwort auf `--version` kommt erst mit `answer`. */
function setup() {
  const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
  let answer: () => void = () => {}
  const version = vi.fn(() => new Promise<string>((resolve) => (answer = () => resolve('2.1.352 (Claude Code)'))))
  const search = {
    find: async () => undefined,
    help: async () => undefined,
    identity: async (file: string) => file,
    version
  }
  const settings = () => ({ get: () => false, set: vi.fn() }) as never
  const parts = callSettings(jsonCallFiles(data), search, log, settings)
  return { ...parts, log, version, answer: () => answer() }
}

it('liest die Datei für beide Teile einmal', () => {
  fixture('gemischt.json')
  const read = vi.spyOn(data, 'read')
  const { programs, callOverrides } = setup()
  callOverrides.of('claude.chat')
  programs.chosen('claude')
  callOverrides.safeModeState()
  expect(read.mock.calls.filter(([file]) => file === APP_FILES.cliCalls)).toHaveLength(1)
})

it('meldet eine kaputte Datei einmal, auch nach gescheitertem Schreiben; beide Schreiber melden es', async () => {
  fixture('neuer.json')
  const { programs, callOverrides, log, answer, version } = setup()
  expect(callOverrides.of('claude.chat')).toEqual({})
  expect(programs.chosen('claude')).toBeUndefined()
  expect(callOverrides.set('claude.chat', proxy)).toEqual({ reason: 'unsaved' })
  const choosing = programs.choose('claude', '/opt/claude')
  await vi.waitFor(() => expect(version).toHaveBeenCalled())
  answer()
  expect(await choosing).toEqual({ reason: 'unsaved' })
  expect(callOverrides.of('claude.chat')).toEqual({})
  expect(programs.chosen('claude')).toBeUndefined()
  expect(log.info.mock.calls).toEqual([['cli-calls.invalid', { reason: 'unsupported-version' }]])
  expect(log.warn.mock.calls).toEqual([
    ['cli-calls.write', { reason: 'unsaved' }],
    ['cli-calls.write', { reason: 'unsaved' }]
  ])
})

it('eine Abweichung und ein gewähltes Programm zugleich bleiben beide', async () => {
  const { programs, callOverrides, answer, version } = setup()
  // Beide Teile kennen den Stand vor den Änderungen.
  expect(programs.chosen('claude')).toBeUndefined()
  expect(callOverrides.of('claude.chat')).toEqual({})
  const choosing = programs.choose('claude', '/opt/claude')
  await vi.waitFor(() => expect(version).toHaveBeenCalled())
  expect(callOverrides.set('claude.chat', proxy)).toEqual({ saved: true })
  answer()
  expect(await choosing).toEqual({ file: '/opt/claude' })
  expect(callOverrides.set('claude.turn', { part: 'extra', args: ['--debug'] })).toEqual({ saved: true })
  expect(stored()).toEqual({
    version: 1,
    programs: { claude: '/opt/claude' },
    paths: { 'claude.chat': { env: proxy.variables }, 'claude.turn': { extra: ['--debug'] } }
  })
  expect(programs.chosen('claude')).toBe('/opt/claude')
  expect(callOverrides.of('claude.chat')).toEqual({ env: proxy.variables })
})
