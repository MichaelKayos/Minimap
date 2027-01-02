/** Liest frühere Hauptlinienstände in temporären Ordnern. Historischer Projektcode wird nicht ausgeführt. */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { graph } from './graph.mjs'
import { suite } from './suite.mjs'
import { archive, snapshot } from './history.mjs'
import { analyze, rules } from './analysis.mjs'

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).trim()
}
const directory = resolve(process.argv[2] ?? 'Inspector', 'Snapshots')
mkdirSync(directory, { recursive: true })
const commits = git('log', '--first-parent', '--format=%H %ct', 'HEAD')
  .split('\n')
  .map((line) => {
    const [hash, seconds] = line.split(' ')
    return { hash, time: Number(seconds) * 1000 }
  })
const day = 86400000
let last = Infinity
for (const { hash, time } of commits) {
  if (time < (commits[0]?.time ?? 0) - 183 * day) break
  const oldest = Math.floor((commits.at(-1)?.time ?? 0) / day) * day
  if (last - time < 3 * day && time >= oldest + day) continue
  if (time < oldest + day && last < oldest + day) continue
  const paths = git('ls-tree', '--name-only', hash)
    .split('\n')
    .filter((n) => ['src', 'tests', 'packages', 'tsconfig.base.json', 'tsconfig.node.json'].includes(n))
  if (!paths.includes('src')) continue
  last = time
  const created = new Date(time).toISOString()
  const existing = join(directory, 'Typen-' + created.replaceAll(':', '-') + '.json')
  if (existsSync(existing) && JSON.parse(readFileSync(existing, 'utf8')).git?.commit === hash) continue
  const root = mkdtempSync(join(tmpdir(), 'minimap-history-'))
  const cwd = process.cwd()
  try {
    const tar = join(root, 'source.tar')
    git('archive', '--format=tar', '--output=' + tar, hash, '--', ...paths)
    execFileSync('tar', ['-xf', tar, '-C', root])
    process.chdir(root)
    const types = graph()
    if (!types.length) continue
    const data = {
      ...snapshot(types, { version: 1, rules, analysis: analyze(types) }, created),
      git: { commit: hash, generated: new Date().toISOString() },
      suite: suite()
    }
    console.log(archive(directory, data), types.length, data.suite.totals)
  } finally {
    process.chdir(cwd)
    rmSync(root, { recursive: true, force: true })
  }
}
