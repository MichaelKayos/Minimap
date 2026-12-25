// Ein nachgebautes `claude` für die zweite E2E-Stufe (Ticket 18): Die App
// startet es über die echte Plattform wie die echte CLI. Es antwortet auf die
// Aufrufe des Adapters `adapters/claude-cli` nach den aufgezeichneten
// Beispielausgaben in `fixtures/claude-cli/`. Sein Zustand
// (die Liste für `claude agents`) liegt im Ordner von CLAUDE_CONFIG_DIR.
const { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const { randomBytes } = require('node:crypto')
const { join } = require('node:path')

const samples = join(__dirname, '..', '..', 'fixtures', 'claude-cli', '2.1.336')
const sample = (name) => readFileSync(join(samples, name), 'utf8')

const claudeDir = process.env.CLAUDE_CONFIG_DIR
if (!claudeDir) {
  process.stderr.write('Das nachgebaute claude braucht CLAUDE_CONFIG_DIR.\n')
  process.exit(2)
}
const agentsFile = join(claudeDir, 'fake-agents.json')
/** Jeder Aufruf, eine Zeile: So sieht der Test, was die App aufgerufen hat. */
appendFileSync(join(claudeDir, 'fake-calls.jsonl'), `${JSON.stringify(process.argv.slice(2))}\n`)

const readAgents = () => (existsSync(agentsFile) ? JSON.parse(readFileSync(agentsFile, 'utf8')) : [])
const writeAgents = (agents) => writeFileSync(agentsFile, JSON.stringify(agents, null, 2))

/** Angehalten: ohne Prozess und Status. Eine fertige Session bleibt dabei `done`, jede andere wird `stopped`. */
const isStopped = ({ state, status, pid }) =>
  state === 'stopped' || (state === 'done' && status === undefined && pid === undefined)

function writeJob(agent, state) {
  const folder = join(claudeDir, 'jobs', agent.id)
  mkdirSync(folder, { recursive: true })
  writeFileSync(
    join(folder, 'state.json'),
    JSON.stringify({
      sessionId: agent.sessionId,
      cwd: agent.cwd,
      createdAt: new Date(agent.startedAt).toISOString(),
      state
    })
  )
}

const fail = (text, code = 1) => {
  process.stderr.write(`${text}\n`)
  process.exit(code)
}

const args = process.argv.slice(2)
const [command, ...rest] = args

if (args.slice(-3).join(' ') === 'auth status --json') {
  process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }))
} else if (command === 'agents' && rest[0] === '--json') {
  // Wie in agents.json und agents-all.json: Gestoppte nur mit --all.
  const agents = readAgents().filter((agent) => rest.includes('--all') || !isStopped(agent))
  process.stdout.write(`${JSON.stringify(agents, null, 2)}\n`)
} else if (command === 'attach' && rest[0] === '--help') {
  process.stdout.write(sample('attach-help.stdout.txt'))
} else if (command === '--bg') {
  const name = rest.find((arg) => arg.startsWith('--name='))?.slice('--name='.length) ?? ''
  const id = randomBytes(4).toString('hex')
  const agent = {
    pid: process.pid,
    id,
    cwd: process.cwd(),
    kind: 'background',
    startedAt: Date.now(),
    sessionId: `${id}-0000-4000-8000-000000000000`,
    name,
    status: 'idle',
    state: 'working'
  }
  writeAgents([...readAgents(), agent])
  writeJob(agent, 'working')
  process.stderr.write(sample('bg.stderr.txt'))
  process.stdout.write(
    sample('bg.stdout.txt')
      .replaceAll('0b2bcfa8', id)
      .replace(' · Aufnahme', name ? ` · ${name}` : '')
  )
} else if (command === 'attach') {
  const agent = readAgents().find((known) => known.id === rest[0] && !isStopped(known))
  if (!agent) fail(`No background session ${rest[0]}.`)
  const input = join(claudeDir, `fake-input-${agent.id}`)
  writeFileSync(input, '')
  if (process.stdin.isTTY) process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => {
    appendFileSync(input, data)
    // Für die Messung der Eingabe-Latenz (terminal/62): jede Taste zurück, die Schreibmarke dabei verborgen wie bei Claude Code.
    if (!process.env.MINIMAP_FAKE_CLAUDE_ECHO) return
    const log = process.env.MINIMAP_LATENZ_LOG
    if (log)
      appendFileSync(
        `${log}.echo.jsonl`,
        `${JSON.stringify([String(data), performance.timeOrigin + performance.now()])}\n`
      )
    process.stdout.write(`\x1b[?25l${[...String(data)].filter((char) => char >= ' ' && char !== '\x7f').join('')}`)
    setTimeout(() => process.stdout.write('\x1b[?25h'), 100)
  })
  process.stdin.on('end', () => process.exit(0))
  // Eine farbige Zeile wie bei Claude Code, dann die Eingabe mit Bracketed Paste.
  process.stdout.write('\x1b[38;2;215;119;87mNachgebaut\x1b[0m\r\n\x1b[?2004hBereit.')
} else if (command === 'stop' || command === 'rm') {
  const agents = readAgents()
  const agent = agents.find((known) => known.id === rest[0])
  if (!agent) fail(`No background session ${rest[0]}.`)
  if (command === 'stop') {
    if (agent.state !== 'done') agent.state = 'stopped'
    delete agent.status
    delete agent.pid
    writeJob(agent, agent.state)
    writeAgents(agents)
  } else writeAgents(agents.filter((known) => known !== agent))
} else {
  fail(`Kein Beispiel für: claude ${args.join(' ')}`, 2)
}
