// Die Richtungen zwischen den Zonen prüft allein fallow (`boundaries` in .fallowrc.jsonc, architecture/107).
// Je Richtung ein Import in einem ausgedachten Baum mit der echten Konfiguration (`boundaryViolations` aus
// ./proben); fallow muss genau diese Stelle melden. Die erlaubten Richtungen stehen im letzten Test.
import { beforeAll, describe, expect, it } from 'vitest'
import { boundaryViolations, probe } from './proben'

const entry = 'src/renderer/src/main.ts'

/** [Richtung, Datei, Ziel] */
const forbidden: [string, string, string][] = [
  ['shared → main', probe.shared, probe.main],
  ['shared → preload', probe.shared, probe.preload],
  ['shared → Oberfläche', probe.shared, probe.renderer],
  ['shared → adapters', probe.shared, probe.platformAdapter],
  ['ports → adapters', probe.ports, probe.filesAdapter],
  ['ports → Funktionen', probe.ports, probe.environment],
  ['adapters → Funktionen', probe.electronAdapter, probe.main],
  ['adapters → app', probe.filesAdapter, probe.app],
  ['adapters → ipc', probe.ptyAdapter, probe.ipc],
  ['Funktion → ipc (architecture/74)', probe.main, probe.ipcRoute],
  ['page → ipc (architecture/74)', probe.page, probe.ipc],
  ['explorer → ipc', probe.explorer, probe.ipc],
  ['src/main/*.ts → ipc', probe.mainRoot, probe.ipc],
  ['Funktion → app', probe.explorer, probe.app],
  ['ipc → app', probe.ipcRoute, probe.app],
  ['ipc → adapters', probe.ipc, probe.chokidarAdapter],
  ['preload → main', probe.preload, probe.environment],
  ['Oberfläche → main', probe.renderer, probe.environment],
  ['reines Modul → Store (architecture/78)', probe.renderer, probe.store],
  ['reines Modul → Komponente', probe.renderer, probe.vue],
  ['reines Modul → Composable außer der Sprache (architecture/109)', probe.renderer, probe.composable],
  ['.ts unter components/ → Store (architecture/109)', probe.componentTs, probe.store],
  ['Sprache → Store', probe.language, probe.store],
  ['API-Zugang → Store', probe.rendererApi, probe.store],
  ['Store → Komponente (architecture/78)', probe.store, probe.vue],
  ['Composable → Komponente', probe.composable, probe.vue],
  ['reines Modul → Einstieg (architecture/86)', probe.renderer, entry],
  ['Store → Einstieg', probe.store, entry],
  ['Composable → Einstieg', probe.composable, entry],
  ['Komponente → Einstieg', probe.vue, entry],
  ['Quelltext der Oberfläche → tests/', probe.renderer, probe.testHelper],
  ['Store → tests/', probe.store, probe.testHelper],
  ['Composable → tests/', probe.composable, probe.testHelper],
  ['Komponente → tests/', probe.vue, probe.testHelper],
  ['Hauptprozess → tests/', probe.main, probe.testHelper],
  ['Test einer Funktion → ipc', probe.unitTest, probe.ipc],
  ['Test von shared → main', probe.sharedTest, probe.main],
  // Das Agenten-Modul (agents-actors-and-personas/71): Nur der Zusammenbau kennt es, und es kennt nur Ports.
  ['Funktion → Agenten', probe.main, probe.agents],
  ['ipc → Agenten', probe.ipcRoute, probe.agents],
  ['shared → Mini-Brain', probe.shared, probe.agentsShared],
  ['Funktion → Mini-Brain', probe.main, probe.agentsShared],
  ['Oberfläche → Mini-Brain', probe.renderer, probe.agentsShared],
  ['Agenten → Funktion', probe.agents, probe.main],
  ['Agenten → adapters', probe.agents, probe.filesAdapter],
  ['Mini-Brain → main', probe.agentsShared, probe.main]
]

const allowed: [string, string][] = [
  [probe.app, probe.ipc],
  [probe.app, probe.electronAdapter],
  [probe.ipcRoute, probe.ipc],
  [probe.ipcRoute, probe.main],
  [probe.main, probe.filesAdapter],
  [probe.main, probe.ports],
  [probe.ports, probe.shared],
  [probe.preload, probe.shared],
  [probe.vue, probe.store],
  [probe.vue, probe.composable],
  [probe.composable, probe.store],
  [probe.store, probe.composable],
  [probe.renderer, probe.language],
  [probe.store, probe.language],
  [probe.composable, probe.language],
  [probe.vue, probe.language],
  [probe.renderer, probe.rendererApi],
  [probe.unitTest, probe.testHelper],
  [probe.unitTest, probe.main],
  [probe.rendererUnitTest, probe.store],
  [probe.testHelper, entry],
  [probe.app, probe.agents],
  [probe.agents, probe.agentsShared],
  [probe.agents, probe.ports],
  [probe.agentsShared, probe.shared]
]

describe('Richtungen zwischen den Zonen (fallow)', { timeout: 30_000 }, () => {
  let found: string[] = []

  beforeAll(() => {
    const imports: Record<string, string[]> = {}
    for (const [, from, to] of forbidden) imports[from] = [...(imports[from] ?? []), to]
    for (const [from, to] of allowed) imports[from] = [...(imports[from] ?? []), to]
    found = boundaryViolations(imports)
  })

  it.each(forbidden)('meldet %s', (_direction, from, to) => {
    expect(found).toContain(`${from} → ${to}`)
  })

  it('meldet nichts sonst: die erlaubten Richtungen gehen durch', () => {
    expect(found).toEqual(forbidden.map(([, from, to]) => `${from} → ${to}`).sort())
  })
})
