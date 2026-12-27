// Übernimmt die E2E-Zeiten aus CI-Läufen nach tests/e2e/timings.json (testarchitektur/70):
//   npm run e2e:zeiten -- <lauf-id|link> [<lauf-id|link> …] [--fresh] [--repo=<besitzer>/<repo>]
// Den Lauf nennt das Issue mit dem Label `e2e-zeiten`, das der Nachtlauf bei einer Verschiebung der Teile anlegt
// (scripts/nachtlauf/zeiten-melden.mjs). Das Skript lädt je Lauf die Diagnose-Artefakte der Linux-Teile
// (`electron-e2e-diagnostics-linux-<i>`) nach artifacts/ci/<lauf>/<artefakt>/ und ruft
// scripts/measure/e2e-timings.mjs --write mit allen Ordnern: je Datei der Median aus bisheriger Zeit und allen Läufen.
// Danach committen und das Issue schließen.
import { spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseJson } from '../lib/ci-failures.mjs'
import { parseRunIds } from '../lib/e2e-zeiten.mjs'
import { ghOutcome, planDownload } from '../lib/e2e-zeiten-lokal.mjs'

const root = resolve(import.meta.dirname, '../..')
const args = process.argv.slice(2)
const repo = args.find((arg) => arg.startsWith('--repo='))?.slice('--repo='.length)
const env = repo ? { ...process.env, GH_REPO: repo } : process.env
const usage = 'Aufruf: npm run e2e:zeiten -- <lauf-id|link> [<lauf-id|link> …] [--fresh] [--repo=<besitzer>/<repo>]'

/** Beendet mit Meldung, ohne Stacktrace. @param {string} message @param {number} [code] @returns {never} */
function refuse(message, code = 1) {
  console.error(message)
  process.exit(code)
}

/**
 * Ruft `gh` auf; ein Fehler beendet mit seinem Grund.
 * @param {string[]} command
 * @returns {string}
 */
function gh(command) {
  const result = ghOutcome(spawnSync('gh', command, { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
  return 'message' in result ? refuse(result.message) : result.stdout
}

/**
 * Lädt die Artefakte der Linux-Teile eines Laufs und gibt ihre Ordner zurück.
 * @param {number} id
 * @returns {string[]}
 */
function download(id) {
  const view = parseJson(gh(['run', 'view', String(id), '--json', 'databaseId,workflowName,url,jobs']))
  const names = gh([
    'api',
    '--paginate',
    `repos/{owner}/{repo}/actions/runs/${id}/artifacts`,
    '--jq',
    '.artifacts[] | select(.expired | not) | .name'
  ])
  const plan = planDownload(id, view, names)
  if ('message' in plan) return refuse(plan.message)
  console.log(`${plan.label}: ${plan.artifacts.join(', ')}`)
  return plan.artifacts.map((name) => {
    const dir = join(root, 'artifacts', 'ci', String(id), name)
    // `gh run download` legt keine Datei über eine vorhandene: Ein zweiter Aufruf lädt neu.
    rmSync(dir, { recursive: true, force: true })
    gh(['run', 'download', String(id), '--name', name, '--dir', dir])
    return dir
  })
}

const ids = parseRunIds(args.filter((arg) => !arg.startsWith('--')))
if (!Array.isArray(ids)) refuse(ids.reason === 'invalid-run' ? `Kein Lauf: ${ids.value}\n${usage}` : usage, 2)
else {
  gh(['auth', 'status'])
  const dirs = ids.flatMap(download)
  const fresh = args.includes('--fresh') ? ['--fresh'] : []
  const measure = join(root, 'scripts', 'measure', 'e2e-timings.mjs')
  const outcome = spawnSync(process.execPath, [measure, ...dirs, '--write', '--top=0', ...fresh], {
    cwd: root,
    stdio: 'inherit'
  })
  process.exit(outcome.status ?? 1)
}
