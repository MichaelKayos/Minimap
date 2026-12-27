import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { appProviders, backgroundProvider, registeredChat } from '@src/main/app/provider-registry'
import { offerRequest } from '@src/shared/sessions/provider-offer'
import type { ClaudeStatus } from '@src/shared/claude-check'
import { parts } from './compose-fakes'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'

const terminal = parse(offerRequest, { kind: 'terminal', instanceId: 'claude' })
const chat = parse(offerRequest, { kind: 'native', instanceId: 'fake' })

function app(status: ClaudeStatus) {
  const host = parts()
  const native = host.native.codex()
  const capabilities = vi.spyOn(native, 'capabilities')
  const check = vi.fn(() => status)
  const { agentProvider } = host.logged()
  const registry = appProviders(agentProvider, native, check)
  return { registry, check, capabilities, agentProvider, native }
}

describe('Anbieter je App', () => {
  it('erlaubt die Übergabe an ein registriertes Terminal ohne Chatmodul nur bei gültiger Richtlinie', () => {
    const { registry, native } = app({ state: 'ok' })
    const policy = vi.fn(() => true)
    const bound = registeredChat(registry, native.id, policy)
    const target = { ...terminal, kind: 'terminal' as const, handoff: true }
    expect(bound.allows('/repo', target, '/worktree')).toBe(true)
    expect(policy).toHaveBeenCalledWith('/repo', target, '/worktree')
    expect(bound.allows('/repo', { ...target, instanceId: native.id })).toBe(false)
    expect(bound.allows('/repo', { ...target, kind: 'native' })).toBe(false)
    expect(bound.allows('/repo', { ...target, handoff: false })).toBe(false)
    policy.mockReturnValue(false)
    expect(bound.allows('/repo', target)).toBe(false)
  })
  it('bindet Terminal und Chat an dieselbe Instanz und prüft je Chat die aktive Richtlinie', () => {
    const host = parts()
    const primary = host.native.codex()
    const { agentProvider } = host.logged()
    const additional = fakeNativeProvider('complete', agentProvider.id)
    const active = vi.fn(() => true)
    const registry = appProviders(agentProvider, primary, () => ({ state: 'ok' }), active, undefined, additional)
    const policy = vi.fn(() => true)
    const chats = registeredChat(registry, primary.id, policy)
    const use = { instanceId: additional.id, kind: 'native' as const }
    expect(registry.targets()).toEqual([terminal, use, chat])
    expect(chats.provider).toBe(primary)
    expect(chats.others).toEqual([additional])
    expect(chats.allows('/repo', use, '/repo/src')).toBe(true)
    expect(policy).toHaveBeenCalledWith('/repo', use, '/repo/src')
    active.mockImplementation(() => false)
    expect(chats.allows('/repo', use)).toBe(false)
    expect(registry.resolve(additional.id, 'existing')?.native).toBe(additional)
  })
  it('gibt Codex seine Agenten-Turns unter derselben Instanz wie dem Chat, nur solange er aktiv ist (agent-inbox/17)', () => {
    const host = parts()
    const native = fakeNativeProvider('complete', 'codex')
    const codex = { authStatus: async () => 'signed-in' as const, turns: { startTurn: vi.fn() } }
    let active = true
    const { agentProvider } = host.logged()
    const status = () => ({ state: 'ok' }) as const
    const registry = appProviders(agentProvider, native, status, () => active, undefined, undefined, undefined, codex)
    expect(registry.agent('codex')).toEqual({ id: 'codex', ...codex })
    expect(registry.resolve('codex')?.native).toBe(native)
    active = false
    expect(registry.agent('codex')).toBeUndefined()
  })
  it('bindet Metadaten, Prüfungen und Inbox an dieselbe registrierte Hintergrundinstanz', async () => {
    const host = parts()
    const { agentProvider } = host.logged()
    let active = true
    const registry = appProviders(
      agentProvider,
      host.native.codex(),
      () => ({ state: 'ok' }),
      () => active
    )
    const registered = backgroundProvider(registry, agentProvider.id)
    expect(registered.sessions).toBe(agentProvider.sessions)
    expect(registered.turns).toBe(agentProvider.turns)
    const auth = vi.spyOn(agentProvider, 'authStatus')
    await registered.authStatus()
    expect(auth).toHaveBeenCalledOnce()
    expect(registry.resolve('fehlend')).toBeUndefined()
    active = false
    expect(registry.resolve(agentProvider.id)).toBeUndefined()
    expect(registry.targets()).toEqual([])
    expect(registry.targets('all')).toEqual([terminal, chat])
    expect(await registry.offer(terminal)).toEqual({ reason: 'unknown-target' })
    expect(backgroundProvider(registry, agentProvider.id).sessions).toBe(agentProvider.sessions)
    expect(() => backgroundProvider(registry, 'fake')).toThrow('Hintergrund')
  })
  it('bezieht den Chat aus dem Register und behält bei Deaktivierung die Kontrolle über laufende Arbeit', async () => {
    const host = parts()
    const native = host.native.codex()
    const access = vi.spyOn(native, 'connection')
    let active = true
    const registry = appProviders(
      host.logged().agentProvider,
      native,
      () => ({ state: 'checking' }),
      () => active
    )
    const chat = registeredChat(registry, native.id, () => true)
    const use = { instanceId: native.id, kind: 'native' as const }
    expect(chat.provider).toBe(native)
    expect(chat.allows('/repo', use)).toBe(true)
    expect(chat.allows('/repo', { ...use, instanceId: 'fremd' })).toBe(false)
    active = false
    expect(chat.allows('/repo', use)).toBe(false)
    expect(registeredChat(registry, native.id, () => true).provider).toBe(native)
    expect(() => registeredChat(registry, 'claude', () => true)).toThrow('Chat')
    expect(access).not.toHaveBeenCalled()
  })
  it('zieht ein Angebot nach Deaktivierung während der Probe zurück', async () => {
    const host = parts()
    let enabled = true
    const registry = appProviders(
      host.logged().agentProvider,
      host.native.codex(),
      () => ({ state: 'ok' }),
      () => enabled
    )
    const result = registry.offer(terminal)
    enabled = false
    expect(await result).toEqual({ reason: 'unknown-target' })
  })
  it('benutzt den eigenen Prüfstand und fragt native Optionen erst auf Anforderung ab', async () => {
    const a = app({ state: 'checking' }),
      b = app({ state: 'ok' })
    expect(a.registry.targets()).toEqual([terminal, chat])
    expect(a.check).not.toHaveBeenCalled()
    expect(a.capabilities).not.toHaveBeenCalled()
    a.capabilities.mockResolvedValue({ reason: 'signed-out' })
    expect(await a.registry.offer(chat)).toEqual({ reason: 'signed-out' })
    expect(b.capabilities).not.toHaveBeenCalled()
    expect(await a.registry.offer(terminal)).toEqual({ reason: 'checking' })
    expect(await b.registry.offer(terminal)).toMatchObject({ value: { target: terminal, actions: ['start'] } })
    expect(
      await b.registry.offer(parse(offerRequest, { ...terminal, options: { model: 'opus', effort: 'low' } }))
    ).toMatchObject({ value: { state: 'ready' } })
    expect(await b.registry.offer(parse(offerRequest, { ...terminal, options: { effort: 'low' } }))).toEqual({
      reason: 'invalid-options'
    })
  })
  it('weist kollidierende feste Instanzen ab und gibt interne Installationsbefehle nie zurück', async () => {
    const a = app({
      state: 'failed',
      missing: 'Fehler',
      fix: { kind: 'install', command: 'intern' },
      details: 'intern'
    })
    expect(await a.registry.offer(terminal)).toEqual({ reason: 'unavailable' })
    expect(() => appProviders({ ...a.agentProvider, id: a.native.id }, a.native, a.check)).toThrow('Anbieterinstanz')
  })
})
