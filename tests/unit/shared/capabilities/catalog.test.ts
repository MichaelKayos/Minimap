/**
 * Der Katalog der Fähigkeiten (erweiterungen/26, Kriterium 1): je Name eine Erklärung mit Seite, Regel und
 * Schnittstelle; Schemas für alles, was eine Prozessgrenze kreuzt; jede Methode antwortet mit einem Ergebnis.
 */
import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import {
  capabilities,
  capabilityRules,
  type HostCapabilityName,
  type ImplOf,
  type UserOfferable
} from '@src/shared/capabilities'
import { method, type CapabilitySpec } from '@src/shared/capabilities/define'
import { CAPABILITY_NAMES, CAPABILITY_SIDES, OFFERED_BY, userMayOffer } from '@src/shared/capabilities/names'

const specs = Object.values(capabilities) as readonly CapabilitySpec[]

describe('Katalog der Fähigkeiten (erweiterungen/26)', () => {
  it('nennt genau die Namen aus CAPABILITY_NAMES, je unter seinem Namen', () => {
    expect(Object.keys(capabilities).sort()).toEqual([...CAPABILITY_NAMES].sort())
    for (const [name, spec] of Object.entries(capabilities)) expect(spec.name).toBe(name)
  })

  it('je Eintrag Seite und Regel', () => {
    expect(capabilities['message-delivery']).toMatchObject({ rule: 'one', main: expect.any(Object) })
    expect(capabilities['agent-directory']).toMatchObject({ rule: 'one', renderer: expect.any(Object) })
    expect(capabilities['worktree-view']).toMatchObject({ rule: 'one', renderer: { components: ['top', 'below'] } })
    for (const spec of specs) expect(spec.main ?? spec.renderer).toBeDefined()
    expect(capabilityRules).toEqual({
      'message-delivery': 'one',
      'pull-request-source': 'one',
      'agent-directory': 'one',
      'worktree-view': 'one',
      'review-threads': 'one',
      'trust-exemption': 'one',
      'session-tools': 'many',
      'visual-check': 'one',
      'design-studio.tabs': 'many',
      'pull-request-view': 'one',
      'pull-request-sessions': 'one',
      'pull-request-handover': 'one',
      'inbox-chats': 'one',
      'agent-profiles': 'one'
    })
  })

  it('visual-check: Renderer, ein Anbieter, auch von Nutzern; die Prüfspalte fragt nur sie (erweiterungen/36)', () => {
    expect(capabilities['visual-check']).toMatchObject({ rule: 'one', renderer: expect.any(Object) })
    expect(Object.keys(capabilities['visual-check'].renderer.methods)).toEqual([
      'approval',
      'current',
      'resolve',
      'activate'
    ])
    expect(CAPABILITY_SIDES['visual-check']).toEqual(['renderer'])
    expect(OFFERED_BY['visual-check']).toBe('any')
    expect(userMayOffer('visual-check')).toBe(true)
  })

  it('design-studio.tabs: Renderer, viele Anbieter im Namensraum des Studios, auch von Nutzern (erweiterungen/36)', () => {
    expect(capabilities['design-studio.tabs']).toMatchObject({ rule: 'many', renderer: expect.any(Object) })
    expect(Object.keys(capabilities['design-studio.tabs'].renderer.methods)).toEqual(['tabs', 'open', 'close'])
    expect(CAPABILITY_SIDES['design-studio.tabs']).toEqual(['renderer'])
    expect(OFFERED_BY['design-studio.tabs']).toBe('any')
    expect(userMayOffer('design-studio.tabs')).toBe(true)
  })

  it('pull-request-view: nur Kern, ein Anbieter, asynchron, und nichts davon schreibt (remote-control/12)', () => {
    const spec = capabilities['pull-request-view'] as CapabilitySpec
    expect(spec).toMatchObject({ rule: 'one', main: expect.any(Object) })
    expect(OFFERED_BY['pull-request-view']).toBe('core')
    expect(Object.keys(spec.main!.methods)).toEqual(['list', 'refresh', 'read'])
    for (const { sync, writes } of Object.values(spec.main!.methods)) expect([sync, writes]).toEqual([false, undefined])
  })

  it('pull-request-sessions: nur Kern, ein Anbieter, asynchron (remote-control/13)', () => {
    const spec = capabilities['pull-request-sessions'] as CapabilitySpec
    expect(spec).toMatchObject({ rule: 'one', main: expect.any(Object) })
    expect(OFFERED_BY['pull-request-sessions']).toBe('core')
    expect(Object.values(spec.main!.methods).map(({ sync }) => sync)).toEqual([false, false, false])
  })

  it('pull-request-handover: nur Kern, ein Anbieter, asynchron (remote-control/23)', () => {
    expect(capabilities['pull-request-handover']).toMatchObject({ rule: 'one', main: expect.any(Object) })
    expect(OFFERED_BY['pull-request-handover']).toBe('core')
    expect(capabilities['pull-request-handover'].main.methods.hand.sync).toBe(false)
  })

  it.each(['inbox-chats', 'agent-profiles'] as const)(
    '%s: nur Kern, ein Anbieter, asynchron (remote-control/80, 81)',
    (name) => {
      const spec = capabilities[name] as CapabilitySpec
      expect(spec).toMatchObject({ rule: 'one', main: expect.any(Object) })
      expect(OFFERED_BY[name]).toBe('core')
      expect(Object.values(spec.main!.methods).every(({ sync }) => !sync)).toBe(true)
    }
  )

  it('jede Methode hat Valibot-Schemas für Ein- und Ausgabe', () => {
    const methods = specs.flatMap((spec) => [
      ...Object.values(spec.main?.methods ?? {}),
      ...Object.values(spec.renderer?.methods ?? {})
    ])
    expect(methods.length).toBeGreaterThan(0)
    for (const method of methods) {
      expect(method.input).toHaveProperty('~standard')
      expect(method.output).toHaveProperty('~standard')
    }
  })

  it('jede Fähigkeit mit synchroner Haupt-Methode ist core; nur message-delivery ist als Haupt-Fähigkeit offen (erweiterungen/35)', () => {
    for (const spec of specs) {
      const sync = Object.values(spec.main?.methods ?? {}).some((method) => method.sync)
      if (sync) expect(OFFERED_BY[spec.name]).toBe('core')
    }
    const open = specs.filter((spec) => spec.main && OFFERED_BY[spec.name] === 'any').map((spec) => spec.name)
    expect(open).toEqual(['message-delivery'])
    expect(userMayOffer('agent-directory')).toBe(true)
    expect(userMayOffer('worktree-view')).toBe(true)
    expect(userMayOffer('message-delivery')).toBe(true)
    expect(userMayOffer('review-threads')).toBe(false)
    expect(userMayOffer('gibt-es-nicht')).toBe(false)
  })

  it('trust-exemption: nur Kern für immer, ein Anbieter, synchron (erweiterungen/32, Entscheidung 4)', () => {
    expect(OFFERED_BY['trust-exemption']).toBe('core')
    expect(userMayOffer('trust-exemption')).toBe(false)
    expect(capabilities['trust-exemption']).toMatchObject({ rule: 'one', main: expect.any(Object) })
    expect(CAPABILITY_SIDES['trust-exemption']).toEqual(['main'])
    const { covers, folder } = capabilities['trust-exemption'].main.methods
    expect([covers.sync, folder.sync]).toEqual([true, true])
  })

  it('session-tools: nur Kern (vorerst), viele Anbieter, alle Methoden asynchron (erweiterungen/32, Entscheidung 7)', () => {
    expect(OFFERED_BY['session-tools']).toBe('core')
    expect(userMayOffer('session-tools')).toBe(false)
    expect(capabilities['session-tools']).toMatchObject({ rule: 'many', main: expect.any(Object) })
    expect(CAPABILITY_SIDES['session-tools']).toEqual(['main'])
    const methods = capabilities['session-tools'].main.methods
    expect(Object.keys(methods)).toEqual(['start', 'bind', 'cancel', 'wake'])
    expect(Object.values(methods).map((one) => one.sync)).toEqual([false, false, false, false])
  })

  it('nur diese Methoden schreiben, jede mit ihrem Grund für „vielleicht“ (erweiterungen/35)', () => {
    const writing = specs.flatMap((spec) =>
      [...Object.entries(spec.main?.methods ?? {}), ...Object.entries(spec.renderer?.methods ?? {})]
        .filter(([, method]) => method.writes)
        .map(([name, method]) => [`${spec.name}.${name}`, method.writes?.maybe])
    )
    expect(Object.fromEntries(writing)).toEqual({
      'message-delivery.deliver': 'uncertain',
      'pull-request-sessions.link': 'uncertain',
      'pull-request-handover.hand': 'uncertain',
      'inbox-chats.act': 'uncertain',
      'agent-profiles.save': 'uncertain',
      'agent-profiles.approve': 'uncertain',
      'pull-request-source.interact': 'maybe-written',
      'pull-request-source.publish': 'maybe-written',
      'pull-request-source.merge': 'maybe-written'
    })
  })

  it('CAPABILITY_SIDES nennt je Fähigkeit genau die Seiten des Katalogs', () => {
    for (const spec of specs) {
      const sides = (['main', 'renderer'] as const).filter((side) => spec[side] !== undefined)
      expect(CAPABILITY_SIDES[spec.name]).toEqual(sides)
    }
  })

  it('Typsperre: eine synchrone Haupt-Methode lässt OFFERED_BY nicht any werden', () => {
    const _syncMain = {
      name: 'message-delivery',
      rule: 'one',
      main: { methods: { deliver: method({ input: v.undefined(), output: v.string(), reasons: [], sync: true }) } }
    } as const
    type Probe = Omit<typeof capabilities, 'message-delivery'> & { readonly 'message-delivery': typeof _syncMain }
    // @ts-expect-error synchron im Haupt und für Nutzer offen übersetzt nicht
    const open: UserOfferable<Probe> = OFFERED_BY
    const closed: UserOfferable<Probe> = { ...OFFERED_BY, 'message-delivery': 'core' }
    const today: UserOfferable = OFFERED_BY
    const host: HostCapabilityName[] = ['message-delivery']
    // @ts-expect-error review-threads geht nicht über den Erweiterungs-Host
    const core: HostCapabilityName = 'review-threads'
    expect([open, closed, today, host, core]).toHaveLength(5)
  })

  it('Typen: jede Methode antwortet mit einem Ergebnis aus { value } oder einem Grund der Menge', () => {
    const delivery: ImplOf<'message-delivery', 'main'> = {
      deliver: async () => ({ value: { threadId: 't' } })
    }
    // @ts-expect-error eine Methode ohne Ergebnis übersetzt nicht
    const bare: ImplOf<'message-delivery', 'main'> = { deliver: async () => 'ok' }
    // @ts-expect-error ein Grund außerhalb der Menge übersetzt nicht
    const foreign: ImplOf<'message-delivery', 'main'> = { deliver: async () => ({ reason: 'kaputt' }) }
    const directory: ImplOf<'agent-directory', 'renderer'> = {
      profiles: () => ({ value: [] }),
      defaults: () => ({ reason: 'unavailable' })
    }
    // @ts-expect-error ein nacktes Array statt eines Ergebnisses übersetzt nicht
    const naked: ImplOf<'agent-directory', 'renderer'> = { profiles: () => [], defaults: () => ({ value: [] }) }
    // Komponenten sind Daten des Rahmens, keine Funktionen.
    const view: ImplOf<'worktree-view', 'renderer'> = { top: {}, below: {} }
    expect([delivery, bare, foreign, directory, naked, view]).toHaveLength(6)
  })

  it('review-threads (erweiterungen/27): Haupt und Fenster, ein Anbieter, nur Kern, Haupt ganz asynchron', () => {
    const spec = capabilities['review-threads'] as CapabilitySpec
    expect(spec).toMatchObject({ rule: 'one', renderer: { components: ['deliveries'] } })
    expect(Object.keys(spec.main?.methods ?? {}).sort()).toEqual(['links', 'messages', 'root'])
    for (const method of Object.values(spec.main?.methods ?? {})) expect(method.sync).toBe(false)
    const sync = Object.entries(spec.renderer?.methods ?? {}).filter(([, method]) => method.sync)
    expect(sync.map(([name]) => name).sort()).toEqual(['chat', 'name', 'recipients', 'state'])
    expect(OFFERED_BY['review-threads']).toBe('core')
    expect(userMayOffer('review-threads')).toBe(false)
  })
})
