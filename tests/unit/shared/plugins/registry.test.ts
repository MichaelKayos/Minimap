import * as v from 'valibot'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { contract } from '@src/shared/contract'
import { request } from '@src/shared/contract/define'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { definePlugin } from '@src/shared/plugins/define'
import {
  contractOf,
  iconsOf,
  inMenuOrder,
  menuCommandsOf,
  messagesOf,
  overviewPlacesOf,
  pageOptions,
  pagesOf,
  settingsOf,
  stoppedCommands,
  withPlugins,
  type PagesOf
} from '@src/shared/plugins/registry'
import { SETTINGS } from '@src/shared/settings'
import { ribbonProbe } from '@tests/support/ribbon-probe'

// Probe-Erweiterungen: Sie zeigen die Prüfungen unabhängig von der Liste der Kern-Erweiterungen (erweiterungen/03).
const ping = request('probe.ping', { in: v.string(), out: v.string() })
const probe = definePlugin({
  id: 'probe',
  contract: { probe: { ping } },
  messages: { de: { probe: { menu: 'Probe öffnen' } }, en: { probe: { menu: 'Open probe' } } },
  settings: { enabled: v.optional(v.boolean(), true) },
  menuCommands: {
    open: {
      title: (m) => m.probe.menu,
      keys: 'Mod+Shift+0',
      menu: 'diagnostics',
      section: 'probe',
      window: true,
      before: 'diagnostics-start',
      overview: { area: 'general', before: 'app-search' },
      icon: 'list'
    }
  },
  pages: { probe: { filter: true } }
})
const other = definePlugin({
  id: 'other',
  contract: {},
  messages: { de: { other: { title: 'Andere' } }, en: { other: { title: 'Other' } } },
  settings: {},
  menuCommands: {},
  pages: { other: { hidden: true } }
})
const userPing = request('ext.probe.ping', { in: v.string(), out: v.string() })
const userProbe = definePlugin({ ...probe, origin: 'user', contract: { probeUser: { ping: userPing } } })

describe('Ableitungen aus der Liste der Erweiterungen (erweiterungen/03)', () => {
  it('mit leerer Liste leiten sich keine Beiträge ab; die Register tragen Kern und Kern-Erweiterungen', () => {
    expect(contractOf([])).toEqual({})
    expect(messagesOf([], 'de')).toEqual({})
    expect(settingsOf([])).toEqual({})
    expect(menuCommandsOf([])).toEqual({})
    expect(Object.keys(contract)).toEqual(expect.arrayContaining(['git', ...Object.keys(contractOf(corePlugins))]))
    expect(Object.keys(appMenuCommands)).toEqual(
      expect.arrayContaining(['about', ...Object.keys(menuCommandsOf(corePlugins))])
    )
  })

  it('Vertrag, Katalog, Seiten und Symbole kommen aus den Daten jeder Erweiterung', () => {
    expect(contractOf([probe, other])).toEqual({ probe: { ping } })
    expect(messagesOf([probe, other], 'en')).toEqual({ probe: { menu: 'Open probe' }, other: { title: 'Other' } })
    expect(pagesOf([probe, other])).toEqual(['probe', 'other'])
    expect(pageOptions([probe, other], 'other')).toEqual({ hidden: true })
    expect(pageOptions([probe, other], 'archive')).toBeUndefined()
    expect(iconsOf([probe])).toEqual({ open: 'list' })
  })

  it('Ableitungen über die Vereinigung sind distributiv: zwei Erweiterungen mit verschiedenen Schlüsseln', () => {
    const list = [probe, other] as const
    expectTypeOf<PagesOf<typeof list>>().toEqualTypeOf<'probe' | 'other'>()
    expectTypeOf(messagesOf(list, 'de')).toHaveProperty('other')
    expectTypeOf(messagesOf(list, 'de')).toHaveProperty('probe')
    expectTypeOf(settingsOf(list)).toEqualTypeOf<{ enabled: (typeof probe.settings)['enabled'] }>()
  })

  it('Kern-Erweiterungen behalten Kanäle, Befehls-IDs und Schlüssel', () => {
    expect(Object.keys(settingsOf([probe]))).toEqual(['enabled'])
    expect(Object.keys(menuCommandsOf([probe]))).toEqual(['open'])
    expect(Object.keys(overviewPlacesOf([probe]))).toEqual(['open'])
    expect(() => contractOf([probe])).not.toThrow()
  })

  it('Nutzer-Erweiterungen bekommen <id>.<befehl>, <id>.<key> und Kanäle unter ext.<id>.', () => {
    expect(Object.keys(settingsOf([userProbe]))).toEqual(['probe.enabled'])
    expect(Object.keys(menuCommandsOf([userProbe]))).toEqual(['probe.open'])
    expect(Object.keys(overviewPlacesOf([userProbe]))).toEqual(['probe.open'])
    expect(iconsOf([userProbe])).toEqual({ 'probe.open': 'list' })
    expectTypeOf(settingsOf([userProbe] as const)).toHaveProperty('probe.enabled')
    expect(v.getDefaults(v.object(settingsOf([userProbe])))).toEqual({ 'probe.enabled': true })
    expect(() => contractOf([{ ...userProbe, contract: { probe: { ping } } }])).toThrow(
      'plugin-channel:probe:probe.ping'
    )
  })

  it('IDs taugen für die CLI: sonst scheitert der Start', () => {
    expect(() => contractOf([{ ...other, id: 'Andere Probe' }])).toThrow('plugin-id:Andere Probe')
    const spaced = { ...probe, menuCommands: { 'Öffnen bitte': probe.menuCommands.open } }
    expect(() => menuCommandsOf([spaced])).toThrow('plugin-command-id:probe:Öffnen bitte')
  })

  it('ein Name, den zwei Erweiterungen erklären, lässt den Start scheitern', () => {
    expect(() => contractOf([probe, { ...other, contract: { probe: {} } }])).toThrow('plugin-duplicate:contract:probe')
    expect(() => settingsOf([probe, { ...other, settings: probe.settings }])).toThrow(
      'plugin-duplicate:setting:enabled'
    )
    expect(() => pagesOf([probe, { ...other, pages: probe.pages }])).toThrow('plugin-duplicate:page:probe')
    expect(pagesOf([{ ...other, pages: { constructor: {} } }])).toEqual(['constructor'])
    expect(() => menuCommandsOf([probe, { ...other, menuCommands: probe.menuCommands }])).toThrow(
      'plugin-duplicate:command:open'
    )
  })

  it('der Titel eines Befehls liest den eigenen Katalog und bekommt im Register den ganzen', () => {
    const commands = menuCommandsOf<[typeof probe], { probe: { menu: string } }>([probe])
    expect(commands.open.title({ probe: { menu: 'Probe' } })).toBe('Probe')
    definePlugin({
      ...other,
      // @ts-expect-error Der Titel kennt nur den Katalog der eigenen Erweiterung, nicht `Messages` (kein Zyklus, TS2456).
      menuCommands: { open: { title: (m) => m.menu.file.label, menu: 'help', section: 'probe' } }
    })
  })

  it('Kern-Erweiterungen ohne de oder en scheitern an der Typprüfung (Q19)', () => {
    definePlugin({
      ...other,
      // @ts-expect-error `en` fehlt der Text `title`.
      messages: { de: { other: { title: 'Andere' } }, en: { other: {} } }
    })
    // @ts-expect-error `en` fehlt.
    definePlugin({ ...other, messages: { de: { other: { title: 'Andere' } } } })
  })

  it('Kern gegen Erweiterung prüft die Typprüfung: ein Name beider scheitert (Disjoint)', () => {
    const settingTwin = { ...other, settings: { autoSave: v.optional(v.boolean(), true) } } as const
    const areaTwin = { ...other, contract: { git: {} } } as const
    const partTwin = { ...other, messages: { de: { menu: {} }, en: { menu: {} } } } as const
    // @ts-expect-error `autoSave` ist ein Schlüssel des Kerns: plugin-collision:autoSave
    withPlugins(SETTINGS, settingsOf([settingTwin]))
    // @ts-expect-error `git` ist ein Bereich des Kerns: plugin-collision:git
    withPlugins(contract, contractOf([areaTwin]))
    // @ts-expect-error `menu` ist ein Teil des Katalogs des Kerns: plugin-collision:menu
    withPlugins(messagesFor('de'), messagesOf([partTwin], 'de'))
    // Als Nutzer-Erweiterung heißt der Schlüssel `other.autoSave` und trifft nichts.
    expect(Object.keys(withPlugins(SETTINGS, settingsOf([{ ...settingTwin, origin: 'user' }])))).toContain(
      'other.autoSave'
    )
    expect(() => withPlugins({ a: 1 }, { b: 2 })).not.toThrow()
  })
})

describe('Befehle abgeschalteter Erweiterungen (erweiterungen/07, Q11)', () => {
  it('nennt die Befehle des App-Menüs jeder Erweiterung, die nicht läuft, mit dem Namen im Register', () => {
    expect([...stoppedCommands([probe, other], [])]).toEqual([])
    expect([...stoppedCommands([probe, other], ['probe'])]).toEqual(['open'])
    expect([...stoppedCommands([userProbe], ['probe'])]).toEqual(['probe.open'])
  })

  it('dazu „Gehe zu“ jedes ihrer Ribbon-Bereiche (`go-<bereich>`, erweiterungen/08)', () => {
    expect([...stoppedCommands([ribbonProbe], [])]).toEqual([])
    expect([...stoppedCommands([ribbonProbe], ['probe'])]).toEqual(['go-probe'])
  })
})

describe('Folge im Register: `before` (erweiterungen/03)', () => {
  it('ein Befehl einer Erweiterung steht im Menü vor seinem Befehl des Kerns, ohne Angabe am Ende', () => {
    const ids = Object.keys(inMenuOrder(appMenuCommands, menuCommandsOf([probe, other])))
    expect(ids.indexOf('open')).toBe(ids.indexOf('diagnostics-start') - 1)
    const last = definePlugin({
      ...other,
      menuCommands: { last: { title: () => 'Zuletzt', menu: 'help', section: 'p' } }
    })
    expect(Object.keys(inMenuOrder(appMenuCommands, menuCommandsOf([last]))).at(-1)).toBe('last')
  })

  it('eine unbekannte ID lässt den Start scheitern', () => {
    const lost = { ...probe, menuCommands: { open: { ...probe.menuCommands.open, before: 'gibt-es-nicht' } } }
    expect(() => inMenuOrder(appMenuCommands, menuCommandsOf([lost]))).toThrow(
      'plugin-unknown-before:open:gibt-es-nicht'
    )
  })

  it('ein Befehl der Erweiterung, der eine ID des Kerns trägt, scheitert an der Typprüfung', () => {
    const twin = { ...other, menuCommands: { save: { title: () => 'Speichern', menu: 'file', section: 's' } } } as const
    // @ts-expect-error `save` ist ein Befehl des Kerns: plugin-collision:save
    inMenuOrder(appMenuCommands, menuCommandsOf([twin]))
  })
})
