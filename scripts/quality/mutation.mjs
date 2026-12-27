// `npm run test:mutation -- --mutate <datei oder Muster>` (testing/103): Stryker von Hand. Ohne `--testFiles` bekommt es die
// eigenen Tests der Dateien (`ownTests` in scripts/lib/mutation.mjs); alle anderen Argumente gehen unverändert an Stryker.
import { spawnSync } from 'node:child_process'
import { globSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { ownTests } from '../lib/mutation.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const args = process.argv.slice(2)
const at = args.findIndex((arg) => arg === '--mutate' || arg === '-m')
const mutate = at === -1 ? args.find((arg) => arg.startsWith('--mutate='))?.slice('--mutate='.length) : args[at + 1]
const list = (pattern) => globSync(pattern, { cwd: root }).map((path) => path.replaceAll('\\', '/'))
if (mutate && !args.some((arg) => arg === '-t' || arg.startsWith('--testFiles'))) {
  const tests = list('tests/unit/**/*.test.ts')
  // `datei.ts:3-9` grenzt auf Zeilen ein.
  const files = mutate.split(',').flatMap((pattern) => list(pattern.replace(/:\d.*$/, '')))
  const own = [...new Set(files.flatMap((file) => ownTests(file, tests)))]
  if (own.length === 0) {
    console.error(
      `Keine eigenen Tests zu ${mutate}: tests/unit/<pfad>/<name>*.test.ts fehlt. Sonst --testFiles angeben.`
    )
    process.exit(2)
  }
  args.push('--testFiles', own.join(','))
}
const stryker = join(root, 'node_modules', '@stryker-mutator', 'core', 'bin', 'stryker.js')
process.exit(spawnSync(process.execPath, [stryker, 'run', ...args], { cwd: root, stdio: 'inherit' }).status ?? 1)
