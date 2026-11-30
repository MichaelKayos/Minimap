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
  if (attachId === 'workspace-trust') {
    process.stdout.write('Diesem Testordner vertrauen? Druecke Enter.')
  } else {
    // Wie Claude markiert das Terminal eingefügten Text als Bracketed Paste.
    process.stdout.write('\x1b[?2004hBereit.')
  }
}
