/**
 * Die Befehle der Nutzer-Erweiterungen im App-Menü (erweiterungen/28): Titel aus dem eigenen Katalog (Rückfall
 * Englisch), es fehlen abgeschaltete, nicht eingetragene und vom Host abgeschaltete; die Taste nur, wenn sie gilt;
 * jede Änderung meldet `onChanged`.
 */
import { describe, expect, it, vi } from 'vitest'
import mitMenue from '@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json'
import mitRibbon from '@fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json'
import { absolutePath } from '@src/shared/brands'
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'
import type { FailureReason } from '@src/shared/plugins/failure'
import type { SettingKey } from '@src/shared/settings'
import { createUserMenu } from '@src/main/ipc/plugins/user-menu'
import { switchesOff } from '@tests/support/switched-plugins'

const read = readManifest(mitMenue)
if ('reason' in read) throw new Error(read.issues.join(', '))
const manifest = read.manifest

/** Dieselbe Erweiterung mit anderer `id` und den Tasten von `keys`. */
const copy = (id: string, keys = 'Mod+Alt+K'): ExtensionManifest => ({
  ...manifest,
  id,
  contributes: {
    ...manifest.contributes,
    commands: { zaehlen: { ...manifest.contributes.commands['zaehlen']!, keys } }
  }
})

function setup(
  shown: (environment?: string) => ExtensionManifest[],
  { off = [] as string[], failures = new Map<string, FailureReason>() } = {}
) {
  const changed = new Set<() => void>()
  const set = new Set<(key: SettingKey) => void>()
  const switches = { off }
  const menu = createUserMenu({
    extensions: {
      shownManifests: (environment) => shown(environment),
      keyOf: (id, environment) => (environment ? `${id}.f1` : id),
      onChanged: (listener) => (changed.add(listener), () => void changed.delete(listener))
    },
    failures: () => failures,
    settings: {
      get: ((key: SettingKey) => (key === 'pluginSwitches' ? switchesOff(switches.off) : undefined)) as never,
      onSet: (listener) => (set.add(listener), () => void set.delete(listener))
    },
    host: 'linux'
  })
  return { menu, changed, set, switches }
}

describe('createUserMenu (erweiterungen/28)', () => {
  it('Titel deutsch mit Rückfall Englisch, Platz und Abschnitt aus dem Manifest, Taste als Accelerator', () => {
    const { menu } = setup(() => [manifest])
    expect(menu.commands(undefined, 'de')).toEqual([
      {
        id: 'menue-zaehler.zaehlen',
        label: 'Zählen',
        accelerator: 'Control+Alt+K',
        menu: 'view',
        section: 'ext-menue-zaehler'
      },
      { id: 'menue-zaehler.leeren', label: 'Zählung leeren', menu: 'file', section: 'zaehler', before: 'open-folder' }
    ])
    expect(menu.commands(undefined, 'en').map(({ label }) => label)).toEqual(['Count', 'Clear count'])
  })

  it('es fehlen abgeschaltete und die, die der Host abschaltete', () => {
    expect(setup(() => [manifest], { off: ['menue-zaehler'] }).menu.commands(undefined, 'de')).toEqual([])
    const failures = new Map<string, FailureReason>([['menue-zaehler', 'crashed']])
    expect(setup(() => [manifest], { failures }).menu.commands(undefined, 'de')).toEqual([])
  })

  it('nicht eingetragen (name-conflict) fehlt: eine id des Kerns', () => {
    expect(setup(() => [copy('git')]).menu.commands(undefined, 'de')).toEqual([])
  })

  it('die Taste nur, wenn sie gilt: die spätere mit derselben Taste steht ohne', () => {
    const entries = setup(() => [copy('erste'), copy('zweite')]).menu.commands(undefined, 'de')
    const counted = entries.filter(({ id }) => id.endsWith('.zaehlen'))
    expect(counted.map(({ id, accelerator }) => [id, accelerator])).toEqual([
      ['erste.zaehlen', 'Control+Alt+K'],
      ['zweite.zaehlen', undefined]
    ])
  })

  it('zwei Fenster mit verschiedenen Ordnern: es gelten die Befehle des Ordners, nach dem gefragt wird', () => {
    const projekt = absolutePath('/projekt')
    const { menu } = setup((environment) => (environment === projekt ? [manifest] : []))
    expect(menu.commands(projekt, 'de')).toHaveLength(2)
    expect(menu.commands(absolutePath('/anderes'), 'de')).toEqual([])
  })

  it('onChanged: nach Lesung, Schalter und von außen (Fehlschlag, Neuladen); dispose meldet ab', () => {
    const { menu, changed, set } = setup(() => [manifest])
    const listener = vi.fn()
    menu.onChanged(listener)
    for (const one of changed) one()
    for (const one of set) one('pluginSwitches')
    for (const one of set) one('autoSave')
    menu.changed()
    expect(listener).toHaveBeenCalledTimes(3)
    menu.dispose()
    expect(changed.size + set.size).toBe(0)
  })
})

describe('„Gehe zu“ der Ribbon-Bereiche (erweiterungen/29)', () => {
  const ribbon = readManifest(mitRibbon)
  if ('reason' in ribbon) throw new Error(ribbon.issues.join(', '))

  it('je Bereich `<id>.go-<bereich>` unter „Gehe zu › Bereiche“ an seinem Platz im Ribbon, ohne Taste; aus fehlt er', () => {
    const { menu, switches } = setup(() => [ribbon.manifest])
    expect(menu.commands(undefined, 'de')).toEqual([
      { id: 'notiz-stapel.go-liste', label: 'Notizen', menu: 'go', section: 'areas', before: 'go-workflows' },
      { id: 'notiz-stapel.go-stapel', label: 'Stack', menu: 'go', section: 'areas', before: 'go-settings' }
    ])
    switches.off = ['notiz-stapel']
    expect(menu.commands(undefined, 'de')).toEqual([])
  })
})
