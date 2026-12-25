// Probe „Entfernen“ (erweiterungen/22): Liste der eigenen Dateien, Bearbeiten der drei Listen in beiden Formen, `uses`
// transitiv, Zuordnung der Fehler und der Lauf in einer Wegwerf-Kopie des Mini-Projekts
// fixtures/erweiterungen/entfernen-probe/ (LIESMICH.txt dort).
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { corePlugins } from '@src/shared/plugins'
import {
  CONTRACT_LIST,
  MESSAGES_LIST,
  isFixed,
  listedIds,
  PLUGIN_LISTS,
  SHARED_LIST
} from '../../../scripts/lib/plugin-removal-ids.mjs'
import { probeRemoval, releaseJunction, reportLines } from '../../../scripts/lib/plugin-removal-run.mjs'
import {
  foreignErrors,
  ownFiles,
  readRemovalList,
  toleratedFiles,
  usesOf,
  withoutPlugin,
  withUsers
} from '../../../scripts/lib/plugin-removal.mjs'

const repo = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = join(repo, 'fixtures', 'erweiterungen', 'entfernen-probe')
const read = (root: string, path: string): string => readFileSync(join(root, path), 'utf8')
const coreIds = corePlugins.map(({ id }) => id)

/** Text oder Grund; im Test muss es Text sein. */
const textOf = (result: { text: string } | { reason: string }): string => {
  if ('reason' in result) throw new Error(result.reason)
  return result.text
}

describe('readRemovalList', () => {
  it('liest Muster und Ausnahmen, mit und ohne followUp; except fehlt: leer', () => {
    const text = JSON.stringify({
      a: { files: ['src/a/**'], except: [{ pattern: 'src/a/b.ts', why: 'Kern' }] },
      b: { files: ['src/b/**'], except: [{ pattern: 'tests/x.test.ts', why: 'fremd', followUp: '39' }] },
      c: { files: ['src/c/**'] }
    })
    const read = readRemovalList(text)
    expect('list' in read && read.list['c']?.except).toEqual([])
    expect('list' in read && read.list['b']?.except[0]?.followUp).toBe('39')
  })

  it('lehnt kaputtes JSON, leere Muster, Ausnahmen ohne Begründung und fremde Schlüssel ab', () => {
    for (const text of [
      '{',
      JSON.stringify({ a: { files: [] } }),
      JSON.stringify({ a: { files: ['x'], except: [{ pattern: 'y' }] } }),
      JSON.stringify({ a: { files: ['x'], except: [{ pattern: 'y', why: 'z', followUp: 'bald' }] } }),
      JSON.stringify({ a: { files: ['x'], extra: true } }),
      JSON.stringify({ A: { files: ['x'] } })
    ])
      expect(readRemovalList(text), text).toMatchObject({ reason: 'invalid-list' })
  })
})

describe('ownFiles und toleratedFiles', () => {
  const list = readRemovalList(read(fixture, 'scripts/quality/plugin-removal.json'))
  const entry = (id: string) => ('list' in list ? list.list[id]! : { files: [], except: [] })

  it('trifft nur Dateien, ohne die Ausnahmen ohne followUp', () => {
    expect(ownFiles(fixture, entry('verflochten'))).toEqual([
      'src/main/ipc/plugins/verflochten/index.ts',
      'src/renderer/src/plugins/verflochten/index.ts',
      'src/shared/plugins/verflochten/data.ts',
      'src/shared/plugins/verflochten/index.ts'
    ])
  })

  it('nennt die geduldeten fremden Dateien mit ihrem Ticket', () => {
    expect(toleratedFiles(fixture, entry('probe'))).toEqual([{ file: 'tests/unit/inbox-fake.test.ts', followUp: '39' }])
    expect(ownFiles(fixture, entry('probe'))).not.toContain('tests/unit/inbox-fake.test.ts')
  })
})

describe('listedIds', () => {
  it('liest aus src/shared/plugins/index.ts genau die IDs von corePlugins, in ihrer Folge', () => {
    expect(listedIds(read(repo, SHARED_LIST))).toEqual(coreIds)
  })

  it('liest das Array auch in einem Aufruf (checkedPlugins([...])) und überliest Kommentare', () => {
    expect(listedIds(read(fixture, SHARED_LIST))).toEqual(['probe', 'verflochten', 'nutzer'])
    expect(listedIds('export const andere = []')).toBeUndefined()
  })

  it('nimmt eine Typangabe vor dem `=` nicht als Liste, Klammern in Kommentaren zählen nicht', () => {
    const text = [
      "import { aPlugin } from './a'",
      "import { bPlugin } from './b'",
      'export const corePlugins: readonly Plugin[] = [',
      '  aPlugin, // früher [cPlugin]',
      '  /* ] */ bPlugin',
      ']'
    ].join('\n')
    expect(listedIds(text)).toEqual(['a', 'b'])
  })
})

describe('isFixed', () => {
  it("erkennt eine feste Erweiterung an `switch: 'fixed'` in ihren Daten, nicht in einem Kommentar", () => {
    expect(isFixed(read(repo, 'src/shared/plugins/git/index.ts'))).toBe(true)
    expect(isFixed(read(repo, 'src/shared/plugins/canvas/index.ts'))).toBe(false)
    expect(isFixed("definePlugin({ id: 'a' }) // switch: 'fixed'")).toBe(false)
  })
})

describe('withoutPlugin', () => {
  it('nimmt aus den drei echten Listen je ID Import und Eintrag, der Rest bleibt', () => {
    for (const path of PLUGIN_LISTS)
      for (const id of coreIds) {
        const before = read(repo, path)
        const after = textOf(withoutPlugin(before, id))
        expect(after, `${path} ${id}`).not.toContain(`from './${id}'`)
        for (const other of coreIds.filter((one) => one !== id)) expect(after).toContain(`from './${other}'`)
        // Import und Einträge: die Länge wächst mit dem Namen der Bindung (`extensionDevelopmentRenderer`).
        expect(before.length - after.length).toBeLessThan(80 + 3 * id.length)
      }
  })

  it('nimmt aus der Liste samt Vertrag je ID Import aus `./<id>/contract` und Eintrag, der Rest bleibt', () => {
    const before = read(repo, CONTRACT_LIST)
    for (const id of coreIds) {
      const after = textOf(withoutPlugin(before, id))
      expect(after, id).not.toContain(`from './${id}/contract'`)
      for (const other of coreIds.filter((one) => one !== id)) expect(after).toContain(`from './${other}/contract'`)
    }
  })

  it('nimmt aus der Liste der Texte je ID Import aus `./<id>/messages` und Eintrag, der Rest bleibt', () => {
    const before = read(repo, MESSAGES_LIST)
    const bindings = (text: string) => text.match(/\b\w+Messages\b/g) ?? []
    for (const id of coreIds) {
      const after = textOf(withoutPlugin(before, id))
      expect(after, id).not.toContain(`from './${id}/messages'`)
      // Import und Eintrag nennen die Bindung je einmal.
      expect(bindings(before).length - bindings(after).length, id).toBe(2)
      for (const other of coreIds.filter((one) => one !== id)) expect(after).toContain(`from './${other}/messages'`)
    }
  })

  it('Array in einem Aufruf: Import und Element weg, sonst gleich', () => {
    const after = textOf(withoutPlugin(read(fixture, SHARED_LIST), 'verflochten'))
    expect(after).toBe(
      read(fixture, SHARED_LIST)
        .replace("import { verflochtenPlugin } from './verflochten'\n", '')
        .replace('  // Zwischen zwei Einträgen ein Kommentar.\n  verflochtenPlugin,\n', '')
    )
  })

  it('Array: das letzte Element samt Komma davor bleibt gültig', () => {
    const after = textOf(withoutPlugin(read(fixture, PLUGIN_LISTS[1]!), 'nutzer'))
    expect(after).toContain('export const mainPlugins = [probeMain, verflochtenMain] as const')
  })

  it('Objekt-Literal nach id (erweiterungen/19), Schlüssel mit und ohne Anführungszeichen', () => {
    const text = read(fixture, PLUGIN_LISTS[2]!)
    const after = textOf(withoutPlugin(textOf(withoutPlugin(text, 'verflochten')), 'probe'))
    expect(after).not.toMatch(/probe|verflochten/)
    expect(after).toContain('  nutzer: nutzerRenderer\n} as const')
  })

  it('Objekt-Literal: ein Schlüssel gleich der id mit fremdem Wert bleibt', () => {
    const text = "import { aPart } from './a'\nexport const parts = { a: aPart, b: { a: 1 } }\n"
    expect(textOf(withoutPlugin(text, 'a'))).toBe('export const parts = { b: { a: 1 } }\n')
  })

  it('ohne Import oder ohne Eintrag: list-entry-missing', () => {
    expect(withoutPlugin('export const corePlugins = [a]', 'a')).toEqual({ reason: 'list-entry-missing' })
    expect(withoutPlugin("import { a } from './a'\nexport const corePlugins = []", 'a')).toEqual({
      reason: 'list-entry-missing'
    })
  })
})

describe('usesOf und withUsers', () => {
  it('liest uses aus den echten Daten je ID wie corePlugins', () => {
    const plugins: readonly { id: string; uses?: readonly string[] }[] = corePlugins
    for (const { id, uses = [] } of plugins)
      expect(usesOf(read(repo, `src/shared/plugins/${id}/index.ts`)), id).toEqual({ uses: [...uses] })
  })

  it('liest uses auch mit as const; kein Literal-Array: uses-unreadable', () => {
    expect(usesOf(read(fixture, 'src/shared/plugins/nutzer/index.ts'))).toEqual({ uses: ['probe'] })
    expect(usesOf('definePlugin({ id: "a", uses: andere })')).toEqual({ reason: 'uses-unreadable' })
    expect(usesOf('definePlugin({ id: "a", uses: ["b", x] })')).toEqual({ reason: 'uses-unreadable' })
  })

  it('nimmt jede nutzende Erweiterung transitiv mit, in der Folge der Liste', () => {
    const usesById = { a: [], b: ['a'], c: ['b'], d: [] }
    expect(withUsers('a', usesById, ['d', 'c', 'b', 'a'])).toEqual(['c', 'b', 'a'])
    expect(withUsers('d', usesById, ['a', 'b', 'c', 'd'])).toEqual(['d'])
  })
})

describe('foreignErrors', () => {
  it('ordnet die Fehlerzeilen von tsc mit --pretty false ihren Dateien zu', () => {
    const output = [
      "src/a.ts(1,2): error TS2307: Cannot find module './x'.",
      'src\\b.ts(3,4): error TS2304: Cannot find name y.',
      "src/a.ts(5,6): error TS2307: Cannot find module './z'.",
      '  Fortsetzung einer Meldung',
      'Found 3 errors.'
    ].join('\r\n')
    expect(foreignErrors(output)).toEqual([
      { file: 'src/a.ts', lines: [expect.stringContaining('(1,2)'), expect.stringContaining('(5,6)')] },
      { file: 'src/b.ts', lines: [expect.stringContaining('TS2304')] }
    ])
  })
})

describe('releaseJunction', () => {
  it('löst die Junction, ihr Ziel bleibt; ohne node_modules ist nichts zu tun', () => {
    const dir = mkdtempSync(join(tmpdir(), 'minimap-junction-'))
    try {
      mkdirSync(join(dir, 'ziel'))
      writeFileSync(join(dir, 'ziel', 'marker'), 'bleibt')
      mkdirSync(join(dir, 'kopie'))
      expect(releaseJunction(join(dir, 'kopie'))).toEqual({ ok: true })
      symlinkSync(join(dir, 'ziel'), join(dir, 'kopie', 'node_modules'), 'junction')
      expect(releaseJunction(join(dir, 'kopie'))).toEqual({ ok: true })
      expect(existsSync(join(dir, 'kopie', 'node_modules'))).toBe(false)
      expect(readFileSync(join(dir, 'ziel', 'marker'), 'utf8')).toBe('bleibt')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('ein anderer Fehler als ENOENT meldet cleanup-failed, statt die Kopie freizugeben', () => {
    expect(releaseJunction('kein\u0000pfad')).toEqual({
      reason: 'cleanup-failed',
      out: join('kein\u0000pfad', 'node_modules')
    })
  })
})

describe('Lauf in der Wegwerf-Kopie', { timeout: 120_000 }, () => {
  let root = ''
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: root, encoding: 'utf8' })
  // Ein eigenes Verzeichnis für die Kopien dieses Laufs: Eine echte Probe nebenan zählt nicht mit.
  let tmp = ''
  const copies = (): string[] => readdirSync(tmp)

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'minimap-probe-test-'))
    tmp = mkdtempSync(join(tmpdir(), 'minimap-probe-kopien-'))
    cpSync(fixture, root, { recursive: true })
    git('init', '-q')
    writeFileSync(join(root, '.git', 'info', 'exclude'), 'node_modules/\n')
    git('add', '.')
    git('-c', 'user.name=Probe', '-c', 'user.email=probe@example.invalid', 'commit', '-qm', 'Probe')
    // Ein Wegwerf-node_modules mit Marker, nie das echte: Die Junction der Kopie zeigt hierher.
    mkdirSync(join(root, 'node_modules'))
    writeFileSync(join(root, 'node_modules', 'marker'), 'bleibt')
  })

  afterAll(() => {
    rmSync(root, { recursive: true, force: true })
    rmSync(tmp, { recursive: true, force: true })
  })

  const probe = async (id: string) => {
    const log: string[] = []
    const result = await probeRemoval({ root, tools: repo, id, log: (text) => log.push(text), tmp })
    // Danach: keine Kopie mehr, kein weiterer Worktree, Marker und Arbeitsbaum unverändert.
    expect(copies()).toEqual([])
    expect(git('worktree', 'list').trim().split('\n')).toHaveLength(1)
    expect(readFileSync(join(root, 'node_modules', 'marker'), 'utf8')).toBe('bleibt')
    expect(git('status', '--porcelain')).toBe('')
    return { result, log }
  }

  it('probe: grün, nutzer (uses) geht mit, der fremde Test ist geduldet und gelöscht', async () => {
    const { result, log } = await probe('probe')
    expect(result).toEqual({
      ok: true,
      removed: ['probe', 'nutzer'],
      tolerated: [{ file: 'tests/unit/inbox-fake.test.ts', followUp: '39' }]
    })
    expect(log.join('')).toContain('tests/e2e/tsconfig.e2e.json')
    expect(reportLines('probe', result)).toEqual([
      'Probe „Entfernen“: probe (mit: nutzer)',
      'geduldet bis 39: 1 Dateien',
      'grün: keine fremde Datei bricht'
    ])
  })

  it('verflochten: die fremde Datei bricht unter tsconfig.web.json, die Ausgabe nennt Datei und Prüfung', async () => {
    const { result } = await probe('verflochten')
    expect(result).toMatchObject({
      reason: 'foreign-errors',
      byCheck: [{ check: 'tsconfig.web.json', files: [{ file: 'src/renderer/src/fremd.ts' }] }]
    })
    const lines = reportLines('verflochten', result)
    expect(lines[1]).toMatch(/^tsconfig\.web\.json \(.*vue-tsc.*\): 1 fremde Dateien$/)
    expect(lines[2]).toBe('  src/renderer/src/fremd.ts')
  })

  it('eine unbekannte ID legt keine Kopie an', async () => {
    const { result } = await probe('fehlt')
    expect(result).toEqual({ reason: 'unknown-id' })
    expect(reportLines('fehlt', result)[1]).toMatch(/^FEHLER \(unknown-id\)/)
  })
})

describe('CLI', () => {
  it('--list gibt die IDs aus corePlugins ohne die festen als JSON aus', () => {
    const out = execFileSync(process.execPath, [join(repo, 'scripts/quality/plugin-removal.mjs'), '--list'], {
      encoding: 'utf8'
    })
    expect(JSON.parse(out)).toEqual(coreIds.filter((id) => id !== 'git'))
    expect(existsSync(join(repo, 'scripts/quality/plugin-removal.json'))).toBe(true)
  })
})
