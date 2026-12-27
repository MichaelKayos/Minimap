// `claude auth login` und `claude auth logout` im Terminal (mehrere-konten/07): Anmelden fragt wie Claude Code nach dem
// Code aus dem Browser, Abmelden endet gleich. Der Ordner kommt aus der Umgebung wie bei der echten CLI.
const { rmSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const [firstFolder, signedOut, command, ...flags] = process.argv.slice(2)
const marker = join(process.env.CLAUDE_CONFIG_DIR || firstFolder, signedOut)

if (command === 'logout') {
  writeFileSync(marker, '')
  process.stdout.write('Abgemeldet.\r\n')
  process.exit(0)
}
// Erst danach fragen: Sonst käme eine schnelle Eingabe noch übersetzt an (CR als NL).
process.stdin.setRawMode(true)
process.stdout.write(`Anmelden ${flags.join(' ') || 'mit dem Abo'}. Code: `)
let code = ''
process.stdin.on('data', (data) => {
  code += String(data)
  if (!code.includes('\r')) return
  if (!code.startsWith('e2e-code')) process.exit(1)
  rmSync(marker, { force: true })
  process.exit(0)
})
