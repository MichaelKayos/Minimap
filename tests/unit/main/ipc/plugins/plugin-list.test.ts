/** Die öffentliche Projektansicht aus dem echten PluginService und der Auswahl des Laders. */
import * as v from 'valibot'
import { expect, it, vi } from 'vitest'
import { pluginList } from '@src/main/ipc/plugins/plugin-list'
import { createPluginService } from '@src/main/ipc/plugins/plugin-service'
import { pluginsList } from '@src/shared/agent-api/operations/plugins'
import type { UserExtension } from '@src/shared/extension-api/discover'
import { part } from '@tests/fakes/extension-host'

function extension(spec: string, scope?: string): UserExtension {
  const { id, manifest } = part(spec, undefined, { main: 'dist/main.js' })
  return { id, manifest, state: { kind: 'ready' }, ...(scope ? { place: 'folder', scope } : { place: 'user' }) }
}

it('trennt für dieselbe ID aktive, startbereite und noch unbekannte Ordner und gibt keinen internen Schlüssel aus', () => {
  const { read, reports } = createPluginService(vi.fn(), vi.fn())
  reports.core(['git'], new Set(['git']))
  reports.parts([part('probe.a'), part('probe.b'), part('fremd.b')])
  reports.activated('probe.a')
  for (const [scope, lifecycle] of [
    ['a', 'active'],
    ['b', 'ready'],
    ['c', 'registered']
  ] as const) {
    const result = pluginList(read, [extension('probe', scope)], {}, new Map())
    expect(v.is(pluginsList.output, result)).toBe(true)
    expect(result.plugins).toContainEqual({ id: 'git', scope: 'core', lifecycle: 'active' })
    expect(result.plugins.filter((row) => row.scope !== 'core')).toEqual([{ id: 'probe', scope: 'project', lifecycle }])
  }
})

it('löst Abhängigkeiten vom Kern über das Profil zum Projekt auf, nie in Gegenrichtung', () => {
  const { read, reports } = createPluginService(vi.fn(), vi.fn())
  const listed = [extension('basis>git'), extension('kunde>basis', 'a'), extension('profil>kunde')]
  reports.core(['git'])
  reports.parts([part('basis'), part('kunde.a')])
  const rows = () => pluginList(read, listed, {}, new Map()).plugins.filter((row) => row.scope !== 'core')
  expect(rows()).toEqual([
    { id: 'basis', scope: 'profile', lifecycle: 'ready' },
    { id: 'profil', scope: 'profile', lifecycle: 'registered', reason: 'needs' },
    { id: 'kunde', scope: 'project', lifecycle: 'ready' }
  ])
  reports.core([], new Set(), new Map([['git', 'crashed']]))
  expect(rows().map((row) => row.reason)).toEqual(['needs', 'needs', 'needs'])
  expect(pluginList(read, listed, {}, new Map()).plugins).toContainEqual({
    id: 'git',
    scope: 'core',
    lifecycle: 'registered',
    reason: 'crashed'
  })
})

it('zeigt Sperrgründe vor dem Aktivzustand, erkennt Kreise und lässt ungeprüfte Ordnernamen weg', () => {
  const { read, reports } = createPluginService(vi.fn(), vi.fn())
  const listed: UserExtension[] = [
    extension('aus'),
    extension('defekt', 'a'),
    { ...extension('vertrauen'), state: { kind: 'untrusted' } },
    { ...extension('sicher'), state: { kind: 'safe-mode' } },
    { ...extension('version'), state: { kind: 'failed', reason: 'incompatible-version' } },
    extension('links>rechts'),
    extension('rechts>links'),
    { id: 'privat', place: 'folder', state: { kind: 'failed', reason: 'invalid-manifest' } }
  ]
  reports.parts([part('aus'), part('defekt.a')])
  reports.activated('aus')
  reports.activated('defekt.a')
  const result = pluginList(read, listed, { aus: 'off' }, new Map([['defekt.a', 'load-failed']]))
  const rows = result.plugins.filter((row) => row.scope !== 'core')
  expect(rows.every((row) => row.lifecycle === 'registered')).toBe(true)
  expect(Object.fromEntries(rows.map((row) => [row.id, row.reason]))).toEqual({
    aus: 'off',
    defekt: 'load-failed',
    vertrauen: 'untrusted',
    sicher: 'safe-mode',
    version: 'incompatible-version',
    links: 'cycle',
    rechts: 'cycle'
  })
})
