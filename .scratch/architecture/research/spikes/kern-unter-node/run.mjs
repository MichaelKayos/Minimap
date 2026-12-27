// Spike „Kern unter reinem Node“: startet den unveränderten Build des Hauptprozesses mit `node` statt mit Electron.
// Jeder Import von `electron` landet im aufzeichnenden Ersatz (electron-stub.mjs). Profil und Projektordner sind
// frische Ordner im Temp-Verzeichnis; der Spike berührt kein echtes Profil und keine echte Session.
//
//   npx electron-vite build --config .scratch/architecture/research/spikes/kern-unter-node/electron.vite.config.mjs --outDir dist/spike-kern-unter-node/out
//   node .scratch/architecture/research/spikes/kern-unter-node/run.mjs [status|check|run|fenster]
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const here = import.meta.dirname
const entry = resolve('dist/spike-kern-unter-node/out/main/index.js')
if (!existsSync(entry)) throw new Error('Erst bauen, siehe Kopf dieser Datei.')

const base = mkdtempSync(join(tmpdir(), 'minimap-spike-node-'))
const profile = join(base, 'profil')
const project = join(base, 'projekt')
mkdirSync(profile)
mkdirSync(project)
execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: project })
writeFileSync(join(project, 'README.md'), '# Spike\n')
execFileSync('git', ['add', '.'], { cwd: project })
execFileSync('git', ['-c', 'user.name=spike', '-c', 'user.email=spike@example.invalid', 'commit', '-q', '-m', 'init'], {
  cwd: project
})

const config = JSON.stringify({ trigger: 'ready', scope: { kind: 'all' }, on: false, concurrency: 1, templates: {} })

const scenarios = {
  status: { args: ['autopilot', 'status', project, '--json'], ms: 30_000 },
  check: { args: ['autopilot', project, '--check', '--json'], ms: 60_000 },
  run: { args: ['autopilot', project, '--json'], ms: 25_000 },
  // `composeHeadless` direkt (entry.ts): der ganze Kern ohne Fenster, 12 s lang, dann geordneter Abbau.
  kern: { entry: resolve('dist/spike-kern-unter-node/out/main/spike.js'), args: [], ms: 60_000 },
  // Wie `kern`, aber aus dem Bau mit SPIKE_DOOR=1: Die lokale Tür ist an, die CLI `minimap` fragt sie.
  tuer: { entry: resolve('dist/spike-kern-unter-node/out-tuer/main/spike.js'), args: [], ms: 90_000, cli: true },
  // Derselbe Einstieg im echten Electron, mit eigenem Profil über --user-data-dir: der Vergleichswert für Speicher und Start.
  electron: {
    program: resolve('node_modules/electron/dist/electron' + (process.platform === 'win32' ? '.exe' : '')),
    entry: resolve('dist/spike-kern-unter-node/out/main/spike.js'),
    args: [`--user-data-dir=${profile}`],
    ms: 60_000
  },
  fenster: { args: [], ms: 25_000 }
}

/** Arbeitsspeicher des Prozesses und seiner Kinder bei „bereit“ (nur Windows, über CIM). */
function memoryOf(pid) {
  if (process.platform !== 'win32') return ''
  const script = `$all = Get-CimInstance Win32_Process; $ids = @(${pid}); do { $n = $ids.Count; $ids = @($all | Where-Object { $ids -contains $_.ProcessId -or $ids -contains $_.ParentProcessId } | ForEach-Object ProcessId) } while ($ids.Count -ne $n); $own = $all | Where-Object { $ids -contains $_.ProcessId }; '{0} Prozesse, {1:N0} MB' -f $own.Count, (($own | Measure-Object WorkingSetSize -Sum).Sum / 1MB)`
  try {
    return '\n[Speicher] ' + execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim() + '\n'
  } catch {
    return '\n[Speicher] nicht messbar\n'
  }
}

/** Die CLI `minimap` als Bündel, gegen die Tür des Kerns aus diesem Lauf. */
function askDoor() {
  const cliProgram = resolve('dist/spike-kern-unter-node/minimap.cjs')
  const doorFile = join(profile, 'agent-api', 'door.json')
  // Die Tür öffnet kurz nach „bereit“: bis zu 15 s auf ihre Datei warten.
  const wait = new Int32Array(new SharedArrayBuffer(4))
  for (let tries = 0; tries < 60 && !existsSync(doorFile); tries++) Atomics.wait(wait, 0, 0, 250)
  if (!existsSync(doorFile)) return '\n[CLI] keine Datei der Tür: ' + doorFile + '\n'
  const address = JSON.parse(readFileSync(doorFile, 'utf8')).address
  let said = '\n[CLI] Tür: ' + address + '\n'
  for (const args of [['--help'], ['view', 'windows', '--json'], ['view', 'show', '--json']]) {
    try {
      const stdout = execFileSync(process.execPath, [cliProgram, ...args], {
        cwd: project,
        env: { ...process.env, MINIMAP_AGENT_DOOR: address, MINIMAP_AGENT_TOKEN: '', MINIMAP_CLIENT_TOKEN: '' },
        encoding: 'utf8',
        timeout: 20_000
      })
      said += `[CLI] minimap ${args.join(' ')} → Exit 0\n${stdout.trim()}\n`
    } catch (error) {
      said += `[CLI] minimap ${args.join(' ')} → Exit ${error.status}\n${String(error.stdout ?? '').trim()}\n${String(error.stderr ?? '').trim()}\n`
    }
  }
  return said
}

function start(name) {
  const { args, ms, entry: own, cli, program } = scenarios[name]
  const report = join(base, `${name}.json`)
  return new Promise((done) => {
    const started = Date.now()
    // Das zweite Argument steht für den Pfad der App: Der Einstieg schneidet ohne Paket zwei Argumente ab.
    const command = program ? [own, ...args] : ['--import', pathToFileURL(join(here, 'register.mjs')).href, own ?? entry, ...args]
    const child = spawn(program ?? process.execPath, command, {
      cwd: project,
      env: { ...process.env, SPIKE_PROFILE: profile, SPIKE_REPORT: report, SPIKE_PROJECT: project, SPIKE_CONFIG: config, SPIKE_MS: cli ? '40000' : '12000' },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    let err = ''
    let asked = false
    child.stdout.on('data', (chunk) => {
      out += chunk
      if (!asked && out.includes('"ready"')) {
        asked = true
        out += memoryOf(child.pid)
        if (cli) out += askDoor()
      }
    })
    child.stderr.on('data', (chunk) => (err += chunk))
    const timer = setTimeout(() => child.kill('SIGINT'), ms)
    child.on('exit', (code, signal) => {
      clearTimeout(timer)
      const seen = existsSync(report) ? JSON.parse(readFileSync(report, 'utf8')) : undefined
      done({ name, code, signal, ms: Date.now() - started, out: out.trim(), err: err.trim(), seen })
    })
  })
}

const wanted = process.argv.slice(2)
for (const name of wanted.length ? wanted : ['status', 'check']) {
  const result = await start(name)
  console.log(`\n=== ${name}: Exit ${result.code ?? result.signal} nach ${result.ms} ms`)
  if (result.out) console.log('stdout:\n' + result.out.split('\n').slice(0, 60).join('\n'))
  if (result.err) console.log('stderr:\n' + result.err.split('\n').slice(0, 40).join('\n'))
  if (result.seen) {
    const byKind = (kind) => result.seen.touched.filter((row) => row.kind === kind).map((row) => `${row.path} ×${row.count}`)
    console.log('Von Node gedeckt: ' + (byKind('node').join(', ') || 'nichts'))
    console.log('Fehlt unter Node: ' + (byKind('fehlt').join(', ') || 'nichts'))
    console.log('Ereignisse von app: ' + (result.seen.appEvents.join(', ') || 'keine'))
  } else console.log('Kein Bericht: Der Prozess endete ohne „exit“ (Absturz oder hartes Beenden).')
}
console.log('\nOrdner des Laufs: ' + base)
