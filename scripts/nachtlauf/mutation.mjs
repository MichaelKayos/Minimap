// Mutationstests der Nacht (testarchitektur/106, Job „Mutationstests“ in electron-e2e.yml): prüft Datei für Datei, zuletzt geänderte
// zuerst, bis die Zeit um ist, und schreibt nach jeder Datei den Stand. Der Workflow hebt ihn im Cache auf; die nächste Nacht
// macht dort weiter.
//
//   node scripts/nachtlauf/mutation.mjs --minuten=<n> [--stand=<datei>]
// Exit 1 nur, wenn Stryker an einer Datei scheitert, nie wegen eines niedrigen Werts. Auch ein Scheitern steht im Stand: Die
// Datei kommt wieder dran, wenn sie oder ihre Tests sich ändern, und macht nicht jede Nacht rot.
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import * as v from 'valibot'
import { parseJson } from '../lib/ci-failures.mjs'
import { countMutants, fingerprint, mutationQueue, nightSummary } from '../lib/mutation.mjs'

const MINUTE = 60_000
/** So lange darf eine Datei brauchen; danach gilt sie als zu langsam. */
const FILE_LIMIT = 10 * MINUTE

/** Der Stand aus dem Cache; ein unlesbarer gilt als leer, dann beginnt die Prüfung von vorn. */
const State = v.fallback(
  v.record(
    v.string(),
    v.object({
      hash: v.string(),
      killed: v.optional(v.number()),
      survived: v.optional(v.number()),
      failed: v.optional(v.string())
    })
  ),
  {}
)

const root = resolve(import.meta.dirname, '..', '..')
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length)
const minutes = Number(option('minuten'))
const statePath = resolve(root, option('stand') ?? 'reports/mutation/stand.json')
if (!Number.isInteger(minutes) || minutes < 1) {
  console.error('Aufruf: node scripts/nachtlauf/mutation.mjs --minuten=<n> [--stand=<datei>]')
  process.exit(2)
}
const end = Date.now() + minutes * MINUTE

const text = (path) => readFileSync(join(root, path), 'utf8')
const git = (...args) => {
  const { status, stdout } = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (status !== 0) throw new Error(`git ${args[0]} scheiterte`)
  return stdout.split('\n').filter(Boolean)
}
const readJson = (path) => {
  try {
    return parseJson(readFileSync(path, 'utf8'))
  } catch {
    // Erste Nacht, oder Stryker schrieb keinen Bericht.
    return undefined
  }
}

/** Zeit des jüngsten Commits je Datei; die Ausgabe beginnt mit dem jüngsten. */
function commitTimes() {
  const times = new Map()
  let time = 0
  for (const line of git('log', '--no-renames', '--format=@%ct', '--name-only', '--', 'src/shared', 'src/main/ports'))
    if (line.startsWith('@')) time = Number(line.slice(1))
    else if (!times.has(line)) times.set(line, time)
  return times
}

const reportPath = join(root, 'reports', 'mutation', 'mutation.json')

/** Prüft eine Datei; `undefined`, wenn die Zeit der Nacht um ist, bevor sie fertig war. */
async function check({ file, tests, hash }) {
  rmSync(reportPath, { force: true })
  const limit = Math.min(FILE_LIMIT, end - Date.now())
  const { code, timedOut } = await runStryker(
    ['--mutate', file, '--testFiles', tests.join(','), '--reporters', 'json', '--force'],
    limit
  )
  if (timedOut) return limit < FILE_LIMIT ? undefined : { hash, failed: 'zu langsam (über 10 Minuten)', slow: true }
  if (code !== 0) return { hash, failed: `Stryker endete mit Exit-Code ${code}` }
  return { hash, ...countMutants(readJson(reportPath), file) }
}

/** Eigene Prozessgruppe (Windows: `taskkill /T`), damit am Zeitlimit auch die Testprozesse von Stryker enden. */
function runStryker(args, limit) {
  const stryker = join(root, 'node_modules', '@stryker-mutator', 'core', 'bin', 'stryker.js')
  const group = process.platform !== 'win32'
  const child = spawn(
    process.execPath,
    [stryker, 'run', ...args, '--incrementalFile', 'reports/mutation/nacht-incremental.json'],
    { cwd: root, stdio: 'inherit', detached: group }
  )
  return new Promise((done) => {
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      if (!child.pid) return
      if (group) process.kill(-child.pid, 'SIGKILL')
      else spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    }, limit)
    child.once('exit', (code) => {
      clearTimeout(timer)
      done({ code, timedOut })
    })
  })
}

const files = git('ls-files', 'src/shared', 'src/main/ports')
const tests = git('ls-files', 'tests/unit')
const before = v.parse(State, readJson(statePath))
// Gelöschte und umbenannte Dateien zählen nicht mehr.
const state = Object.fromEntries(Object.entries(before).filter(([file]) => files.includes(file)))
const hashOf = (one) => fingerprint([one.file, ...one.tests].map(text))
const queue = mutationQueue({ files, tests, changedAt: commitTimes(), hashOf, state })
console.log(`${queue.length} Dateien warten, ${minutes} Minuten Zeit.`)

const checked = []
let crashed = false
mkdirSync(dirname(statePath), { recursive: true })
for (const one of queue) {
  if (Date.now() >= end) break
  console.log(`\n── ${one.file}`)
  const result = await check(one)
  if (!result) break
  const { slow, ...kept } = result
  crashed ||= Boolean(kept.failed) && !slow
  state[one.file] = kept
  checked.push(one.file)
  writeFileSync(statePath, `${JSON.stringify(state, null, 1)}\n`)
}
const summary = nightSummary({ checked, before, after: state, left: queue.length - checked.length })
console.log(`\n${summary}`)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
process.exit(crashed ? 1 : 0)
