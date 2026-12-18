// Die Ordner des Hauptprozesses als Funktionen (architecture/108): fallow mit .fallowrc.main.jsonc. Wie in
// richtungen.test.ts ein ausgedachter Baum (`boundaryViolations` aus ./proben); fallow muss genau die verbotenen
// Importe melden. Die Ordner stehen hier als Muster, keine Datei des Quelltexts.
import { beforeAll, describe, expect, it } from 'vitest'
import { boundaryViolations } from './proben'

const inside = (folder: string): string => `src/main/${folder}/probe.ts`
const entry = (folder: string): string => `src/main/${folder}/index.ts`

/** [Fall, Datei, Ziel] */
const forbidden: [string, string, string][] = [
  // Tiefe Importe: am Einstieg vorbei
  ['Funktion → Inneres einer anderen Funktion', inside('sessions'), inside('terminal')],
  ['Funktion → Inneres, auch als Teil der Ordnung', inside('setup'), inside('workflow')],
  ['ipc → Inneres einer Funktion', 'src/main/ipc/routes/probe.ts', inside('sessions')],
  ['app → Inneres einer Funktion', 'src/main/app/probe.ts', inside('explorer')],
  ['page → Inneres einer Funktion', 'src/main/page/probe.ts', inside('lifecycle')],
  // Kreise: die Gegenrichtung einer erlaubten Kante
  ['windows → quit (Kreis windows ↔ quit)', inside('windows'), entry('quit')],
  ['rename → sessions (Kreis sessions → rename)', inside('rename'), entry('sessions')],
  ['terminal → sessions (Kreis sessions → terminal)', inside('terminal'), entry('sessions')],
  ['quit → sessions (Kreis sessions → quit)', inside('quit'), entry('sessions')],
  ['environment → windows', inside('environment'), entry('windows')],
  ['lifecycle → page (Kreis page → lifecycle)', inside('lifecycle'), 'src/main/page/publish.ts'],
  ['page → Funktion außer diagnostics und lifecycle', 'src/main/page/probe.ts', entry('sessions')],
  // Board und Einrichtung nichts aus dem Explorer (architecture/37)
  ['workflow → explorer', inside('workflow'), entry('explorer')],
  ['setup → explorer', inside('setup'), entry('explorer')]
]

const allowed: [string, string][] = [
  [inside('sessions'), entry('terminal')],
  [inside('sessions'), entry('quit')],
  [inside('sessions'), 'src/main/sessions/actions.ts'],
  [inside('quit'), entry('windows')],
  [inside('terminal'), entry('rename')],
  [inside('setup'), entry('workflow')],
  [inside('explorer'), 'src/main/page/publish.ts'],
  ['src/main/page/probe.ts', entry('lifecycle')],
  ['src/main/ipc/routes/probe.ts', entry('sessions')],
  ['src/main/app/probe.ts', entry('explorer')],
  ['src/main/index.ts', entry('menu')],
  // Ports, Adapter und shared regelt .fallowrc.jsonc.
  [inside('workflow'), 'src/main/ports/probe.ts'],
  [inside('workflow'), 'src/shared/probe.ts'],
  // Ein Unit-Test prüft das Innere seines Ordners und der anderen.
  ['tests/unit/main/sessions/probe.test.ts', inside('sessions')],
  ['tests/unit/main/sessions/probe.test.ts', inside('terminal')]
]

const newFolder = 'src/main/neuer-ordner/probe.ts'

describe('Ordner des Hauptprozesses als Funktionen (fallow, .fallowrc.main.jsonc)', { timeout: 30_000 }, () => {
  let found: string[] = []

  beforeAll(() => {
    const imports: Record<string, string[]> = { [newFolder]: [] }
    for (const [, from, to] of forbidden) imports[from] = [...(imports[from] ?? []), to]
    for (const [from, to] of allowed) imports[from] = [...(imports[from] ?? []), to]
    found = boundaryViolations(imports, '.fallowrc.main.jsonc')
  })

  it.each(forbidden)('meldet %s', (_case, from, to) => {
    expect(found).toContain(`${from} → ${to}`)
  })

  it('meldet einen neuen Ordner ohne Zone', () => {
    expect(found).toContain(`${newFolder} → (keine Zone)`)
  })

  it('meldet nichts sonst: Einstiege, page, Ports, shared und Tests gehen durch', () => {
    expect(found).toEqual([...forbidden.map(([, from, to]) => `${from} → ${to}`), `${newFolder} → (keine Zone)`].sort())
  })
})
