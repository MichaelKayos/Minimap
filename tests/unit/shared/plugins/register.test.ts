/**
 * Das Register zur Laufzeit (erweiterungen/25): Kern und Nutzer in einer Liste. Ein Name, den schon eine
 * eingetragene trägt, ist ein Ergebnis (`name-conflict`), kein Wurf; nur diese Nutzer-Erweiterung steht.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import { namesOf, registerPlugins } from '@src/shared/plugins/register'
import { settingsOf } from '@src/shared/plugins/registry'
import { switchedOrder } from '@src/shared/plugins/order'
import { ribbonProbe } from '@tests/support/ribbon-probe'
import { probeManifest, userProbe } from '@tests/support/user-probe'
import mitHauptFaehigkeit from '@fixtures/erweiterungen/manifeste/gueltig/mit-haupt-faehigkeit.json'

/** Eine Kern-Probe, deren Einstellung einen Punkt trägt: nur so kann ein Name des Kerns `<id>.<name>` treffen. */
const dotted = definePlugin({
  id: 'kern-probe',
  contract: {},
  messages: { de: {}, en: {} },
  settings: { 'zaehler.grenze': v.optional(v.number(), 3) },
  menuCommands: {},
  pages: {}
})

const zaehler = userProbe(
  probeManifest('zaehler', {
    settings: { grenze: { type: 'number', default: 5, title: 'limit' } },
    messages: { en: { limit: 'Limit' } }
  })
)
const andere = userProbe(
  probeManifest('andere', {
    contributes: { commands: { los: { title: 'go' } }, pages: { start: { title: 'go' } } },
    messages: { en: { go: 'Go' } }
  })
)

describe('registerPlugins (erweiterungen/25)', () => {
  it('trägt Kern und Nutzer in einer Liste ein; der Kern zuerst', () => {
    const register = registerPlugins([dotted], [andere])
    expect(register.plugins).toEqual([dotted, andere])
    expect(register.failed).toEqual(new Map())
  })

  it('ein Name, den schon der Kern trägt: nur diese steht mit name-conflict, die zweite läuft, nichts wirft', () => {
    let register: ReturnType<typeof registerPlugins> | undefined
    expect(() => (register = registerPlugins([dotted], [zaehler, andere]))).not.toThrow()
    expect(register?.failed).toEqual(new Map([['zaehler', 'name-conflict']]))
    expect(register?.plugins.map(({ id }) => id)).toEqual(['kern-probe', 'andere'])
    expect(() => settingsOf(register?.plugins ?? [])).not.toThrow()
  })

  it('eine Nutzer-Erweiterung mit der id einer eingetragenen: name-conflict', () => {
    const twin = userProbe(probeManifest('kern-probe'))
    expect(registerPlugins([dotted], [twin]).failed).toEqual(new Map([['kern-probe', 'name-conflict']]))
    expect(registerPlugins([], [andere, andere]).failed).toEqual(new Map([['andere', 'name-conflict']]))
  })

  it('ein Kanal außerhalb ext.<id>.: invalid-manifest, als Ergebnis', () => {
    const ping = request('fremd.ping', { in: v.string(), out: v.string() })
    const foreign = { ...andere, contract: { fremd: { ping } } }
    const register = registerPlugins([], [foreign, zaehler])
    expect(register.failed).toEqual(new Map([['andere', 'invalid-manifest']]))
    expect(register.plugins).toEqual([zaehler])
  })

  it('eine Nutzer-Erweiterung mit einer Fähigkeit nur des Kerns (review-threads): invalid-manifest (erweiterungen/26, 35)', () => {
    // Das Manifest weist sie schon ab; hier der zweite Schutz im Register, falls ein Beschreiber sie doch trägt.
    const bote = { ...userProbe(probeManifest('bote')), capabilities: ['review-threads'] }
    const register = registerPlugins([dotted], [bote, andere])
    expect(register.failed).toEqual(new Map([['bote', 'invalid-manifest']]))
    expect(register.plugins.map(({ id }) => id)).toEqual(['kern-probe', 'andere'])
  })

  it.each(['trust-exemption', 'session-tools'])(
    'eine Nutzer-Erweiterung mit %s: invalid-manifest, auch wenn ein Beschreiber sie trägt (erweiterungen/32)',
    (name) => {
      const bote = { ...userProbe(probeManifest('bote')), capabilities: [name] }
      const register = registerPlugins([dotted], [bote, andere])
      expect(register.failed).toEqual(new Map([['bote', 'invalid-manifest']]))
      expect(register.plugins.map(({ id }) => id)).toEqual(['kern-probe', 'andere'])
    }
  )

  it('eine Nutzer-Erweiterung mit message-delivery steht im Register (erweiterungen/35)', () => {
    const register = registerPlugins([dotted], [userProbe(mitHauptFaehigkeit), andere])
    expect(register.failed).toEqual(new Map())
    expect(register.plugins.map(({ id }) => id)).toEqual(['kern-probe', 'bote', 'andere'])
  })

  it('eine Nutzer-Erweiterung, die eine Kern-Erweiterung nutzt, braucht sie, wenn diese aus ist', () => {
    const nutzt = userProbe(probeManifest('nutzt', { uses: ['kern-probe'] }))
    const { plugins } = registerPlugins([dotted], [nutzt])
    expect(switchedOrder(plugins, ['kern-probe']).states.get('nutzt')).toEqual({
      state: 'needs',
      missing: ['kern-probe']
    })
    expect(switchedOrder(plugins, []).states.get('nutzt')).toEqual({ state: 'ready' })
  })
})

describe('namesOf (erweiterungen/25)', () => {
  it('je Art mit dem Namen im Register', () => {
    expect([...namesOf(dotted)]).toEqual(['setting:zaehler.grenze'])
    expect([...namesOf(zaehler)]).toEqual(['setting:zaehler.grenze'])
    expect([...namesOf(andere)]).toEqual(['command:andere.los', 'page:andere.start'])
  })

  it('Ribbon-Bereiche mit „Gehe zu“ als Befehl, Inhaltsarten, Vertrag', () => {
    expect([...namesOf(ribbonProbe)]).toEqual(['page:probe-page', 'ribbon-area:probe', 'command:go-probe'])
    const ping = request('ext.andere.ping', { in: v.string(), out: v.string() })
    const full = { ...andere, contract: { andere: { ping } }, paneKinds: { zaehlung: { files: ['.count' as const] } } }
    expect([...namesOf(full)]).toEqual([
      'contract:andere',
      'command:andere.los',
      'page:andere.start',
      'pane-kind:andere.zaehlung'
    ])
  })
})
