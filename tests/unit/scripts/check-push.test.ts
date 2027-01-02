// `npm run check:push` (infrastructure/31): welche Prüfungen zu welchen geänderten Dateien laufen.
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RULE_TESTS, batches, checkPushLanes, checkPushOptions } from '../../../scripts/lib/check-push.mjs'

const lanes = (changed: string[], gone: string[] = []) =>
  checkPushLanes('node', '/r', '/npm-cli.js', changed, (file) => !gone.includes(file), { full: true })
const steps = (changed: string[], gone?: string[]) => lanes(changed, gone).flat(2)
const eslintFiles = (changed: string[], gone?: string[]) =>
  steps(changed, gone)
    .filter(({ name }) => name.startsWith('ESLint'))
    .map(({ args }) => args.slice(args.indexOf('--no-warn-ignored') + 1))

describe('checkPushLanes', () => {
  it('fährt in der Vorgabe weder Typprüfung, quality:static noch Build, auch nach einer Änderung am Einstieg', () => {
    const light = checkPushLanes('node', '/r', '/npm-cli.js', ['src/renderer/src/main.ts'], () => true)
    expect(light.flat(2).map(({ name }) => name)).toEqual([
      'ESLint (geänderte Dateien)',
      'Regeltests (feste Texte, Typenpaket, Liste der Kern-Erweiterungen, ADR-Nummern, erzeugte Dateien, App-Rahmen)',
      'npm run format:check',
      'npm run kit:check',
      'oxlint'
    ])
  })

  it('lässt auf einem kleinen Rechner nur oxlint aus, auch mit `--voll` (infrastructure/45)', () => {
    const namesOf = (options: { full: boolean; small: boolean }) =>
      checkPushLanes('node', '/r', '/npm-cli.js', ['src/main/a.ts'], () => true, options)
        .flat(2)
        .map(({ name }) => name)
    for (const full of [false, true]) {
      const all = namesOf({ full, small: false })
      expect(all).toContain('oxlint')
      expect(namesOf({ full, small: true })).toEqual(all.filter((name) => name !== 'oxlint'))
    }
  })

  it('prüft mit `--voll` ohne Änderung alles, was über das ganze Repo läuft, ohne ESLint und Budget', () => {
    expect(steps([]).map(({ name }) => name)).toEqual([
      'npm run typecheck',
      'Regeltests (feste Texte, Typenpaket, Liste der Kern-Erweiterungen, ADR-Nummern, erzeugte Dateien, App-Rahmen)',
      'npm run format:check',
      'npm run kit:check',
      'oxlint',
      'npm run quality:static'
    ])
  })

  it('fährt unter den Regeltests auch die Ausgangslisten des App-Rahmens', () => {
    const rules = steps([]).find(({ name }) => name.startsWith('Regeltests'))
    expect(rules?.args).toEqual(expect.arrayContaining(RULE_TESTS))
    expect(RULE_TESTS).toContain('tests/lint/rahmen-liste.test.ts')
    expect(RULE_TESTS).toContain('tests/lint/importeure-der-rahmen-stores.test.ts')
  })

  it('gibt ESLint nur geänderte Quelldateien, die es noch gibt', () => {
    const changed = [
      'src/main/a.ts',
      'src/renderer/B.vue',
      'scripts/c.mjs',
      'eslint.config.js',
      'e.cjs',
      'f.d.mts',
      'docs/d.md',
      'weg.ts'
    ]
    expect(eslintFiles(changed, ['weg.ts'])).toEqual([
      ['src/main/a.ts', 'src/renderer/B.vue', 'scripts/c.mjs', 'eslint.config.js', 'e.cjs', 'f.d.mts']
    ])
  })

  it('teilt viele Dateien auf mehrere benannte ESLint-Schritte, jeder ein eigenes Glied', () => {
    const many = Array.from({ length: 1000 }, (_, index) => `src/main/${'x'.repeat(40)}${index}.ts`)
    expect(eslintFiles(many).flat()).toEqual(many)
    const parts = lanes(many)
      .flat()
      .filter(([step]) => step?.name.startsWith('ESLint'))
    expect(parts.length).toBeGreaterThan(1)
    expect(parts.every((chain) => chain.length === 1)).toBe(true)
    expect(parts[0]?.[0]?.name).toBe(`ESLint (geänderte Dateien, Teil 1 von ${parts.length})`)
  })

  it.each([
    'src/renderer/src/main.ts',
    'src/shared/brands.ts',
    'package.json',
    'package-lock.json',
    'electron.vite.config.ts',
    '.fallowrc.jsonc',
    'scripts/quality/entry-budget.json',
    'scripts/lib/entry-budget.mjs'
  ])('baut und prüft das Einstiegsbudget nach einer Änderung an %s, auch einer gelöschten', (file) => {
    const chain = lanes([file], [file])
      .flat()
      .find((part) => part.length > 1)
    expect(chain?.map(({ name }) => name)).toEqual(['npm run build', 'npm run budget'])
  })

  it.each(['src/main/index.ts', 'tests/unit/shared/brands.test.ts', 'docs/src/shared/a.md'])(
    'lässt das Einstiegsbudget nach einer Änderung an %s aus',
    (file) => {
      expect(steps([file]).map(({ name }) => name)).not.toContain('npm run budget')
    }
  )

  it('startet die Programme aus node_modules und die Skripte über dasselbe npm', () => {
    const [typecheck] = steps([])
    expect(typecheck).toMatchObject({ file: 'node', args: ['/npm-cli.js', 'run', 'typecheck'] })
    expect(steps([]).find(({ name }) => name === 'oxlint')?.args).toEqual([
      join('/r', 'node_modules', 'oxlint', 'bin', 'oxlint')
    ])
  })
})

describe('batches', () => {
  it('bleibt je Gruppe unter der Grenze und behält Reihenfolge und Dateien', () => {
    expect(batches(['aaaa', 'bbbb', 'cccc'], 14)).toEqual([['aaaa', 'bbbb'], ['cccc']])
  })

  it('gibt einer zu langen Datei eine eigene Gruppe und lässt nichts übrig ohne Dateien', () => {
    expect(batches(['a'.repeat(20), 'b'], 10)).toEqual([['a'.repeat(20)], ['b']])
    expect(batches([])).toEqual([])
  })
})

describe('checkPushOptions', () => {
  it('misst ohne Angabe gegen main, mit `--basis=` gegen einen geprüften Stand', () => {
    expect(checkPushOptions([])).toEqual({ full: false, base: undefined, unknown: [] })
    expect(checkPushOptions(['--voll', '--basis=pr-369/stand'])).toEqual({
      ...{ full: true, base: 'pr-369/stand', unknown: [] }
    })
  })

  it('nimmt keine Basis, die fehlt oder für git eine Option wäre', () => {
    const wrong = ['--basis', '--basis=', '--basis=--output=x', '--volll']
    expect(checkPushOptions(wrong)).toEqual({ full: false, base: undefined, unknown: wrong })
  })
})
