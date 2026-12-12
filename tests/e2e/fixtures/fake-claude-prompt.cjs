// Ein `claude attach`, das nur seine Eingabe zeigt, so wie claude sie rahmt.
// `/rename` schreibt wie claude den Titel ins Transkript und führt den Namen in
// der Liste von `claude agents --json`. Aufruf:
// <Datei für die Eingabe> <Transkript> <Liste> <Name im Rahmen>
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs')
const [received, transcript, agents, startName] = process.argv.slice(2)

let name = startName
let input = ''

function draw() {
  const line = '─'.repeat(40)
  process.stdout.write(
    `\x1b[2J\x1b[H${line} ${name} ─\r\n❯ ${input}\x1b7\r\n${line}\x1b8`
  )
}

writeFileSync(received, '')
process.stdin.setRawMode(true)
process.stdin.setEncoding('utf8')
process.stdin.on('data', (data) => {
  appendFileSync(received, data)
  // Antworten des Terminals und andere Folgen gehören nicht in die Eingabe.
  if (data.startsWith('\x1b')) return
  if (data !== '\r') input += data
  else {
    const title = /^\/rename (.+)$/.exec(input)?.[1]
    if (title) {
      name = title
      const sessionId = /([\w-]+)\.jsonl$/.exec(transcript)[1]
      const entry = { type: 'custom-title', sessionId, customTitle: title }
      appendFileSync(transcript, `${JSON.stringify(entry)}\n`)
      const listed = JSON.parse(readFileSync(agents, 'utf8'))
      const renamed = listed.map((a) => (a.sessionId === sessionId ? { ...a, name: title } : a))
      writeFileSync(agents, JSON.stringify(renamed))
    }
    input = ''
  }
  draw()
})
draw()
