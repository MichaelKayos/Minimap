/**
 * Die neun Einstellungen mit Rechten ziehen um (app-rahmen/133), an Profilen auf der Platte: Kein Wert geht verloren, nichts
 * wird weiter, und Unlesbares gilt streng.
 */
import { copyFileSync, readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { coreSettings } from '@src/shared/setting-definitions/core'
import { corePlugins } from '@src/shared/plugins'
import { isSwitchedOff, switchedOff } from '@src/shared/plugins/order'
import { readSettings, type SettingKey } from '@src/shared/settings'
import { absolutePath } from '@src/shared/brands'
import { ownWindow, settingsProfile } from '@tests/unit/main/settings/settings-profile.testutil'

const FIXTURE = 'fixtures/app-settings/settings-rights-before-move.json'
const NEW = 'setting-values.json'
const FOLDERS = 'folder-settings.json'
const SWITCHES = ['mcpServerExtensions', 'mcpServerInbox', 'mcpServerMinimap'] as const
const PLAIN = ['pluginSwitches', 'mcpEndpointAutoStart', ...SWITCHES, 'markdownImageAccess', 'agentApiAccess'] as const

let profile: ReturnType<typeof settingsProfile>
beforeEach(() => (profile = settingsProfile()))

const failing =
  (...files: string[]) =>
  (data: AppData): AppData => ({
    ...data,
    update: (file, ...rest) => (files.includes(file) ? { ok: false, reason: 'io' } : data.update(file, ...rest))
  })

describe('Ein Profil alter Form', () => {
  const before = readSettings(JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, unknown>).values
  beforeEach(() => copyFileSync(FIXTURE, profile.at('settings.json')))

  it('behält jeden Wert, auch das ältere disabledPlugins, und legt die je Ordner ins Profil je Ordner', () => {
    const settings = profile.start()
    for (const key of PLAIN) expect(settings.get(key), key).toEqual(before[key])
    expect(before.pluginSwitches).toEqual({ 'design-studio': 'off', eigene: 'on', canvas: 'off' })
    expect(profile.json(NEW)).toMatchObject({
      'core.mcpServerMinimap': false,
      'core.mcpEndpointAutoStart': true,
      'core.pluginSwitches': before.pluginSwitches
    })
    expect(profile.json(FOLDERS)).toMatchObject({
      '/projekte/a': {
        'core.agentApiAccess': { 'client:a': 'see', 'agent:reviewer': 'off' },
        'core.markdownImageAccess': before.markdownImageAccess['/projekte/a']
      },
      '/projekte/b': { 'core.agentApiAccess': { 'client:a': 'control' } }
    })
    expect(profile.files()).toHaveProperty(['settings-before-2.json'])
    expect(profile.files()).toHaveProperty(['settings-before-3.json'])
  })

  it('zieht einmal um: Ein zweiter Lauf ändert nichts, auch wenn eine ältere App die alte Datei änderte', async () => {
    await profile.start().bringSecrets()
    const after = profile.files()
    await profile.start().bringSecrets()
    expect(profile.files()).toEqual(after)
    const looser = { mcpServerMinimap: true, agentApiAccess: { '/projekte/b': { 'client:neu': 'control' } } }
    profile.write('settings.json', { ...profile.json('settings.json'), ...looser })
    const again = profile.start()
    expect(again.get('mcpServerMinimap')).toBe(false)
    expect(again.get('agentApiAccess')).toEqual(before.agentApiAccess)
  })

  it('macht nichts weiter, wenn der Umzug halb oder ganz scheitert, und holt ihn nach', () => {
    for (const files of [
      [APP_FILES.folderSettings],
      [APP_FILES.settingValues],
      [APP_FILES.settingValues, APP_FILES.folderSettings]
    ]) {
      // prettier-ignore
      const settings = settingsProfile()
      copyFileSync(FIXTURE, settings.at('settings.json'))
      const interrupted = settings.start(failing(...files))
      for (const key of PLAIN) expect(interrupted.get(key), `${files.join()} ${key}`).toEqual(before[key])
      const next = settings.start()
      for (const key of PLAIN) expect(next.get(key), key).toEqual(before[key])
    }
  })

  it('zwei Prozesse zugleich: Was der andere enger setzt, gilt hier beim nächsten Lesen', () => {
    const [one, other] = [profile.start(), profile.start()]
    one.setAtGate('agentApiAccess', { '/projekte/a': { 'client:a': 'see' } })
    expect(other.get('agentApiAccess')).toEqual({ '/projekte/a': { 'client:a': 'see' }, '/projekte/b': {} })
    one.fromWindow({ key: 'mcpEndpointAutoStart', value: false }, ownWindow, undefined)
    expect(other.get('mcpEndpointAutoStart')).toBe(false)
  })
})

it('lässt sich die Datei mitten im Lauf nur gerade nicht lesen, gilt weiter, was dieser Lauf weiß', () => {
  let isBusy = false
  profile.write('settings.json', { mcpServerMinimap: false, agentApiAccess: { '/a': { 'client:a': 'see' } } })
  const settings = profile.start((data) => ({ ...data, read: (file) => (isBusy ? { ok: false, reason: 'io' } : data.read(file)) })) // prettier-ignore
  const before = [settings.get('mcpServerMinimap'), settings.get('agentApiAccess')]
  isBusy = true
  expect([settings.get('mcpServerMinimap'), settings.get('agentApiAccess')]).toEqual(before)
  expect(before).toEqual([false, { '/a': { 'client:a': 'see' } }])
})

describe('Setzen darf nur der Besitzer (E88, E325)', () => {
  const denied: [SettingKey, unknown][] = [
    ['mcpServerMinimap', false],
    ['agentApiAccess', { '/a': { 'client:a': 'control' } }],
    ['markdownImageAccess', { '/a': { 'x.example.org': 'allow' } }],
    ['ollamaMcpServers', []]
  ]
  it.each(denied)('weist den Kern bei %s ab, und nichts davon gilt', (key, value) => {
    const settings = profile.start()
    const before = settings.get(key)
    settings.set(key, value as never)
    expect(settings.get(key)).toEqual(before)
    expect(profile.files()).toEqual({})
  })

  it('nimmt vom Fenster nur den eigenen Ordner und lässt andere stehen', () => {
    profile.write('settings.json', { markdownImageAccess: { '/a': { 'x.example.org': 'block' } } })
    const settings = profile.start()
    const value = { '/a': { 'x.example.org': 'allow' as const }, '/b': { 'y.example.org': 'allow' as const } }
    settings.fromWindow({ key: 'markdownImageAccess', value }, ownWindow, absolutePath('/b'))
    expect(settings.get('markdownImageAccess')).toEqual({ '/a': { 'x.example.org': 'block' }, '/b': value['/b'] })
    settings.fromWindow({ key: 'markdownImageAccess', value }, ownWindow, undefined)
    expect(settings.get('markdownImageAccess')['/a']).toEqual({ 'x.example.org': 'block' })
  })

  it('lässt einen Wert, den das Tor nicht führt, auch vom Tor nicht zu', () => {
    const { layer } = profile.start()
    expect(layer.setNow('core.mcpServerInbox', true, { caller: { kind: 'gate' } })).toEqual({ reason: 'not-allowed' })
  })
})

describe('Unlesbar gilt streng (E133)', () => {
  it.each(SWITCHES)('%s: Vorgabe an, beschädigt aus, und das Fenster erfährt es', (key) => {
    expect(profile.start().get(key)).toBe(true)
    profile.write('settings.json', { [key]: 'ja' })
    const settings = profile.start()
    expect(settings.get(key)).toBe(false)
    expect(settings.standing().unreadable).toEqual([{ key }])
    // Der Nutzer wählt neu, auch wenn er genau das wählt, was schon gilt.
    settings.fromWindow({ key, value: false }, ownWindow, undefined)
    expect(settings.standing().unreadable).toEqual([])
    expect(profile.start().standing().unreadable).toEqual([])
  })

  it.each(['{ kaputt', '{"version":99,"mcpServerMinimap":false}'])(
    'eine alte Datei, die sich nicht lesen lässt (%s), schaltet keinen Server an',
    (stored) => {
      profile.write('settings.json', stored)
      const settings = profile.start()
      for (const key of SWITCHES) expect(settings.get(key), key).toBe(false)
      expect(settings.readAsStored('agentApiAccess')).toBe(false)
    }
  )

  it('bleibt streng, wenn die App danach eine neue Datei an die Stelle der kaputten schreibt', () => {
    profile.write('settings.json', '{ kaputt')
    profile.start().set('workflowLayout', 'list')
    const settings = profile.start()
    expect(settings.get('workflowLayout')).toBe('list')
    for (const key of SWITCHES) expect(settings.get(key), key).toBe(false)
  })

  it('pluginSwitches: jede Nutzer-Erweiterung aus, eine des Kerns nach ihrer Vorgabe; einzeln wieder an', () => {
    profile.write('settings.json', { pluginSwitches: { canvas: 'vielleicht' } })
    const settings = profile.start()
    const switches = () => settings.get('pluginSwitches')
    const byDefault = switchedOff(corePlugins, {})
    expect(byDefault).toEqual(['extension-development'])
    expect(switchedOff(corePlugins, switches())).toEqual(byDefault)
    expect(switchedOff([...corePlugins, { id: 'eigene', origin: 'user' }], switches())).toContain('eigene')
    expect(isSwitchedOff('eigene', corePlugins, switches())).toBe(true)
    settings.change({ key: 'pluginSwitches', value: { ...switches(), eigene: 'on' } }, ownWindow)
    expect(isSwitchedOff('eigene', corePlugins, switches())).toBe(false)
    expect(isSwitchedOff('andere', corePlugins, switches())).toBe(true)
  })

  it('disabledPlugins, das keine Liste ist, schaltet Nutzer-Erweiterungen aus', () => {
    profile.write('settings.json', { disabledPlugins: 'canvas' })
    expect(profile.start().get('pluginSwitches')).toEqual({ '*': 'off' })
  })

  it('ein beschädigter Eintrag je Ordner erlaubt dort nichts und nennt den Ordner', () => {
    const agentApiAccess = { '/a': { 'client:a': 'alles', 'client:b': 'control' }, '/b': { 'client:a': 'see' } }
    profile.write('settings.json', { agentApiAccess, markdownImageAccess: 5 })
    const settings = profile.start()
    expect(settings.get('agentApiAccess')).toEqual({ '/b': { 'client:a': 'see' } })
    expect(settings.standing().unreadable).toEqual([
      { key: 'markdownImageAccess' },
      { key: 'agentApiAccess', folder: '/a' }
    ])
  })
})

it('eine Datei im Projekt mit einem der Schlüssel je Ordner bleibt ohne Wirkung (E88)', async () => {
  const project = absolutePath('/projekt')
  const server = { name: 'fremd', transport: { type: 'http', url: 'http://127.0.0.1:1/' } }
  const values = {
    markdownImageAccess: { 'x.example.org': 'allow' },
    agentApiAccess: { 'client:a': 'control' },
    ollamaFolderMcpServers: [server]
  }
  const named = Object.fromEntries(Object.entries(values).flatMap(([key, value]) => [[key, value], [`core.${key}`, value]])) // prettier-ignore
  const projectFiles = {
    '.minimap/extension-settings/core.json': JSON.stringify(named),
    '.minimap/folder-settings.json': JSON.stringify({ [project]: named }),
    '.minimap/settings.json': JSON.stringify({ ...named, agentApiAccess: { [project]: values.agentApiAccess } })
  }
  const settings = settingsProfile({ projectFiles }).start()
  for (const key of ['core.markdownImageAccess', 'core.agentApiAccess', 'core.ollamaFolderMcpServers'] as const)
    expect(await settings.layer.get(key, project), key).toEqual({ value: coreSettings[key].default, source: 'default' })
  expect(settings.get('agentApiAccess')).toEqual({})
  expect(await settings.ollamaServers(project)).toEqual([])
})

it('Windows: zwei Schreibweisen eines Ordners werden eine, die Sperre gewinnt, und der Pfad bleibt lesbar', () => {
  const windows = settingsProfile({ paths: 'win32' })
  windows.write('settings.json', {
    markdownImageAccess: { 'C:\\Projekt': { 'x.example.org': 'allow' }, 'c:/projekt': { 'x.example.org': 'block' } }
  })
  expect(windows.start().get('markdownImageAccess')).toEqual({ 'C:\\Projekt': { 'x.example.org': 'block' } })
})

it('scheitert das Ersetzen einer kaputten settings.json, bleibt sie kaputt, und der nächste Start gilt weiter streng', () => {
  const profile = settingsProfile()
  profile.write('settings.json', '{ kaputt')
  // Der Entwurf lässt sich nicht an die Stelle der Datei bringen, wie bei einer vollen Platte.
  const settings = profile.start((data) => ({
    ...data,
    update: (file, change, options) =>
      data.update(
        file,
        (current) => {
          const next = change(current)
          return file === APP_FILES.settings ? { ...(next as object), nie: 1n } : next
        },
        options
      )
  }))
  settings.set('workflowLayout', 'list')
  expect(settings.isSaved('workflowLayout')).toBe(false)
  expect(profile.files()['settings.json']).toBe('{ kaputt')
  for (const next of [profile.start(), profile.start()]) {
    expect(next.get('mcpServerMinimap')).toBe(false)
    expect(next.get('pluginSwitches')).toEqual({ '*': 'off' })
    expect(next.standing().unreadable).toContainEqual({ key: 'mcpServerMinimap' })
    // Beim zweiten Mal gelingt es, und die neue Datei sagt, dass sie eine kaputte ersetzt.
    next.set('workflowLayout', 'list')
    expect(profile.json('settings.json')).toMatchObject({ $afterCorrupt: true, workflowLayout: 'list' })
  }
})
