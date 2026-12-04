const { appendFileSync, existsSync, writeFileSync } = require('node:fs')

const [file, attachId] = process.argv.slice(2)
writeFileSync(file, '')

if (attachId.startsWith('scheitert')) {
  // Wie ein `claude attach`, das vor dem ersten Bild mit einem Grund aufgibt.
  setTimeout(() => {
    process.stdout.write('\x1b[?1049h\x1b[2J\x1b[H\r\n  \x1b[2mAttaching…\x1b[0m\r\n')
    process.stdout.write('Fehler: keine Verbindung zur Session.\r\n\r\nSpäter erneut versuchen.\r\n', () => process.exit(2))
  }, 800)
} else if (attachId.startsWith('kaputt')) {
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
  const draw = () => {
    // Eine farbige Zeile wie bei Claude Code: Truecolor für den Vordergrund.
    process.stdout.write('\x1b[38;2;215;119;87mFarbe\x1b[0m\r\n')
    // Wie Claude markiert das Terminal eingefügten Text als Bracketed Paste.
    process.stdout.write('\x1b[?2004hBereit.')
  }
  if (attachId.startsWith('langsam')) {
    // Wie `claude attach`: erst „Attaching…“ im zweiten Bildschirm, das Bild später.
    process.stdout.write('\x1b[?1049h\x1b[2J\x1b[H\r\n  \x1b[2mAttaching…\x1b[0m\r\n')
    setTimeout(() => {
      process.stdout.write('\x1b[2J\x1b[H')
      draw()
    }, 1500)
  } else draw()
}
