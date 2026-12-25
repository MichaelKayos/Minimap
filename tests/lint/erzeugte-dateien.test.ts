import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { COLLECTING, GENERATED_ROOTS } from '../../scripts/lib/generated-files.mjs'

// Erzeugte Dateien haben feste Orte (infrastructure/40): Git und die Prüfwerkzeuge lassen dieselben Ordner aus, und
// ENVIRONMENT.md nennt jeden. Ein Protokoll im Repository ist immer ein Versehen, denn .gitignore verbirgt es nicht mehr.
const read = (path: string) => readFileSync(path, 'utf8')
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean)
const missing = (covered: (folder: string) => boolean) => GENERATED_ROOTS.filter((folder) => !covered(folder))

describe('Ordner mit erzeugten Dateien', () => {
  it('lässt Git aus', () => {
    const probes = GENERATED_ROOTS.map((folder) => `${folder}/probe.txt`)
    expect(git('check-ignore', '--no-index', ...probes)).toEqual(probes)
  })

  it('lassen oxlint, oxfmt, ESLint und Stryker aus', async () => {
    const oxlint: string[] = JSON.parse(read('.oxlintrc.json')).ignorePatterns
    expect(missing((folder) => oxlint.includes(`${folder}/**`))).toEqual([])

    const oxfmt: string[] = JSON.parse(read('.oxfmtrc.json')).ignorePatterns
    const wide = (folder: string) => oxfmt.includes(`${folder.split('-')[0]}*/**`)
    expect(missing((folder) => oxfmt.includes(`${folder}/**`) || wide(folder))).toEqual([])

    const eslint = /^\s+'(out .*)'$/m.exec(read('eslint.config.js'))?.[1]?.split(' ') ?? []
    expect(missing((folder) => eslint.includes(folder))).toEqual([])

    const stryker = read('stryker.config.mjs')
    expect(missing((folder) => stryker.includes(`'/${folder}'`))).toEqual([])
  })

  it('stehen in ENVIRONMENT.md', () => {
    const table = read('ENVIRONMENT.md')
    expect(missing((folder) => table.includes(`\`${folder}/`))).toEqual([])
    expect(COLLECTING.filter(({ path }) => !table.includes(`\`${path}/\``))).toEqual([])
  })
})

it('hat kein Protokoll im Repository', () => {
  expect(git('ls-files', '*.log')).toEqual([])
})
