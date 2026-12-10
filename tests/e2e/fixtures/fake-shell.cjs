// Eine Shell für die E2E (terminal/42): Eingabezeile mit Echo, ein paar Befehle.
// `pwd` und `env NAME` zeigen Ordner und Umgebung, `flut` gibt 5 MB in farbigen
// Zeilen aus (Last wie `yes` oder eine große Datei), `exit [n]` endet mit dem Code.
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

function run(command) {
  const [name, ...args] = command.trim().split(/\s+/)
  if (!name) return prompt()
  if (name === 'exit') return process.exit(Number(args[0] ?? 0))
  if (name === 'pwd') process.stdout.write(`\r\n${process.cwd()}`)
  else if (name === 'env') process.stdout.write(`\r\n${args[0]}=${process.env[args[0]] ?? '(leer)'}`)
  else if (name === 'flut') {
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
      line = ''
      process.stdout.write('^C')
      prompt()
    } else if (char >= ' ') {
      line += char
      process.stdout.write(char)
    }
  }
})
