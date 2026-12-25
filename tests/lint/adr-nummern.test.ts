import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { deadReferences, duplicateGroups, duplicateProblems, parseAdrName, unknownNumbers } from './adr-nummern'

// ADR-Nummern (infrastructure/34): Jede Nummer unter docs/adr/ gehört einer Datei, und jeder Verweis
// auf eine ADR-Datei trifft eine, die es gibt. Ein Zweig nimmt die nächste
// freie Nummer und prüft sie kurz vor dem Merge noch einmal (docs/agents/domain.md); wer sie dann ändert, zieht die
// Verweise mit. Dieser Wächter meldet Dateiverweise, die fehlen; eine bloße Erwähnung der alten Nummer sieht er nicht.

/** Die Dopplungen von heute, je Datei; sie wachsen nicht, und fällt eine weg, muss sie hier weg. */
const knownDuplicates = [
  '0018-der-prozessbaum-eines-terminals-endet-ganz.md',
  '0018-html-vorschau-fuehrt-skripte-im-abgeschotteten-rahmen-aus.md',
  '0020-agent-provider.md',
  '0020-chat-aenderungen-und-git-index.md',
  '0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md',
  '0020-ein-koordinator-je-agent-inbox.md',
  '0020-markdown-gegen-head-vergleichen.md',
  '0020-selbst-aktualisieren-mit-electron-updater.md',
  '0021-chat-git-und-github.md',
  '0021-eine-plugin-api-fuer-kern-und-nutzer.md',
  '0021-git-aktionen-in-workflows.md',
  '0021-textsuche-mit-ripgrep.md',
  '0022-e2e-prueft-journeys-nach-jobs.md',
  '0022-git-leiste-liest-und-schreibt.md',
  '0023-bestaetigter-commit.md',
  '0023-e2e-in-pull-requests-nur-unter-linux.md',
  '0023-worktree-diff-zum-pruefen.md',
  '0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md',
  '0024-geteilter-ordner-informiert-statt-zu-blockieren.md',
  '0024-git-voraussetzung.md',
  '0025-manuell-committen-und-pushen.md',
  '0025-schliessen-legt-das-fenster-in-den-tray.md',
  '0026-ein-terminal-modell.md',
  '0026-manuell-entfernen.md',
  '0027-arbeitsstand-und-projekt.md',
  '0027-ereignisse-als-typisierter-strom-mit-journal.md',
  '0028-eigene-eintraege-in-projektdateien-von-agenten.md',
  '0028-revisionen-und-loeschung.md',
  '0029-der-autopilot-holt-und-spult-vor.md',
  '0029-freigaben-und-herkunft.md',
  '0029-ollama-als-eigener-anbieter.md',
  '0030-markdown-abgleich.md',
  '0030-minimap-ohne-fenster.md',
  '0045-ein-modul-fuer-alle-cli-aufrufe.md',
  '0045-kontrollzentrum-git.md'
]

/** Verweise, die auf eine fehlende Datei zeigen dürfen, als `Datei:Ziel` mit Grund (Beispieldaten). */
const knownDeadReferences: Record<string, string> = {
  '.claude/skills/continuous-product-intelligence/references/evidence-policy.md:0016-no-git-ui.md':
    'Beispielpfad der Regel für Herkunftsschlüssel, keine echte ADR'
}

const adrNames = readdirSync('docs/adr')
const existing = new Set(adrNames)
const numbers = new Set(adrNames.flatMap((name) => parseAdrName(name)?.number ?? []))

/** Ohne `tests/unit/`: Dort sind Pfade und Nummern oft erfundene Beispieldaten. */
const scanned = /^(docs\/|\.scratch\/|\.claude\/skills\/|src\/|tests\/(?!unit\/)|scripts\/|[^/]+\.md$)/
const textFile = /\.(md|ts|vue|mjs|json|css|txt)$/
const thisFiles = new Set(['tests/lint/adr-nummern.test.ts', 'tests/lint/adr-nummern.ts'])

/** Alle Dateien, die verweisen können: versioniert oder neu, ohne Ignoriertes (Erzeugtes, Fremdes). */
function scannedFiles(): { file: string; text: string }[] {
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  })
  return listed
    .split('\0')
    .filter((file) => scanned.test(file) && textFile.test(file) && !thisFiles.has(file))
    .flatMap((file) => {
      try {
        return [{ file, text: readFileSync(file, 'utf8') }]
      } catch {
        return [] // seit der Liste gelöscht
      }
    })
}

describe('ADR-Nummern: Muster', () => {
  const base = ['0001-a.md', '0002-b.md', '0002-c.md', 'README.md']

  it('erkennt ADR-Dateien und lässt die README aus', () => {
    expect(parseAdrName('0048-sandbox.md')).toEqual({ file: '0048-sandbox.md', number: '0048' })
    expect(parseAdrName('README.md')).toBeUndefined()
  })

  it('meldet eine neue Dopplung', () => {
    const names = [...base, '0001-neu.md']
    expect(duplicateProblems(names, ['0002-b.md', '0002-c.md'])).toEqual([
      'Nummer 0001 ist doppelt vergeben: 0001-a.md, 0001-neu.md'
    ])
  })

  it('meldet eine dritte Datei zu einer bekannten Dopplung', () => {
    const names = [...base, '0002-d.md']
    expect(duplicateProblems(names, ['0002-b.md', '0002-c.md'])).toEqual([
      'Nummer 0002 ist doppelt vergeben: 0002-b.md, 0002-c.md, 0002-d.md'
    ])
  })

  it('lässt die bekannte Dopplung durch', () => {
    expect(duplicateProblems(base, ['0002-b.md', '0002-c.md'])).toEqual([])
    expect([...duplicateGroups(base).keys()]).toEqual(['0002'])
  })

  it('meldet eine Ausnahme, deren Datei fehlt oder die keine Dopplung mehr ist', () => {
    expect(duplicateProblems(base, ['0002-b.md', '0002-c.md', '0003-x.md'])).toEqual([
      'Die Ausnahme 0003-x.md hat keine Datei mehr'
    ])
    expect(duplicateProblems(base, ['0001-a.md', '0002-b.md', '0002-c.md'])).toEqual([
      'Die Ausnahme 0001-a.md teilt ihre Nummer nicht mehr'
    ])
  })

  it('meldet einen Verweis auf eine umbenannte ADR mit Zeile, in allen Pfadformen', () => {
    const text = [
      'Siehe [ADR](docs/adr/0048-alt.md) und',
      '[noch eine](../adr/0048-alt.md), [hier](../../docs/adr/0048-alt.md#x),',
      'dazu adr/0002-b.md, das es gibt,',
      'und der Nachbar [ADR 0050](0050-größe.md) neben [ADR 0002](./0002-b.md).'
    ].join('\n')
    expect(deadReferences(text, new Set(['0002-b.md', '0048-neu.md']))).toEqual([
      { target: '0048-alt.md', line: 1 },
      { target: '0048-alt.md', line: 2 },
      { target: '0048-alt.md', line: 2 },
      { target: '0050-größe.md', line: 4 }
    ])
  })

  it('meldet eine erwähnte Nummer, die keine ADR trägt', () => {
    const text = 'ADR 0002 gibt es, ADR-0099 nicht\nund „ADR 0100“ auch nicht'
    expect(unknownNumbers(text, new Set(['0002']))).toEqual([
      { target: '0099', line: 1 },
      { target: '0100', line: 2 }
    ])
  })
})

describe('ADR-Nummern: das Repository', () => {
  it('vergibt jede Nummer einmal, außer den bekannten Dopplungen', () => {
    expect(duplicateProblems(adrNames, knownDuplicates)).toEqual([])
  })

  const files = scannedFiles()

  const deadKeys = files.flatMap(({ file, text }) =>
    deadReferences(text, existing).map(({ target, line }) => ({ file, target, line }))
  )

  it('verweist nur auf ADR-Dateien, die es gibt', () => {
    const dead = deadKeys
      .filter(({ file, target }) => !(`${file}:${target}` in knownDeadReferences))
      .map(({ file, target, line }) => `${file}:${line} verweist auf docs/adr/${target}, die es nicht gibt`)
    expect(dead).toEqual([])
  })

  it('führt keine Ausnahme für einen Verweis, der nicht mehr ins Leere zeigt', () => {
    const hit = new Set(deadKeys.map(({ file, target }) => `${file}:${target}`))
    expect(Object.keys(knownDeadReferences).filter((key) => !hit.has(key))).toEqual([])
  })

  it('nennt nur Nummern, die eine ADR trägt', () => {
    const unknown = files.flatMap(({ file, text }) =>
      unknownNumbers(text, numbers).map(({ target, line }) => `${file}:${line} nennt ADR ${target}, die es nicht gibt`)
    )
    expect(unknown).toEqual([])
  })
})
