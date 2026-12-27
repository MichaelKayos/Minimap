// Eine Shell für die E2E (terminal/42): Eingabezeile mit Echo, ein paar Befehle.
// `pwd` und `env NAME` zeigen Ordner und Umgebung, `flut` gibt 5 MB in farbigen
// Zeilen aus (Last wie eine große Datei), `endlos` schreibt wie `yes` ohne Ende,
// bis ^C kommt, `ticken` schreibt alle 100 ms `tick n` wie ein Dev-Server, bis ^C
// (terminal/48), `warten` startet ein Kindprogramm, das bis ^C läuft (Rückfragen, terminal/44),
// `exit [n]` endet mit dem Code.
const { spawn } = require('node:child_process')
const prompt = () => process.stdout.write('\r\nfake$ ')
let line = ''

function flood() {
  const row = (n) => `\x1b[38;2;215;119;87m${String(n).padStart(6, '0')}\x1b[0m ${'Ausgabe einer langen Liste mit Text '.repeat(2)}\r\n`
  let written = 0
  let n = 0
  const pump = () => {
    while (written < 5 * 1024 * 1024) {
      const chunk = Array.from({ length: 50 }, () => row(++n)).join('')
      written += Buffer.byteLength(chunk)
      if (!process.stdout.write(chunk)) return process.stdout.once('drain', pump)
    }
    process.stdout.write(`ENDE ${n}`)
    prompt()
  }
  pump()
}

/** Wie `yes`: so schnell, wie die PTY abnimmt, bis ^C. */
let endless = false
function yes() {
  endless = true
  const chunk = 'y\r\n'.repeat(2048)
  const pump = () => {
    if (!endless) return
    if (!process.stdout.write(chunk)) process.stdout.once('drain', pump)
    // Zwischen zwei Stücken Luft für die Eingabe, damit ^C ankommt.
    else setImmediate(pump)
  }
  pump()
}

/** Das Kindprogramm von `warten`, bis ^C. */
let waiting

/** Wie ein Dev-Server: alle 100 ms eine Zeile, bis ^C. */
let ticking
function tick() {
  let n = 0
  ticking = setInterval(() => process.stdout.write(`tick ${++n}\r\n`), 100)
}

function run(command) {
  const [name, ...args] = command.trim().split(/\s+/)
  if (!name) return prompt()
  if (name === 'exit') return process.exit(Number(args[0] ?? 0))
  if (name === 'pwd') process.stdout.write(`\r\n${process.cwd()}`)
  else if (name === 'env') process.stdout.write(`\r\n${args[0]}=${process.env[args[0]] ?? '(leer)'}`)
  else if (name === 'warten') {
    // Ein echter Kindprozess: Nur so sieht Minimap ein laufendes Programm (terminal/49).
    waiting = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
    process.stdout.write('\r\nWARTEN')
    return
  } else if (name === 'ticken') {
    process.stdout.write('\r\n')
    return tick()
  } else if (name === 'endlos') {
    process.stdout.write('\r\n')
    return yes()
  } else if (name === 'flut') {
    process.stdout.write('\r\n')
    return flood()
  } else process.stdout.write(`\r\nunbekannt: ${name}`)
  prompt()
}

process.stdout.write('Fake-Shell bereit.')
prompt()
process.stdin.setRawMode(true)
process.stdin.setEncoding('utf8')
process.stdin.on('data', (data) => {
  for (const char of data) {
    if (char === '\r') {
      const command = line
      line = ''
      run(command)
    } else if (char === '\x7f') {
      if (line) process.stdout.write('\b \b')
      line = line.slice(0, -1)
    } else if (char === '\x03') {
      if (endless) {
        endless = false
        process.stdout.write('\r\nENDLOS ENDE')
      }
      if (waiting) {
        // Der Ordnerwechsel prüft die tatsächlichen Kindprozesse der Shell.
        // kill() fordert das Ende nur an, erst close bestätigt es.
        waiting.once('close', () => {
          process.stdout.write('\r\nWARTEN ENDE')
          prompt()
        })
        waiting.kill()
        waiting = undefined
        line = ''
        process.stdout.write('^C')
        continue
      }
      if (ticking) {
        clearInterval(ticking)
        ticking = undefined
        process.stdout.write('TICKEN ENDE')
      }
      line = ''
      process.stdout.write('^C')
      prompt()
    } else if (char >= ' ') {
      line += char
      process.stdout.write(char)
    }
  }
})
