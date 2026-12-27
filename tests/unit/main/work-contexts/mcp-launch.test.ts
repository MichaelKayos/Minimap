import { describe, expect, it, vi } from 'vitest'
import { recipientOf } from '@src/main/work-contexts'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { TERMINALS, env, setup, valueOf } from './mcp-seed'

// Start mit Zugang, Textweg und verwaiste Freigaben des lokalen MCP-Zugangs (M15, Ticket 69).

const cwd = absolutePath(TERMINALS['t1']!.cwd)

describe('Start einer Terminal-Session mit Arbeitsstand-Zugang (Ticket 69)', () => {
  it('gibt beim Start ein Token in eine eigene Datei und bindet erst mit der gestarteten Session', async () => {
    const { access, host, tokenOf, process } = await setup()
    const launch = await access.start(env, cwd)
    expect(launch?.config).toMatch(/^\/daten\/studio-tool\/wc-.+\.json$/)
    // Vor `bind` kennt die Oberfläche noch keine Bindung.
    expect(await access.list(env)).toEqual([])
    // Claude startet den MCP-Prozess, bevor der Start die Session kennt: Das Einlösen wartet.
    const redeemed = process(41).redeem(tokenOf({ config: launch!.config }))
    launch!.bind(sid('t1'))
    expect(await redeemed).toMatchObject({ reply: { bound: true } })
    expect(access.bindingOf(env, 't1')).toMatchObject({ sessionId: 't1', providerId: 'mcp:claude' })
    expect(await access.list(env)).toMatchObject([{ session: 't1', state: 'connected' }])
    expect(host.removed).toEqual([])
  })

  it('verwirft das Token, wenn der Start scheitert; die Datei bleibt ohne Server (eine unklar gestartete Session läuft)', async () => {
    const { access, host, tokenOf, process } = await setup()
    const launch = (await access.start(env, cwd))!
    const token = tokenOf({ config: launch.config })
    const redeemed = process(41).redeem(token)
    launch.cancel()
    expect(await redeemed).toMatchObject({ reason: 'revoked' })
    const key = [...host.configs.keys()].find((name) => launch.config.endsWith(`/${name}.json`))!
    await vi.waitFor(() => expect(JSON.parse(host.configs.get(key) ?? 'null')).toEqual({ mcpServers: {} }))
    expect(host.removed).toEqual([])
    expect(await process(41).redeem(token)).toMatchObject({ reason: 'unknown-token' })
    expect(await access.list(env)).toEqual([])
  })

  it('aktiviert eine laufende Session ohne Start mit Zugang nicht: erst mit neuem Start', async () => {
    const { access, writeConfig, listen } = await setup()
    expect(await access.activate(env, 't1')).toEqual({ reason: 'needs-start' })
    expect(writeConfig).not.toHaveBeenCalled()
    expect(listen).not.toHaveBeenCalled()
  })

  it('aktiviert eine mit Zugang gestartete Session neu: neues Token in derselben Datei', async () => {
    const { access, tokenOf, open } = await setup()
    const first = valueOf(await open('t1'))
    valueOf(await access.revoke(env, first.id))
    const again = valueOf(await access.activate(env, 't1'))
    expect(again.config).toBe(first.config)
    expect(again.id).not.toBe(first.id)
    expect(tokenOf(again)).not.toBe('')
  })
})

describe('Kontrollierter Textweg ohne verbundene Bindung (Ticket 69, 58, 66)', () => {
  it('bietet ohne Aktivierung, beim Warten und nach Widerruf keine Werkzeuge an, nur den Text', async () => {
    const { access, open, process, tokenOf } = await setup()
    const text = { channel: 'unsupported', operations: [], text: 'available' }
    expect(await access.offer(env, 't1')).toEqual(text)
    const binding = valueOf(await open('t1'))
    expect(await access.offer(env, 't1')).toEqual(text)
    await process(41).redeem(tokenOf(binding))
    expect(await access.offer(env, 't1')).toMatchObject({ channel: 'confirmed', text: 'available' })
    expect((await access.offer(env, 't1')).operations.length).toBeGreaterThan(0)
    // Ein zweites Terminal erbt nichts: für `t2` bleibt der Textweg.
    expect(await access.offer(env, 't2')).toEqual(text)
    valueOf(await access.revoke(env, binding.id))
    expect(await access.offer(env, 't1')).toEqual(text)
  })
})

describe('Verwaiste Freigaben an Terminal-Identitäten (Ticket 69)', () => {
  it('widerruft beim ersten Kontakt mit dem Ordner Freigaben an mcp-Konten ohne Bindung, andere bleiben', async () => {
    const { access, contexts, id, bound } = await setup()
    // Aus einem früheren Lauf der App: eine mcp-Identität ohne Bindung und eine native Freigabe.
    const orphan = recipientOf({ sessionId: 't9', providerId: 'mcp:claude', accountId: 'mcp:alt' })
    const native = recipientOf({ sessionId: 'n1', providerId: 'codex', accountId: 'konto-a' })
    const old = valueOf(await contexts.grant(env, id, { scope: 'session', use: 'target', recipient: orphan }))
    const kept = valueOf(await contexts.grant(env, id, { scope: 'session', use: 'source', recipient: native }))
    await access.list(env)
    const grants = valueOf(await contexts.access(env, id)).grants
    expect(grants.find((grant) => grant.id === old.id)?.revoked).toEqual(expect.any(Number))
    expect(grants.find((grant) => grant.id === kept.id)?.revoked).toBeUndefined()
    // Die Freigabe einer lebenden Bindung bleibt; aufgeräumt wird nur einmal je Ordner und Lauf.
    await bound('t1')
    await access.list(env)
    const live = valueOf(await contexts.access(env, id)).grants.filter((grant) => grant.account.startsWith('mcp:'))
    expect(live.filter((grant) => grant.revoked === undefined)).toHaveLength(1)
  })
})
