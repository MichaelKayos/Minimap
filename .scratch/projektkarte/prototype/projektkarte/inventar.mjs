// Aus dem Repo-Wurzelordner starten. Liest nur die Git-Stände, keine Benutzerprofile oder laufenden Prozesse.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim()
const baseline = git('rev-parse', '--verify', (process.argv[2] ?? 'HEAD')+'^{commit}')
const events = '4c55041f8be008df8cc1231b037bf2ecc81cf83d'
const runtimes = [
  'app/compose',
  'app/host-parts',
  'app/provider-registry',
  'app/native-lifecycle',
  'app/autopilot-parts',
  'app/inbox-parts',
  'app/session-parts',
  'app/studio-parts',
  'app/unattended-start-parts',
  'adapters/claude-provider/turns',
  'adapters/claude-native/index',
  'adapters/codex/runtime',
  'adapters/gemini-provider/turns',
  'terminal/terminals',
  'terminal/terminal-runtime',
  'sessions/native-sessions',
  'sessions/native-automations',
  'sessions/launch-background',
  'agent-inbox/delivery-service',
  'workflows/executor',
  'workflows/runs/index',
  'workflows/monitor/dispatch',
  'workflows/triggers/index',
  'autopilot/watcher',
  'browser/studio'
].map((name) => 'src/main/' + name + '.ts')
const rules = {
  runtime:
    /\b(?:function|interface|type|class|const)\s+\w*runtime\w*|\b(?:new\s+Worker|fork|spawn|execFile|createServer|createRuntime|startRuntime|runAgent|createAgent|createProvider)\s*\(/i,
  watcher:
    /\b(?:watch|watchFile|watcher|watch[A-Z]\w*|create\w*Watch(?:er)?|chokidarWatch|observe|subscribe)\s*(?:<[^>]+>)?\s*\(/,
  reactive: /\b(?:watch|watchEffect|watchPostEffect|watchSyncEffect|onScopeDispose)\s*(?:<[^>]+>)?\s*\(/,
  observer: /\b(?:MutationObserver|ResizeObserver|IntersectionObserver|PerformanceObserver|FileSystemObserver)\b/,
  timer: /\b(?:setInterval|setTimeout|pollInterval|schedulePoll|requestAnimationFrame)\s*\(/,
  event: /\b(?:events?\.(?:on|subscribe)|addEventListener|onEvent|useEvent|ipcRenderer\.on)\s*\(/
}
function collect(ref) {
  const files = git('ls-tree', '-r', '--name-only', ref, '--', 'src')
    .split('\n')
    .filter((f) => /\.(ts|vue|mjs|js)$/.test(f))
  const found = new Map()
  function record(file, kind, line) {
    const key = kind + '|' + file
    if (!found.has(key)) found.set(key, { file, kind, lines: [] })
    if (line) found.get(key).lines.push(line)
  }
  for (const file of files) {
    if (
      runtimes.includes(file) ||
      /runtime|\/(engine|local-agent|pty|runners?)\/|\/(?:runner|executor|scheduler|orchestrator)\./i.test(file)
    )
      record(file, 'runtime')
    if (/[-/]watch(er)?[-./]|[-/]poll[-./]/i.test(file)) record(file, 'watcher')
  }
  const lines = git(
    'grep',
    '-n',
    '-i',
    '-I',
    '-E',
    'watch|runtime|observer|observe|subscribe|setInterval|setTimeout|poll|requestAnimationFrame|events?\\.on|addEventListener|onEvent|useEvent|ipcRenderer\\.on|Worker|fork|spawn|execFile|createServer|runAgent|createAgent|createProvider',
    ref,
    '--',
    'src'
  ).split('\n')
  for (const line of lines) {
    const match = /^[^:]+:(.+\.(?:ts|vue|js|mjs)):(\d+):(.*)$/.exec(line)
    if (!match) continue
    const [, file, num, code] = match
    if (/^\s*(?:\/\/|\/\*|\*|<!--|import )/.test(code) || file.includes('/i18n/')) continue
    for (const [kind, pattern] of Object.entries(rules)) {
      if (kind === 'reactive' && !file.includes('/renderer/')) continue
      if (kind === 'watcher' && file.includes('/renderer/') && rules.reactive.test(code)) continue
      if (pattern.test(code)) record(file, kind, Number(num))
    }
  }
  return { files: files.length, sites: [...found.values()] }
}
const local = collect(baseline)
const branch = collect(events)
const access = collect('1049c9e15c9eb707b11f334ebe2de244acfe634d')
const skills = collect('0facb268154e83d73b793fa8881676b2f4f317d9')
const catalog = {}
for (const row of git(
  'grep',
  '-n',
  '-E',
  "'[a-z-]+\\.[a-z-]+'",
  events,
  '--',
  'src/shared/contract/events',
  'src/main/ipc/plugins/git/events.ts'
).split('\n')) {
  const match = /^[^:]+:(.+\.ts):(\d+):(.+)$/.exec(row)
  if (!match) continue
  const [, file, line, text] = match
  for (const [, name] of text.matchAll(/'([a-z-]+\.[a-z-]+)'/g)) {
    if (name.startsWith('events.') || (!file.includes('/events/') && !name.startsWith('git.'))) continue
    catalog[name] ??= { file, line: Number(line) }
  }
}
writeFileSync(
  new URL('./inventar.json', import.meta.url),
  JSON.stringify({ baseline, events, local, branch, access, skills, catalog }).replaceAll('{"file":','\n{"file":') + '\n'
)
console.log(local.files, local.sites.length, branch.files, branch.sites.length, Object.keys(catalog))
