// Die Zonen der Kern-Erweiterungen (erweiterungen/03, 05). Jede Erweiterung hat je Teil einen Ordner `<id>/`
// (src/shared/plugins, src/main/ipc/plugins, src/renderer/src/plugins); `autoDiscover` in .fallowrc.jsonc macht jeden
// zur eigenen Zone. Eine Erweiterung importiert keine andere, in sie hinein importiert nur ihre Liste; den Host der
// Renderer-Teile (die Dateien neben den Ordnern) importiert nur der Rahmen. Wie richtungen.test.ts: je Richtung ein
// Import in einem ausgedachten Baum mit der echten Konfiguration (`boundaryViolations` aus ./proben).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { boundaryViolations, probe } from './proben'

const part = {
  shared: (id: string): string => `src/shared/plugins/${id}/index.ts`,
  main: (id: string): string => `src/main/ipc/plugins/${id}/index.ts`,
  renderer: (id: string): string => `src/renderer/src/plugins/${id}/index.ts`
}
const list = {
  shared: 'src/shared/plugins/index.ts',
  main: 'src/main/ipc/plugins/index.ts',
  renderer: 'src/renderer/src/plugins/index.ts'
}
const host = {
  shared: 'src/shared/plugins/define.ts',
  main: 'src/main/ipc/plugins/define.ts',
  renderer: 'src/renderer/src/plugins/define.ts'
}
const frame = 'src/renderer/src/components/frame/Probe.vue'
/** Die feste Erweiterung Git (architecture/134): Logik, rohe Ports und die eine Zusammenbau-Datei. */
const git = {
  logic: 'src/main/git/index.ts',
  cli: 'src/main/ports/git-cli.ts',
  assembly: 'src/main/ipc/plugins/git-assembly.ts',
  inbox: 'src/main/ipc/plugins/git-inbox.ts',
  standalone: 'src/main/ipc/plugins/git/standalone-inbox.ts',
  service: 'src/main/ipc/plugins/git/service.ts',
  part: 'src/main/ipc/plugins/git/index.ts'
}

/** [Richtung, Datei, Ziel] */
const forbidden: [string, string, string][] = [
  // Der Host der Renderer-Teile: nur der Rahmen importiert ihn (erweiterungen/03).
  ['Komponente außerhalb des Rahmens → Host der Renderer-Teile', probe.vue, list.renderer],
  ['reines Modul → Host der Renderer-Teile', probe.renderer, list.renderer],
  ['Store → Host der Renderer-Teile', probe.store, list.renderer],
  ['Composable → Host der Renderer-Teile', probe.composable, list.renderer],
  ['API-Zugang → Host der Renderer-Teile', probe.rendererApi, list.renderer],
  ['Host der Renderer-Teile → Rahmen', host.renderer, frame],
  ['Host der Renderer-Teile → Hauptprozess', host.renderer, probe.environment],
  ['shared → Host der Renderer-Teile', probe.shared, list.renderer],
  // In eine Erweiterung hinein nur über ihre Liste (erweiterungen/05).
  ['shared → Daten einer Erweiterung', probe.shared, part.shared('probe')],
  ['Funktion → Daten einer Erweiterung', probe.main, part.shared('probe')],
  ['Komponente → Daten einer Erweiterung', probe.vue, part.shared('probe')],
  ['Funktion → Haupt-Teil', probe.main, part.main('probe')],
  ['Route → Haupt-Teil', probe.ipcRoute, part.main('probe')],
  ['Zusammenbau → Haupt-Teil', probe.app, part.main('probe')],
  ['Rahmen → Renderer-Teil am Host vorbei', frame, part.renderer('probe')],
  ['Komponente → Renderer-Teil', probe.vue, part.renderer('probe')],
  ['Store → Renderer-Teil', probe.store, part.renderer('probe')],
  // Keine Erweiterung importiert eine andere.
  ['Daten → Daten einer anderen', part.shared('probe'), part.shared('andere')],
  ['Haupt-Teil → Haupt-Teil einer anderen', part.main('probe'), part.main('andere')],
  ['Renderer-Teil → Renderer-Teil einer anderen', part.renderer('probe'), part.renderer('andere')],
  // Die Daten sehen nur shared, die Teile nicht über ihren Prozess hinaus.
  ['Daten → Liste', part.shared('probe'), list.shared],
  ['Daten → Hauptprozess', part.shared('probe'), probe.main],
  ['Haupt-Teil → Renderer-Teil', part.main('probe'), part.renderer('probe')],
  ['Renderer-Teil → Haupt-Teil', part.renderer('probe'), part.main('probe')],
  ['Renderer-Teil → Rahmen', part.renderer('probe'), frame],
  ['Renderer-Teil → Hauptprozess', part.renderer('probe'), probe.environment],
  // Ein Weg zu Git (architecture/134): Logik und rohe Ports nur in der Erweiterung Git, ihre Zusammenbau-Datei nur
  // für die zwei benannten Einstiegspunkte beim Plugin-Host.
  ['Funktion → Logik von Git', probe.main, git.logic],
  ['Route → Logik von Git', probe.ipcRoute, git.logic],
  ['Zusammenbau → Logik von Git', probe.app, git.logic],
  ['Haupt-Teil einer anderen → Logik von Git', part.main('probe'), git.logic],
  ['Funktion → roher Git-Port', probe.main, git.cli],
  ['Route → roher Git-Port', probe.ipcRoute, git.cli],
  ['Zusammenbau → roher Git-Port', probe.app, git.cli],
  ['App → Git-Innenleben', probe.app, git.service],
  ['App → interne Inbox', probe.app, git.standalone],
  ['Route → Git-Innenleben', probe.ipcRoute, git.service],
  ['Route → Verdrahtung', probe.ipcRoute, git.assembly],
  ['Liste → Git-Innenleben', list.main, git.service],
  ['beliebiges Sammelmodul → Git-Innenleben', host.main, git.service],
  ['anderes Plugin → Verdrahtung', part.main('probe'), git.assembly],
  ['Haupt-Teil einer anderen → Zusammenbau-Datei von Git', part.main('probe'), git.service]
]

const allowed: [string, string][] = [
  [frame, list.renderer],
  [host.renderer, probe.vue],
  [host.renderer, probe.composable],
  [host.renderer, probe.store],
  [host.renderer, probe.shared],
  [frame, probe.vue],
  [probe.vue, frame],
  // Die Listen
  [list.shared, part.shared('probe')],
  [list.main, part.main('probe')],
  [list.renderer, part.renderer('probe')],
  [probe.shared, list.shared],
  [probe.main, list.shared],
  [probe.ipcRoute, list.main],
  [probe.vue, list.shared],
  // Die Teile: die eigenen Dateien, ihr Host, shared und die Daten
  [part.shared('probe'), probe.shared],
  [part.shared('probe'), host.shared],
  [part.main('probe'), 'src/main/ipc/plugins/probe/routes.ts'],
  [part.main('probe'), host.main],
  [part.main('probe'), part.shared('probe')],
  [part.main('probe'), probe.shared],
  [part.main('probe'), probe.ports],
  [part.main('probe'), probe.main],
  [part.main('probe'), probe.ipcRoute],
  [part.renderer('probe'), host.renderer],
  [part.renderer('probe'), part.shared('probe')],
  [part.renderer('probe'), probe.vue],
  [part.renderer('probe'), probe.composable],
  [part.renderer('probe'), probe.store],
  [part.renderer('probe'), probe.language],
  [part.renderer('probe'), probe.renderer],
  // Git
  [probe.app, git.assembly],
  [probe.app, git.inbox],
  [git.assembly, git.service],
  [git.assembly, git.part],
  [git.inbox, git.standalone],
  [git.service, git.logic],
  [git.service, git.cli],
  [git.part, git.logic],
  [git.part, git.service],
  [list.main, git.part],
  ['src/main/git/probe.ts', git.cli],
  [probe.platformAdapter, git.cli],
  [probe.ports, git.cli],
  // Tests
  [probe.rendererUnitTest, part.renderer('probe')],
  ['tests/unit/main/ipc/plugins/probe.test.ts', part.main('probe')],
  ['tests/unit/shared/plugins/probe.test.ts', part.shared('probe')]
]

describe('Zonen der Kern-Erweiterungen (fallow, erweiterungen/03, 05)', { timeout: 30_000 }, () => {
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

  it('meldet nichts sonst: die Listen importieren die Teile, die Teile ihren Host, shared und die Oberfläche', () => {
    expect(found).toEqual(forbidden.map(([, from, to]) => `${from} → ${to}`).sort())
  })
})

/** Die Kennungen, die eine Liste importiert (`from './<id>'`), in ihrer Folge. */
function listed(file: string): string[] {
  return [...readFileSync(file, 'utf8').matchAll(/from '\.\/([a-z][a-z0-9-]*)'/g)]
    .map(([, id]) => id ?? '')
    .filter((id) => existsSync(join(file, '..', id)))
}

/** Alle Dateien unter einem Ordner. */
function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
}

describe('Jede Kern-Erweiterung hat ihre Zonen (erweiterungen/05)', () => {
  const ids = listed(list.shared)

  it('die Liste nennt Erweiterungen', () => {
    expect(ids).toContain('system-monitor')
  })

  it('jede Erweiterung der Listen liegt je Teil in ihrem Ordner, also in ihrer Zone', () => {
    expect(listed(list.main)).toEqual(ids)
    expect(listed(list.renderer)).toEqual(ids)
    for (const id of ids) for (const at of Object.values(part)) expect(existsSync(at(id)), at(id)).toBe(true)
  })

  it('kein Teil liegt neben den Ordnern: Die Dateien dort sind Host und Liste', () => {
    for (const folder of ['src/shared/plugins', 'src/main/ipc/plugins', 'src/renderer/src/plugins'])
      for (const entry of readdirSync(folder, { withFileTypes: true }))
        if (entry.isDirectory()) expect(ids, `${folder}/${entry.name}`).toContain(entry.name)
  })

  it('Haupt- und Renderer-Teil importieren nur die eigenen Daten, nicht die einer anderen Erweiterung', () => {
    for (const id of ids)
      for (const file of [
        ...filesIn(join('src/main/ipc/plugins', id)),
        ...filesIn(join('src/renderer/src/plugins', id))
      ])
        for (const [, other] of readFileSync(file, 'utf8').matchAll(/shared\/plugins\/([a-z][a-z0-9-]*)'/g))
          expect(other === id || !ids.includes(other ?? ''), `${file} → ${other}`).toBe(true)
  })
})
