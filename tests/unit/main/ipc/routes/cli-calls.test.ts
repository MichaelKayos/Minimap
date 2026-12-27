/**
 * Vertrag `cliCalls.*` (cli-aufrufe/08): Schreiben, auch der Zusatzvariablen, und Lesen nur aus dem Fenster; der
 * Erweiterungs-Host und lokale Verbindungen (CLI `minimap`, Agenten-API) werden abgewiesen.
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { describe, expect, it, vi } from 'vitest'
import { routeCliCalls } from '@src/main/ipc/routes/cli-calls'
import { createCliCallOverrides, createCliCallStore } from '@src/main/cli-calls'
import type { Connection } from '@src/main/ports/connection'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import type { ProfileId } from '@src/shared/cli-calls/types'
import { cliCalls as contract } from '@src/shared/contract/cli-calls'
import { CLIENT_KINDS } from '@src/shared/contract/define'
import { Failed } from '@src/shared/failure'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

function setup(environment?: string) {
  const { appData } = memoryAppData()
  const overrides = createCliCallOverrides({
    store: createCliCallStore(jsonCallFiles(appData).cliCalls, { info: vi.fn(), warn: vi.fn() })
  })
  const page = fakePage(1)
  const registry = {
    pages: () => [page],
    environmentOf: () => (environment ? ({ path: environment } as never) : null)
  }
  const harness = routeHarness<Connection>((router) => routeCliCalls(router, overrides, registry))
  return { harness, page }
}

const variables = {
  part: 'env' as const,
  variables: [{ name: 'HTTPS_PROXY', value: 'http://proxy', secret: true as const }]
}

const profileChange = {
  part: 'profile' as const,
  profile: 'workspace' as ProfileId,
  entry: 'permission-mode',
  value: { value: 'dontAsk' }
}

describe('Vertrag cliCalls.* (cli-aufrufe/08)', () => {
  it('jeder Eintrag nimmt nur Fenster an', () => {
    for (const entry of Object.values(contract)) expect(entry.clients, entry.channel).toEqual(['window'])
  })

  it.each(CLIENT_KINDS.filter((kind) => kind !== 'window'))(
    'weist %s beim Schreiben, Zurücksetzen und Lesen ab, ohne zu speichern',
    async (kind) => {
      const { harness, page } = setup()
      const sender = fakeConnection(`${kind}-1`, kind)
      for (const call of [
        harness.call(contract.setOverride, { path: 'claude.chat', change: variables }, sender),
        harness.call(
          contract.setOverride,
          { path: 'claude.chat', change: { part: 'entry', entry: 'setting-sources', value: 'absent' } },
          sender
        ),
        harness.call(contract.setOverride, { path: 'claude.chat', change: profileChange }, sender),
        harness.call(contract.setOverride, { scope: 'safe-mode', on: false }, sender),
        harness.call(contract.safeMode, undefined, sender),
        harness.call(contract.resetOverride, { scope: 'provider', provider: 'claude' }, sender),
        harness.call(contract.resetOverride, { scope: 'profiles', path: 'claude.chat' }, sender),
        harness.call(
          contract.resetOverride,
          { scope: 'profile-entry', path: 'claude.chat', profile: 'workspace', entry: 'permission-mode' },
          sender
        ),
        harness.call(contract.resetOverride, { scope: 'profile', path: 'claude.chat', profile: 'workspace' }, sender),
        harness.call(contract.preview, { path: 'claude.chat' }, sender)
      ])
        await expect(call).rejects.toSatisfy((error) => error instanceof Failed && error.failure.kind === 'refused')
      expect(await harness.call(contract.preview, { path: 'claude.chat' }, page)).toMatchObject({ overrides: {} })
    }
  )

  it('die Agenten-API und damit die CLI minimap kennen keine Operation auf CLI-Aufrufen', () => {
    expect(AGENT_OPERATIONS.map((operation) => operation.id).filter((id) => /cli|call/i.test(id))).toEqual([])
  })

  it('ein Fenster ändert, sieht die Vorschau mit gekürztem Geheimnis und setzt zurück; Änderungen gehen an alle Seiten', async () => {
    const { harness, page } = setup()
    await expect(harness.call(contract.setOverride, { path: 'claude.chat', change: variables }, page)).resolves.toEqual(
      {
        saved: true
      }
    )
    expect(page.send).toHaveBeenCalledWith(contract.changed.channel, { paths: ['claude.chat'] })
    const read = await harness.call(contract.preview, { path: 'claude.chat' }, page)
    if ('reason' in read) throw new Error(read.reason)
    expect(read.preview.env[0]).toEqual({ name: 'HTTPS_PROXY', value: '…', secret: true, fixed: false })
    // Den Wert einer geheimen Zusatzvariable bekommt das Fenster nie (Q22).
    expect(read.overrides.env).toEqual([{ name: 'HTTPS_PROXY', secret: true, set: true }])
    const locked = { part: 'extra' as const, args: ['--permission-mode', 'acceptEdits'] }
    await expect(harness.call(contract.setOverride, { path: 'claude.chat', change: locked }, page)).resolves.toEqual({
      reason: 'flag-locked'
    })
    await expect(harness.call(contract.resetOverride, { scope: 'env', path: 'claude.chat' }, page)).resolves.toEqual({
      saved: true
    })
    expect(await harness.call(contract.preview, { path: 'claude.chat' }, page)).toMatchObject({ overrides: {} })
  })

  it('ein Fenster schaltet den abgesicherten Modus auf allen Wegen; der Stand nennt auch einen gemischten (cli-aufrufe/55)', async () => {
    const { harness, page } = setup()
    await expect(harness.call(contract.safeMode, undefined, page)).resolves.toEqual({ state: 'off' })
    await expect(harness.call(contract.setOverride, { scope: 'safe-mode', on: true }, page)).resolves.toEqual({
      saved: true
    })
    await expect(harness.call(contract.safeMode, undefined, page)).resolves.toEqual({ state: 'on' })
    await harness.call(contract.resetOverride, { scope: 'entry', path: 'claude.quota', entry: 'safe-mode' }, page)
    await expect(harness.call(contract.safeMode, undefined, page)).resolves.toEqual({ state: 'mixed' })
  })

  it('ein Fenster ändert die Abbildung eines Profils, sieht sie in der Vorschau und setzt sie zurück (cli-aufrufe/29)', async () => {
    const { harness, page } = setup()
    const set = (change: typeof profileChange) =>
      harness.call(contract.setOverride, { path: 'claude.chat', change }, page)
    await expect(set(profileChange)).resolves.toEqual({ saved: true })
    await expect(set({ ...profileChange, profile: 'read-only' })).resolves.toEqual({ reason: 'flag-locked' })
    expect(page.send).toHaveBeenCalledWith(contract.changed.channel, { paths: ['claude.chat'] })
    const read = await harness.call(contract.preview, { path: 'claude.chat', profile: 'workspace' }, page)
    if ('reason' in read) throw new Error(read.reason)
    expect(read.overrides.profiles).toEqual({ workspace: { 'permission-mode': { value: 'dontAsk' } } })
    expect(read.preview.args[read.preview.args.indexOf('--permission-mode') + 1]).toBe('dontAsk')
    const workspace = read.profiles.find((item) => item.profile === 'workspace')
    expect(workspace?.rows.find((row) => row.entry === 'permission-mode')).toMatchObject({
      state: 'changed',
      loosens: 'mode'
    })
    expect(read.profiles.find((item) => item.profile === 'full')?.warns).toBe(true)
    const reset = { scope: 'profile' as const, path: 'claude.chat' as const, profile: 'workspace' as const }
    await expect(harness.call(contract.resetOverride, reset, page)).resolves.toEqual({ saved: true })
    expect(await harness.call(contract.preview, { path: 'claude.chat' }, page)).toMatchObject({ overrides: {} })
  })

  it('die Vorschau füllt Vorlagenvariablen mit der Umgebung des Fensters, was erst der Start kennt als Platzhalter, auf jedem Weg (cli-aufrufe/35, Q26)', async () => {
    const { harness, page } = setup('/projekte/minimap')
    const extra = { part: 'extra' as const, args: ['--add-dir', '{{umgebung}}/{{branch}}', '--notiz={{ticket-titel}}'] }
    const env = { part: 'env' as const, variables: [{ name: 'PROJEKT', value: '{{projekt}} {{modell}}' }] }
    for (const path of ['claude.background', 'claude.chat', 'claude.probe']) {
      await harness.call(contract.setOverride, { path, change: extra }, page)
      await harness.call(contract.setOverride, { path, change: env }, page)
    }
    const read = await harness.call(contract.preview, { path: 'claude.background' }, page)
    if ('reason' in read) throw new Error(read.reason)
    expect(read.preview.args).toEqual(
      expect.arrayContaining(['--add-dir', '/projekte/minimap/<branch>', '--notiz={{ticket-titel}}'])
    )
    expect(read.preview.env).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'PROJEKT', value: 'minimap <model>' })])
    )
    expect(read.overrides.extra).toEqual(extra.args)
    // Jeder Weg füllt (Q26), auch Claude-Chat.
    const chat = await harness.call(contract.preview, { path: 'claude.chat' }, page)
    if ('reason' in chat) throw new Error(chat.reason)
    expect(chat.preview.args).toEqual(expect.arrayContaining(['--add-dir', '/projekte/minimap/<branch>']))
    expect(chat.preview.unavailable).toBeUndefined()
    // Die Probe kennt weder Umgebung noch Modell: Die Vorschau nennt das, statt zu füllen.
    const probe = await harness.call(contract.preview, { path: 'claude.probe' }, page)
    if ('reason' in probe) throw new Error(probe.reason)
    expect(probe.preview.unavailable).toEqual({ reason: 'value-invalid', extra: [1], env: ['PROJEKT'] })
    expect(probe.preview.args).not.toContain('/projekte/minimap/<branch>')
  })
})
