// Zählt, was sich für die Tabelle „Numbers“ eines Fundament-Reviews zählen lässt, als Markdown.
// Aufruf: node .claude/skills/foundation-review/baseline.mjs (zählt immer ab dem Wurzelordner des Repos)
// Nur gezählt, nichts gemessen: Tests, Laufzeit, Speicher, Einstieg und fallow kommen aus `npm run check`.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim()
process.chdir(git('rev-parse', '--show-toplevel'))
const tracked = git('ls-files').split('\n')
const code = /\.(ts|vue|mjs|cjs)$/
const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '')
const lines = (file) => read(file).match(/\n/g)?.length ?? 0
const under = (folder, pattern = code) => tracked.filter((file) => file.startsWith(`${folder}/`) && pattern.test(file))
const count = (files, pattern) => files.reduce((sum, file) => sum + (read(file).match(pattern)?.length ?? 0), 0)
const filesWith = (files, pattern) => files.filter((file) => pattern.test(read(file)))
const table = (head, rows) =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n')

console.log(`Stand: ${git('rev-parse', '--short', 'HEAD')} (${git('branch', '--show-current')}), ${git('log', '-1', '--format=%cs')}\n`)

console.log('## Umfang\n')
const areas = ['src/main', 'src/shared', 'src/preload', 'src/renderer/src', 'tests/unit', 'tests/e2e', 'tests/lint', 'scripts']
console.log(
  table(
    ['Ordner', 'Dateien', 'Zeilen'],
    areas.map((area) => [area, under(area).length, under(area).reduce((sum, file) => sum + lines(file), 0)])
  )
)

console.log('\n## Größte Quelldateien (ohne Kataloge)\n')
const sources = under('src').filter((file) => !file.includes('/i18n/'))
const largest = sources.map((file) => [file, lines(file)]).sort((a, b) => b[1] - a[1])
console.log(table(['Datei', 'Zeilen'], largest.slice(0, 12)))
console.log(`\nÜber 500 Zeilen: ${largest.filter(([, size]) => size > 500).length}`)

console.log('\n## Vertrag, Grenzen, Tests\n')
const contract = under('src/shared/contract').filter((file) => !file.endsWith('/define.ts'))
const entries = (kind) => count(contract, new RegExp(`\\b${kind}\\(\\s*['"\`]`, 'g'))
const main = under('src/main', /\.ts$/)
const outsideAdapters = main.filter((file) => !/^src\/main\/(adapters|app|ipc)\//.test(file))
const electronAtRuntime = filesWith(outsideAdapters, /^import (?!type\b)[^\n]*from 'electron'/m)
const tests = under('tests', /\.test\.ts$/)
const suppressions = existsSync('eslint-suppressions.json') ? JSON.parse(read('eslint-suppressions.json')) : {}
const perRule = {}
for (const rules of Object.values(suppressions)) for (const [rule, { count: found }] of Object.entries(rules)) perRule[rule] = (perRule[rule] ?? 0) + found
const suppressed = Object.entries(perRule).map(([rule, found]) => `${rule} ${found}`).join(', ') || 'keine'
console.log(
  table(
    ['Maß', 'Wert'],
    [
      ['Einträge im Vertrag (request / message / event)', `${entries('request')} / ${entries('message')} / ${entries('event')}`],
      ['`electron` zur Laufzeit außerhalb von adapters, app, ipc', `${electronAtRuntime.length} Dateien${electronAtRuntime.length ? `: ${electronAtRuntime.join(', ')}` : ''}`],
      ['Unterdrückungen in eslint-suppressions.json', `${Object.keys(suppressions).length} Dateien; ${suppressed}`],
      ['Testdateien: main / shared / renderer / lint', ['main', 'shared', 'renderer'].map((part) => tests.filter((file) => file.startsWith(`tests/unit/${part}/`)).length).join(' / ') + ` / ${under('tests/lint', /\.test\.ts$/).length}`],
      ['davon `.ssr.test.ts`', tests.filter((file) => file.endsWith('.ssr.test.ts')).length],
      ['E2E-Spezifikationen', under('tests/e2e', /\.e2e\.mjs$/).length],
      ['`vi.mock(` (Stellen / Dateien)', `${count(tests, /\bvi\.mock\(/g)} / ${filesWith(tests, /\bvi\.mock\(/).length}`],
      ['`as unknown as` und `as never` in Tests', `${count(tests, /\bas unknown as\b/g)} / ${count(tests, /\bas never\b/g)}`],
      ['`as unknown as` in src', count(sources, /\bas unknown as\b/g)],
      ['`any`, `@ts-expect-error` oder `@ts-ignore`, `enum` in src', `${count(sources, /(:\s*any\b|\bas any\b|<any>)/g)} / ${count(sources, /@ts-(expect-error|ignore)/g)} / ${count(sources, /^\s*(export )?(const )?enum \w/gm)}`],
      ['ADRs', under('docs/adr', /\.md$/).length]
    ]
  )
)

console.log('\n## Tickets je Bereich (nicht `resolved`, `archived`, `wontfix`)\n')
const tickets = tracked.filter((file) => /^\.scratch\/[^/]+\/issues\/[^/]+\.md$/.test(file))
const byArea = {}
for (const file of tickets) {
  const text = read(file)
  const status = /^\*\*Status:\*\*\s*([\w-]+)/m.exec(text)?.[1] ?? 'ohne'
  if (['resolved', 'archived', 'wontfix'].includes(status)) continue
  const area = (byArea[file.split('/')[1]] ??= { open: 0, verify: 0, human: 0 })
  if (/^stage:\s*verify\b/m.test(text)) area.verify += 1
  else if (status === 'ready-for-human') area.human += 1
  else area.open += 1
}
console.log(
  table(
    ['Bereich', 'offen', 'in der Prüfspalte', 'für einen Menschen'],
    Object.entries(byArea).map(([area, { open, verify, human }]) => [area, open, verify, human])
  )
)
