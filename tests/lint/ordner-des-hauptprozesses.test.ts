// Die Ordner des Hauptprozesses als Funktionen (architecture/108): fallow mit .fallowrc.main.jsonc. Wie in
// richtungen.test.ts ein ausgedachter Baum (`boundaryViolations` aus ./proben); fallow muss genau die verbotenen
// Importe melden. Die Ordner stehen hier als Muster, keine Datei des Quelltexts.
import { beforeAll, describe, expect, it } from 'vitest'
import { boundaryViolations } from './proben'

const inside = (folder: string): string => `src/main/${folder}/probe.ts`
const entry = (folder: string): string => `src/main/${folder}/index.ts`
/** Die feste Erweiterung Git (architecture/134): ihr Haupt-Teil, ihre Zusammenbau-Datei und die rohen Git-Ports. */
const gitPlugin = 'src/main/ipc/plugins/git/probe.ts'
const gitService = 'src/main/ipc/plugins/git/service.ts'
const gitCli = 'src/main/ports/git-cli.ts'
const gitWrite = 'src/main/ports/git-write.ts'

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
  ['setup → explorer', inside('setup'), entry('explorer')],
  // Die Agenten-API (agenten-zugriff/07): nur über ihren Einstieg, und sie kennt keine andere Funktion
  ['app → Inneres der Agenten-API', 'src/main/app/probe.ts', 'src/main/agent-api/access-register.ts'],
  ['agent-api → sessions', inside('agent-api'), entry('sessions')],
  // Die Ansicht je Fenster (agenten-zugriff/05) kennt nur page
  ['ipc → Inneres der Ansicht', 'src/main/ipc/routes/probe.ts', inside('view')],
  ['view → windows', inside('view'), entry('windows')],
  // Der Startdienst der CLI-Aufrufe (cli-aufrufe/02) kennt keine andere Funktion
  ['cli-calls → sessions', inside('cli-calls'), entry('sessions')],
  // Der Stand einer Datei (cli-aufrufe/56) kennt weder Aufrufe noch Prompttexte
  ['stored-file → cli-calls', inside('stored-file'), entry('cli-calls')],
  // Die Prompttexte (cli-aufrufe/15) kennen nur Ports und shared
  ['prompts → sessions', inside('prompts'), entry('sessions')],
  // Die Whiteboards (app-whiteboards/05): nur über ihren Einstieg, und sie kennen nur environment
  ['ipc → Inneres der Whiteboards', 'src/main/ipc/routes/probe.ts', inside('whiteboards')],
  ['whiteboards → explorer', inside('whiteboards'), entry('explorer')],
  // Ein Weg zu Git (architecture/134): `src/main/git` und die rohen Git-Ports nur in der Erweiterung Git
  ['workflow → Logik von Git', inside('workflow'), entry('git')],
  ['independent-review → Logik von Git', inside('independent-review'), entry('git')],
  ['Funktion → Logik von Git', inside('sessions'), entry('git')],
  ['app → Logik von Git', 'src/main/app/probe.ts', entry('git')],
  ['Route → Logik von Git', 'src/main/ipc/routes/probe.ts', entry('git')],
  ['andere Erweiterung → Logik von Git', 'src/main/ipc/plugins/inbox/probe.ts', entry('git')],
  ['Funktion → roher Port GitCli', inside('workflows'), gitCli],
  ['Funktion → roher Port GitWriteCommands', inside('agent-inbox'), gitWrite],
  ['app → roher Port GitCli', 'src/main/app/probe.ts', gitCli],
  ['Route → roher Port GitCli', 'src/main/ipc/routes/probe.ts', gitCli]
]

const allowed: [string, string][] = [
  [inside('cli-calls'), entry('stored-file')],
  [inside('prompts'), entry('stored-file')],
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
  ['src/main/app/probe.ts', entry('agent-api')],
  [inside('agent-api'), 'src/main/ports/probe.ts'],
  [inside('agent-api'), entry('view')],
  [inside('view'), 'src/main/page/connection-scope.ts'],
  [inside('windows'), entry('view')],
  ['src/main/app/probe.ts', entry('view')],
  ['src/main/app/probe.ts', entry('cli-calls')],
  ['src/main/ipc/routes/probe.ts', entry('prompts')],
  [inside('prompts'), 'src/main/ports/probe.ts'],
  ['src/main/ipc/routes/probe.ts', entry('whiteboards')],
  [inside('whiteboards'), entry('environment')],
  // Ports, Adapter und shared regelt .fallowrc.jsonc.
  [inside('workflow'), 'src/main/ports/probe.ts'],
  [inside('workflow'), 'src/shared/probe.ts'],
  // Git: jeder über den Port `Git`, gebaut in der Zusammenbau-Datei der Erweiterung (architecture/134).
  [inside('workflow'), 'src/main/ports/git.ts'],
  ['src/main/app/probe.ts', 'src/main/ipc/plugins/git-assembly.ts'],
  [gitService, entry('git')],
  [gitService, gitCli],
  [gitPlugin, entry('git')],
  [gitPlugin, gitWrite],
  [inside('git'), gitCli],
  [inside('git'), entry('platform')],
  ['src/main/adapters/git-cli/probe.ts', gitCli],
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
