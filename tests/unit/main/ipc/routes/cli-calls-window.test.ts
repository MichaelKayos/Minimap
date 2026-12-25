/**
 * Was das Fenster im Teil „Aufruf“ bekommt (cli-aufrufe/10): geheime Zusatzvariablen nur als „gesetzt“ (Q22), je Aufruf
 * einer Probe eine eigene Zeile (Q19), die benutzten Vorlagenvariablen (Q23) und das Programm je Anbieter, dessen
 * Pfad nur der Dateidialog liefert.
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { describe, expect, it, vi } from 'vitest'
import { routeCliCalls, type ProgramParts } from '@src/main/ipc/routes/cli-calls'
import { createCliCallOverrides, createCliCallStore, createProgramLookup } from '@src/main/cli-calls'
import type { Connection } from '@src/main/ports/connection'
import type { AgentPrograms } from '@src/main/ports/agent-cli'
import { APP_FILES } from '@src/main/ports/app-data'
import { cliCalls as contract } from '@src/shared/contract/cli-calls'
import { contentIn, memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const codex = 'C:\\Tools\\codex.exe'

function setup(options: { dialog?: string | null; alive?: boolean; help?: string } = {}) {
  const { appData } = memoryAppData()
  const { cliCalls, legacyCodex } = jsonCallFiles(appData)
  const store = createCliCallStore(cliCalls, { info: vi.fn(), warn: vi.fn() })
  const overrides = createCliCallOverrides({ store })
  const installed: Record<string, string | undefined> = { [codex]: 'codex-cli 0.180.0' }
  const agentPrograms: AgentPrograms = {
    find: async (provider) => (provider === 'claude' ? { file: '/bin/claude' } : undefined),
    version: async (_provider, file) => installed[file],
    identity: async (file) => (file in installed || file === '/bin/claude' ? file + '#1' : undefined),
    help: async () => options.help
  }
  const lookup = createProgramLookup({ store, legacyCodex, programs: agentPrograms, stored: overrides.of })
  const chooseExecutable = vi.fn(async () => (options.dialog === undefined ? codex : options.dialog))
  const programs: ProgramParts = {
    lookup,
    dialog: { chooseExecutable } as never,
    scopeOf: () => ({ alive: options.alive ?? true }) as never
  }
  const page = fakePage(1)
  const registry = { pages: () => [page], environmentOf: () => null }
  const harness = routeHarness<Connection>((router) => routeCliCalls(router, overrides, registry, programs))
  return { harness, page, appData, chooseExecutable, installed }
}

/** Eine Abweichung der Probe von Codex: Danach fragt sie neu. */
const probeExtra = (arg: string) => ({ path: 'codex.probe', change: { part: 'extra' as const, args: [arg] } })
const secret = { name: 'API_KEY', value: 'geheim-geheim-geheim-1', secret: true as const }

describe('Teil „Aufruf“ im Fenster (cli-aufrufe/10)', () => {
  it('schickt den Wert einer geheimen Zusatzvariable nie, auch nicht gekürzt in den Abweichungen (Q22)', async () => {
    const { harness, page } = setup()
    const change = { part: 'env' as const, variables: [secret, { name: 'OFFEN', value: 'sichtbar' }] }
    await harness.call(contract.setOverride, { path: 'claude.chat', change }, page)
    const read = await harness.call(contract.preview, { path: 'claude.chat' }, page)
    if ('reason' in read) throw new Error(read.reason)
    expect(read.overrides.env).toEqual([
      { name: 'API_KEY', secret: true, set: true },
      { name: 'OFFEN', value: 'sichtbar' }
    ])
    expect(JSON.stringify(read)).not.toContain(secret.value)
  })

  it('schickt auch keinen Anfang des geheimen Werts, weder in der Vorschau noch je Aufruf einer Probe (Q22)', async () => {
    const { harness, page } = setup()
    const change = { part: 'env' as const, variables: [secret] }
    for (const path of ['claude.chat', 'claude.probe']) {
      await harness.call(contract.setOverride, { path, change }, page)
      const read = await harness.call(contract.preview, { path }, page)
      if ('reason' in read) throw new Error(read.reason)
      expect(JSON.stringify(read), path).not.toContain(secret.value.slice(0, 4))
    }
  })

  it('behält einen geheimen Wert mit keep, auch unter neuem Namen, und ersetzt ihn mit value (Q22)', async () => {
    const { harness, page, appData } = setup()
    const set = (variables: unknown[]) =>
      harness.call(contract.setOverride, { path: 'claude.chat', change: { part: 'env', variables } as never }, page)
    await set([secret])
    await expect(set([{ name: 'NEUER_KEY', secret: true, keep: 'API_KEY' }])).resolves.toEqual({ saved: true })
    const stored = () => (contentIn(appData, APP_FILES.cliCalls) as { paths: Record<string, { env: unknown }> }).paths
    expect(stored()['claude.chat']?.env).toEqual([{ name: 'NEUER_KEY', value: secret.value, secret: true }])
    await expect(set([{ name: 'NEUER_KEY', value: 'anders', secret: true }])).resolves.toEqual({ saved: true })
    expect(stored()['claude.chat']?.env).toEqual([{ name: 'NEUER_KEY', value: 'anders', secret: true }])
  })

  it('weist keep ab, wenn die genannte Variable fehlt oder nicht geheim ist, ohne zu speichern', async () => {
    const { harness, page } = setup()
    const set = (variables: unknown[]) =>
      harness.call(contract.setOverride, { path: 'claude.chat', change: { part: 'env', variables } as never }, page)
    await set([{ name: 'OFFEN', value: 'sichtbar' }])
    await expect(set([{ name: 'OFFEN', secret: true, keep: 'OFFEN' }])).resolves.toEqual({ reason: 'value-invalid' })
    await expect(set([{ name: 'X', secret: true, keep: 'FEHLT' }])).resolves.toEqual({ reason: 'value-invalid' })
    const read = await harness.call(contract.preview, { path: 'claude.chat' }, page)
    if ('reason' in read) throw new Error(read.reason)
    expect(read.overrides.env).toEqual([{ name: 'OFFEN', value: 'sichtbar' }])
  })

  it('zeigt je Aufruf einer Probe eine eigene Zeile und nennt die benutzten Variablen (Q19, Q23)', async () => {
    const { harness, page } = setup()
    const extra = { part: 'extra' as const, args: ['--notiz', '{{datum}}'] }
    await harness.call(contract.setOverride, { path: 'antigravity.probe', change: extra }, page)
    const read = await harness.call(contract.preview, { path: 'antigravity.probe' }, page)
    if ('reason' in read) throw new Error(read.reason)
    expect(read.calls?.find((item) => item.call === 'version')?.preview.args).toEqual([
      '--version',
      '--notiz',
      expect.any(String)
    ])
    expect(read.variables).toEqual(['date'])
    const chat = await harness.call(contract.preview, { path: 'claude.chat' }, page)
    if ('reason' in chat) throw new Error(chat.reason)
    expect(chat.calls).toBeUndefined()
    expect(chat.variables).toEqual([])
  })

  it('liest, wählt über den Dateidialog und setzt das Programm zurück', async () => {
    const { harness, page, chooseExecutable } = setup()
    const program = (provider: 'claude' | 'codex', action: 'read' | 'choose' | 'reset') =>
      harness.call(contract.program, { provider, action }, page)
    // Ohne Antwort auf `--version` bleibt der Pfad stehen, mit dem Wort dazu.
    await expect(program('claude', 'read')).resolves.toEqual({ file: '/bin/claude', chosen: false, unanswered: true })
    await expect(program('codex', 'read')).resolves.toEqual({ reason: 'program-missing', chosen: false })
    // Mit lesbarer Version nennt das Fenster sie (Q18).
    await expect(program('codex', 'choose')).resolves.toEqual({ file: codex, chosen: true, version: '0.180.0' })
    await expect(program('codex', 'read')).resolves.toEqual({ file: codex, chosen: true, version: '0.180.0' })
    expect(chooseExecutable).toHaveBeenCalledWith(page)
    await expect(program('codex', 'reset')).resolves.toEqual({ reason: 'program-missing', chosen: false })
  })

  it('nimmt keinen Pfad, wenn der Dialog abbricht, das Fenster weg ist oder die Version nicht passt', async () => {
    const program = (world: ReturnType<typeof setup>) =>
      world.harness.call(contract.program, { provider: 'codex', action: 'choose' }, world.page)
    await expect(program(setup({ dialog: null }))).resolves.toEqual({ reason: 'canceled', chosen: false })
    await expect(program(setup({ alive: false }))).resolves.toEqual({ reason: 'canceled', chosen: false })
    await expect(program(setup({ dialog: 'C:\\Tools\\fremd.exe' }))).resolves.toEqual({
      reason: 'program-missing',
      chosen: false
    })
  })

  it('ein gewähltes Programm, das nicht mehr antwortet, bleibt mit Pfad stehen; ein anderes nennt nur den Grund', async () => {
    const { harness, page, installed } = setup()
    const program = (action: 'read' | 'choose') => harness.call(contract.program, { provider: 'codex', action }, page)
    await program('choose')
    installed[codex] = undefined
    await harness.call(contract.setOverride, probeExtra('--eins'), page)
    await expect(program('read')).resolves.toEqual({ file: codex, chosen: true, unanswered: true })
    await expect(program('choose')).resolves.toEqual({ reason: 'unanswered', chosen: true })
    installed[codex] = 'node 22'
    await expect(program('read')).resolves.toEqual({ reason: 'program-incompatible', chosen: true })
  })

  it('nennt je gespeichertem Zusatzargument flag-unknown gegen die Hilfe der CLI, ohne sie nicht prüfbar (Q18)', async () => {
    const extra = { part: 'extra' as const, args: ['--add-dir', '../docs', '--frei'] }
    const states = async (help?: string) => {
      const { harness, page } = setup(help === undefined ? {} : { help })
      await harness.call(contract.setOverride, { path: 'claude.chat', change: extra }, page)
      const read = await harness.call(contract.preview, { path: 'claude.chat' }, page)
      if ('reason' in read) throw new Error(read.reason)
      expect(JSON.stringify(read)).not.toContain('Usage')
      return read.extraStates
    }
    expect(await states('Usage: claude\n  --add-dir <dirs...>\n')).toEqual([null, null, 'flag-unknown'])
    expect(await states()).toEqual(['unchecked', null, 'unchecked'])
  })

  it('fragt ohne Zusatzargumente keine Hilfe', async () => {
    const { harness, page } = setup({ help: '--add-dir' })
    const read = await harness.call(contract.preview, { path: 'claude.chat' }, page)
    if ('reason' in read) throw new Error(read.reason)
    expect(read.extraStates).toBeUndefined()
  })
})
