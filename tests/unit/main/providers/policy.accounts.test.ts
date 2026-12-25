/** Konten je Projekt in der Ordnerregel (mehrere-konten/18, D19, D20, D21). */
import { describe, expect, it } from 'vitest'
import { jsonProviderProfile } from '@src/main/adapters/app-data/provider-profile'
import { createProviderPolicy } from '@src/main/providers'

const work = 'claude:arbeit'
const customer = 'claude:kunde'
function policyOf(settings: Record<string, unknown>, rules: Record<string, unknown> = {}) {
  const profile = jsonProviderProfile(
    {
      read: (name: string) => ({ ok: true, value: name.includes('policy') ? rules : settings }),
      update: () => ({ ok: true })
    } as never,
    'posix'
  )
  return createProviderPolicy(profile.rules, 'posix', 'claude', undefined, undefined, undefined, profile.accountChoice)
}
const on = (policy: ReturnType<typeof policyOf>, root: string, id: string, cwd?: string) =>
  policy.accountStop(root, id, cwd) === undefined
const chat = (instanceId: string) => ({ instanceId, kind: 'native' }) as const

describe('Auswahl der Konten eines Projekts', () => {
  const policy = policyOf({ 'accounts:/kunde': ['claude', customer] })

  it('lässt ohne Auswahl jedes Konto zu, mit Auswahl nur die gewählten, auch kein später eingetragenes', () => {
    expect(['claude', work, customer, 'codex'].map((id) => on(policy, '/alles', id))).toEqual([true, true, true, true])
    expect(['claude', work, customer, 'codex', 'claude:neu'].map((id) => on(policy, '/kunde', id))).toEqual([
      true,
      false,
      true,
      false,
      false
    ])
  })
  it('gilt in Unterordnern und in einem Worktree neben dem Projekt, nicht im Nachbarordner', () => {
    expect(on(policy, '/kunde/web', work)).toBe(false)
    expect(on(policy, '/kunde', work, '/kunde.worktrees/x')).toBe(false)
    expect(on(policy, '/kunde.worktrees/x', work)).toBe(false)
    expect(on(policy, '/kunde.worktrees/x', customer)).toBe(true)
    expect(on(policy, '/kunde-2', work)).toBe(true)
  })
  it('sperrt Chat und Turn des ausgeschalteten Kontos und nennt beim Angebot den Grund', async () => {
    expect(policy.allows('/kunde', chat(work))).toBe(false)
    expect(policy.allows('/kunde', chat(customer))).toBe(true)
    expect(policy.allows('/kunde', { instanceId: work, kind: 'turn', autonomous: true })).toBe(false)
    const offer = await policy.offer('/kunde', { instanceId: work, kind: 'native' } as never, async () => {
      throw new Error('fragt den Anbieter nicht')
    })
    expect(offer).toEqual({ reason: 'account-off' })
  })
  it('nennt im Terminal mit `claude` den Anbieter: Ist nur das erste Konto aus, bleiben die übrigen nutzbar', () => {
    const only = policyOf({ 'accounts:/kunde': [customer] })
    expect(only.terminal('/kunde')).toBe(true)
    expect(on(only, '/kunde', 'claude')).toBe(false)
  })
  it('hängt eine laufende Session eines ausgeschalteten Kontos weiter an', () => {
    expect(policy.attach('/kunde', '/kunde', undefined, 'codex')).toBe(true)
    expect(policy.terminal('/kunde', '/kunde', undefined, 'codex')).toBe(false)
  })
  it.each([{}, 'claude', [7]])('lässt mit der unlesbaren Auswahl %j kein Konto zu', (value) => {
    const broken = policyOf({ 'accounts:/kunde': value })
    expect(on(broken, '/kunde', 'claude')).toBe(false)
    expect(on(broken, '/kunde', 'gemini')).toBe(true)
    expect(on(broken, '/alles', 'claude')).toBe(true)
  })
  it('lässt kein Konto zu, wenn die Einstellungen nicht lesbar sind', () => {
    const profile = jsonProviderProfile(
      { read: () => ({ ok: false, reason: 'io' }), update: () => ({ ok: true }) } as never,
      'posix'
    )
    expect(profile.accountChoice(['/alles'])).toEqual([])
    const closed = createProviderPolicy(
      () => [],
      'posix',
      'claude',
      undefined,
      undefined,
      undefined,
      () => []
    )
    expect(on(closed, '/alles', 'claude')).toBe(false)
  })
})

it('eine Ordnerregel mit `claude` gilt für jedes Konto von Claude, nicht für Codex (D21)', () => {
  const policy = policyOf({}, { '/a': { trusted: true, instances: ['claude'] } })
  expect(policy.allows('/a', chat('claude'))).toBe(true)
  expect(policy.allows('/a', chat(work))).toBe(true)
  expect(policy.allows('/a', chat('codex'))).toBe(false)
  const one = policyOf({}, { '/a': { trusted: true, instances: [work] } })
  expect(one.allows('/a', chat(work))).toBe(true)
  expect(one.allows('/a', chat('claude'))).toBe(false)
})
