// `claude --bg` im Terminal, wie Claude Code bei einem neuen Ordner: fragt nach
// dem Vertrauen. „j“ startet eine Session (Eintrag in agents.json), „n“ bricht ab.
// Den Aufruf der App (`--bg …`) schreibt es nach start-args.json neben agents.json (cli-aufrufe/31).
const { readFileSync, writeFileSync } = require('node:fs')
const { dirname, join } = require('node:path')

const [agentsFile, ...call] = process.argv.slice(2)
writeFileSync(join(dirname(agentsFile), 'start-args.json'), JSON.stringify(call))
// Die App startet das Terminal im Startordner der Session.
const cwd = process.cwd()
// Bei gleicher Attach-ID mit neuer Session-ID erkennt die App ein /clear, auch über eine leere Liste hinweg.
// Zwei unabhängige Starts im selben Testprozess brauchen darum auch zwei verschiedene kurze Kennungen.
const sessionId = require('node:crypto').randomUUID()
const attachId = `vertraut-${sessionId.slice(0, 8)}`

process.stdout.write('\x1b]0;C:\\demo\\claude.exe\x07Vertraust du diesem Ordner? (j/n)')
process.stdin.setRawMode(true)
process.stdin.on('data', (data) => {
  const key = String(data)
  if (key === 'n') {
    process.stdout.write('\r\nAbgelehnt.\r\n')
    process.exit(1)
  }
  if (key !== 'j') return
  const agents = JSON.parse(readFileSync(agentsFile, 'utf8'))
  agents.push({
    sessionId, id: attachId, kind: 'background',
    status: 'idle', cwd, startedAt: Date.now()
  })
  writeFileSync(agentsFile, JSON.stringify(agents))
  // Wie unter Windows: Schreibmarke statt Zeilenumbruch vor der Zeile.
  process.stdout.write(`\x1b[2;1Hbackgrounded · ${attachId} · neu\r\n`)
  process.exit(0)
})
