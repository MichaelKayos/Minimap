const { appendFileSync, existsSync, writeFileSync } = require('node:fs')

const [file, attachId] = process.argv.slice(2)
writeFileSync(file, '')

if (attachId.startsWith('kaputt')) {
  // Scheitert erst, wenn der Test die Datei löscht.
  process.stdout.write('Gleich Schluss.')
  const timer = setInterval(() => {
    if (existsSync(file)) return
    clearInterval(timer)
    process.exitCode = 1
  }, 50)
} else {
  process.stdin.setRawMode(true)
  process.stdin.on('data', (data) => appendFileSync(file, data))
  // Eine farbige Zeile wie bei Claude Code: Truecolor für den Vordergrund.
  process.stdout.write('\x1b[38;2;215;119;87mFarbe\x1b[0m\r\n')
  // Wie Claude markiert das Terminal eingefügten Text als Bracketed Paste.
  process.stdout.write('\x1b[?2004hBereit.')
}
