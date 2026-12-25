// Die Liste für Rahmen und gemeinsam (oberflaechen-architektur/16, 17, A1, A13): Jede gelistete Datei gibt es, eine
// gemeinsame oder andere neutrale importiert keinen Bereich, und der Rahmen importiert nichts aus einem Bereich, außer was
// heute schon auf den Ausgangslisten je Zielbereich steht. Eine Zeile ohne ihren Import ist ebenso ein Fehler wie ein
// Import ohne Zeile.
// Die echten Importe prüft nur der erste Block. Die Proben danach rechnen mit eigenen Importen, damit ein neuer Import im
// Repo nur die zuständigen Tests rot macht. Die Zahl in der ersten Zeile jeder Liste und die erlaubten Listen
// prüfen Proben hier für beide Ordner, auch für `store-importers`. Der letzte Block prüft die Zonen, mit denen fallow dasselbe im Lauf von scripts/quality/quality.mjs meldet.
import { existsSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  FRAME_CONFIG,
  areaFilesOf,
  frameConfig,
  judgeFrameImports,
  judgeStoreImporters,
  parseList,
  readFrameLists
} from '../../scripts/lib/app-frame.mjs'
import { boundaryViolations, probe } from './proben'
import {
  NEUTRAL_INTO_AREA,
  brokenEntries,
  frameIntoUnlisted,
  neutralIntoArea,
  readClasses,
  readImports,
  type Imports
} from './rahmen-liste'

const classes = readClasses()
const imports = readImports()
const lists = readFrameLists()
const allowed = [...lists.values()].flatMap(({ lines }) => lines)
/** Eine Liste mit diesen Einträgen und der passenden Zahl. */
const listOf = (...lines: string[]) => parseList([`Zeilen: ${lines.length}`, ...lines].join('\n'))

const renderer = (path: string) => `src/renderer/src/${path}`
const view = renderer('stores/view.ts')
const busy = renderer('composables/use-busy.ts')
const sessions = renderer('stores/sessions.ts')
/** Nur dieser eine Import, unabhängig vom Stand des Repos. */
const onlyImport = (from: string, to: string): Imports => new Map([[from, [to]]])

describe('Liste für Rahmen und gemeinsam (oberflaechen-architektur/16)', () => {
  it('nennt nur Stores, Composables und Dialoge, die es gibt, jede Datei einmal', () => {
    expect(brokenEntries(classes, new Set(imports.keys()))).toEqual([])
  })

  it('nennt aus src/shared nur neutrale Module und Ordner, die es gibt', () => {
    expect(classes.neutralShared.filter((entry) => !existsSync(entry))).toEqual([])
  })

  it('lässt keine gemeinsame oder andere neutrale Datei der Oberfläche einen Bereich importieren', () => {
    expect(neutralIntoArea(classes, imports)).toEqual([])
  })

  it('nimmt davon nur Dateien aus, die wirklich einen Bereich importieren', () => {
    const needed = new Set(neutralIntoArea(classes, imports, new Set()).map((entry) => entry.split(' → ')[0]))
    expect([...NEUTRAL_INTO_AREA].filter((file) => !needed.has(file))).toEqual([])
  })

  it('lässt den Rahmen nur gelistete Stores und Composables importieren oder was auf der Ausgangsliste steht', () => {
    expect(frameIntoUnlisted(classes, imports).filter((entry) => !allowed.includes(entry))).toEqual([])
  })

  it('führt nur Importe, die es noch gibt, und keinen anderen, je Liste so viele Zeilen wie ihre Zahl', () => {
    const { exit, message } = judgeFrameImports(frameIntoUnlisted(classes, imports), lists)
    expect(exit, message).toBe(0)
  })

  it('nennt als Fachdatei im Ordner des Rahmens nur Dateien, die dort noch liegen', () => {
    const inFrame = /^src\/renderer\/src\/(components\/(frame|extensions|ui|start|setup|search)|frame)\//
    expect(areaFilesOf(lists).filter((file) => !existsSync(file) || !inFrame.test(file))).toEqual([])
  })

  it('führt jeden Import auf höchstens einer Ausgangsliste', () => {
    expect(allowed.filter((entry, index) => allowed.indexOf(entry) !== index)).toEqual([])
  })
})

describe('Die Prüfung der Liste erkennt', () => {
  it('eine gelistete Datei, die fehlt, doppelt steht oder nicht unter die Liste fällt', () => {
    const missing = renderer('stores/gibt-es-nicht.ts')
    const outside = renderer('frame/layout.ts')
    const broken = { frame: [view, missing, outside], common: [view] }
    expect(brokenEntries(broken, new Set([view, outside]))).toEqual([missing, outside, view])
  })

  it.each([
    ['einen Store ohne Klasse', sessions],
    ['eine Komponente', renderer('components/sessions/SessionTile.vue')],
    ['einen Dialog ohne Klasse', renderer('components/dialogs/NewSessionDialog.vue')],
    ['ein reines Modul', renderer('sessions/status.ts')],
    ['den Renderer-Teil einer Erweiterung', renderer('plugins/git/index.ts')],
    ['ein Fachmodul aus shared', 'src/shared/workflow/model.ts'],
    ['das Fachmodul der Sessions aus shared', 'src/shared/session.ts'],
    ['den Dialog einer neuen Session aus shared', 'src/shared/new-session.ts'],
    ['ein Fachmodul von Git aus shared', 'src/shared/git/worktrees.ts'],
    ['ein Fachmodul der Konten aus shared', 'src/shared/accounts/instance.ts'],
    ['den Vertrag eines Bereichs aus shared', 'src/shared/contract/workflow-runs.ts']
  ])('eine gemeinsame Datei, die %s eines Bereichs importiert', (_name, target) => {
    expect(neutralIntoArea(classes, onlyImport(busy, target))).toEqual([`${busy} → ${target}`])
  })

  it.each(['util/umweg.ts', 'menus/umweg.ts', 'errors/umweg.ts', 'app/umweg.ts', 'plugins/leaving.ts'])(
    'einen Umweg über eine neutrale Datei in einen Bereich: %s',
    (path) => {
      const status = renderer('sessions/status.ts')
      const found = neutralIntoArea(classes, onlyImport(renderer(path), status))
      expect(found).toEqual([`${renderer(path)} → ${status}`])
    }
  )

  // Die erste Fachdatei der Listen; ist die letzte umgezogen, entfällt der Fall.
  it.each(areaFilesOf(lists).slice(0, 1))(
    'eine neutrale Datei, die eine Fachdatei des Rahmens importiert: %s',
    (areaFile) => {
      const from = renderer('util/umweg.ts')
      expect(neutralIntoArea(classes, onlyImport(from, areaFile))).toEqual([`${from} → ${areaFile}`])
    }
  )

  it('nur die benannten Ausnahmen dürfen einen Bereich importieren', () => {
    for (const file of [renderer('main.ts'), renderer('plugins/index.ts')])
      expect(neutralIntoArea(classes, onlyImport(file, sessions))).toEqual([])
    expect(NEUTRAL_INTO_AREA.size).toBe(2)
  })

  it('eine neutrale Datei darf Rahmen, Gemeinsames und Module für alle importieren', () => {
    const free = [
      view,
      renderer('util/latest.ts'),
      renderer('frame/layout.ts'),
      renderer('components/ui/ErrorDetails.vue'),
      'src/shared/settings.ts',
      'src/shared/plugins/define.ts',
      'src/shared/contract/index.ts'
    ]
    for (const from of [busy, renderer('util/umweg.ts')])
      for (const target of free) expect(neutralIntoArea(classes, onlyImport(from, target))).toEqual([])
  })

  it.each([
    'App.vue',
    'components/frame/MainPages.vue',
    'components/start/StartPage.vue',
    'components/dialogs/ConfirmDialog.vue',
    'components/sessions/BackgroundStatus.vue',
    'frame/layout.ts',
    'stores/view.ts',
    'composables/use-tab-names.ts'
  ])('einen neuen Import aus dem Rahmen in einen Store ohne Klasse: %s', (path) => {
    const unlisted = renderer('stores/inbox.ts')
    const found = frameIntoUnlisted(classes, onlyImport(renderer(path), unlisted))
    expect(found).toEqual([`${renderer(path)} → ${unlisted}`])
  })
})

describe('Der Vergleich mit den Ausgangslisten', () => {
  const terminals = `${renderer('App.vue')} → ${renderer('stores/terminals.ts')}`
  const costs = `${renderer('App.vue')} → ${renderer('components/costs/CostsPage.vue')}`

  it('ist zufrieden, wenn beide gleich sind; eine Fachdatei ohne Pfeil ist kein Import', () => {
    const { exit } = judgeFrameImports([terminals], new Map([['terminal', listOf(renderer('frame/x.ts'), terminals)]]))
    expect(exit).toBe(0)
  })

  it('meldet einen neuen Import ohne Zeile', () => {
    const { exit, added, orphaned, message } = judgeFrameImports(
      [terminals, costs],
      new Map([['terminal', listOf(terminals)]])
    )
    expect({ exit, added, orphaned }).toEqual({ exit: 1, added: [costs], orphaned: [] })
    expect(message).toContain(`Neuer Import des App-Rahmens in einen Bereich (1)`)
    expect(message).toContain(costs)
  })

  it('meldet eine verwaiste Zeile mit der Datei, aus der sie zu streichen ist', () => {
    const { exit, added, message } = judgeFrameImports(
      [terminals],
      new Map([
        ['terminal', listOf(terminals)],
        ['costs', listOf(costs)]
      ])
    )
    expect({ exit, added }).toEqual({ exit: 1, added: [] })
    expect(message).toContain('die Zeile streichen (1)')
    expect(message).toContain(`scripts/quality/app-frame/imports/costs.txt: ${costs}`)
  })

  it('meldet an den echten Listen einen gelösten Import und einen neuen', () => {
    // Die Listen als Fund, nicht die Importe: Ein neuer Import im Repo macht nur die Tests oben rot.
    const rows = allowed.filter((line) => line.includes(' → '))
    const solved = rows.slice(0, 1)
    const fresh = `${renderer('components/frame/Probe.vue')} → ${renderer('components/costs/CostsPage.vue')}`
    const { exit, added, orphaned } = judgeFrameImports([...rows.slice(1), fresh], lists)
    expect({ exit, added, orphaned: orphaned.map(({ line }) => line) }).toEqual({
      exit: 1,
      added: [fresh],
      orphaned: solved
    })
  })
})

describe.each([
  { folder: 'imports', judge: judgeFrameImports },
  { folder: 'store-importers', judge: judgeStoreImporters }
])('Die Zahl in der ersten Zeile einer Liste ($folder)', ({ folder, judge }) => {
  const entry = (name: string) => `${renderer(`${name}.ts`)} → ${view}`
  const [a, b, c] = [entry('a'), entry('b'), entry('c')]
  const file = (area: string) => `scripts/quality/app-frame/${folder}/${area}.txt`
  const importsOf = (lines: string[]) => lines.filter((line) => line.includes(' → '))
  /** Das Urteil über `costs.txt` mit diesem Text; jeder Eintrag hat seinen Import. */
  const judged = (text: string) => {
    const list = parseList(text)
    return judge(importsOf(list.lines), new Map([['costs', list]]))
  }

  it('ist zufrieden, wenn sie stimmt, auch mit Zeilenenden von Windows', () => {
    expect(judged(`Zeilen: 2\n${a}\n${b}\n`)).toMatchObject({ exit: 0, miscounts: [] })
    expect(judged(`Zeilen: 2\r\n${a}\r\n${b}\r\n`)).toMatchObject({ exit: 0, miscounts: [] })
  })

  it('meldet eine Zeile zu viel, auch wenn es ihren Import gibt', () => {
    const { exit, added, orphaned, message } = judged(`Zeilen: 2\n${a}\n${b}\n${c}\n`)
    expect({ exit, added, orphaned }).toEqual({ exit: 1, added: [], orphaned: [] })
    expect(message).toContain(`${file('costs')}: 3 statt 2 Zeilen. Die Listen werden nur kürzer`)
  })

  it('meldet eine Zeile zu wenig und nennt die Zahl, auf die zu senken ist', () => {
    const { exit, message } = judged(`Zeilen: 3\n${a}\n${b}\n`)
    expect(exit).toBe(1)
    expect(message).toContain(`${file('costs')}: 2 statt 3 Zeilen, also gestrichen: die Zahl in der ersten Zeile auf 2`)
  })

  it.each([
    ['fehlt', ''],
    ['keine Ziffern hat', 'Zeilen: zwei\n'],
    ['anders geschrieben ist', '# 2 Zeilen\n'],
    ['negativ ist', 'Zeilen: -2\n']
  ])('meldet eine Zahl, die %s, und verliert dabei keinen Eintrag', (_name, head) => {
    const { exit, orphaned, message } = judged(`${head}${a}\n${b}\n`)
    expect({ exit, orphaned }).toEqual({ exit: 1, orphaned: [] })
    expect(message).toContain(`${file('costs')}: Die Zahl fehlt oder ist unlesbar: „Zeilen: 2“ als erste Zeile`)
  })

  it.each(['', 'Zeilen: 0\n', 'Zeilen: 1\n'])('verlangt, eine leere Liste zu löschen: %j', (text) => {
    const { exit, message } = judged(text)
    expect(exit).toBe(1)
    expect(message).toContain(`${file('costs')}: Die Liste ist leer: die Datei löschen.`)
  })

  it('meldet einen Tausch: eine Zeile gestrichen und gezählt, auf einer anderen Liste eine neu', () => {
    const swapped = new Map([
      ['costs', parseList(`Zeilen: 1\n${a}\n`)],
      ['sessions', parseList(`Zeilen: 1\n${b}\n${c}\n`)]
    ])
    const { exit, added, orphaned, miscounts } = judge([a, b, c], swapped)
    expect({ exit, added, orphaned }).toEqual({ exit: 1, added: [], orphaned: [] })
    expect(miscounts).toEqual([expect.stringContaining(`${file('sessions')}: 2 statt 1 Zeilen`)])
  })
})

describe.each([
  { folder: 'imports', judge: judgeFrameImports },
  {
    folder: 'store-importers',
    judge: (found: string[], given: Parameters<typeof judgeStoreImporters>[1]) =>
      judgeStoreImporters(found, given, false)
  }
])('Eine neue Liste oder Zeile in $folder', ({ folder, judge }) => {
  const [listed, fresh] = [`${renderer('a.ts')} → ${view}`, `${renderer('neu.ts')} → ${view}`]
  const file = (area: string) => `scripts/quality/app-frame/${folder}/${area}.txt`

  it.each(['neuer-bereich', 'Costs', 'costs ', 'costs-2', '.costs', ''])(
    'ist rot, wenn die Datei keine erlaubte ist, auch mit richtiger Zahl und echtem Import: „%s.txt“',
    (name) => {
      const given = new Map([
        ['costs', listOf(listed)],
        [name, listOf(fresh)]
      ])
      const { exit, added, orphaned, miscounts, flaws, message } = judge([listed, fresh], given)
      // Der Import bleibt neu: Eine fremde Liste deckt ihn nicht.
      expect({ exit, added, orphaned, miscounts }).toEqual({ exit: 1, added: [fresh], orphaned: [], miscounts: [] })
      expect(flaws).toEqual([expect.stringContaining(`${file(name)}: Eine neue Liste darf nicht dazukommen`)])
      expect(message).toContain(flaws[0])
      expect(message).toContain('gehört der Name in scripts/lib/app-frame.mjs und braucht eine Entscheidung')
    }
  )

  it('lässt einen erlaubten Namen ohne Datei zu: Ein Umzug löscht seine Liste und ändert sonst nichts', () => {
    const { exit, missing, message } = judge([listed], new Map([['costs', listOf(listed)]]))
    expect(exit).toBe(0)
    expect(missing).toContain(file('terminal'))
    expect(message).not.toContain('terminal.txt')
    expect(judge([], new Map()).exit).toBe(0)
  })

  it('nennt neben einem Import ohne Zeile die fehlenden Listen: Er kann von einer gelöschten stammen', () => {
    const { added, message } = judge([listed, fresh], new Map([['costs', listOf(listed)]]))
    expect(added).toEqual([fresh])
    expect(message).toContain('Diese Listen gibt es nicht. Stand ein Import von oben auf einer davon')
    expect(message).toContain(`\n  ${file('terminal')}\n`)
    expect(message).not.toContain('costs.txt')
  })

  it.each([
    ['eine zweite Zahl', 'Zeilen: 2'],
    ['einen Kommentar', '# geplant'],
    ['einen eingerückten Eintrag', ` ${fresh}`],
    ['einen groß geschriebenen Pfad', fresh.replace('src/', 'Src/')],
    ['eine Zeile aus Leerraum', '  ']
  ])('meldet %s als Zeile, die kein Eintrag ist, und zählt sie nicht mit', (_name, stray) => {
    const given = new Map([['costs', parseList(`Zeilen: 1\n${stray}\n${listed}\n`)]])
    const { exit, miscounts, flaws } = judge([listed], given)
    expect({ exit, miscounts }).toEqual({ exit: 1, miscounts: [] })
    expect(flaws).toEqual([`${file('costs')}: Diese Zeile ist kein Eintrag, streichen: „${stray}“`])
  })

  it.each(['costs', 'terminal'])('meldet einen doppelten Eintrag, der einen Platz frei hielte: in %s', (area) => {
    const twice = area === 'costs' ? [listed, listed] : [listed]
    const given = new Map([['costs', listOf(...twice)]])
    if (area !== 'costs') given.set(area, listOf(listed))
    const { exit, miscounts, flaws } = judge([listed], given)
    expect({ exit, miscounts }).toEqual({ exit: 1, miscounts: [] })
    expect(flaws).toEqual([`${file(area)}: Dieser Eintrag steht schon auf einer Liste, streichen: ${listed}`])
  })
})

describe('Die Zone des Rahmens (fallow, .fallowrc.frame.jsonc)', { timeout: 30_000 }, () => {
  const pages = renderer('components/frame/Probe.vue')
  // Die erste Fachdatei der Listen, nicht eine mit Namen: Ihr Umzug bricht den Test nicht, auch nicht der letzte.
  const areaFiles = areaFilesOf(lists).slice(0, 1)
  const component = renderer('components/costs/Probe.vue')
  const sources = [
    ...['frame', 'ui', 'start', 'setup', 'search', 'extensions'].map((folder) =>
      renderer(`components/${folder}/Probe.vue`)
    ),
    renderer('App.vue'),
    renderer('frame/probe.ts'),
    renderer('components/dialogs/AskDialog.vue'),
    renderer('components/sessions/BackgroundStatus.vue'),
    view,
    renderer('composables/use-tab-names.ts'),
    ...areaFiles
  ]
  const forbidden: [string, string][] = [
    ...sources.map((from): [string, string] => [from, component]),
    [pages, renderer('sessions/probe.ts')],
    [pages, probe.store],
    [pages, probe.composable],
    [pages, 'src/shared/git/probe.ts'],
    [pages, renderer('components/dialogs/NewSessionDialog.vue')],
    ...areaFiles.map((areaFile): [string, string] => [pages, areaFile])
  ]
  const free: [string, string][] = [
    [pages, view],
    [pages, busy],
    [pages, renderer('util/probe.ts')],
    [pages, renderer('plugins/index.ts')],
    [pages, 'src/shared/plugins/probe.ts'],
    ...areaFiles.map((areaFile): [string, string] => [areaFile, pages]),
    [component, pages],
    [component, probe.store]
  ]
  let found: string[] = []

  beforeAll(() => {
    const tree: Record<string, string[]> = {}
    for (const [from, to] of [...forbidden, ...free]) tree[from] = [...(tree[from] ?? []), to]
    found = boundaryViolations(tree, FRAME_CONFIG, frameConfig())
  })

  it.each(forbidden)('meldet %s → %s', (from, to) => {
    expect(found).toContain(`${from} → ${to}`)
  })

  it('meldet nichts sonst: Rahmen, Gemeinsames, Neutrales und Importe eines Bereichs gehen durch', () => {
    expect(found).toEqual(forbidden.map(([from, to]) => `${from} → ${to}`).sort())
  })
})
