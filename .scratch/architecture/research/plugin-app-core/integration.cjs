// Reproduziert die Dateikonflikte, ohne Branch, Index oder Arbeitskopie zu verändern.
// Die Git-Objekte der Probe entstehen ausschließlich im temporären Verzeichnis.
const { execFileSync, spawnSync } = require('node:child_process'),
  fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const A = 'edf0eb492',
  B = 'c7474ec88',
  M = '1d784d2ec'
const alt = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-path', 'objects'], {
  encoding: 'utf8'
}).trim()
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ecs-review-'))
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Review',
  GIT_AUTHOR_EMAIL: 'local@example.invalid',
  GIT_COMMITTER_NAME: 'Review',
  GIT_COMMITTER_EMAIL: 'local@example.invalid',
  GIT_ALTERNATE_OBJECT_DIRECTORIES: alt,
  GIT_OBJECT_DIRECTORY: dir
}
const git = (...args) => {
  const r = spawnSync('git', args, { encoding: 'utf8', env, maxBuffer: 16000000 })
  if (r.status !== 0 && !(args[0] === 'merge-tree' && r.status === 1)) throw Error(r.stderr)
  return r.stdout.trimEnd().split('\n')
}
function merge(x, y) {
  const [tree, ...paths] = git('merge-tree', '--write-tree', '--name-only', '--no-messages', x, y)
  return { tree, paths }
}
try {
  const mA = merge(M, A),
    mB = merge(M, B)
  if (mA.paths.length) throw Error('Unerwarteter Konflikt zwischen main und #288')
  const merged = git('commit-tree', mA.tree, '-p', M, '-p', A, '-m', 'Temporäre Integrationsprobe')[0]
  const both = merge(merged, B)
  const changes = (r) => git('diff', '--name-only', '--merge-base', M, r)
  const first = changes(A),
    second = changes(B),
    overlap = first.filter((p) => second.includes(p))
  const results = { mA, mB, both, overlap }
  for (let [n, v] of Object.entries(results)) {
    const paths = v.paths ?? v
    console.log(
      n,
      paths.length,
      paths.filter((p) => p.startsWith('src/')).length,
      paths.filter((p) => p.startsWith('tests/')).length
    )
  }
  console.log('Konfliktdateien nach main + #288:')
  for (const file of both.paths) console.log(file)
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
