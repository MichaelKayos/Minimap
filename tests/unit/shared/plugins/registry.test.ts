import * as v from 'valibot'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { contract } from '@src/shared/contract'
import { request } from '@src/shared/contract/define'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { corePluginsWithContract } from '@src/shared/plugins/contracts'
import { catalogType, checkedPlugins, definePlugin, pluginMessages } from '@src/shared/plugins/define'
import { coreMessages, messagesOfPlugin } from '@src/shared/plugins/messages'
import {
  contractOf,
  iconsOf,
  inMenuOrder,
  menuCommandsOf,
  messagesOf,
  overviewPlacesOf,
  ownerOf,
  pageOptions,
  pagesOf,
  pageTitleOf,
  paneKindConflicts,
  paneKindFiles,
  paneKindOf,
  settingsOf,
  stoppedCommands,
  uiCommandsOf,
  withPlugins,
  type PagesOf
} from '@src/shared/plugins/registry'
import { SETTINGS } from '@src/shared/settings'
import { ribbonProbe } from '@tests/support/ribbon-probe'
import { probeManifest, userProbe as fromManifest } from '@tests/support/user-probe'

// Probe-Erweiterungen: Sie zeigen die Prüfungen unabhängig von der Liste der Kern-Erweiterungen (erweiterungen/03).
const ping = request('probe.ping', { in: v.string(), out: v.string() })
const probeMessages = pluginMessages({
  de: { probe: { menu: 'Probe öffnen' } },
  en: { probe: { menu: 'Open probe' } }
})
const otherMessages = pluginMessages({ de: { other: { title: 'Andere' } }, en: { other: { title: 'Other' } } })
const catalogues = { probe: probeMessages, other: otherMessages }
const probe = definePlugin({
  id: 'probe',
  contract: { probe: { ping } },
  catalog: catalogType<typeof probeMessages>(),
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
  catalog: catalogType<typeof otherMessages>(),
  settings: {},
  menuCommands: {},
  pages: { other: { hidden: true, title: (m) => m.other.title } }
})
const userPing = request('ext.probe.ping', { in: v.string(), out: v.string() })
// Eine Nutzer-Erweiterung entsteht aus ihrem Manifest (erweiterungen/25). Menü und Symbol kennt ein Manifest noch
// nicht (erweiterungen/28), den Vertrag bringt das Bündel: beides per Spread auf die Probe aus dem Manifest.
const manifestProbe = fromManifest(
  probeManifest('probe', {
    contributes: {
      commands: { open: { title: 'open' } },
      pages: { probe: { title: 'open', filter: true } }
    },
    settings: { enabled: { type: 'boolean', default: true, title: 'enabled' } },
    messages: { en: { open: 'Open probe', enabled: 'Enabled' }, de: { open: 'Probe öffnen' } }
  })
)
const userProbe = { ...manifestProbe, menuCommands: probe.menuCommands, contract: { probeUser: { ping: userPing } } }

describe('Ableitungen aus der Liste der Erweiterungen (erweiterungen/03)', () => {
  it('mit leerer Liste leiten sich keine Beiträge ab; die Register tragen Kern und Kern-Erweiterungen', () => {
    expect(contractOf([])).toEqual({})
    expect(messagesOf({}, 'de')).toEqual({})
    expect(settingsOf([])).toEqual({})
    expect(menuCommandsOf([])).toEqual({})
    expect(Object.keys(contract)).toEqual(
      expect.arrayContaining(['git', ...Object.keys(contractOf(corePluginsWithContract))])
    )
    expect(Object.keys(appMenuCommands)).toEqual(
      expect.arrayContaining(['about', ...Object.keys(menuCommandsOf(corePlugins))])
    )
  })

  it('die Liste mit Vertrag hat dieselben Erweiterungen in derselben Folge, mit denselben Daten', () => {
    expect(corePluginsWithContract.map(({ id }) => id)).toEqual(corePlugins.map(({ id }) => id))
    corePluginsWithContract.forEach((plugin, index) => {
      // Operationen der Agenten-API darf erst `<id>/contract.ts` anhängen, wie den Vertrag (agenten-zugriff/26).
      const added = corePlugins[index]?.operations ? {} : { operations: undefined }
      expect({ ...plugin, contract: undefined, ...added }).toEqual({ ...corePlugins[index], contract: undefined })
    })
    // Nur die reinen Ansichts-Erweiterungen nutzen ausschließlich vorhandene Kanäle.
    expect(
      corePluginsWithContract.filter((plugin) => Object.keys(plugin.contract).length === 0).map((plugin) => plugin.id)
    ).toEqual(['git-control-center', 'diagrams', 'github-control-center'])
    // Die Daten ohne Vertrag lädt die Oberfläche vor dem ersten Bild; die Schemas bleiben draußen.
    for (const plugin of corePlugins) expect(plugin.contract).toBeUndefined()
  })

  it('die Texte stehen je Erweiterung in `coreMessages`, in derselben Folge, nicht in den Daten (performance/10)', () => {
    expect(Object.keys(coreMessages)).toEqual(corePlugins.map(({ id }) => id))
    for (const plugin of corePlugins) expect(plugin.messages).toBeUndefined()
    expect(messagesOfPlugin(corePlugins[0])).toBe(coreMessages.git)
    expect(messagesOfPlugin(manifestProbe)).toBe(manifestProbe.messages)
    expect(messagesOfPlugin(probe)).toEqual({ de: {}, en: {} })
  })

  it('ein Textname zweier Erweiterungen scheitert beim Start', () => {
    expect(() => messagesOf({ probe: probeMessages, twin: probeMessages }, 'de')).toThrow(
      'plugin-duplicate:messages:probe'
    )
  })

  it('Vertrag, Katalog, Seiten und Symbole kommen aus den Daten jeder Erweiterung', () => {
    expect(contractOf([probe, other])).toEqual({ probe: { ping } })
    expect(messagesOf(catalogues, 'en')).toEqual({ probe: { menu: 'Open probe' }, other: { title: 'Other' } })
    expect(pagesOf([probe, other])).toEqual(['probe', 'other'])
    expect(pageOptions([probe, other], 'other')).toMatchObject({ hidden: true })
    expect(pageOptions([probe, other], 'archive')).toBeUndefined()
    // Der Name einer Seite liest den ganzen Katalog; ohne `title` oder ohne Eigner keiner (app-rahmen/92).
    expect(pageTitleOf([probe, other], 'other', messagesOf(catalogues, 'en'))).toBe('Other')
    expect(pageTitleOf([probe, other], 'probe', messagesOf(catalogues, 'en'))).toBeUndefined()
    expect(pageTitleOf([probe, other], 'archive', {})).toBeUndefined()
    expect(iconsOf([probe])).toEqual({ open: 'list' })
  })

  it('jede Seite einer Kern-Erweiterung hat einen Namen in beiden Sprachen (app-rahmen/92: ihr Tab heißt nicht „Seite“)', () => {
    for (const language of ['de', 'en'] as const)
      for (const kind of pagesOf(corePlugins))
        expect(pageTitleOf(corePlugins, kind, messagesFor(language)), kind).toMatch(/\S/)
  })

  it('Ableitungen über die Vereinigung sind distributiv: zwei Erweiterungen mit verschiedenen Schlüsseln', () => {
    const list = [probe, other] as const
    expectTypeOf<PagesOf<typeof list>>().toEqualTypeOf<'probe' | 'other'>()
    expectTypeOf(messagesOf(catalogues, 'de')).toHaveProperty('other')
    expectTypeOf(messagesOf(catalogues, 'de')).toHaveProperty('probe')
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
    expect(() => checkedPlugins([{ ...userProbe, contract: { probe: { ping } } }])).toThrow(
      'plugin-channel:probe:probe.ping'
    )
  })

  it('Befehle und Seiten aus dem Manifest heißen <id>.<name>; ownerOf führt den Namen zurück (erweiterungen/25)', () => {
    expect(Object.keys(uiCommandsOf([manifestProbe]))).toEqual(['probe.open'])
    expect(uiCommandsOf([manifestProbe])['probe.open']?.title(manifestProbe.messages.de)).toBe('Probe öffnen')
    expect(pagesOf([manifestProbe, other])).toEqual(['probe.probe', 'other'])
    expect(pageOptions([manifestProbe], 'probe.probe')).toEqual({ filter: true })
    expect(pageOptions([manifestProbe], 'probe')).toBeUndefined()
    expect(ownerOf([other, manifestProbe], 'pages', 'probe.probe')).toEqual({ plugin: manifestProbe, own: 'probe' })
    expect(ownerOf([manifestProbe], 'uiCommands', 'probe.open')).toEqual({ plugin: manifestProbe, own: 'open' })
    expect(ownerOf([other], 'pages', 'other')).toEqual({ plugin: other, own: 'other' })
    expect(ownerOf([manifestProbe], 'pages', 'probe')).toBeUndefined()
  })

  it('IDs taugen für die CLI: sonst scheitert der Eintrag in das Register', () => {
    expect(() => checkedPlugins([{ ...other, id: 'Andere Probe' }])).toThrow('plugin-id:Andere Probe')
    const spaced = { ...probe, menuCommands: { 'Öffnen bitte': probe.menuCommands.open } }
    expect(() => checkedPlugins([spaced])).toThrow('plugin-command-id:probe:Öffnen bitte')
  })

  it('was ein Befehl öffnet, muss es geben: eine eigene Seite (erweiterungen/19)', () => {
    const opens = (target: string | { readonly settings: true }) => ({
      ...probe,
      menuCommands: { open: { ...probe.menuCommands.open, opens: target } }
    })
    expect(() => checkedPlugins([opens('fehlt')])).toThrow('plugin-opens:probe:open')
    // Die eigene Zeile in den Einstellungen gibt es immer (erweiterungen/29, 32).
    expect(() => checkedPlugins([opens({ settings: true })])).not.toThrow()
    expect(() => checkedPlugins([opens('probe')])).not.toThrow()
  })

  it('die Ableitungen setzen eine geprüfte Liste voraus und prüfen nicht erneut', () => {
    expect(() => contractOf([{ ...other, id: 'Andere Probe' }])).not.toThrow()
    expect(checkedPlugins(corePlugins)).toBe(corePlugins)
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
    const partTwin = { other: pluginMessages({ de: { menu: {} }, en: { menu: {} } }) }
    // @ts-expect-error `autoSave` ist ein Schlüssel des Kerns: plugin-collision:autoSave
    withPlugins(SETTINGS, settingsOf([settingTwin]))
    // @ts-expect-error `git` ist ein Bereich des Kerns: plugin-collision:git
    withPlugins(contract, contractOf([areaTwin]))
    // @ts-expect-error `menu` ist ein Teil des Katalogs des Kerns: plugin-collision:menu
    withPlugins(messagesFor('de'), messagesOf(partTwin, 'de'))
    // Als Nutzer-Erweiterung (aus ihrem Manifest) heißt der Schlüssel `other.autoSave` und trifft nichts.
    const userTwin = fromManifest(
      probeManifest('other', {
        settings: { autoSave: { type: 'boolean', default: true, title: 'autoSave' } },
        messages: { en: { autoSave: 'Save automatically' } }
      })
    )
    expect(Object.keys(withPlugins(SETTINGS, settingsOf([userTwin])))).toContain('other.autoSave')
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

describe('Endungen der Inhaltsarten (erweiterungen/24)', () => {
  const counting = (id: string) =>
    fromManifest(probeManifest(id, { contributes: { paneKinds: { zaehlung: { files: ['.count'] } } } }))

  it('paneKindFiles nennt die Endungen des Kerns, auch .canvas', () => {
    expect(paneKindFiles(corePlugins)).toContain('.canvas')
  })

  it('bei zwei Nutzer-Erweiterungen mit .count nennt die spätere den Konflikt, die frühere nichts', () => {
    const [first, second] = [counting('erste'), counting('zweite')]
    expect([...paneKindConflicts([...corePlugins, first, second])]).toEqual([['zweite', ['.count']]])
    expect(paneKindOf([first, second], 'stand.count')?.plugin).toBe('erste')
  })

  it('läuft die frühere nicht, gibt es keinen Konflikt, und die spätere zeigt die Datei', () => {
    const second = counting('zweite')
    expect(paneKindConflicts([second]).size).toBe(0)
    expect(paneKindOf([second], 'stand.count')).toEqual({ plugin: 'zweite', kind: 'zweite.zaehlung' })
  })
})
